const { DataTypes } = require("sequelize");

module.exports = {
  up: async (queryInterface) => {
    const tables = await queryInterface.showAllTables();
    const hasTable = (name) => tables.includes(name);

    if (!hasTable("platform_webhooks")) {
      await queryInterface.createTable("platform_webhooks", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        url: { type: DataTypes.TEXT, allowNull: false },
        secret: { type: DataTypes.STRING, allowNull: false },
        events: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        headers: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        maxRetries: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        lastStatus: { type: DataTypes.STRING, allowNull: true },
        lastTriggeredAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_webhook_deliveries")) {
      await queryInterface.createTable("platform_webhook_deliveries", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false },
        webhookId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "platform_webhooks", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        eventName: { type: DataTypes.STRING, allowNull: false },
        payload: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        httpStatus: { type: DataTypes.INTEGER, allowNull: true },
        responseBody: { type: DataTypes.TEXT, allowNull: true },
        attempt: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "pending" },
        nextRetryAt: { type: DataTypes.DATE, allowNull: true },
        errorMessage: { type: DataTypes.TEXT, allowNull: true },
        deliveredAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("platform_webhook_deliveries", ["companyId", "webhookId"], { name: "idx_plt_wh_del_comp" });
    }

    if (!hasTable("platform_api_request_logs")) {
      await queryInterface.createTable("platform_api_request_logs", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false },
        credentialId: { type: DataTypes.INTEGER, allowNull: true },
        method: { type: DataTypes.STRING, allowNull: false },
        path: { type: DataTypes.TEXT, allowNull: false },
        statusCode: { type: DataTypes.INTEGER, allowNull: false },
        ipAddress: { type: DataTypes.STRING, allowNull: true },
        durationMs: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        scopesUsed: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("platform_api_request_logs", ["companyId", "createdAt"], { name: "idx_plt_api_log_comp" });
    }

    if (!hasTable("platform_custom_fields")) {
      await queryInterface.createTable("platform_custom_fields", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        entityType: { type: DataTypes.STRING, allowNull: false, defaultValue: "contact" },
        fieldKey: { type: DataTypes.STRING, allowNull: false },
        label: { type: DataTypes.STRING, allowNull: false },
        fieldType: { type: DataTypes.STRING, allowNull: false, defaultValue: "text" },
        options: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        isRequired: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        usableInFilters: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        usableInAutomations: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("platform_custom_fields", ["companyId", "entityType", "fieldKey"], { unique: true, name: "idx_plt_cf_unique" });
    }

    if (!hasTable("platform_custom_roles")) {
      await queryInterface.createTable("platform_custom_roles", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        matrix: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        isSystem: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_departments")) {
      await queryInterface.createTable("platform_departments", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        queueId: { type: DataTypes.INTEGER, allowNull: true },
        name: { type: DataTypes.STRING, allowNull: false },
        teamName: { type: DataTypes.STRING, allowNull: true },
        description: { type: DataTypes.TEXT, allowNull: true },
        distributionMode: { type: DataTypes.STRING, allowNull: false, defaultValue: "round_robin" },
        whatsappIds: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        attendantUserIds: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        workingHours: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        greetingMessage: { type: DataTypes.TEXT, allowNull: true },
        awayMessage: { type: DataTypes.TEXT, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_lgpd_records")) {
      await queryInterface.createTable("platform_lgpd_records", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        contactId: { type: DataTypes.INTEGER, allowNull: true },
        subjectIdentifier: { type: DataTypes.STRING, allowNull: false },
        recordType: { type: DataTypes.STRING, allowNull: false },
        consentGranted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        channel: { type: DataTypes.STRING, allowNull: true },
        reason: { type: DataTypes.TEXT, allowNull: true },
        exportedPayload: { type: DataTypes.JSONB, allowNull: true },
        executedByUserId: { type: DataTypes.INTEGER, allowNull: true },
        executedAt: { type: DataTypes.DATE, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("platform_lgpd_records", ["companyId", "recordType", "subjectIdentifier"], { name: "idx_plt_lgpd_comp_sub" });
    }

    if (!hasTable("platform_embed_configs")) {
      await queryInterface.createTable("platform_embed_configs", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        embedType: { type: DataTypes.STRING, allowNull: false, defaultValue: "whatsapp_widget" },
        publicKey: { type: DataTypes.STRING, allowNull: false, unique: true },
        allowedDomains: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        scopes: { type: DataTypes.JSONB, allowNull: false, defaultValue: ["widget:chat"] },
        whatsappId: { type: DataTypes.INTEGER, allowNull: true },
        themeColor: { type: DataTypes.STRING, allowNull: false, defaultValue: "#2563EB" },
        welcomeText: { type: DataTypes.STRING, allowNull: true },
        accessCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        lastAccessedAt: { type: DataTypes.DATE, allowNull: true },
        lastOrigin: { type: DataTypes.STRING, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_audio_assets")) {
      await queryInterface.createTable("platform_audio_assets", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        title: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: "geral" },
        fileUrl: { type: DataTypes.TEXT, allowNull: false },
        durationSeconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        transcription: { type: DataTypes.TEXT, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_help_tickets")) {
      await queryInterface.createTable("platform_help_tickets", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        subject: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: "suporte" },
        priority: { type: DataTypes.STRING, allowNull: false, defaultValue: "normal" },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "open" },
        description: { type: DataTypes.TEXT, allowNull: true },
        resolutionNote: { type: DataTypes.TEXT, allowNull: true },
        slaDueAt: { type: DataTypes.DATE, allowNull: true },
        resolvedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("platform_kb_articles")) {
      await queryInterface.createTable("platform_kb_articles", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: true },
        kind: { type: DataTypes.STRING, allowNull: false, defaultValue: "kb" },
        title: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: "geral" },
        content: { type: DataTypes.TEXT, allowNull: false },
        statusTag: { type: DataTypes.STRING, allowNull: true },
        isPublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }
  },

  down: async (queryInterface) => {
    for (const t of [
      "platform_kb_articles",
      "platform_help_tickets",
      "platform_audio_assets",
      "platform_embed_configs",
      "platform_lgpd_records",
      "platform_departments",
      "platform_custom_roles",
      "platform_custom_fields",
      "platform_api_request_logs",
      "platform_webhook_deliveries",
      "platform_webhooks"
    ]) {
      await queryInterface.dropTable(t).catch(() => {});
    }
  }
};
