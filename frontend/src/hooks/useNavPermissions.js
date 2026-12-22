import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../context/Auth/AuthContext";
import usePlans from "./usePlans";
import useHelps from "./useHelps";
import { isFreeTrialUser } from "../helpers/trialIntegrationFilter";
import { isVerticeStationAllowed } from "../constants/verticeStationAccess";

export const INTERNAL_AUTOMATION_EMAIL = "admin@admin.com";

export function isInternalAutomationUser(user) {
  return String(user?.email || "").trim().toLowerCase() === INTERNAL_AUTOMATION_EMAIL;
}

const EMPTY_PLAN = {
  useCampaigns: false,
  useKanban: false,
  useOpenAi: false,
  useIntegrations: false,
  useSchedules: false,
  useInternalChat: false,
  useExternalApi: false,
};

/**
 * Mesmas regras de visibilidade do menu lateral (MainListItems), reunidas
 * para a navegação mobile. O backend continua sendo a fonte de verdade.
 */
const PLAN_CACHE_PREFIX = "vb_plan_flags_";

function readCachedPlan(companyId) {
  if (!companyId) return EMPTY_PLAN;
  try {
    const raw = localStorage.getItem(`${PLAN_CACHE_PREFIX}${companyId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...EMPTY_PLAN, ...(parsed || {}) };
    }
  } catch {
    /* ignore */
  }
  return EMPTY_PLAN;
}

export default function useNavPermissions() {
  const { user } = useContext(AuthContext);
  const { getPlanCompany } = usePlans();
  const { list: listHelps } = useHelps();
  const companyId = user?.companyId;
  const [plan, setPlan] = useState(() => readCachedPlan(companyId));
  const [hasHelps, setHasHelps] = useState(false);

  useEffect(() => {
    setPlan(readCachedPlan(companyId));
    let cancelled = false;
    if (!companyId) return undefined;
    (async () => {
      try {
        const data = await getPlanCompany(undefined, companyId);
        if (cancelled || !data?.plan) return;
        const nextPlan = {
          useCampaigns: Boolean(data.plan.useCampaigns),
          useKanban: Boolean(data.plan.useKanban),
          useOpenAi: Boolean(data.plan.useOpenAi),
          useIntegrations: Boolean(data.plan.useIntegrations),
          useSchedules: Boolean(data.plan.useSchedules),
          useInternalChat: Boolean(data.plan.useInternalChat),
          useExternalApi: Boolean(data.plan.useExternalApi),
        };
        setPlan(nextPlan);
        try {
          localStorage.setItem(`${PLAN_CACHE_PREFIX}${companyId}`, JSON.stringify(nextPlan));
        } catch {
          /* ignore */
        }
      } catch {
        /* mantém cache ou estado atual */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id) return undefined;
    (async () => {
      try {
        const helps = await listHelps();
        if (!cancelled) setHasHelps(Array.isArray(helps) && helps.length > 0);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const freeTrial = isFreeTrialUser(user);

  return {
    plan,
    hasHelps,
    isFreeTrial: freeTrial,
    isInternalAutomationAdmin: isInternalAutomationUser(user),
    isVerticeStationAccess: isVerticeStationAllowed(user),
    showContacts: user?.showContacts === "enabled",
    showFlow: user?.showFlow === "enabled",
    showAgents: Boolean(plan.useOpenAi || (user?.profile && user.profile !== "user")),
    showSchedules: plan.useSchedules,
    showCampaigns: plan.useCampaigns,
    showPlatformApi: !freeTrial,
    showMessagesApi: freeTrial && plan.useExternalApi,
  };
}
