# Fase opcional — contrapropostas e revisão de identidade
A candidata básica ad721c18a269ba4afd92b70b378d861e0dce365f permanece separada e desativada. Nenhuma migração remota ou ativação aqui. A fase opcional depende da restauração do backup, do piloto básico, da revisão e de novo ensaio/rollback.

## Decisões
- Gestor da unidade consulta alternativas usando a regra atual; uma contraproposta por pedido nesta primeira fase, não reserva agenda, não altera o pedido original. Não envia WhatsApp, Google Agenda ou APIs externas.
- Apenas o autor original com vínculo ativo pode aceitar/recusar. Aceite cria novo pedido PENDENTE com os mesmos dados e nova data, com rechecagem de regra, horários e limite; original fica SUBSTITUÍDO. Não confirma agenda. Repetir resposta retorna o mesmo resultado. Recusa mantém original pendente.
- Bloqueio da linha original compartilhado com aprovação/recusa da fase básica. Se confirmação do original ocorrer primeiro, a contraproposta fica encerrada na consulta. Se aceite ocorrer primeiro, a confirmação do original é recusada. Sem reserva automática. Não impedir que o gestor recuse ou aprove original antes de resposta; esse comportamento foi escolhido para preservar gestão convencional.
- Revisão de possível cliente: somente gestor autorizado, telefone normalizado com DDD/55, mesma unidade, mesmo parceiro, histórico de agenda explicitamente vinculado ao escopo. Retorna nome, cidade, data e ID escopo; não retorna valores, endereços, telefone de terceiros. Não consulta CRM importado sem vínculo nem mescla homônimos; resultado vazio não prova ausência no CRM. Ainda não vincula cliente existente; exige projeto específico de identidade e revisão humana.
- UI opcional usa parâmetro counterproposal:true em fixture, desligada na integração normal. Base continua PILOT_ENABLED=false. Revisão de cliente e alternativas só gestor, aceitar/recusar só parceiro; nenhuma confirmação automática.

## Validação
- PGlite local aprovado: autorização e isolamento, normalização telefone, vínculo exato e cross-unit/parceiro excluídos, alternativas, replay, aceitação/recusa, mudança de disponibilidade, pedido anterior encerrado, aprovação somente após novo pedido, nenhuma mescla. Reversão imediata antes de dados e bloqueio após uso; contenção de novas mutações preserva leitura.
- Teste API local aprovado: projetar resposta, papéis, unidade, sessão e nenhuma confirmação.
- Chromium específico e PostgreSQL nativo com disputa de aceite vs aprovação em ambas ordens incluídos no CI; resultados ainda a verificar no commit.
- Rollback opcional sem CASCADE em 20261221_contrapropostas_rollback_STAGING_ONLY.sql, só quando não há contrapropostas/substituições; reverter a fase opcional antes da básica. Se houve uso, contenção opcional em 20261221_contrapropostas_conter_STAGING_ONLY.sql ANTES da contenção básica (função definer poderia chamar função privada de envio); preservar dados e guardas; conferir requisições em andamento. Não efetivar no remoto.
