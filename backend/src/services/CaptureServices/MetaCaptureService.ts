import axios from "axios";
import { Op } from "sequelize";
import MetaPageConnection from "../../models/MetaPageConnection";
import MetaLeadForm from "../../models/MetaLeadForm";
import MetaLeadMapping from "../../models/MetaLeadMapping";
import CaptureSubmission from "../../models/CaptureSubmission";
import LeadSale from "../../models/LeadSale";
import Whatsapp from "../../models/Whatsapp";
import { processCapturedLead } from "./CaptureProcessingService";
import logger from "../../utils/logger";

export const REQUIRED_META_LEAD_PERMISSIONS = [
  "leads_retrieval",
  "pages_manage_metadata",
  "pages_read_engagement",
  "pages_show_list"
];

function inferTargetField(metaFieldName: string): string {
  const n = String(metaFieldName || "").toLowerCase();
  if (n.includes("email")) return "contact.email";
  if (n.includes("phone") || n.includes("whatsapp") || n.includes("celular") || n.includes("telefone")) {
    return "contact.number";
  }
  if (n === "full_name" || n === "first_name" || n.includes("nome") || n === "name") {
    return "contact.name";
  }
  if (n.includes("company") || n.includes("empresa")) return "lead.companyName";
  return "custom";
}

export async function connectMetaPageConnection(params: {
  companyId: number;
  pageId: string;
  pageName?: string;
  instagramAccountId?: string | null;
  accessToken: string;
  adAccountId?: string | null;
  adAccountName?: string | null;
  pixelId?: string | null;
  pixelName?: string | null;
  capiAccessToken?: string | null;
}): Promise<MetaPageConnection> {
  let resolvedName = params.pageName || `Página ${params.pageId}`;
  let permissions = [...REQUIRED_META_LEAD_PERMISSIONS];
  let status = "connected";

  if (params.accessToken) {
    try {
      const pageRes = await axios.get(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(params.pageId)}`,
        {
          params: {
            fields: "id,name,instagram_business_account",
            access_token: params.accessToken
          },
          timeout: 10000
        }
      );
      if (pageRes.data?.name) resolvedName = pageRes.data.name;
      if (!params.instagramAccountId && pageRes.data?.instagram_business_account?.id) {
        params.instagramAccountId = String(pageRes.data.instagram_business_account.id);
      }

      await axios.post(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(params.pageId)}/subscribed_apps`,
        null,
        {
          params: {
            subscribed_fields: "leadgen",
            access_token: params.accessToken
          },
          timeout: 10000
        }
      ).catch(() => {});
    } catch (err: any) {
      logger.warn("[MetaCapture] Falha ao validar/inscrever página na Graph API", {
        pageId: params.pageId,
        error: err?.response?.data?.error?.message || err?.message
      });
    }
  }

  const existing = await MetaPageConnection.findOne({
    where: { companyId: params.companyId, pageId: String(params.pageId) }
  });

  if (existing) {
    await existing.update({
      pageName: resolvedName,
      instagramAccountId: params.instagramAccountId ?? existing.instagramAccountId,
      accessToken: params.accessToken || existing.accessToken,
      adAccountId: params.adAccountId !== undefined ? params.adAccountId : existing.adAccountId,
      adAccountName: params.adAccountName !== undefined ? params.adAccountName : existing.adAccountName,
      pixelId: params.pixelId !== undefined ? params.pixelId : existing.pixelId,
      pixelName: params.pixelName !== undefined ? params.pixelName : existing.pixelName,
      capiAccessToken:
        params.capiAccessToken !== undefined ? params.capiAccessToken : existing.capiAccessToken,
      permissions,
      status,
      lastSyncedAt: new Date()
    });
    return existing;
  }

  return MetaPageConnection.create({
    companyId: params.companyId,
    pageId: String(params.pageId),
    pageName: resolvedName,
    instagramAccountId: params.instagramAccountId || null,
    accessToken: params.accessToken || null,
    adAccountId: params.adAccountId || null,
    adAccountName: params.adAccountName || null,
    pixelId: params.pixelId || null,
    pixelName: params.pixelName || null,
    capiAccessToken: params.capiAccessToken || null,
    permissions,
    status,
    lastSyncedAt: new Date()
  } as any);
}

export async function importExistingFacebookConnections(
  companyId: number
): Promise<MetaPageConnection[]> {
  const whats = await Whatsapp.findAll({
    where: {
      companyId,
      channel: { [Op.in]: ["facebook", "instagram"] }
    }
  });

  const imported: MetaPageConnection[] = [];
  for (const w of whats) {
    const pageId = String(w.facebookPageUserId || "").trim();
    const token = String(w.facebookUserToken || w.tokenMeta || "").trim();
    if (!pageId || !token) continue;
    const conn = await connectMetaPageConnection({
      companyId,
      pageId,
      pageName: w.name || `Página ${pageId}`,
      accessToken: token
    });
    imported.push(conn);
  }
  return imported;
}

