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
    // 1. Users presence & simultaneous limit
    await addColIfMissing(queryInterface, "Users", "presenceStatus", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "available"
    });
    await addColIfMissing(queryInterface, "Users", "maxConcurrentTickets", {
      type: Sequelize.INTEGER,
      allowNull: true
    });

    // 2. Contacts sentiment & AI memory
    await addColIfMissing(queryInterface, "Contacts", "sentiment", {
      type: Sequelize.STRING,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Contacts", "aiMemory", {
      type: Sequelize.JSONB,
      allowNull: true
    });

    // 3. Tickets protocol, priority, SLA & sentiment metrics
    await addColIfMissing(queryInterface, "Tickets", "protocol", {
      type: Sequelize.STRING,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "priority", {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "medium"
    });
    await addColIfMissing(queryInterface, "Tickets", "firstResponseAt", {
      type: Sequelize.DATE,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "firstResponseSeconds", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "resolutionSeconds", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "slaFirstResponseMinutes", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "slaResolutionMinutes", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "slaBreached", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });
    await addColIfMissing(queryInterface, "Tickets", "aiHandoffAt", {
      type: Sequelize.DATE,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "sentiment", {
      type: Sequelize.STRING,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "sentimentScore", {
      type: Sequelize.FLOAT,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "Tickets", "aiSummary", {
      type: Sequelize.TEXT,
      allowNull: true
    });

    // 4. CallHistory transcription & status
    await addColIfMissing(queryInterface, "CallHistory", "durationSeconds", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "CallHistory", "callStatus", {
      type: Sequelize.STRING,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "CallHistory", "transcription", {
      type: Sequelize.TEXT,
      allowNull: true
    });
    await addColIfMissing(queryInterface, "CallHistory", "summary", {
      type: Sequelize.TEXT,
      allowNull: true
    });

    // 5. agent_presence_logs
    if (!(await tableExists(queryInterface, "agent_presence_logs"))) {
      await queryInterface.createTable("agent_presence_logs", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        userId: { type: Sequelize.INTEGER, allowNull: false },
        status: { type: Sequelize.STRING, allowNull: false },
        previousStatus: { type: Sequelize.STRING, allowNull: true },
        startedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        endedAt: { type: Sequelize.DATE, allowNull: true },
        durationSeconds: { type: Sequelize.INTEGER, allowNull: true },
        note: { type: Sequelize.TEXT, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("agent_presence_logs", ["companyId", "userId", "startedAt"]);
    }

    // 6. sla_policies
    if (!(await tableExists(queryInterface, "sla_policies"))) {
      await queryInterface.createTable("sla_policies", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        queueId: { type: Sequelize.INTEGER, allowNull: true },
        priority: { type: Sequelize.STRING, allowNull: false, defaultValue: "medium" },
        firstResponseMinutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 15 },
        resolutionMinutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 240 },
        businessHoursOnly: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        businessHours: { type: Sequelize.JSONB, allowNull: true },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("sla_policies", ["companyId", "queueId", "priority"]);
    }

    // 7. satisfaction_surveys
    if (!(await tableExists(queryInterface, "satisfaction_surveys"))) {
      await queryInterface.createTable("satisfaction_surveys", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        triggerOnClose: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        queueIds: { type: Sequelize.JSONB, allowNull: true },
        introMessage: { type: Sequelize.TEXT, allowNull: true },
        questions: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
        active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("satisfaction_surveys", ["companyId", "active"]);
    }

    // 8. satisfaction_responses
    if (!(await tableExists(queryInterface, "satisfaction_responses"))) {
      await queryInterface.createTable("satisfaction_responses", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        surveyId: { type: Sequelize.INTEGER, allowNull: false },
        ticketId: { type: Sequelize.INTEGER, allowNull: true },
        contactId: { type: Sequelize.INTEGER, allowNull: true },
        userId: { type: Sequelize.INTEGER, allowNull: true },
        queueId: { type: Sequelize.INTEGER, allowNull: true },
        token: { type: Sequelize.STRING, allowNull: false, unique: true },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: "pending" },
        overallScore: { type: Sequelize.FLOAT, allowNull: true },
        answers: { type: Sequelize.JSONB, allowNull: true },
        sentAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        respondedAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("satisfaction_responses", ["companyId", "status"]);
      await queryInterface.addIndex("satisfaction_responses", ["ticketId"]);
    }

    // 9. conversation_kanban_configs
    if (!(await tableExists(queryInterface, "conversation_kanban_configs"))) {
      await queryInterface.createTable("conversation_kanban_configs", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: Sequelize.INTEGER, allowNull: false },
        userId: { type: Sequelize.INTEGER, allowNull: true },
        groupBy: { type: Sequelize.STRING, allowNull: false, defaultValue: "status" },
        columns: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addIndex("conversation_kanban_configs", ["companyId", "groupBy"]);
    }
  },

  down: async (queryInterface) => {
    for (const table of [
      "conversation_kanban_configs",
      "satisfaction_responses",
      "satisfaction_surveys",
      "sla_policies",
      "agent_presence_logs"
    ]) {
      if (await tableExists(queryInterface, table)) {
        await queryInterface.dropTable(table);
      }
    }
  }
};
