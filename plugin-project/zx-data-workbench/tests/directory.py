"""Check the packaged reader on a short-lived, loopback-only synthetic PostgreSQL cluster."""
import argparse
import os
import json
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile

parser = argparse.ArgumentParser()
parser.add_argument('--bin', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
worker = root/'dist'/'ontology-worker.exe'

def exe(name, *argv, stdin=None, env=None):
    if name == "pg_ctl":
        # The server inherits open pipe handles on Windows. Redirect the launcher to files.
        subprocess.run([args.bin/"pg_ctl.exe", *argv], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                       stdin=subprocess.DEVNULL, timeout=75, check=True)
        return
    result = subprocess.run([args.bin/(name+'.exe'), *argv], input=stdin, env=env,
                            capture_output=True, timeout=75)
    if result.returncode:
        raise RuntimeError(name+' failed: '+result.stderr.decode(errors='replace')[:250])

def read(action, **kwargs):
    raw = json.dumps(dict(credentials, action=action, **kwargs)).encode()
    res = subprocess.run([worker], input=raw, capture_output=True, timeout=50, check=True)
    assert password.encode() not in res.stdout + res.stderr
    return json.loads(res.stdout)

with tempfile.TemporaryDirectory(prefix='directory-',dir=root/'.work') as tmp:
    folder = Path(tmp)
    cluster = folder/'data'
    pwfile = folder/'init'
    password = secrets.token_hex(22)
    admin = secrets.token_hex(22)
    pwfile.write_text(admin+'\n', encoding='ascii')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    credentials = dict(database='postgres',schema='public',port=port,user='reader',password=password)
    exe('initdb','-D',cluster,'--no-locale','-E','UTF8','-U','fixture','--auth=scram-sha-256','--pwfile',pwfile)
    pwfile.unlink()
    try:
        exe('pg_ctl','-D',cluster,'-l',folder/'server.log','-o',f'-p {port} -h 127.0.0.1','-w','start')
        env = {**os.environ, 'PGPASSWORD':admin}
        def query(sql):
            exe('psql','-X','-v','ON_ERROR_STOP=1','-U','fixture','-h','127.0.0.1','-p',str(port),'-d','postgres',
                stdin=sql.encode('ascii'), env=env)
        query((root/'worker'/'sample.sql').read_text('utf8') + f"""
            CREATE ROLE reader LOGIN PASSWORD '{password}';
            GRANT SELECT ON orders,customers,order_lines TO reader;
            GRANT SELECT,UPDATE ON payments TO reader;
            GRANT SELECT ON allocations TO reader;
            GRANT UPDATE(amount) ON allocations TO reader;
        """)
        directory = read('discover')
        assert directory=={'names':['customers','order_lines','orders']},directory
        assert read('discover',prefix='order')=={'names':['order_lines','orders']}
        assert 'error' in read('scan',tables=['payments'])
        assert 'error' in read('scan',tables=['customer_profiles'])
        scan = read('scan',tables=['orders','customers'])
        assert {t['name'] for t in scan.get('tables',[])}=={'orders','customers'},scan.get('error')
        subprocess.run(['node',root/'tests'/'scope.mjs'],input=json.dumps(credentials).encode(),
                       check=True, timeout=110)
        query('REVOKE SELECT ON orders FROM reader;')
        assert 'error' in read('scan',tables=['orders'])
        print('PASS read-only names, prefix, grants, subset, revocation')
    finally:
        if (cluster/'postmaster.pid').exists():
            exe('pg_ctl','-D',cluster,'-m','fast','-w','stop')
