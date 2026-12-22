# Candidata unificada — 22/12/2026
Candidata de homologação sem promoção, baseada em f943bad6db1ca99b66c77798edad5445a2821881 (agenda parceiros) e apresentação de 211c0ab2d17f315f58686417b8fcb2cf654e2f8a. Inclui backup, auditoria, solicitação/confirmacao dormentes e agenda exclusiva dormente. A contraproposta continua ramo opcional independente, não incluída. A revisão visual inicial mantém permissões e impressão. Cache acrescido de logo e ícones locais, sem mudança de política de rede nem fila. Scripts de pacote verificam arquivos estáticos reais, cache completo e as duas flags false. Não inclui SQL/testes/configurações no artefato.

## Estado e liberação
- A versão oficial permanece inalterada. O banco teste já contém bundle 53: nunca reaplicar.
- Última revisão hospedada verificada: v55 Google Maps demo, dados de teste; candidata unificada não foi promovida nem testada em dispositivo real. Nenhuma chave ou cobrança nova.
- Piloto mínimo: núcleo gestor/vistoria/agenda/CRM/financeiro, após restauração real do banco e mídia, validação HTTP e dispositivo, revisão de legado e retorno. Usuário deve autorizar expressamente qualquer produção.
- Solicitações fases 1/2 e consulta de serviços: SQL em rehearsals, sem DDL remota; flags permanecem false até validação do backup, ensaio hospedado e autorização da etapa. Teste Chromium liga apenas agenda com substituição de script na fixture interceptada, sem rede real. Solicitação continua desativada em pacote.
- Layout e núcleo regressões integrados, preservar acesso de parceiro por unidade, dados de clientes e valores de outros perfis. Teste de pacote não é prova de funcionamento do service worker offline no dispositivo real.
- Janelas indicativas já documentadas em LAYOUT_E_PILOTO_20261221.md, sem compromisso de data se algum portão falhar.

## CI concluído — 22/12/2026, 10h08 BRT
- Código testado: b220d82642b5c81052e007f4170b1fa72f67e422.
- [Pacote 51065209727](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51065209727): sucesso, inclusive flags, assets e ausência de SQL/testes/config no artefato.
- [Campo, SQL e browser 51065209660](https://github.com/solarcleanrs-glitch/Solar-Clean/actions/runs/51065209660): sucesso nos três jobs. Chromium real validou navegação móvel, vistoria/foto/PDF, isolamento e layout 320–1366px, agenda de parceiro dormente e ativada apenas por fixture, com limpeza após revogação. PostgreSQL verificou projeção de serviços próprios, separação YES/Elysia inclusive nomes iguais, unidades, arquivados e legado sem vínculo, recusa, idempotência e concorrência em duas sessões. Restore sintético estrito: 27 tabelas. Nenhum dado real enviado, sem DDL hospedada. Aviso não impeditivo de cache concorrente no CI.
- Próximo portão: restaurar o backup real e mídia em ambiente descartável, ensaio de migração não persistente, conferir versão hospedada e perfil por HTTP; não ativar agenda/solicitação antecipadamente.
