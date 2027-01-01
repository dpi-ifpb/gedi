/* ================= Modelo · Importação dos relatórios do Tesouro Gerencial =================
 * O MESMO código para o envio manual (navegador) e para a importação automática (conta do GEDI,
 * Google Apps Script). Do arquivo recebido (zip ou CSV) até o plano do que será gravado, tudo passa
 * por aqui; cada ambiente só entrega os bytes e grava o plano no banco.
 *
 *   bytes do arquivo ─ abrir() ─→ CSVs ─ ler() ─→ leitura ─ conferir() ─→ prévia ─ plano() ─→ gravação
 *
 * Depende de: TG (tg-leitor.js), resumoDaImportacao e motivosDeRevisao (integracoes.js) e, para zip, fflate (lib/).
 * Sem tela, sem banco e sem recursos do navegador: roda igual no Apps Script e no Node (testes).
 */
const IMPORTACAO = (() => {
  // limites do zip recebido (proteção contra arquivos malformados ou "bombas" de compressão)
  const LIMITES = { arquivosNoZip: 10, bytesZip: 30e6, bytesCSV: 150e6, bytesTotal: 300e6 };
  const ORDEM = { dotacao: 0, nc: 1, execucao: 2, eventos: 3, pagamentos: 4, documentos: 5, contratosId: 6, contratos: 7, compromissos: 8 };
  const ehZip = b => b && b.length > 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04;
  const ehPlanilhaExcel = nome => /\.xlsx$/i.test(nome || '');

  /* ---------------- 1. abrir: zip → CSVs (ou o próprio CSV) ---------------- */
  function abrir(nome, bytes, ff){
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if(!ehZip(b) || ehPlanilhaExcel(nome)) return [{ nome, bytes: b }];
    if(b.length > LIMITES.bytesZip) throw new Error(`o zip ${nome} passa do limite de ${Math.round(LIMITES.bytesZip / 1e6)} MB`);
    const lib = ff || (typeof fflate !== 'undefined' ? fflate : null);
    if(!lib) throw new Error('o leitor de zip não está disponível');
    const vistos = [];
    let total = 0;
    const saida = lib.unzipSync(b, { filter: f => {
      if(/\/$/.test(f.name)) return false;                     // pastas
      vistos.push(f.name);
      if(vistos.length > LIMITES.arquivosNoZip) throw new Error(`o zip ${nome} tem mais de ${LIMITES.arquivosNoZip} arquivos`);
      if(!/\.(csv|txt)$/i.test(f.name)) throw new Error(`o zip ${nome} tem um arquivo que não é CSV (${f.name})`);
      if(f.originalSize > LIMITES.bytesCSV) throw new Error(`${f.name} passa do limite de ${Math.round(LIMITES.bytesCSV / 1e6)} MB`);
      total += f.originalSize;
      if(total > LIMITES.bytesTotal) throw new Error(`o conteúdo do zip ${nome} passa do limite de ${Math.round(LIMITES.bytesTotal / 1e6)} MB`);
      return true;
    } });
    const arqs = Object.keys(saida).map(n => ({ nome: `${n.split('/').pop()} (${nome})`, bytes: saida[n] }));
    if(!arqs.length) throw new Error(`o zip ${nome} não tem nenhum CSV`);
    return arqs;
  }

  /* ---------------- 2. ler: CSV → linhas do relatório ---------------- */
  function ler(nome, bytes){
    const r = TG.lerRelatorio(bytes);
    r.arquivo = nome; r.tamanho = bytes.length;
    r.digital = sha256(bytes);
    return r;
  }
  // relatórios em ordem: execuções antes de eventos (a conferência cruzada usa o par já importado)
  const ordenar = leituras => [...leituras].sort((a, b) => (ORDEM[a.tipo] ?? 9) - (ORDEM[b.tipo] ?? 9));

  /* ---------------- 3. conferir com o que já está no GEDI ----------------
   * ctx = { vigente, linhasVigente, par, linhasPar, digitais } (digitais: Set das importações já feitas, ativas ou em revisão) */
  function conferir(r, ctx){
    if(r.erros.length) return r;
    const c = ctx || {};
    r.vigente = c.vigente || null;
    r.identico = !!(c.vigente && c.vigente.digital === r.digital);
    r.jaImportado = r.identico || !!(c.digitais && c.digitais.has(r.digital));
    r.conferencia = TG.conferir(r.tipo, r.linhas, c.linhasVigente || []);
    r.anoNovo = !c.vigente;
    if(c.par && c.linhasPar){
      r.cruzamento = { ...(r.tipo === 'execucao' ? TG.conferirEventos(r.linhas, c.linhasPar) : TG.conferirEventos(c.linhasPar, r.linhas)), par: c.par };
    }
    return r;
  }
  // par de execuções × eventos
  const parDe = tipo => tipo === 'execucao' ? 'eventos' : tipo === 'eventos' ? 'execucao' : null;

  /* ---------------- 4. plano do que será gravado ----------------
   * quem = { origem: 'manual' | 'automatica', criadoPor, conta?, email?: { id, recebidoEm }, carimbo: 'AAAAMMDDhhmmss', sufixo }
   * Volta { id, lote, partes, historico }: o lote sem o carimbo de tempo (quem grava põe a hora do servidor). */
  function plano(r, quem){
    const resumo = resumoDaImportacao(r);
    const { linhas, nomes } = TG.compactar(r.tipo, r.linhas);
    const motivos = quem.origem === 'automatica' ? motivosDeRevisao(r.tipo, resumo, r.vigente) : [];
    const id = `${r.tipo}_${r.ano}_${quem.carimbo}_${quem.sufixo}`;
    const partes = [];
    for(let i = 0; i < linhas.length; i += TG_PARTES_POR_DOC) partes.push(linhas.slice(i, i + TG_PARTES_POR_DOC));
    if(!partes.length) partes.push([]);
    // v6.49 · pagamentos por documento: as linhas somadas primeiro (o que contratos e empenhos leem); depois, em partes
    // próprias, os documentos em ordem de NE, com o primeiro NE de cada parte no resumo (o detalhe lê só a sua faixa)
    if(r.tipo === 'documentos'){
      resumo.partesSomadas = partes.length;
      resumo.cortes = [];
      const docs = TG.compactarDocs(r.documentos || []);
      for(let i = 0; i < docs.length; i += TG_PARTES_POR_DOC){ partes.push(docs.slice(i, i + TG_PARTES_POR_DOC)); resumo.cortes.push(docs[i].split('\t')[1]); }
    }
    // ordens bancárias: o CPF completo (OB → CPF) vai para pag_privado/{id}/partes, que nenhum navegador lê
    const privado = [];
    if(r.tipo === 'pagamentos' && r.privado){
      const pares = Object.keys(r.privado).sort().map(ob => ob + '\t' + r.privado[ob]);
      // um texto por documento (uma linha 'OB\tCPF' por OB): uma lista com milhares de itens passaria do limite de
      // índices do Firestore (40 mil entradas por documento); um texto é uma entrada só
      for(let i = 0; i < pares.length; i += TG_PRIVADO_POR_DOC) privado.push(pares.slice(i, i + TG_PRIVADO_POR_DOC).join('\n'));
    }
    const lote = {
      tipo: r.tipo, ano: r.ano, arquivo: r.arquivo, digital: r.digital, origem: quem.origem,
      codificacao: r.codificacao || '', resumo, nomes: nomes || {}, partes: partes.length,
      ...(privado.length ? { privado: privado.length } : {}),
      status: motivos.length ? 'revisao' : 'ativo', criadoPor: quem.criadoPor,
      ...(motivos.length ? { motivosRevisao: motivos } : {}),
      ...(quem.conta ? { conta: quem.conta } : {}),
      ...(quem.email ? { email: quem.email } : {}),
    };
    const historico = { entidade: 'tg_lotes', docId: id, versao: 1, acao: 'importar', por: quem.criadoPor,
      alteracoes: { _documento: { de: null, para: { tipo: r.tipo, ano: r.ano, arquivo: r.arquivo, linhas: resumo.linhas != null ? resumo.linhas : linhas.length, origem: quem.origem, status: lote.status } } } };
    return { id, lote, partes, historico, privado };
  }

  /* ---------------- SHA-256 (digital do arquivo) ----------------
   * Em JavaScript puro, para dar o mesmo resultado no navegador e no Apps Script. */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  function sha256(bytes){
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const n = b.length, total = Math.ceil((n + 9) / 64) * 64;
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const W = new Uint32Array(64);
    const cauda = new Uint8Array(total - Math.floor(n / 64) * 64);
    cauda.set(b.subarray(Math.floor(n / 64) * 64)); cauda[n % 64] = 0x80;
    const bits = n * 8, dv = new DataView(cauda.buffer);
    dv.setUint32(cauda.length - 8, Math.floor(bits / 0x100000000)); dv.setUint32(cauda.length - 4, bits >>> 0);
    const bloco = (src, o) => {
      for(let i = 0; i < 16; i++) W[i] = (src[o + i * 4] << 24) | (src[o + i * 4 + 1] << 16) | (src[o + i * 4 + 2] << 8) | src[o + i * 4 + 3];
      for(let i = 16; i < 64; i++){
        const a = W[i - 15], c = W[i - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((c >>> 17) | (c << 15)) ^ ((c >>> 19) | (c << 13)) ^ (c >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for(let i = 0; i < 64; i++){
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    };
    const inteiros = Math.floor(n / 64);
    for(let i = 0; i < inteiros; i++) bloco(b, i * 64);
    for(let o = 0; o < cauda.length; o += 64) bloco(cauda, o);
    return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
  }

  return { LIMITES, abrir, ler, ordenar, conferir, parDe, plano, sha256, ehZip, ehPlanilhaExcel };
})();
const TG_PARTES_POR_DOC = 1000;
const TG_PRIVADO_POR_DOC = 15000;   // OB\tCPF: ~34 bytes por linha, ~510 KB por documento (limite: 1 MiB)
if(typeof module !== 'undefined') module.exports = IMPORTACAO;
