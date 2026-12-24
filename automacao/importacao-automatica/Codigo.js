/* =====================================================================================
 * GEDI · Importação automática: submissões do Tesouro Gerencial e obras do ObrasGov
 * Google Apps Script instalado na conta do GEDI (ver LEIA-ME.md nesta pasta).
 *
 * Obras (desde a 6.13): na hora da agenda própria (obras_automatica/agenda) ou quando o administrador pede
 * "Importar agora", consulta a API pública do ObrasGov (sem autenticação), pelo CNPJ da configuração (6.13.1) e grava as obras normalizadas
 * pelo modelo do site (modelo/obras.js). Se a API falhar, nada é gravado e a importação anterior continua.
 * Em cada acionamento roda uma coisa só: o Tesouro Gerencial tem a vez; depois as obras; sem nenhuma das duas,
 * o resumo financeiro das obras é refeito se alguma importação mudou (6.14).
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
  POR_GRAVACAO: 8,           // no máximo 8 partes por gravação (o mesmo do envio manual)
  BYTES_GRAVACAO: 700000,    // e no máximo ~700 KB de texto por gravação (v6.35.2: era 1,5 MB); se ainda for grande, a gravação se divide sozinha
                             // ("Transaction too big"; cada linha também conta no índice) — v6.30.2
  ARQUIVOS_MODELO: ['assets/js/lib/fflate.min.js', 'assets/js/modelo/tg-leitor.js', 'assets/js/modelo/integracoes.js', 'assets/js/modelo/importacao.js', 'assets/js/modelo/obras.js', 'assets/js/modelo/contratos.js'],
  OBRAS_PAUSA_MS: 300,       // pausa entre as consultas de uma obra e da seguinte
  OBRAS_TENTATIVAS: 3,       // cada chamada que falha é repetida até 3 vezes
  OBRAS_LIMITE_MS: 5 * 60 * 1000,   // o Apps Script encerra em 6 minutos: passou disso, desiste sem gravar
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
  var agObras = fb.ler('obras_automatica/agenda');
  var api = apiObras();
  var cnpj = cod.cnpjDaAgenda(agObras);
  var r = api.json('/projeto-investimento?cnpj_organizacao_resp=' + cnpj + '&pagina=1&tamanho_da_pagina=1');
  Logger.log('GEDI: ok (' + fb.email + ') · agenda: ' + (agenda ? (agenda.ativa ? 'ativa' : 'desativada') : 'não criada') +
    ' · código v' + cod.versao + ' · e-mails candidatos: ' + msgs.length +
    ' · ObrasGov: ' + ((r && r.total_items) || 0) + ' obra(s) do CNPJ ' + cnpj + ' · agenda das obras: ' + (agObras ? (agObras.ativa ? 'ativa' : 'desativada') : 'não criada'));
}

/* ---------------- verificação (acionada a cada 15 minutos) ---------------- */
function verificar(){
  var trava = LockService.getScriptLock();
  if(!trava.tryLock(5000)) return;            // uma verificação por vez
  var fb = null;
  try {
    fb = entrarNoFirebase();
    var agenda = fb.ler('tg_automatica/agenda') || {};
    var estado = fb.ler('tg_automatica/estado') || {};
    var agora = new Date();
    var cod = carregarCodigo();
    var local = { data: Utilities.formatDate(agora, GEDI.FUSO, 'yyyy-MM-dd'), diaSemana: Number(Utilities.formatDate(agora, GEDI.FUSO, 'u')) % 7, hhmm: Utilities.formatDate(agora, GEDI.FUSO, 'HH:mm') };
    var janela = cod.janelaDaAgenda(agenda, local);
    var motivo = agenda.pedido ? 'pedido' : (janela && janela !== estado.ultimaJanela ? 'agenda' : null);
    // v6.40: no dia 1 (ou no primeiro dia em que a verificação rodar no mês), e-mail a quem importa o Contratos.gov.br
    try { avisarContratosGov(fb, estado, agora); } catch(e){ Logger.log('ContratosGov · aviso: erro: ' + String(e && e.message || e).slice(0, 200)); }
    // sem Tesouro Gerencial nesta vez: as obras podem rodar; sem obras, o resumo financeiro das obras, se ficou velho
    if(!motivo){
      if(!verificarObras(fb, cod, local)){
        var feito = false;
        try { feito = atualizarFinanceiroObras(fb, cod); } catch(e){ Logger.log('Obras · resumo financeiro: erro: ' + String(e && e.message || e).slice(0, 200)); }
        // v6.37: sem nada mais a fazer, a base de contratos e o cruzamento com as obras, se alguma importação mudou
        if(!feito) try { atualizarContratos(fb, cod); } catch(e){ Logger.log('Contratos · base: erro: ' + String(e && e.message || e).slice(0, 300)); }
      }
      return;
    }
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
    // v6.37: o resumo vai por e-mail a todos os administradores (o que entrou, o que ficou em revisão, os erros e o que não chegou)
    try { enviarResumoImportacao(fb, cod, motivo, res, agora); } catch(e){ Logger.log('Resumo por e-mail não enviado: ' + String(e && e.message || e).slice(0, 200)); }
  } finally {
    if(fb) try { registrarLeituras(fb); } catch(e){ Logger.log('Aviso · leituras não registradas: ' + String(e && e.message || e).slice(0, 200)); }
    trava.releaseLock();
  }
}
// v6.31: as leituras desta execução em uso_leituras/{dia}_{conta} (as mesmas contas dos navegadores; tela
// "importacao_automatica"), para a tela Administração → Leituras do banco
function registrarLeituras(fb){
  var l = fb.leituras;
  if(!l.total) return;
  var dia = Utilities.formatDate(new Date(), GEDI.FUSO, 'yyyy-MM-dd');
  var inc = function(c, n){ return { fieldPath: c, increment: { integerValue: String(n) } }; };
  var tr = [inc('total', l.total), inc('tela.importacao_automatica', l.total), { fieldPath: 'atualizadoEm', setToServerValue: 'REQUEST_TIME' }];
  Object.keys(l.col).forEach(function(k){ tr.push(inc('col.' + k, l.col[k])); });
  fb.gravar([{ update: { name: fb.nome('uso_leituras/' + dia + '_' + fb.email), fields: paraValor({ dia: dia, email: fb.email }).mapValue.fields },
    updateMask: { fieldPaths: ['dia', 'email'] }, updateTransforms: tr }]);
}

