const { DataTypes } = require("sequelize");

module.exports = {
  up: async (queryInterface) => {
    const tables = await queryInterface.showAllTables();
    const hasTable = (name) => tables.includes(name);

    if (!hasTable("scheduling_calendars")) {
      await queryInterface.createTable("scheduling_calendars", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        unitName: { type: DataTypes.STRING, allowNull: true },
        slug: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        timezone: { type: DataTypes.STRING, allowNull: false, defaultValue: "America/Sao_Paulo" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: true },
        googleConnectionId: { type: DataTypes.INTEGER, allowNull: true },
        googleCalendarId: { type: DataTypes.STRING, allowNull: true, defaultValue: "primary" },
        workingHours: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        minNoticeMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 60 },
        maxAdvanceDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 60 },
        allowReschedule: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        autoConfirm: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        reminderLeadMinutes: { type: DataTypes.JSONB, allowNull: false, defaultValue: [1440, 120] },
        reminderChannels: { type: DataTypes.JSONB, allowNull: false, defaultValue: ["whatsapp"] },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("scheduling_calendars", ["companyId", "slug"], { unique: true, name: "idx_sched_cal_company_slug" });
    }

    if (!hasTable("scheduling_professionals")) {
      await queryInterface.createTable("scheduling_professionals", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        calendarId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "scheduling_calendars", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        name: { type: DataTypes.STRING, allowNull: false },
        email: { type: DataTypes.STRING, allowNull: true },
        phone: { type: DataTypes.STRING, allowNull: true },
        specialty: { type: DataTypes.STRING, allowNull: true },
        workingHours: { type: DataTypes.JSONB, allowNull: true },
        googleCalendarId: { type: DataTypes.STRING, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("scheduling_professionals", ["companyId", "calendarId"], { name: "idx_sched_prof_company_cal" });
    }

    if (!hasTable("scheduling_services")) {
      await queryInterface.createTable("scheduling_services", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        calendarId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "scheduling_calendars", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        inventoryItemId: { type: DataTypes.INTEGER, allowNull: true },
        name: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        durationMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
        bufferBeforeMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        bufferAfterMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
        price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        color: { type: DataTypes.STRING, allowNull: false, defaultValue: "#2563EB" },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("scheduling_services", ["companyId", "calendarId"], { name: "idx_sched_srv_company_cal" });
    }

    if (!hasTable("scheduling_appointments")) {
      await queryInterface.createTable("scheduling_appointments", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        calendarId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "scheduling_calendars", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        professionalId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "scheduling_professionals", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        serviceId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "scheduling_services", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        contactId: { type: DataTypes.INTEGER, allowNull: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: true },
        leadSaleId: { type: DataTypes.INTEGER, allowNull: true },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        customerName: { type: DataTypes.STRING, allowNull: false },
        customerPhone: { type: DataTypes.STRING, allowNull: true },
        customerEmail: { type: DataTypes.STRING, allowNull: true },
        startAt: { type: DataTypes.DATE, allowNull: false },
        endAt: { type: DataTypes.DATE, allowNull: false },
        bufferEndAt: { type: DataTypes.DATE, allowNull: false },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "scheduled" },
        notes: { type: DataTypes.TEXT, allowNull: true },
        publicToken: { type: DataTypes.STRING, allowNull: false, unique: true },
        recurrenceRule: { type: DataTypes.STRING, allowNull: false, defaultValue: "none" },
        recurrenceCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        recurrenceGroupId: { type: DataTypes.STRING, allowNull: true },
        reminder24hSentAt: { type: DataTypes.DATE, allowNull: true },
        reminder2hSentAt: { type: DataTypes.DATE, allowNull: true },
        confirmedAt: { type: DataTypes.DATE, allowNull: true },
        canceledAt: { type: DataTypes.DATE, allowNull: true },
        cancelReason: { type: DataTypes.STRING, allowNull: true },
        rescheduledCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        googleEventId: { type: DataTypes.STRING, allowNull: true },
        googleHtmlLink: { type: DataTypes.TEXT, allowNull: true },
        price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        source: { type: DataTypes.STRING, allowNull: false, defaultValue: "manual" },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("scheduling_appointments", ["companyId", "calendarId", "startAt"], { name: "idx_sched_appt_company_cal_start" });
      await queryInterface.addIndex("scheduling_appointments", ["companyId", "status"], { name: "idx_sched_appt_company_status" });
    }

    if (!hasTable("instance_health_snapshots")) {
      await queryInterface.createTable("instance_health_snapshots", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Whatsapps", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        channel: { type: DataTypes.STRING, allowNull: true },
        qualityRating: { type: DataTypes.STRING, allowNull: false, defaultValue: "UNKNOWN" },
        messagingLimit: { type: DataTypes.STRING, allowNull: true },
        statusSnapshot: { type: DataTypes.STRING, allowNull: true },
        riskScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        riskLevel: { type: DataTypes.STRING, allowNull: false, defaultValue: "healthy" },
        blockedCount24h: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        reportCount24h: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        failureRate24h: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
        recommendations: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        alertTriggered: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        syncedAt: { type: DataTypes.DATE, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("instance_health_snapshots", ["companyId", "whatsappId", "syncedAt"], { name: "idx_inst_health_comp_wpp" });
    }

    if (!hasTable("chip_warmup_plans")) {
      await queryInterface.createTable("chip_warmup_plans", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Whatsapps", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "active" },
        currentDay: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        totalDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 21 },
        startDailyTarget: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
        dailyIncrement: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
        maxDailyLimit: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 300 },
        sentToday: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        receivedToday: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        lastResetDate: { type: DataTypes.STRING, allowNull: true },
        lastProgressAt: { type: DataTypes.DATE, allowNull: true },
        notes: { type: DataTypes.TEXT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("chip_warmup_plans", ["companyId", "whatsappId"], { name: "idx_warmup_comp_wpp" });
    }

    if (!hasTable("channel_usage_logs")) {
      await queryInterface.createTable("channel_usage_logs", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: true },
        channel: { type: DataTypes.STRING, allowNull: false, defaultValue: "whatsapp_oficial" },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: "utility" },
        quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        unitCostUsd: { type: DataTypes.DECIMAL(10, 4), allowNull: false, defaultValue: 0 },
        totalCostBrl: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        periodDate: { type: DataTypes.STRING, allowNull: false },
        referenceId: { type: DataTypes.STRING, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("channel_usage_logs", ["companyId", "periodDate", "category"], { name: "idx_usage_comp_date_cat" });
    }

    if (!hasTable("monitored_whatsapp_groups")) {
      await queryInterface.createTable("monitored_whatsapp_groups", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Whatsapps", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        groupJid: { type: DataTypes.STRING, allowNull: false },
        subject: { type: DataTypes.STRING, allowNull: false },
        participantsCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        isMonitored: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        allowBotReply: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        autoExtractLeads: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        queueId: { type: DataTypes.INTEGER, allowNull: true },
        messagesCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        lastMessageAt: { type: DataTypes.DATE, allowNull: true },
        metadata: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("monitored_whatsapp_groups", ["companyId", "whatsappId", "groupJid"], { unique: true, name: "idx_monitored_grp_unique" });
    }

    if (!hasTable("history_import_jobs")) {
      await queryInterface.createTable("history_import_jobs", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        whatsappId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Whatsapps", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "queued" },
        fromDate: { type: DataTypes.DATE, allowNull: true },
        toDate: { type: DataTypes.DATE, allowNull: true },
        includeGroups: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        totalFound: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        importedCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        duplicateCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        errorCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        duplicateReport: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        errorMessage: { type: DataTypes.TEXT, allowNull: true },
        startedAt: { type: DataTypes.DATE, allowNull: true },
        finishedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("history_import_jobs", ["companyId", "whatsappId"], { name: "idx_hist_import_comp_wpp" });
    }
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable("history_import_jobs").catch(() => {});
    await queryInterface.dropTable("monitored_whatsapp_groups").catch(() => {});
    await queryInterface.dropTable("channel_usage_logs").catch(() => {});
    await queryInterface.dropTable("chip_warmup_plans").catch(() => {});
    await queryInterface.dropTable("instance_health_snapshots").catch(() => {});
    await queryInterface.dropTable("scheduling_appointments").catch(() => {});
    await queryInterface.dropTable("scheduling_services").catch(() => {});
    await queryInterface.dropTable("scheduling_professionals").catch(() => {});
    await queryInterface.dropTable("scheduling_calendars").catch(() => {});
  }
};
