import {
  Table,
  Column,
  Model,
  PrimaryKey,
  AutoIncrement,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  DataType,
  Default
} from "sequelize-typescript";
import Company from "./Company";
import Plan from "./Plan";

@Table({ tableName: "wl_tenant_subscriptions" })
class WlTenantSubscription extends Model<WlTenantSubscription> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  ownerCompanyId: number;

  @ForeignKey(() => Company)
  @Column
  targetCompanyId: number;

  @BelongsTo(() => Company, "targetCompanyId")
  targetCompany: Company;

  @ForeignKey(() => Plan)
  @Column
  planId: number;

  @BelongsTo(() => Plan)
  plan: Plan;

  @Column
  priceTableId: number;

  @Column
  couponId: number;

  @Default("active")
  @Column
  status: string;

  @Default(1)
  @Column
  billingDay: number;

  @Column
  trialEndsAt: Date;

  @Column
  nextBillingAt: Date;

  @Column
  canceledAt: Date;

  @Column
  cancelReason: string;

  @Default("pix")
  @Column
  paymentMethod: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  creditBalance: number;

  @Column
  affiliateCode: string;

  @Default(0)
  @Column(DataType.DECIMAL(6, 2))
  commissionPct: number;

  @Default({})
  @Column(DataType.JSONB)
  splitAccountConfig: Record<string, any>;

  @Default({ d0: true, d3: true, d7: true, suspendAfterDays: 15 })
  @Column(DataType.JSONB)
  billingCadenceConfig: Record<string, any>;

  @Default({})
  @Column(DataType.JSONB)
  customOverrides: Record<string, any>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlTenantSubscription;
