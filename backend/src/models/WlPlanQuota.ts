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

@Table({ tableName: "wl_plan_quotas" })
class WlPlanQuota extends Model<WlPlanQuota> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  ownerCompanyId: number;

  @BelongsTo(() => Company)
  ownerCompany: Company;

  @ForeignKey(() => Plan)
  @Column
  planId: number;

  @BelongsTo(() => Plan)
  plan: Plan;

  @Column
  priceTableId: number;

  @Default(3)
  @Column
  includedUsers: number;

  @Default(1)
  @Column
  includedConnections: number;

  @Default(3)
  @Column
  includedQueues: number;

  @Default(1024)
  @Column
  includedStorageMb: number;

  @Default(1000)
  @Column
  includedAiCredits: number;

  @Default(0)
  @Column
  includedSmsCredits: number;

  @Default({})
  @Column(DataType.JSONB)
  modulePricing: Record<string, { enabled: boolean; price: number }>;

  @Default({})
  @Column(DataType.JSONB)
  overageRates: Record<string, number>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlPlanQuota;
