# Dedicated disposable GitHub Actions postgres service; never remote.
import os, pathlib, subprocess, time
ROOT = pathlib.Path(__file__).resolve().parents[1]
assert os.environ.get('SC_DISPOSABLE_PG') == '1', 'Disposable service required'
BASE = ['psql','-X','-h','127.0.0.1','-p','55432','-U','postgres','-d','solar_confirmation_ci','-v','ON_ERROR_STOP=1','-qAt']
ENV = dict(os.environ, PGPASSWORD='synthetic-ci-only', PGCONNECT_TIMEOUT='3')
def uid(n): return f'00000000-0000-4000-8000-{n:012d}'
def sql(s, name='sc_fixture', check=True):
    result = subprocess.run(BASE, input=s, text=True, capture_output=True, env=dict(ENV,PGAPPNAME=name), timeout=40)
    if check and result.returncode: raise AssertionError(result.stderr)
    return result
def load(name):
    sql((ROOT/'supabase/migrations'/f'{name}.sql').read_text())
def as_user(n): return f"set request.jwt.claim.sub='{uid(n)}'; set role authenticated;"
FIRST=['20261028_crm_contatos_staging', '20261028_crm_metadados_staging', '20261028_crm_perfis_staging', '20261028_vistorias_auth_staging', '20261028_vistorias_revision_STAGING_NOT_APPLIED', '20261030_access_foundation_STAGING_NOT_APPLIED']
SECOND=['20261030_manager_gate_STAGING_NOT_APPLIED', '20261030_agenda_eventos_STAGING_NOT_APPLIED', '20261030_fechamentos_STAGING_NOT_APPLIED', '20261031_clientes_historico_STAGING_NOT_APPLIED', '20261102220102_scoped_field_agenda_read_staging', '20261102225941_restrict_legacy_report_media_paths_staging', '20261103003507_scoped_report_read_staging', '20261103004245_scoped_report_list_staging', '20261103011052_scoped_imported_clients_read_staging', '20261103013039_imported_client_contact_history_staging', '20261104014308_imported_client_edit_staging', '20261104192519_field_agenda_status_staging', '20261104222525_unit_manager_permissions_staging', '20261104231318_operational_access_capabilities_staging']
assert sql("select current_database()").stdout.strip() == 'solar_confirmation_ci'
assert sql("select count(*) from pg_tables where schemaname='public'").stdout.strip() == '0'
sql('''create role anon;create role authenticated;create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth,storage to authenticated;
 create table storage.objects(id text primary key,bucket_id text,name text,metadata jsonb,unique(bucket_id,name));
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated;
 create policy old_team on storage.objects for all to authenticated using(true) with check(true);''')
for n in FIRST: load(n)
for n in range(1,4):
    sql(f"insert into auth.users values('{uid(n)}','synthetic-{n}@example.invalid');insert into crm_usuarios values('{uid(n)}');")
# Session GUCs must accompany manager bootstrap in same psql connection.
sql(f"select set_config('sc_bootstrap.manager_uuid','{uid(1)}',false),set_config('sc_bootstrap.manager_email','synthetic-1@example.invalid',false);"+(ROOT/'supabase/migrations'/f'{SECOND[0]}.sql').read_text())
for n in SECOND[1:]+['20261105002422_field_inspection_write_staging']: load(n)
for name in ['horarios_livres','regras_duracao','solicitacoes_parceiros','confirmacao_parceiros']:
    sql((ROOT/'supabase/rehearsals'/f'20261221_{name}_STAGING_PROPOSAL.sql').read_text())
day=sql("select ((now() at time zone 'America/Sao_Paulo')::date+7)::text").stdout.strip()
sql(f'''
 insert into sc_acessos(user_id,papel,parceiro_id,ativo) select '{uid(2)}','parceiro_horarios',id,true from sc_parceiros where nome='YES';
 insert into sc_acessos(user_id,papel,parceiro_id,ativo) select '{uid(3)}','parceiro_horarios',id,true from sc_parceiros where nome='Elysia';
 insert into sc_acesso_unidades values('{uid(2)}','RS'),('{uid(3)}','RS');
 insert into sc_horarios_operacao values('RS',extract(isodow from date '{day}'),'08:00','17:00',30);
 insert into sc_regras_duracao values('RS','limpeza',20,240);
''')
def request(actor,key,hour):
    return sql(as_user(actor)+f"select sc_solicitacao_enviar('{uid(key)}','RS','Synthetic','', 'Synthetic city','Synthetic address','limpeza',10,0,'{day}','{hour}',60)->>'id';").stdout.strip()
