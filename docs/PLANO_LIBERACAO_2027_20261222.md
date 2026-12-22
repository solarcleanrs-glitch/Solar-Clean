# Solar Clean — sequência de lançamento gradual (22/12/2026)

Ambiente de homologação exclusivamente: Supabase zzphucuiqhzrilrddxnf e Cloudflare solar-clean-testes-crm.pages.dev. Produção/main e beeucewgvktmahoidhrg intocados. Datas são estimativas condicionais, não autorização.

| Módulo | Implementação | Evidência | Portão pendente |
|---|---|---|---|
| Acesso por perfil/unidade | Bundle 53 aplicado só no teste; papéis e storage separado | Login real gestor, YES/Elysia RS; restrição SC confirmada; SQL sintético e Chromium | HTTP com identidades internas sintéticas Fabiano/David, compatibilidade legado e rollback |
| Agenda/horários | RPC de disponibilidade, regra de duração configurável | Gestor 10 placas 60 min com regra fictícia; Elysia reconexão 6 alternativas 90 min; sem reserva | Regras/janelas reais validadas pela gestão; regressões de conflitos/agenda legado |
| Vistoria/PDF/fotos/offline | Núcleo legado preservado; trabalho isolado por perfil e revisão | CI de navegação, inspeção, isolamento, worker/cache; foto backup duplicada | Exercício real sintético por técnico: foto, PDF, assinatura, perda de conexão e reenvio; restore |
| CRM/financeiro | Acesso gestor e exportação com consentimento | Tela gestor validada; 0 aptos de 5 na exportação de teste; não conceder consentimento a dados legados | Validação sintética positiva autorizada, fechamento e recebimentos; consistência com legado |
| Agenda própria parceiro | RPC proposta + painel, Hoje/Amanhã/7/14/30 dias | SQL e Chromium aprovados com fixtures, segregação, cancelamento, revogação | RPC ausente no hospedado, flag false, restore, ensaio e testes HTTP; futuro fictício de YES e Elysia |
| Solicitações | Propostas de envio, recusa, confirmação com rechecagem/idempotência | Ensaio remoto em rollback e CI de concorrência; filtro e mensagem de envio pendente em revisão 06 | Tabela ausente; restore, catálogo e migração piloto; conflitos reais sintéticos, sem convites/WhatsApp |
| Rotas | Demo pública fixa (4,3 km/10 min) e fallback | Maps demo e log HTTP 200; sugestão real de agenda não verificada | Chaves/cotas/consentimento e rota em dados exclusivamente sintéticos; OpenAI sem créditos, opcional desligada |
| Layout | Ícones e home por perfil, candidato unificado | Dispositivo real e Chromium responsivo; offline neutral e fim de GET bruto em parceiro | Prova de app instalado em celular/tablet, acessibilidade e evolução incremental |

## Fases (janelas estimadas, se os portões passarem)
- Até 29/12: estabilizar teste, restore descartável real e backup atualizado pós-bundle, comparar contagens/ACL/RLS e mídia; não usar dump antigo como única proteção. Confirmar schema legado, testes de dados fictícios e rollback. Sem DDL nesta fase até restauração comprovada.
- 04–08/01: possível piloto oficial exclusivamente gestor, após autorização expressa, backup atualizado de produção com mídia e ensaio compatível com legado. Não copiar schema ou dados do teste para produção. Habilitar só módulos comprovados, agenda/CRM e inspeção existentes não podem parar.
- 11–15/01: equipe interna RS/SC por perfil, ritmo condicionado à estabilidade do piloto, offline/reenvio e financeiro conciliados. Treinamento curto. Permissão SC somente Régis, conforme escopo autorizado.
- Após 18/01: piloto parceiro em fase separada. Primeiro agenda própria somente leitura, depois solicitações e confirmação do gestor. Vincular eventos existentes apenas após revisão explícita de escopos; nunca inferir parceiro por nome. Sem conta real/convite até autorização e dados de unidade.
- Rotas de agenda real, OpenAI e automatização de orçamentos/WhatsApp ficam em fase posterior e dependem de custos, consentimento, autorização e teste à parte.

## Go/no-go
GO exige restore de backup de produção e mídia em ambiente isolado, ensaio compatível com schema legado, isolamento por perfil, filas e rascunhos preservados, release funcional verificada no host correto e autorização do Régis. Qualquer falha de autenticação, cruzamento de parceiros/unidades, perda de mídia/rascunho, duplicação, conflito aceito ou divergência financeira = NO-GO.

## Rollback
1. Suspender novos módulos/flags; manter atendimento no fluxo anterior. Não apagar solicitações confirmadas ou novas vistorias.
2. Retornar versão estática compatível, verificar cache/service worker e filas em aparelhos antes de liberar. Não limpar armazenamento do usuário cegamente.
3. Reversões SQL somente com inventário e backup atualizados, roteiro ensaiado e autorização. Só usar rollback imediato se não houver dados novos e guardas confirmarem; se houve writes, preservar dados e aplicar correção aditiva. Restore integral apenas em incidente confirmado e com plano de reconciliação.
4. Revalidar perfis, agenda, CRM, fotos/PDF, financeiro e pendências. Registrar versão e resultado.

## Candidata 06 — melhoria sem ativação
Filtros de situação da solicitação (Todas/Pendentes/Confirmadas/Recusadas), gestor abre em Pendentes, parceiro em Todas. Lista explicitamente limitada aos 200 registros mais recentes quando atinge limite; não confundir lista vazia com falha. Consulta tem status separado da tentativa de envio: falha ambígua continua visível até reenvio com o mesmo identificador, inclusive ao consultar solicitações. Não persiste nome/endereço em cache; não promete reenvio idempotente após encerrar sessão/recarregar se o identificador em memória for perdido; orientar consultar antes de novo envio. Ambas flags permanecem false. CI/preview a conferir.

CI revisão 06: commit f57fc6ea8cd3324c03ed47b6a387b200cedcbda6, [pacote 51092073128](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51092073128) e [regressões 51092073100](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51092073100) concluíram com sucesso. Filtro, estado vazio e aviso de reenvio preservado passaram em Chromium sintético. Preview ainda não conferido no Cloudflare, sem habilitação de flags ou alteração de banco.

## Candidata 07 — período de solicitação
Período sugerido de hoje até 13 dias depois no calendário de Brasília (14 dias inclusivos). Consulta de até 31 dias inclusivos e horizonte máximo de 60 dias; datas inválidas rejeitadas antes da rede. A consulta envia apenas parâmetros de serviço, unidade e período, sem dados pessoais do cliente. O reenvio preserva o identificador e não reaplica o limite temporal de consulta, pois o servidor decide a idempotência. Flags continuam false, nenhuma alteração SQL; CI e preview pendentes de evidência.

CI revisão 07: commit 3733beeed6abfe8732ef31ec739c716964307341, [pacote 51096092691](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51096092691) e [regressões 51096092584](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51096092584) concluídos com sucesso. Teste local de API, PostgreSQL sintético, concorrência, isolamento, 13 suites Chromium e empacotamento aprovados; nenhum teste real de restauração do dump de produção nem de preview hospedado desta revisão. Flags mantidas false.
