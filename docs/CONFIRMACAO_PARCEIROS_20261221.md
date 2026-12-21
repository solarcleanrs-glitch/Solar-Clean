# Aprovação de solicitações — candidata isolada
Base: homologacao/20261221-solicitacoes-parceiros 388a63f. Somente proposta SQL em rehearsals; produção e Supabase oficial intocados. Fase 1 não aplicada remotamente.

## Entrega e decisões
- Um gestor autorizado da unidade deve confirmar explicitamente a criação de um novo escopo independente. Sem fusão por nome/telefone, sem criar perfil CRM, sem valor financeiro inventado; agenda tem defaults legados e exige complementação financeira humana. Não há sincronização Google ou mensagens.
- Autorização, estado, regra de duração, expiração, parceiro ativo, unidade e horário reavaliados antes da gravação; escopo, evento e decisão gravados em uma transação. Repetição retorna o mesmo ID. Parceiros não recebem ID de agenda.
- Exclusão GiST por unidade sem extensão, sobre intervalos ativos a partir da data de instalação menos dois dias; migração aborta se houver sobreposição nessa faixa. Histórico anterior não é modificado.
- Mutex transacional privado com revisão atualizada em cada DML convencional, confirmação ou configuração; protege margem inclusive contra fluxos antigos. Margem uniforme conservadora = maior margem configurada na unidade, sem inventar padrão. Configuração que cause conflito futuro é recusada. A consulta usa o mesmo máximo. Tradeoff: serializa RS e SC, inclusive alterações financeiras da agenda; medir espera/timeout antes de implantar. O bloqueio de exclusão continua independente do mutex.
- Cancelados/arquivados liberam o intervalo. Reativação passa pelos mesmos guardas. A FK preserva o histórico de confirmação e bloqueia exclusão física de agenda vinculada; usar arquivamento. Horário aprovado não significa atendimento realizado.
- Não há alteração de data pelo gestor; UI de aprovação agora existe como módulo isolado, fora do pacote; é necessário tratar solicitação recusada/conflitante por nova solicitação até fluxo de contraproposta. Não há integração CRM de clientes existentes; requer revisão de identidade.

## Verificação
- PGlite local: fila fase 1 e confirmação, incluindo repetição, perfis, alteração da regra, conflito de agenda convencional, margem, reativação, isolamento RS/SC, recusa e ausência de segundo escopo. Sem conexão ao Supabase.
- Script PostgreSQL nativo em serviço descartável GitHub Actions: duas sessões independentes, gravação convencional e aprovação em ambas as ordens, margem sem sobreposição. CI 50927512224 concluído com sucesso (job PostgreSQL nativo 157211247222, SQL e Chromium); pacote 50927512275 aprovado. Commit 6efa5a3876275821758618951487f475ad0be218.
- Consulta remota somente leitura em 21/12: 6 agendas, 2 vistorias, 1 horário, 1 regra, 0 conflitos na faixa e fila ainda ausente. Ainda falta ensaio PostgreSQL remoto BEGIN/ROLLBACK, incluindo catálogo real, recuperação e rollback; sem aplicação da proposta nem ativação frontend.
- Backup restaurado em instância descartável é portão obrigatório; backup lógico anterior ainda não tem restauração comprovada. Inventário anterior apontava sobreposição histórica e evento sem escopo; nenhum saneamento automático.
- Saída imediata em erro: transação deve abortar, nada de reaplicar bundle 53. Rollback pós-instalação: desabilitar interface/RPC antes de qualquer DDL, preservar solicitações confirmadas, agenda e escopos; não apagar as tabelas se já houver dados. Preparar e ensaiar rollback reversível antes de qualquer migração.

UI/API posterior: botão gestor exige confirmação explícita do novo escopo, valida id do evento e trata replay confirmado; parceiro só vê estado, nunca ID de agenda. Teste API local aprovado; CI desta alteração a conferir. Ainda não ativado no aplicativo.
