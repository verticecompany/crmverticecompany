import crypto from "crypto";
import CrmDocumentTemplate from "../../models/CrmDocumentTemplate";
import CrmDocument from "../../models/CrmDocument";
import LeadSale from "../../models/LeadSale";
import Contact from "../../models/Contact";
import Inventory from "../../models/Inventory";
import User from "../../models/User";
import Ticket from "../../models/Ticket";
import Whatsapp from "../../models/Whatsapp";
import GetDefaultWhatsApp from "../../helpers/GetDefaultWhatsApp";
import FindOrCreateTicketService from "../TicketServices/FindOrCreateTicketService";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import { SendMail } from "../../helpers/SendMail";

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildItemsTableHtml(items: any[]): string {
  if (!Array.isArray(items) || items.length === 0) return "<p>Sem itens vinculados.</p>";
  const rows = items
    .map(
      (it) =>
        `<tr>
          <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(it.name)} ${
          it.sku ? `<small>(SKU: ${escapeHtml(it.sku)})</small>` : ""
        }</td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${Number(it.quantity || 1)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">R$ ${Number(
            it.unitPrice || 0
          ).toFixed(2)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;"><strong>R$ ${Number(
            it.subtotal || 0
          ).toFixed(2)}</strong></td>
        </tr>`
    )
    .join("");

  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
    <thead>
      <tr style="background:#f1f5f9;">
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Item / Serviço</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">Qtd</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">Unitário</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export async function createProposalDocument(params: {
  companyId: number;
  createdById?: number | null;
  templateId?: number | null;
  leadSaleId?: number | null;
  contactId?: number | null;
  title?: string;
  docType?: "proposal" | "contract";
  customBody?: string;
  items?: Array<{ inventoryId?: number; name?: string; quantity?: number; unitPrice?: number }>;
}): Promise<CrmDocument> {
  const lead = params.leadSaleId
    ? await LeadSale.findOne({
        where: { id: params.leadSaleId, companyId: params.companyId },
        include: [
          { model: Contact, as: "contact" },
          { model: User, as: "responsible", attributes: ["id", "name", "email"] }
        ]
      })
    : null;

  const contact =
    lead?.contact ||
    (params.contactId
      ? await Contact.findOne({ where: { id: params.contactId, companyId: params.companyId } })
      : null);

  const template = params.templateId
    ? await CrmDocumentTemplate.findOne({
        where: { id: params.templateId, companyId: params.companyId }
      })
    : null;

  // Build normalized itemized list from explicit items OR Inventory lookup OR LeadSale.products
  const rawItems =
    Array.isArray(params.items) && params.items.length > 0
      ? params.items
      : Array.isArray(lead?.products)
      ? lead!.products
      : [];

  const resolvedItems: any[] = [];
  for (const it of rawItems) {
    const inv = it.inventoryId
      ? await Inventory.findOne({ where: { id: Number(it.inventoryId), companyId: params.companyId } })
      : null;
    const qty = Math.max(1, Number(it.quantity || 1));
    const unitPrice = Number(it.unitPrice ?? inv?.price ?? 0);
    resolvedItems.push({
      inventoryId: inv?.id || it.inventoryId || null,
      name: it.name || inv?.name || "Produto / Serviço",
      sku: inv?.sku || it.sku || "",
      quantity: qty,
      unitPrice,
      costPrice: inv?.costPrice != null ? Number(inv.costPrice) : undefined,
      recurrence: (inv as any)?.billingRecurrence || "one_time",
      subtotal: Math.round(qty * unitPrice * 100) / 100
    });
  }

  const totalValue =
    resolvedItems.length > 0
      ? resolvedItems.reduce((acc, it) => acc + Number(it.subtotal || 0), 0)
      : Number(lead?.value || 0);

  const vars: Record<string, string> = {
    cliente: contact?.name || lead?.name || "Cliente",
    nome: contact?.name || lead?.name || "Cliente",
    empresa: lead?.companyName || "",
    email: contact?.email || lead?.email || "",
    telefone: contact?.number || lead?.phone || "",
    valor: `R$ ${Number(totalValue).toFixed(2)}`,
    responsavel: lead?.responsible?.name || "Equipe Comercial",
    data: new Date().toLocaleDateString("pt-BR"),
    itens: buildItemsTableHtml(resolvedItems)
  };

  const baseBody =
    params.customBody ||
    template?.bodyContent ||
    `<h2>Proposta Comercial — {{cliente}}</h2>
<p>Prezado(a) <strong>{{cliente}}</strong>, apresentamos os itens abaixo preparados em {{data}}:</p>
{{itens}}
<p><strong>Investimento Total: {{valor}}</strong></p>
<p>Atenciosamente,<br/>{{responsavel}}</p>`;

  const renderedBody = baseBody.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_m, key) => {
    return vars[key] !== undefined ? vars[key] : "";
  });

  const footer = template?.footerText
    ? `<hr/><p style="font-size:12px;color:#64748b;">${escapeHtml(template.footerText)}</p>`
    : "";

  const renderedHtml = `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a;">${renderedBody}${footer}</div>`;
  const signToken = crypto.randomBytes(18).toString("hex");

  const doc = await CrmDocument.create({
    companyId: params.companyId,
    templateId: template?.id || null,
    leadSaleId: lead?.id || null,
    contactId: contact?.id || null,
    createdById: params.createdById || null,
    title: params.title || `${template?.name || "Proposta"} — ${vars.cliente}`,
    docType: params.docType || (template?.docType as any) || "proposal",
    renderedHtml,
    items: resolvedItems,
    totalValue,
    status: "draft",
    signToken
  } as any);

  if (lead && resolvedItems.length > 0) {
    await lead.update({
      products: resolvedItems,
      value: Math.round(totalValue)
    } as any).catch(() => {});
  }

  return doc;
}

