# Revisão 49 — horários de parceiros e sugestão de agenda (somente teste)

Base: revisão 48, branch de homologação. Ainda não publicada. O SQL em
`supabase/rehearsals/20261221_horarios_livres_STAGING_PROPOSAL.sql` é uma proposta
ensaiada em PGlite; deve ser transformada em migration oficial de **testes** após
conferir o banco hospedado e seu inventário. Não executar no oficial.

## YES e Elysia
- Perfil novo `parceiro_horarios`: autenticação real e vínculo a parceiro ativo
  e unidades autorizadas. A consulta retorna somente data, horário, duração e
  margem; considera todas as reservas da unidade, inclusive de outros parceiros.
- Não libera clientes, preços, relatórios, fotos ou alterações na agenda.
  A conta de parceiro existente não foi modificada.
- Para ativar, é necessário obter os e-mails de login autorizados de cada
  empresa, definir unidade(s), criar/confirmar as identidades no Auth de testes
  e vincular UUIDs retornados às tabelas de acesso. Nunca inventar e-mails,
  reutilizar UUIDs de produção ou publicar credenciais. Não enviar convites reais
  até essa etapa. Testar separadamente acesso autorizado/negado e revogação.
- Não há horários padrão liberados. Gestor cadastra períodos reais por dia e
  unidade, inclusive janelas separadas para almoço; define margem (minutos).
  O modelo inicial é conservador: uma equipe por unidade, sem feriados ou
  indisponibilidades extraordinárias automáticas. Bloqueios devem constar na
  agenda sincronizada antes de anunciar horários. A disponibilidade não é reserva.

## Sugestão de agenda para o gestor
- Informa unidade, intervalo, duração estimada, quantidade de placas, cidade e
  endereço. O número de placas é referência, porque ainda não há uma tabela
  validada de tempo por quantidade/condição do telhado. O gestor informa duração.
- Cruza intervalos de trabalho, eventos sincronizados e margem; ordena por
  coincidência de cidade com o compromisso anterior/próximo, depois por data/hora.
- Links Google Maps para comparar trechos somente quando o gestor clicar. Não
  envia endereços automaticamente. A classificação NÃO é cálculo de trânsito,
  quilometragem, distância real ou ChatGPT integrado; não reserva nem agenda.
- Próxima etapa: cadastrar regras reais de duração (placas, acesso ao telhado,
  revisão, equipe), exceções de calendário, capacidade por equipe e integração de
  roteamento por API autenticada no servidor para estimar os dois trechos,
  comparando incremento de deslocamento. Depois habilitar um assistente com
  linguagem natural, chamada de ferramenta restrita a agenda e geocodificação,
  resposta estruturada com justificativa e confirmação do gestor antes de salvar.
  Chaves ficam no servidor, com limites de custo e dados mínimos; nenhuma chave
  ou histórico de clientes no frontend.
- Não liberar horários aos parceiros até confirmar Google Agenda, sincronização
  e cobertura das pendências; não há proteção contra reserva concorrente porque
  essa versão é somente consulta. Futuro fluxo de reserva precisa de confirmação
  atômica no servidor.

## Checklist de liberação
Verificar retorno do projeto de testes, backup, migrations anteriores/capacidades,
RLS, integração com sessões reais sintéticas, horários, fuso, cancelamentos e
feriados; validar isolamento do Cloudflare e publicar apenas preview aprovado.
Produção permanece intocada.
