import { Op, Transaction } from "sequelize";
import sequelize from "../../database";
import Contact from "../../models/Contact";
import ContactTag from "../../models/ContactTag";
import ContactWallet from "../../models/ContactWallet";
import Ticket from "../../models/Ticket";
import Message from "../../models/Message";
import LeadSale from "../../models/LeadSale";
import Activity from "../../models/Activity";
import AppError from "../../errors/AppError";

export const normalizePhoneDigits = (raw: any): string => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-11) : digits;
};

export const isLikelyGroupOrInvalidContact = (contact: any): boolean => {
  if (!contact) return false;
  if (contact.isGroup) return true;
  const num = String(contact.number || "").trim();
  const remoteJid = String(contact.remoteJid || "").trim();
  const combined = `${num} ${remoteJid}`.toLowerCase();
  const name = String(contact.name || "").trim();
  if (
    combined.includes("@g.us") ||
    combined.includes("@broadcast") ||
    combined.includes("@newsletter") ||
    combined.includes("@lid")
  ) {
    return true;
  }
  const digits = num.replace(/\D/g, "");
  // IDs numéricos gigantes de grupos/broadcast ou número vazio sem e-mail
  if (digits.length > 15 && !contact.email) return true;
  if (!digits && !contact.email && /^\d{10,}$/.test(name)) return true;
  return false;
};

export const findDuplicateAndInvalidContacts = async (companyId: number) => {
  const contacts = await Contact.findAll({
    where: { companyId },
    attributes: ["id", "name", "number", "email", "isGroup", "active", "createdAt"],
    order: [["id", "ASC"]],
    limit: 5000
  });

  const phoneBuckets = new Map<string, any[]>();
  const emailBuckets = new Map<string, any[]>();
  const invalidContacts: any[] = [];

  for (const c of contacts) {
    if (isLikelyGroupOrInvalidContact(c)) {
      invalidContacts.push({
        id: c.id,
        name: c.name,
        number: c.number,
        email: c.email,
        isGroup: c.isGroup,
        reason: c.isGroup || String(c.number || "").includes("@g.us")
          ? "Grupo WhatsApp"
          : "ID numérico / sem telefone"
      });
      continue;
    }

    const phoneKey = normalizePhoneDigits(c.number);
    if (phoneKey.length >= 8) {
      if (!phoneBuckets.has(phoneKey)) phoneBuckets.set(phoneKey, []);
      phoneBuckets.get(phoneKey)!.push(c);
    }

    const emailKey = String(c.email || "").trim().toLowerCase();
    if (emailKey && emailKey.includes("@")) {
      if (!emailBuckets.has(emailKey)) emailBuckets.set(emailKey, []);
      emailBuckets.get(emailKey)!.push(c);
    }
  }

  const duplicateGroups: Array<{
    key: string;
    matchBy: "phone" | "email";
    contacts: any[];
  }> = [];

  const seenCluster = new Set<string>();
  for (const [key, list] of phoneBuckets.entries()) {
    if (list.length > 1) {
      const sig = list.map((x) => x.id).join(",");
      seenCluster.add(sig);
      duplicateGroups.push({
        key,
        matchBy: "phone",
        contacts: list.map((x) => ({
          id: x.id,
          name: x.name,
          number: x.number,
          email: x.email,
          createdAt: x.createdAt
        }))
      });
    }
  }

  for (const [key, list] of emailBuckets.entries()) {
    if (list.length > 1) {
      const sig = list.map((x) => x.id).join(",");
      if (!seenCluster.has(sig)) {
        duplicateGroups.push({
          key,
          matchBy: "email",
          contacts: list.map((x) => ({
            id: x.id,
            name: x.name,
            number: x.number,
            email: x.email,
            createdAt: x.createdAt
          }))
        });
      }
    }
  }

  return {
    totalScanned: contacts.length,
    duplicateGroups,
    invalidContacts
  };
};

