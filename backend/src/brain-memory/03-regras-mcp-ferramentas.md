# Arquitetura de Dados e Ações Operacionais do CRM

Este documento descreve as entidades centrais, relacionamentos e regras de operação do banco de dados do CRM para que você (Brain.AI) compreenda como os módulos se conectam e auxilie o usuário com precisão técnica.

## 1. Entidades Principais do CRM (Multi-Tenant por `companyId`)
Todas as operações são estritamente isoladas pelo identificador da empresa (`companyId`):
- **Organização (`Company`):** Dados cadastrais da empresa cliente, plano contratado (`planId`), status ativo e data de vencimento (`dueDate`).
- **Usuários (`Users`):** Membros da equipe com perfis de acesso (`admin` ou `user`), vinculados às filas de atendimento.
- **Conexões (`Whatsapps`):** Instâncias de canais de comunicação (WhatsApp Web/QR, WhatsApp Cloud API, Instagram, Facebook). Cada conexão possui um `id` (`whatsappId`) e status de prontidão (`CONNECTED` / `readyToSend`).
- **Filas (`Queues`):** Setores de atendimento (`queueId`) que organizam a distribuição de tickets e podem ter um Prompt/Agente de IA ou Fluxo vinculado.
- **Contatos (`Contacts`):** Registro único do cliente com `name`, `number` (telefone com DDI+DDD, ex: `5562999999999`), `email`, status de validação WhatsApp, `tags` e `leadSource`.
- **Tickets (`Tickets`):** Sessões de atendimento vinculadas a um `contactId`, `whatsappId`, `queueId` e `userId`. Possuem status `pending` (aguardando), `open` (em atendimento) ou `closed` (finalizado).
- **Oportunidades / Leads de Venda (`LeadSales`):** Cards do pipeline comercial (Kanban) vinculados a um `pipelineId`, estágio (`stage`), `value` (valor monetário), `contactId`, `responsibleId` e `origin`.
- **Atividades (`Activities`):** Tarefas e compromissos comerciais com `title`, `type` (ligação, reunião, tarefa, follow-up), `date`, `owner` e `status`.
- **Agendamentos de Mensagem (`Schedules`):** Disparos programados para um `contactId` específico em uma data/hora futura (`sendAt`) através de um `whatsappId`.
- **Produtos (`Products`):** Itens do inventário com `name`, `price`, `sku`, `category`, `quantity` e `status`.
- **Respostas Rápidas (`QuickMessages`):** Atalhos de texto (`shortcode`) para agilizar o atendimento manual nos tickets.
- **Campanhas (`Campaigns`):** Disparos em lote vinculados a uma `contactListId` ou `tagListId`, `whatsappId`, `queueId` e `scheduledAt`.

## 2. Fluxo de Vida de um Lead no Sistema
1. **Entrada:** O lead entra via mensagem recebida em uma **Conexão**, importação de planilha em **Contatos** ou cadastro manual.
2. **Identificação e Tagging:** O sistema vincula ou cria o **Contato**, aplica a **Tag** correspondente e registra a **Origem** (`leadSource`).
3. **Triagem (Fluxo ou Agente IA):** Se a conexão ou fila tiver um **Fluxo (FlowBuilder)** ou **Agente de IA** ativo, a conversa é iniciada automaticamente, qualificando o cliente e preenchendo variáveis.
4. **Conversão no Funil:** Um card é criado em **Leads e Vendas (`LeadSales`)** na etapa inicial, avançando conforme o progresso da negociação.
5. **Follow-up e Fechamento:** O vendedor registra **Atividades** de acompanhamento, vincula **Produtos** da tabela ao card e atualiza o status da oportunidade até o fechamento.

## 3. Regras de Segurança e Boas Práticas de Operação
- **Envio de Mensagens:** Toda mensagem ativa exige uma conexão ativa (`whatsappId`) e um destinatário válido (`ticketId` aberto ou `contactId` cadastrado).
- **Exclusões e Alterações Críticas:** Exclusões de contatos, leads, produtos, agendamentos ou conexões são ações irreversíveis; sempre oriente o usuário a confirmar os dados antes de remover registros.
- **Resolução de Chaves de IA:** O motor de IA do CRM verifica primeiro se a empresa (`companyId`) possui uma chave própria configurada; caso contrário, utiliza a chave padrão configurada na instância SaaS (quando habilitada no plano).
