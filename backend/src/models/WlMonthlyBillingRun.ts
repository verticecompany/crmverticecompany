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

@Table({ tableName: "wl_monthly_billing_runs" })
class WlMonthlyBillingRun extends Model<WlMonthlyBillingRun> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @Column
  ownerCompanyId: number;

  @ForeignKey(() => Company)
  @Column
  targetCompanyId: number;

  @BelongsTo(() => Company, "targetCompanyId")
  targetCompany: Company;

  @Column
  periodMonth: string;

  @Column
  subscriptionId: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  basePlanAmount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  enabledModulesAmount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  overageAmount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  discountAmount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  creditAppliedAmount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  costTotal: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  grossMargin: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  totalBilled: number;

  @Default({})
  @Column(DataType.JSONB)
  usageBreakdown: Record<string, any>;

  @Column
  invoiceId: number;

  @Default("calculated")
  @Column
  status: string;

  @Column
  calculatedAt: Date;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlMonthlyBillingRun;
