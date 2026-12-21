# Homologação 53 – retorno explícito das seis propostas SQL

Somente projeto de teste zzphucuiqhzrilrddxnf. Produção intocável.
21/12/2026: ensaio remoto de aplicação em transação e reversão explícita
aprovado. Verificou igualdade das definições anteriores de funções, políticas e
constraints, com seis agenda_eventos e duas vistorias preservadas. Uma
transação final ROLLBACK garantiu que nenhuma alteração permanecesse.

Arquivos auxiliares (não são migrations automáticas):
- snapshot: captura somente metadados de funções, políticas e constraints em
  schema privado sc_rollback_20261221, sem clientes ou credenciais; incluir na
  MESMA transação do pacote de seis SQL.
- rollback: apenas retorno imediato, antes de qualquer dado novo. Aborta se
  houver dados em qualquer tabela nova ou tabela inesperada. Não usa CASCADE.
  Não executar depois de outras migrations/modificações concorrentes; congelar
  alterações e revisar catálogo. Guarda snapshot privado para auditoria.
- ordem: unit_manager_permissions, operational_access_capabilities,
  field_inspection_write, horarios_livres, cota_rotas, regras_duracao.

Backup lógico local do usuário criado 16:17:53 (558614 bytes, 868 entradas);
imagem Storage baixada pelo usuário. Restauração integral em banco descartável
ainda não comprovada. A reversão SQL acima foi ensaiada no servidor de testes,
não substitui uma recuperação completa do projeto. Não executar na produção.

## Aplicação hospedada confirmada
Migration `20261221194122_solar_clean_homologacao_53_bundle` registrada no
Supabase de testes (seis propostas + snapshot privado, única transação).
Pré-condição: 6 agendas, 2 vistorias, 5 clientes, 2 Auth users, 1 acesso e
1 objeto de Storage; contagens preservadas após aplicação. RLS nas novas
tabelas, snapshot sem USAGE para authenticated, funções de acesso/horários/cota
presentes; zero regras e horários cadastrados, sem valores fictícios.
Edge Function solar-schedule publicada versão 1 ACTIVE, verify_jwt=true.
Nenhuma chave externa configurada por esta ação; nenhum tráfego Maps/OpenAI
testado. Não houve deploy Cloudflare, alteração oficial ou criação de logins reais.
A reversão imediata foi ensaiada também com o snapshot persistente (em
transação revertida) antes da aplicação. Após novos dados/migrations,
reavaliar rollback; não executar cegamente. O arquivo de backup integral ainda
não foi restaurado em ambiente descartável.
