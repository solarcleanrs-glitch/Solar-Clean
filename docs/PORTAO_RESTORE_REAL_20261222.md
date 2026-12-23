# Portão de restore real — 22/12/2026

## Conferência remota somente leitura
Projeto exclusivo zzphucuiqhzrilrddxnf: ACTIVE_HEALTHY, PostgreSQL 17.12, 6 agenda, 2 vistorias, 5 clientes, 5 Auth (3 contas adicionadas em homologação após o dump), 1 objeto vistoria-media. Bundle 20261221194122 registrado exatamente uma vez. sc_solicitacoes_parceiros ausente; RPC sc_agenda_parceiro ausente; zero tabelas públicas sem RLS. Dados de linha, senhas e chaves não consultados. Sem DDL. Não comparar este estado pós-migração com o snapshot anterior ao bundle.

## Próximo procedimento local
Régis está disponível no Windows. Foi solicitada conferência somente leitura de Docker, Supabase CLI, psql/pg_restore e existência/tamanho do arquivo anterior. Não solicitar transferência do arquivo, foto, hash, logs com conteúdo ou credenciais. Se pg_restore estiver fora do PATH, verificar instalação C:\Program Files\PostgreSQL\17\bin. Antes de usar Docker, verificar disponibilidade e versão. Se o ambiente não for compatível, não simular sucesso: seguir apenas com integridade do arquivo e planejar restore isolado. Qualquer instalação de Docker/WSL requer decisão do usuário, não contratar nada.

Documentação oficial consultada: https://supabase.com/docs/guides/self-hosting/restore-from-platform e https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore. O fluxo da CLI usa exportações separadas de roles, schema e data com filtragem específica do Supabase; o dump custom existente contém metadados brutos e não é intercambiável com esse fluxo. Não remover ACL/owner, ignorar falhas ou usar --clean no remoto. Auth/Storage/Vault e objetos de mídia precisam ser verificados separadamente; nenhum dado real em CI. Usar apenas banco descartável e rede isolada, com extensões/roles compatíveis do snapshot. Se a prova completa ficar bloqueada, manter flags dormentes.

Candidata unificada 02 aprovada no CI 51067451655 e 51067451832; ver OFFLINE_RELEASE_20261222.md. Status combinado do commit não reportou link de publicação. Não afirmar deploy hospedado verificado. Sem mudanças oficiais.

## Evidência local real — 22/12/2026
Usuário executou no Windows e enviou fotos do terminal. Backup correto localizado em SolarClean-backups no perfil local: SolarClean-TESTES-20261221-161753.backup, 558614 bytes; quatro arquivos de tentativas anteriores têm zero bytes, não utilizá-los nem apagar automaticamente. pg_restore 18.6 em SolarCleanTools: TOC 868, --list código 0, --file=NUL --exit-on-error código 0. PostgreSQL binário 17.12 localizado em Downloads, sem supabase_vault.control (False). Duas cópias de JPG esperadas de 7806 bytes (perfil local e E:\\Backup Solar), Get-FileHash agrupou 2 em um único hash; igualdade local comprovada, não comparação com hash original do objeto remoto. WSL não instalado; Docker não encontrado no PATH; C: livre somente 5,11 GB, E: 676,36 GB. Não instalar WSL/Docker automaticamente. Nenhuma conexão ao banco nos comandos locais. Restore real com extensão/roles compatíveis ainda não realizado, portão segue fechado. Recomendar cópia do dump também em E: e hash local, sem compartilhar conteúdo, credenciais, hashes ou TOC.

## Cópia redundante e preview hospedado — 22/12/2026
Foto do PowerShell: WSL cancelado; dump correto copiado a E:\\Backup Solar sem sobrescrever, igualdade SHA256 entre C: e E: retornou True. Duas cópias de banco e duas cópias da mídia verificadas localmente. Ainda não é teste de restauração.
Cloudflare: foto do dashboard mostra Preview verde 6e66dab (código testado 6e66dab2a522cf6d37aa29a4e239eacc8b828203), URL https://3d5ee306.solar-clean-testes-crm.pages.dev/; deployment marcado Production do projeto de testes permaneceu no ae25e62. Commits posteriores de documentação sem deployment. Usuário abriu o preview, configurou somente URL/chave pública do projeto teste e fez login. Banner candidato unificado e ícones visíveis. Gestor consultou RS para 10 placas, duração 60 min conforme regra fictícia já registrada, retornando 8 horários provisórios (22/12 11h, 29/12 8h–11h). Nenhuma reserva confirmada. YES sintética: tela mostra apenas consulta de horários, minha conta e instalar; acesso RS confirmado; usuário confirmou SC indisponível. Elysia sintética: usuário informou mesmo resultado. Não implica prova de RPC de agenda detalhada ou solicitação; flags permanecem false. Não houve mudança de banco/schema nem deploy oficial. Próximo: verificar comportamento offline no preview/dispositivo. Não coletar dados de conversas/fotos de clientes que apareçam incidentalmente em capturas.


