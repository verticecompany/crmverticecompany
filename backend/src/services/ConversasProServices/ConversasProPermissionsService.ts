import Setting from "../../models/Setting";

export interface ConversasProModulePermission {
  view: boolean;
  supervise: boolean;
  manageSla: boolean;
  manageSurveys: boolean;
  exportHistory: boolean;
  managePresence: boolean;
}

export type ConversasProPermissionsMap = Record<string, ConversasProModulePermission>;

const DEFAULT_PERMISSIONS: ConversasProPermissionsMap = {
  super: {
    view: true,
    supervise: true,
    manageSla: true,
    manageSurveys: true,
    exportHistory: true,
    managePresence: true
  },
  admin: {
    view: true,
    supervise: true,
    manageSla: true,
    manageSurveys: true,
    exportHistory: true,
    managePresence: true
  },
  supervisor: {
    view: true,
    supervise: true,
    manageSla: true,
    manageSurveys: true,
    exportHistory: true,
    managePresence: true
  },
  user: {
    view: true,
    supervise: false,
    manageSla: false,
    manageSurveys: false,
    exportHistory: false,
    managePresence: true
  }
};

export async function getConversasProPermissions(
  companyId: number
): Promise<ConversasProPermissionsMap> {
  const row = await Setting.findOne({
    where: { companyId, key: "conversas_pro_permissions" }
  });
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_PERMISSIONS, ...parsed };
      }
    } catch {
      /* ignore */
    }
  }
  return { ...DEFAULT_PERMISSIONS };
}

export async function saveConversasProPermissions(
  companyId: number,
  permissions: ConversasProPermissionsMap
): Promise<ConversasProPermissionsMap> {
  const merged = { ...DEFAULT_PERMISSIONS, ...(permissions || {}) };
  const serialized = JSON.stringify(merged);
  const existing = await Setting.findOne({
    where: { companyId, key: "conversas_pro_permissions" }
  });
  if (existing) {
    await existing.update({ value: serialized });
  } else {
    await Setting.create({
      companyId,
      key: "conversas_pro_permissions",
      value: serialized
    } as any);
  }
  return merged;
}

export async function checkConversasProPermission(
  user: { companyId: number; profile?: string; super?: boolean } | undefined,
  action: keyof ConversasProModulePermission
): Promise<boolean> {
  if (!user) return false;
  if (user.super) return true;
  const profile = String(user.profile || "user").toLowerCase();
  if (profile === "admin") return true;
  const map = await getConversasProPermissions(user.companyId);
  const roleCfg = map[profile] || DEFAULT_PERMISSIONS[profile] || DEFAULT_PERMISSIONS.user;
  return Boolean(roleCfg?.[action]);
}

export async function appendConversasAuditLog(
  companyId: number,
  entry: {
    userId?: number | null;
    action: string;
    entity: string;
    entityId?: number | string | null;
    details?: Record<string, any>;
  }
): Promise<void> {
  try {
    const existing = await Setting.findOne({
      where: { companyId, key: "conversas_pro_audit_logs" }
    });
    let logs: any[] = [];
    if (existing?.value) {
      try {
        const parsed = JSON.parse(existing.value);
        if (Array.isArray(parsed)) logs = parsed;
      } catch {
        logs = [];
      }
    }
    logs.unshift({ ts: new Date().toISOString(), ...entry });
    const serialized = JSON.stringify(logs.slice(0, 250));
    if (existing) {
      await existing.update({ value: serialized });
    } else {
      await Setting.create({
        companyId,
        key: "conversas_pro_audit_logs",
        value: serialized
      } as any);
    }
  } catch {
    /* non-blocking audit */
  }
}

export async function listConversasAuditLogs(companyId: number): Promise<any[]> {
  const row = await Setting.findOne({
    where: { companyId, key: "conversas_pro_audit_logs" }
  });
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