export async function syncMetaPageLeadForms(
  companyId: number,
  pageConnectionId: number
): Promise<MetaLeadForm[]> {
  const conn = await MetaPageConnection.findOne({
    where: { id: pageConnectionId, companyId }
  });
  if (!conn) throw new Error("Conexão de página Meta não encontrada.");
  if (!conn.accessToken) throw new Error("Token de acesso da página não configurado.");

  const { data } = await axios.get(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(conn.pageId)}/leadgen_forms`,
    {
      params: {
        fields: "id,name,status,leads_count,questions",
        limit: 50,
        access_token: conn.accessToken
      },
      timeout: 12000
    }
  );

  const remoteForms = Array.isArray(data?.data) ? data.data : [];
  const results: MetaLeadForm[] = [];

  for (const rf of remoteForms) {
    const metaFormId = String(rf.id);
    let local = await MetaLeadForm.findOne({
      where: { companyId, pageConnectionId: conn.id, metaFormId }
    });
    if (!local) {
      local = await MetaLeadForm.create({
        companyId,
        pageConnectionId: conn.id,
        metaFormId,
        name: rf.name || `Formulário ${metaFormId}`,
        status: rf.status || "ACTIVE",
        autoSync: true,
        leadsCount: Number(rf.leads_count || 0),
        origin: `Meta Ads - ${conn.pageName}`,
        stageKey: "novo",
        distributionMode: "fixed",
        fireCapiLead: true
      } as any);
    } else {
      await local.update({
        name: rf.name || local.name,
        status: rf.status || local.status,
        leadsCount: Number(rf.leads_count ?? local.leadsCount)
      });
    }

    const questions = Array.isArray(rf.questions) ? rf.questions : [];
    for (const q of questions) {
      const key = String(q.key || q.type || q.label || "").trim();
      if (!key) continue;
      const existingMap = await MetaLeadMapping.findOne({
        where: { companyId, metaLeadFormId: local.id, metaFieldName: key }
      });
      if (!existingMap) {
        await MetaLeadMapping.create({
          companyId,
          metaLeadFormId: local.id,
          metaFieldName: key,
          metaFieldLabel: q.label || key,
          targetField: inferTargetField(key),
          customFieldName: inferTargetField(key) === "custom" ? q.label || key : null
        } as any);
      }
    }

    results.push(local);
  }

  await conn.update({ lastSyncedAt: new Date(), status: "connected" });
  return results;
}

function mapLeadDataFields(
  fieldData: Array<{ name: string; values?: string[] }>,
  mappings: MetaLeadMapping[]
) {
  let name = "";
  let email = "";
  let phone = "";
  let companyName = "";
  let value: number | null = null;
  const customFields: Array<{ name: string; value: string }> = [];
  const rawObj: Record<string, any> = {};

  for (const item of fieldData || []) {
    const key = String(item.name || "").trim();
    const val = Array.isArray(item.values) ? String(item.values[0] || "").trim() : "";
    rawObj[key] = val;

    const rule = mappings.find(
      (m) => String(m.metaFieldName || "").toLowerCase() === key.toLowerCase()
    );
    const target = rule ? rule.targetField : inferTargetField(key);

    if (target === "contact.name") name = val || name;
    else if (target === "contact.email") email = val || email;
    else if (target === "contact.number") phone = val || phone;
    else if (target === "lead.companyName") companyName = val || companyName;
    else if (target === "lead.value") {
      value = Number(val.replace(/[^\d.,-]/g, "").replace(",", ".")) || 0;
    } else if (val) {
      customFields.push({
        name: rule?.customFieldName || rule?.metaFieldLabel || key,
        value: val
      });
    }
  }

  return { name, email, phone, companyName, value, customFields, rawObj };
}

export async function processMetaLeadRecord(params: {
  companyId: number;
  pageConn: MetaPageConnection;
  form: MetaLeadForm;
  mappings: MetaLeadMapping[];
  lead: {
    id: string;
    field_data?: Array<{ name: string; values?: string[] }>;
    created_time?: string;
    campaign_name?: string;
    ad_name?: string;
  };
}): Promise<CaptureSubmission> {
  const { form, pageConn, mappings, lead } = params;
  const mapped = mapLeadDataFields(lead.field_data || [], mappings);

  return processCapturedLead({
    companyId: params.companyId,
    sourceType: "lead_ads",
    metaLeadFormId: form.id,
    metaLeadgenId: String(lead.id),
    name: mapped.name,
    email: mapped.email,
    phone: mapped.phone,
    companyName: mapped.companyName,
    value: mapped.value,
    rawPayload: {
      ...mapped.rawObj,
      campaign_name: lead.campaign_name || null,
      ad_name: lead.ad_name || null,
      created_time: lead.created_time || null
    },
    customFields: mapped.customFields,
    origin: form.origin || `Meta Ads - ${pageConn.pageName}`,
    pipelineId: form.pipelineId,
    stageKey: form.stageKey || "novo",
    tagNames: form.tagNames || [],
    distributionMode: form.distributionMode,
    responsibleUserId: form.responsibleUserId,
    queueId: form.queueId,
    roundRobinUserIds: form.roundRobinUserIds,
    roundRobinCursor: form.roundRobinCursor,
    advanceRoundRobinCursor: async (nextCursor) => {
      await form.update({ roundRobinCursor: nextCursor });
    },
    whatsappId: form.whatsappId,
    flowId: form.flowId,
    welcomeMessage: form.welcomeMessage,
    welcomeTemplateName: form.welcomeTemplateName,
    fireCapiLead: form.fireCapiLead,
    capiPixelId: pageConn.pixelId || undefined,
    utmSource: "meta_lead_ads",
    utmCampaign: lead.campaign_name || form.name,
    utmContent: lead.ad_name || null
  });
}

export async function handleMetaLeadgenWebhook(
  pageId: string,
  changeValue: { leadgen_id?: string; form_id?: string }
): Promise<void> {
  const leadgenId = String(changeValue?.leadgen_id || "").trim();
  const metaFormId = String(changeValue?.form_id || "").trim();
  if (!leadgenId) return;

  const conns = await MetaPageConnection.findAll({
    where: { pageId: String(pageId) }
  });

  for (const conn of conns) {
    if (!conn.accessToken) continue;

    let form = metaFormId
      ? await MetaLeadForm.findOne({
          where: { companyId: conn.companyId, pageConnectionId: conn.id, metaFormId }
        })
      : null;

    if (!form) {
      await syncMetaPageLeadForms(conn.companyId, conn.id).catch(() => []);
      if (metaFormId) {
        form = await MetaLeadForm.findOne({
          where: { companyId: conn.companyId, pageConnectionId: conn.id, metaFormId }
        });
      }
    }

    if (!form || !form.autoSync) continue;

    const mappings = await MetaLeadMapping.findAll({
      where: { companyId: conn.companyId, metaLeadFormId: form.id }
    });

    try {
      const { data } = await axios.get(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(leadgenId)}`,
        {
          params: {
            fields: "id,created_time,field_data,form_id,ad_name,campaign_name",
            access_token: conn.accessToken
          },
          timeout: 12000
        }
      );
      await processMetaLeadRecord({
        companyId: conn.companyId,
        pageConn: conn,
        form,
        mappings,
        lead: data
      });
    } catch (err: any) {
      logger.error("[MetaLeadgen] Falha ao processar leadgen", {
        companyId: conn.companyId,
        leadgenId,
        error: err?.response?.data?.error?.message || err?.message
      });
      await CaptureSubmission.create({
        companyId: conn.companyId,
        sourceType: "lead_ads",
        metaLeadFormId: form.id,
        metaLeadgenId: leadgenId,
        status: "error",
        errorMessage: err?.response?.data?.error?.message || err?.message
      } as any);
    }
  }
}

