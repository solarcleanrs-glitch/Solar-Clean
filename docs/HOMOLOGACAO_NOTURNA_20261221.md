# Homologação noturna — 21/12/2026

## Evidência de partida
- Branch exclusiva `homologacao/20261221-migracao-segura`, base `fdc6e6c41f6a2780b36387b8dd88ccdaaaaf1a5a`. CI no GitHub concluído com sucesso: [navegador/SQL](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50904858659) e [pacote](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50904858746).
- Testes reais anteriores: gestor RS/SC; YES e Elysia sintéticos RS; horários livres; regra de duração fictícia; retorno básico; demo Google Maps pública 4,3 km/10 min. Não é rota de cliente nem integração de agenda. OpenAI saldo zero, nenhuma contratação.
- Consulta somente leitura no Supabase de testes: 6 agenda, 2 vistorias, 5 clientes, 4 acessos, 1 período e 1 regra de duração; fila ausente. Não se trata de banco vazio. Pacote 53 já instalado — não repetir.
- Backup lógico de testes no PC e mídia separada, mas restauração completa não demonstrada. O backup anterior não cobre dados criados depois dele.

## Nova fase 1 — solicitações dos parceiros
Arquivos candidatos, **não instalados remotamente e não incluídos no pacote web**:
- `supabase/rehearsals/20261221_solicitacoes_parceiros_STAGING_PROPOSAL.sql`: tabela RLS sem grant direto; funções privadas com verificação de identidade/papel/unidade/parceiro ativo, wrappers public invoker. Calcula duração pela regra no servidor, mostra apenas data/hora/duração até 120 opções, valida novamente ao enviar, cria fila pendente com UUID idempotente por autor, limita 25 novas solicitações/24h/autor e 60 dias de horizonte, lista só próprias ou unidades do gestor e recusa auditada pelo gestor.
- `lib/partner-requests.js`: bloqueia projeto/hostname/role divergentes, cheque de sessão antes e depois da rede, valida resposta, não envia endereço para consulta de opções; endereço segue apenas ao banco de testes na solicitação. Não usa Google/OpenAI.
- `lib/partner-requests-ui.js`: formulário candidato, consulta, seleção, envio pendente, repetição com UUID em memória após resposta incerta, conferência das próprias solicitações e lista/recusa do gestor. Nenhum botão de confirmar agenda enquanto a etapa 2 não for segura. Não persiste dados pessoais em localStorage. Recarregar perde o UUID em memória; antes de reenviar após recarga conferir a fila, persistência segura de intenções ainda pendente.
- Testes: `node tests/partner-requests.test.cjs` passou; `NODE_PATH=./tests/postgres/node_modules node tests/partner-requests-db.integration.cjs` passou com identidades sintéticas YES/Elysia/gestor RS/global/técnico/anon e parceiro inativo. Ensaio em PostgreSQL hospedado de testes: BEGIN, instalação dos objetos, impersonação SQL de contas sintéticas existentes, estimativa e envio fictício, repetição idêntica, recusa negada ao parceiro, SC negado, Elysia não enxerga YES, gestor lista/recusa, contagem original preservada, ROLLBACK; resultado final fila_ausente=true. Não foi teste HTTP de sessão nem foi persistida nova solicitação.
- Teste navegador sintético criado para CI; Chromium local indisponível (wrapper /usr/bin/chromium aponta para binário ausente). Não afirmar aprovação até CI efetivo. UI deliberadamente fora do bundle e sem deploy funcional; não misturar com versão 55 validada.
- Limite SQL: 25 envios/dia, consultas 31 dias/120 sugestões. Ainda falta limitação de frequência de leitura e verificação de sessões reais; fila ainda não tem cancelamento pelo parceiro ou sugestão alternativa de gestor. Não enviar dados reais a terceiros.

## Fase 2 — confirmação segura (bloqueio crítico)
A fila **não** representa reserva; duas solicitações podem indicar o mesmo horário. Aprovação precisa revalidar regra de duração, disponibilidade e unidade sob sincronização de todos os caminhos de gravação de agenda. Não basta uma trava usada somente pela RPC nova. Antes de habilitar confirmação:
1. Inventariar todos os caminhos legados (REST/upsert, edição/importação, status e arquivamento), tipo de ID e registros nulos/legados. Identificar sobreposições preexistentes sem corrigi-las automaticamente.
2. Definir garantia de conflito no banco, inclusive gravações legadas concorrentes, com regra de margem clara, sem invalidar registros históricos nem bloquear mudança de status não relacionada. Testar transações de duas conexões reais, janela cruzando meia-noite, mudança de unidade/horário, cancelamento/arquivamento, duas aprovações simultâneas, aprovação vs gravação legada e reenvio após perda de resposta. Avaliar constraints de intervalo / trigger com serialização adequada; não fingir garantia com uma trava isolada. Só depois habilitar confirmação.
3. Aprovação atômica: UUID exclusivo da solicitação vincula ao compromisso, identidade de cliente e escopo verificados (não mesclar homônimos); criar novo escopo somente após revisão de cadastro, sem copiar valores fictícios. Persistir decisão, autor, data, revision e referência à agenda. Repetição retorna mesmo compromisso, conflito mantém pendente. Revisar integração com financeiro, vistoria, CRM e outros caminhos de agenda.
4. Só testar com lotes e endereços sintéticos; Google Maps demo continua público fixo; sem custo. OpenAI opcional; motor determinístico suficiente para início.

