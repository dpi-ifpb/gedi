/* =====================================================================================
 * GEDI · Importação automática das submissões do Tesouro Gerencial
 * Google Apps Script instalado na conta do GEDI (ver LEIA-ME.md nesta pasta).
 *
 * A cada 15 minutos o script acorda, entra no GEDI como a conta do GEDI e lê a agenda
 * (tg_automatica/agenda, definida na aplicação). Se for hora de verificar — ou se alguém pediu
 * "Verificar agora" —, procura as submissões novas na caixa de e-mail, abre os zips e importa
 * os relatórios com O MESMO CÓDIGO do envio manual: os arquivos do modelo são carregados do
 * site publicado do GEDI, na versão em vigor (versao.json). Este arquivo só faz o que o
 * navegador faria: entregar os bytes e gravar o plano de gravação no banco.
 *
 * Segurança
 *  - Nenhuma senha ou chave guardada: o script roda como a conta do GEDI e entra no Firebase
 *    com a identidade dela. As regras do Firestore só deixam o perfil "importador_automatico"
 *    criar importações automáticas, ler a agenda e registrar as verificações.
 *  - Gmail só leitura (gmail.readonly). Os e-mails já processados ficam registrados no GEDI.
 *  - Remetente e assunto aceitos ficam nas Propriedades do script, não neste arquivo (público).
 *  - Limites de tamanho e de conteúdo do zip (modelo/importacao.js). Nenhum conteúdo dos
 *    relatórios vai para o registro de execução, só contagens.
 * ===================================================================================== */

var GEDI = {
  SITE: 'https://dpi-ifpb.github.io/gedi/',
  PROJETO: 'gedi-351e0',
  API_KEY: 'AIzaSyAkaGnhXrE9x-LT9KHGB3Co-GiSH5J4VqI',   // chave pública do app web (a mesma do site); quem protege é a regra do Firestore
  FUSO: 'America/Sao_Paulo',
  AUTOR: 'Importação automática',
  PERIODO_DIAS: 30,          // procura submissões dos últimos N dias ainda não processadas
  MAX_EMAILS: 10,            // por verificação
  POR_GRAVACAO: 8,           // partes por gravação (o mesmo do envio manual)
  ARQUIVOS_MODELO: ['assets/js/lib/fflate.min.js', 'assets/js/modelo/tg-leitor.js', 'assets/js/modelo/integracoes.js', 'assets/js/modelo/importacao.js'],
};

/* ---------------- instalação (executar uma vez, pelo editor) ---------------- */
// cria o acionador de 15 em 15 minutos (apaga os antigos deste script)
function instalar(){
  ScriptApp.getProjectTriggers().forEach(function(t){ ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('verificar').timeBased().everyMinutes(15).create();
  Logger.log('Acionador criado: verificar() a cada 15 minutos.');
}
// mostra o identificador do cliente OAuth deste script (vai para a lista permitida do Firebase)
function mostrarClienteOAuth(){
  var partes = ScriptApp.getIdentityToken().split('.');
  var dados = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[1])).getDataAsString());
  Logger.log('Cliente OAuth (aud): ' + dados.aud + '\nConta: ' + dados.email);
}
// testa tudo sem importar nada: login no GEDI, agenda, código do site e caixa de e-mail
function testar(){
  var fb = entrarNoFirebase();
  var agenda = fb.ler('tg_automatica/agenda');
  var cod = carregarCodigo();
  var msgs = procurarEmails();
  Logger.log('GEDI: ok (' + fb.email + ') · agenda: ' + (agenda ? (agenda.ativa ? 'ativa' : 'desativada') : 'não criada') +
    ' · código v' + cod.versao + ' · e-mails candidatos: ' + msgs.length);
}

