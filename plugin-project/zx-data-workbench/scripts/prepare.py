"""Extract only the three reviewed Ontologiq SQL generators for local data tests."""
from pathlib import Path
import ast
import hashlib
import os

root = Path(__file__).resolve().parents[1]
path = Path(os.environ['ZX_ONTO_RESOURCES']) / 'ontology-dev/data_tests.py'
content = path.read_bytes()
if hashlib.sha256(content).hexdigest() != '56f8c93f92cff60621a9497d4555cff4dc07a137bc6da9e3a475a6a843c97b50':
    raise ValueError('Ontologiq data_tests.py checksum changed')
source = content.decode()
names = {'DataCheck', '_source_table', '_count', '_identity_unique', '_identity_complete', '_relation_integrity'}
code = ['# Adapted from Ontologiq core data_tests.py under Apache-2.0. Only SQL generators included.',
        'from __future__ import annotations', 'from dataclasses import dataclass',
        'import sqlglot', 'from sqlglot import exp']
for node in ast.parse(source).body:
    if getattr(node, 'name', '') in names:
        code.append(ast.unparse(node))
dest = root / '.work'
dest.mkdir(exist_ok=True)
(dest / 'onto_checks.py').write_text('\n\n'.join(code), encoding='utf-8')
