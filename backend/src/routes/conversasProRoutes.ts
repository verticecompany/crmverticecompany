import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as ConversasProController from "../controllers/ConversasProController";

const conversasProRoutes = Router();

// Public satisfaction survey endpoints
conversasProRoutes.get("/conversas-pro/public/surveys/:token", ConversasProController.getPublicSurvey);
conversasProRoutes.post("/conversas-pro/public/surveys/:token/submit", ConversasProController.submitPublicSurvey);

// Presence & concurrency
conversasProRoutes.get("/conversas-pro/presence", isAuth, ConversasProController.getPresence);
conversasProRoutes.put("/conversas-pro/presence", isAuth, ConversasProController.updateMyPresence);
conversasProRoutes.get("/conversas-pro/journey", isAuth, ConversasProController.getJourneyReport);

// Operational panel, 24h window & supervision
conversasProRoutes.get("/conversas-pro/panel", isAuth, ConversasProController.getOperationalPanel);
conversasProRoutes.get("/conversas-pro/templates/official", isAuth, ConversasProController.getOfficialTemplates);
conversasProRoutes.post("/conversas-pro/tickets/:ticketId/extend-24h", isAuth, ConversasProController.extend24hWindow);
conversasProRoutes.put("/conversas-pro/tickets/:ticketId/priority", isAuth, ConversasProController.updateTicketPriority);
conversasProRoutes.post("/conversas-pro/tickets/:ticketId/analyze-sentiment", isAuth, ConversasProController.analyzeSentiment);

conversasProRoutes.get("/conversas-pro/supervision", isAuth, ConversasProController.getSupervision);
conversasProRoutes.get("/conversas-pro/sla-policies", isAuth, ConversasProController.listSlaPolicies);
conversasProRoutes.post("/conversas-pro/sla-policies", isAuth, ConversasProController.saveSlaPolicy);
conversasProRoutes.put("/conversas-pro/sla-policies/:id", isAuth, ConversasProController.saveSlaPolicy);
conversasProRoutes.delete("/conversas-pro/sla-policies/:id", isAuth, ConversasProController.deleteSlaPolicy);

// Calls supervision
conversasProRoutes.get("/conversas-pro/calls", isAuth, ConversasProController.listCalls);
conversasProRoutes.post("/conversas-pro/calls/:id/transcribe", isAuth, ConversasProController.transcribeCall);

// Satisfaction surveys
conversasProRoutes.get("/conversas-pro/surveys", isAuth, ConversasProController.listSurveys);
conversasProRoutes.post("/conversas-pro/surveys", isAuth, ConversasProController.saveSurvey);
conversasProRoutes.put("/conversas-pro/surveys/:id", isAuth, ConversasProController.saveSurvey);
conversasProRoutes.delete("/conversas-pro/surveys/:id", isAuth, ConversasProController.deleteSurvey);
conversasProRoutes.get("/conversas-pro/surveys/results", isAuth, ConversasProController.getSurveyResults);

// History, Contact Panel & Kanban
conversasProRoutes.get("/conversas-pro/history", isAuth, ConversasProController.searchHistory);
conversasProRoutes.get("/conversas-pro/contact-panel/:ticketId", isAuth, ConversasProController.getContactPanel);
conversasProRoutes.put("/conversas-pro/contacts/:contactId/ai-memory", isAuth, ConversasProController.updateContactAiMemory);

conversasProRoutes.get("/conversas-pro/kanban", isAuth, ConversasProController.fetchKanbanBoard);
conversasProRoutes.put("/conversas-pro/kanban/config", isAuth, ConversasProController.updateKanbanConfig);
conversasProRoutes.put("/conversas-pro/kanban/:ticketId/move", isAuth, ConversasProController.moveKanbanCard);

// Composer helpers
conversasProRoutes.post("/conversas-pro/composer/:ticketId/location", isAuth, ConversasProController.sendComposerLocation);
conversasProRoutes.post("/conversas-pro/composer/:ticketId/schedule", isAuth, ConversasProController.scheduleComposerMessage);
conversasProRoutes.post("/conversas-pro/composer/:ticketId/mention", isAuth, ConversasProController.createMentionNote);

// Permissions & Audit
conversasProRoutes.get("/conversas-pro/permissions", isAuth, ConversasProController.getPermissions);
conversasProRoutes.put("/conversas-pro/permissions", isAuth, ConversasProController.updatePermissions);
conversasProRoutes.get("/conversas-pro/audit-logs", isAuth, ConversasProController.getAuditLogs);

export default conversasProRoutes;