def approve(req): return as_user(1)+f"select sc_solicitacao_confirmar('{req}','RS',true);"
def legacy(n,hour): return f"insert into agenda_eventos(id,client_key,cliente,unidade,data,hora,duracao_min,status) values('{uid(n)}','direct','Synthetic','RS','{day}','{hour}',30,'Agendado');"
def hold(name, statement):
    proc=subprocess.Popen(BASE,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env=dict(ENV,PGAPPNAME=name))
    proc.stdin.write('begin;'+statement+'select pg_sleep(5);commit;')
    proc.stdin.close()
    for _ in range(100):
        if proc.poll() is not None: raise AssertionError(proc.stderr.read())
        if sql(f"select count(*) from pg_stat_activity where application_name='{name}' and wait_event='PgSleep'").stdout.strip()=='1': return proc
        time.sleep(.05)
    proc.kill(); raise AssertionError('writer never reached hold')
def finish(proc):
    assert proc.wait(timeout=20)==0, proc.stderr.read()
a=request(2,40,'10:00'); b=request(3,41,'10:00'); c=request(3,42,'14:00')
p=hold('sc_first',approve(a))
# Distinct session attempts legacy write touching the buffer, not overlap.
result=sql(legacy(80,'11:00'),name='sc_legacy',check=False)
finish(p)
assert result.returncode and 'margem insuficiente' in result.stderr, result.stderr
assert sql(approve(a)).returncode==0
assert sql(approve(b),check=False).returncode!=0
p=hold('sc_second',legacy(81,'13:30'))
result=sql(approve(c),name='sc_manager',check=False)
finish(p)
assert result.returncode and 'Horário ou duração mudou' in result.stderr, result.stderr
assert sql("select count(*) from sc_solicitacoes_parceiros where estado='confirmada'").stdout.strip()=='1'
assert sql("select count(*) from sc_solicitacoes_parceiros where estado='pendente'").stdout.strip()=='2'
assert sql("select count(*) from sc_clientes_escopos where legacy_client_key like 'solicitacao:%'").stdout.strip()=='1'
assert sql("select count(*) from agenda_eventos").stdout.strip()=='2'
print('PASS: two independent PostgreSQL sessions; legacy vs approval both orders; buffer; idempotence; atomic rollback')
# Optional phase: race the old approval against acceptance in both orders.
sql((ROOT/'supabase/rehearsals'/'20261221_contrapropostas_STAGING_PROPOSAL.sql').read_text())
def propose(req,hour):
    return sql(as_user(1)+f"select sc_solicitacao_propor('{req}','RS','{day}','{hour}',60)->>'id';").stdout.strip()
def accept(prop): return as_user(2)+f"select sc_solicitacao_responder('{prop}','RS',true);"
d=request(2,43,'08:00'); pd=propose(d,'11:30')
p=hold('sc_counter_accept_first',accept(pd))
result=sql(approve(d),name='sc_counter_approve_second',check=False)
finish(p)
assert result.returncode and 'não está pendente' in result.stderr, result.stderr
assert sql(f"select estado from sc_solicitacoes_parceiros where id='{d}'").stdout.strip()=='substituida'
assert sql(f"select count(*) from sc_contrapropostas_parceiros where id='{pd}' and estado='aceita' and nova_solicitacao_id is not null").stdout.strip()=='1'
e=request(2,44,'15:00'); pe=propose(e,'16:00')
p=hold('sc_counter_approve_first',approve(e))
result=sql(accept(pe),name='sc_counter_accept_second',check=False)
finish(p)
assert result.returncode and 'original já encerrada' in result.stderr, result.stderr
assert sql(f"select estado from sc_solicitacoes_parceiros where id='{e}'").stdout.strip()=='confirmada'
assert sql("select count(*) from agenda_eventos").stdout.strip()=='3'
assert sql("select count(*) from sc_contrapropostas_parceiros where estado='aceita'").stdout.strip()=='1'
print('PASS: native concurrent old approval vs counterproposal acceptance in both orders; no competing event')
