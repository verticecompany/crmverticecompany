import { getWbot } from "../libs/wbot";
import { handleMessage } from "../services/WbotServices/wbotMessageListener";

/** Mesma conversa em ordem; conversas diferentes em paralelo. */
const chains = new Map<string, Promise<void>>();

const inChatOrder = (chat: string, task: () => Promise<void>): Promise<void> => {
    const next = (chains.get(chat) || Promise.resolve()).catch(() => {}).then(task);
    chains.set(chat, next);
    const release = () => {
        if (chains.get(chat) === next) chains.delete(chat);
    };
    next.then(release, release);
    return next;
};

/** A sessão pode estar sendo reconectada: espera até 30s antes de desistir da mensagem. */
const waitWbot = async (id: number) => {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await getWbot(id);
        } catch (e) {
            if (attempt >= 10) throw e;
            await new Promise(resolve => setTimeout(resolve, 3000));
        }
    }
};

export default {
    key: `${process.env.DB_NAME}-handleMessage`,

    concurrency: 5,

    async handle({ data }) {
        // console.log(`[DEBUG 2026] handleMessageQueue: Job iniciado para msg ID: ${data?.message?.key?.id}`);
        try {
            const { message, wbot, companyId } = data;

            if (message === undefined || wbot === undefined || companyId === undefined) {
                // console.log("message, wbot, companyId", message, wbot, companyId)
            }

            const w = await waitWbot(wbot);

            if (!w) {
                console.error(`[DEBUG 2026] wbot not found for ID: ${wbot}. Abortando job.`);
                return;
            }

            try {
                const jid = message?.key?.senderPn || message?.key?.sender_pn || message?.key?.remoteJid;
                await inChatOrder(`${wbot}:${jid}`, () => handleMessage(message, w, companyId));
                // console.log(`[DEBUG 2026] handleMessageQueue: Job finalizado com sucesso para msg ID: ${data?.message?.key?.id}`);
            } catch (error) {
                console.error(`[DEBUG 2026] Erro ao processar handleMessage para msg ID: ${data?.message?.key?.id}:`, error);
            }
        } catch (error) {
            console.log("error", error)
        }
    },
};

