import AppError from "../../errors/AppError";
import Setting from "../../models/Setting";
import PlatformCustomField from "../../models/PlatformCustomField";
import PlatformCustomRole from "../../models/PlatformCustomRole";
import PlatformDepartment from "../../models/PlatformDepartment";

const CF_VALUES_KEY_PREFIX = "platform_cf_values_";
const PERMISSION_LOGS_KEY = "platform_permission_audit_logs";

export async function listCustomFields(companyId: number, entityType?: string) {
  const where: any = { companyId };
  if (entityType && entityType !== "all") where.entityType = entityType;
  return PlatformCustomField.findAll({
    where,
    order: [["entityType", "ASC"], ["label", "ASC"]]
  });
}

export async function saveCustomField(params: {
  companyId: number;
  id?: number;
  data: any;
}) {
  const d = params.data || {};
  if (params.id) {
    const existing = await PlatformCustomField.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!existing) throw new AppError("Campo personalizado não encontrado.", 404);
    await existing.update(d);
    return existing;
  }

  const label = String(d.label || "").trim();
  const fieldKey = String(d.fieldKey || label)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!label || !fieldKey) throw new AppError("Nome/chave do campo personalizado é obrigatório.", 400);

  return PlatformCustomField.create({
    companyId: params.companyId,
    entityType: ["contact", "opportunity", "tenant"].includes(d.entityType) ? d.entityType : "contact",
    fieldKey,
    label,
    fieldType: d.fieldType || "text",
    options: Array.isArray(d.options) ? d.options : [],
    isRequired: Boolean(d.isRequired),
    usableInFilters: d.usableInFilters !== false,
    usableInAutomations: d.usableInAutomations !== false,
    isActive: d.isActive !== false
  } as any);
}

export async function validateAndSaveEntityCustomValues(params: {
  companyId: number;
  entityType: "contact" | "opportunity" | "tenant";
  entityId: number;
  values: Record<string, any>;
}) {
  const fields = await PlatformCustomField.findAll({
    where: { companyId: params.companyId, entityType: params.entityType, isActive: true }
  });

  for (const f of fields) {
    if (f.isRequired) {
      const v = params.values?.[f.fieldKey];
      if (v === undefined || v === null || String(v).trim() === "") {
        throw new AppError(`Campo personalizado obrigatório não preenchido: ${f.label}`, 400);
      }
    }
  }

  const key = `${CF_VALUES_KEY_PREFIX}${params.entityType}_${params.entityId}`;
  const row = await Setting.findOne({ where: { companyId: params.companyId, key } });
  let current: Record<string, any> = {};
  try {
    if (row?.value) current = JSON.parse(row.value);
  } catch {
    current = {};
  }
  const merged = { ...current, ...(params.values || {}) };
  if (row) await row.update({ value: JSON.stringify(merged) });
  else await Setting.create({ companyId: params.companyId, key, value: JSON.stringify(merged) } as any);
  return merged;
}

export async function getEntityCustomValues(params: {
  companyId: number;
  entityType: "contact" | "opportunity" | "tenant";
  entityId: number;
}) {
  const key = `${CF_VALUES_KEY_PREFIX}${params.entityType}_${params.entityId}`;
  const row = await Setting.findOne({ where: { companyId: params.companyId, key } });
  if (!row?.value) return {};
  try {
    return JSON.parse(row.value);
  } catch {
    return {};
  }
}

export async function listCustomRolesAndAudit(companyId: number) {
  const [roles, auditRow] = await Promise.all([
    PlatformCustomRole.findAll({ where: { companyId }, order: [["id", "ASC"]] }),
    Setting.findOne({ where: { companyId, key: PERMISSION_LOGS_KEY } })
  ]);
  let permissionLogs: any[] = [];
  if (auditRow?.value) {
    try {
      const parsed = JSON.parse(auditRow.value);
      if (Array.isArray(parsed)) permissionLogs = parsed;
    } catch {
      permissionLogs = [];
    }
  }
  return { roles, permissionLogs };
}

/**
 * Papéis customizados com matriz módulo × ação, exigência de confirmação explícita
 * e log comparativo ANTES vs DEPOIS antes de salvar.
 */
export async function saveCustomRoleWithConfirmation(params: {
  companyId: number;
  changedByUserId: number;
  id?: number;
  name: string;
  description?: string;
  matrix: Record<string, any>;
  confirmed: boolean;
}) {
  if (params.confirmed !== true) {
    throw new AppError(
      "Confirmação obrigatória antes de salvar alterações na matriz de permissões (confirmed: true).",
      400
    );
  }

  let beforeMatrix: Record<string, any> = {};
  let role: PlatformCustomRole;

  if (params.id) {
    const existing = await PlatformCustomRole.findOne({
      where: { id: params.id, companyId: params.companyId }
    });
    if (!existing) throw new AppError("Papel customizado não encontrado.", 404);
    beforeMatrix = JSON.parse(JSON.stringify(existing.matrix || {}));
    await existing.update({
      name: String(params.name || existing.name).trim(),
      description: params.description ?? existing.description,
      matrix: params.matrix || existing.matrix
    });
    role = existing;
  } else {
    if (!String(params.name || "").trim()) {
      throw new AppError("Nome do papel customizado é obrigatório.", 400);
    }
    role = await PlatformCustomRole.create({
      companyId: params.companyId,
      name: String(params.name).trim(),
      description: params.description || "",
      matrix: params.matrix || {}
    } as any);
  }

  const auditRow = await Setting.findOne({
    where: { companyId: params.companyId, key: PERMISSION_LOGS_KEY }
  });
  let logs: any[] = [];
  if (auditRow?.value) {
    try {
      const parsed = JSON.parse(auditRow.value);
      if (Array.isArray(parsed)) logs = parsed;
    } catch {
      logs = [];
    }
  }
  logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    roleId: role.id,
    roleName: role.name,
    changedByUserId: params.changedByUserId,
    before: beforeMatrix,
    after: role.matrix
  });
  const trimmed = logs.slice(0, 150);
  if (auditRow) await auditRow.update({ value: JSON.stringify(trimmed) });
  else await Setting.create({ companyId: params.companyId, key: PERMISSION_LOGS_KEY, value: JSON.stringify(trimmed) } as any);

  return role;
}

export async function listDepartments(companyId: number) {
  return PlatformDepartment.findAll({
    where: { companyId },
    order: [["name", "ASC"]]
  });
}

export async function saveDepartment(params: {
  companyId: number;
  id?: number;
  data: any;
}) {
  const d = params.data || {};
  if (params.id) {
    const row = await PlatformDepartment.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!row) throw new AppError("Departamento não encontrado.", 404);
    await row.update(d);
    return row;
  }
  if (!String(d.name || "").trim()) throw new AppError("Nome do departamento é obrigatório.", 400);
  return PlatformDepartment.create({
    companyId: params.companyId,
    queueId: d.queueId ? Number(d.queueId) : null,
    name: String(d.name).trim(),
    teamName: d.teamName || "",
    description: d.description || "",
    distributionMode: d.distributionMode || "round_robin",
    whatsappIds: Array.isArray(d.whatsappIds) ? d.whatsappIds : [],
    attendantUserIds: Array.isArray(d.attendantUserIds) ? d.attendantUserIds : [],
    workingHours: d.workingHours || {},
    greetingMessage: d.greetingMessage || "",
    awayMessage: d.awayMessage || "",
    isActive: d.isActive !== false
  } as any);
}
