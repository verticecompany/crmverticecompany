import React, { useEffect, useState, useContext } from "react";
import { BrowserRouter, Switch, Redirect } from "react-router-dom";
import ResetPassword from "../pages/Login/ResetPassword";
import PrivateNotFoundFallback from "./PrivateNotFoundFallback";
import { ToastContainer } from "react-toastify";
import moment from "moment";

import LoggedInLayout from "../layout";
import Dashboard from "../pages/Dashboard/";
import TicketResponsiveContainer from "../pages/TicketResponsiveContainer";
import Signup from "../pages/Signup";
import Register from "../pages/Register";
import RegisterFreemium from "../pages/RegisterFreemium";
import RegisterWhiteLabel from "../pages/RegisterWhiteLabel";
import TesteGratis from "../pages/TesteGratis";
import RegisterTesteGratis from "../pages/RegisterTesteGratis";
import Login from "../pages/Login/";
import GoogleOAuthConnectPage from "../pages/Login/GoogleOAuthConnectPage";
import GoogleOAuthCallbackPage from "../pages/Login/GoogleOAuthCallbackPage";
import Connections from "../pages/Connections/";
import InstagramOAuthCallback from "../pages/Connections/InstagramOAuthCallback";
import InstagramOAuthStart from "../pages/Connections/InstagramOAuthStart";
import {
  PrivacyPolicyPage,
  TermsOfServicePage,
  DataDeletionPage,
} from "../pages/LegalPages";
import Settings from "../pages/SettingsCustom/";
import EstacaoVertice from "../pages/EstacaoVertice/";
import Financeiro from "../pages/Financeiro/";
import PlatformApiHub from "../pages/PlatformApiHub/";
import Users from "../pages/Users";
import Contacts from "../pages/Contacts/";
import ContactImportPage from "../pages/Contacts/import";
import ChatMoments from "../pages/Moments";
import Queues from "../pages/Queues/";
import Tags from "../pages/Tags/";
import MessagesAPI from "../pages/MessagesAPI/";
import Helps from "../pages/Helps/";
import ContactLists from "../pages/ContactLists/";
import ContactListItems from "../pages/ContactListItems/";
import Companies from "../pages/Companies/";
import Wallets from "../pages/Wallets/";
import QuickMessages from "../pages/QuickMessages/";
import { AuthProvider, AuthContext } from "../context/Auth/AuthContext";
import AppThemeRoot from "../layout/AppThemeRoot";
import I18nReactivityRoot from "../components/I18nReactivityRoot";
import GoogleTranslateBridge from "../components/GoogleTranslateBridge";
import { applyAppLanguage } from "../translate/i18n";
import { TicketsContextProvider } from "../context/Tickets/TicketsContext";
import { WhatsAppsProvider } from "../context/WhatsApp/WhatsAppsContext";
import { CampaignSendingProvider } from "../context/CampaignSendingContext";
import Route from "./Route";
import Schedules from "../pages/Schedules";
import Campaigns from "../pages/Campaigns";
import CampaignMetaTemplates from "../pages/CampaignMetaTemplates";
import CampaignsConfig from "../pages/CampaignsConfig";
import CampaignReport from "../pages/CampaignReport";
import Annoucements from "../pages/Annoucements";
import Chat from "../pages/Chat";
import Prompts from "../pages/Prompts";
import AllConnections from "../pages/AllConnections/";
import Reports from "../pages/Reports";
import RelatorioVendas from "../pages/RelatorioVendas";
import Subscription from "../pages/Subscription/";
import QueueIntegration from "../pages/QueueIntegration";
import Files from "../pages/Files/";
import ToDoList from "../pages/ToDoList/";
import Kanban from "../pages/Kanban";
import TagsKanban from "../pages/TagsKanban";
import BirthdaySettingsPage from "../pages/BirthdaySettings";
import CallHistoricals from "../pages/CallHistoricals";
import { FlowBuilderConfig } from "../pages/FlowBuilderConfig";
import FlowBuilder from "../pages/FlowBuilder";
import RegistroGratis from "../pages/RegistroGratis";
import AutomacaoInterna from "../pages/AutomacaoInterna";
import { isInternalAutomationUser } from "../hooks/useNavPermissions";
import FlowDefault from "../pages/FlowDefault";
import CampaignsPhrase from "../pages/CampaignsPhrase";
import Activities from "../pages/Activities/";
import AiBrain from "../pages/AiBrain";
// import Projects from "../pages/Projects/"; // Não apagado: /projects agora redireciona para Atividades (ver rota abaixo).
import LeadsSales from "../pages/LeadsSales/";
import Captacao from "../pages/Captacao/";
import ConversasPro from "../pages/ConversasPro/";
import PublicSurveyPage from "../pages/ConversasPro/PublicSurveyPage";
import CrmPro from "../pages/CrmPro/";
import PublicDocumentSignPage from "../pages/CrmPro/PublicDocumentSignPage";
import AgendamentosPro from "../pages/AgendamentosPro/";
import PublicBookingPage from "../pages/AgendamentosPro/PublicBookingPage";
import PublicAppointmentManagePage from "../pages/AgendamentosPro/PublicAppointmentManagePage";
import InstanciasPro from "../pages/InstanciasPro/";
import BillingWL from "../pages/BillingWL/";
import FinanceiroPro from "../pages/FinanceiroPro/";
import Plataforma from "../pages/Plataforma/";
import PublicEmbedWidgetPage from "../pages/Plataforma/PublicEmbedWidgetPage";
import PublicCaptureFormPage from "../pages/Captacao/PublicCaptureFormPage";
import PublicLandingPage from "../pages/Captacao/PublicLandingPage";
import Inventory from "../pages/Inventory/";
import FilesPage from "../pages/FilesPage/";
import EmailPage from "../pages/EmailPage/";
import WhatsappDashboard from "../pages/WhatsappDashboard/";
import LeadsConvertidos from "../pages/LeadsConvertidos/";