## Preparação local (22/12, manhã)
Régis autorizou preparar ambiente descartável no próprio PC, utilizando E:. Windows 11 Pro build 26200, Ryzen 5 5600GT, E: NTFS com 676,36 GB, C: NTFS inicialmente 5,62 GB. SVM habilitado pelo usuário na BIOS; PowerShell confirmou VirtualizationFirmwareEnabled=True. Usuário autorizou remoção de seus downloads de jogos não necessários, C: passou a 24,9 GB livres. Backup e ferramentas Solar Clean preservados. WSL 3.0.5 instalado parcialmente com --no-distribution; habilitação VirtualMachinePlatform falhou com DISM 14098 (component store corrompido). DISM RestoreHealth iniciou como administrador por volta de 11h43; CBS.log atualizado às 12h07, embora console ainda sem progresso, indicando atividade no subsistema (não comprova o reparo concluído). Aguardar resultado, depois SFC se DISM tiver sucesso, conferir recurso e reiniciar conforme solicitado. Sem Docker configurado ou restore real, sem conexão ao banco remoto nos comandos. Não instalar Docker até solucionar WSL e revalidar espaço. Não usar credenciais ou uploads; manter flags dormentes.


## Restauração local do dump de homologação — 22/12/2026, noite

- Ambiente descartável no PC Windows: VirtualBox, Ubuntu Server 24.04.5 LTS com LUKS/LVM, 2 vCPUs, 8 GiB RAM, filesystem raiz 88 GiB. Depois de reduzir de 4 para 2 vCPUs, conferência do journal não encontrou novo aviso RCU no boot observado. WSL não foi necessário. SSH encaminhado exclusivamente para loopback do Windows; Docker local com contêiner sc-restore em modo de rede none, sem publicação de portas. Imagem supabase/postgres:17.12.0.012 e pg_restore 17.12.
- Backup de homologação copiado por SCP para pasta local privada; igualdade SHA256 com a cópia Windows confirmada pelo usuário. Lista pg_restore retornou 876 linhas incluindo cabeçalho. Banco criado a partir de template0, cron.database_name = sc_restore e cron.launch_active_jobs = off.
- Primeiro restore atômico falhou por role supabase_realtime_admin ausente. Criado placeholder local NOLOGIN, sem elevar privilégio; não equivale à configuração integral do role original. Segundo restore atômico falhou na criação de ensure_rls (incompatibilidade entre dono superuser do gatilho durante CREATE e função pertencente a não-superuser). Sem ignorar erros nem remover ACL/owner: restore em duas transações, primeiro lista sem os sete EVENT TRIGGER, depois lista somente dos sete eventos usando --use-set-session-authorization. Ambas retornaram código 0.
- Evidência das fotos: 15 tabelas public, todas com proprietário postgres e RLS habilitada (0 sem RLS); 6 agenda_eventos, 2 vistorias, 5 sc_clientes, 2 auth.users, 1 storage.objects. Sete eventos presentes/ativos (ensure_rls postgres; demais seis supabase_admin), cron.launch_active_jobs permanece off. As contagens são coerentes com a evidência disponível do snapshot anterior; não confundir com as três contas adicionadas depois no teste remoto.
- Metadata storage.objects: 7806 bytes. JPG local de mesmo tamanho copiado para VM (SCP 100% comprovado na foto); comparação SHA256 Windows/VM confirmada pelo usuário como correta. Não enviamos a mídia, dados, senhas ou hashes ao repositório. Isso comprova igualdade entre as cópias locais e tamanho coerente, não comparação criptográfica com objeto remoto nem recuperação funcional pela API Storage.

**Resultado:** exercício de restauração real do arquivo de homologação concluído no PostgreSQL isolado em duas fases, com verificações de contagem, RLS habilitada e donos/estado dos sete eventos; arquivo de mídia recuperável como cópia local. Ainda pendentes: comparação completa de ACL/default ACL, atributos e memberships de roles, políticas RLS semânticas, extensões e Vault/chaves, teste funcional Auth/Storage e mídia pela API. Não é recuperação integral do Supabase nem ensaio do backup de produção. Candidata 07 e flags continuam inalteradas; portão de liberação oficial permanece fechado. Nenhuma ação de banco remoto, alteração de produção ou contratação neste procedimento.

