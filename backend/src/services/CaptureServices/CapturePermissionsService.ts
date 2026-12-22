import Setting from "../../models/Setting";

export interface CaptureModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type CaptureRolePermissionsMap = Record<string, CaptureModulePermission>;

const DEFAULT_ROLE_PERMISSIONS: CaptureRolePermissionsMap = {
  super: { view: true, create: true, edit: true, delete: true },
  admin: { view: true, create: true, edit: true, delete: true },
  supervisor: { view: true, create: true, edit: true, delete: false },
  user: { view: true, create: false, edit: false, delete: false }
};

export async function getCaptureRolePermissions(
  companyId: number
): Promise<CaptureRolePermissionsMap> {
  const row = await Setting.findOne({
    where: { companyId, key: "capture_role_permissions" }
  });
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_ROLE_PERMISSIONS, ...parsed };
      }
    } catch {
      /* ignore invalid JSON */
    }
  }
  return { ...DEFAULT_ROLE_PERMISSIONS };
}

export async function saveCaptureRolePermissions(
  companyId: number,
  permissions: CaptureRolePermissionsMap
): Promise<CaptureRolePermissionsMap> {
  const merged = { ...DEFAULT_ROLE_PERMISSIONS, ...(permissions || {}) };
  const serialized = JSON.stringify(merged);
  const existing = await Setting.findOne({
    where: { companyId, key: "capture_role_permissions" }
  });
  if (existing) {
    await existing.update({ value: serialized });
  } else {
    await Setting.create({
      companyId,
      key: "capture_role_permissions",
      value: serialized
    } as any);
  }
  return merged;
}

export async function checkUserCapturePermission(
  user: { companyId: number; profile?: string; super?: boolean } | undefined,
  action: keyof CaptureModulePermission
): Promise<boolean> {
  if (!user) return false;
  if (user.super) return true;
  const profile = String(user.profile || "user").toLowerCase();
  if (profile === "admin") return true;
  const map = await getCaptureRolePermissions(user.companyId);
  const roleCfg = map[profile] || DEFAULT_ROLE_PERMISSIONS[profile] || DEFAULT_ROLE_PERMISSIONS.user;
  return Boolean(roleCfg?.[action]);
}

export async function appendCaptureAuditLog(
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
      where: { companyId, key: "capture_audit_logs" }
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
    logs.unshift({
      ts: new Date().toISOString(),
      ...entry
    });
    const trimmed = logs.slice(0, 200);
    const val = JSON.stringify(trimmed);
    if (existing) {
      await existing.update({ value: val });
    } else {
      await Setting.create({
        companyId,
        key: "capture_audit_logs",
        value: val
      } as any);
    }
  } catch {
    /* audit log must never block main operation */
  }
}

export async function listCaptureAuditLogs(companyId: number): Promise<any[]> {
  const row = await Setting.findOne({
    where: { companyId, key: "capture_audit_logs" }
  });
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
