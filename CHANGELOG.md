# Changelog

## 2026-11-02

### Atendimentos: conversa agrupada ao contato voltar a falar
- Antes: quando um atendimento era fechado e o contato mandava mensagem de novo, o sistema criava
  outra entrada para o mesmo contato (várias linhas repetidas em "Resolvidos").
- Agora: o último atendimento do contato naquela conexão é reaberto em "Aguardando", com todo o
  histórico na mesma conversa.
- A reabertura volta sem atendente/fila (igual a um atendimento novo) e respeita IA da conexão e LGPD.
- Se a conexão tiver "Tempo para criar novo ticket" maior que 0, a reabertura só acontece dentro
  dessa janela (em minutos); depois dela é criado um atendimento novo. Com 0 (padrão), sempre agrupa.
- API Oficial (Meta): mensagem nova em atendimento fechado agora reabre o atendimento
  (antes a mensagem caía no atendimento e ele continuava em "Resolvidos").
- Arquivos: `backend/src/services/TicketServices/FindOrCreateTicketService.ts`,
  `backend/src/services/TicketServices/FindOrCreateTicketServiceMeta.ts`.

### Configurações → Assinaturas liberada para admin@local.dev
- A aba de empresas (botão "Nova Assinatura") só aparecia para `admin@admin.com`. Agora aparece
  também para `admin@local.dev` e foi renomeada para "Assinaturas".
- Backend: `admin@local.dev` incluído na permissão de listar/criar empresas.
- Segurança: a criação de empresa (`POST /companies`) não tinha checagem de permissão; agora só
  `admin@local.dev`, `admin@admin.com` ou usuários super podem criar.
- Modo local (sem banco): criar uma empresa agora cria também o usuário admin dela
  (login = e-mail da empresa + senha informada; senha padrão `mudar123` se ficar em branco).
- Arquivos: `frontend/src/pages/SettingsCustom/index.js`, `frontend/src/services/localMode/index.js`,
  `backend/src/controllers/CompanyController.ts`.

### Logo personalizada no login e no menu lateral
- Antes: a tela de login e o canto superior esquerdo sempre mostravam a logo fixa
  (`frontend/public/assets/logo-oficial.png`), ignorando a logo enviada em Identidade Visual.
- Agora: usam a logo enviada em Configurações → Identidade Visual. A logo oficial só aparece
  quando nenhuma foi enviada (ou se a imagem enviada falhar ao carregar).
- Depois de trocar a logo, use Ctrl + F5 no navegador para limpar a imagem antiga do cache.
- Arquivos: `frontend/src/layout/AppThemeRoot.js`, `frontend/src/pages/Login/index.js`.

## 2026-10-21

### Planos: modal "Novo plano"
- Modal novo em Configurações → Planos (visível só para `admin@local.dev`), com limites,
  valor, trial, recorrência e recursos liberados.
- Rotas `/plans` restritas a `admin@local.dev`; nome de plano único; valor normalizado.
- Migration `20261021190000-ensure-plans-manual-creation.js` garante a tabela/colunas de planos
  no banco configurado no `.env` (`npm run db:migrate` / `npm run db:setup`).
