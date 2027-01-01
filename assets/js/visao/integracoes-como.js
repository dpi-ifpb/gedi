/* ================= Visão · Integrações: “Como funciona” =================
 * Texto de referência dos relatórios do Tesouro Gerencial, montado a partir das definições do leitor (TG).
 */
function htmlComoFuncionaTG(){
  const R = TG.RELATORIOS_TG, G = TG.GRUPOS;
  const col = (rel, g, opcional) => `<tr><td>${escapeHtml(g)}</td><td>${G[g].length > 1 ? `${G[g].length} colunas` : '1 coluna'}</td><td>${opcional ? 'opcional' : '<b>obrigatória</b>'}</td></tr>`;
  const tabelaCols = rel => `<div class="panel"><table class="ig-como-t"><thead><tr><th>Coluna no Tesouro Gerencial</th><th>Ocupa</th><th>Situação</th></tr></thead><tbody>
    ${rel.obrigatorios.map(g => col(rel, g)).join('')}${rel.opcionais.map(g => col(rel, g, true)).join('')}</tbody></table></div>`;
  const eventosPorTipo = Object.entries(TG.TIPOS_EVENTO).filter(([k]) => k !== 'outro').map(([k, rot]) =>
    `<tr><td>${rot}</td><td class="mono">${Object.entries(TG.EVENTOS).filter(([, t]) => t === k).map(([c]) => c).join(', ')}</td></tr>`).join('');
  return `
    <div class="ig-como">
      <section>
        <h3 class="ig-h3">Como os dados chegam</h3>
        <p>O GEDI lê relatórios exportados do Tesouro Gerencial em CSV. Cada arquivo traz o ano inteiro e substitui o anterior do mesmo relatório e exercício; a cada envio o GEDI compara com a importação vigente e mostra o que entrou, o que mudou e o que saiu antes de gravar.</p>
        <p>Os relatórios chegam de duas formas, com o mesmo processamento: pela <b>importação automática</b>, que lê nos dias e horários da agenda as submissões do Tesouro Gerencial enviadas ao e-mail do GEDI, e pelo <b>envio manual</b>, na aba “Enviar arquivo” (CSV, Excel ou o zip da submissão), por administradores e gestores de orçamento com acesso a todas as unidades. Uma importação automática com diferenças fortes em relação à vigente fica aguardando revisão.</p>
        <ul class="ig-lista">
          <li>O GEDI reconhece o relatório pelas colunas e aceita CSV (UTF-16, UTF-8 ou Latin-1, separados por tabulação, ponto e vírgula ou vírgula; recomendado: tabulação) ou planilha Excel (.xlsx), quando o Tesouro Gerencial não exporta em CSV. No Excel, as células mescladas (dia e empenho repetidos) são preenchidas na leitura.</li>
          <li>Um arquivo idêntico ao da importação vigente não é importado de novo (aviso verde "Já importado"): a importação vigente fica registrada como conferida. Linhas em que todos os valores são zero ou vazios são ignoradas.</li>
          <li>Uma importação pode ser removida, com motivo; a anterior volta a valer. Nada é apagado do histórico. As linhas das ${IG_MANTER_LINHAS} importações mais recentes de cada relatório (5, nas execuções) ficam guardadas; das mais antigas, só o resumo.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 1 · ${R.dotacao.nome}</h3>
        <p>${R.dotacao.descricao} Uma linha por dia, evento e classificação (UG, fonte, resultado primário, ação, plano orçamentário e grupo de despesa).</p>
        <h4 class="ig-h4">Colunas</h4>${tabelaCols(R.dotacao)}
        <h4 class="ig-h4">Itens de informação (nas colunas, cada um com Movim. Credor e Movim. Devedor)</h4>
        <div class="panel"><table><thead><tr><th>Item</th><th>Nome no Tesouro Gerencial</th><th>Uso no GEDI</th></tr></thead><tbody>
          ${Object.entries(TG.ITENS_DOTACAO).map(([c, it]) => `<tr><td class="mono">${c}</td><td>${it.nome}</td><td>${c === '20' ? 'bloqueios, contingenciamentos e pré-empenhos' : 'compõe a dotação atualizada'}</td></tr>`).join('')}
          ${Object.entries(TG.ITENS_IGNORADOS).map(([c, t]) => `<tr><td class="mono">${c}</td><td>${t.split(':')[0]}</td><td>não enviar: ${escapeHtml(t.split(':')[1].trim())}</td></tr>`).join('')}
        </tbody></table></div>
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>O valor de cada item é a soma de Movim. Credor e Movim. Devedor. O Tesouro Gerencial já entrega o credor com sinal negativo.</li>
          <li>A métrica “Saldo” não é aceita: ela soma o saldo de cada mês e multiplica os valores.</li>
          <li>A coluna Evento diz o que cada lançamento é. Um evento novo, ainda não classificado, entra nos totais normalmente e aparece como aviso na importação.</li>
        </ul>
        <div class="panel"><table><thead><tr><th>Tipo de movimento</th><th>Eventos do SIAFI</th></tr></thead><tbody>${eventosPorTipo}</tbody></table></div>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 2 · ${R.nc.nome}</h3>
        <p>${R.nc.descricao} O relatório traz as duas pontas de cada nota: a provisão ou destaque <b>recebido</b> (contas 5222…) e o <b>concedido</b> (contas 6222…).</p>
        <h4 class="ig-h4">Colunas</h4>${tabelaCols(R.nc)}
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>A métrica é Movim. Líquido. Cada lançamento pertence à <b>UG Executora</b>: o crédito de uma UG é o que recebeu menos o que concedeu. Assim as devoluções (nota emitida por quem devolve, com valor negativo) ficam certas.</li>
          <li>Provisão é crédito do próprio IFPB, entre as suas UGs; destaque é crédito de outro órgão (MEC, FNDE, Saúde…) ou enviado a outro órgão.</li>
          <li>Cada linha é identificada pelo documento completo (23 caracteres: UG, gestão, ano e número), pela UG, pela favorecida e pela classificação. O número curto da NC se repete entre UGs e não serve como chave.</li>
          <li>As observações do SIAFI chegam com caracteres de controle no lugar das quebras de linha; o GEDI limpa o texto.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 3 · ${R.execucao.nome}</h3>
        <p>${R.execucao.descricao} Filtros: ano de lançamento e órgão da UG executora 26417 (assim entram também os destaques de outros órgãos executados pelo IFPB). Uma linha por dia, empenho e classificação.</p>
        <h4 class="ig-h4">Colunas</h4>${tabelaCols(R.execucao)}
        <h4 class="ig-h4">Itens de informação (nas colunas, métrica Movim. Líquido · Item Informação)</h4>
        <div class="panel"><table><thead><tr><th>Item</th><th>Nome no Tesouro Gerencial</th><th>Uso no GEDI</th></tr></thead><tbody>
          ${Object.entries(TG.ITENS_EXECUCAO).map(([c, it]) => `<tr><td class="mono">${c}</td><td>${it.nome}</td><td>${it.obrigatorio ? '<b>obrigatório</b>' : 'restos a pagar'}</td></tr>`).join('')}
        </tbody></table></div>
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>Use os itens “controle empenho” (29, 31 e 34): são eles que trazem o número da NE. O item 23 vem sem NE.</li>
          <li>Não coloque <b>Evento</b> nem <b>Documento Origem</b> neste relatório: o Evento derruba as colunas de liquidado e pago, e o Documento Origem repete a NE e multiplica o arquivo. Use a “UG Responsável” sem prefixo e a “NE CCor - Descrição”: as versões “NE - …” só vêm preenchidas nas linhas de empenho.</li>
          <li>Itens de saldo (a liquidar, a pagar) não entram: o GEDI calcula a partir dos movimentos.</li>
          <li>O dia “000” é a abertura do exercício (inscrição de restos a pagar) e entra como 1º de janeiro.</li>
          <li><b>Privacidade:</b> quando o favorecido é pessoa física (CPF), o GEDI não guarda o CPF, o nome nem o texto da descrição; da descrição, guarda só o ID do GEDI, se houver. Números de CPF e de matrícula escritos no texto de outras NEs também são omitidos.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 4 · ${R.eventos.nome}</h3>
        <p>${R.eventos.descricao} Mesmos filtros do relatório 3; linhas: Dia Lançamento, NE CCor e Evento; itens 29, 37 e 42. O Evento só funciona com os itens lançados na própria NE, por isso fica num relatório à parte.</p>
        <ul class="ig-lista">
          <li>Os eventos dão nome aos movimentos do empenho; os valores continuam vindo do relatório 3. Os dois se conferem: a soma dos eventos de cada empenho, em cada dia, tem de ser igual ao empenhado do relatório 3.</li>
          <li>Lançamentos de valor zero (mudança interna de situação do empenho: em liquidação, a pagar, pago) são ignorados.</li>
          <li>Envie os dois relatórios do mesmo dia; o GEDI avisa quando estão em datas diferentes.</li>
        </ul>
        <div class="panel"><table><thead><tr><th>Movimento do empenho</th><th>Eventos do SIAFI</th></tr></thead><tbody>
          ${Object.entries(TG.TIPOS_MOV_EMPENHO).filter(([k]) => k !== 'outro').map(([k, rot]) => `<tr><td>${rot}</td><td class="mono">${Object.entries(TG.EVENTOS_EMPENHO).filter(([, t]) => t === k).map(([c]) => c).join(', ')}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
      <section>
        <h3 class="ig-h3">Relatórios 5 e 6 · ${R.contratos.nome} e ${R.contratosId.nome}</h3>
        <p>Os contratos das UGs do IFPB pelas contas de controle 8.1.2.3.1. Filtros dos dois: Órgão UGE = 26417 e Conta Contábil (Número como texto) começa com 81231. A conta 71231 não precisa entrar: repete o total, sem o contrato.</p>
        <h4 class="ig-h4">${R.contratos.nome}</h4>
        <p>${R.contratos.descricao} Filtro de Ano Lançamento com <b>um ano só</b>. Linhas: UG Executora, Conta Contábil, Conta Corrente e Mês Lançamento; métricas Movim. Líquido – R$ (Conta Contábil) e Saldo – R$ (Conta Contábil). Sem Documento, Favorecido ou Observação, que multiplicam as linhas.</p>
        ${tabelaCols(R.contratos)}
        <h4 class="ig-h4">${R.contratosId.nome}</h4>
        <p>${R.contratosId.descricao} Linhas: UG Executora, Conta Corrente, Favorecido Doc. e Doc – Observação; métrica Movim. Líquido – R$ (Conta Contábil); sem Documento e sem mês. O ano ou os anos vêm do filtro de Ano Lançamento.</p>
        ${tabelaCols(R.contratosId)}
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>Conta 8123101TT01 = em execução (o que falta executar; o saldo passa de um ano para o outro) e 8123101TT02 = executados (começa em zero a cada ano). TT é o tipo do contrato: 01 seguros, 02 serviços, 03 aluguéis, 04 fornecimento de bens, 09 serviços com PC/RC. "000/AAAA" é o saldo de abertura.</li>
          <li>A conta corrente é o código que cada UG dá ao contrato no SIAFI (IC + sigla + sequencial). Quem é o contratado e qual é o objeto vêm do lançamento de registro (o de maior valor) do relatório de identificações, buscado em todos os anos importados.</li>
          <li>Um contrato antigo, ainda com saldo, foi registrado no ano em que foi firmado: para identificá-lo, importe as identificações desse ano (um arquivo pode trazer vários anos; cada arquivo substitui o que tem o mesmo primeiro ano).</li>
          <li>A categoria (obras, energia, água, limpeza, vigilância…) vem da natureza da despesa paga ao mesmo CNPJ pela mesma UG nas ordens bancárias do exercício e, na falta dela, de palavras da observação do registro e do nome do contratado.</li>
          <li>Favorecido pessoa física: nem o CPF, nem o nome, nem a observação são guardados. O contrato aparece como "Pessoa física".</li>
          <li>A base da tela de Contratos e do Panorama das Obras é montada pela conta do GEDI em até 15 minutos de cada importação.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 7 · ${R.documentos.nome}</h3>
        <p>${R.documentos.descricao} Mostra, na tela do contrato, o executado (bruto), o pago ao contratado (líquido) e as retenções; no detalhe do empenho, os mesmos valores e, na linha do tempo, os documentos de cada pagamento.</p>
        <p>Filtros: <b>Ano Lançamento</b> = o exercício, <b>Órgão UGE</b> = 26417 (o mesmo das Execuções: entram os créditos de outros órgãos executados pelo IFPB) e <b>Item Informação</b> = 34 (Despesas pagas – controle empenho), 38 (Restos a pagar processados pagos) e 46 (Restos a pagar não processados pagos). Pode ficar de fora o Resultado Primário 0 e 1 (folha): nesses empenhos o quadro de pagamentos não aparece. Linhas: UG Executora, UG Responsável, Favorecido Doc., Item Informação, Resultado Primário Lei, NE CCor, OB – Dia Saque Bacen, <b>Dia Lançamento</b>, OB, <b>OB – Tipo</b>, Ação Governo, Fonte Recursos Detalhada, Natureza Despesa Detalhada, <b>Documento</b> e Doc – Observação; métrica <b>Movim. Líquido – Moeda Origem (Item Informação)</b> (a métrica em R$ não aceita o Dia Lançamento).</p>
        ${tabelaCols(R.documentos)}
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>O tipo do documento está nas posições 16 e 17 do número: OB (ordem bancária), NS (nota de sistema), DF (DARF), DR (DAR), GR (GRU), GP (GPS). DARF, DAR, GRU e GPS são as retenções; OB e NS contam pelo favorecido: ao favorecido do empenho (líquido) ou a outros (ISS ao município, trabalhadores na rescisão…).</li>
          <li>Pago ao Banco do Brasil ou à Caixa, pelo OB – Tipo: OB Fatura (fatura paga pelo código de barras: energia, água…) conta como pago ao fornecedor; OB Judicial é conta vinculada ou depósito judicial (retido do contratado); as demais ficam "via banco".</li>
          <li>Cada documento liga-se ao pagamento da execução pelo empenho e pelo <b>dia do lançamento</b>; a soma dos documentos do dia é conferida com o pagamento. Documento cancelado entra com valor negativo; emitido e cancelado no mesmo dia, os dois aparecem juntos e se anulam.</li>
          <li>Guardado em duas partes: as linhas somadas por empenho, tipo de documento, favorecido e item (o que contratos e empenhos leem) e os documentos um a um, em ordem de empenho (o detalhe do empenho lê só a parte do seu). Cada parte lida fica no navegador.</li>
          <li>Pessoa física: nem CPF nem nome são guardados. Os documentos a pessoa física são guardados um a um só nos empenhos que pagam também a CNPJ ou UG (ex.: rescisão paga aos trabalhadores); nos demais, entram só somados.</li>
          <li>A glosa não aparece: o valor glosado não é liquidado nem pago.</li>
          <li>O relatório "Ordens bancárias" continua: é o da Assistência Estudantil e da exportação com o CPF completo.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Como cada valor chega a uma unidade</h3>
        <ul class="ig-lista">
          <li>Pela <b>UG executora</b>, ligada à unidade no cadastro (Administração → Cadastros → Unidades). A ligação respeita o exercício: as unidades que passam ao IF Sertão-PB valem até 2026; as novas, a partir do ano em que começam.</li>
          <li>Pela <b>UG Responsável (UGR)</b>, quando o relatório traz essa coluna. Uma UGR pode ser <b>unidade administrada</b> (os valores vão para a unidade, ex.: Pedras de Fogo, executada pela Reitoria), <b>setor gestor</b> (aparece separado dentro da UG, ex.: Extensão, sem virar unidade) ou <b>outra</b> (fica somada à UG).</li>
          <li>UG ou UGR sem cadastro não trava a importação: os valores ficam na UG executora e a tela mostra a pendência, com o cadastro já preenchido para o administrador.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Do arquivo às análises e projeções</h3>
        <div class="panel"><table class="ig-formulas"><thead><tr><th>Número</th><th>Como é calculado</th><th>Onde aparece</th></tr></thead><tbody>
          <tr><td>Dotação atualizada</td><td>inicial + suplementar + especial + extraordinária + cancelada e remanejada (os remanejamentos entram positivos)</td><td>Dotações</td></tr>
          <tr><td>Indisponível</td><td>item 20, separado pelo evento em contingenciamento, bloqueio para remanejamento e pré-empenho</td><td>Dotações</td></tr>
          <tr><td>Descentralizado</td><td>provisões concedidas pela setorial (a UG que guarda a dotação, a Reitoria) às outras UGs do IFPB, por ação, PO e RP</td><td>Dotações</td></tr>
          <tr><td>Saldo na setorial</td><td>atualizada − indisponível − descentralizado; inclui o que a Reitoria executa diretamente</td><td>Dotações</td></tr>
          <tr><td>Crédito líquido da UG</td><td>recebido − concedido, pela UG Executora</td><td>Créditos</td></tr>
          <tr class="ig-prox"><td>Falta descentralizar à unidade</td><td>previsto na peça (PLOA/LOA) − crédito líquido recebido pela UG da unidade</td><td>Panorama · próxima etapa</td></tr>
          <tr class="ig-prox"><td>Bloqueios por ação</td><td>contingenciamentos e bloqueios do item 20 aplicados à projeção da peça</td><td>Panorama · próxima etapa</td></tr>
          <tr><td>Empenhado, liquidado e pago</td><td>soma dos movimentos dos itens 29, 31 e 34 no exercício, pela UG executora e UGR de cada empenho</td><td>Execuções e Panorama</td></tr>
          <tr><td>A liquidar · a pagar</td><td>empenhado − liquidado · liquidado − pago</td><td>Execuções</td></tr>
          <tr><td>Saldo de restos a pagar</td><td>inscrito + reinscrito − cancelado − pago (processados e não processados)</td><td>Execuções e Panorama</td></tr>
          <tr><td>Empenho de uma demanda</td><td>NEs com o ID do GEDI na descrição ou com o mesmo processo da demanda (quando o processo é de uma só demanda)</td><td>Execuções e Panorama</td></tr>
        </tbody></table></div>
        <p class="form-nota ig-nota">O GEDI acompanha as ações da peça orçamentária. Fora dela, as despesas obrigatórias (RP 1: pessoal e benefícios) e financeiras (RP 0) ficam guardadas, mas não entram nas análises por padrão.</p>
      </section>
    </div>`;
}