export const mergeDuplicateContacts = async ({
  companyId,
  primaryContactId,
  duplicateIds
}: {
  companyId: number;
  primaryContactId: number;
  duplicateIds: number[];
}) => {
  const cleanDupIds = (Array.isArray(duplicateIds) ? duplicateIds : [])
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id) && id > 0 && id !== Number(primaryContactId));

  if (!primaryContactId || cleanDupIds.length === 0) {
    throw new AppError("Informe o contato principal e ao menos um duplicado.", 400);
  }

  const primary = await Contact.findOne({
    where: { id: Number(primaryContactId), companyId }
  });
  if (!primary) {
    throw new AppError("Contato principal não encontrado.", 404);
  }

  const duplicates = await Contact.findAll({
    where: { id: { [Op.in]: cleanDupIds }, companyId }
  });
  if (duplicates.length === 0) {
    throw new AppError("Contatos duplicados não encontrados.", 404);
  }

  const dupIdsFound = duplicates.map((d) => d.id);

  await sequelize.transaction(async (t: Transaction) => {
    await Ticket.update(
      { contactId: primary.id },
      { where: { companyId, contactId: { [Op.in]: dupIdsFound } }, transaction: t }
    );
    await Message.update(
      { contactId: primary.id },
      { where: { companyId, contactId: { [Op.in]: dupIdsFound } }, transaction: t }
    );
    await LeadSale.update(
      { contactId: primary.id },
      { where: { companyId, contactId: { [Op.in]: dupIdsFound } }, transaction: t }
    );
    await Activity.update(
      { contactId: primary.id },
      { where: { companyId, contactId: { [Op.in]: dupIdsFound } }, transaction: t }
    );

    const existingTags = await ContactTag.findAll({
      where: { contactId: primary.id },
      transaction: t
    });
    const existingTagSet = new Set(existingTags.map((ct) => ct.tagId));
    const dupTags = await ContactTag.findAll({
      where: { contactId: { [Op.in]: dupIdsFound } },
      transaction: t
    });
    for (const dt of dupTags) {
      if (!existingTagSet.has(dt.tagId)) {
        await ContactTag.create(
          { contactId: primary.id, tagId: dt.tagId } as any,
          { transaction: t }
        );
        existingTagSet.add(dt.tagId);
      }
    }
    await ContactTag.destroy({
      where: { contactId: { [Op.in]: dupIdsFound } },
      transaction: t
    });

    const patch: Record<string, any> = {};
    if (!primary.email) {
      const donor = duplicates.find((d) => d.email);
      if (donor) patch.email = donor.email;
    }
    if (!primary.name || /^\d+$/.test(String(primary.name).trim())) {
      const donor = duplicates.find((d) => d.name && !/^\d+$/.test(String(d.name).trim()));
      if (donor) patch.name = donor.name;
    }
    if (Object.keys(patch).length > 0) {
      await primary.update(patch, { transaction: t });
    }

    await ContactWallet.destroy({
      where: { companyId, contactId: { [Op.in]: dupIdsFound } },
      transaction: t
    });
    await Contact.destroy({
      where: { companyId, id: { [Op.in]: dupIdsFound } },
      transaction: t
    });
  });

  return { mergedCount: dupIdsFound.length, primaryContactId: primary.id };
};

export const bulkAssignContactWallet = async ({
  companyId,
  contactIds,
  walletId
}: {
  companyId: number;
  contactIds: number[];
  walletId: number | null;
}) => {
  const ids = (Array.isArray(contactIds) ? contactIds : [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (ids.length === 0) {
    throw new AppError("Selecione ao menos um contato.", 400);
  }

  await sequelize.transaction(async (t: Transaction) => {
    await ContactWallet.destroy({
      where: { companyId, contactId: { [Op.in]: ids } },
      transaction: t
    });
    if (walletId && Number(walletId) > 0) {
      for (const contactId of ids) {
        await ContactWallet.create(
          { companyId, contactId, walletId: Number(walletId) } as any,
          { transaction: t }
        );
      }
    }
  });

  return { updatedCount: ids.length, walletId };
};
