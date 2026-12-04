import { useMemo } from "react";
import groqIntegrationService from "../../services/groqIntegrationService";

export default function useGroqIntegration() {
  return useMemo(
    () => ({
      getIntegration: () => groqIntegrationService.getIntegration(),
      saveIntegration: (payload) => groqIntegrationService.saveIntegration(payload),
      testIntegration: (payload) => groqIntegrationService.testIntegration(payload)
    }),
    []
  );
}
