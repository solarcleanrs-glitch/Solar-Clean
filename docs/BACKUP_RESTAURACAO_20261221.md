# Portão de restauração — somente homologação (21/12/2026)

## Evidências e limites

- Arquivo local informado: `SolarClean-TESTES-20261221-161753.backup`, formato custom, PostgreSQL 17.12, 558614 bytes, 868 entradas TOC. Dump finalizou com código zero. Leitura pelo pg_restore realizada visualmente, código final ainda a confirmar.
- Mídia baixada separadamente: 7806 bytes esperados, confirmar no PC. SHA256 original não foi registrado. Um hash produzido agora é referência para detectar alterações futuras, não prova retrospectiva.
- Backup anterior ao bundle 53 e às novas contas de teste. Não comparar contagens da restauração com o estado posterior como se fossem o mesmo snapshot.
- Servidor teste zzphucuiqhzrilrddxnf: PostgreSQL 17.12, supabase_vault 0.3.1 (schema vault), pgcrypto 1.3, uuid-ossp 1.1, pg_stat_statements 1.11. Produção intocada.
- O CI ensaia dump/restauração de dados **sintéticos** em PostgreSQL 17 descartável, com funções, RLS e perfis da aplicação. Não reproduz integralmente Auth, Storage, Vault ou configuração hospedada do Supabase e não recebe o arquivo do Régis.

## Passo 1 — conferência local somente leitura

Não enviar backup, foto, senha, conteúdo SQL ou TOC ao chat ou GitHub. Guardar cópias em local privado. No PC, a partir de cópia do repositório de homologação, com Node.js e pg_restore 17 compatível já instalados:

```powershell
$env:SC_PG_RESTORE = 'C:\Program Files\PostgreSQL\17\bin\pg_restore.exe'
# Adapte os dois caminhos para os arquivos reais no PC.
node scripts/verificar-backup-postgres.cjs 'E:\Backup Solar\SolarClean-TESTES-20261221-161753.backup' 'E:\Backup Solar\foto.jpg'
$LASTEXITCODE
```

O verificador não conecta a banco; exige leitura completa e verifica tamanhos, sete entradas de dados esperadas no TOC e SHA256. Código 0: metadados compatíveis e leitura completa; 2: divergência; 1: falha. Não equivale a restore. Se Node indisponível, usar Get-Item, Get-FileHash -Algorithm SHA256 e pg_restore --list / --file=NUL --exit-on-error localmente, conferindo cada código de saída. Não publicar hashes ou conteúdo do backup.

## Passo 2 — prova real antes de novas DDL ou piloto oficial

1. Preparar ambiente local descartável Supabase compatível com o PostgreSQL 17.12 e extensões/roles do snapshot, sem ligação a projeto hospedado, sem portas públicas, sem credenciais reais e sem dados pré-existentes. Verificar a versão e as extensões localmente. PostgreSQL comum não garante disponibilidade do Vault; um backup custom pg_dump não é o mesmo formato do backup gerenciado usado pelo fluxo oficial de restauração do Supabase.
2. Conferir roles, schemas e extensões exigidos pelo TOC. pg_dump de um banco não inclui roles globais e memberships; reconstruí-los a partir de inventário autorizado, sem copiar senhas para logs. Se incompatível, parar e resolver em novo ambiente descartável; não mascarar com --no-owner, --no-acl ou ignorar erros.
3. Restaurar para banco NOVO em ambiente descartável, verificando destino local de modo inequívoco, com pg_restore --exit-on-error --single-transaction. Não usar --clean nem apontar a URL do projeto de teste ou produção. Confirmar código zero e guardar relatório sem dados pessoais.
4. Comparar tabelas e contagens do momento do backup, integridade referencial, funções/RLS/grants por perfil, Auth, regressões de vistoria, agenda, CRM e financeiro. O snapshot de 16h17 precede a evolução do esquema posterior. Verificar mídia à parte: objeto, bucket/path, conteúdo e tamanho/hash e associação correta; a linha em storage.objects não contém a foto.
5. Só após sucesso documentar a restauração real, testar o avanço e reversão em cópia descartável, fazer novo backup de teste e avaliar as fases 1/2 de solicitações. Nunca restaurar em produção durante esta execução.

## Decisão

**NO-GO** para novas migrations persistentes de solicitações e implantação oficial enquanto a restauração do arquivo real e da mídia não estiver demonstrada. CI sintético complementa, não substitui, essa prova. Para piloto oficial: autorização expressa do Régis, backup oficial recente de banco + mídia, ensaio de restauração/migração/rollback do esquema legado, segurança por perfil, compatibilidade de cache e filas offline. Não ativar custos externos.

## Resultado do ensaio automatizado

- Commit de código: `1667006d47edfa400a5a8478cb3dfed8c8d1629f`; pacote CI 50934269165 aprovado; execução 50934269184: três jobs aprovados (SQL, nove suítes Chromium e PostgreSQL nativo).
- Job 157234112537: dump custom sintético restaurado com êxito, 27 tabelas comparadas (conteúdo e contagens), catálogo, permissões e RLS equivalentes, restauração de archive truncado falhou sem persistir tabelas. Concorrência e idempotência também passaram.
- A primeira execução 50933910542 detectou diferença na representação ordenada de ACLs; a segunda comparou entradas efetivas de ACL, com valores de privilégios/grantor/grantee e grant option preservados, além do restante do catálogo. Nenhuma redução dos controles de acesso.
- Estes resultados não verificam arquivo local real, imagem, Vault ou Auth hospedado. Portão permanece fechado.
