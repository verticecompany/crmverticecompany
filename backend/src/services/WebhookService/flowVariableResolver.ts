import Ticket from "../../models/Ticket";

declare global {
  namespace NodeJS {
    interface Global {
      flowVariables: Record<string, any>;
    }
  }
}

if (!global.flowVariables) {
  global.flowVariables = {};
}

export interface FlowVariableContext {
  ticket?: Ticket | null;
  dataWebhook?: any;
  details?: any;
  dataNoWebhook?: {
    nome?: string;
    numero?: string;
    email?: string;
  };
  extra?: Record<string, any>;
}

export const getPersistedFlowVariables = (
  ticket?: Ticket | null,
  dataWebhook?: any
): Record<string, any> => {
  const fromTicket =
    ticket?.dataWebhook &&
    typeof ticket.dataWebhook === "object" &&
    ticket.dataWebhook.flowVariables &&
    typeof ticket.dataWebhook.flowVariables === "object"
      ? ticket.dataWebhook.flowVariables
      : {};
  const fromParam =
    dataWebhook &&
    typeof dataWebhook === "object" &&
    dataWebhook.flowVariables &&
    typeof dataWebhook.flowVariables === "object"
      ? dataWebhook.flowVariables
      : {};
  return { ...fromParam, ...fromTicket };
};

export const hydrateTicketFlowVariables = (
  ticket?: Ticket | null,
  dataWebhook?: any
): Record<string, any> => {
  global.flowVariables = global.flowVariables || {};
  const persisted = getPersistedFlowVariables(ticket, dataWebhook);
  const ticketId = ticket?.id;
  for (const [k, v] of Object.entries(persisted)) {
    if (v !== undefined) {
      global.flowVariables[k] = v;
      if (ticketId) {
        global.flowVariables[`${ticketId}_${k}`] = v;
      }
    }
  }
  return persisted;
};

export const getTicketFlowVariable = (
  name: string,
  ctx?: FlowVariableContext
): any => {
  if (!name) return undefined;
  global.flowVariables = global.flowVariables || {};
  const ticket = ctx?.ticket;
  const ticketId = ticket?.id;

  if (ctx?.extra && Object.prototype.hasOwnProperty.call(ctx.extra, name)) {
    return ctx.extra[name];
  }

  const persisted = getPersistedFlowVariables(ticket, ctx?.dataWebhook);
  if (Object.prototype.hasOwnProperty.call(persisted, name)) {
    return persisted[name];
  }

  if (ticketId) {
    const ticketSpecific = global.flowVariables[`${ticketId}_${name}`];
    if (ticketSpecific !== undefined && ticketSpecific !== null) {
      return ticketSpecific;
    }
  }

  if (Object.prototype.hasOwnProperty.call(global.flowVariables, name)) {
    return global.flowVariables[name];
  }

  if (name === "contact.name" || name === "nome") {
    return ctx?.dataNoWebhook?.nome ?? ticket?.contact?.name;
  }
  if (name === "contact.number" || name === "numero" || name === "phone") {
    return ctx?.dataNoWebhook?.numero ?? ticket?.contact?.number;
  }
  if (name === "contact.email" || name === "email") {
    return ctx?.dataNoWebhook?.email ?? ticket?.contact?.email;
  }
  if (name === "ticket.id") {
    return ticket?.id;
  }
  if (name === "department.name" || name === "queue.name") {
    return ticket?.queue?.name || "";
  }

  return undefined;
};

export const setTicketFlowVariable = async (
  ticket: Ticket | null | undefined,
  name: string,
  value: any,
  persistToDb: boolean = true
): Promise<void> => {
  if (!name) return;
  global.flowVariables = global.flowVariables || {};
  global.flowVariables[name] = value;

  if (ticket?.id) {
    global.flowVariables[`${ticket.id}_${name}`] = value;
  }

  if (persistToDb && ticket) {
    const currentDataWebhook =
      ticket.dataWebhook && typeof ticket.dataWebhook === "object"
        ? ticket.dataWebhook
        : {};
    const currentVars =
      currentDataWebhook.flowVariables &&
      typeof currentDataWebhook.flowVariables === "object"
        ? currentDataWebhook.flowVariables
        : {};
    const nextDataWebhook = {
      ...currentDataWebhook,
      flowVariables: {
        ...currentVars,
        [name]: value
      }
    };
    await ticket.update({ dataWebhook: nextDataWebhook });
  }
};

export const setTicketFlowVariablesBulk = async (
  ticket: Ticket | null | undefined,
  entries: Record<string, any>
): Promise<void> => {
  global.flowVariables = global.flowVariables || {};
  const cleanEntries: Record<string, any> = {};
  for (const [k, v] of Object.entries(entries)) {
    if (!k) continue;
    cleanEntries[k] = v;
    global.flowVariables[k] = v;
    if (ticket?.id) {
      global.flowVariables[`${ticket.id}_${k}`] = v;
    }
  }
  if (ticket && Object.keys(cleanEntries).length > 0) {
    const currentDataWebhook =
      ticket.dataWebhook && typeof ticket.dataWebhook === "object"
        ? ticket.dataWebhook
        : {};
    const currentVars =
      currentDataWebhook.flowVariables &&
      typeof currentDataWebhook.flowVariables === "object"
        ? currentDataWebhook.flowVariables
        : {};
    await ticket.update({
      dataWebhook: {
        ...currentDataWebhook,
        flowVariables: {
          ...currentVars,
          ...cleanEntries
        }
      }
    });
  }
};

const formatValue = (val: any): string => {
  if (val === undefined || val === null) return "";
  return typeof val === "object" ? JSON.stringify(val) : String(val);
};

/**
 * Resolve placeholders no padrão `${var}`, `{{var}}` e `{nome}`/`{numero}`/`{email}`.
 */
export const resolveFlowTemplate = (
  text: string,
  ctx?: FlowVariableContext,
  options?: { emptyMissingMustache?: boolean }
): string => {
  if (!text || typeof text !== "string") return text ? String(text) : "";

  let output = text;

  output = output.replace(/\$\{([^}]+)\}/g, (match, rawName) => {
    const name = String(rawName || "").trim();
    const val = getTicketFlowVariable(name, ctx);
    return val !== undefined ? formatValue(val) : match;
  });

  output = output.replace(/\{\{([^}]+)\}\}/g, (match, rawName) => {
    const name = String(rawName || "").trim();
    const val = getTicketFlowVariable(name, ctx);
    if (val !== undefined) return formatValue(val);
    return options?.emptyMissingMustache ? "" : match;
  });

  if (ctx?.dataNoWebhook) {
    if (ctx.dataNoWebhook.nome) {
      output = output.replace(/\{+nome\}+/g, ctx.dataNoWebhook.nome);
    }
    if (ctx.dataNoWebhook.numero) {
      output = output.replace(/\{+numero\}+/g, ctx.dataNoWebhook.numero);
    }
    if (ctx.dataNoWebhook.email) {
      output = output.replace(/\{+email\}+/g, ctx.dataNoWebhook.email);
    }
  }

  return output;
};
