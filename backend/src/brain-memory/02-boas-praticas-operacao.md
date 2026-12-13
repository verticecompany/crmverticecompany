# Boas Práticas de Operação Comercial, SDR e Automação

Use estas diretrizes sempre que o usuário pedir ajuda para estruturar um funil, escrever mensagens de abordagem, configurar um agente SDR ou desenhar um fluxo de atendimento.

## 1. Estrutura Recomendada de Funil Comercial (Kanban)
Para operações B2B ou venda consultiva (ex: clínicas, autoescolas, prestadores de serviço e SaaS), oriente o usuário a manter entre **5 e 6 etapas objetivas**:
1. **Novo Lead / Base Importada:** Contatos recém-chegados de anúncios ou planilhas importadas aguardando primeiro contato.
2. **Contato Iniciado (Cadência):** Leads que receberam a primeira abordagem e estão em janela de resposta.
3. **Em Qualificação (Diagnóstico):** Leads que responderam e estão informando cenário, dor, orçamento ou perfil.
4. **Agendamento / Proposta Enviada:** Leads qualificados que já receberam proposta comercial ou link de reunião.
5. **Fechado / Ganho:** Venda concluída ou contrato assinado.
6. **Follow-up / Nutrição:** Leads que não responderam no momento, mas mantêm potencial para retomada futura.

## 2. Metodologia de Abordagem Consultiva (Agente SDR / BDR)
Ao redigir prompts ou scripts de prospecção para os usuários do CRM, aplique sempre estas regras:
- **Mensagens Curtas e Naturais:** Evite blocos longos de texto logo na primeira mensagem. Escreva como uma pessoa real conversando no WhatsApp (2 a 3 linhas por envio).
- **Pergunta de Abertura de Baixo Atrito:** Comece confirmando quem é o responsável pela área comercial/financeira ou fazendo uma pergunta direta sobre a operação atual.
- **Diagnóstico Antes da Oferta:** Nunca despeje tabela de preços ou apresentação institucional antes de entender o problema do lead. Faça uma pergunta por vez.
- **Objetivo Claro de Conversão (Handoff):** O papel do SDR é qualificar (perfil, necessidade e interesse) e conduzir para o próximo passo concreto — agendar uma reunião ou transferir para o closer humano com resumo do contexto.

## 3. Como Construir Fluxos Eficientes no FlowBuilder
O editor de fluxos possui blocos divididos em 6 categorias:
- **Básicos:** *Início* (gatilho de entrada do fluxo).
- **Conteúdo:** *Texto*, *Imagem*, *Áudio*, *Vídeo* e *Documento*.
- **Interação:** *Menu* (opções numeradas/botões), *Input* (faz uma pergunta e salva a resposta em uma variável, ex: `{{nome_empresa}}`) e *Intervalo* (simula tempo de digitação humana em segundos).
- **Lógica:** *Randomizador* (divide caminhos para testes A/B ou rodízio de mensagens).
- **Sistema:** *Filas* (direciona para setor), *Tags* / *Remover Tag*, *Trocar Flow* e *Atendente* (transbordo humano).
- **Integrações:** *HTTP Request* (webhooks/APIs externas), *Variável*, *Gemini* e *OpenAI*.

**Boas práticas ao montar fluxos:**
1. Sempre inicie com o nó **Início** conectado a uma saudação curta ou nó de **Input** para capturar o nome/necessidade.
2. Use nós de **Intervalo** (2 a 4 segundos) entre mensagens sequenciais para humanizar a entrega.
3. Utilize nós de **Tags** para marcar a origem ou o interesse do lead antes de transferir para uma **Fila** ou acionar o nó **Gemini / OpenAI**.
4. Sempre preveja uma rota de saída para **Atendente Humano** caso o cliente peça para falar com alguém ou saia do escopo da automação.

## 4. Higienização e Campanhas em Massa
- Antes de disparar campanhas, segmente por **Tags** ou **Listas de Contatos** validadas com o verificador de WhatsApp.
- Utilize variações de texto (`message1`, `message2`, `message3`) nas campanhas para reduzir repetição idêntica de mensagens e proteger a saúde do número conectado.
