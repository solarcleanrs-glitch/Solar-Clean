# Portão de restore real — 22/12/2026

## Conferência remota somente leitura
Projeto exclusivo zzphucuiqhzrilrddxnf: ACTIVE_HEALTHY, PostgreSQL 17.12, 6 agenda, 2 vistorias, 5 clientes, 5 Auth (3 contas adicionadas em homologação após o dump), 1 objeto vistoria-media. Bundle 20261221194122 registrado exatamente uma vez. sc_solicitacoes_parceiros ausente; RPC sc_agenda_parceiro ausente; zero tabelas públicas sem RLS. Dados de linha, senhas e chaves não consultados. Sem DDL. Não comparar este estado pós-migração com o snapshot anterior ao bundle.

## Próximo procedimento local
Régis está disponível no Windows. Foi solicitada conferência somente leitura de Docker, Supabase CLI, psql/pg_restore e existência/tamanho do arquivo anterior. Não solicitar transferência do arquivo, foto, hash, logs com conteúdo ou credenciais. Se pg_restore estiver fora do PATH, verificar instalação C:\Program Files\PostgreSQL\17\bin. Antes de usar Docker, verificar disponibilidade e versão. Se o ambiente não for compatível, não simular sucesso: seguir apenas com integridade do arquivo e planejar restore isolado. Qualquer instalação de Docker/WSL requer decisão do usuário, não contratar nada.

Documentação oficial consultada: https://supabase.com/docs/guides/self-hosting/restore-from-platform e https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore. O fluxo da CLI usa exportações separadas de roles, schema e data com filtragem específica do Supabase; o dump custom existente contém metadados brutos e não é intercambiável com esse fluxo. Não remover ACL/owner, ignorar falhas ou usar --clean no remoto. Auth/Storage/Vault e objetos de mídia precisam ser verificados separadamente; nenhum dado real em CI. Usar apenas banco descartável e rede isolada, com extensões/roles compatíveis do snapshot. Se a prova completa ficar bloqueada, manter flags dormentes.

Candidata unificada 02 aprovada no CI 51067451655 e 51067451832; ver OFFLINE_RELEASE_20261222.md. Status combinado do commit não reportou link de publicação. Não afirmar deploy hospedado verificado. Sem mudanças oficiais.
