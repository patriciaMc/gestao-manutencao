"""Monta o pacote isolado de teste com o build atual e os dados fictícios."""
from argparse import ArgumentParser
from hashlib import sha256
from html import escape
from pathlib import Path
from shutil import copy2, copytree
import re

parser = ArgumentParser()
parser.add_argument('build', type=Path)
parser.add_argument('recursos_demo', type=Path)
parser.add_argument('destino', type=Path)
parser.add_argument('--versao', required=True)
args = parser.parse_args()
aqui = Path(__file__).resolve().parent
destino = args.destino
if destino.exists():
    parser.error('Use um diretório de destino novo.')
copytree(args.build, destino)
recursos = (
    'financeiro-demo.js', 'inventario-ficticio.js', 'csv-parse-sync.js', 'csv-parse-LICENSE.txt',
    'importar-inventario-demo.js', 'orcamentos-validacao.js', 'importar-precos.js',
    'manual-orcamentos.html', 'sinapi-sc-2026-08-composicoes.json', 'sinapi-sc-2026-08-medicao.json',
    'SINAPI-SC-2026-08-sem-desoneracao.csv',
)
for recurso in recursos:
    copy2(args.recursos_demo / recurso, destino / recurso)
for adaptador in ('patrimonio-demo.js', 'medicoes-demo.js', 'operacao-demo.js', 'governanca-demo.js', 'demonstracao.js',
                 'demonstracao.css', 'atualizacoes.html', 'os-simulada.pdf'):
    copy2(aqui / adaptador, destino / adaptador)

scripts = ('financeiro-demo.js', 'inventario-ficticio.js', 'csv-parse-sync.js', 'importar-inventario-demo.js',
           'orcamentos-validacao.js', 'patrimonio-demo.js', 'medicoes-demo.js', 'operacao-demo.js', 'governanca-demo.js', 'demonstracao.js')
digest_css = sha256((destino / 'demonstracao.css').read_bytes()).hexdigest()[:12]
tags = [f'    <link rel="stylesheet" href="/demonstracao.css?v={digest_css}">']
for nome in scripts:
    digest = sha256((destino / nome).read_bytes()).hexdigest()[:12]
    tags.append(f'    <script src="/{nome}?v={digest}"></script>')
tags.append(f'    <meta name="sgp-versao" content="{escape(args.versao, quote=True)}">')
index = destino / 'index.html'
html = index.read_text()
index.write_text(html.replace('  </head>', '\n'.join(tags) + '\n  </head>', 1))

# O painel público aponta as referências do código para o repositório, com os artefatos
# temporários do computador apresentados só como texto.
raiz = aqui.parents[1]
html = (raiz / 'documentation/auditoria-sgp.html').read_text()
github = 'https://github.com/patriciaMc/gestao-manutencao/blob/integracao-inventario/'
def ajustar_href(match):
    link = match.group(1)
    if link.startswith(('http://127.0.0.1:', 'http://localhost:')):
        return ''
    if link.startswith(('#', 'https://', 'http://')):
        return match.group(0)
    if link.startswith(('/tmp/', '/home/', 'file:')):
        return ''
    relativo = link[3:] if link.startswith('../') else f'documentation/{link}'
    return f' href="{github}{relativo}"'
html = re.sub(r' href="([^"]+)"', ajustar_href, html)
meta_versao = f'<meta name="sgp-versao" content="{escape(args.versao, quote=True)}">'
(destino / 'acompanhamento.html').write_text(html.replace('</head>', f'  {meta_versao}\n</head>', 1))
atualizacoes = destino / 'atualizacoes.html'
atualizacoes.write_text(atualizacoes.read_text().replace('</head>', f'  {meta_versao}\n</head>', 1))