## Auditoria complementar do restore local — ACL, Auth e mídia

Evidência agregada das consultas executadas pelo operador na VM, em `sc_restore`, com transação somente leitura e tarefas do cron desativadas. A referência é o snapshot anterior ao bundle.

- Com `LC_ALL=C`, o filtro de GRANT, REVOKE e ALTER DEFAULT PRIVILEGES retornou 583 linhas no backup e 532 na reexportação, sem extras. As 51 ausentes são REVOKE ALL de postgres em extensions (49 funções e duas relações). Para cada uma, ambos os arquivos contêm GRANT ALL WITH GRANT OPTION para postgres. O catálogo confirmou USAGE no schema e os privilégios com opção de concessão em 49/49 funções e 2/2 relações. Nenhuma perda detectada nesse conjunto. Sem indicação de correção de ACL. A causa da diferença de serialização não foi demonstrada.
- postgres não é superusuário e possui BYPASSRLS. Em public.vistorias, anon não tem CRUD e authenticated tem SELECT, INSERT e UPDATE, sem DELETE. Em storage.objects, anon tem privilégios CRUD de tabela, com RLS ativa e zero políticas permissivas aplicáveis a anon. Isso não testa entrega pela API ou acesso público pelo bucket.
- Dois usuários confirmados e vinculados, duas identidades, zero órfãs. Uma referência em media_manifest corresponde ao objeto de vistoria-media pelo caminho, uma vistoria associada, proprietário vinculado ao Auth, tamanho de 7806 bytes nos metadados e zero referências ou objetos sem par.

**Portão fechado.** Ainda faltam a validação funcional de login e leitura autorizada da mídia, testes negativos de acesso e as demais verificações de roles, políticas, extensões e Vault indicadas acima. Antes de testar, conferir serviços disponíveis, isolamento e armazenamento local. Usar uma cópia descartável para operações que gravam sessões ou objetos. Não usar credenciais de produção nem registrar tokens, caminhos de clientes ou conteúdo de mídia.

### Pré-requisitos do teste funcional na VM

O diagnóstico local confirmou sc-restore ativo, rede Docker none e nenhuma porta publicada. O único bucket vistoria-media está marcado como privado. O inventário por nome não encontrou imagens nem contêineres gotrue ou storage-api. Os testes de login e download pela API continuam pendentes. O atributo privado do bucket, por si só, não verifica a autorização de download.

Os dois workflows de push do commit 7ff8f09 terminaram com sucesso (pacote de homologação e consulta de campo por unidade). Eles não exercitam as APIs da VM. Para a próxima etapa, preservar sc-restore isolado e usar laboratório descartável sem portas publicadas, com credenciais locais próprias e dados sintéticos para os testes iniciais. A leitura da foto restaurada exige uma verificação separada do arquivo no backend de armazenamento.

### Laboratório descartável — Auth e Storage com dados sintéticos

Execução local informada pelo operador com postgres:17-alpine, supabase/gotrue:v2.200.0 e supabase/storage-api:v1.112.8 em rede interna separada. Cadastro HTTP 200, senha incorreta HTTP 400 (invalid_credentials), login válido e consulta do usuário HTTP 200. O primeiro upload falhou com HTTP 400. Após ajustes simultâneos de permissões e armazenamento temporário, o envio e a leitura autenticada retornaram HTTP 200 com conteúdo idêntico. A causa inicial não foi isolada.

O mesmo caminho com o papel anon retornou HTTP 400 (NoSuchKey, Object not found), sem entregar o arquivo. Os três papéis testados tinham USAGE no schema, SELECT no bucket e SELECT/INSERT na tabela de objetos. A política sintética de leitura permitia acesso a qualquer usuário autenticado do bucket de teste. O ensaio não verificou escrita anônima nem separação entre usuários.

**Portão fechado.** O teste valida a integração básica com dados sintéticos. Ainda não comprova login com contas restauradas, recuperação da foto original pela API ou aplicação das políticas do Solar Clean. O banco sc_restore não participou deste ensaio.

### Segundo ensaio sintético — dois usuários e política por proprietário

Duas identidades distintas autenticadas. Cada uma enviou e recuperou o próprio arquivo com conteúdo idêntico (HTTP 200). As duas leituras cruzadas e as duas leituras anônimas retornaram HTTP 400 NoSuchKey. A tentativa de escrita anônima retornou HTTP 400 AccessDenied com indicação de RLS. A contagem final no bucket foi de dois objetos. Resultado restrito à política sintética por proprietário.

