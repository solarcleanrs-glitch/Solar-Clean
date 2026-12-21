# Retomada do Supabase de testes e abertura de horários para parceiros

21/12/2026: Régis executou SELECT NOW() no painel às 15:34 BRT; consulta remota
no ref zzphucuiqhzrilrddxnf às 15:35 BRT também respondeu. Inventário confirmou
15 tabelas públicas RLS habilitado e 13 migrations registradas. Contagens
exatas: 1 CRM user, 1 acesso, 6 agenda, 2 vistorias, 5 clientes, 1 objeto de
storage, 2 Auth users. Não presumir banco vazio; preservar esses registros.
RPCs sc_acesso_operacional e sc_pode_gerir_unidade ausentes. Conferir
migrations de gestor por unidade, capacidades e escrita de vistoria, inclusive
tipos de IDs e constraints, antes de aplicar propostas 49–51. Backup
restaurável de dados/schema/storage/auth pendente. Nenhuma escrita no banco.

CI rev52: pacote e SQL aprovados; manager já passou estimativa, consulta e
assistente, porém parceiro falhou ao abrir horários (botão invisível).
Rev53 abre explicitamente painel de horários ao entrar como parceiro_horarios,
mantendo painel de agenda detalhada fechado. Teste exige que o painel esteja
aberto e visível, sem alternância manual. Validação Chromium pendente.