## Plano de implantação fatiada — datas indicativas
| Área | Implementado em testes | Validação que falta | Etapa |
|---|---|---|---|
| Vistoria, fotos, assinatura, PDF | Fluxos e armazenamento por revisão/conta | dispositivo físico, perda de rede, mídia real e restore em cópia isolada | piloto gestor |
| Acesso por papel/unidade | Regressões SQL/browser e login gestor/parceiros reais teste | sessões Fabiano/David, escopo SC e revogação; adaptar RLS ao oficial antigo | piloto gestor e equipe |
| Agenda/CRM | Contato, arquivos, histórico, recorrência, horários | sincronização Google Agenda controlada; exportação opt-in positiva sintética; importação revisada | piloto gestor/equipe |
| Financeiro | Ledger, fechamentos e recebimentos em laboratório | valores oficiais, IDs legados textuais, interfaces/gravações autenticadas | após piloto |
| Parceiros | Consulta real; fila fase 1 em candidato | HTTP, browser, instalação e aprovação concorrente fase 2 | fase própria |
| Rotas | Demo pública real; fallback claro | trânsito real de agenda não autorizado; cotas de integração, fixtures e privacidade | posterior |
| Layout | Diretrizes | Protótipo testado em desktop/tablet/celular, sem retrabalho de fluxos | incremental, não bloqueante |

- 21–26/12: estabilização, migrar apenas candidatos no ambiente de testes após portões. Backup **oficial** atualizado e inventário de mídia exigidos antes de proposta de implantação; não usar backup do staging como substituto.
- 27/12–03/01: meta piloto gestor se backup/restauração, compatibilidade de código/banco, ensaio legado, filas/cache e testes físicos passarem; aprovação expressa do Régis obrigatória. Não instalar tudo simultaneamente.
- 04–10/01: equipe RS/SC e CRM, financeiro só após ensaio com IDs reais e totais.
- 11–17/01: parceiros se a confirmação transacional estiver demonstrada; caso contrário manter apenas consulta ou fila isolada.
- 18–31/01: rotas e melhorias visuais/administrativas conforme validação, sem contratar APIs.
- Go/no-go: commit e artefato fixos; cópia recuperável, comparação de contagens/IDs/mídias, RLS real por papel, offline sem mistura, nenhum erro de regressão ou risco conhecido em fluxo ativado. Se falhar, postergar o módulo.
- Rollback: antes de novos dados em fase 1, remover somente objetos novos em ordem reversa em transação, após confirmar fila vazia e ausência de dependências, sem CASCADE. Depois de novos dados, desativar interface/RPC por acesso, preservar fila e auditoria, reconciliar; não restaurar dump sobre dados novos. Retornar frontend anterior apenas se compatível com banco. Bundle 53 antigo não é rollback da fila.

## Diretriz visual
Identidade azul escuro, branco e amarelo; nav responsiva com ícones e rótulos (ícones sem texto não substituem acessibilidade). Gestor: resumo, agenda, clientes, vistorias, financeiro; técnico: agenda e campo; parceiros: somente solicitação/horários próprios. Priorização de ações, foco visível, contraste, alvos grandes no celular. Não recriar todo o app de uma vez. Preservar fluxos, dados, impressão PDF e cache. Layout novo em branch de testes após estabilização.

## Resultado final da validação da fase 1 — 21/12
- Commit de código validado `a24f0d0ba70c72b6f8a8863d591d3be6921c5230`, branch `homologacao/20261221-solicitacoes-parceiros`. CI [pacote 50919746617](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50919746617) e [navegador/SQL 50919746638](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/50919746638) ambos SUCCESS. Nove suítes Chromium, incluindo a nova fila com seleção, perda de resposta/reenvio, troca de conta e recusa; somente fixtures sintéticas no browser. O primeiro CI falhou no retry porque a fixture about:blank não disponibilizava UUID seguro como no HTTPS; corrigida para navegação HTTPS interceptada, sem tráfego externo. O pacote permanece sem a nova UI ativa.
- Auditoria somente leitura do banco hospedado zzphucuiqhzrilrddxnf: 0 compromissos futuros ativos; 1 par histórico sobreposto na mesma unidade; 1 compromisso sem escopo; dois gatilhos de agenda (guardas existentes de revisão e fechamento); 4 políticas de agenda, sem proteção nova de sobreposição. Fila continua ausente, ensaio revertido. Não modificar os registros antigos para impor constraint global. Preparar estratégia aditiva de capacidade e margem com compatibilidade histórica e teste de concorrência real. Não tratar ausência de compromissos futuros neste staging como característica do oficial.
- Regra de não ativação preservada: backup recente restaurado, teste HTTP e integração do painel ao app ainda pendentes; nenhum deploy funcional, nenhum envio/alteração de agenda ou cliente. A candidata anterior permanece disponível para os testes já combinados.