/* ---------------- verificação (acionada a cada 15 minutos) ---------------- */
function verificar(){
  var trava = LockService.getScriptLock();
  if(!trava.tryLock(5000)) return;            // uma verificação por vez
  try {
    var fb = entrarNoFirebase();
    var agenda = fb.ler('tg_automatica/agenda') || {};
    var estado = fb.ler('tg_automatica/estado') || {};
    var agora = new Date();
    var cod = carregarCodigo();
    var local = { data: Utilities.formatDate(agora, GEDI.FUSO, 'yyyy-MM-dd'), diaSemana: Number(Utilities.formatDate(agora, GEDI.FUSO, 'u')) % 7, hhmm: Utilities.formatDate(agora, GEDI.FUSO, 'HH:mm') };
    var janela = cod.janelaDaAgenda(agenda, local);
    var motivo = agenda.pedido ? 'pedido' : (janela && janela !== estado.ultimaJanela ? 'agenda' : null);
    if(!motivo) return;
    var res = executar(fb, cod, motivo);
    // registra a verificação e o estado; o pedido "verificar agora" é atendido
    var id = Utilities.formatDate(agora, GEDI.FUSO, 'yyyyMMddHHmmss') + '_' + Utilities.getUuid().slice(0, 4);
    var escritas = [
      fb.escrita('tg_automatica/estado/verificacoes/' + id, { motivo: motivo, emails: res.emails, arquivos: res.arquivos, importados: res.importados,
        revisao: res.revisao, identicos: res.identicos, erros: res.erros.slice(0, 20), versao: cod.versao, digitaisCodigo: cod.digitais }, ['em']),
      fb.escrita('tg_automatica/estado', { ultimaJanela: motivo === 'agenda' ? janela : (estado.ultimaJanela || null), versao: cod.versao,
        resultado: res.erros.length ? 'com erros' : 'ok' }, ['ultimaEm'], true),
    ];
    if(motivo === 'pedido') escritas.push(fb.escrita('tg_automatica/agenda', { pedido: null }, [], true));
    fb.gravar(escritas);
    Logger.log('Verificação (' + motivo + '): ' + res.emails + ' e-mail(s), ' + res.arquivos + ' arquivo(s), ' + res.importados + ' importado(s), ' +
      res.revisao + ' em revisão, ' + res.identicos + ' idêntico(s), ' + res.erros.length + ' erro(s).');
  } finally { trava.releaseLock(); }
}

