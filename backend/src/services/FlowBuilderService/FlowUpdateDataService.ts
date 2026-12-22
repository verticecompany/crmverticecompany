import { FlowBuilderModel } from "../../models/FlowBuilder";
import { WebhookModel } from "../../models/Webhook";
import { randomString } from "../../utils/randomCode";

interface node {
    id: string,
    position: { x: number, y: number },
    data: { 
        label: string
        sec?: number
        title?: string
        text?: string
    },
    type: string,
    style: { backgroundColor: string, color: string }
}

interface body {
    nodes : node
    idFlow: number
    connections: any
    settings?: Record<string, any>
}


interface Request {
  companyId: number;
  bodyData: body;
}

const FlowUpdateDataService = async ({
  companyId,
  bodyData
}: Request): Promise<String> => {
  try {
    const existing =
      (await FlowBuilderModel.findOne({
        where: { id: bodyData.idFlow, company_id: companyId }
      })) ||
      (await FlowBuilderModel.findOne({
        where: { id: bodyData.idFlow }
      }));

    const prevFlow: any =
      existing && typeof existing.flow === "string"
        ? JSON.parse(existing.flow)
        : (existing?.flow as any) || {};

    const nextFlowPayload = {
      ...prevFlow,
      nodes: bodyData.nodes,
      connections: bodyData.connections,
      ...(bodyData.settings !== undefined
        ? { settings: { ...(prevFlow.settings || {}), ...bodyData.settings } }
        : {})
    };

    const [updated] = await FlowBuilderModel.update(
      {
        flow: nextFlowPayload
      },
      {
        where: { id: bodyData.idFlow, company_id: companyId }
      }
    );

    if (updated === 0) {
      await FlowBuilderModel.update(
        {
          flow: nextFlowPayload
        },
        {
          where: { id: bodyData.idFlow }
        }
      );
    }

    return "ok";
  } catch (error) {
    console.error("Erro ao atualizar o fluxo:", error);
    throw error;
  }
};

export default FlowUpdateDataService;
