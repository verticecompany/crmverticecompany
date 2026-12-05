import { Request, Response } from "express";
import * as Yup from "yup";
import Gerencianet from "gn-api-sdk-typescript";
import AppError from "../errors/AppError";

import options from "../config/Gn";
import Company from "../models/Company";
import Invoices from "../models/Invoices";
import { getIO } from "../libs/socket";
import Setting from "../models/Setting";
import UpdateUserService from "../services/UserServices/UpdateUserService";
var axios = require('axios');
import Plan from "../models/Plan";
import ListWhatsAppsService from "../services/WhatsappService/ListWhatsAppsService";
import { StartWhatsAppSession } from "../services/WbotServices/StartWhatsAppSession";
import * as Sentry from "@sentry/node";

// const app = express();

export const index = async (req: Request, res: Response): Promise<Response> => {
  const gerencianet = new Gerencianet(options);

  return res.json(gerencianet.getSubscriptions());
};

export const createSubscription = async (
  req: Request,
  res: Response
): Promise<Response> => {

  //let mercadopagoURL;
  let pix;
  let qrcode;
  let asaasURL;

  let key_MP_ACCESS_TOKEN = null;
  let key_GERENCIANET_PIX_KEY = null;
  let key_ASAAS_TOKEN = null;

  try {
    const buscacompanyId = 1;

    const getasaastoken = await Setting.findOne({
      where: { companyId: buscacompanyId, key: "asaastoken" },
    });
    key_ASAAS_TOKEN = getasaastoken?.value || process.env.ASAAS_API_KEY || null;

    const getmptoken = await Setting.findOne({
      where: { companyId: buscacompanyId, key: "mpaccesstoken" },
    });
    key_MP_ACCESS_TOKEN = getmptoken?.value || process.env.MP_ACCESS_TOKEN || null;

    const getpixchave = await Setting.findOne({
      where: { companyId: buscacompanyId, key: "efichavepix" },
    });
    key_GERENCIANET_PIX_KEY =
      getpixchave?.value || process.env.GERENCIANET_PIX_KEY || process.env.EFI_PIX_KEY || null;

  } catch (error) {
    console.error("Error retrieving settings:", error);
  }

  const gerencianet = new Gerencianet(options);
  const { companyId } = req.user;

  const schema = Yup.object().shape({
    price: Yup.string().required(),
    users: Yup.string().required(),
    connections: Yup.string().required()
  });

  if (!(await schema.isValid(req.body))) {
    console.log("Erro linha 32")
    throw new AppError("Dados Incorretos - Contate o Suporte!", 400);
  }

  const {
    firstName,
    price,
    users,
    connections,
    address2,
    city,
    state,
    zipcode,
    country,
    plan,
    invoiceId
  } = req.body;


  const valor = Number(price.toLocaleString("pt-br", { minimumFractionDigits: 2 }).replace(",", "."));
  const valorext = price;

  async function createMercadoPagoPreference() {
    if (key_MP_ACCESS_TOKEN) {
      const mercadopago = require("mercadopago");
      mercadopago.configure({
        access_token: key_MP_ACCESS_TOKEN
      });

      let preference = {
        external_reference: String(invoiceId),
        notification_url: String(process.env.MP_NOTIFICATION_URL),
        items: [
          {
            title: `#Fatura:${invoiceId}`,
            unit_price: valor,
            quantity: 1
          }
        ]
      };

      try {
        const response = await mercadopago.preferences.create(preference);
        let mercadopagoURLb = response.body.init_point;
        return mercadopagoURLb; // Retorna o valor para uso externo
      } catch (error) {
        console.log(error);
        return null; // Em caso de erro, retorna null ou um valor padrão adequado
      }
    }
  }

  const mercadopagoURL = await createMercadoPagoPreference();

  if (key_ASAAS_TOKEN && valor > 10) {
    const optionsGetAsaas = {
      method: "POST",
      url: "https://api.asaas.com/v3/paymentLinks",
      timeout: 15000,
      headers: {
        "Content-Type": "application/json",
        access_token: key_ASAAS_TOKEN
      },
      data: {
        name: `#Fatura:${invoiceId}`,
        description: `#Fatura:${invoiceId}`,
        value: price.toLocaleString("pt-br", { minimumFractionDigits: 2 }).replace(",", "."),
        billingType: "UNDEFINED",
        chargeType: "DETACHED",
        dueDateLimitDays: 1,
        subscriptionCycle: null,
        maxInstallmentCount: 1,
        notificationEnabled: true
      }
    };

    try {
      const response = await axios.request(optionsGetAsaas);
      asaasURL = response?.data?.url;
    } catch (error) {
      console.error("Asaas paymentLink error:", error);
    }
  }

  if (key_GERENCIANET_PIX_KEY) {

    const body = {
      calendario: {
        expiracao: 3600
      },
      valor: {
        original: price.toLocaleString("pt-br", { minimumFractionDigits: 2 }).replace(",", ".")
      },
      chave: key_GERENCIANET_PIX_KEY,
      solicitacaoPagador: `#Fatura:${invoiceId}`
    };

    try {

      pix = await gerencianet.pixCreateImmediateCharge(null, body);

      qrcode = await gerencianet.pixGenerateQRCode({
        id: pix.loc.id
      });



    } catch (error) {
      console.log(error);
      //throw new AppError("Validation fails", 400);
    }

  }

  const updateCompany = await Company.findByPk(companyId);

  if (!updateCompany) {
    throw new AppError("Company not found", 404);
  }

  return res.json({
    ...pix,
    valorext,
    qrcode,
    mercadopagoURL,
    asaasURL,
  });


};

