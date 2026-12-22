"""Bounded, single-request metadata worker. No external SQL input."""
import json
import os
import re
import sys
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid5, NAMESPACE_URL

from jsonschema import Draft202012Validator
from referencing import Registry, Resource
from sqlalchemy import create_engine, inspect, text, URL
from knowflow_analytics.modeling import RuleSemanticModeller
from knowflow_analytics.modeling.contracts import SchemaSnapshot
from knowflow_analytics.modeling.introspector import SchemaIntrospector
from onto_checks import _identity_unique, _identity_complete, _relation_integrity

ROOT = Path(__file__).resolve().parent
META = (ROOT if getattr(sys, 'frozen', False) else Path(os.environ['ZX_ONTO_RESOURCES'])) / 'openmetadata'


def identifier(name):
    if not isinstance(name, str) or not re.fullmatch(r'[a-zA-Z_][a-zA-Z_0-9]{0,62}', name):
        raise ValueError('仅支持英文字母、数字和下划线组成的数据库标识。')
    return name


def catalog(data):
    docs = {f.stem: json.loads(f.read_text('utf8')) for f in META.glob('*.json')}
    registry = Registry().with_resources((s['$id'], Resource.from_contents(s)) for s in docs.values())
    validate = Draft202012Validator(docs['table'], registry=registry)
    tables = data.get('tables', data.get('data', []))
    if not isinstance(tables, list) or not 0 < len(tables) <= 40:
        raise ValueError('请提供含 1 至 40 张表的 OpenMetadata tables 或 data 数组。')
    seen = set()
    out = []
    for item in tables:
        if not validate.is_valid(item):
            raise ValueError('表结构未通过 OpenMetadata Table 校验，请检查 id、name 和 columns。')
        name = identifier(item['name'])
        columns = [dict(name=identifier(c['name']), type=c['dataType'], kind='field', pk=False)
                   for c in item['columns']]
        if name in seen or not columns or len(set(c['name'] for c in columns)) != len(columns):
            raise ValueError('发现同名表、重复列或空表，请按来源拆分。')
        seen.add(name)
        out.append(dict(name=name, title=item.get('displayName') or name, columns=columns, links=[]))
    return out


def sample():
    engine = create_engine('sqlite://')
    with engine.connect() as con:
        con.connection.driver_connection.executescript((ROOT / 'sample.sql').read_text('utf8'))
        con.exec_driver_sql('PRAGMA query_only=ON')
    return engine


def accessible(engine, schema, *, prefix='', selected=None):
    # Resolve names directly in the selected namespace. Never fetch rows, comments or statistics.
    with engine.connect() as con:
        if con.exec_driver_sql('SHOW transaction_read_only').scalar_one() != 'on':
            raise ValueError('需要只读会话。')
        condition = "c.relname = ANY(:names)" if selected else "left(c.relname,length(:prefix))=:prefix"
        params = dict(s=schema, names=selected) if selected else dict(s=schema, prefix=prefix)
        result = con.execute(text("""
            SELECT c.relname FROM pg_catalog.pg_class c
            JOIN pg_catalog.pg_namespace n ON c.relnamespace=n.oid
            WHERE n.nspname=:s AND c.relkind IN ('r','p')
            AND c.relname ~ '^[a-zA-Z_][a-zA-Z_0-9]{0,62}$'
            AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')
            AND NOT has_table_privilege(c.oid,'INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT has_any_column_privilege(c.oid,'INSERT,UPDATE')
            AND """ + condition + " ORDER BY c.relname LIMIT 201"), params)
        names = list(result.scalars())
        if len(names) > 200:
            raise ValueError('一次最多列出 200 张表，请填写更具体的表名前缀。')
        if not names or selected and set(names) != set(selected):
            raise ValueError('请核对模式、选表范围及只读权限。没有找到可用的普通表。')
        return names


def describe(engine, schema, names):
    inspector = inspect(engine)
    if engine.dialect.name == 'postgresql':
        accessible(engine, schema, selected=names)
        snap = SchemaIntrospector(engine).scan(schemas=[schema], selected_tables={schema:names})
    else:
        available = inspector.get_table_names(schema=schema)
        if not set(names).issubset(available):
            raise ValueError('请选择已有的样本表。')
        tables = tuple(SchemaIntrospector._read_table(inspector, schema, t, 'table')
                       for t in (names or available))
        snap = SchemaSnapshot.create(database_name='sample', tables=tables, captured_at=datetime.now(UTC))
    if sum(len(t.columns) for t in snap.tables) > 500:
        raise ValueError('一次最多 500 列，请缩小范围。')
    result = RuleSemanticModeller().build(project_id='ontology', snapshot=snap, profiles={},
                                           create_default_dataset=False)
    models = {m.id:m.table for m in result.semantic_spec.models}
    kinds = {(models[f.model_id], f.column):f.kind for f in result.semantic_spec.fields}
    output = []
    meta = []
    selected = {t.name for t in snap.tables}
    for t in snap.tables:
        name = identifier(t.name)
        columns = [dict(name=identifier(c.name), type=c.data_type, pk=c.primary_key,
                        kind=kinds.get((name,c.name),'field')) for c in t.columns]
        links = [dict(target=f.referred_table, left=list(f.constrained_columns), right=list(f.referred_columns))
                 for f in t.foreign_keys if f.referred_schema == schema and f.referred_table in selected]
        output.append(dict(name=name, title=name, columns=columns, links=links))
        def dtype(raw):
            raw = raw.split('(')[0].upper()
            return {'TEXT':'TEXT','VARCHAR':'VARCHAR','INT':'INT','INTEGER':'INT','BIGINT':'BIGINT',
                    'BOOLEAN':'BOOLEAN','DATE':'DATE','NUMERIC':'NUMERIC'}.get(raw,'UNKNOWN')
        meta.append(dict(id=str(uuid5(NAMESPACE_URL, snap.content_hash + name)), name=name,
                         columns=[dict(name=c['name'], dataType=dtype(c['type'])) for c in columns]))
    catalog({'tables':meta})
    return output


