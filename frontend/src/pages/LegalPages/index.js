import React from "react";
import { Link as RouterLink } from "react-router-dom";

const COMPANY_NAME = "Vértice Company";
const APP_NAME = "Vértice Company CRM";
const CONTACT_EMAIL = "comercialverticecompany@gmail.com";

const containerStyle = {
  minHeight: "100vh",
  height: "100vh",
  overflowY: "auto",
  backgroundColor: "#0b1120",
  color: "#e2e8f0",
  fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  padding: "32px 16px",
  lineHeight: 1.65,
};

const cardStyle = {
  maxWidth: 860,
  margin: "0 auto",
  backgroundColor: "#111827",
  border: "1px solid #1f2937",
  borderRadius: 14,
  padding: "36px 28px",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)",
};

const navStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: 14,
  marginBottom: 24,
  paddingBottom: 16,
  borderBottom: "1px solid #1f2937",
  fontSize: 14,
};

const linkStyle = {
  color: "#60a5fa",
  textDecoration: "none",
};

const badgeStyle = {
  display: "inline-block",
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: "#60a5fa",
  backgroundColor: "rgba(59, 130, 246, 0.12)",
  border: "1px solid rgba(59, 130, 246, 0.3)",
  padding: "4px 10px",
  borderRadius: 999,
  marginBottom: 12,
};

const sectionHeadingStyle = {
  margin: "28px 0 10px",
  fontSize: 19,
  color: "#f1f5f9",
  borderBottom: "1px solid #1f2937",
  paddingBottom: 6,
};

const enBoxStyle = {
  marginTop: 32,
  padding: 20,
  borderRadius: 10,
  backgroundColor: "rgba(30, 41, 59, 0.7)",
  border: "1px solid #334155",
};

const footerStyle = {
  marginTop: 32,
  paddingTop: 16,
  borderTop: "1px solid #1f2937",
  fontSize: 13,
  color: "#94a3b8",
};

const LegalShell = ({ title, subtitle, children }) => (
  <div style={containerStyle}>
    <main style={cardStyle}>
      <nav style={navStyle}>
        <RouterLink to="/privacidade" style={linkStyle}>Política de Privacidade</RouterLink>
        <RouterLink to="/termos" style={linkStyle}>Termos de Uso</RouterLink>
        <RouterLink to="/exclusao-de-dados" style={linkStyle}>Exclusão de Dados</RouterLink>
        <RouterLink to="/login" style={linkStyle}>Acessar {APP_NAME}</RouterLink>
      </nav>
      <span style={badgeStyle}>{APP_NAME}</span>
      <h1 style={{ margin: "0 0 8px", fontSize: 28, color: "#f8fafc" }}>{title}</h1>
      <p style={{ margin: "0 0 24px", color: "#94a3b8", fontSize: 15 }}>{subtitle}</p>
      {children}
      <div style={footerStyle}>
        <strong>{COMPANY_NAME}</strong> — {APP_NAME}
        <br />
        Contato / Contact:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
          {CONTACT_EMAIL}
        </a>
        <br />
        Última atualização / Last updated: Dezembro de 2026
      </div>
    </main>
  </div>
);