// procura as submissões novas, abre os zips e importa os relatórios de todas elas juntos, na mesma ordem
// do envio manual (execuções antes de eventos; do e-mail mais antigo para o mais novo)
function executar(fb, cod, motivo){
  var res = { emails: 0, arquivos: 0, importados: 0, revisao: 0, identicos: 0, erros: [], itens: [] };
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
  var lotesDaExecucao = null;
  cod.IMPORTACAO.ordenar(leituras).forEach(function(r){
    var info = r._email; delete r._email;
    try {
      var lotes = lotesDaExecucao || (lotesDaExecucao = fb.listarLotes());   // v6.31: relida só depois de uma gravação
      cod.IMPORTACAO.conferir(r, contextoDaConferencia(fb, cod, lotes, r));
      var item = { tipo: r.tipo, ano: r.ano, anos: r.anos || null, arquivo: r.arquivo, cobreAte: r.cobreAte || null };
      res.itens.push(item);
      if(r.jaImportado){
        item.situacao = 'idêntico ao vigente';
        res.identicos++; info.resumo.identicos++;
        // idêntico ao vigente: a fonte foi conferida agora, sem mudanças (a etiqueta fica verde e com a data do dia)
        // O carimbo não muda dado nenhum: se falhar, fica só o aviso no log (o e-mail não volta e não conta como erro).
        if(r.identico && r.vigente){
          try { fb.gravar([carimbo(fb, 'tg_lotes/' + r.vigente.id, 'conferidoEm'), versaoLotes(fb)]); }
          catch(e){ Logger.log('Aviso · conferido não registrado em tg_lotes/' + r.vigente.id + ' (' + r.tipo + ' ' + r.ano + ', status ' + r.vigente.status + '): ' + e.message); }
          // execução conferida: a etiqueta "Execução" do Panorama das Obras acompanha (se o resumo já existe)
          if(r.tipo === 'execucao') try { fb.gravar([carimbo(fb, 'obras_financeiro/atual', 'execucaoConferidoEm')]); } catch(e){ /* resumo ainda não calculado */ }
        }
        return;
      }
      var plano = cod.IMPORTACAO.plano(r, { origem: 'automatica', criadoPor: GEDI.AUTOR, conta: fb.email,
        email: { id: info.id, recebidoEm: info.recebidoEm }, carimbo: Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHHmmss'), sufixo: Utilities.getUuid().slice(0, 4) });
      lotesDaExecucao = null;
      gravarPlano(fb, plano);
      if(plano.lote.status === 'revisao'){ res.revisao++; info.resumo.revisao++; item.situacao = 'aguardando revisão (' + (plano.lote.motivosRevisao || []).join('; ') + ')'; }
      else {
        res.importados++; info.resumo.importados++; item.situacao = 'importado';
        // como no envio manual: só as importações mais recentes guardam as linhas
        cod.lotesParaDescartar(fb.listarLotes(), r.tipo, r.ano).forEach(function(l){ descartarPartes(fb, l.id, l.privado); });
        lotesDaExecucao = null;
      }
    } catch(e){ res.erros.push(r.arquivo + ': ' + e.message); info.resumo.erros++; info.tentarDeNovo = true; if(item) item.situacao = 'erro: ' + e.message; }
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

// partes em grupos para gravar: até POR_GRAVACAO partes e até BYTES_GRAVACAO de texto em cada grupo (v6.30.2:
// as ordens bancárias do ano inteiro, com observações longas, passaram do limite de tamanho de um envio)
function gruposDePartes(partes){
  var grupos = [], atual = [], bytes = 0;
  partes.forEach(function(linhas, i){
    var b = JSON.stringify(linhas).length;
    if(atual.length && (atual.length >= GEDI.POR_GRAVACAO || bytes + b > GEDI.BYTES_GRAVACAO)){ grupos.push(atual); atual = []; bytes = 0; }
    atual.push(i); bytes += b;
  });
  if(atual.length) grupos.push(atual);
  return grupos;
}
// v6.35.2 · o Firestore recusa uma gravação grande demais ("Transaction too big"): nesse caso o grupo se divide
// ao meio e cada metade é gravada em seguida (até uma escrita por vez); outros erros seguem adiante como antes
function grandeDemais(e){ return /Transaction too big|Decrease transaction size|payload size|too large/i.test(String(e && e.message || e)); }
function gravarDividindo(fb, escritas, rotulo){
  try { fb.gravar(escritas); }
  catch(e){
    if(!grandeDemais(e)) throw e;
    if(escritas.length < 2) throw new Error(rotulo + ': uma única parte passou do limite do Firestore (' + String(e.message || e).slice(0, 120) + ')');
    var meio = Math.ceil(escritas.length / 2);
    gravarDividindo(fb, escritas.slice(0, meio), rotulo);
    gravarDividindo(fb, escritas.slice(meio), rotulo);
  }
}
// grava o plano: o lote, o primeiro grupo de partes e o histórico juntos; os demais grupos em seguida
function gravarPlano(fb, plano){
  var base = 'tg_lotes/' + plano.id, privado = plano.privado || [];
  var parte = function(i){ return fb.escrita(base + '/partes/p' + ('00' + i).slice(-3), { linhas: plano.partes[i] }, [], false, true); };
  var grupos = gruposDePartes(plano.partes);
  var cabeca = function(lista){
    return [fb.escrita(base, plano.lote, ['criadoEm'], false, true)].concat(lista.map(parte))
      .concat([fb.escrita('historico/tg_lotes_' + plano.id + '_1', plano.historico, ['em'], false, true), versaoLotes(fb)]);
  };
  // 1ª gravação: o lote, o histórico e o primeiro grupo; se for grande demais, vai com uma parte só e o resto do grupo segue depois
  var primeiro = grupos[0] || [], depois = [];
  try { fb.gravar(cabeca(primeiro)); }
  catch(e){
    if(!grandeDemais(e) || primeiro.length < 2) throw e;
    fb.gravar(cabeca(primeiro.slice(0, 1)));
    depois = primeiro.slice(1);
  }
  try {
    if(depois.length) gravarDividindo(fb, depois.map(parte), 'partes do arquivo');
    for(var g = 1; g < grupos.length; g++) gravarDividindo(fb, grupos[g].map(parte), 'partes do arquivo');
    // ordens bancárias: o CPF completo (OB → CPF), à parte, em pag_privado (só a conta do GEDI lê); grupos pelo tamanho também
    var gp = gruposDePartes(privado);
    gp.forEach(function(grupo){
      gravarDividindo(fb, grupo.map(function(y){ return fb.escrita('pag_privado/' + plano.id + '/partes/p' + ('00' + y).slice(-3), { texto: privado[y] }, [], false, true); }), 'CPFs das ordens bancárias');
    });
  } catch(e){
    // incompleta: fica removida, com motivo (o mesmo do envio manual)
    fb.gravar([fb.escrita(base, { status: 'removido', motivo: 'Envio interrompido: nem todas as partes do arquivo foram gravadas. Envie o arquivo de novo.',
      removidoPor: fb.email }, ['removidoEm'], true), versaoLotes(fb)]);
    throw e;
  }
}
function descartarPartes(fb, loteId, nPrivado){
  var nomes = fb.listarNomes('tg_lotes/' + loteId + '/partes');
  var escritas = nomes.map(function(n){ return { delete: n }; });
  for(var i = 0; i < (nPrivado || 0); i++) escritas.push({ delete: 'pag_privado/' + loteId + '/partes/p' + ('00' + i).slice(-3) });
  escritas.push(fb.escrita('tg_lotes/' + loteId, { partesDescartadas: true }, [], true));
  escritas.push(versaoLotes(fb));
  fb.gravar(escritas);
}

// v6.31: toda mudança em tg_lotes sobe a versão de tg_meta/lotes (na mesma gravação). Os navegadores guardam a lista
// das importações e só a releem quando essa versão muda (1 leitura em vez da lista inteira).
function versaoLotes(fb){
  return { transform: { document: fb.nome('tg_meta/lotes'), fieldTransforms: [
    { fieldPath: 'versao', increment: { integerValue: '1' } }, { fieldPath: 'atualizadoEm', setToServerValue: 'REQUEST_TIME' }] } };
}
// marca a importação vigente como conferida agora (só o carimbo conferidoEm; o documento precisa existir)
// — com outros campos junto (ex.: fonteAtualizadaEm das obras): uma escrita com máscara desses campos + o carimbo
function conferido(fb, caminho, campo){
  var w = fb.escrita(caminho, {}, [campo || 'conferidoEm'], true);
  w.currentDocument = { exists: true };
  return w;
}
// — só o carimbo: uma escrita de transformação, que não toca em nenhum outro campo. (Uma escrita "update" com a
// máscara vazia pode ser tratada como substituição do documento inteiro, e as regras a recusam: HTTP 403.)
function carimbo(fb, caminho, campo){
  return { transform: { document: fb.nome(caminho), fieldTransforms: [{ fieldPath: campo, setToServerValue: 'REQUEST_TIME' }] }, currentDocument: { exists: true } };
}

/* ---------------- resumo da importação por e-mail (v6.37) ----------------
 * A cada verificação da caixa (agenda ou "Verificar agora"), um e-mail a todos os administradores do GEDI (perfil
 * "administrador", ativos): os relatórios importados, os que ficaram em revisão, os idênticos, os erros e os relatórios
 * que não chegaram nesta verificação. Só contagens, nomes de arquivo e datas: nenhum dado dos relatórios. */
function enviarResumoImportacao(fb, cod, motivo, res, agora){
  var admins = fb.listarDocs('usuarios').filter(function(d){ return (d.dados.perfis || []).indexOf('administrador') >= 0 && d.dados.ativo !== false; })
    .map(function(d){ return d.id; }).filter(function(e){ return /@/.test(e); });
  if(!admins.length){ Logger.log('Resumo por e-mail: nenhum administrador cadastrado.'); return; }
  var R = cod.TG.RELATORIOS_TG, quando = Utilities.formatDate(agora, GEDI.FUSO, 'dd/MM/yyyy HH:mm');
  var nome = function(x){ return (R[x.tipo] ? R[x.tipo].nome : x.tipo) + ' ' + (x.anos && x.anos.length > 1 ? x.anos[0] + '–' + x.anos[x.anos.length - 1] : (x.ano || '')); };
  var data = function(iso){ return iso ? String(iso).split('-').reverse().join('/') : ''; };
  var chegaram = {}; res.itens.forEach(function(x){ chegaram[x.tipo] = true; });
  var faltaram = Object.keys(R).filter(function(t){ return !chegaram[t]; }).map(function(t){ return R[t].nome; });
  var linhas = [];
  linhas.push('Verificação da caixa de e-mail do GEDI em ' + quando + ' (' + (motivo === 'pedido' ? 'pedida na aplicação' : 'pela agenda') + ').');
  linhas.push('');
  linhas.push(res.emails ? res.emails + ' e-mail(s) novo(s) do Tesouro Gerencial, ' + res.arquivos + ' arquivo(s).' : 'Nenhum e-mail novo do Tesouro Gerencial: nada foi importado.');
  var grupo = function(titulo, lista){ if(!lista.length) return; linhas.push(''); linhas.push(titulo); lista.forEach(function(x){ linhas.push(' • ' + x); }); };
  grupo('Importados (' + res.importados + '):', res.itens.filter(function(x){ return x.situacao === 'importado'; }).map(function(x){ return nome(x) + (x.cobreAte ? ' · dados até ' + data(x.cobreAte) : '') + ' · ' + x.arquivo; }));
  grupo('Aguardando revisão (' + res.revisao + '): só valem depois de aprovados em Integrações → Tesouro Gerencial.', res.itens.filter(function(x){ return /^aguardando/.test(x.situacao || ''); }).map(function(x){ return nome(x) + ' · ' + x.situacao.replace(/^aguardando revisão /, ''); }));
  grupo('Idênticos ao vigente (' + res.identicos + '): sem mudanças; a fonte fica conferida hoje.', res.itens.filter(function(x){ return x.situacao === 'idêntico ao vigente'; }).map(nome));
  grupo('Erros (' + res.erros.length + '):', res.erros.slice(0, 20));
  if(faltaram.length){ linhas.push(''); linhas.push('Não chegaram nesta verificação (não estavam na caixa): ' + faltaram.join(', ') + '.'); }
  linhas.push('');
  linhas.push('GEDI: ' + siteGEDI() + ' (menu Integrações → Tesouro Gerencial).');
  linhas.push('Este e-mail é enviado a cada verificação aos administradores do GEDI.');
  var assunto = 'GEDI · importação de ' + Utilities.formatDate(agora, GEDI.FUSO, 'dd/MM') + ': ' + (res.erros.length ? res.erros.length + ' erro(s)' : res.importados + ' importado(s)')
    + (res.revisao ? ', ' + res.revisao + ' em revisão' : '') + (!res.emails ? ' · nenhum arquivo recebido' : '');
  MailApp.sendEmail({ to: admins.join(','), subject: assunto, body: linhas.join('\n'), name: 'GEDI' });
  Logger.log('Resumo por e-mail enviado a ' + admins.length + ' administrador(es).');
}

/* ---------------- Contratos.gov.br (v6.40) ----------------
 * A situação dos contratos vem da exportação mensal do Contratos.gov.br (importada no site, Integrações → Contratos.gov.br).
 * No primeiro dia do mês, e-mail a quem importa (administrador, gestor de planejamento e a permissão
 * importa_contratosgov), se faltar a importação do mês de alguma UG acompanhada. Um e-mail por mês (tg_automatica/estado.avisoCtGov). */
function avisarContratosGov(fb, estado, agora){
  var mes = Utilities.formatDate(agora, GEDI.FUSO, 'yyyy-MM');
  if(estado.avisoCtGov === mes) return;
  var meta = fb.ler('contratosgov_meta/situacao') || {};
  var ugs = (meta.ugs && meta.ugs.length) ? meta.ugs : ['158138'], por = meta.porUg || {};
  var pend = ugs.filter(function(u){ return !por[u] || por[u].mes !== mes; });
  var gravar = function(){ fb.gravar([fb.escrita('tg_automatica/estado', { avisoCtGov: mes }, [], true)]); };
  if(!pend.length){ gravar(); return; }
  var quem = fb.listarDocs('usuarios').filter(function(d){ var p = d.dados.perfis || [];
    return d.dados.ativo !== false && (p.indexOf('administrador') >= 0 || p.indexOf('gestor_planejamento') >= 0 || p.indexOf('importa_contratosgov') >= 0); })
    .map(function(d){ return d.id; }).filter(function(e){ return /@/.test(e); });
  if(!quem.length){ gravar(); return; }
  var nomeMes = Utilities.formatDate(agora, GEDI.FUSO, 'MM/yyyy');
  var corpo = ['A situação dos contratos (vigência, aditivos, encerramento) vem da exportação mensal do ContratosGov.', '',
    'Falta a importação de ' + nomeMes + ' das UGs: ' + pend.join(', ') + '.', '',
    'No ContratosGov (contratos.gov.br): Gestão Contratual → Contratos, sem filtrar a situação, exportar em CSV.',
    'No GEDI: ' + siteGEDI() + ' (menu Integrações → ContratosGov → Enviar arquivo).', '',
    'O GEDI mostra um aviso a cada acesso até a importação do mês ser feita.'];
  MailApp.sendEmail({ to: quem.join(','), subject: 'GEDI · ContratosGov: exportar e importar os contratos de ' + nomeMes, body: corpo.join('\n'), name: 'GEDI' });
  gravar();
  Logger.log('ContratosGov · aviso enviado a ' + quem.length + ' pessoa(s); pendentes: ' + pend.join(', '));
}

/* ---------------- contratos (v6.37) ----------------
 * Base de contratos de cada exercício (contratos_base/{ano} + partes) e o cruzamento com as obras (contratos_obras/atual),
 * montados com o modelo do site (modelo/contratos.js) a partir das importações vigentes: "Contratos" do exercício, todas
 * as "Contratos e identificações" e as ordens bancárias do exercício (natureza paga a cada CNPJ, para a categoria).
 * Roda quando a lista de importações ou a consulta às obras mudou (prévia de 3 leituras, como o resumo financeiro das obras). */
function atualizarContratos(fb, cod){
  var atual = fb.ler('contratos_obras/atual');
  var meta = fb.ler('tg_meta/lotes') || {};
  var estObras = fb.ler('obras_automatica/estado') || {};
  var previa = String(meta.versao || 0) + '|' + String(estObras.ultimaEm && estObras.ultimaEm.getTime ? estObras.ultimaEm.getTime() : (estObras.ultimaEm || '')) + '|' + (cod.digitais['contratos.js'] || '');
  if(meta.versao && atual && atual.previa === previa) return false;
  var lotes = fb.listarLotes();
  var ativos = function(tipo){ return lotes.filter(function(l){ return l.tipo === tipo && l.status === 'ativo' && !l.partesDescartadas; }); };
  var anosCt = ativos('contratos').map(function(l){ return l.ano; }).filter(function(a, i, v){ return v.indexOf(a) === i; }).sort();
  var anosId = ativos('contratosId').map(function(l){ return l.ano; }).filter(function(a, i, v){ return v.indexOf(a) === i; }).sort();
  var idLotes = anosId.map(function(a){ return cod.loteVigenteEm(lotes, 'contratosId', a); }).filter(Boolean);
  var idents = null;
  var bases = [];
  anosCt.forEach(function(ano){
    var vig = cod.loteVigenteEm(lotes, 'contratos', ano), pag = cod.loteVigenteEm(lotes, 'pagamentos', ano);
    var chave = [vig.id, idLotes.map(function(l){ return l.id; }).join(','), pag ? pag.id : '-', cod.digitais['contratos.js'] || ''].join('|');
    var doc = fb.ler('contratos_base/' + ano);
    if(doc && doc.chave === chave){
      var partes = fb.listarDocs('contratos_base/' + ano + '/partes').sort(function(a, b){ return a.id < b.id ? -1 : 1; });
      var lst = []; partes.forEach(function(p){ (p.dados.linhas || []).forEach(function(t){ lst.push(cod.ctExpandir(t)); }); });
      bases.push({ ano: ano, ate: doc.ate, chave: chave, contratos: lst });
      return;
    }
    if(!idents) idents = idLotes.map(function(l){ return cod.TG.expandir('contratosId', fb.lerPartes(l.id), l.nomes); });
    var saldos = { ano: ano, cobreAte: vig.resumo.cobreAte || null, linhas: cod.TG.expandir('contratos', fb.lerPartes(vig.id), vig.nomes) };
    var nat = pag ? cod.ctNaturezaPorFavorecido(cod.TG.expandir('pagamentos', fb.lerPartes(pag.id), pag.nomes)) : {};
    var base = cod.ctMontarBase(saldos, idents, nat);
    var linhas = base.contratos.map(cod.ctCompactar), n = Math.max(1, Math.ceil(linhas.length / cod.CT_POR_PARTE));
    var anosIdent = []; idLotes.forEach(function(l){ (l.resumo.anos || [l.ano]).forEach(function(a){ if(anosIdent.indexOf(a) < 0) anosIdent.push(a); }); });
    for(var i = 0; i < n; i++){
      fb.gravar([fb.escrita('contratos_base/' + ano + '/partes/p' + ('00' + i).slice(-3), { linhas: linhas.slice(i * cod.CT_POR_PARTE, (i + 1) * cod.CT_POR_PARTE) })]);
    }
    var sobra = [];
    for(var j = n; j < (doc && doc.partes || 0); j++) sobra.push({ delete: 'contratos_base/' + ano + '/partes/p' + ('00' + j).slice(-3) });
    fb.gravar(sobra.concat([fb.escrita('contratos_base/' + ano, { ano: ano, ate: base.ate, cobreAte: base.cobreAte, chave: chave, partes: n, contratos: linhas.length,
      anosId: anosIdent.sort(), loteEm: vig.em || null, conferidoEm: vig.conferidoEm || null, versao: cod.versao }, ['geradoEm'])]));
    Logger.log('Contratos · base ' + ano + ': ' + linhas.length + ' contrato(s), identificações de ' + (anosIdent.join(', ') || 'nenhum ano'));
    bases.push({ ano: ano, ate: base.ate, chave: chave, contratos: base.contratos });
  });
  // cruzamento com as obras do ObrasGov (o exercício mais recente; o executado dos anos anteriores entra como exAnt)
  var obras = [], vigObras = null;
  var lotesObras = fb.listarDocs('obras_lotes').map(function(d){ var v = d.dados; v.id = d.id; v.em = v.criadoEm || null; return v; });
  vigObras = cod.loteObrasVigente(lotesObras);
  if(vigObras) obras = fb.listarDocs('obras_lotes/' + vigObras.id + '/partes').sort(function(a, b){ return a.id < b.id ? -1 : 1; })
    .reduce(function(t, d){ return t.concat(d.dados.obras || []); }, []);
  var chaveObras = (vigObras ? vigObras.id : '-') + '|' + bases.map(function(b){ return b.chave; }).join(';');
  if(atual && atual.chave === chaveObras){ fb.gravar([fb.escrita('contratos_obras/atual', { previa: previa }, [], true)]); return true; }
  var r = bases.length ? cod.ctResumoObras(obras, bases) : { ano: null, ate: null, anos: [], porObra: {}, semObra: [] };
  fb.gravar([fb.escrita('contratos_obras/atual', { chave: chaveObras, previa: previa, ano: r.ano, ate: r.ate, anos: r.anos, porObra: r.porObra, semObra: r.semObra,
    loteObras: vigObras ? vigObras.id : null, versao: cod.versao }, ['calculadoEm'])]);
  Logger.log('Contratos · obras: ' + Object.keys(r.porObra).length + ' obra(s) com contrato, ' + r.semObra.length + ' contrato(s) de obra fora do ObrasGov');
  return true;
}

/* ---------------- obras (API pública do ObrasGov) ---------------- */
// devolve true se consultou o ObrasGov nesta vez
function verificarObras(fb, cod, local){
  var agenda = fb.ler('obras_automatica/agenda') || {};
  var estado = fb.ler('obras_automatica/estado') || {};
  var janela = cod.janelaDaAgenda(agenda, local);
  var motivo = agenda.pedido ? 'pedido' : (janela && janela !== estado.ultimaJanela ? 'agenda' : null);
  if(!motivo) return false;
  var inicio = Date.now(), api = apiObras(), res = { mudou: false, erro: '' };
  var cnpj = cod.cnpjDaAgenda(agenda);
  try { res = executarObras(fb, cod, api, motivo, agenda.pedido ? agenda.pedido.por : null, inicio, cnpj); }
  catch(e){ res.erro = String(e && e.message || e).slice(0, 300); }
  var seg = Math.round((Date.now() - inicio) / 1000);
  var id = Utilities.formatDate(new Date(), GEDI.FUSO, 'yyyyMMddHHmmss') + '_' + Utilities.getUuid().slice(0, 4);
  var escritas = [
    fb.escrita('obras_automatica/estado/verificacoes/' + id, { motivo: motivo, por: agenda.pedido ? agenda.pedido.por : null, chamadas: api.chamadas,
      duracao: (seg >= 60 ? Math.floor(seg / 60) + ' min ' : '') + (seg % 60) + ' s', cnpj: cnpj, mudou: !!res.mudou, obras: res.obras || 0, erro: res.erro || '', versao: cod.versao }, ['em']),
    fb.escrita('obras_automatica/estado', { ultimaJanela: motivo === 'agenda' ? janela : (estado.ultimaJanela || null), versao: cod.versao, resultado: res.erro ? 'erro' : 'ok' }, ['ultimaEm'], true),
  ];
  if(motivo === 'pedido') escritas.push(fb.escrita('obras_automatica/agenda', { pedido: null }, [], true));
  fb.gravar(escritas);
  Logger.log('Obras (' + motivo + '): ' + api.chamadas + ' chamada(s) em ' + seg + ' s · ' + (res.erro ? 'erro: ' + res.erro : res.mudou ? (res.obras + ' obra(s), nova versão') : 'sem mudanças'));
  return true;
}
// resumo financeiro das obras (obras_financeiro/atual): empenhado, liquidado e pago de cada empenho das obras, a partir
// dos relatórios de execuções vigentes, do empenho mais antigo até o ano atual. Refeito só quando muda a importação
// das obras ou alguma dessas importações de execuções (inclusive as enviadas à mão). Quem lê as obras lê só isto.
function atualizarFinanceiroObras(fb, cod){
  // v6.31: esta função roda a cada 15 minutos. Antes de listar as importações (centenas de leituras), uma prévia de 3
  // leituras: se nem a lista das importações do TG (tg_meta/lotes) nem a consulta às obras mudaram, nada a refazer.
  var atual = fb.ler('obras_financeiro/atual');
  var meta = fb.ler('tg_meta/lotes') || {};
  var estObras = fb.ler('obras_automatica/estado') || {};
  var previa = String(meta.versao || 0) + '|' + String(estObras.ultimaEm && estObras.ultimaEm.getTime ? estObras.ultimaEm.getTime() : (estObras.ultimaEm || ''));
  if(meta.versao && atual && atual.previa === previa) return false;
  var lotesObras = fb.listarDocs('obras_lotes').map(function(d){ var v = d.dados; v.id = d.id; v.em = v.criadoEm || null; return v; });
  var vig = cod.loteObrasVigente(lotesObras);
  if(!vig) return false;
  var obras = fb.listarDocs('obras_lotes/' + vig.id + '/partes').sort(function(a, b){ return a.id < b.id ? -1 : 1; })
    .reduce(function(t, d){ return t.concat(d.dados.obras || []); }, []);
  var anoAtual = Number(Utilities.formatDate(new Date(), GEDI.FUSO, 'yyyy'));
  var lotes = fb.listarLotes();
  var exec = cod.anosNecessarios(obras, anoAtual).map(function(a){ return [a, cod.loteVigenteEm(lotes, 'execucao', Number(a))]; }).filter(function(x){ return x[1]; });
  var chave = cod.chaveFinanceiroObras(vig.id, exec);
  if(atual && atual.chave === chave){
    if(meta.versao) fb.gravar([fb.escrita('obras_financeiro/atual', { previa: previa }, [], true)]);
    return false;
  }
  var porAno = {};
  exec.forEach(function(x){ porAno[x[0]] = cod.TG.expandir('execucao', fb.lerPartes(x[1].id), x[1].nomes); });
  var empenhos = cod.resumoFinanceiroObras(obras, cod.financeiroPorEmpenho(porAno));
  var recente = exec.length ? exec[exec.length - 1][1] : null;
  fb.gravar([fb.escrita('obras_financeiro/atual', { chave: chave, loteObras: vig.id, anos: exec.map(function(x){ return x[0]; }),
    execucaoAte: recente && recente.resumo ? (recente.resumo.cobreAte || null) : null, execucaoEm: recente ? (recente.em || null) : null,
    execucaoConferidoEm: recente ? (recente.conferidoEm || null) : null, empenhos: empenhos, versao: cod.versao, previa: previa }, ['calculadoEm'])]);
  Logger.log('Obras · resumo financeiro: ' + Object.keys(empenhos).length + ' empenho(s) de ' + obras.length + ' obra(s), execuções de ' + (exec.map(function(x){ return x[0]; }).join(', ') || 'nenhum ano'));
  return true;
}
function executarObras(fb, cod, api, motivo, pedidoPor, inicio, cnpj){
  var tempo = function(){ if(Date.now() - inicio > GEDI.OBRAS_LIMITE_MS) throw new Error('a consulta passou de ' + (GEDI.OBRAS_LIMITE_MS / 60000) + ' minutos e foi interrompida; nada foi gravado'); };
  // 1. as obras do CNPJ configurado (padrão: o do IFPB), todas as páginas
  var projetos = [], pagina = 1, total = 1;
  do {
    var r = api.json('/projeto-investimento?cnpj_organizacao_resp=' + cnpj + '&pagina=' + pagina + '&tamanho_da_pagina=200');
    var dados = listaDe(r);
    dados.forEach(function(p){ projetos.push(p); });
    total = Number(r && r.total_pages) || 1; pagina++;
    tempo();
  } while(pagina <= total);
  if(!projetos.length) throw new Error('a API do ObrasGov não trouxe nenhuma obra do CNPJ ' + cnpj);
  // 2. para cada obra: execução física, contratos, empenhos e localização (as quatro juntas), com pausa entre as obras
  var obras = projetos.map(function(p){
    var id = encodeURIComponent(p.id_projeto_investimento);
    var det = api.varios(['/execucao-fisica', '/contrato', '/empenho', '/geometria'].map(function(c){ return c + '?id_projeto_investimento=' + id + '&tamanho_da_pagina=200'; }));
    Utilities.sleep(GEDI.OBRAS_PAUSA_MS);
    tempo();
    return cod.normalizarObra(p, listaDe(det[0]), listaDe(det[1]), listaDe(det[2]), listaDe(det[3]));
  });
  var fonteAtualizadaEm = null;
  try { fonteAtualizadaEm = cod.dataDaAtualizacao(api.json('/data-atualizacao')); } catch(e){ /* a data é informativa */ }
  // 3. compara com a importação vigente e grava, se mudou
  var lotes = fb.listarDocs('obras_lotes').map(function(d){ var v = d.dados; v.id = d.id; v.em = v.criadoEm || null; return v; });
  var vigente = cod.loteObrasVigente(lotes);
  var anteriores = vigente ? fb.listarDocs('obras_lotes/' + vigente.id + '/partes').sort(function(a, b){ return a.id < b.id ? -1 : 1; })
    .reduce(function(t, d){ return t.concat(d.dados.obras || []); }, []) : [];
  var plano = cod.planoObras(obras, anteriores, { motivo: motivo, pedidoPor: pedidoPor, criadoPor: GEDI.AUTOR, conta: fb.email, fonteAtualizadaEm: fonteAtualizadaEm,
    cnpj: cnpj, cnpjVigente: vigente ? (vigente.cnpj || cod.OBRAS.CNPJ_IFPB) : null });
  if(plano.identica){
    if(vigente){ var w = conferido(fb, 'obras_lotes/' + vigente.id);
      if(fonteAtualizadaEm){ w.update.fields.fonteAtualizadaEm = paraValor(fonteAtualizadaEm); w.updateMask.fieldPaths.push('fonteAtualizadaEm'); }
      else w = carimbo(fb, 'obras_lotes/' + vigente.id, 'conferidoEm');
      fb.gravar([w]); }
    return { mudou: false, obras: obras.length };
  }
  var loteId = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHHmmss') + '_' + Utilities.getUuid().slice(0, 4);
  var base = 'obras_lotes/' + loteId;
  var escritas = [fb.escrita(base, plano.lote, ['criadoEm'], false, true)];
  plano.partes.forEach(function(lista, i){ escritas.push(fb.escrita(base + '/partes/p' + ('00' + i).slice(-3), { obras: lista }, [], false, true)); });
  escritas.push(fb.escrita('historico/obras_lotes_' + loteId + '_1', { entidade: 'obras_lotes', docId: loteId, versao: 1, acao: 'importar', por: GEDI.AUTOR,
    alteracoes: { resumo: { de: null, para: plano.lote.resumo } } }, ['em'], false, true));
  if(vigente) escritas.push(fb.escrita('obras_lotes/' + vigente.id, { status: 'substituido' }, [], true));
  fb.gravar(escritas);   // tudo junto: ou a importação inteira vale, ou nada muda
  // só a nova e a anterior (a que era vigente) guardam as obras; as mais antigas ficam com o resumo
  lotes.filter(function(l){ return l.id !== (vigente && vigente.id) && !l.partesDescartadas; })
    .forEach(function(l){
      var nomes = fb.listarNomes('obras_lotes/' + l.id + '/partes');
      var e = nomes.map(function(n){ return { delete: n }; });
      e.push(fb.escrita('obras_lotes/' + l.id, { partesDescartadas: true }, [], true));
      fb.gravar(e);
    });
  return { mudou: true, obras: obras.length };
}
// a lista de registros de uma resposta da API ({ data: [...] } ou a própria lista)
function listaDe(r){ return Array.isArray(r) ? r : (r && Array.isArray(r.data) ? r.data : []); }
// chamadas à API do ObrasGov, com até 3 tentativas cada; nenhum dado vai para o registro de execução, só contagens
function apiObras(){
  var base = (PropertiesService.getScriptProperties().getProperty('OBRASGOV') || 'https://api-publica.obrasgov.gestao.gov.br/obras').replace(/\/$/, '');
  var o = { chamadas: 0 };
  var ler = function(resp, caminho){
    var c = resp.getResponseCode();
    if(c === 404 && !/^\/projeto-investimento/.test(caminho)) return [];   // obra sem registros nesse item
    if(c !== 200) return { _falha: 'HTTP ' + c };
    try { return JSON.parse(resp.getContentText('UTF-8')); } catch(e){ return { _falha: 'resposta inválida' }; }
  };
  o.varios = function(caminhos){
    var res = caminhos.map(function(){ return null; }), falta = caminhos.map(function(c, i){ return i; }), ultima = '';
    for(var t = 1; t <= GEDI.OBRAS_TENTATIVAS && falta.length; t++){
      if(t > 1) Utilities.sleep(1000 * t);
      var resp = UrlFetchApp.fetchAll(falta.map(function(i){ return { url: base + caminhos[i], muteHttpExceptions: true, headers: { Accept: 'application/json' } }; }));
      o.chamadas += falta.length;
      var ainda = [];
      resp.forEach(function(r, k){ var i = falta[k], v = ler(r, caminhos[i]); if(v && v._falha){ ultima = v._falha; ainda.push(i); } else res[i] = v; });
      falta = ainda;
    }
    if(falta.length) throw new Error('a API do ObrasGov não respondeu (' + ultima + ') depois de ' + GEDI.OBRAS_TENTATIVAS + ' tentativas');
    return res;
  };
  o.json = function(caminho){ return o.varios([caminho])[0]; };
  return o;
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
    fontes[1] + '\n' + fontes[2] + '\n' + fontes[3] + '\n' + fontes[4] + '\n' + fontes[5] + '\n' +
    'return { fflate: fflate, TG: TG, IMPORTACAO: IMPORTACAO, loteVigenteEm: loteVigenteEm, lotesParaDescartar: lotesParaDescartar, janelaDaAgenda: janelaDaAgenda,' +
    ' OBRAS: OBRAS, cnpjDaAgenda: cnpjDaAgenda, normalizarObra: normalizarObra, anosNecessarios: anosNecessarios, financeiroPorEmpenho: financeiroPorEmpenho,' +
    ' resumoFinanceiroObras: resumoFinanceiroObras, chaveFinanceiroObras: chaveFinanceiroObras, planoObras: planoObras, loteObrasVigente: loteObrasVigente, dataDaAtualizacao: dataDaAtualizacao,' +
    ' ctMontarBase: ctMontarBase, ctNaturezaPorFavorecido: ctNaturezaPorFavorecido, ctCompactar: ctCompactar, ctExpandir: ctExpandir, ctResumoObras: ctResumoObras, CT_POR_PARTE: CT_POR_PARTE };');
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
    if(metodo === 'get') fb.leituras.chamadas++;
    if(c === 404) return null;
    if(c !== 200){
      var msg = ''; try { msg = (JSON.parse(r.getContentText()).error || {}).message || ''; } catch(e){}
      throw new Error('Firestore respondeu HTTP ' + c + ' em ' + caminho.split('?')[0].replace(/\/partes\/.*/, '/partes') + (msg ? ' (' + String(msg).slice(0, 160) + ')' : ''));
    }
    return JSON.parse(r.getContentText());
  };
  var fb = {
    email: email,
    // leituras desta execução (v6.31), por coleção — vão para uso_leituras/{dia}_{conta}, como as dos navegadores
    leituras: { total: 0, col: {}, chamadas: 0 },
    contar: function(caminhoColecao, n){
      n = Math.max(1, n || 0);
      var k = String(caminhoColecao).split('/').filter(function(_, i){ return i % 2 === 0; }).join('__').replace(/[^A-Za-z0-9_]/g, '_');
      fb.leituras.total += n; fb.leituras.col[k] = (fb.leituras.col[k] || 0) + n;
    },
    nome: function(caminho){ return raiz + '/' + caminho; },
    ler: function(caminho){ var d = chamar('get', '/' + caminho); fb.contar(caminho.split('/').slice(0, -1).join('/'), 1); return d ? deValor({ mapValue: { fields: d.fields || {} } }) : null; },
    listarNomes: function(colecao){
      var nomes = [], tok = '';
      do { var d = chamar('get', '/' + colecao + '?pageSize=300&mask.fieldPaths=__name__' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){ nomes.push(x.name); }); fb.contar(colecao, (d.documents || []).length); tok = d.nextPageToken || ''; } while(tok);
      return nomes;
    },
    // documentos de uma coleção (id e campos)
    listarDocs: function(colecao){
      var docs = [], tok = '';
      do { var d = chamar('get', '/' + colecao + '?pageSize=100' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){ docs.push({ id: x.name.split('/').pop(), dados: deValor({ mapValue: { fields: x.fields || {} } }) }); }); fb.contar(colecao, (d.documents || []).length); tok = d.nextPageToken || ''; } while(tok);
      return docs;
    },
    lerPartes: function(loteId){
      var docs = [], tok = '';
      do { var d = chamar('get', '/tg_lotes/' + loteId + '/partes?pageSize=50' + (tok ? '&pageToken=' + tok : '')) || {};
        (d.documents || []).forEach(function(x){ docs.push(x); }); fb.contar('tg_lotes/x/partes', (d.documents || []).length); tok = d.nextPageToken || ''; } while(tok);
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
            status: v.status || 'ativo', partesDescartadas: !!v.partesDescartadas, em: v.criadoEm || null, conferidoEm: v.conferidoEm || null, privado: v.privado || 0 });
        }); fb.contar('tg_lotes', (d.documents || []).length); tok = d.nextPageToken || ''; } while(tok);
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

