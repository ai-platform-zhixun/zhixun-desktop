"""Exercise CodeWiki's upstream dependency parser and documentation ordering, without network."""
from pathlib import Path
import json
import os
import sys
import tempfile
from importlib.metadata import version

root = Path(sys.prefix).resolve().parent
os.environ.update(TIKTOKEN_CACHE_DIR=str(root/'encoding'), PYTHON_DOTENV_DISABLED='1')
assert version('codewiki') == '2.0.0'

def guard(event, args):
    if event in ('socket.connect', 'socket.getaddrinfo', 'socket.bind', 'subprocess.Popen', 'os.system'):
        raise RuntimeError('External operation blocked: ' + event)

sys.addaudithook(guard)
from codewiki.src.be.dependency_analyzer import DependencyParser, build_graph_from_components, dependency_first_dfs
import codewiki.src.be
# The 2.0.0 wheel omits updater. Load that package only from the same upstream checkout.
backend = root/'upstream/codewiki/src/be'
assert (backend/'dependency_analyzer/ast_parser.py').read_bytes() == (Path(codewiki.src.be.__file__).parent/'dependency_analyzer/ast_parser.py').read_bytes()
codewiki.src.be.__path__.append(str(backend))
from codewiki.src.be.updater.graph_diff import diff_graphs

if '--server' in sys.argv:
    repo = Path(sys.argv[-1]).resolve(strict=True)
    assert repo.parent == root and repo.name.startswith('pilot-')
    parser = DependencyParser(str(repo), use_gitignore=False)
    nodes = parser.parse_repository()
    graph = build_graph_from_components(nodes)
    print(json.dumps({'modules':len(parser.modules),
                      'nodes':[(k,n.name,n.start_line) for k,n in nodes.items()],
                      'graph':{k:sorted(v) for k,v in graph.items()}}))
    sys.exit(0)

with tempfile.TemporaryDirectory(dir=root, prefix='synthetic-') as temp:
    repo = Path(temp)
    (repo/'policy.ts').write_text('export function valid(id: number) { return id > 0 }\n'
        'export function rollback(id: number) { return valid(id) }\n', encoding='utf8')
    (repo/'approval.ts').write_text("import {rollback} from './policy'\n"
        'export function approve(id: number) { return rollback(id) }\n'
        'export function indirect(api: any, id: number) { return api.rollback(id) }\n', encoding='utf8')
    parser = DependencyParser(temp, use_gitignore=False)
    nodes = parser.parse_repository()
    graph = build_graph_from_components(nodes)
    order = dependency_first_dfs(graph)
    print(json.dumps({'version':version('codewiki'), 'modules':sorted(parser.modules),
        'nodes':[(k,n.name,n.start_line) for k,n in nodes.items()],
        'graph':{k:sorted(v) for k,v in graph.items()}, 'documentationOrder':order}, ensure_ascii=False))
    assert nodes and len(order) == len(graph)
    assert graph['approval.ts::approve'] == {'policy.ts::rollback'}
    assert order.index('policy.ts::valid') < order.index('policy.ts::rollback') < order.index('approval.ts::approve')
    policy = repo / 'policy.ts'
    originals = {p.name:p.read_text(encoding='utf8') for p in repo.glob('*.ts')}
    policy.write_text(policy.read_text(encoding='utf8').replace('id > 0','id >= 0'),encoding='utf8')
    updated = DependencyParser(temp, use_gitignore=False).parse_repository()
    delta = diff_graphs(nodes,updated)
    print('body',sorted(delta.body),'interface',sorted(delta.interface),'edge',sorted(delta.edge))
    assert delta.body == {'policy.ts::valid'} and not delta.interface and not delta.edge
    assert not (delta.added or delta.deleted)
    print('PASS offline dependency graph, ordering, change detection')
    if '--bridge' in sys.argv:
        print(json.dumps({'version':version('codewiki'),'files':originals,'order':order,
            'nodes':[(k,n.name,n.start_line) for k,n in nodes.items()],
            'graph':{k:sorted(v) for k,v in graph.items()},'changed':sorted(delta.body)}))
