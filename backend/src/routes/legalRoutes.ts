import { Router, Request, Response } from "express";
import crypto from "crypto";

const legalRoutes = Router();

const COMPANY_NAME = "Vértice Company";
const APP_NAME = "Vértice Company CRM";
const CONTACT_EMAIL = "comercialverticecompany@gmail.com";
const FRONTEND_URL = (
  process.env.FRONTEND_URL || "https://vbcrmverticecompany.vercel.app"
).replace(/\/+$/, "");
const BACKEND_URL = (
  process.env.PUBLIC_BACKEND_URL ||
  process.env.BACKEND_URL ||
  "https://vbcrmverticecompany-production.up.railway.app"
).replace(/\/+$/, "");

const renderLegalHtml = (title: string, subtitle: string, bodyHtml: string) => `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | ${APP_NAME}</title>
  <style>
    :root { color-scheme: dark light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b1120;
      color: #e2e8f0;
      line-height: 1.65;
      padding: 32px 16px;
    }
    .container {
      max-width: 860px;
      margin: 0 auto;
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 14px;
      padding: 36px 28px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.45);
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: .04em;
      text-transform: uppercase;
      color: #60a5fa;
      background: rgba(59,130,246,0.12);
      border: 1px solid rgba(59,130,246,0.3);
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 12px;
    }
    h1 { margin: 0 0 8px; font-size: 28px; color: #f8fafc; }
    .subtitle { margin: 0 0 24px; color: #94a3b8; font-size: 15px; }
    h2 { margin: 28px 0 10px; font-size: 19px; color: #f1f5f9; border-bottom: 1px solid #1f2937; padding-bottom: 6px; }
    p, li { color: #cbd5e1; font-size: 15px; }
    ul, ol { padding-left: 20px; }
    li { margin-bottom: 6px; }
    a { color: #60a5fa; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .nav {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid #1f2937;
      font-size: 14px;
    }
    .en-box {
      margin-top: 32px;
      padding: 20px;
      border-radius: 10px;
      background: rgba(30, 41, 59, 0.7);
      border: 1px solid #334155;
    }
    .footer {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #1f2937;
      font-size: 13px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <main class="container">
    <nav class="nav">
      <a href="${BACKEND_URL}/privacidade">Política de Privacidade</a>
      <a href="${BACKEND_URL}/termos">Termos de Uso</a>
      <a href="${BACKEND_URL}/exclusao-de-dados">Exclusão de Dados</a>
      <a href="${FRONTEND_URL}">Acessar ${APP_NAME}</a>
    </nav>
    <span class="badge">${APP_NAME}</span>
    <h1>${title}</h1>
    <p class="subtitle">${subtitle}</p>
    ${bodyHtml}
    <div class="footer">
      <strong>${COMPANY_NAME}</strong> — ${APP_NAME}<br/>
      Contato / Contact: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a><br/>
      Última atualização / Last updated: Dezembro de 2026
    </div>
  </main>
</body>
</html>`;