export const createWebhook = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const schema = Yup.object().shape({
    chave: Yup.string().required(),
    url: Yup.string().required()
  });

  console.log(req.body);

  try {
    await schema.validate(req.body, { abortEarly: false });
  } catch (err) {
    if (err instanceof Yup.ValidationError) {
      const errors = err.errors.join('\n');
      throw new AppError(`Validation error(s):\n${errors}`, 400);
    } else {
      throw err;
    }
  }

  const { chave, url } = req.body;

  const body = {
    webhookUrl: url
  };

  const params = {
    chave
  };

  try {
    const gerencianet = new Gerencianet(options);
    const create = await gerencianet.pixConfigWebhook(params, body);
    return res.json(create);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ error: "Erro ao configurar webhook PIX" });
  }
};

async function finalizePaidInvoiceAndExtendCompany(params: {
  invoice: Invoices;
  txid?: string;
  paymentAction: string;
}) {
  const { invoice, txid, paymentAction } = params;
  if (!invoice || invoice.status === "paid") return;

  const companyId = invoice.companyId;
  const company = await Company.findByPk(companyId);
  if (!company) return;

  const now = new Date();
  const currentDue = company.dueDate ? new Date(company.dueDate) : now;
  const baseDate =
    !Number.isNaN(currentDue.getTime()) && currentDue > now ? currentDue : now;
  const expiresAt = new Date(baseDate.getTime());
  expiresAt.setDate(expiresAt.getDate() + 30);
  const nextDueDate = expiresAt.toISOString().split("T")[0];

  await company.update({ dueDate: nextDueDate });
  await invoice.update({
    ...(txid ? { txid } : {}),
    status: "paid"
  });
  await company.reload();

  const io = getIO();
  const companyUpdate = await Company.findByPk(companyId);

  try {
    const whatsapps = await ListWhatsAppsService({ companyId });
    if (whatsapps.length > 0) {
      whatsapps.forEach(whatsapp => {
        StartWhatsAppSession(whatsapp, companyId);
      });
    }
  } catch (e) {
    Sentry.captureException(e);
  }

  io.emit(`company-${companyId}-payment`, {
    action: paymentAction,
    company: companyUpdate || company
  });
}

export const webhook = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { evento } = req.body;

  if (evento === "teste_webhook") {
    return res.json({ ok: true });
  }
  if (Array.isArray(req.body.pix)) {
    const gerencianet = new Gerencianet(options);
    for (const pix of req.body.pix) {
      try {
        const detahe = await gerencianet.pixDetailCharge({ txid: pix.txid });
        if (detahe?.status === "CONCLUIDA") {
          const invoiceID = String(detahe.solicitacaoPagador || "").replace("#Fatura:", "").trim();
          const invoice = await Invoices.findByPk(invoiceID);
          if (invoice) {
            await finalizePaidInvoiceAndExtendCompany({
              invoice,
              txid: pix.txid,
              paymentAction: detahe.status
            });
          }
        }
      } catch (err) {
        console.error("[PIX webhook] erro:", err);
      }
    }
  }

  return res.json({ ok: true });
};

export const mercadopagowebhook = async (
  req: Request,
  res: Response
): Promise<Response> => {
  let key_MP_ACCESS_TOKEN: string | null = null;

  try {
    const getmptoken = await Setting.findOne({
      where: { companyId: 1, key: "mpaccesstoken" },
    });
    key_MP_ACCESS_TOKEN = getmptoken?.value || process.env.MP_ACCESS_TOKEN || null;
  } catch (error) {
    console.error("Error retrieving settings:", error);
  }

  if (!key_MP_ACCESS_TOKEN) {
    return res.status(200).json({ ok: false, reason: "missing_mp_token" });
  }

  const mercadopago = require("mercadopago");
  mercadopago.configure({
    access_token: key_MP_ACCESS_TOKEN,
  });

  if (req.body?.action === "payment.updated" && req.body?.data?.id) {
    try {
      const payment = await mercadopago.payment.get(req.body.data.id);
      const txId = payment?.body?.transaction_details?.transaction_id;
      const externalRef = payment?.body?.external_reference;

      if (!txId || !externalRef) {
        return res.status(200).json({ ok: false, reason: "pending_payment" });
      }

      const invoice = await Invoices.findOne({ where: { id: externalRef } });
      if (!invoice || invoice.status === "paid") {
        return res.status(200).json({ ok: true, alreadyPaid: Boolean(invoice) });
      }

      await finalizePaidInvoiceAndExtendCompany({
        invoice,
        txid: String(txId),
        paymentAction: "CONCLUIDA"
      });

      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error("Erro ao tentar ler o pagamento:", error);
      return res.status(500).json({ error: "Erro ao identificar o pagamento" });
    }
  }

  return res.status(200).json({ ok: true });
};

export const asaaswebhook = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { event } = req.body || {};

  if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
    const rawDesc = String(req.body?.payment?.description || "");
    const paymentId = rawDesc.replace("#Fatura:", "").trim();
    if (!paymentId) {
      return res.status(200).json({ ok: false, reason: "missing_invoice_id" });
    }

    const invoice = await Invoices.findOne({ where: { id: paymentId } });
    if (!invoice) {
      return res.status(200).json({ ok: false, reason: "invoice_not_found" });
    }

    await finalizePaidInvoiceAndExtendCompany({
      invoice,
      paymentAction: "CONCLUIDA"
    });

    return res.status(200).json({ ok: true });
  }

  return res.status(200).json({ ok: false });
};
