// relatório fictício de Ordens bancárias, no formato do TG (CPFs e nomes inventados) · node gerar-ob-ficticio.js <saída.csv> [lote]
const fs = require('fs');
const H = ['OB - Dia Saque Bacen','OB','UG Executora','','UG Responsável','','Favorecido Doc.','','Item Informação','','Resultado Primário Lei','','Ação Governo','','Fonte Recursos Detalhada','','Natureza Despesa Detalhada','','NE CCor','Doc - Observação','Valor (R$)'];
const q = a => a.map(x => `"${x}"`).join('\t');
const L = ['Ordens bancárias', '', q(H)];
let x = Number(process.argv[3] || 3); const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
let n = 0;
for(let m = 1; m <= 11; m++) for(let i = 0; i < 40; i++){
  const cpf = String(10000000000 + Math.floor(rnd() * 8e10)), ug = ['158469','158281'][i % 2];
  const ob = `${ug}264172026OB${String(++n).padStart(6, '0')}`;
  L.push(q([`${String(5 + i % 20).padStart(2,'0')}/${String(m).padStart(2,'0')}/2026`, ob, ug, 'IFPB CAMPUS X', ug, 'IFPB CAMPUS X', cpf, 'ESTUDANTE FICTICIO ' + i, '21', 'DESPESAS PAGAS', '2', 'PRIMARIO DISCRICIONARIO', i % 3 ? '2994' : '21IV', 'ASSISTENCIA', '1000000000', 'RECURSOS LIVRES', '33901801', 'AUXILIO FINANCEIRO A ESTUDANTES', '-9', `AUXILIO TRANSPORTE REF. ${String(m).padStart(2,'0')}/2026`, '300,00']));
}
L.push(q(['05/03/2026', '158469264172026OB999001', '158469', 'X', '158469', 'X', '12345678000190', 'EMPRESA FICTICIA LTDA', '23', 'RESTOS A PAGAR PAGOS', '2', 'P', '20RL', 'F', '1000000000', 'R', '33903901', 'S', '158469264172025NE000123', 'PAGAMENTO NF 10', '15.000,50']));
L.push(q(['NAO SE APLICA', '-9', '158469', 'X', '158469', 'X', '12345678000190', 'EMPRESA', '21', 'D', '2', 'P', '20RL', 'F', '1', 'R', '33903901', 'S', '-9', '', '100,00']));
fs.writeFileSync(process.argv[2], L.join('\r\n'));