/* =====================================================================================
 * Serviço de exportação com CPF completo (aplicativo web, desde a 6.20)
 * Publicado como aplicativo web ("Executar como: eu", "Quem pode acessar: qualquer pessoa"): o acesso é conferido
 * aqui, não pelo Google. Cada pedido traz o token de login do GEDI (Firebase) de quem está na tela.
 *   acao 'codigo'   → confere login, perfil e permissão; envia um código de 6 dígitos ao e-mail da pessoa (10 min)
 *   acao 'exportar' → confere de novo e o código (5 tentativas, uso único); lê o CPF completo (pag_privado, que só esta
 *                     conta lê), monta o XLSX e registra a exportação em exportacoes/
 * tipo 'pagamentos' (Financeiro → Pagamentos): permissão exporta_pagamentos, sobre quem lê o orçamento
 * tipo 'mec' (Assistência Estudantil → layout do MEC): permissão exporta_mec, sobre o gestor da assistência
 * Exportar com CPF completo exige o perfil com "Todas as unidades" (ou administrador): quem vê só algumas unidades
 * não exporta. O CPF completo nunca vai para o registro de execução.
 * ===================================================================================== */
var EXPORTA = {
  ALCANCE_SISTEMICO: true,
  VALIDADE_S: 600, TENTATIVAS: 5,
  PERMISSAO: { pagamentos: 'exporta_pagamentos', mec: 'exporta_mec' },
  NOME: { pagamentos: 'Exportação de pagamentos', mec: 'Exportação para o MEC' },
  BASE: { pagamentos: ['administrador', 'gestor_planejamento', 'gestor_orcamento', 'leitor_orcamentario_financeiro'], mec: ['administrador', 'assistencia_estudantil'] },
};
function doPost(e){
  var saida;
  try { saida = atenderExportacao(JSON.parse(e.postData.contents)); }
  catch(err){ saida = { ok: false, erro: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(saida)).setMimeType(ContentService.MimeType.JSON);
}
function atenderExportacao(p){
  var tipo = p.tipo;
  if(!EXPORTA.PERMISSAO[tipo]) throw new Error('Exportação desconhecida.');
  var email = emailDoToken(p.token);
  var fb = entrarNoFirebase();
  var u = fb.ler('usuarios/' + email);
  if(!u) throw new Error('Seu e-mail não está cadastrado no GEDI.');
  var perfis = u.perfis || [], esc = u.escopos || {};
  if(perfis.indexOf(EXPORTA.PERMISSAO[tipo]) < 0) throw new Error('Você não tem a permissão "' + EXPORTA.NOME[tipo] + '".');
  // alcance sistêmico (v6.20): todo perfil vale para todas as unidades (mesma chave de config.js e firestore.rules)
  var todas = function(x){ return EXPORTA.ALCANCE_SISTEMICO || x === 'administrador' || (esc[x] ? esc[x].todas === true : x === 'leitor_orcamentario_financeiro'); };
  if(!EXPORTA.BASE[tipo].some(function(x){ return perfis.indexOf(x) >= 0 && todas(x); }))
    throw new Error('Exportar com o CPF completo exige o perfil do módulo com "Todas as unidades".');
  if(p.acao === 'codigo') return enviarCodigo(email, tipo);
  if(p.acao === 'exportar'){ conferirCodigo(email, tipo, p.codigo); return gerarExportacao(fb, email, tipo, p); }
  throw new Error('Pedido desconhecido.');
}
// quem pede: o token do login do GEDI, conferido pelo próprio Firebase
function emailDoToken(token){
  if(!token) throw new Error('Entre no GEDI de novo.');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + GEDI.API_KEY, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify({ idToken: token }) });
  if(r.getResponseCode() !== 200) throw new Error('Sessão expirada: entre no GEDI de novo.');
  var u = (JSON.parse(r.getContentText()).users || [])[0] || {};
  var email = String(u.email || '').toLowerCase();
  if(!u.emailVerified || !/@(academico\.)?ifpb\.edu\.br$/.test(email)) throw new Error('Login não reconhecido.');
  return email;
}
var hex = function(texto){ return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
  .map(function(b){ return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join(''); };
function enviarCodigo(email, tipo){
  var chave = 'exp|' + tipo + '|' + email;
  var codigo = String(parseInt(hex(Utilities.getUuid() + Date.now()).slice(0, 12), 16) % 1000000);
  while(codigo.length < 6) codigo = '0' + codigo;
  CacheService.getScriptCache().put(chave, JSON.stringify({ h: hex(chave + '|' + codigo), t: 0, ate: Date.now() + EXPORTA.VALIDADE_S * 1000 }), EXPORTA.VALIDADE_S);
  MailApp.sendEmail({ to: email, subject: 'GEDI · código para ' + EXPORTA.NOME[tipo].toLowerCase(),
    body: 'Seu código para ' + EXPORTA.NOME[tipo].toLowerCase() + ' no GEDI: ' + codigo + '\n\nEle vale por 10 minutos e só pode ser usado uma vez.\n' +
      'Se não foi você quem pediu, ignore este e-mail e avise o administrador do GEDI.' });
  return { ok: true };
}
function conferirCodigo(email, tipo, codigo){
  var cache = CacheService.getScriptCache(), chave = 'exp|' + tipo + '|' + email, x = cache.get(chave);
  if(!x) throw new Error('Código expirado ou já usado: peça um novo.');
  var d = JSON.parse(x), resta = Math.floor((d.ate - Date.now()) / 1000);
  if(resta <= 0){ cache.remove(chave); throw new Error('Código expirado: peça um novo.'); }
  if(d.h !== hex(chave + '|' + String(codigo || ''))){
    d.t++;
    if(d.t >= EXPORTA.TENTATIVAS){ cache.remove(chave); throw new Error('Código errado 5 vezes: peça um novo.'); }
    cache.put(chave, JSON.stringify(d), resta);
    throw new Error('Código errado. Restam ' + (EXPORTA.TENTATIVAS - d.t) + ' tentativa(s).');
  }
  cache.remove(chave);   // uso único
}
// CPF completo de cada OB (só esta conta lê)
function cpfsDoLote(fb, loteId){
  var mapa = {};
  fb.listarDocs('pag_privado/' + loteId + '/partes').forEach(function(d){
    String(d.dados.texto || '').split('\n').forEach(function(par){ var i = par.indexOf('\t'); if(i > 0) mapa[par.slice(0, i)] = par.slice(i + 1); });
  });
  return mapa;
}
var fmtCPF = function(c){ return c.slice(0, 3) + '.' + c.slice(3, 6) + '.' + c.slice(6, 9) + '-' + c.slice(9); };
var fmtCNPJ = function(c){ return c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c; };
var fmtValorBR = function(v){ var s = Math.abs(v).toFixed(2).split('.'); return (v < 0 ? '-' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1]; };
var fmtDia = function(d){ return d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : ''; };
function gerarExportacao(fb, email, tipo, p){
  var lote = fb.ler('tg_lotes/' + p.loteId);
  if(!lote || lote.tipo !== 'pagamentos' || lote.status !== 'ativo' || Number(lote.ano) !== Number(p.ano)) throw new Error('A importação de ordens bancárias mudou: recarregue a tela.');
  var cod = carregarCodigo();
  var linhas = cod.TG.expandir('pagamentos', fb.lerPartes(p.loteId), lote.nomes);
  var cpf = cpfsDoLote(fb, p.loteId);
  var doc = function(l){ return l.tipoDoc === 'CPF' ? (cpf[l.ob] ? fmtCPF(cpf[l.ob]) : '') : (l.tipoDoc === 'CNPJ' ? fmtCNPJ(l.doc) : l.doc); };
  var cab, dados, nomeArq;
  if(tipo === 'pagamentos'){
    var so = p.obs ? {} : null; (p.obs || []).forEach(function(ob){ so[ob] = true; });
    var sel = linhas.filter(function(l){ return !so || so[l.ob]; }).sort(function(a, b){ return a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (a.ob < b.ob ? -1 : 1); });
    cab = ['Dia do saque', 'UG executora', 'UG responsável', 'CPF/CNPJ', 'Favorecido', 'Exercício ou restos a pagar', 'Resultado primário', 'Ação', 'Fonte', 'Natureza da despesa', 'Empenho', 'OB', 'Observação', 'Valor (R$)'];
    dados = sel.map(function(l){ return [fmtDia(l.dia), l.ug + (l.ugNome ? ' · ' + l.ugNome : ''), l.ugr ? l.ugr + (l.ugrNome ? ' · ' + l.ugrNome : '') : '', doc(l), l.favorecido,
      l.item === 'rp' ? 'Restos a pagar' : 'Exercício', l.rp, l.acao, l.fonte, l.natureza + (l.naturezaNome ? ' · ' + l.naturezaNome : ''), l.ne, l.ob, l.obs, l.valor]; });
    nomeArq = 'pagamentos_' + p.ano + '_' + Utilities.formatDate(new Date(), GEDI.FUSO, 'yyyyMMdd_HHmm') + '.xlsx';
  } else {
    // layout do MEC (beneficiários diretos): uma linha por CPF × benefício × ação × mês de referência
    // as associações vêm do banco (não do navegador): as do exercício e, se pedido, só as do mês de referência
    // v6.28: as associações ficam em blocos (assist_assoc/{ano}/blocos); o formato antigo só se o exercício não foi convertido
    var assoc = {};
    var vale = function(a){ return a && a.beneficio && a.beneficio !== 'NAO_BENEFICIO' && /^\d{4}-\d{2}$/.test(a.mesRef || '') && (!p.mesRef || a.mesRef === p.mesRef); };   // "não é benefício" não vai para o MEC
    var blocos = fb.listarDocs('assist_assoc/' + Number(p.ano) + '/blocos');
    if(blocos.length){
      blocos.forEach(function(d){ var m = d.dados.m || {}; Object.keys(m).forEach(function(ob){ if(vale(m[ob])) assoc[ob] = m[ob]; }); });
    } else {
      fb.listarDocs('assist_associacoes').forEach(function(d){ var a = d.dados; if(Number(a.ano) === Number(p.ano) && vale(a)) assoc[d.id] = a; });
    }
    var grupos = {}, ordem = [];
    linhas.forEach(function(l){
      var a = assoc[l.ob]; if(!a || l.tipoDoc !== 'CPF' || !cpf[l.ob]) return;
      var k = [cpf[l.ob], a.beneficio, l.acao, a.mesRef].join('|');
      if(!grupos[k]){ grupos[k] = { cpf: cpf[l.ob], nome: l.favorecido, beneficio: a.beneficio, acao: l.acao, mesRef: a.mesRef, valor: 0 }; ordem.push(k); }
      grupos[k].valor += l.valor;
    });
    cab = ['CPF', 'Nome', 'Código Benefício', 'Ação orçamentária', 'R$ Pago', 'Mês|Ano'];
    dados = ordem.map(function(k){ return grupos[k]; }).sort(function(a, b){ return a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : (a.mesRef < b.mesRef ? -1 : 1); })
      .map(function(g){ return [fmtCPF(g.cpf), g.nome, g.beneficio, g.acao, fmtValorBR(Math.round(g.valor * 100) / 100), g.mesRef.slice(5, 7) + '|' + g.mesRef.slice(0, 4)]; });
    nomeArq = 'mec_beneficiarios_' + (p.mesRef ? p.mesRef.replace('-', '') : p.ano) + '_' + Utilities.formatDate(new Date(), GEDI.FUSO, 'yyyyMMdd_HHmm') + '.xlsx';
  }
  var blob = xlsxSimples(tipo === 'mec' ? 'IFPB' : 'Pagamentos', cab, dados, nomeArq);
  fb.gravar([fb.escrita('exportacoes/' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHHmmss') + '_' + Utilities.getUuid().slice(0, 6),
    { email: email, tipo: tipo, ano: Number(p.ano), loteId: p.loteId, linhas: dados.length, mesRef: p.mesRef || '', filtros: String(p.resumoFiltros || '').slice(0, 500) }, ['em'])]);
  Logger.log('Exportação ' + tipo + ' · ' + email + ' · ' + dados.length + ' linha(s)');
  return { ok: true, nome: nomeArq, base64: Utilities.base64Encode(blob.getBytes()), linhas: dados.length,
    tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
}
// XLSX simples (uma aba, sem estilo): o pacote mínimo do Office Open XML, montado aqui (sem planilha no Drive)
function xlsxSimples(aba, cab, linhas, nome){
  var esc = function(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); };
  var col = function(i){ var s = ''; i++; while(i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  var cel = function(v, r, c){ var ref = col(c) + r;
    if(typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v == null ? '' : v) + '</t></is></c>'; };
  var partes = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'];
  [cab].concat(linhas).forEach(function(l, i){ partes.push('<row r="' + (i + 1) + '">' + l.map(function(v, c){ return cel(v, i + 1, c); }).join('') + '</row>'); });
  partes.push('</sheetData></worksheet>');
  var arq = function(caminho, texto){ return Utilities.newBlob(texto, 'application/xml', caminho); };
  var zip = Utilities.zip([
    arq('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    arq('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    arq('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + esc(aba) + '" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    arq('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    arq('xl/worksheets/sheet1.xml', partes.join('')),
  ], nome);
  return zip;
}