// procura as submissões novas, abre os zips e importa os relatórios de todas elas juntos, na mesma ordem
// do envio manual (execuções antes de eventos; do e-mail mais antigo para o mais novo)
function executar(fb, cod, motivo){
  var res = { emails: 0, arquivos: 0, importados: 0, revisao: 0, identicos: 0, erros: [] };
  var msgs = procurarEmails(), lidos = [], leituras = [];
  for(var m = 0; m < msgs.length && lidos.length < GEDI.MAX_EMAILS; m++){
    var msgId = msgs[m].id;
    if(fb.ler('tg_automatica/estado/emails/' + msgId)) continue;   // já processado
    var info = { id: msgId, resumo: { arquivos: 0, importados: 0, revisao: 0, identicos: 0, erros: 0 } };
    lidos.push(info); res.emails++;
    try {
      var msg = lerEmail(msgId);
      info.recebidoEm = new Date(Number(msg.internalDate));
      anexosZip(msg).forEach(function(anexo){
        var bytes;
        try { bytes = baixarAnexo(msgId, anexo.attachmentId); }
        catch(e){ res.erros.push(anexo.filename + ': ' + e.message); info.resumo.erros++; info.tentarDeNovo = true; return; }
        try {
          cod.IMPORTACAO.abrir(anexo.filename, bytes, cod.fflate).forEach(function(a){
            res.arquivos++; info.resumo.arquivos++;
            var r = cod.IMPORTACAO.ler(a.nome, a.bytes);
            if(r.erros.length){ res.erros.push(a.nome + ': ' + r.erros[0]); info.resumo.erros++; } else { r._email = info; leituras.push(r); }
          });
        } catch(e){ res.erros.push(anexo.filename + ': ' + e.message); info.resumo.erros++; }
      });
    } catch(e){ res.erros.push('e-mail ' + msgId + ': ' + e.message); info.resumo.erros++; info.tentarDeNovo = true; }
  }
  cod.IMPORTACAO.ordenar(leituras).forEach(function(r){
    var info = r._email; delete r._email;
    try {
      var lotes = fb.listarLotes();
      cod.IMPORTACAO.conferir(r, contextoDaConferencia(fb, cod, lotes, r));
      if(r.jaImportado){ res.identicos++; info.resumo.identicos++; return; }
      var plano = cod.IMPORTACAO.plano(r, { origem: 'automatica', criadoPor: GEDI.AUTOR, conta: fb.email,
        email: { id: info.id, recebidoEm: info.recebidoEm }, carimbo: Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHHmmss'), sufixo: Utilities.getUuid().slice(0, 4) });
      gravarPlano(fb, plano);
      if(plano.lote.status === 'revisao'){ res.revisao++; info.resumo.revisao++; }
      else {
        res.importados++; info.resumo.importados++;
        // como no envio manual: só as importações mais recentes guardam as linhas
        cod.lotesParaDescartar(fb.listarLotes(), r.tipo, r.ano).forEach(function(l){ descartarPartes(fb, l.id); });
      }
    } catch(e){ res.erros.push(r.arquivo + ': ' + e.message); info.resumo.erros++; info.tentarDeNovo = true; }
  });
  // e-mails processados não são lidos de novo; os que tiveram falha de comunicação (Gmail ou banco) voltam na
  // próxima verificação — o que já foi importado deles aparece como idêntico e é ignorado
  lidos.filter(function(info){ return !info.tentarDeNovo; }).forEach(function(info){ fb.gravar([fb.escrita('tg_automatica/estado/emails/' + info.id, info.resumo, ['em'])]); });
  return res;
}

// o mesmo contexto da conferência do envio manual (controle/integracoes.js · contextoDaConferenciaTG)
function contextoDaConferencia(fb, cod, lotes, r){
  var vigente = cod.loteVigenteEm(lotes, r.tipo, r.ano);
  var tipoPar = cod.IMPORTACAO.parDe(r.tipo), par = tipoPar ? cod.loteVigenteEm(lotes, tipoPar, r.ano) : null;
  var linhas = function(l){ return cod.TG.expandir(l.tipo, fb.lerPartes(l.id), l.nomes); };
  return {
    vigente: vigente, linhasVigente: vigente ? linhas(vigente) : [],
    par: par, linhasPar: par ? linhas(par) : null,
    digitais: new Set(lotes.filter(function(l){ return l.status !== 'removido'; }).map(function(l){ return l.digital; })),
  };
}

// grava o plano: o lote, as primeiras partes e o histórico juntos; as demais partes em seguida
function gravarPlano(fb, plano){
  var base = 'tg_lotes/' + plano.id;
  var parte = function(i){ return fb.escrita(base + '/partes/p' + ('00' + i).slice(-3), { linhas: plano.partes[i] }, [], false, true); };
  var primeiras = [fb.escrita(base, plano.lote, ['criadoEm'], false, true)];
  for(var i = 0; i < Math.min(GEDI.POR_GRAVACAO, plano.partes.length); i++) primeiras.push(parte(i));
  primeiras.push(fb.escrita('historico/tg_lotes_' + plano.id + '_1', plano.historico, ['em'], false, true));
  fb.gravar(primeiras);
  try {
    for(var j = GEDI.POR_GRAVACAO; j < plano.partes.length; j += GEDI.POR_GRAVACAO){
      var lote = [];
      for(var k = j; k < Math.min(j + GEDI.POR_GRAVACAO, plano.partes.length); k++) lote.push(parte(k));
      fb.gravar(lote);
    }
  } catch(e){
    // incompleta: fica removida, com motivo (o mesmo do envio manual)
    fb.gravar([fb.escrita(base, { status: 'removido', motivo: 'Envio interrompido: nem todas as partes do arquivo foram gravadas. Envie o arquivo de novo.',
      removidoPor: fb.email }, ['removidoEm'], true)]);
    throw e;
  }
}
function descartarPartes(fb, loteId){
  var nomes = fb.listarNomes('tg_lotes/' + loteId + '/partes');
  var escritas = nomes.map(function(n){ return { delete: n }; });
  escritas.push(fb.escrita('tg_lotes/' + loteId, { partesDescartadas: true }, [], true));
  fb.gravar(escritas);
}

/* ---------------- código do GEDI (o mesmo do site) ---------------- */
// endereço do site (pode ser trocado na propriedade SITE do script, se o GEDI mudar de endereço)
function siteGEDI(){ var s = (PropertiesService.getScriptProperties().getProperty('SITE') || GEDI.SITE).trim(); return /\/$/.test(s) ? s : s + '/'; }
function carregarCodigo(){
  var site = siteGEDI();
  var versao = JSON.parse(buscar(site + 'versao.json?t=' + Date.now()).getContentText()).versao;
  var fontes = GEDI.ARQUIVOS_MODELO.map(function(arq){ return buscar(site + arq + '?v=' + versao).getContentText('UTF-8'); });
  var digitais = {};
  GEDI.ARQUIVOS_MODELO.forEach(function(arq, i){
    digitais[arq.split('/').pop()] = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, fontes[i], Utilities.Charset.UTF_8)
      .map(function(b){ return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  });
  // os arquivos do modelo rodam isolados, como no navegador, e devolvem só o que a importação usa
  var fabrica = new Function(
    'var module = { exports: {} }, exports = module.exports;\n' + fontes[0] + '\nvar fflate = module.exports; module = undefined; exports = undefined;\n' +
    fontes[1] + '\n' + fontes[2] + '\n' + fontes[3] + '\n' +
    'return { fflate: fflate, TG: TG, IMPORTACAO: IMPORTACAO, loteVigenteEm: loteVigenteEm, lotesParaDescartar: lotesParaDescartar, janelaDaAgenda: janelaDaAgenda };');
  var cod = fabrica();
  cod.versao = versao; cod.digitais = digitais;
  return cod;
}
function buscar(url){
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if(r.getResponseCode() !== 200) throw new Error('não foi possível carregar ' + url.split('?')[0] + ' (HTTP ' + r.getResponseCode() + ')');
  return r;
}

/* ---------------- Gmail (só leitura) ----------------
 * Pelo serviço avançado "Gmail API" do Apps Script (declarado no appsscript.json), que já habilita a API
 * no projeto do script; o acesso pedido é só leitura (gmail.readonly). */
function procurarEmails(){
  var p = PropertiesService.getScriptProperties();
  var remetentes = (p.getProperty('REMETENTES') || '').split(',').map(function(s){ return s.trim(); }).filter(String);
  if(!remetentes.length) throw new Error('defina REMETENTES nas Propriedades do script');
  var assunto = (p.getProperty('ASSUNTO') || '').trim();
  var q = 'from:(' + remetentes.join(' OR ') + ') has:attachment filename:zip newer_than:' + GEDI.PERIODO_DIAS + 'd' + (assunto ? ' subject:(' + assunto + ')' : '');
  var r = gmail(function(){ return Gmail.Users.Messages.list('me', { q: q, maxResults: 50 }); });
  return (r.messages || []).reverse();   // do mais antigo para o mais novo
}
function gmail(chamada){
  if(typeof Gmail === 'undefined') throw new Error('o serviço Gmail API não está ativo no projeto: cole de novo o appsscript.json (veja o LEIA-ME)');
  try { return chamada(); }
  catch(e){ throw new Error('Gmail: ' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
}
function lerEmail(msgId){ return gmail(function(){ return Gmail.Users.Messages.get('me', msgId, { format: 'full' }); }); }
function anexosZip(msg){
  var achados = [];
  (function andar(p){
    if(!p) return;
    if(p.filename && /\.zip$/i.test(p.filename) && p.body && p.body.attachmentId) achados.push({ filename: p.filename, attachmentId: p.body.attachmentId, tamanho: p.body.size });
    (p.parts || []).forEach(andar);
  })(msg.payload);
  return achados;
}
function baixarAnexo(msgId, anexoId){
  var a = gmail(function(){ return Gmail.Users.Messages.Attachments.get('me', msgId, anexoId); });
  // o serviço devolve o conteúdo em base64 "web safe" (texto) ou já em bytes, conforme a versão
  var bytes = typeof a.data === 'string' ? Utilities.base64DecodeWebSafe(a.data) : a.data;
  var u = new Uint8Array(bytes.length);
  for(var i = 0; i < bytes.length; i++) u[i] = bytes[i] & 0xFF;
  return u;
}

/* ---------------- Firebase (Auth + Firestore REST, como a conta do GEDI) ---------------- */
function entrarNoFirebase(){
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + GEDI.API_KEY, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ postBody: 'id_token=' + ScriptApp.getIdentityToken() + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true }),
  });
  if(r.getResponseCode() !== 200) throw new Error('não foi possível entrar no GEDI (HTTP ' + r.getResponseCode() + '). Veja o passo do cliente OAuth no LEIA-ME.');
  var sessao = JSON.parse(r.getContentText());
  return firestore(sessao.idToken, String(sessao.email || '').toLowerCase());
}
function firestore(token, email){
  var raiz = 'projects/' + GEDI.PROJETO + '/databases/(default)/documents';
  var url = 'https://firestore.googleapis.com/v1/' + raiz;
  var chamar = function(metodo, caminho, corpo){
    var op = { method: metodo, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
    if(corpo){ op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
    var r = UrlFetchApp.fetch(url + caminho, op);
    var c = r.getResponseCode();
    if(c === 404) return null;
    if(c !== 200) throw new Error('Firestore respondeu HTTP ' + c + ' em ' + caminho.split('?')[0].replace(/\/partes\/.*/, '/partes'));
    return JSON.parse(r.getContentText());
  };
  var fb = {
    email: email,
    ler: function(caminho){ var d = chamar('get', '/' + caminho); return d ? deValor({ mapValue: { fields: d.fields || {} } }) : null; },
    listarNomes: function(colecao){
      var nomes = [], tok = '';
      do { var d = chamar('get', '/' + colecao + '?pageSize=300&mask.fieldPaths=__name__' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){ nomes.push(x.name); }); tok = d.nextPageToken || ''; } while(tok);
      return nomes;
    },
    lerPartes: function(loteId){
      var docs = [], tok = '';
      do { var d = chamar('get', '/tg_lotes/' + loteId + '/partes?pageSize=50' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){ docs.push(x); }); tok = d.nextPageToken || ''; } while(tok);
      docs.sort(function(a, b){ return a.name < b.name ? -1 : 1; });
      var linhas = [];
      docs.forEach(function(x){ (deValor((x.fields || {}).linhas || { arrayValue: {} }) || []).forEach(function(l){ linhas.push(l); }); });
      return linhas;
    },
    // importações (sem as linhas), da mais recente para a mais antiga — como Repo.integracoes.listarLotes
    listarLotes: function(){
      var lotes = [], tok = '';
      do { var d = chamar('get', '/tg_lotes?pageSize=300' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){
          var v = deValor({ mapValue: { fields: x.fields || {} } });
          lotes.push({ id: x.name.split('/').pop(), tipo: v.tipo, ano: v.ano, digital: v.digital || '', nomes: v.nomes || {}, resumo: v.resumo || {},
            status: v.status || 'ativo', partesDescartadas: !!v.partesDescartadas, em: v.criadoEm || null });
        }); tok = d.nextPageToken || ''; } while(tok);
      return lotes.sort(function(a, b){ return (b.em || 0) - (a.em || 0); });
    },
    // uma escrita: campos (com marca de hora do servidor em "carimbos"); mesclar = só esses campos; novo = o documento não pode existir
    escrita: function(caminho, dados, carimbos, mesclar, novo){
      var w = { update: { name: raiz + '/' + caminho, fields: paraValor(dados).mapValue.fields } };
      if(mesclar) w.updateMask = { fieldPaths: Object.keys(dados).map(function(k){ return '`' + k + '`'; }) };
      if(carimbos && carimbos.length) w.updateTransforms = carimbos.map(function(c){ return { fieldPath: c, setToServerValue: 'REQUEST_TIME' }; });
      if(novo) w.currentDocument = { exists: false };
      return w;
    },
    gravar: function(escritas){
      escritas.forEach(function(w){ if(w.delete && w.delete.indexOf('projects/') !== 0) w.delete = raiz + '/' + w.delete; });
      chamar('post', ':commit', { writes: escritas });
    },
  };
  return fb;
}
// valores do Firestore (REST) ⇄ JavaScript, com os mesmos tipos que o SDK do navegador grava
function paraValor(v){
  if(v === null || v === undefined) return { nullValue: null };
  if(v instanceof Date) return { timestampValue: v.toISOString() };
  if(Array.isArray(v)) return { arrayValue: { values: v.map(paraValor) } };
  switch(typeof v){
    case 'boolean': return { booleanValue: v };
    case 'number': return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    case 'string': return { stringValue: v };
    case 'object': var f = {}; Object.keys(v).forEach(function(k){ if(v[k] !== undefined) f[k] = paraValor(v[k]); }); return { mapValue: { fields: f } };
  }
  throw new Error('tipo não suportado: ' + typeof v);
}
function deValor(x){
  if(!x) return null;
  if('nullValue' in x) return null;
  if('booleanValue' in x) return x.booleanValue;
  if('integerValue' in x) return Number(x.integerValue);
  if('doubleValue' in x) return x.doubleValue;
  if('stringValue' in x) return x.stringValue;
  if('timestampValue' in x) return new Date(x.timestampValue);
  if('arrayValue' in x) return (x.arrayValue.values || []).map(deValor);
  if('mapValue' in x){ var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function(k){ o[k] = deValor(f[k]); }); return o; }
  return null;
}
