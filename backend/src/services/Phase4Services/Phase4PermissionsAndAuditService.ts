import AppError from "../../errors/AppError";
import Setting from "../../models/Setting";
import User from "../../models/User";

export type Phase4PermissionAction =
  | "view"
  | "manageCalendars"
  | "manageAppointments"
  | "viewReports"
  | "manageInstancesHealth"
  | "manageWarmup"
  | "manageTemplates"
  | "manageImports";

export type Phase4PermissionsMatrix = Record<string, Record<Phase4PermissionAction, boolean>>;

const DEFAULT_MATRIX: Phase4PermissionsMatrix = {
  admin: {
    view: true,
    manageCalendars: true,
    manageAppointments: true,
    viewReports: true,
    manageInstancesHealth: true,
    manageWarmup: true,
    manageTemplates: true,
    manageImports: true
  },
  manager: {
    view: true,
    manageCalendars: true,
    manageAppointments: true,
    viewReports: true,
    manageInstancesHealth: true,
    manageWarmup: true,
    manageTemplates: true,
    manageImports: false
  },
  user: {
    view: true,
    manageCalendars: false,
    manageAppointments: true,
    viewReports: true,
    manageInstancesHealth: false,
    manageWarmup: false,
    manageTemplates: false,
    manageImports: false
  }
};

export const PHASE4_ROLE_KEY = "phase4_role_permissions";
export const PHASE4_AUDIT_KEY = "phase4_audit_logs";

function resolveUserRole(user?: User | { profile?: string; super?: boolean } | null): string {
  if (!user) return "user";
  if ((user as any).super) return "admin";
  const profile = String((user as any).profile || "user").toLowerCase();
  if (profile === "admin" || profile === "super") return "admin";
  if (profile === "manager" || profile === "supervisor" || profile === "gerente") return "manager";
  return "user";
}

export async function getPhase4RolePermissions(companyId: number): Promise<Phase4PermissionsMatrix> {
  const row = await Setting.findOne({ where: { companyId, key: PHASE4_ROLE_KEY } });
  if (!row?.value) return JSON.parse(JSON.stringify(DEFAULT_MATRIX));
  try {
    const parsed = JSON.parse(row.value);
    return {
      admin: { ...DEFAULT_MATRIX.admin, ...(parsed.admin || {}) },
      manager: { ...DEFAULT_MATRIX.manager, ...(parsed.manager || {}) },
      user: { ...DEFAULT_MATRIX.user, ...(parsed.user || {}) }
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_MATRIX));
  }
}

export async function updatePhase4RolePermissions(
  companyId: number,
  userId: number | string,
  matrix: Partial<Phase4PermissionsMatrix>
): Promise<Phase4PermissionsMatrix> {
  const current = await getPhase4RolePermissions(companyId);
  const next: Phase4PermissionsMatrix = {
    admin: { ...current.admin, ...(matrix.admin || {}), view: true },
    manager: { ...current.manager, ...(matrix.manager || {}) },
    user: { ...current.user, ...(matrix.user || {}) }
  };
  const existing = await Setting.findOne({ where: { companyId, key: PHASE4_ROLE_KEY } });
  if (existing) {
    await existing.update({ value: JSON.stringify(next) });
  } else {
    await Setting.create({ companyId, key: PHASE4_ROLE_KEY, value: JSON.stringify(next) } as any);
  }
  await appendPhase4AuditLog({
    companyId,
    userId,
    action: "permissions.update",
    entity: "phase4_role_permissions",
    details: { next }
  });
  return next;
}

export async function assertPhase4Permission(
  companyId: number,
  user: User | { id?: number | string; profile?: string; super?: boolean } | null | undefined,
  action: Phase4PermissionAction
): Promise<void> {
  if (!user) throw new AppError("Usuário não autenticado.", 401);
  if ((user as any).super || String((user as any).profile || "").toLowerCase() === "admin") {
    return;
  }
  const role = resolveUserRole(user);
  const matrix = await getPhase4RolePermissions(companyId);
  const allowed = Boolean(matrix[role]?.[action]);
  if (!allowed) {
    throw new AppError(`Sem permissão para ${action} no módulo Agendamentos e Instâncias Pro.`, 403);
  }
}

export async function appendPhase4AuditLog(params: {
  companyId: number;
  userId?: number | string | null;
  action: string;
  entity: string;
  entityId?: number | string | null;
  details?: Record<string, any>;
}): Promise<void> {
  try {
    const existing = await Setting.findOne({
      where: { companyId: params.companyId, key: PHASE4_AUDIT_KEY }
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
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      userId: params.userId ?? null,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId ?? null,
      details: params.details || {}
    });
    const trimmed = logs.slice(0, 200);
    if (existing) {
      await existing.update({ value: JSON.stringify(trimmed) });
    } else {
      await Setting.create({
        companyId: params.companyId,
        key: PHASE4_AUDIT_KEY,
        value: JSON.stringify(trimmed)
      } as any);
    }
  } catch {
    /* audit log must never crash main business flow */
  }
}

export async function listPhase4AuditLogs(companyId: number, limit = 50): Promise<any[]> {
  const row = await Setting.findOne({ where: { companyId, key: PHASE4_AUDIT_KEY } });
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed.slice(0, Math.min(200, Math.max(1, limit))) : [];
  } catch {
    return [];
  }
}
