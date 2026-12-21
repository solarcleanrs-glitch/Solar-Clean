# Revisão 51 — estimativa configurável de duração e seleção de horários

Somente homologação. Base: revisão 50. Não há novas chamadas externas.

- Gestor cadastra regra por unidade e tipo de serviço (limpeza, limpeza + revisão,
  vistoria): minutos fixos e segundos por placa. Sem preenchimento automático ou
  valores sugeridos sem medição da equipe. A regra é compartilhada no banco de
  testes após futura migration; não é salva no armazenamento local.
- Duração estimada = tempo fixo + quantidade de placas × segundos por placa / 60
  + minutos adicionais informados para acesso/telhado/etc. Arredonda para cima
  em blocos de 15 minutos, mínimo 15. Rejeita acima de 480; dividir o serviço
  exige avaliação manual. A duração continua editável e não cria compromissos.
- Alterar unidade, serviço, placas ou adicional invalida a duração estimada.
  Troca de conta limpa os campos, inclusive a duração (volta à entrada manual
  padrão existente de 90 minutos, que deve ser revisada).
- Seleção de até seis encaixes dá prioridade a folga de deslocamento dentro de
  cada intervalo, para evitar escolher somente o primeiro horário disponível.
  Não garante ótimo global, e trânsito real ainda requer APIs de teste.
- A regra só é visível/editável por gestores autorizados da unidade. YES/Elysia,
  técnico e outros perfis não têm acesso. Sem alteração nas permissões existentes.
- Proposta SQL aditiva: supabase/rehearsals/20261221_regras_duracao_STAGING_PROPOSAL.sql.
  Ensaiada em PGlite com RLS e identidades sintéticas. Não aplicada no hospedado.
- Para liberar: verificar recuperação, schema, backup restaurável, migrations
  49/50/51, testes autenticados e de navegador; cadastrar tempos medidos por
  unidade/serviço. Validar isolamento Cloudflare e Supabase, sem tocar produção.
  Rollback: restaurar frontend anterior; manter tabela aditiva até avaliar
  dependências. Não remover regras nem registros automaticamente.
- Testes locais: duration-rules.test.cjs, duration-rules-db.integration.cjs e
  regressão de folga em route-assistant.test.mjs. Teste de navegador ampliado,
  mas Chromium indisponível nesta execução; validação hospedada ainda pendente.
