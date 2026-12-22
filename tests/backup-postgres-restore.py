"""Strict dump/restore rehearsal with synthetic CI data; never a hosted DB."""
import json
import os
import re
import subprocess

assert os.environ.get("GITHUB_ACTIONS") == "true"
assert os.environ.get("SC_DISPOSABLE_PG") == "1"
container = os.environ["SC_POSTGRES_CONTAINER_ID"]
assert re.fullmatch(r"[a-f0-9]{64}", container)
info = json.loads(subprocess.check_output(["docker", "inspect", container]))[0]
assert info["Config"]["Image"] == "postgres:17"
assert "POSTGRES_DB=solar_confirmation_ci" in info["Config"]["Env"]
assert "POSTGRES_PASSWORD=synthetic-ci-only" in info["Config"]["Env"]
source = "solar_confirmation_ci"
target = "solar_restore_ci"
broken = "solar_restore_corrupt_ci"

def run(*args, data=None, check=True):
    result = subprocess.run(["docker", "exec", "-i", container, *args],
                            input=data, capture_output=True, timeout=120)
    if check and result.returncode:
        raise AssertionError(result.stderr.decode(errors="replace"))
    return result

def query(db, sql, check=True):
    assert db in (source, target, broken)
    return run("psql", "-X", "-U", "postgres", "-d", db,
               "-v", "ON_ERROR_STOP=1", "-qAt", "-c", sql, check=check)

assert query(source, "select current_database()").stdout.strip() == source.encode()
assert query(source, "select count(*) from agenda_eventos").stdout.strip() == b"2"
archive = run("pg_dump", "-U", "postgres", "-Fc", "-d", source).stdout
assert archive.startswith(b"PGDMP") and len(archive) > 1000
toc = run("pg_restore", "--list", data=archive).stdout
assert b"TABLE DATA public agenda_eventos" in toc
run("pg_restore", "--file=/dev/null", "--exit-on-error", data=archive)
for db in (target, broken):
    run("createdb", "-U", "postgres", "-T", "template0", db)

def restore(db, payload, check=True):
    assert db in (target, broken)
    return run("pg_restore", "-U", "postgres", "-d", db,
               "--exit-on-error", "--single-transaction", data=payload, check=check)

restore(target, archive)
# Compare every synthetic application table, plus restored grants, RLS,
# policies, functions and triggers. No dump content appears in logs.
schemas = "('public','auth','storage','sc_private')"
tables = f"""select quote_ident(schemaname)||'.'||quote_ident(tablename)
from pg_tables where schemaname in {schemas} order by 1"""
table_names = query(source, tables).stdout.decode().splitlines()
assert table_names == query(target, tables).stdout.decode().splitlines()
for table in table_names:
    stmt = f"select count(*),md5(coalesce(string_agg(j,chr(10) order by j),'')) from (select to_jsonb(t)::text j from {table} t) x"
    assert query(source, stmt).stdout == query(target, stmt).stdout, table

catalog = [
    f"""select n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,
             (select string_agg(a::text,',' order by a::text)
              from aclexplode(coalesce(c.relacl,acldefault(
                  case when c.relkind='S' then 'S'::"char" else 'r'::"char" end,c.relowner))) a),
             pg_get_userbyid(c.relowner)
        from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname in {schemas} and c.relkind in ('r','p','S','v','m')
        order by 1,2""",
    f"select * from pg_policies where schemaname in {schemas} order by schemaname,tablename,policyname",
    f"""select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),
        pg_get_functiondef(p.oid),(select string_agg(a::text,',' order by a::text)
            from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a),
        pg_get_userbyid(p.proowner)
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname in {schemas} and p.prokind in ('f','p','w') order by 1,2,3""",
    f"""select n.nspname,c.relname,t.tgname,pg_get_triggerdef(t.oid)
        from pg_trigger t join pg_class c on c.oid=t.tgrelid
        join pg_namespace n on n.oid=c.relnamespace
        where n.nspname in {schemas} and not t.tgisinternal order by 1,2,3""",
]
for i, stmt in enumerate(catalog):
    before, after = query(source, stmt).stdout, query(target, stmt).stdout
    if before != after:
        # Synthetic fixture only: identify the first differing catalogue line.
        import difflib
        diff = list(difflib.unified_diff(before.decode().splitlines(),
                                        after.decode().splitlines(), n=1))
        raise AssertionError(f"catalog drift section {i}: " + "\\n".join(diff[:20]))

def actor(n):
    return f"set request.jwt.claim.sub='00000000-0000-4000-8000-{n:012d}'; set role authenticated;"

for n in (1, 2, 3):
    # Compare actual access under a SQL-authenticated fixture identity.
    stmt = actor(n) + "select sc_acesso_operacional();"
    assert query(source, stmt).stdout == query(target, stmt).stdout
    stmt = actor(n) + "select count(*) from public.sc_solicitacoes_parceiros;"
    before = query(source, stmt, check=False)
    after = query(target, stmt, check=False)
    assert before.returncode == after.returncode and before.stdout == after.stdout
    if n != 1:
        assert after.returncode != 0 or after.stdout.strip() == b"0"

# A damaged archive must not populate the new DB after a failed strict restore.
assert restore(broken, archive[:len(archive)//2], check=False).returncode != 0
assert query(broken, "select count(*) from pg_tables where schemaname='public'").stdout.strip() == b"0"
print(f"PASS: synthetic archive strictly restored; {len(table_names)} tables, catalog, permissions and failed-restore rollback; no hosted DB or real backup")
