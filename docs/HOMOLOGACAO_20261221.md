# Candidata de homologação 48 — 21/12/2026

## Escopo e origem
- Base: `feat/permissoes-equipe-20261104`, commit `6737e6d3a554e94cf0321a5c68513d0ae0656b2a` (sete commits adiante da branch CRM anterior).
- Exportação: `feature/exportacao-contatos-crm`, commit `f1eda978135f2bc383d48aee2544e03caff73ae6`. Divergência resolvida mantendo a aplicação de campo e incorporando a interface em módulo externo, migrações e testes.
- Branch isolada: `homologacao/20261221-integracao`. Candidata restrita ao Supabase de testes em qualquer hostname. Produção (`main`, projeto oficial) não é destino deste pacote.
- A exportação de contatos permanece limitada ao gestor global, pois as migrações existentes explicitamente verificam esse papel; Fabiano (gestor RS) conserva CRM dentro da unidade, mas não recebe exportação em massa. David (técnico) não recebe CRM/financeiro. Não ativamos contas reais.
- O módulo invalida resultados/contatos/seleções no logout, na alteração de conta ou do escopo e impede que respostas tardias repovoem dados de outra sessão. Download consulta novamente a base. Os arquivos de exportação e dependências dos módulos de campo foram incluídos no cache e pacote.

## Evidências e limites
- Testes locais em Node: 60 arquivos, incluindo contatos, agenda, autenticação simulada, backup, duplicação, pendências e regras de acesso.
- Postgres/PGlite isolado: 18 roteiros, incluindo migrações compostas, RLS, gestor global, gestor RS, técnico, revogação, agenda/financeiro e exportação. Não são consultas ao banco real.
- Chromium sintético: sete roteiros, incluindo mudança de conta/escopo, campo, fluxo de vistoria e download CSV com contato fictício; rede real bloqueada pelas fixtures.
- O HTML publicado em `https://solar-clean-testes-crm.pages.dev/` apresentou a revisão `20261102-agenda-campo-33`. A candidata 48 não foi implantada nesse endereço.
- O Supabase de testes se declarou ativo na API de metadados, mas verificações de segurança/desempenho/saúde reportaram hibernação; listagem de migrações e SQL simples falharam por timeout; log agregado das últimas 24h vazio. Isso não comprova RLS nem saúde.
- Nenhuma alteração no banco hospedado nem envio a clientes. Não executar migrações de exportação às cegas: podem já estar presentes ou divergir do registro local.

## Portões de liberação para o ambiente de testes hospedado
1. Recuperar o acesso ao projeto `zzphucuiqhzrilrddxnf`; confirmar SQL simples, tabelas, colunas, funções, grants, inventário de migrations e advisors.
2. Verificar backup do teste (dados, esquema e objetos de storage); conferir reversibilidade. Aplicar exclusivamente diferenças comprovadamente faltantes, na ordem de dependências, após ensaio local. Conferir migrations de permissões de unidade, capacidades e escrita técnica antes dos testes de app.
3. Preparar contas sintéticas no teste com escopos RS/SC. Validar login real, acesso permitido e negado pela API, renovação, logout, agenda, CRM, consentimento/revogação, vistoria com fotos/assinatura/PDF, reconexão e idempotência, fechamento e recebimento. Usar apenas dados fictícios; não enviar WhatsApp nem alterar calendários operacionais.
4. Confirmar projeto Cloudflare, branch/pasta de build e URL de preview. Publicar apenas pacote estático aprovado (sem fixtures, migrations ou chaves privilegiadas). Confirmar que a candidata aponta exclusivamente ao banco de testes e repetir smoke test antes de promover o preview a URL de testes.
5. Registrar commit, deploy, artefato e resultados. Se houver falha, voltar ao deploy anterior de testes; preservar dados novos e reconciliar filas antes de alterar esquema.

## Preparação para futura produção (sem executar)
- Produzir inventário e backup autorizados/atuais de schema, dados, fotos/storage, configurações de Auth, funções/policies e versão instalada. Guardar em local privado; validar restauração em cópia isolada. Não incluir dados pessoais no repositório público.
- Comparar esquema legado e migrations: preservar IDs textuais da agenda, UUIDs/client_uuid, FKs, valores nulos, fotos e vínculos. Ensaiar contagens e integridade, criação/edição, recuperação após falha e reversão usando dados sintéticos. O pacote de homologação bloqueia o banco oficial por projeto; não serve diretamente para produção sem adaptação explícita revisada.
- Fixar candidato e artefatos, planejar janela e congelamento de gravações/filas; registrar baselines e critério de abortar. Coordenar RLS e app para não bloquear clientes antigos.
- Só com autorização futura: liberar app/migração compatíveis, validar perfis reais e aparelho físico. Se falhar, retornar artefato anterior compatível; para banco, preferir correção aditiva ou reversão específica ensaiada. Não apagar tabelas/colunas, desativar RLS ou restaurar sobre dados novos sem conciliação.
- Impedimentos atuais: disponibilidade do banco de testes, validação autenticada hospedada, prova de backup/restauração atual, configuração/deploy Cloudflare e ensaio do pacote adaptado à produção.