export const PrivacyPolicyPage = () => (
  <LegalShell
    title="Política de Privacidade"
    subtitle={`Transparência no tratamento de dados pela ${COMPANY_NAME} (${APP_NAME}) em conformidade com a LGPD (Lei nº 13.709/2018) e as Políticas da Plataforma Meta.`}
  >
    <h2 style={sectionHeadingStyle}>1. Controladora e Contato</h2>
    <p>
      A <strong>{COMPANY_NAME}</strong> é a responsável pelo tratamento dos dados pessoais processados na
      plataforma <strong>{APP_NAME}</strong>. Dúvidas ou solicitações relacionadas à privacidade podem ser
      enviadas para{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
        {CONTACT_EMAIL}
      </a>
      .
    </p>

    <h2 style={sectionHeadingStyle}>2. Dados Coletados via Meta (Facebook Messenger, Instagram e WhatsApp)</h2>
    <ul>
      <li>
        <strong>Facebook Messenger:</strong> nome público do perfil, foto de perfil (quando disponível),
        identificador de usuário na Página (PSID), metadados da Página conectada e conteúdo das mensagens e
        mídias trocadas.
      </li>
      <li>
        <strong>Instagram (Direct e Comentários):</strong> nome de usuário (@), nome de exibição, foto de
        perfil, identificador da conta profissional, mensagens diretas (Direct), comentários em publicações e
        mídias compartilhadas nas conversas.
      </li>
      <li>
        <strong>WhatsApp Business API:</strong> número de telefone, nome de perfil e conteúdo das mensagens e
        anexos enviados para atendimento.
      </li>
    </ul>

    <h2 style={sectionHeadingStyle}>3. Finalidade do Uso dos Dados</h2>
    <p>Os dados recebidos são utilizados exclusivamente para:</p>
    <ul>
      <li>Exibir conversas em tickets de atendimento no {APP_NAME} para a equipe autorizada;</li>
      <li>Manter o histórico de atendimento e encaminhar conversas para filas e automações configuradas;</li>
      <li>
        Responder mensagens dentro das janelas permitidas pela Meta e executar automações de comentários
        (respostas públicas ou privadas no Direct) autorizadas pelo administrador da conta;
      </li>
      <li>
        Opcionalmente, gerar respostas assistidas por provedores de inteligência artificial configurados pela
        empresa controladora.
      </li>
    </ul>
    <p>
      <strong>Não vendemos, alugamos ou compartilhamos dados pessoais</strong> obtidos via Facebook, Instagram
      ou WhatsApp com terceiros para fins publicitários.
    </p>

    <h2 style={sectionHeadingStyle}>4. Armazenamento, Compartilhamento e Direitos (LGPD)</h2>
    <p>
      As informações são armazenadas em infraestrutura de nuvem segura com criptografia em trânsito
      (HTTPS/TLS) pelo tempo necessário para o atendimento e cumprimento de obrigações legais. Nos termos da
      LGPD, você pode solicitar acesso, correção ou exclusão dos seus dados pelo e-mail{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
        {CONTACT_EMAIL}
      </a>{" "}
      (resposta em até 15 dias e exclusão em até 30 dias).
    </p>

    <section style={enBoxStyle} lang="en">
      <h2 style={{ ...sectionHeadingStyle, marginTop: 0 }}>
        Privacy Policy Summary (English — Meta App Review)
      </h2>
      <p>
        <strong>Data Controller:</strong> {COMPANY_NAME}, operator of <strong>{APP_NAME}</strong> (contact:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
          {CONTACT_EMAIL}
        </a>
        ).
      </p>
      <p>
        <strong>Facebook Messenger &amp; Instagram Data:</strong> When a business connects its Facebook Page or
        professional Instagram account to {APP_NAME}, we receive only authorized permissions data: basic profile
        information (name, username, ID, profile picture), incoming and outgoing Messenger / Instagram Direct
        messages, post comments (when enabled), and shared media. Data is used exclusively for customer support
        ticketing, agent replies, and configured support automations. We never sell user data.
      </p>
      <p>
        <strong>Deletion Requests:</strong> Users can request deletion at any time at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
          {CONTACT_EMAIL}
        </a>{" "}
        or via <RouterLink to="/exclusao-de-dados" style={linkStyle}>/exclusao-de-dados</RouterLink>.
      </p>
    </section>
  </LegalShell>
);

export const TermsOfServicePage = () => (
  <LegalShell
    title="Termos de Uso (Terms of Service)"
    subtitle={`Condições de acesso e utilização da plataforma ${APP_NAME}, operada por ${COMPANY_NAME}.`}
  >
    <h2 style={sectionHeadingStyle}>1. Aceitação e Objeto</h2>
    <p>
      O <strong>{APP_NAME}</strong> é uma plataforma de atendimento multicanal, CRM e automação comercial
      mantida pela <strong>{COMPANY_NAME}</strong>. Ao acessar ou conectar canais oficiais (WhatsApp, Facebook
      Messenger e Instagram), o usuário e a empresa concordam com estes Termos e com as Políticas da Meta.
    </p>

    <h2 style={sectionHeadingStyle}>2. Responsabilidades</h2>
    <ul>
      <li>Manter credenciais e tokens em sigilo e conectar apenas Páginas e contas autorizadas;</li>
      <li>Respeitar as janelas de envio (24 horas) e políticas anti-spam da Meta;</li>
      <li>Não enviar mensagens não solicitadas em massa nem solicitar dados sensíveis sem base legal (LGPD).</li>
    </ul>

    <section style={enBoxStyle} lang="en">
      <h2 style={{ ...sectionHeadingStyle, marginTop: 0 }}>Terms of Service Summary (English)</h2>
      <p>
        <strong>{APP_NAME}</strong> is a customer support helpdesk operated by <strong>{COMPANY_NAME}</strong>.
        Authorized business administrators connecting Facebook Pages, Instagram professional accounts, or WhatsApp
        Business numbers agree to comply with Meta Platform Terms, Developer Policies, and applicable data
        protection laws (LGPD).
      </p>
    </section>
  </LegalShell>
);

export const DataDeletionPage = () => (
  <LegalShell
    title="Instruções de Exclusão de Dados (Data Deletion)"
    subtitle={`Como solicitar a remoção completa dos seus dados do Facebook Messenger, Instagram ou WhatsApp no ${APP_NAME}.`}
  >
    <h2 style={sectionHeadingStyle}>1. Solicitação por E-mail</h2>
    <p>
      Para solicitar a exclusão dos dados relacionados às suas conversas ou à sua conta integrada ao{" "}
      <strong>{APP_NAME}</strong> ({COMPANY_NAME}), envie um e-mail para{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
        {CONTACT_EMAIL}
      </a>{" "}
      informando:
    </p>
    <ul>
      <li>
        <strong>Assunto:</strong> Exclusão de dados (ou Data deletion request)
      </li>
      <li>
        <strong>Identificação:</strong> seu nome completo, perfil no Facebook ou arroba (@) no Instagram.
      </li>
    </ul>
    <p>
      Confirmaremos o recebimento e concluiremos a exclusão dos dados (mensagens, comentários, histórico e
      tokens) em até <strong>30 dias</strong>, exceto quando houver obrigação legal de guarda.
    </p>

    <h2 style={sectionHeadingStyle}>2. Revogação Direta no Facebook ou Instagram</h2>
    <ol>
      <li>
        <strong>Facebook:</strong>{" "}
        <a
          href="https://www.facebook.com/settings?tab=business_tools"
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          Configurações &gt; Integrações comerciais
        </a>{" "}
        &gt; selecione <strong>{APP_NAME}</strong> &gt; <strong>Remover</strong>.
      </li>
      <li>
        <strong>Instagram:</strong>{" "}
        <a
          href="https://www.instagram.com/accounts/manage_access/"
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          Configurações e atividade &gt; Apps e sites
        </a>{" "}
        &gt; selecione o aplicativo &gt; <strong>Remover</strong>.
      </li>
    </ol>

    <section style={enBoxStyle} lang="en">
      <h2 style={{ ...sectionHeadingStyle, marginTop: 0 }}>User Data Deletion Instructions (English)</h2>
      <p>
        To request deletion of your personal data, messages, comments, or connected account tokens stored in{" "}
        <strong>{APP_NAME}</strong> ({COMPANY_NAME}), send an email to{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={linkStyle}>
          {CONTACT_EMAIL}
        </a>{" "}
        with subject <strong>"Data deletion request"</strong> and your Facebook profile name or Instagram
        username (@). We will delete your data within <strong>30 days</strong>. You can also revoke access
        immediately in Facebook Business Integrations or Instagram Apps &amp; Websites settings.
      </p>
    </section>
  </LegalShell>
);