export async function importRetroactiveMetaLeads(params: {
  companyId: number;
  metaLeadFormId: number;
  since?: string;
  until?: string;
}): Promise<{ imported: number; duplicated: number; errors: number }> {
  const form = await MetaLeadForm.findOne({
    where: { id: params.metaLeadFormId, companyId: params.companyId },
    include: [MetaPageConnection, MetaLeadMapping]
  });
  if (!form || !form.pageConnection?.accessToken) {
    throw new Error("Formulário Meta ou token de página não encontrado.");
  }

  const filtering: any[] = [];
  if (params.since) {
    const ts = Math.floor(new Date(params.since).getTime() / 1000);
    if (Number.isFinite(ts)) filtering.push({ field: "time_created", operator: "GREATER_THAN", value: ts - 1 });
  }
  if (params.until) {
    const ts = Math.floor(new Date(params.until).getTime() / 1000);
    if (Number.isFinite(ts)) filtering.push({ field: "time_created", operator: "LESS_THAN", value: ts + 86400 });
  }

  const { data } = await axios.get(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(form.metaFormId)}/leads`,
    {
      params: {
        fields: "id,created_time,field_data,ad_name,campaign_name",
        limit: 100,
        ...(filtering.length ? { filtering: JSON.stringify(filtering) } : {}),
        access_token: form.pageConnection.accessToken
      },
      timeout: 15000
    }
  );

  const leads = Array.isArray(data?.data) ? data.data : [];
  let imported = 0;
  let duplicated = 0;
  let errors = 0;

  for (const lead of leads) {
    const existing = await CaptureSubmission.findOne({
      where: { companyId: params.companyId, metaLeadgenId: String(lead.id) }
    });
    if (existing) {
      duplicated++;
      continue;
    }

    const res = await processMetaLeadRecord({
      companyId: params.companyId,
      pageConn: form.pageConnection,
      form,
      mappings: form.mappings || [],
      lead
    });
    if (res.status === "error") errors++;
    else if (res.deduplicated) duplicated++;
    else imported++;
  }

  await form.update({ lastImportedAt: new Date() });
  return { imported, duplicated, errors };
}

export async function getPaidTrafficDashboard(
  companyId: number,
  params?: { since?: string; until?: string }
) {
  const conns = await MetaPageConnection.findAll({ where: { companyId } });
  const adConns = conns.filter((c) => Boolean(c.adAccountId && c.accessToken));

  const campaignsMap = new Map<
    string,
    {
      campaignName: string;
      spend: number;
      impressions: number;
      clicks: number;
      leads: number;
      qualified: number;
      sales: number;
      revenue: number;
    }
  >();

  for (const c of adConns) {
    try {
      const actId = c.adAccountId!.startsWith("act_") ? c.adAccountId! : `act_${c.adAccountId!}`;
      const timeRange =
        params?.since && params?.until
          ? JSON.stringify({ since: params.since, until: params.until })
          : undefined;
      const { data } = await axios.get(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(actId)}/insights`,
        {
          params: {
            level: "campaign",
            fields: "campaign_id,campaign_name,spend,impressions,clicks",
            limit: 100,
            ...(timeRange ? { time_range: timeRange } : { date_preset: "last_30d" }),
            access_token: c.accessToken
          },
          timeout: 12000
        }
      );
      for (const row of data?.data || []) {
        const key = String(row.campaign_name || row.campaign_id || "Campanha Meta");
        const prev = campaignsMap.get(key) || {
          campaignName: key,
          spend: 0,
          impressions: 0,
          clicks: 0,
          leads: 0,
          qualified: 0,
          sales: 0,
          revenue: 0
        };
        prev.spend += Number(row.spend || 0);
        prev.impressions += Number(row.impressions || 0);
        prev.clicks += Number(row.clicks || 0);
        campaignsMap.set(key, prev);
      }
    } catch (err: any) {
      logger.warn("[TrafficDashboard] Insights Meta falhou", {
        adAccountId: c.adAccountId,
        error: err?.response?.data?.error?.message || err?.message
      });
    }
  }

  const submissions = await CaptureSubmission.findAll({
    where: {
      companyId,
      status: { [Op.in]: ["created", "duplicate", "disqualified"] }
    },
    limit: 2000,
    order: [["createdAt", "DESC"]]
  });

  const leadSales = await LeadSale.findAll({
    where: { companyId },
    limit: 2000
  });
  const saleById = new Map<number, LeadSale>();
  for (const ls of leadSales) saleById.set(ls.id, ls);

  for (const sub of submissions) {
    const campaignKey = String(sub.utmCampaign || sub.payload?.campaign_name || "Orgânico / Sem UTM");
    const entry = campaignsMap.get(campaignKey) || {
      campaignName: campaignKey,
      spend: 0,
      impressions: 0,
      clicks: 0,
      leads: 0,
      qualified: 0,
      sales: 0,
      revenue: 0
    };
    entry.leads += 1;
    if (sub.qualified) entry.qualified += 1;
    if (sub.leadSaleId) {
      const ls = saleById.get(sub.leadSaleId);
      if (ls && /(ganho|won|fechado|venda|vendido)/i.test(String(ls.status || ""))) {
        entry.sales += 1;
        entry.revenue += Number(ls.value || 0);
      }
    }
    campaignsMap.set(campaignKey, entry);
  }

  const campaigns = Array.from(campaignsMap.values()).map((row) => ({
    ...row,
    cpl: row.leads > 0 ? Number((row.spend / row.leads).toFixed(2)) : 0
  }));

  const totals = campaigns.reduce(
    (acc, r) => {
      acc.spend += r.spend;
      acc.leads += r.leads;
      acc.qualified += r.qualified;
      acc.sales += r.sales;
      acc.revenue += r.revenue;
      return acc;
    },
    { spend: 0, leads: 0, qualified: 0, sales: 0, revenue: 0 }
  );

  return {
    adAccountsConnected: adConns.length,
    totals: {
      ...totals,
      cpl: totals.leads > 0 ? Number((totals.spend / totals.leads).toFixed(2)) : 0
    },
    campaigns
  };
}
