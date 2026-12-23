import AppError from "../../errors/AppError";
import Setting from "../../models/Setting";
import User from "../../models/User";

export type Phase5PermissionAction =
  | "viewBilling"
  | "manageCatalogPricing"
  | "manageSubscriptions"
  | "runMonthlyBilling"
  | "reconcileInvoices"
  | "manageWalletCommissions"
  | "viewOperationalFinance"
  | "manageOperationalFinance"
  | "issueNfse";

export type Phase5PermissionsMatrix = Record<string, Record<Phase5PermissionAction, boolean>>;

const DEFAULT_MATRIX: Phase5PermissionsMatrix = {
  admin: {
    viewBilling: true,
    manageCatalogPricing: true,
    manageSubscriptions: true,
    runMonthlyBilling: true,
    reconcileInvoices: true,
    manageWalletCommissions: true,
    viewOperationalFinance: true,
    manageOperationalFinance: true,
    issueNfse: true
  },
  manager: {
    viewBilling: true,
    manageCatalogPricing: false,
    manageSubscriptions: true,
    runMonthlyBilling: false,
    reconcileInvoices: true,
    manageWalletCommissions: false,
    viewOperationalFinance: true,
    manageOperationalFinance: true,
    issueNfse: true
  },
  user: {
    viewBilling: false,
    manageCatalogPricing: false,
    manageSubscriptions: false,
    runMonthlyBilling: false,
    reconcileInvoices: false,
    manageWalletCommissions: false,
    viewOperationalFinance: false,
    manageOperationalFinance: false,
    issueNfse: false
  }
};

export const PHASE5_ROLE_KEY = "phase5_role_permissions";
export const PHASE5_AUDIT_KEY = "phase5_audit_logs";

function resolveUserRole(user?: User | { profile?: string; super?: boolean } | null): string {
  if (!user) return "user";
  if ((user as any).super) return "admin";
  const profile = String((user as any).profile || "user").toLowerCase();
  if (profile === "admin" || profile === "super") return "admin";
  if (profile === "manager" || profile === "supervisor" || profile === "gerente") return "manager";
  return "user";
}

export async function getPhase5RolePermissions(companyId: number): Promise<Phase5PermissionsMatrix> {
  const row = await Setting.findOne({ where: { companyId, key: PHASE5_ROLE_KEY } });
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

export async function updatePhase5RolePermissions(
  companyId: number,
  userId: number | string,
  matrix: Partial<Phase5PermissionsMatrix>
): Promise<Phase5PermissionsMatrix> {
  const current = await getPhase5RolePermissions(companyId);
  const next: Phase5PermissionsMatrix = {
    admin: { ...current.admin, ...(matrix.admin || {}), viewBilling: true, viewOperationalFinance: true },
    manager: { ...current.manager, ...(matrix.manager || {}) },
    user: { ...current.user, ...(matrix.user || {}) }
  };
  const existing = await Setting.findOne({ where: { companyId, key: PHASE5_ROLE_KEY } });
  if (existing) {
    await existing.update({ value: JSON.stringify(next) });
  } else {
    await Setting.create({ companyId, key: PHASE5_ROLE_KEY, value: JSON.stringify(next) } as any);
  }
  await appendPhase5AuditLog({
    companyId,
    userId,
    action: "permissions.update",
    entity: "phase5_role_permissions",
    details: { next }
  });
  return next;
}

export async function assertPhase5Permission(
  companyId: number,
  user: User | { id?: number | string; profile?: string; super?: boolean } | null | undefined,
  action: Phase5PermissionAction
): Promise<void> {
  if (!user) throw new AppError("Usuário não autenticado.", 401);
  if ((user as any).super || String((user as any).profile || "").toLowerCase() === "admin") {
    return;
  }
  const role = resolveUserRole(user);
  const matrix = await getPhase5RolePermissions(companyId);
  const allowed = Boolean(matrix[role]?.[action]);
  if (!allowed) {
    throw new AppError(`Sem permissão para ${action} no módulo Billing WL e Financeiro.`, 403);
  }
}

export async function appendPhase5AuditLog(params: {
  companyId: number;
  userId?: number | string | null;
  action: string;
  entity: string;
  entityId?: number | string | null;
  details?: Record<string, any>;
}): Promise<void> {
  try {
    const existing = await Setting.findOne({
      where: { companyId: params.companyId, key: PHASE5_AUDIT_KEY }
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
    const trimmed = logs.slice(0, 250);
    if (existing) {
      await existing.update({ value: JSON.stringify(trimmed) });
    } else {
      await Setting.create({
        companyId: params.companyId,
        key: PHASE5_AUDIT_KEY,
        value: JSON.stringify(trimmed)
      } as any);
    }
  } catch {
    /* non-blocking */
  }
}

export async function listPhase5AuditLogs(companyId: number, limit = 80): Promise<any[]> {
  const row = await Setting.findOne({ where: { companyId, key: PHASE5_AUDIT_KEY } });
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed.slice(0, Math.min(250, Math.max(1, limit))) : [];
  } catch {
    return [];
  }
}
