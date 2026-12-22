# Revisão do acesso hospedado — 21/12/2026, BRT
Somente ref zzphucuiqhzrilrddxnf. Consultas SELECT/metadados e dois ensaios BEGIN READ ONLY/ROLLBACK, sem DML/DDL, sem saída de IDs, credenciais ou dados de clientes. Não é prova de autenticação HTTP, nem auditoria completa de segurança.

## Evidências reais
- PostgreSQL 17.12, 6 agendas, 2 vistorias, 5 escopos, 5 Auth users, 4 acessos ativos (2 gestores e 2 parceiros horários), 1 foto, 1 janela, 1 regra. 3 fechamentos, 2 recebimentos. Fila de solicitações ausente. RLS habilitado em todas as tabelas públicas. Edge solar-schedule v4 ACTIVE verify_jwt true. Nenhuma chamada externa.
- Os dois perfis parceiro_horarios existentes passaram verificações de perfil/RS, horários RS disponíveis, SC negado, agendas/relatórios detalhados negados. Criação/cancelamento de fechamento, registro de recebimento, importação Google e resultado financeiro interno negados (SQLSTATE 42501). Dois ensaios passaram; acesso bruto a nove tabelas (agenda, vistoria, clientes, escopos, financeiro, CRM, storage.objects) zero linhas ou permissão negada. Gestores autorizados RS/SC. Não se testou manager write, Fabiano/David via login real ou titularidade de dados reais.
- Bucket vistoria-media privado (public=false), sem limite de tamanho/MIME específico no bucket. Não alterado; avaliar limites e compatibilidade com mídia antiga e sincronização.
- 12 tabelas privadas/rollback com RLS sem policies: anon/authenticated sem SELECT/INSERT/UPDATE/DELETE. Negativa intencional de acesso direto, não erro a corrigir criando policy aberta.

## Advisors e decisões
- WARN: cinco funções públicas SECURITY DEFINER acessíveis a authenticated, nenhuma a anon, todas search_path vazio. Guardas de funções de fechamento/importação verificam auth.uid() e autorização por unidade; sc_is_manager verifica acesso ativo de gestor. Função financeira interna sc_fechamento_resultado não é executável por anon/authenticated. Verificação dinâmica de negação a parceiros passou. Ainda revisar as definições e corrida/revogação sob gestores limitados e avaliar mover corpo privilegiado para schema privado sem mudar RPC/ACL em proposta separada. Não revogar chamadas utilizadas pelo app sem teste.
- WARN: proteção contra senha comprometida desativada. Não alterar configuração nem contratar plano. Recomendar credenciais fortes únicas e MFA quando aplicável. Documentação oficial: https://supabase.com/docs/guides/auth/password-security.
- Desempenho: 13 FKs sem índice de cobertura, sete índices sem uso observado, quatro tabelas de snapshot sem PK e 13 grupos de políticas permissivas sobrepostas. Não remover índices em banco pequeno nem fundir políticas sem paridade de autorização. Medir em cópia descartável antes de decidir; não adicionar DDL agora.
- Referência auditor: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable.

## Portão continua fechado
Backup real e mídia não restaurados; nenhuma fase de solicitações aplicada. Após backup real, executar testes HTTP e dispositivo para gestor limitado/técnico, fluxo de vistoria e financeiro com dados fictícios e concorrência. Produção main e beeucewgvktmahoidhrg intocados.

## CI confirmado
Commit `78701734913dabd6af91a98738ec11cbce476e83`: pacote [50936687020](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50936687020) e [50936687099](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50936687099) aprovados. Job nativo 157242244773 confirmou os dois ensaios somente leitura com perfis sintéticos, concorrência/idempotência e restauração estrita de 27 tabelas. SQL e nove suítes Chromium também aprovados. Sem alteração do frontend ou do banco hospedado.
