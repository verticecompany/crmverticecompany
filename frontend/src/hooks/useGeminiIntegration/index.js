import { useCallback, useMemo } from "react";
import geminiIntegrationService from "../../services/geminiIntegrationService";

export default function useGeminiIntegration() {
  const getIntegration = useCallback(
    () => geminiIntegrationService.getIntegration(),
    []
  );
  const saveIntegration = useCallback(
    (payload) => geminiIntegrationService.saveIntegration(payload),
    []
  );
  const validateKey = useCallback(
    (payload) => geminiIntegrationService.validateKey(payload),
    []
  );
  const chat = useCallback(
    (payload) => geminiIntegrationService.chat(payload),
    []
  );
  const testIntegration = useCallback(
    (payload) => geminiIntegrationService.testIntegration(payload),
    []
  );
  const multimodalTest = useCallback(
    (payload) => geminiIntegrationService.multimodalTest(payload),
    []
  );

  return useMemo(
    () => ({
      getIntegration,
      saveIntegration,
      validateKey,
      chat,
      testIntegration,
      multimodalTest
    }),
    [getIntegration, saveIntegration, validateKey, chat, testIntegration, multimodalTest]
  );
}
