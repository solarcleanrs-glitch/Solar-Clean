# Revisão 52 — correção candidata do agendamento móvel

CI da revisão 51: pacote aprovado (run 50797251113), testes PostgreSQL aprovados
e 7 testes Chromium aprovados (run 50797251166). Teste de agenda inteligente
falhou por timeout ao esperar 10:30 após preencher cidade e consultar.

Hipótese: o evento change disparava ao sair do campo de cidade, limpando status
e alterando layout durante o clique no botão (especialmente viewport móvel).
Passamos a invalidar no evento input, antes de clicar, mantendo a mensagem de
estimativa quando o campo alterado não a afeta. Teste ampliado para verificar
invalidação imediata e fornecer status real se falhar. Não declarar corrigido
até o CI confirmar. Testes unitários de horários e duração passaram no local.

Supabase testes ainda sem conexão: check de saúde indisponível por hibernação;
select current_timestamp retornou timeout. Nenhuma migration, chave, deploy
ou alteração de produção. Solicitado ao administrador verificar no painel de
testes o resultado de select now(), sem expor credenciais.