const privacyHtml = renderLegalHtml(
  "Política de Privacidade",
  `Transparência no tratamento de dados pela ${COMPANY_NAME} (${APP_NAME}) em conformidade com a LGPD (Lei nº 13.709/2018) e as Políticas da Plataforma Meta.`,
  `
  <h2>1. Controladora e Contato</h2>
  <p>A <strong>${COMPANY_NAME}</strong> é a responsável pelo tratamento dos dados pessoais processados na plataforma <strong>${APP_NAME}</strong>. Dúvidas ou solicitações relacionadas à privacidade podem ser enviadas para <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>

  <h2>2. Dados Coletados via Meta (Facebook Messenger, Instagram e WhatsApp)</h2>
  <ul>
    <li><strong>Facebook Messenger:</strong> nome público do perfil, foto de perfil (quando disponível), identificador de usuário na Página (PSID), metadados da Página conectada e conteúdo das mensagens e mídias trocadas.</li>
    <li><strong>Instagram (Direct e Comentários):</strong> nome de usuário (@), nome de exibição, foto de perfil, identificador da conta profissional, mensagens diretas (Direct), comentários em publicações e mídias compartilhadas nas conversas.</li>
    <li><strong>WhatsApp Business API:</strong> número de telefone, nome de perfil e conteúdo das mensagens e anexos enviados para atendimento.</li>
  </ul>

  <h2>3. Finalidade do Uso dos Dados</h2>
  <p>Os dados recebidos são utilizados exclusivamente para:</p>
  <ul>
    <li>Exibir conversas em tickets de atendimento na plataforma ${APP_NAME} para a equipe autorizada;</li>
    <li>Manter o histórico de atendimento ao cliente e rotear conversas para filas e automações configuradas pela empresa;</li>
    <li>Responder mensagens dentro das janelas permitidas pela Meta e executar automações de comentários (respostas públicas ou privadas no Direct) autorizadas pelo administrador da conta;</li>
    <li>Opcionalmente, gerar respostas de atendimento assistidas por provedores de inteligência artificial configurados pela empresa controladora.</li>
  </ul>
  <p><strong>Não vendemos, alugamos ou compartilhamos dados pessoais</strong> obtidos via Facebook, Instagram ou WhatsApp com terceiros para fins publicitários.</p>

  <h2>4. Armazenamento, Compartilhamento e Segurança</h2>
  <p>As informações são armazenadas em infraestrutura de nuvem segura e criptografada em trânsito (HTTPS/TLS). Fornecedores de hospedagem e tecnologia atuam estritamente como operadores sob contrato. Os dados são mantidos apenas pelo tempo necessário para o cumprimento das finalidades de atendimento e obrigações legais.</p>

  <h2>5. Direitos do Titular (LGPD)</h2>
  <p>Nos termos da Lei Geral de Proteção de Dados (LGPD), você pode solicitar acesso, correção, portabilidade ou exclusão dos seus dados pessoais pelo e-mail <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Responderemos em até 15 dias e concluiremos exclusões válidas em até 30 dias. Veja também nossa <a href="${BACKEND_URL}/exclusao-de-dados">página de Instruções de Exclusão de Dados</a>.</p>

  <section class="en-box" lang="en">
    <h2>Privacy Policy Summary (English — Meta App Review)</h2>
    <p><strong>Data Controller:</strong> ${COMPANY_NAME}, operator of <strong>${APP_NAME}</strong> (contact: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>).</p>
    <p><strong>Facebook Messenger &amp; Instagram Data:</strong> When a business connects its Facebook Page or professional Instagram account to ${APP_NAME}, we receive only the authorized permissions data: Page/Instagram account basic profile (name, username, ID, profile picture), incoming and outgoing Messenger / Instagram Direct messages, post comments (when comment automation is enabled), and media shared in customer support conversations.</p>
    <p><strong>Purpose &amp; No Selling:</strong> Data is used strictly to create support tickets, display conversation history to human support agents, deliver agent replies back to Messenger/Instagram, and execute customer-configured workflows or AI support assistants. We do not sell user data or share it with third parties for advertising.</p>
    <p><strong>Retention &amp; Deletion:</strong> Data is retained only while needed for customer support operations or legal compliance. Users may request data access or deletion at any time via <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> or following <a href="${BACKEND_URL}/data-deletion">${BACKEND_URL}/exclusao-de-dados</a>.</p>
  </section>
  `
);

const termsHtml = renderLegalHtml(
  "Termos de Uso (Terms of Service)",
  `Condições de acesso e utilização da plataforma ${APP_NAME}, operada por ${COMPANY_NAME}.`,
  `
  <h2>1. Aceitação e Objeto</h2>
  <p>O <strong>${APP_NAME}</strong> é uma plataforma de atendimento multicanal, CRM e automação comercial mantida pela <strong>${COMPANY_NAME}</strong>. Ao acessar ou conectar canais oficiais (WhatsApp, Facebook Messenger e Instagram), o usuário e a empresa contratante concordam com estes Termos de Uso e com as Políticas da Plataforma Meta.</p>

  <h2>2. Responsabilidades do Usuário e da Empresa</h2>
  <ul>
    <li>Manter credenciais de acesso e tokens em sigilo e utilizar exclusivamente contas e Páginas sobre as quais possua autorização administrativa;</li>
    <li>Respeitar as políticas anti-spam e as janelas de envio da Meta (como a janela de 24 horas no Instagram Direct e no Messenger);</li>
    <li>Não utilizar o sistema para envio de mensagens não solicitadas em massa, conteúdo ilícito ou coleta indevida de dados sensíveis;</li>
    <li>Garantir base legal adequada (LGPD) para o atendimento de seus clientes finais.</li>
  </ul>

  <h2>3. Disponibilidade e Limitações</h2>
  <p>As integrações com canais Meta dependem da disponibilidade contínua das APIs oficiais da Meta Platforms, Inc., da validade das autorizações OAuth concedidas pelo administrador e do cumprimento das diretrizes da plataforma.</p>

  <h2>4. Contato</h2>
  <p>Para suporte ou esclarecimentos contratuais, entre em contato pelo e-mail <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>

  <section class="en-box" lang="en">
    <h2>Terms of Service Summary (English)</h2>
    <p><strong>${APP_NAME}</strong> is a customer support and CRM helpdesk operated by <strong>${COMPANY_NAME}</strong>. By connecting Facebook Pages, Instagram professional accounts, or WhatsApp Business numbers, authorized business administrators agree to comply with Meta Platform Terms, Developer Policies, and applicable data protection laws (including Brazil's LGPD), including strict adherence to messaging windows and prohibition of unsolicited bulk messaging.</p>
  </section>
  `
);

