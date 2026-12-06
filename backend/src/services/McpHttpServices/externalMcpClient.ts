import axios from "axios";

export type ExternalMcpCallParams = {
  url: string;
  mode?: "mcp_jsonrpc" | "webhook";
  toolName?: string;
  argumentsPayload?: Record<string, any>;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export async function callExternalMcpOrWebhook(
  params: ExternalMcpCallParams
): Promise<{ ok: boolean; status: number; data: any }> {
  const url = String(params.url || "").trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("URL de servidor MCP/Webhook externa inválida (use http:// ou https://).");
  }

  const mode = params.mode || "webhook";
  const body =
    mode === "mcp_jsonrpc"
      ? {
          jsonrpc: "2.0",
          id: Date.now(),
          method: params.toolName ? "tools/call" : "tools/list",
          params: params.toolName
            ? {
                name: params.toolName,
                arguments: params.argumentsPayload || {}
              }
            : {}
        }
      : {
          toolName: params.toolName || "crm_agent_hook",
          payload: params.argumentsPayload || {},
          timestamp: new Date().toISOString()
        };

  const response = await axios.post(url, body, {
    headers: {
      "Content-Type": "application/json",
      ...(params.headers || {})
    },
    timeout: params.timeoutMs || 15000,
    validateStatus: () => true
  });

  return {
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    data: response.data
  };
}
