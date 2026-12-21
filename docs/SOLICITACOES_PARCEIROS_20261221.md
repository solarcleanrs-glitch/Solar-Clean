# Solicitações de agendamento de parceiros — especificação de homologação (21/12/2026)

**Status:** especificação, não implementada. Exclusivamente projeto de testes zzphucuiqhzrilrddxnf / solar-clean-testes-crm. Não habilitar produção, Google Agenda oficial, mensagens ou custos externos.

## Fluxo
1. YES/Elysia (papel parceiro_horarios, inicialmente RS) informam nome do cliente, telefone se necessário, cidade, endereço, quantidade de placas, tipo de serviço, tempo adicional opcional e intervalo desejado. Estimativa calculada no servidor com a regra da unidade; sem regra, exigir duração confirmada pela gestão. Não divulgar detalhes da regra interna se desnecessários.
2. Recebem alternativas provisórias de data e hora, duração e indicação de rota não verificada ou verificada. O servidor usa agenda ocupada e contexto de trajetos internamente; jamais devolve nome, endereço, telefone, compromisso, valores, IDs ou localização de outros clientes. Sem reserva automática; sem confirmação de disponibilidade externa sem chamada real. Limites de consulta por conta/unidade e somente dados sintéticos nas APIs durante homologação.
3. Parceiro escolhe uma alternativa e envia solicitação pendente. Não pode criar/editar agenda_eventos, CRM, custos ou vistorias. Pode visualizar apenas suas próprias solicitações, estado e horário proposto; nunca solicitações de outro parceiro.
4. Gestor recebe lista de pendências por unidade, pode revisar duração, dia/horário e dados do serviço, confirmar, propor outra data ou recusar. Antes da confirmação, servidor revalida permissões, capacidade, conflitos, margem e integridade cliente/escopo.
5. Confirmar persiste cliente/escopo e compromisso vinculado ao parceiro por uma operação transacional idempotente; identificador único da solicitação impede eventos duplicados. Se concorrência ou alteração de agenda impedir, manter pendente, mostrar conflito e solicitar nova data. Sem sincronizar Google Agenda oficial nem mensagens. Parceiro vê confirmação apenas quando gravação comprovada.

## Contratos de segurança
- Tabela/RPCs próprias de solicitações (não conceder acesso a agenda bruta), RLS por auth.uid + parceiro/unidade e papel explícitos; campos de origem, parceiro, autor, status e vínculo com evento somente controlados no servidor.
- Revisar guardas existentes para impedir permissão legada de CRM/agenda/vistoria para papel parceiro_horarios, incluindo offline/rascunhos, navegação e troca de conta. Esconder controles irrelevantes na tela inicial e gestão legada; corrigir banner revisão 47 desatualizado.
- Integrar com agenda_eventos e sc_clientes_escopos, respeitando guardas/revision de agenda e políticas. Não duplicar cliente sem regra de identidade e escopo; não mesclar clientes homônimos; preferir fila pendente em caso de dúvida.
- Fazer rechecagem sob lock/constrangimento que também abranja concorrência com os fluxos existentes de gravação/edição da agenda. Não declarar garantia contra dupla marcação se somente a nova RPC adquirir lock. Definir tratamento de agendas importadas, arquivadas, canceladas; testar conflito e resposta de rede perdida.
- Audit trail de decisões (quem/quando/revisão), sem expor informações internas aos parceiros. Nenhum dado real para provedores externos durante teste. Chaves só servidor e orçamento desativado até decisão explícita.

## Aceitação
- Parceiros sintéticos yes-teste@example.com e elysia-teste@example.com com RS; gestor solarclean.rs@gmail.com com RS/SC (conta de testes).
- Contrastes YES/Elysia, Fabiano RS sem SC, David campo e gestor global; testar RLS e HTTP autenticado, cliente de navegador, sessão expirada, tentativa de adulteração de parceiro/unidade/estado, dois cliques e conflito concorrente; regressões anteriores.
- Primeiro implementar em branch de homologação isolada, ensaiar migrations/rollback em transação antes de aplicar ao banco de testes. Não reaplicar pacote 53. Backup anterior não foi restaurado integralmente. Nova janela e regra de duração cadastradas pelo usuário são **fictícias**, limpar/substituir antes de uso real.
