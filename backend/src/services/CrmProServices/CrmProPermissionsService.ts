import Setting from "../../models/Setting";

export interface CrmProModulePermission {
  view: boolean;
  manageProducts: boolean;
  manageCadences: boolean;
  manageRecovery: boolean;
  manageDocuments: boolean;
  manageBaseCleanup: boolean;
  manageReports: boolean;
  manageAutomations: boolean;
}

export type CrmProPermissionsMap = Record<string, CrmProModulePermission>;

const DEFAULT_PERMISSIONS: CrmProPermissionsMap = {
  super: {
    view: true,
    manageProducts: true,
    manageCadences: true,
    manageRecovery: true,
    manageDocuments: true,
    manageBaseCleanup: true,
    manageReports: true,
    manageAutomations: true
  },
  admin: {
    view: true,
    manageProducts: true,
    manageCadences: true,
    manageRecovery: true,
    manageDocuments: true,
    manageBaseCleanup: true,
    manageReports: true,
    manageAutomations: true
  },
  supervisor: {
    view: true,
    manageProducts: true,
    manageCadences: true,
    manageRecovery: true,
    manageDocuments: true,
    manageBaseCleanup: false,
    manageReports: true,
    manageAutomations: true
  },
  user: {
    view: true,
    manageProducts: false,
    manageCadences: false,
    manageRecovery: false,
    manageDocuments: true,
    manageBaseCleanup: false,
    manageReports: false,
    manageAutomations: false
  }
};

export async function getCrmProPermissions(companyId: number): Promise<CrmProPermissionsMap> {
  const row = await Setting.findOne({
    where: { companyId, key: "crm_pro_permissions" }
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

export async function saveCrmProPermissions(
  companyId: number,
  permissions: CrmProPermissionsMap
): Promise<CrmProPermissionsMap> {
  const merged = { ...DEFAULT_PERMISSIONS, ...(permissions || {}) };
  const serialized = JSON.stringify(merged);
  const existing = await Setting.findOne({
    where: { companyId, key: "crm_pro_permissions" }
  });
  if (existing) {
    await existing.update({ value: serialized });
  } else {
    await Setting.create({
      companyId,
      key: "crm_pro_permissions",
      value: serialized
    } as any);
  }
  return merged;
}

export async function checkCrmProPermission(
  user: { companyId: number; profile?: string; super?: boolean } | undefined,
  action: keyof CrmProModulePermission
): Promise<boolean> {
  if (!user) return false;
  if (user.super) return true;
  const profile = String(user.profile || "user").toLowerCase();
  if (profile === "admin") return true;
  const map = await getCrmProPermissions(user.companyId);
  const roleCfg = map[profile] || DEFAULT_PERMISSIONS[profile] || DEFAULT_PERMISSIONS.user;
  return Boolean(roleCfg?.[action]);
}

export async function appendCrmProAuditLog(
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
      where: { companyId, key: "crm_pro_audit_logs" }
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
        key: "crm_pro_audit_logs",
        value: serialized
      } as any);
    }
  } catch {
    /* non-blocking */
  }
}

export async function listCrmProAuditLogs(companyId: number): Promise<any[]> {
  const row = await Setting.findOne({
    where: { companyId, key: "crm_pro_audit_logs" }
  });
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
