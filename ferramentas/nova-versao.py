#!/usr/bin/env python3
"""Marca uma nova versão do GEDI para forçar os navegadores a baixar os arquivos novos.

Uso (na pasta do projeto):  python3 ferramentas/nova-versao.py 5.6

Atualiza o ?v= de todos os arquivos assets/ no index.html, a variável GEDI_VERSAO
e o versao.json. Rode antes de enviar os arquivos ao GitHub.
"""
import re, sys, pathlib
if len(sys.argv) != 2:
    sys.exit('Informe a versão. Ex.: python3 ferramentas/nova-versao.py 5.6')
v = sys.argv[1]
raiz = pathlib.Path(__file__).resolve().parent.parent
idx = raiz / 'index.html'
s = idx.read_text(encoding='utf-8')
s = re.sub(r'((?:src|href)="assets/[^"?]+\.(?:js|css))(\?v=[^"]*)?"', lambda m: f'{m.group(1)}?v={v}"', s)
s = re.sub(r"window\.GEDI_VERSAO = '[^']*';", f"window.GEDI_VERSAO = '{v}';", s)
idx.write_text(s, encoding='utf-8')
(raiz / 'versao.json').write_text('{ "versao": "%s" }\n' % v, encoding='utf-8')
print(f'Versão {v} marcada em index.html e versao.json.')
