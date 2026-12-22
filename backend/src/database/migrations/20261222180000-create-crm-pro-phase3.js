"use strict";

async function tableExists(queryInterface, tableName) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND lower(table_name) = lower(:tableName)) AS exists`,
    { replacements: { tableName } }
  );
  return Boolean(rows?.[0]?.exists);
}

async function columnExists(queryInterface, tableName, columnName) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND lower(table_name) = lower(:tableName) AND lower(column_name) = lower(:columnName)) AS exists`,
    { replacements: { tableName, columnName } }
  );
  return Boolean(rows?.[0]?.exists);
}

async function addColIfMissing(queryInterface, tableName, columnName, spec) {
  if (!(await tableExists(queryInterface, tableName))) return;
  if (await columnExists(queryInterface, tableName, columnName)) return;
  await queryInterface.addColumn(tableName, columnName, spec);
}

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // 1. Enhance Inventories (Products & Services: cost, type, recurrence, unit)
    await addColIfMissing(queryInterface, "Inventories", "itemType", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "product"
    });
    await addColIfMissing(queryInterface, "Inventories", "costPrice", {
      type: Sequelize.DECIMAL,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Inventories", "billingRecurrence", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "one_time"
    });
    await addColIfMissing(queryInterface, "Inventories", "unitLabel", {
      type: Sequelize.STRING,
      allowNull: true
    });

    // 2. Enhance leads_sales (loss reasons, forecast, timestamps)
    await addColIfMissing(queryInterface, "leads_sales", "lossReason", {
      type: Sequelize.STRING,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "lossReasonId", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "expectedCloseDate", {
      type: Sequelize.DATE,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "winProbability", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "lostAt", {
      type: Sequelize.DATE,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "wonAt", {
      type: Sequelize.DATE,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "leads_sales", "lastStageChangedAt", {
      type: Sequelize.DATE,
      allowNull: true
    });

    // 3. crm_loss_reasons
    if (!(await tableExists(queryInterface, "crm_loss_reasons"))) {
      await queryInterface.createTable("crm_loss_reasons", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        category: { type: Sequelize.STRING, allowNull: false, defaultValue: "other" },
        sortOrder: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_loss_reasons", ["companyId", "active"]);
    }

    // 4. crm_follow_up_cadences
    if (!(await tableExists(queryInterface, "crm_follow_up_cadences"))) {
      await queryInterface.createTable("crm_follow_up_cadences", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        pipelineId: { type: Sequelize.INTEGER, allowNull: true },
        stageKey: { type: Sequelize.STRING, allowNull: true },
        triggerNoReplyHours: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 24 },
        stopOnReply: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        dailyMaxSendsPerLead: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 2 },
        respectBusinessHours: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        steps: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_follow_up_cadences", ["companyId", "active"]);
    }

    // 5. crm_cadence_enrollments
    if (!(await tableExists(queryInterface, "crm_cadence_enrollments"))) {
      await queryInterface.createTable("crm_cadence_enrollments", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        cadenceId: { type: Sequelize.INTEGER, allowNull: false },
        leadSaleId: { type: Sequelize.INTEGER, allowNull: true },
        contactId: { type: Sequelize.INTEGER, allowNull: true },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "active" },
        currentStepIndex: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        sendsToday: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        lastSentDate: { type: Sequelize.DATEONLY, allowNull: true },
        nextRunAt: { type: Sequelize.DATE, allowNull: true },
        enrolledAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        stoppedAt: { type: Sequelize.DATE, allowNull: true },
        stopReason: { type: Sequelize.STRING, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_cadence_enrollments", ["companyId", "status", "nextRunAt"]);
    }

    // 6. crm_recovery_campaigns
    if (!(await tableExists(queryInterface, "crm_recovery_campaigns"))) {
      await queryInterface.createTable("crm_recovery_campaigns", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        inactivityDays: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 7 },
        queueIds: { type: Sequelize.JSONB, allowNull: true },
        tagNames: { type: Sequelize.JSONB, allowNull: true },
        messageTemplate: { type: Sequelize.TEXT, allowNull: false },
        metaTemplateName: { type: Sequelize.STRING, allowNull: true },
        dailyLimit: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 50 },
        sendsToday: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        lastRunDate: { type: Sequelize.DATEONLY, allowNull: true },
        respectWindow24h: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        totalSent: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        totalRecovered: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_recovery_campaigns", ["companyId", "active"]);
    }

    // 7. crm_document_templates
    if (!(await tableExists(queryInterface, "crm_document_templates"))) {
      await queryInterface.createTable("crm_document_templates", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        docType: { type: Sequelize.STRING, allowNull: false, defaultValue: "proposal" },
        bodyContent: { type: Sequelize.TEXT, allowNull: false },
        footerText: { type: Sequelize.TEXT, allowNull: true },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_document_templates", ["companyId", "docType"]);
    }

    // 8. crm_documents
    if (!(await tableExists(queryInterface, "crm_documents"))) {
      await queryInterface.createTable("crm_documents", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        templateId: { type: Sequelize.INTEGER, allowNull: true },
        leadSaleId: { type: Sequelize.INTEGER, allowNull: true },
        contactId: { type: Sequelize.INTEGER, allowNull: true },
        createdById: { type: Sequelize.INTEGER, allowNull: true },
        title: { type: Sequelize.STRING, allowNull: false },
        docType: { type: Sequelize.STRING, allowNull: false, defaultValue: "proposal" },
        renderedHtml: { type: Sequelize.TEXT, allowNull: false },
        items: { type: Sequelize.JSONB, allowNull: true },
        totalValue: { type: Sequelize.DECIMAL, allowNull: false, defaultValue: 0 },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "draft" },
        signToken: { type: Sequelize.STRING, allowNull: false, unique: true },
        signerName: { type: Sequelize.STRING, allowNull: true },
        signerDocument: { type: Sequelize.STRING, allowNull: true },
        signerEmail: { type: Sequelize.STRING, allowNull: true },
        signatureDataUrl: { type: Sequelize.TEXT, allowNull: true },
        signerIp: { type: Sequelize.STRING, allowNull: true },
        sentAt: { type: Sequelize.DATE, allowNull: true },
        signedAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_documents", ["companyId", "status"]);
      await queryInterface.addIndex("crm_documents", ["leadSaleId"]);
    }

    // 9. crm_scheduled_reports
    if (!(await tableExists(queryInterface, "crm_scheduled_reports"))) {
      await queryInterface.createTable("crm_scheduled_reports", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        reportType: { type: Sequelize.STRING, allowNull: false, defaultValue: "sales" },
        frequency: { type: Sequelize.STRING, allowNull: false, defaultValue: "weekly" },
        recipientEmails: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
        filters: { type: Sequelize.JSONB, allowNull: true },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        lastSentAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("crm_scheduled_reports", ["companyId", "active"]);
    }
  },

  down: async (queryInterface) => {
    for (const table of [
      "crm_scheduled_reports",
      "crm_documents",
      "crm_document_templates",
      "crm_recovery_campaigns",
      "crm_cadence_enrollments",
      "crm_follow_up_cadences",
      "crm_loss_reasons"
    ]) {
      if (await tableExists(queryInterface, table)) {
        await queryInterface.dropTable(table);
      }
    }
  }
};