const deletionHtml = renderLegalHtml(
  "Instruções de Exclusão de Dados (Data Deletion)",
  `Como solicitar a remoção completa dos seus dados do Facebook Messenger, Instagram ou WhatsApp no ${APP_NAME}.`,
  `
  <h2>1. Solicitação por E-mail</h2>
  <p>Para solicitar a exclusão dos dados relacionados às suas conversas ou à sua conta integrada ao <strong>${APP_NAME}</strong> (${COMPANY_NAME}), envie um e-mail para <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> com:</p>
  <ul>
    <li><strong>Assunto:</strong> Exclusão de dados (ou Data deletion request)</li>
    <li><strong>Identificação:</strong> seu nome completo, e-mail de cadastro no CRM (se aplicável), nome do perfil no Facebook ou arroba (@) no Instagram.</li>
  </ul>
  <p>Confirmaremos o recebimento e concluiremos a exclusão ou anonimização dos dados (mensagens, comentários, histórico e tokens de acesso) em até <strong>30 dias</strong>, exceto quando a legislação exigir a guarda.</p>

  <h2>2. Revogação Imediata pelo Facebook ou Instagram</h2>
  <p>Você também pode revogar o acesso do aplicativo <strong>${APP_NAME}</strong> imediatamente nas suas próprias configurações da Meta:</p>
  <ol>
    <li><strong>No Facebook:</strong> acesse <em>Configurações e privacidade &gt; Configurações &gt; Integrações comerciais</em> (<a href="https://www.facebook.com/settings?tab=business_tools" target="_blank" rel="noopener noreferrer">facebook.com/settings?tab=business_tools</a>), localize <strong>${APP_NAME}</strong> e clique em <strong>Remover</strong>.</li>
    <li><strong>No Instagram:</strong> abra <em>Configurações e atividade &gt; Apps e sites</em> (<a href="https://www.instagram.com/accounts/manage_access/" target="_blank" rel="noopener noreferrer">instagram.com/accounts/manage_access</a>), selecione o aplicativo e toque em <strong>Remover</strong>.</li>
  </ol>

  <section class="en-box" lang="en">
    <h2>User Data Deletion Instructions (English)</h2>
    <p>To request deletion of your personal data, conversation history, comments, or connected account tokens stored in <strong>${APP_NAME}</strong> (${COMPANY_NAME}):</p>
    <ol>
      <li>Send an email to <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> with the subject <strong>"Data deletion request"</strong> and include your Facebook profile name or Instagram username (@).</li>
      <li>We will confirm receipt and permanently delete your messages, comments, and profile records from our CRM within <strong>30 days</strong>, unless retention is required by law.</li>
      <li>You may also revoke access at any time directly inside Facebook (<em>Settings &gt; Business Integrations</em>) or Instagram (<em>Settings and activity &gt; Apps and websites</em>).</li>
    </ol>
  </section>
  `
);

legalRoutes.get(["/privacidade", "/privacy", "/privacy-policy"], (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(200).send(privacyHtml);
});

legalRoutes.get(["/termos", "/terms", "/terms-of-service"], (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(200).send(termsHtml);
});

legalRoutes.get(
  ["/exclusao-de-dados", "/data-deletion", "/exclusao"],
  (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(deletionHtml);
  }
);

// Suporte ao Meta Data Deletion Callback (POST signed_request), caso configurado como callback URL.
legalRoutes.post(
  ["/exclusao-de-dados/callback", "/data-deletion/callback"],
  (_req: Request, res: Response) => {
    const confirmationCode = crypto.randomBytes(8).toString("hex");
    return res.status(200).json({
      url: `${BACKEND_URL}/exclusao-de-dados?code=${confirmationCode}`,
      confirmation_code: confirmationCode
    });
  }
);

export default legalRoutes;