def check_lab():
    engine = create_engine('sqlite://')
    try:
        with engine.connect() as con:
            con.connection.driver_connection.executescript("""
              CREATE TABLE parent(id INT); INSERT INTO parent VALUES(1),(1),(NULL);
              CREATE TABLE child(ref INT); INSERT INTO child VALUES(1),(9),(NULL);""")
            def obj(table):
                return SimpleNamespace(object=table,source=SimpleNamespace(table=table),identity=['id'])
            parent = obj('parent')
            checks = [_identity_unique(parent,'sqlite'),_identity_complete(parent,'sqlite'),
                      _relation_integrity(obj('child'),'ref',parent,'id','sqlite')]
            return [con.exec_driver_sql(c.sql).scalar_one() for c in checks]
    finally:
        engine.dispose()


def verify(engine, key):
    if key not in ('code','id'):
        raise ValueError('请选择客户关联字段。')
    with engine.connect() as c:
        amounts = dict(c.exec_driver_sql(f"""SELECT c.name, SUM(o.amount)
            FROM orders o JOIN customers c ON o.company=c.company AND o.buyer_code=c.{key}
            WHERE o.company='E' AND o.status='P' AND EXISTS
            (SELECT 1 FROM order_lines l WHERE l.company=o.company AND l.order_id=o.order_id)
            GROUP BY c.name""").all())
        balance = c.exec_driver_sql("""SELECT o.amount-SUM(a.amount) FROM orders o
          JOIN allocations a ON a.company=o.company AND a.order_id=o.order_id
          WHERE o.company='E' AND o.order_id=11 GROUP BY o.amount""").scalar_one()
        return dict(amounts=amounts,balance=balance,passed=amounts=={'A':100,'B':200} and balance==25)


def run(req):
    action = req['action']
    if action == 'catalog':
        tables = catalog(req['data'])
    elif action in ('scan','sample','verify','discover','sampleNames'):
        names = []
        if action == 'scan' or action == 'sample' and 'tables' in req:
            if not isinstance(req.get('tables'), list) or not 1 <= len(req['tables']) <= 40:
                raise ValueError('请选择 1 至 40 张业务表。')
            names = [identifier(x) for x in req['tables']]
            if len(set(names)) != len(names):
                raise ValueError('请选择不同的业务表。')
        if action in ('scan','discover'):
            schema = identifier(req['schema'])
            if schema.lower().startswith('pg_') or schema.lower() == 'information_schema':
                raise ValueError('请指定业务模式。')
            prefix = identifier(req['prefix']) if req.get('prefix') else ''
            port = int(req['port'])
            if not 1024<=port<=65535:
                raise ValueError('请检查本机数据库端口。')
            url = URL.create('postgresql+psycopg',username=identifier(req['user']),password=req['password'],
                             host='127.0.0.1',port=port,database=identifier(req['database']))
            engine = create_engine(url,connect_args={'connect_timeout':4,'options':
                '-c default_transaction_read_only=on -c statement_timeout=8000 -c lock_timeout=1500 -c search_path=pg_catalog'})
        else:
            engine, schema = sample(), 'main'
        try:
            if action == 'discover':
                return dict(names=accessible(engine, schema, prefix=prefix))
            if action == 'sampleNames':
                return dict(names=sorted(inspect(engine).get_table_names()))
            if action == 'verify':
                return verify(engine, req['key'])
            tables = describe(engine,schema,names)
        finally:
            engine.dispose()
    else:
        raise ValueError('未知请求。')
    return dict(tables=tables, stats=dict(catalog=len(tables),fields=sum(len(t['columns']) for t in tables)))


if __name__ == '__main__':
    try:
        result = run(json.loads(sys.stdin.buffer.read(500001)))
    except Exception as exc:
        result = {'error':str(exc) if type(exc) is ValueError and str(exc).startswith(('请','仅','需要','一次','表结构','发现'))
                  else '无法读取选定的结构。请检查本机连接、权限、字段类型和目录格式。'}
    print(json.dumps(result, ensure_ascii=True))
