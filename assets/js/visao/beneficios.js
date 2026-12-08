/* ================= Visão · Detalhamento de Benefícios =================
 * Demandas priorizadas com mais de uma unidade beneficiada: quanto cada uma recebeu (R$). O Balanço usa os
 * valores em proporção para dividir a execução da demanda; sem o detalhamento, a execução fica com quem executou.
 */
// vm = { lista: [{ d, detalhado, podeEditar }], f: { situacao, unidade }, ano, unidades, total, pendentes }
function htmlBeneficios(vm){
  const { lista, f, ano, unidades, total, pendentes } = vm;
  const opc = (v, rot, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${escapeHtml(rot)}</option>`;
  const cartao = ({ d, detalhado, podeEditar }) => {
    const det = d.detalhamentoBeneficio || {};
    const soma = d.beneficiarias.reduce((s, u) => s + (Number(det[u]) || 0), 0);
    return `<div class="panel bf-cartao" id="bf_${d.docId}">
      <div class="bf-cab">
        <div><b>${escapeHtml(d.id || d.idBase || '')}</b> · ${escapeHtml(d.descricao)}
          <div class="fase-pct" style="font-family:inherit;">executora: ${escapeHtml(nomeUnidade(d.unidade))} · ação ${escapeHtml(d.acao || '—')} · valor da demanda: ${fmtBRL(d.valor)}</div></div>
        <span class="ig-chip pan-tag ${detalhado ? 'ok' : 'pan-tag-falta'}">${detalhado ? 'Detalhado' : 'Detalhamento pendente'}</span>
      </div>
      <div class="bf-campos">${d.beneficiarias.map(u => `<div class="filter-field bf-campo"><label for="bf_${d.docId}_${u}">${escapeHtml(nomeUnidade(u))}</label>
        <input type="text" inputmode="decimal" id="bf_${d.docId}_${u}" data-un="${u}" value="${det[u] ? igValor(Number(det[u])) : ''}" placeholder="0,00"${podeEditar ? '' : ' disabled'} oninput="bfSomar('${d.docId}')"></div>`).join('')}</div>
      <div class="bf-rodape">
        <span class="result-count" id="bf_${d.docId}_soma">${soma ? `Soma: ${fmtBRL(soma)}${Math.abs(soma - d.valor) >= 0.005 ? ` · ${soma > d.valor ? 'acima' : 'abaixo'} do valor da demanda em ${fmtBRL(Math.abs(soma - d.valor))} (vale a proporção)` : ' · igual ao valor da demanda'}` : 'Sem valores: a execução fica com a executora'}</span>
        ${d.detalhamentoBeneficioPor ? `<span class="result-count">por ${escapeHtml(d.detalhamentoBeneficioPor)}${d.detalhamentoBeneficioEm ? ` em ${igDataHora(d.detalhamentoBeneficioEm)}` : ''}</span>` : ''}
        ${podeEditar ? `<button type="button" class="acao-btn" onclick="bfSalvar('${d.docId}')">Salvar</button>` : '<span class="muted">Só a gestão da unidade executora edita.</span>'}
      </div>
    </div>`;
  };
  return `
    <div class="filter-bar">
      <div class="filter-field"><label for="bfSituacao">Situação</label><select id="bfSituacao" onchange="bfFiltro('situacao', this.value)">${opc('pendentes', 'Pendentes', f.situacao)}${opc('detalhadas', 'Detalhadas', f.situacao)}${opc('todas', 'Todas', f.situacao)}</select></div>
      <div class="filter-field"><label for="bfUnidade">Unidade executora</label><select id="bfUnidade" onchange="bfFiltro('unidade', this.value)">${opc('', 'Todas', f.unidade)}${unidades.map(u => opc(u, nomeUnidade(u), f.unidade)).join('')}</select></div>
      <button type="button" class="filter-clear" onclick="bfLimpar()">Limpar filtros</button>
    </div>
    <div class="result-count">${ano} · ${total} demanda(s) priorizada(s) com mais de uma unidade beneficiada · <b>${pendentes} pendente(s)</b> · mostrando ${lista.length}</div>
    ${lista.length ? lista.map(cartao).join('') : `<div class="state-box"><h3>${f.situacao === 'pendentes' && total ? 'Nenhum detalhamento pendente' : 'Nenhuma demanda neste filtro'}</h3><p>Demandas priorizadas com mais de uma unidade beneficiada aparecem aqui.</p></div>`}
    <p class="form-nota ig-nota">Informe quanto do recurso da demanda é de cada unidade beneficiada (R$). O Balanço divide a execução da demanda nessa proporção; a soma não precisa ser igual ao valor da demanda. Sem valores, a execução fica com a unidade executora.</p>`;
}
