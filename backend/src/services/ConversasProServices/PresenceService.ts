import { Op } from "sequelize";
import User from "../../models/User";
import Ticket from "../../models/Ticket";
import AgentPresenceLog from "../../models/AgentPresenceLog";
import { getIO } from "../../libs/socket";

export const VALID_PRESENCE_STATUSES = [
  "available",
  "away",
  "busy",
  "meeting",
  "paused",
  "offline"
] as const;

export type PresenceStatus = (typeof VALID_PRESENCE_STATUSES)[number];

export const PRESENCE_LABELS: Record<PresenceStatus, string> = {
  available: "Disponível",
  away: "Ausente",
  busy: "Ocupado",
  meeting: "Em reunião",
  paused: "Em pausa",
  offline: "Offline"
};

export async function setAgentPresence(params: {
  companyId: number;
  userId: number;
  status: PresenceStatus | string;
  maxConcurrentTickets?: number | null;
  note?: string | null;
}): Promise<{ user: User; status: string }> {
  const normalizedStatus = VALID_PRESENCE_STATUSES.includes(params.status as PresenceStatus)
    ? (params.status as PresenceStatus)
    : "available";

  const user = await User.findOne({
    where: { id: params.userId, companyId: params.companyId }
  });
  if (!user) {
    throw new Error("Usuário não encontrado.");
  }

  const prevStatus = String((user as any).presenceStatus || (user.online ? "available" : "offline"));
  const now = new Date();

  const openLog = await AgentPresenceLog.findOne({
    where: {
      companyId: params.companyId,
      userId: params.userId,
      endedAt: null
    },
    order: [["startedAt", "DESC"]]
  });

  if (openLog && openLog.status !== normalizedStatus) {
    const dur = Math.max(0, Math.round((now.getTime() - new Date(openLog.startedAt).getTime()) / 1000));
    await openLog.update({
      endedAt: now,
      durationSeconds: dur
    });
  }

  if (!openLog || openLog.status !== normalizedStatus) {
    await AgentPresenceLog.create({
      companyId: params.companyId,
      userId: params.userId,
      status: normalizedStatus,
      previousStatus: prevStatus,
      startedAt: now,
      note: params.note || null
    } as any);
  }

  const updates: Record<string, any> = {
    presenceStatus: normalizedStatus,
    online: normalizedStatus !== "offline",
    lastSeen: now
  };
  if (params.maxConcurrentTickets !== undefined) {
    updates.maxConcurrentTickets =
      params.maxConcurrentTickets === null || params.maxConcurrentTickets === ("" as any)
        ? null
        : Math.max(1, Number(params.maxConcurrentTickets));
  }

  await user.update(updates);

  try {
    const io = getIO();
    io.of(String(params.companyId)).emit(`company-${params.companyId}-presence`, {
      action: "update",
      userId: user.id,
      presenceStatus: normalizedStatus,
      maxConcurrentTickets: (user as any).maxConcurrentTickets ?? null,
      online: normalizedStatus !== "offline"
    });
  } catch {
    /* ignore socket failures in background/tests */
  }

  return { user, status: normalizedStatus };
}

export async function getPresenceOverview(companyId: number) {
  const [users, activeTickets] = await Promise.all([
    User.findAll({
      where: { companyId },
      attributes: [
        "id",
        "name",
        "email",
        "profile",
        "online",
        "presenceStatus",
        "maxConcurrentTickets",
        "lastSeen"
      ],
      order: [["name", "ASC"]]
    }),
    Ticket.findAll({
      where: { companyId, status: { [Op.in]: ["open", "pending"] } },
      attributes: ["id", "userId", "status"]
    })
  ]);

  const activeByUser = new Map<number, number>();
  for (const t of activeTickets) {
    if (t.userId && t.status === "open") {
      activeByUser.set(Number(t.userId), (activeByUser.get(Number(t.userId)) || 0) + 1);
    }
  }

  const counts: Record<PresenceStatus, number> = {
    available: 0,
    away: 0,
    busy: 0,
    meeting: 0,
    paused: 0,
    offline: 0
  };

  const agents = users.map((u: any) => {
    const raw = u.presenceStatus || (u.online ? "available" : "offline");
    const st: PresenceStatus = VALID_PRESENCE_STATUSES.includes(raw) ? raw : "available";
    counts[st] = (counts[st] || 0) + 1;
    const currentOpen = activeByUser.get(Number(u.id)) || 0;
    const limit = u.maxConcurrentTickets != null ? Number(u.maxConcurrentTickets) : null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      profile: u.profile,
      presenceStatus: st,
      presenceLabel: PRESENCE_LABELS[st],
      maxConcurrentTickets: limit,
      activeTickets: currentOpen,
      capacityReached: limit != null && currentOpen >= limit,
      lastSeen: u.lastSeen
    };
  });

  return { counts, agents };
}

export async function getAgentJourneyReport(
  companyId: number,
  filters?: { since?: string; until?: string; userId?: number }
) {
  const sinceDate = filters?.since
    ? new Date(`${filters.since}T00:00:00`)
    : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const untilDate = filters?.until ? new Date(`${filters.until}T23:59:59`) : new Date();

  const where: any = {
    companyId,
    startedAt: { [Op.between]: [sinceDate, untilDate] }
  };
  if (filters?.userId) where.userId = Number(filters.userId);

  const logs = await AgentPresenceLog.findAll({
    where,
    include: [{ model: User, attributes: ["id", "name", "email", "presenceStatus"] }],
    order: [["startedAt", "DESC"]],
    limit: 500
  });

  const byAgent = new Map<
    number,
    {
      userId: number;
      name: string;
      availableMinutes: number;
      awayMinutes: number;
      busyMinutes: number;
      meetingMinutes: number;
      pausedMinutes: number;
      offlineMinutes: number;
      transitionsCount: number;
    }
  >();

  const nowMs = Date.now();
  for (const log of logs) {
    const uid = Number(log.userId);
    const prev = byAgent.get(uid) || {
      userId: uid,
      name: log.user?.name || `Usuário #${uid}`,
      availableMinutes: 0,
      awayMinutes: 0,
      busyMinutes: 0,
      meetingMinutes: 0,
      pausedMinutes: 0,
      offlineMinutes: 0,
      transitionsCount: 0
    };
    const endMs = log.endedAt ? new Date(log.endedAt).getTime() : Math.min(nowMs, untilDate.getTime());
    const startMs = new Date(log.startedAt).getTime();
    const sec =
      log.durationSeconds != null
        ? Number(log.durationSeconds)
        : Math.max(0, Math.round((endMs - startMs) / 1000));
    const mins = Math.round((sec / 60) * 10) / 10;

    if (log.status === "available") prev.availableMinutes += mins;
    else if (log.status === "away") prev.awayMinutes += mins;
    else if (log.status === "busy") prev.busyMinutes += mins;
    else if (log.status === "meeting") prev.meetingMinutes += mins;
    else if (log.status === "paused") prev.pausedMinutes += mins;
    else prev.offlineMinutes += mins;

    prev.transitionsCount += 1;
    byAgent.set(uid, prev);
  }

  return {
    summary: Array.from(byAgent.values()),
    logs
  };
}
