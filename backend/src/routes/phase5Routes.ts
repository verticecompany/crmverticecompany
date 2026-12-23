import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as Phase5Controller from "../controllers/Phase5Controller";

const phase5Routes = Router();

// ====== BILLING WHITE-LABEL ======
phase5Routes.get("/billing-wl/dashboard", isAuth, Phase5Controller.wlDashboard);
phase5Routes.get("/billing-wl/catalog", isAuth, Phase5Controller.wlCatalogList);
phase5Routes.post("/billing-wl/products", isAuth, Phase5Controller.wlProductSave);
phase5Routes.put("/billing-wl/products/:id", isAuth, Phase5Controller.wlProductSave);
phase5Routes.post("/billing-wl/price-tables", isAuth, Phase5Controller.wlPriceTableSave);
phase5Routes.put("/billing-wl/price-tables/:id", isAuth, Phase5Controller.wlPriceTableSave);
phase5Routes.put("/billing-wl/plan-quotas/:planId", isAuth, Phase5Controller.wlPlanQuotaSave);

phase5Routes.get("/billing-wl/coupons", isAuth, Phase5Controller.wlCouponsList);
phase5Routes.post("/billing-wl/coupons", isAuth, Phase5Controller.wlCouponSave);

phase5Routes.get("/billing-wl/subscriptions", isAuth, Phase5Controller.wlSubscriptionsList);
phase5Routes.post("/billing-wl/subscriptions", isAuth, Phase5Controller.wlSubscriptionSave);

phase5Routes.get("/billing-wl/monthly", isAuth, Phase5Controller.wlMonthlyBillingList);
phase5Routes.post("/billing-wl/monthly/run", isAuth, Phase5Controller.wlMonthlyBillingRun);
phase5Routes.post("/billing-wl/invoices/:id/reconcile-external", isAuth, Phase5Controller.wlInvoiceReconcileExternal);
phase5Routes.post("/billing-wl/invoices/:id/nfse", isAuth, Phase5Controller.wlInvoiceIssueNfse);
phase5Routes.post("/billing-wl/cadence/run", isAuth, Phase5Controller.wlRunCadenceNow);

phase5Routes.get("/billing-wl/wallet", isAuth, Phase5Controller.wlWalletCommissionsList);
phase5Routes.post("/billing-wl/wallet", isAuth, Phase5Controller.wlWalletEntryCreate);

// ====== FINANCEIRO OPERACIONAL DO TENANT ======
phase5Routes.get("/financeiro-pro/cashflow", isAuth, Phase5Controller.finCashFlow);
phase5Routes.get("/financeiro-pro/categories", isAuth, Phase5Controller.finCategoriesList);
phase5Routes.post("/financeiro-pro/categories", isAuth, Phase5Controller.finCategorySave);
phase5Routes.put("/financeiro-pro/categories/:id", isAuth, Phase5Controller.finCategorySave);

phase5Routes.get("/financeiro-pro/banks", isAuth, Phase5Controller.finBanksList);
phase5Routes.post("/financeiro-pro/banks", isAuth, Phase5Controller.finBankSave);
phase5Routes.put("/financeiro-pro/banks/:id", isAuth, Phase5Controller.finBankSave);

phase5Routes.get("/financeiro-pro/transactions", isAuth, Phase5Controller.finTransactionsList);
phase5Routes.post("/financeiro-pro/transactions", isAuth, Phase5Controller.finTransactionCreate);
phase5Routes.post("/financeiro-pro/transactions/:id/settle", isAuth, Phase5Controller.finTransactionSettle);
phase5Routes.post("/financeiro-pro/transactions/:id/reconcile", isAuth, Phase5Controller.finTransactionReconcile);
phase5Routes.post("/financeiro-pro/transactions/:id/nfse", isAuth, Phase5Controller.finTransactionNfse);

// ====== GOVERNANÇA ======
phase5Routes.get("/phase5/governance", isAuth, Phase5Controller.phase5GovernanceGet);
phase5Routes.put("/phase5/governance/permissions", isAuth, Phase5Controller.phase5PermissionsSave);

export default phase5Routes;