**Diferença em relação ao snapshot.** Na leitura direta de storage.objects para vistoria-media, as políticas permissivas de SELECT consultam public.crm_usuarios e a política restritiva sc_vistoria_media_gestor_provisorio exige public.sc_is_manager(). Essa função verifica o papel gestor ativo em public.sc_acessos. A análise agregada do backup local encontrou uma das duas contas com ambos os vínculos. Isso não comprova acesso efetivo pela API.

O próximo ensaio deve distinguir gestor ativo com vínculo CRM, gestor sem vínculo, membro CRM sem papel de gestor ativo e visitante anônimo. Verificar a visibilidade do vínculo sob RLS e a leitura do mesmo objeto em cada caso. Preservar a configuração do snapshot. O portão permanece fechado.

### Terceiro ensaio sintético — leitura por vínculo CRM e papel ativo

O operador confirmou a repetição dos testes de autenticação e isolamento por proprietário. Na segunda fase, o laboratório substituiu a regra de leitura por proprietário por um modelo com vínculo CRM visível sob RLS e exigência de gestor ativo.

Para o mesmo objeto de outra conta, o gestor ativo com CRM obteve HTTP 200 e conteúdo idêntico, inclusive após a reativação do papel de gestor. As cinco leituras sem autorização retornaram HTTP 400 NoSuchKey (gestor sem CRM, gestor inativo com CRM, técnico com CRM, proprietário sem vínculos e visitante anônimo). O segundo sucesso confirmou que o arquivo continuava disponível.

O teste demonstra o comportamento desse modelo em banco descartável. A conferência das definições restauradas e a recuperação da mídia original por uma sessão legítima seguem pendentes. Nenhuma mudança de política no sc_restore. Portão fechado.

### Conferência no banco restaurado — políticas e funções

O operador executou comparar-rls.py na VM isolada. A comparação textual do schema do backup com a reexportação de sc_restore encontrou 40/40 políticas, 46/46 definições de ativação de RLS e 3/3 funções selecionadas (auth.uid(), public.sc_is_manager() e sc_private.report_photo_allowed(text)). Nenhum bloco ausente ou extra nas três categorias. A contagem inclui schemas além de public.

Na consulta agregada em transação somente leitura encerrada com ROLLBACK, das duas contas, uma tinha vínculo CRM, uma era gestora ativa e uma reunia os dois requisitos. O papel authenticated tinha SELECT em public.crm_usuarios e EXECUTE em public.sc_is_manager() e auth.uid().

A comparação cobre os 89 blocos selecionados. Permissões de objeto e correspondência textual não comprovam quais linhas uma sessão autenticada consegue ler. Continua pendente a recuperação da foto pela API com autenticação legítima em ambiente descartável. Distinguir um novo envio da cópia local de uma recuperação a partir do armazenamento original. Manter sc_restore isolado e o portão fechado.

### Ensaio integrado de homologação — conta restaurada e JPEG local

O operador concluiu o ensaio em uma cópia descartável do backup, em rede Docker interna sem portas publicadas. O roteiro restaurou o banco em duas fases, conferiu os sete eventos, o bucket privado e a associação entre vistoria, objeto e gestor. O sc_restore original permaneceu isolado.

- A tentativa inicial de login retornou invalid_credentials. Com autorização do operador, a API administrativa local redefiniu a senha apenas na cópia descartável. A consulta da conta e a redefinição retornaram HTTP 200. O login por senha e a confirmação da identidade retornaram HTTP 200. A senha original não foi validada.
- Com a sessão do gestor, o roteiro reenviou o JPEG local de 7806 bytes ao caminho registrado no backup (HTTP 200) e leu o objeto pela API Storage (HTTP 200). A resposta foi idêntica, byte a byte, ao arquivo local. O vínculo com a vistoria e o proprietário permaneceu íntegro.
- A leitura do mesmo objeto com o papel anon retornou HTTP 400 NoSuchKey, sem entregar a imagem. As verificações das políticas e funções monitoradas passaram antes e depois do teste. O roteiro informou limpeza concluída.

**Resultado aprovado para este cenário.** O ensaio demonstra a reintegração de mídia a partir da cópia local e a leitura autenticada após redefinição de senha. Não comprova recuperação independente do objeto remoto, acesso com a senha anterior ou isolamento entre contas reais autenticadas. O teste entre contas foi sintético. O portão de liberação oficial permanece fechado.
