const { DataTypes } = require("sequelize");

module.exports = {
  up: async (queryInterface) => {
    const tables = await queryInterface.showAllTables();
    const hasTable = (name) => tables.includes(name);

    if (!hasTable("wl_billable_products")) {
      await queryInterface.createTable("wl_billable_products", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        code: { type: DataTypes.STRING, allowNull: false },
        name: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: "module" },
        unitLabel: { type: DataTypes.STRING, allowNull: false, defaultValue: "un" },
        costPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        salePrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        includedQuotaDefault: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        overagePrice: { type: DataTypes.DECIMAL(12, 4), allowNull: false, defaultValue: 0 },
        billingCycle: { type: DataTypes.STRING, allowNull: false, defaultValue: "monthly" },
        moduleFlagKey: { type: DataTypes.STRING, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("wl_billable_products", ["companyId", "code"], { unique: true, name: "idx_wl_prod_comp_code" });
    }

    if (!hasTable("wl_price_tables")) {
      await queryInterface.createTable("wl_price_tables", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        items: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("wl_plan_quotas")) {
      await queryInterface.createTable("wl_plan_quotas", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        ownerCompanyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        planId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Plans", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        priceTableId: { type: DataTypes.INTEGER, allowNull: true },
        includedUsers: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
        includedConnections: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        includedQueues: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
        includedStorageMb: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1024 },
        includedAiCredits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1000 },
        includedSmsCredits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        modulePricing: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        overageRates: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("wl_plan_quotas", ["ownerCompanyId", "planId"], { unique: true, name: "idx_wl_plan_quota_unique" });
    }

    if (!hasTable("wl_coupons")) {
      await queryInterface.createTable("wl_coupons", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        code: { type: DataTypes.STRING, allowNull: false },
        kind: { type: DataTypes.STRING, allowNull: false, defaultValue: "coupon" },
        discountType: { type: DataTypes.STRING, allowNull: false, defaultValue: "percent" },
        value: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        maxUses: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
        usedCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        targetCompanyId: { type: DataTypes.INTEGER, allowNull: true },
        validUntil: { type: DataTypes.DATE, allowNull: true },
        effectiveDate: { type: DataTypes.DATE, allowNull: true },
        appliedAt: { type: DataTypes.DATE, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("wl_tenant_subscriptions")) {
      await queryInterface.createTable("wl_tenant_subscriptions", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        ownerCompanyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        targetCompanyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        planId: { type: DataTypes.INTEGER, allowNull: true },
        priceTableId: { type: DataTypes.INTEGER, allowNull: true },
        couponId: { type: DataTypes.INTEGER, allowNull: true },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "active" },
        billingDay: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        trialEndsAt: { type: DataTypes.DATE, allowNull: true },
        nextBillingAt: { type: DataTypes.DATE, allowNull: true },
        canceledAt: { type: DataTypes.DATE, allowNull: true },
        cancelReason: { type: DataTypes.STRING, allowNull: true },
        paymentMethod: { type: DataTypes.STRING, allowNull: false, defaultValue: "pix" },
        creditBalance: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        affiliateCode: { type: DataTypes.STRING, allowNull: true },
        commissionPct: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
        splitAccountConfig: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        billingCadenceConfig: { type: DataTypes.JSONB, allowNull: false, defaultValue: { d0: true, d3: true, d7: true, suspendAfterDays: 15 } },
        customOverrides: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("wl_tenant_subscriptions", ["ownerCompanyId", "targetCompanyId"], { unique: true, name: "idx_wl_sub_owner_target" });
    }

    if (!hasTable("wl_monthly_billing_runs")) {
      await queryInterface.createTable("wl_monthly_billing_runs", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        ownerCompanyId: { type: DataTypes.INTEGER, allowNull: false },
        targetCompanyId: { type: DataTypes.INTEGER, allowNull: false },
        periodMonth: { type: DataTypes.STRING, allowNull: false },
        subscriptionId: { type: DataTypes.INTEGER, allowNull: true },
        basePlanAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        enabledModulesAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        overageAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        discountAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        creditAppliedAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        costTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        grossMargin: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        totalBilled: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        usageBreakdown: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        invoiceId: { type: DataTypes.INTEGER, allowNull: true },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "calculated" },
        calculatedAt: { type: DataTypes.DATE, allowNull: false },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("wl_monthly_billing_runs", ["ownerCompanyId", "targetCompanyId", "periodMonth"], { unique: true, name: "idx_wl_run_unique_month" });
    }

    if (!hasTable("wl_billing_invoices")) {
      await queryInterface.createTable("wl_billing_invoices", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        ownerCompanyId: { type: DataTypes.INTEGER, allowNull: false },
        targetCompanyId: { type: DataTypes.INTEGER, allowNull: false },
        billingRunId: { type: DataTypes.INTEGER, allowNull: true },
        periodMonth: { type: DataTypes.STRING, allowNull: false },
        dueDate: { type: DataTypes.DATE, allowNull: false },
        amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        paidAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "open" },
        paymentMethod: { type: DataTypes.STRING, allowNull: false, defaultValue: "pix" },
        pixCopyPaste: { type: DataTypes.TEXT, allowNull: true },
        boletoDigitableLine: { type: DataTypes.STRING, allowNull: true },
        paymentLink: { type: DataTypes.TEXT, allowNull: true },
        nfseNumber: { type: DataTypes.STRING, allowNull: true },
        nfseStatus: { type: DataTypes.STRING, allowNull: false, defaultValue: "none" },
        nfseIssuedAt: { type: DataTypes.DATE, allowNull: true },
        paidAt: { type: DataTypes.DATE, allowNull: true },
        externalReconciliationNote: { type: DataTypes.TEXT, allowNull: true },
        reconciledByUserId: { type: DataTypes.INTEGER, allowNull: true },
        cadenceRemindersSent: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
        splitBreakdown: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("wl_billing_invoices", ["ownerCompanyId", "targetCompanyId", "periodMonth"], { name: "idx_wl_inv_period" });
    }

    if (!hasTable("wl_wallet_commissions")) {
      await queryInterface.createTable("wl_wallet_commissions", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        ownerCompanyId: { type: DataTypes.INTEGER, allowNull: false },
        targetCompanyId: { type: DataTypes.INTEGER, allowNull: true },
        invoiceId: { type: DataTypes.INTEGER, allowNull: true },
        entryType: { type: DataTypes.STRING, allowNull: false },
        affiliateCode: { type: DataTypes.STRING, allowNull: true },
        amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "pending" },
        settledAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("fin_categories")) {
      await queryInterface.createTable("fin_categories", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        type: { type: DataTypes.STRING, allowNull: false, defaultValue: "expense" },
        color: { type: DataTypes.STRING, allowNull: false, defaultValue: "#2563EB" },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("fin_bank_accounts")) {
      await queryInterface.createTable("fin_bank_accounts", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        name: { type: DataTypes.STRING, allowNull: false },
        bankName: { type: DataTypes.STRING, allowNull: true },
        agency: { type: DataTypes.STRING, allowNull: true },
        accountNumber: { type: DataTypes.STRING, allowNull: true },
        initialBalance: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        currentBalance: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
    }

    if (!hasTable("fin_transactions")) {
      await queryInterface.createTable("fin_transactions", {
        id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        companyId: { type: DataTypes.INTEGER, allowNull: false, references: { model: "Companies", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE" },
        bankAccountId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "fin_bank_accounts", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        categoryId: { type: DataTypes.INTEGER, allowNull: true, references: { model: "fin_categories", key: "id" }, onUpdate: "CASCADE", onDelete: "SET NULL" },
        type: { type: DataTypes.STRING, allowNull: false, defaultValue: "payable" },
        description: { type: DataTypes.STRING, allowNull: false },
        counterpartyName: { type: DataTypes.STRING, allowNull: true },
        counterpartyDocument: { type: DataTypes.STRING, allowNull: true },
        dueDate: { type: DataTypes.DATE, allowNull: false },
        paidAt: { type: DataTypes.DATE, allowNull: true },
        amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        paidAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: "pending" },
        isReconciled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        reconciledAt: { type: DataTypes.DATE, allowNull: true },
        bankStatementRef: { type: DataTypes.STRING, allowNull: true },
        nfseNumber: { type: DataTypes.STRING, allowNull: true },
        nfseStatus: { type: DataTypes.STRING, allowNull: false, defaultValue: "none" },
        paymentMethod: { type: DataTypes.STRING, allowNull: true },
        notes: { type: DataTypes.TEXT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: false },
        updatedAt: { type: DataTypes.DATE, allowNull: false }
      });
      await queryInterface.addIndex("fin_transactions", ["companyId", "dueDate", "status"], { name: "idx_fin_tx_comp_due" });
    }
  },

  down: async (queryInterface) => {
    for (const t of [
      "fin_transactions",
      "fin_bank_accounts",
      "fin_categories",
      "wl_wallet_commissions",
      "wl_billing_invoices",
      "wl_monthly_billing_runs",
      "wl_tenant_subscriptions",
      "wl_coupons",
      "wl_plan_quotas",
      "wl_price_tables",
      "wl_billable_products"
    ]) {
      await queryInterface.dropTable(t).catch(() => {});
    }
  }
};
