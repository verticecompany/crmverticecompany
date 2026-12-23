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

@Table({ tableName: "wl_billable_products" })
class WlBillableProduct extends Model<WlBillableProduct> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @Column
  code: string;

  @Column
  name: string;

  @Default("module")
  @Column
  category: string;

  @Default("un")
  @Column
  unitLabel: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  costPrice: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  salePrice: number;

  @Default(0)
  @Column
  includedQuotaDefault: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 4))
  overagePrice: number;

  @Default("monthly")
  @Column
  billingCycle: string;

  @Column
  moduleFlagKey: string;

  @Default(true)
  @Column
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlBillableProduct;