export async function sendDocumentForSignature(params: {
  companyId: number;
  documentId: number;
  channels?: string[];
  recipientEmail?: string;
}): Promise<{ document: CrmDocument; signUrl: string }> {
  const doc = await CrmDocument.findOne({
    where: { id: params.documentId, companyId: params.companyId },
    include: [
      { model: Contact, as: "contact" },
      { model: LeadSale, as: "leadSale" }
    ]
  });
  if (!doc) throw new Error("Documento não encontrado.");

  const frontendBase = String(process.env.FRONTEND_URL || "").replace(/\/+$/, "");
  const signUrl = `${frontendBase}/documento/${doc.signToken}`;

  const channels = Array.isArray(params.channels) && params.channels.length ? params.channels : ["whatsapp"];

  if (channels.includes("whatsapp") && doc.contact) {
    try {
      let ticket = await Ticket.findOne({
        where: { companyId: params.companyId, contactId: doc.contact.id },
        order: [["updatedAt", "DESC"]]
      });
      const whatsapp =
        (ticket?.whatsappId ? await Whatsapp.findByPk(ticket.whatsappId) : null) ||
        (await GetDefaultWhatsApp(params.companyId).catch(() => null));
      if (whatsapp) {
        if (!ticket) {
          ticket = await FindOrCreateTicketService(
            doc.contact,
            whatsapp,
            0,
            params.companyId,
            null,
            null,
            undefined,
            whatsapp.channel || "whatsapp"
          );
        }
        const msg = `Olá *${doc.contact.name || "Cliente"}*! Segue seu documento *${doc.title}* para visualização e assinatura eletrônica:\n${signUrl}`;
        if (whatsapp.channel === "whatsapp") {
          await SendWhatsAppMessage({ body: msg, ticket });
        } else if (whatsapp.channel === "whatsapp_oficial") {
          await SendWhatsAppOficialMessage({
            body: msg,
            ticket,
            quotedMsg: null,
            type: "text",
            media: null
          });
        }
      }
    } catch {
      /* non-blocking channel delivery */
    }
  }

  const targetEmail = params.recipientEmail || doc.contact?.email || doc.leadSale?.email;
  if (channels.includes("email") && targetEmail && targetEmail.includes("@")) {
    await SendMail({
      to: targetEmail,
      subject: `${doc.title} — Assinatura Eletrônica`,
      text: `Acesse o link para revisar e assinar: ${signUrl}`,
      html: `<p>Olá!</p><p>Acesse o link abaixo para revisar e assinar <strong>${escapeHtml(
        doc.title
      )}</strong>:</p><p><a href="${signUrl}">${signUrl}</a></p>`
    }).catch(() => {});
  }

  await doc.update({
    status: doc.status === "signed" ? "signed" : "sent",
    sentAt: doc.sentAt || new Date()
  });

  return { document: doc, signUrl };
}

export async function signPublicDocumentByToken(params: {
  token: string;
  signerName: string;
  signerDocument?: string;
  signerEmail?: string;
  signatureDataUrl?: string;
  signerIp?: string;
}): Promise<CrmDocument> {
  const doc = await CrmDocument.findOne({ where: { signToken: params.token } });
  if (!doc) throw new Error("Documento não encontrado.");
  if (doc.status === "signed") return doc;

  const cleanName = String(params.signerName || "").trim();
  if (!cleanName) throw new Error("Nome completo do assinante é obrigatório.");

  await doc.update({
    status: "signed",
    signerName: cleanName,
    signerDocument: params.signerDocument || null,
    signerEmail: params.signerEmail || null,
    signatureDataUrl: params.signatureDataUrl || null,
    signerIp: params.signerIp || null,
    signedAt: new Date()
  });

  return doc;
}
