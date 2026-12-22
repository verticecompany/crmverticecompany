"use strict";

async function tableExists(queryInterface, table) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT 1
       FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = :table
      LIMIT 1`,
    { replacements: { table } }
  );
  return Array.isArray(rows) && rows.length > 0;
}

module.exports = {
  up: async (queryInterface, Sequelize) => {
    if (!(await tableExists(queryInterface, "capture_forms"))) {
      await queryInterface.createTable("capture_forms", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        name: { type: Sequelize.STRING, allowNull: false },
        slug: { type: Sequelize.STRING, allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        title: { type: Sequelize.STRING, allowNull: true },
        subtitle: { type: Sequelize.TEXT, allowNull: true },
        buttonText: { type: Sequelize.STRING, allowNull: true },
        thankYouTitle: { type: Sequelize.STRING, allowNull: true },
        thankYouMessage: { type: Sequelize.TEXT, allowNull: true },
        redirectUrl: { type: Sequelize.STRING, allowNull: true },
        primaryColor: { type: Sequelize.STRING, allowNull: true },
        backgroundColor: { type: Sequelize.STRING, allowNull: true },
        logoUrl: { type: Sequelize.TEXT, allowNull: true },
        pipelineId: { type: Sequelize.INTEGER, allowNull: true },
        stageKey: { type: Sequelize.STRING, allowNull: true },
        origin: { type: Sequelize.STRING, allowNull: true },
        tagNames: { type: Sequelize.JSONB, allowNull: true },
        distributionMode: { type: Sequelize.STRING, allowNull: false, defaultValue: "fixed" },
        responsibleUserId: { type: Sequelize.INTEGER, allowNull: true },
        queueId: { type: Sequelize.INTEGER, allowNull: true },
        roundRobinUserIds: { type: Sequelize.JSONB, allowNull: true },
        roundRobinCursor: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        minQualifyScore: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        disqualifyAction: { type: Sequelize.STRING, allowNull: false, defaultValue: "contact_only" },
        whatsappId: { type: Sequelize.INTEGER, allowNull: true },
        flowId: { type: Sequelize.INTEGER, allowNull: true },
        promptId: { type: Sequelize.INTEGER, allowNull: true },
        welcomeMessage: { type: Sequelize.TEXT, allowNull: true },
        welcomeTemplateName: { type: Sequelize.STRING, allowNull: true },
        notifyUserIds: { type: Sequelize.JSONB, allowNull: true },
        notifyChannels: { type: Sequelize.JSONB, allowNull: true },
        webhookUrl: { type: Sequelize.TEXT, allowNull: true },
        webhookMethod: { type: Sequelize.STRING, allowNull: true },
        webhookHeaders: { type: Sequelize.JSONB, allowNull: true },
        fireCapiLead: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        capiPixelId: { type: Sequelize.STRING, allowNull: true },
        viewsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        submissionsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
      await queryInterface.addIndex("capture_forms", ["companyId", "slug"], { unique: true });
    }

    if (!(await tableExists(queryInterface, "capture_form_fields"))) {
      await queryInterface.createTable("capture_form_fields", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        formId: {
          type: Sequelize.INTEGER,
          references: { model: "capture_forms", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        label: { type: Sequelize.STRING, allowNull: false },
        fieldKey: { type: Sequelize.STRING, allowNull: false },
        fieldType: { type: Sequelize.STRING, allowNull: false, defaultValue: "text" },
        placeholder: { type: Sequelize.STRING, allowNull: true },
        required: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        validationRegex: { type: Sequelize.STRING, allowNull: true },
        options: { type: Sequelize.JSONB, allowNull: true },
        mapTarget: { type: Sequelize.STRING, allowNull: true },
        sortOrder: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "meta_page_connections"))) {
      await queryInterface.createTable("meta_page_connections", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        pageId: { type: Sequelize.STRING, allowNull: false },
        pageName: { type: Sequelize.STRING, allowNull: false },
        instagramAccountId: { type: Sequelize.STRING, allowNull: true },
        accessToken: { type: Sequelize.TEXT, allowNull: true },
        adAccountId: { type: Sequelize.STRING, allowNull: true },
        adAccountName: { type: Sequelize.STRING, allowNull: true },
        pixelId: { type: Sequelize.STRING, allowNull: true },
        pixelName: { type: Sequelize.STRING, allowNull: true },
        capiAccessToken: { type: Sequelize.TEXT, allowNull: true },
        permissions: { type: Sequelize.JSONB, allowNull: true },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "connected" },
        lastSyncedAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "meta_lead_forms"))) {
      await queryInterface.createTable("meta_lead_forms", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        pageConnectionId: {
          type: Sequelize.INTEGER,
          references: { model: "meta_page_connections", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        metaFormId: { type: Sequelize.STRING, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "ACTIVE" },
        autoSync: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        leadsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        pipelineId: { type: Sequelize.INTEGER, allowNull: true },
        stageKey: { type: Sequelize.STRING, allowNull: true },
        origin: { type: Sequelize.STRING, allowNull: true },
        tagNames: { type: Sequelize.JSONB, allowNull: true },
        distributionMode: { type: Sequelize.STRING, allowNull: false, defaultValue: "fixed" },
        responsibleUserId: { type: Sequelize.INTEGER, allowNull: true },
        queueId: { type: Sequelize.INTEGER, allowNull: true },
        roundRobinUserIds: { type: Sequelize.JSONB, allowNull: true },
        roundRobinCursor: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        whatsappId: { type: Sequelize.INTEGER, allowNull: true },
        flowId: { type: Sequelize.INTEGER, allowNull: true },
        welcomeMessage: { type: Sequelize.TEXT, allowNull: true },
        welcomeTemplateName: { type: Sequelize.STRING, allowNull: true },
        fireCapiLead: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        lastImportedAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "meta_lead_mappings"))) {
      await queryInterface.createTable("meta_lead_mappings", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        metaLeadFormId: {
          type: Sequelize.INTEGER,
          references: { model: "meta_lead_forms", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        metaFieldName: { type: Sequelize.STRING, allowNull: false },
        metaFieldLabel: { type: Sequelize.STRING, allowNull: true },
        targetField: { type: Sequelize.STRING, allowNull: false, defaultValue: "custom" },
        customFieldName: { type: Sequelize.STRING, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "capture_submissions"))) {
      await queryInterface.createTable("capture_submissions", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        sourceType: { type: Sequelize.STRING, allowNull: false, defaultValue: "form" },
        formId: { type: Sequelize.INTEGER, allowNull: true },
        metaLeadFormId: { type: Sequelize.INTEGER, allowNull: true },
        metaLeadgenId: { type: Sequelize.STRING, allowNull: true },
        contactId: { type: Sequelize.INTEGER, allowNull: true },
        leadSaleId: { type: Sequelize.INTEGER, allowNull: true },
        payload: { type: Sequelize.JSONB, allowNull: true },
        computedScore: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        qualified: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        deduplicated: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "created" },
        errorMessage: { type: Sequelize.TEXT, allowNull: true },
        webhookStatus: { type: Sequelize.STRING, allowNull: true },
        webhookResponse: { type: Sequelize.JSONB, allowNull: true },
        utmSource: { type: Sequelize.STRING, allowNull: true },
        utmMedium: { type: Sequelize.STRING, allowNull: true },
        utmCampaign: { type: Sequelize.STRING, allowNull: true },
        utmContent: { type: Sequelize.STRING, allowNull: true },
        utmTerm: { type: Sequelize.STRING, allowNull: true },
        ipAddress: { type: Sequelize.STRING, allowNull: true },
        userAgent: { type: Sequelize.TEXT, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "capi_event_logs"))) {
      await queryInterface.createTable("capi_event_logs", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        pixelId: { type: Sequelize.STRING, allowNull: true },
        eventName: { type: Sequelize.STRING, allowNull: false },
        eventId: { type: Sequelize.STRING, allowNull: false },
        sourceType: { type: Sequelize.STRING, allowNull: false, defaultValue: "form" },
        sourceId: { type: Sequelize.INTEGER, allowNull: true },
        contactId: { type: Sequelize.INTEGER, allowNull: true },
        leadSaleId: { type: Sequelize.INTEGER, allowNull: true },
        hashedUserData: { type: Sequelize.JSONB, allowNull: true },
        customData: { type: Sequelize.JSONB, allowNull: true },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "sent" },
        httpStatus: { type: Sequelize.INTEGER, allowNull: true },
        responsePayload: { type: Sequelize.JSONB, allowNull: true },
        errorMessage: { type: Sequelize.TEXT, allowNull: true },
        isTest: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        testEventCode: { type: Sequelize.STRING, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "tracking_links"))) {
      await queryInterface.createTable("tracking_links", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        name: { type: Sequelize.STRING, allowNull: false },
        slug: { type: Sequelize.STRING, allowNull: false, unique: true },
        whatsappId: { type: Sequelize.INTEGER, allowNull: true },
        phoneNumber: { type: Sequelize.STRING, allowNull: true },
        prefillMessage: { type: Sequelize.TEXT, allowNull: true },
        utmSource: { type: Sequelize.STRING, allowNull: true },
        utmMedium: { type: Sequelize.STRING, allowNull: true },
        utmCampaign: { type: Sequelize.STRING, allowNull: true },
        utmContent: { type: Sequelize.STRING, allowNull: true },
        utmTerm: { type: Sequelize.STRING, allowNull: true },
        queueId: { type: Sequelize.INTEGER, allowNull: true },
        responsibleUserId: { type: Sequelize.INTEGER, allowNull: true },
        pipelineId: { type: Sequelize.INTEGER, allowNull: true },
        stageKey: { type: Sequelize.STRING, allowNull: true },
        tagNames: { type: Sequelize.JSONB, allowNull: true },
        clicksCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        conversationsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        leadsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }

    if (!(await tableExists(queryInterface, "landing_pages"))) {
      await queryInterface.createTable("landing_pages", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: {
          type: Sequelize.INTEGER,
          references: { model: "Companies", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
          allowNull: false
        },
        title: { type: Sequelize.STRING, allowNull: false },
        slug: { type: Sequelize.STRING, allowNull: false, unique: true },
        published: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        primaryColor: { type: Sequelize.STRING, allowNull: true },
        logoUrl: { type: Sequelize.TEXT, allowNull: true },
        metaPixelId: { type: Sequelize.STRING, allowNull: true },
        captureFormId: { type: Sequelize.INTEGER, allowNull: true },
        whatsappTrackingLinkId: { type: Sequelize.INTEGER, allowNull: true },
        blocks: { type: Sequelize.JSONB, allowNull: true },
        viewsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        conversionsCount: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false }
      });
    }
  },

  down: async (queryInterface) => {
    for (const table of [
      "landing_pages",
      "tracking_links",
      "capi_event_logs",
      "capture_submissions",
      "meta_lead_mappings",
      "meta_lead_forms",
      "meta_page_connections",
      "capture_form_fields",
      "capture_forms"
    ]) {
      if (await tableExists(queryInterface, table)) {
        await queryInterface.dropTable(table);
      }
    }
  }
};