const RoutesContent = () => {
  const [showCampaigns, setShowCampaigns] = useState(false);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    const cshow = localStorage.getItem("cshow");
    if (cshow !== undefined) {
      setShowCampaigns(true);
    }
  }, []);

  useEffect(() => {
    if (user?.language) {
      applyAppLanguage(user.language);
    }
  }, [user?.language]);

  // Verificar se a empresa está vencida
  const isCompanyExpired = () => {
    if (process.env.NODE_ENV !== "production") {
      return false;
    }
    if (!user || !user.company || user.company.id === 1) {
      return false; // Empresa ID 1 nunca expira
    }

    const dueDate = user.company.dueDate;
    if (!dueDate) return false;

    // Comparar apenas as datas (sem horas) para permitir acesso até 23h59 do dia do vencimento
    const hojeInicio = moment().startOf('day');
    const vencimentoInicio = moment(dueDate).startOf('day');
    
    // Empresa está vencida apenas após o dia do vencimento
    return hojeInicio.isAfter(vencimentoInicio, 'day');
  };

  const FinanceiroGuard = (props) => {
    const allowed = user?.email?.toLowerCase() === "admin@admin.com";
    return allowed ? <Financeiro {...props} /> : <Redirect to="/" />;
  };

  const InternalAutomationGuard = (props) =>
    isInternalAutomationUser(user) ? <AutomacaoInterna {...props} /> : <Redirect to="/" />;

  const RegistroGratisGuard = (props) =>
    isInternalAutomationUser(user) ? <RegistroGratis {...props} /> : <Redirect to="/" />;

  const PlatformApiGuard = (props) => {
    const sub = user?.subscription;
    const company = user?.company;
    const isFreeTrial =
      sub?.isFreeTrial ||
      sub?.accountType === "FREE_TRIAL" ||
      company?.accountType === "FREE_TRIAL" ||
      company?.recurrence === "free_trial";
    return isFreeTrial ? <Redirect to="/connections" /> : <PlatformApiHub {...props} />;
  };

  return (
    <TicketsContextProvider>
      <Switch>
        <Route exact path="/login" component={Login} title="Login" />
        <Route exact path="/reset-password" component={ResetPassword} title="Redefinir senha" allowWhenAuth />
        <Route exact path="/login/google/oauth/start" component={GoogleOAuthConnectPage} title="Login Google" allowWhenAuth />
        <Route exact path="/login/google-oauth/callback" component={GoogleOAuthCallbackPage} title="Login Google" allowWhenAuth />
        <Route
          exact
          path="/connections/instagram-oauth-start"
          component={InstagramOAuthStart}
          title="Instagram OAuth Start"
          allowWhenAuth
        />
        <Route
          exact
          path="/connections/instagram-oauth"
          component={InstagramOAuthCallback}
          title="Instagram OAuth"
          allowWhenAuth
        />
        <Route exact path="/signup" component={Signup} title="Cadastro" allowWhenAuth />
        <Route exact path="/register" component={Register} title="Registrar" allowWhenAuth />
        <Route exact path="/cadastro-gratis" component={RegisterFreemium} title="Nova organização — cadastro grátis" allowWhenAuth />
        <Route exact path="/teste-gratis" component={TesteGratis} title="Teste grátis" allowWhenAuth />
        <Route exact path="/register/teste-gratis" component={RegisterTesteGratis} title="Cadastro teste grátis" allowWhenAuth />
        <Route exact path="/white-label" component={RegisterWhiteLabel} title="White Label" allowWhenAuth />
        <Route exact path="/privacidade" component={PrivacyPolicyPage} title="Política de Privacidade" allowWhenAuth />
        <Route exact path="/privacy" component={PrivacyPolicyPage} title="Privacy Policy" allowWhenAuth />
        <Route exact path="/termos" component={TermsOfServicePage} title="Termos de Uso" allowWhenAuth />
        <Route exact path="/terms" component={TermsOfServicePage} title="Terms of Service" allowWhenAuth />
        <Route exact path="/exclusao-de-dados" component={DataDeletionPage} title="Exclusão de Dados" allowWhenAuth />
        <Route exact path="/data-deletion" component={DataDeletionPage} title="Data Deletion" allowWhenAuth />
        <Route exact path="/f/:slug" component={PublicCaptureFormPage} title="Formulário" allowWhenAuth />
        <Route exact path="/lp/:slug" component={PublicLandingPage} title="Página de Captura" allowWhenAuth />
        <Route exact path="/avaliacao/:token" component={PublicSurveyPage} title="Pesquisa de Satisfação" allowWhenAuth />
        <Route exact path="/documento/:token" component={PublicDocumentSignPage} title="Documento e Assinatura" allowWhenAuth />
        <Route exact path="/agenda/:slug" component={PublicBookingPage} title="Agendamento Online" allowWhenAuth />
        <Route exact path="/agendamento/:token" component={PublicAppointmentManagePage} title="Gerenciar Agendamento" allowWhenAuth />
        <Route exact path="/embed/widget/:key" component={PublicEmbedWidgetPage} title="Widget Atendimento" allowWhenAuth />
        <Route exact path="/embed/inbox/:key" component={PublicEmbedWidgetPage} title="Inbox Embed" allowWhenAuth />
        <WhatsAppsProvider>
          <CampaignSendingProvider>
          <LoggedInLayout hideMenu={isCompanyExpired()}>
                <Route
                  exact
                  path="/financeiro"
                  component={FinanceiroGuard}
                  isPrivate
                  title="Financeiro"
                />

                <Route
                  exact
                  path="/platform-api"
                  component={PlatformApiGuard}
                  isPrivate
                  title="API & MCP"
                />

                <Route
                  exact
                  path="/financeiro-aberto"
                  component={Financeiro}
                  isPrivate
                  title="Financeiro"
                />

                <Route
                  exact
                  path="/companies"
                  component={Companies}
                  isPrivate
                  title="Empresas"
                />
                <Route
                  exact
                  path="/birthday-settings"
                  component={BirthdaySettingsPage}
                  isPrivate
                  title="Configurações de Aniversário"
                />
                <Route exact path="/" component={Dashboard} isPrivate title="Dashboard" />
                <Route exact path="/call-historicals" component={CallHistoricals} isPrivate title="Histórico de Chamadas" />
                <Route
                  exact
                  path="/tickets/:ticketId?"
                  component={TicketResponsiveContainer}
                  isPrivate
                  title="Atendimentos"
                />
                <Route
                  path="/connections"
                  component={Connections}
                  isPrivate
                  title="Conexões"
                />
                <Route
                  exact
                  path="/quick-messages"
                  component={QuickMessages}
                  isPrivate
                  title="Disparos Automáticos"
                />
                <Route exact path="/todolist" component={ToDoList} isPrivate title="Tarefas" />
                <Route
                  exact
                  path="/schedules"
                  component={Schedules}
                  isPrivate
                  title="Agendamentos"
                />
                <Route exact path="/tags" component={Tags} isPrivate title="Etiquetas" />
                <Route exact path="/contacts" component={Contacts} isPrivate title="Contatos" />
                <Route
                  exact
                  path="/contacts/import"
                  component={ContactImportPage}
                  isPrivate
                  title="Importar Contatos"
                />
                <Route exact path="/wallets" component={Wallets} isPrivate title="Carteiras" />
                <Route exact path="/helps" component={Helps} isPrivate title="Ajuda" />
                <Route exact path="/users" component={Users} isPrivate title="Usuários" />
                <Route
                  exact
                  path="/api"
                  component={MessagesAPI}
                  isPrivate
                  title="API"
                />
                <Route
                  exact
                  path="/settings"
                  component={Settings}
                  isPrivate
                  title="Configurações"
                />
                <Route
                  exact
                  path="/estacao-vertice"
                  component={EstacaoVertice}
                  isPrivate
                  title="Estação Vértice"
                />
                <Route exact path="/queues" component={Queues} isPrivate title="Filas e Chatbot" />
                <Route exact path="/reports" component={Reports} isPrivate title="Relatórios" />
                <Route
                  exact
                  path="/relatorio-vendas"
                  component={RelatorioVendas}
                  isPrivate
                  title="Relatório de Vendas"
                />
                <Route
                  exact
                  path="/integrations"
                  component={QueueIntegration}
                  isPrivate
                  title="Integrações"
                />
                <Route
                  exact
                  path="/queue-integration"
                  component={QueueIntegration}
                  isPrivate
                  title="Integrações de Filas"
                />
                <Route
                  exact
                  path="/announcements"
                  component={Annoucements}
                  isPrivate
                  title="Avisos"
                />
                <Route exact path="/chats/:id?" component={Chat} isPrivate title="Chats Internos" />
                <Route exact path="/files" component={Files} isPrivate title="Lista de Arquivos" />
                <Route
                  exact
                  path="/moments"
                  component={ChatMoments}
                  isPrivate
                  title="Chat Moments"
                />
                <Route exact path="/Kanban" component={Kanban} isPrivate title="Kanban" />
                <Route
                  exact
                  path="/TagsKanban"
                  component={TagsKanban}
                  isPrivate
                  title="Kanban de Tags"
                />
                {/* Sem `exact`: filhos em pages/Prompts/index.js tratam /prompts/create e /prompts/create/:id */}
                <Route path="/prompts" component={Prompts} isPrivate title="Prompts" />
                <Route
                  exact
                  path="/allConnections"
                  component={AllConnections}
                  isPrivate
                  title="Todas Conexões"
                />

                <Route
                  exact
                  path="/phrase-lists"
                  component={CampaignsPhrase}
                  isPrivate
                  title="Frases de Campanha"
                />
                <Route
                  exact
                  path="/flowbuilders"
                  component={FlowBuilder}
                  isPrivate
                  title="Flow Builder"
                />
                <Route
                  exact
                  path="/flowbuilder/:id?"
                  component={FlowBuilderConfig}
                  isPrivate
                  title="Configuração de Fluxo"
                />
                <Route
                  exact
                  path="/registro-gratis"
                  component={RegistroGratisGuard}
                  isPrivate
                  title="Tabela Registro Grátis"
                />
                <Route
                  exact
                  path="/automacao-interna"
                  component={InternalAutomationGuard}
                  isPrivate
                  title="Automação Interna"
                />
                <Route exact path="/brain-ai" component={AiBrain} isPrivate title="Brain.AI" />
                
                <Route exact path="/activities" component={Activities} isPrivate title="Atividades" />
                <Route exact path="/whatsapp-dashboard" component={WhatsappDashboard} isPrivate title="Dashboard WhatsApp" />
                <Route exact path="/leads-convertidos" component={LeadsConvertidos} isPrivate title="Leads Convertidos" />
                {/* Projetos e Atividades são a mesma coisa (decisão de 06/12/2026):
                    /projects passa a levar para Atividades. Nenhum dado de
                    Projetos foi apagado — a página e a rota antigas continuam
                    no código, só deixaram de ser o destino padrão. */}
                <Route exact path="/projects" render={() => <Redirect to="/activities" />} />
                <Route exact path="/leads-sales" component={LeadsSales} isPrivate title="Leads e Vendas" />
                <Route path="/captacao" component={Captacao} isPrivate title="Captação" />
                <Route path="/conversas-pro" component={ConversasPro} isPrivate title="Conversas Pro" />
                <Route path="/crm-pro" component={CrmPro} isPrivate title="CRM Pro" />
                <Route path="/agendamentos-pro" component={AgendamentosPro} isPrivate title="Agendamentos Pro" />
                <Route path="/instancias-pro" component={InstanciasPro} isPrivate title="Instâncias Pro" />
                <Route path="/billing-wl" component={BillingWL} isPrivate title="Billing White-Label" />
                <Route path="/financeiro-pro" component={FinanceiroPro} isPrivate title="Financeiro Operacional" />
                <Route path="/plataforma" component={Plataforma} isPrivate title="Plataforma" />
                <Route exact path="/inventory" component={Inventory} isPrivate title="Inventários" />
                <Route exact path="/arquivos" component={FilesPage} isPrivate title="Arquivos" />
                <Route exact path="/email" component={EmailPage} isPrivate title="Email" />

                {showCampaigns && (
                  <>
                    <Route
                      exact
                      path="/contact-lists"
                      component={ContactLists}
                      isPrivate
                      title="Listas de Contatos"
                    />
                    <Route
                      exact
                      path="/contact-lists/:contactListId/contacts"
                      component={ContactListItems}
                      isPrivate
                      title="Contatos da Lista"
                    />
                    <Route
                      exact
                      path="/campaigns"
                      component={Campaigns}
                      isPrivate
                      title="Campanhas"
                    />
                    <Route
                      exact
                      path="/campaign-meta-templates"
                      component={CampaignMetaTemplates}
                      isPrivate
                      title="Templates Meta (API Oficial)"
                    />
                    <Route
                      exact
                      path="/campaign/:campaignId/report"
                      component={CampaignReport}
                      isPrivate
                      title="Relatório de Campanha"
                    />
                    <Route
                      exact
                      path="/campaigns-config"
                      component={CampaignsConfig}
                      isPrivate
                      title="Configuração de Campanhas"
                    />
                  </>
                )}
                <PrivateNotFoundFallback />
              </LoggedInLayout>
          </CampaignSendingProvider>
            </WhatsAppsProvider>
          </Switch>
          <ToastContainer position="top-center" autoClose={3000} />
        </TicketsContextProvider>
  );
};

const Routes = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <I18nReactivityRoot>
          <AppThemeRoot>
            <GoogleTranslateBridge />
            <RoutesContent />
          </AppThemeRoot>
        </I18nReactivityRoot>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default Routes;
