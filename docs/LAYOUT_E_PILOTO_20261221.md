# Layout incremental e piloto 2027
21/12/2026 — proposta separada do candidato estável, contendo apenas apresentação, identificador visual, cache versionado e testes. Sem aplicação de DDL, credenciais, tráfego adicional, mudança de rotas de dados, permissões ou envio a terceiros. Os módulos de parceiros continuam dormentes até restauração do backup real e aprovação das fases SQL.

## Direção visual
Identidade Solar Clean azul-marinho, branco e amarelo. Tela inicial com ícones vetoriais decorativos locais (sem dependências externas), labels existentes, alvos de toque >=50 px, foco de teclado, cores de contraste e duas colunas a partir de 480 px. Abaixo, uma coluna. Não alterar texto dos botões salvo o comportamento de perfil já existente. Parceiros veem apenas os controles autorizados, gestor mantém seus fluxos e técnico permanece sujeito a capacidades. Não alterar relatórios impressos. Próximas etapas, depois de avaliação visual: navegação por perfil e organização da agenda/CRM em seções, formulários progressivos em campo, tema consistente. Não redesenhar tudo de uma vez.

## Matriz de preparação do piloto
| Módulo | Já implementado / evidência | Falta para liberar |
|---|---|---|
| Vistoria, PDF, fotos, offline | Fluxos existentes, testes de navegação, acesso e isolamento sintético | Teste ponta a ponta em aparelho real, reconexão, duplicidade, mídia restaurada |
| Gestor RS/SC e técnico | SQL/Chromium; gestor teste real e consulta autorizada | Fabiano/David em cenários sintéticos reais autorizados, teste de revogação e legado |
| Agenda e duração | Consulta real RS, janela fictícia, 10 placas estimaram 60 min com regra fictícia | Configurar turnos/tempos reais confirmados pelo gestor; conflitos no ambiente hospedado |
| CRM, consentimento, financeiro | CRM gestor abriu; CSV excluiu contatos sem autorização; SQL/testes sintéticos | Consentimento positivo só sintético; conferência de fechamento, recebimentos e acesso real |
| Parceiros YES/Elysia | Login teste e horários confirmados; sem dados de terceiros | Solicitações fases 1+2 ainda sem DDL persistente; revalidação de conflitos, fluxo de aprovação ponta a ponta, backup |
| Rotas | Google Maps demo calculou trecho de pontos públicos; agenda em fallback | Credenciais/configuração permitida e orçamento; sem cálculo real de rota de clientes |
| IA OpenAI | Motor determinístico e fixtures; integração opcional | Sem crédito e sem contratação. Não habilitar cobrança |
| Backup | Restauração PostgreSQL de 27 tabelas sintéticas aprovada; arquivo real local ainda pendente | Restauração real + mídia, Auth/Storage/Vault/roles, backup oficial autorizado |
| Layout | Protótipo visual somente homologação | Avaliação visual e dispositivos reais; não bloquear o núcleo |

## Janelas sugeridas, condicionadas aos portões (não são promessa)
- Até 28/12: restauração real do backup do teste e regressão hospedada sem dados reais; congelar candidato básico.
- 29/12 a 05/01: inventário e backup de produção **somente após autorização**, exercício isolado com legado e rollback; piloto gestor pequeno após todos os portões.
- 06/01 a 12/01: ampliar gradualmente equipe RS/SC, agenda e CRM/financeiro por perfil, após período de observação sem perda de dados.
- A partir de 13/01: piloto parceiros, solicitações e confirmação, somente após ativação validada em homologação. Rotas de clientes, IA paga e redesenho integral são independentes e não fazem parte da condição para iniciar 2027.

Go/no-go: restaurar banco + mídia; fixar candidato e artefato; comprovar compatibilidade de schema legado, app/cache/filas antigas e offline; verificar acesso e regressões, plano de retorno com preservação de gravações; autorização expressa do Régis. Se qualquer portão falhar, manter a versão oficial atual e replanejar. Nunca restaurar cegamente a produção, nunca reaplicar bundle 53 no teste.
