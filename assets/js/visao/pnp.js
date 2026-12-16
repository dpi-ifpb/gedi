/* =====================================================================
 * Plataforma Nilo Peçanha (v6.32) — visão
 *   Integrações › Plataforma Nilo Peçanha: importação dos arquivos do Extrator e registro da RAPP por ano
 *   Indicadores › Base PNP: RAPP, IEA, Técnico, Formação e EJA da Rede, do IFPB e dos campi
 * ===================================================================== */
const pnpPct = v => v == null ? '' : `${(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const pnpDec = (v, c = 2) => v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
const pnpQuando = d => { if(d && typeof d.toDate === 'function') d = d.toDate(); if(!(d instanceof Date) || isNaN(d)) return '—'; return typeof fmtDataHora === 'function' ? fmtDataHora(d) : d.toLocaleString('pt-BR'); };

/* ---------- Integrações › Plataforma Nilo Peçanha ---------- */
// vm = { indice, rapps: {ano: registro}, previa, lendo, podeEditar }
function htmlPnpIntegracao(vm){
  const { indice, rapps, previa, lendo, podeEditar, colada, colando } = vm;
  const anos = ((indice && indice.anos) || []).slice().sort().reverse();
  const arquivos = (indice && indice.arquivos) || {};
  const envio = podeEditar ? `
    <div class="panel ig-envio">
      <label class="ig-soltar" for="pnpArquivo">
        <input type="file" id="pnpArquivo" accept=".csv,text/csv" multiple onchange="pnpLerArquivos(this.files)">
        <b>${lendo ? 'Lendo os arquivos…' : 'Escolha ou arraste os arquivos CSV exportados do Extrator da PNP'}</b>
        <small>Usados: ${Object.values(PNP_TIPOS).map(t => `${t.nome} (consulta ${t.consulta})`).join(' · ')}. O GEDI reconhece cada arquivo pelas colunas e lê tudo no seu computador: só vão para o banco os campi do IFPB e as somas de cada instituição da Rede.</small>
      </label>
    </div>
    <div id="pnpPrevia">${previa ? htmlPnpPrevia(previa) : ''}</div>` : '';
  const linhaArq = ([tipo, a]) => `<tr><td><b>${escapeHtml(PNP_TIPOS[tipo] ? PNP_TIPOS[tipo].nome : tipo)}</b><div class="fase-pct">consulta ${PNP_TIPOS[tipo] ? PNP_TIPOS[tipo].consulta : '—'}</div></td>
      <td>${escapeHtml(a.arquivo || '')}</td><td>${escapeHtml((a.anos || []).join(', '))}</td>
      <td class="num">${(a.linhasIfpb || 0).toLocaleString('pt-BR')}</td><td>${escapeHtml(a.por || '')}<div class="fase-pct">${pnpQuando(a.em)}</div></td></tr>`;
  const linhaRapp = ano => {
    const r = rapps[ano];
    const conf = r ? pnpConferirRapp(r.unidades) : null;
    return `<tr>
      <td><b>${ano}</b></td>
      <td>${r ? `<span class="pnp-sit ok">Registrada</span>${r.rede == null ? '<div class="fase-pct">falta a RAPP da Rede</div>' : ''}` : '<span class="pnp-sit">Não registrada</span>'}</td>
      <td class="num num-ind">${conf && conf.total.rapp != null ? pnpDec(conf.total.rapp) : ''}</td>
      <td class="num num-ind">${r && r.rede != null ? pnpDec(r.rede) : ''}</td>
      <td>${r ? `${escapeHtml(r.criadoPor || '')}<div class="fase-pct">${pnpQuando(r.criadoEm)}</div>` : ''}</td>
      <td>${r && (r.editadoPor !== r.criadoPor || +r.editadoEm !== +r.criadoEm) ? `${escapeHtml(r.editadoPor || '')}<div class="fase-pct">${pnpQuando(r.editadoEm)}</div>` : ''}</td>
      <td class="th-center">${podeEditar ? `<button type="button" class="linha-btn destaque" onclick="pnpAbrirRapp('${ano}')">${r ? 'Editar' : 'Registrar'}</button>` : ''}</td></tr>`;
  };
  return `
    ${envio}
    <h2 class="titulo-n2">RAPP · registro manual</h2>
    ${podeEditar ? (colando ? htmlPnpColar(colada) : `<div class="pnp-acoes"><button type="button" class="acao-btn secundario" onclick="pnpAbrirColar()">Colar RAPP do painel (vários anos)</button></div>`) : ''}
    <div class="panel"><table class="ig-docs sem-paginacao">
      <thead><tr><th>Ano base</th><th>Situação</th><th class="num th-center">RAPP do IFPB</th><th class="num th-center">RAPP da Rede</th><th>Cadastrado por</th><th>Editado por</th><th class="th-center">Ação</th></tr></thead>
      <tbody>${anos.map(linhaRapp).join('') || '<tr><td colspan="7" class="muted" style="padding:20px 26px;">Importe os arquivos para registrar a RAPP dos anos que eles trazem.</td></tr>'}</tbody>
    </table></div>
    <p class="form-nota ig-nota">A RAPP é a relação aluno-professor dos cursos presenciais usada na Matriz (Portaria MEC nº 243/2026). O Extrator não a entrega: copie do painel da PNP (Indicadores Legais › Matrículas por Professor, filtrado por Educação Presencial e Programa “Sem Programa Associado” e “PROEJA”) as matrículas equivalentes e o professor equivalente de cada campus. Só aparecem os anos que já têm dados importados.</p>
    <h2 class="titulo-n2">Importações</h2>
    <div class="panel"><table class="ig-docs sem-paginacao">
      <thead><tr><th>Arquivo</th><th>Nome do arquivo</th><th>Anos</th><th class="num th-center">Linhas do IFPB</th><th>Importado por</th></tr></thead>
      <tbody>${Object.entries(arquivos).sort((a, b) => (PNP_TIPOS[a[0]] || {}).consulta - (PNP_TIPOS[b[0]] || {}).consulta).map(linhaArq).join('')
        || '<tr><td colspan="5" class="muted" style="padding:20px 26px;">Nenhum arquivo importado ainda.</td></tr>'}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Extrator: <a href="${PNP_EXTRATOR}" target="_blank" rel="noopener">moduloextratorpnp.mec.gov.br</a>. Cada arquivo traz vários anos; ao importar de novo, os anos que ele traz são substituídos e a RAPP registrada continua guardada.</p>`;
}
// prévia: o que foi reconhecido em cada arquivo, antes de gravar
function htmlPnpPrevia(pv){
  const linha = a => `<tr>
      <td>${escapeHtml(a.arquivo)}</td>
      <td>${a.tipo ? `<b>${escapeHtml(a.nome)}</b>` : a.nome ? `${escapeHtml(a.nome)}<div class="fase-pct">ainda não usado: fica de fora</div>` : '<span class="muted">não reconhecido</span>'}</td>
      <td>${escapeHtml(Object.keys(a.anos || {}).sort().join(', '))}</td>
      <td class="num">${a.tipo ? (a.linhasIfpb || 0).toLocaleString('pt-BR') : ''}</td>
      <td class="num">${(a.linhas || 0).toLocaleString('pt-BR')}</td></tr>`;
  const usados = pv.arquivos.filter(a => a.tipo);
  return `
    <h2 class="titulo-n2">Conferir antes de importar</h2>
    <div class="panel"><table class="ig-docs sem-paginacao">
      <thead><tr><th>Arquivo</th><th>Reconhecido como</th><th>Anos</th><th class="num th-center">Linhas do IFPB</th><th class="num th-center">Linhas da Rede</th></tr></thead>
      <tbody>${pv.arquivos.map(linha).join('')}</tbody>
    </table></div>
    ${pv.repetidos.length ? `<div class="aviso-box"><p>Mais de um arquivo do mesmo tipo (${escapeHtml(pv.repetidos.join(', '))}): vale o último da lista.</p></div>` : ''}
    <div class="pnp-acoes">
      <button type="button" class="acao-btn" ${usados.length ? '' : 'disabled'} onclick="pnpImportar()">Importar ${usados.length} arquivo(s)</button>
      <button type="button" class="acao-btn secundario" onclick="pnpCancelarPrevia()">Cancelar</button>
      <span class="fase-pct">Vão para o banco cerca de ${Math.max(1, Math.round(pv.kb))} KB (campi do IFPB e somas por instituição).</span>
    </div>`;
}
// RAPP colada do painel: caixa de texto e, depois de conferir, a tabela campus × ano
function htmlPnpColar(c){
  const caixa = `
    <div class="panel pnp-colar">
      <div class="form-field"><label for="pnpRappTexto">Tabelas do painel da PNP, um ano por bloco</label>
        <textarea id="pnpRappTexto" rows="9" spellcheck="false" placeholder="dados 2025:&#10;Instituição&#9;Estrutura com Matrícula&#9;RAP&#9;Matrículas Equivalentes - RAP&#9;Professor Equivalente&#10;IFPB&#9;Campus Areia&#9;34,69&#9;433,57&#9;12,50&#10;…">${escapeHtml(c ? c.texto : '')}</textarea></div>
      <p class="form-nota">Copie a tabela “Matrículas por Professor” do painel (Educação Presencial) e escreva o ano antes de cada uma (“dados 2025:”). “(Vide)” fica vazio. Os nomes antigos passam ao nome de hoje (Avançado João Pessoa Mangabeira → João Pessoa Zona Sul; Centro de Referência Santa Luzia → Santa Luzia, somado ao campus). A Reitoria fica de fora.</p>
      <div class="pnp-acoes">
        <button type="button" class="acao-btn" onclick="pnpConferirColada()">Conferir</button>
        <button type="button" class="acao-btn secundario" onclick="pnpCancelarColada()">Cancelar</button>
      </div>
    </div>`;
  if(!c) return caixa;
  const anos = Object.keys(c.anos).sort();
  const campi = [...new Set(anos.flatMap(a => Object.keys(c.anos[a])))].sort((a, b) => pnpNomeCampus(a).localeCompare(pnpNomeCampus(b), 'pt-BR'));
  const cel = (a, k) => { const x = c.anos[a][k]; const r = pnpRappDe(x);
    return `<td class="num num-ind${c.usar.includes(a) ? '' : ' muted'}" title="${x ? `${pnpDec(x.mat)} ÷ ${pnpDec(x.prof)}` : 'sem valor'}">${r != null ? pnpDec(r) : x ? '<span class="muted">—</span>' : ''}</td>`; };
  const totais = anos.map(a => { const t = pnpConferirRapp(c.anos[a]).total.rapp; return `<td class="num num-ind">${t != null ? pnpDec(t) : ''}</td>`; }).join('');
  const avisos = [
    c.substituir.length ? `Já têm RAPP registrada e serão substituídos (a RAPP da Rede registrada continua): <b>${c.substituir.join(', ')}</b>.` : '',
    c.semDados.length ? `Sem arquivos da PNP importados, ficam de fora: <b>${c.semDados.join(', ')}</b>.` : '',
    Object.keys(c.renomeadas).length ? `Nome de hoje: ${Object.entries(c.renomeadas).map(([a, b]) => `${escapeHtml(a)} → <b>${escapeHtml(b)}</b>`).join('; ')}.` : '',
    c.ignoradas.length ? `Fora do registro: ${c.ignoradas.map(escapeHtml).join(', ')}.` : '',
    c.divergencias.length ? `A RAP do painel não bate com matrículas ÷ professores em: ${c.divergencias.map(escapeHtml).join('; ')}.` : '',
    c.semAno ? `${c.semAno} linha(s) sem o ano antes da tabela ficaram de fora.` : '',
  ].filter(Boolean);
  return `${caixa}
    <h2 class="titulo-n2">Conferir antes de registrar</h2>
    ${avisos.length ? `<div class="aviso-box"><ul class="pnp-avisos">${avisos.map(a => `<li>${a}</li>`).join('')}</ul></div>` : ''}
    <div class="panel pnp-colada-tab"><table class="ig-docs sem-paginacao">
      <thead><tr><th>Campus</th>${anos.map(a => `<th class="num th-center">${a}</th>`).join('')}</tr></thead>
      <tbody>${campi.map(k => `<tr><td>${escapeHtml(pnpNomeCampus(k))}</td>${anos.map(a => cel(a, k)).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>IFPB</td>${totais}</tr></tfoot>
    </table></div>
    <div class="pnp-acoes">
      <button type="button" class="acao-btn" id="pnpGravarColada" ${c.usar.length ? '' : 'disabled'} onclick="pnpGravarColada()">Registrar RAPP de ${c.usar.length} ano(s)</button>
      <button type="button" class="acao-btn secundario" onclick="pnpCancelarColada()">Cancelar</button>
      <span class="fase-pct">RAPP = matrículas equivalentes ÷ professor equivalente; “—”: o painel não traz os dois valores. A RAPP da Rede se registra depois, no Editar de cada ano.</span>
    </div>`;
}
// formulário da RAPP de um ano: valores do painel por campus + RAPP da Rede; conferência ao vivo
function htmlPnpRappForm(vm){
  const { campi, valores, rede, rapGeral } = vm;
  const linha = c => { const x = valores[c] || {}; return `<tr data-campus="${escapeAttr(c)}">
      <td>${escapeHtml(pnpNomeCampus(c))}</td>
      <td class="num num-ind muted">${rapGeral[c] != null ? pnpDec(rapGeral[c]) : ''}</td>
      <td class="num"><input type="text" inputmode="decimal" class="pnp-num" data-k="mat" value="${x.mat != null ? pnpDec(x.mat) : ''}" placeholder="0,00" oninput="pnpConferirForm()"></td>
      <td class="num"><input type="text" inputmode="decimal" class="pnp-num" data-k="prof" value="${x.prof != null ? pnpDec(x.prof) : ''}" placeholder="0,00" oninput="pnpConferirForm()"></td>
      <td class="num num-ind"><b data-rapp></b></td></tr>`; };
  return `
    <div class="pnp-rapp-tab"><table class="ig-docs sem-paginacao" id="pnpRappTab">
      <thead><tr><th>Campus</th><th class="num th-center">RAP geral (Extrator)</th><th class="num th-center">Matrículas equivalentes RAP</th><th class="num th-center">Professor equivalente</th><th class="num th-center">RAPP</th></tr></thead>
      <tbody>${campi.map(linha).join('')}</tbody>
      <tfoot><tr><td><b>IFPB</b></td><td></td><td class="num"><b id="pnpTotMat"></b></td><td class="num"><b id="pnpTotProf"></b></td><td class="num num-ind"><b id="pnpTotRapp"></b></td></tr></tfoot>
    </table></div>
    <div class="form-grid pnp-rede-campo">
      <div class="form-field"><label for="pnpRede">RAPP da Rede (RFEPCT)</label><input type="text" inputmode="decimal" id="pnpRede" class="pnp-num" value="${rede != null ? pnpDec(rede) : ''}" placeholder="0,00"></div>
    </div>
    <p class="form-nota">Confira a linha IFPB com a linha Total do painel antes de salvar. A RAPP de cada campus e a do IFPB são calculadas: soma das matrículas ÷ soma dos professores (só dos campi com os dois valores). Deixe vazio o que o painel mostra como “(Vide)”.</p>`;
}

/* ---------- Indicadores › Base PNP ---------- */
const PNP_COLS = [['rap', 'RAPP'], ['iea', 'IEA'], ['tec', 'Técnico'], ['form', 'Formação'], ['eja', 'EJA']];
// vm = { anos, ano, r (pnpLinhasDoAno) }
function htmlBasePnp(vm){
  const { anos, ano, r } = vm;
  if(!anos.length) return `<div class="aviso-box discreto"><p>Nenhum arquivo da Plataforma Nilo Peçanha importado ainda. A importação fica em Integrações › Plataforma Nilo Peçanha.</p></div>`;
  const op = anos.slice().sort().reverse().map(a => `<option value="${a}"${a === ano ? ' selected' : ''}>${a}</option>`).join('');
  const cel = (l, k) => {
    const v = l[k];
    const txt = k === 'rap' ? pnpDec(v) : pnpPct(v);
    if(l.tipo === 'rede') return k === 'rap' && l.rapOrigem === 'extrator'
      ? `<td class="num num-ind pnp-prov" title="RAPP da Rede não registrada: RAP geral do Extrator">${txt}</td>` : `<td class="num num-ind">${txt}</td>`;
    const f = pnpFaixa(k, v, r.ieaRede);
    const vazio = v == null || (k !== 'rap' && k !== 'iea' && v === 0);
    const cor = f ? f.cor : 'red';
    const dica = f ? `Faixa ${f.faixa} · peso ${String(f.peso).replace('.', ',')} na Matriz · ${PNP_META[k]}` : 'Sem valor no ano';
    const prov = k === 'rap' && l.rapOrigem === 'extrator' ? ' pnp-prov' : '';
    return `<td class="num num-ind rfepct-cell rfepct-${cor}${prov}" title="${escapeAttr(dica)}">${vazio ? '' : txt}</td>`;
  };
  const linha = l => `<tr class="pnp-${l.tipo}${l.tipo === 'rede' ? ' linha-destaque' : ''}"><td>${escapeHtml(l.nome)}</td>${PNP_COLS.map(([k]) => cel(l, k)).join('')}</tr>`;
  const rapp = r.rapp.registrada
    ? `RAPP registrada por ${escapeHtml(r.rapp.editadoPor || r.rapp.por || '')} em ${pnpQuando(r.rapp.editadoEm || r.rapp.em)}`
    : 'RAPP ainda não registrada';
  return `
    ${r.rapp.registrada ? '' : `<div class="aviso-box"><p>A RAPP de ${escapeHtml(ano)} ainda não foi registrada: a coluna RAPP mostra, tachada, a RAP geral do Extrator (todas as modalidades), que não é a usada na Matriz. O registro fica em Integrações › Plataforma Nilo Peçanha.</p></div>`}
    <div class="filter-bar">
      <div class="filter-field"><label for="pnpAno">Ano base</label><select id="pnpAno" onchange="pnpEscolherAno(this.value)">${op}</select></div>
    </div>
    <div class="result-count">Ano base ${escapeHtml(ano)} · ${rapp}</div>
    <div class="panel"><table class="ig-docs pnp-base sem-paginacao">
      <thead><tr><th>Unidade</th>${PNP_COLS.map(([, t]) => `<th class="num th-center">${t}</th>`).join('')}</tr></thead>
      <tbody>${r.linhas.map(linha).join('')}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Fonte: Plataforma Nilo Peçanha (Extrator), ano base ${escapeHtml(ano)}. Cores pelas faixas da Matriz (Portaria MEC nº 243/2026); a dica de cada célula mostra a faixa e o peso. RFEPCT: IEA de toda a Rede; Técnico, Formação e EJA só dos Institutos Federais; RAPP registrada do painel. IFPB: soma dos campi. RAPP = matrículas equivalentes presenciais ÷ professor equivalente; IEA = concluídos ÷ (concluídos + evadidos); Técnico, Formação e EJA = matrícula equivalente do tipo ÷ geral.</p>`;
}
