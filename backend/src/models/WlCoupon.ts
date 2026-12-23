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

@Table({ tableName: "wl_coupons" })
class WlCoupon extends Model<WlCoupon> {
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

  @Default("coupon")
  @Column
  kind: string;

  @Default("percent")
  @Column
  discountType: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  value: number;

  @Default(100)
  @Column
  maxUses: number;

  @Default(0)
  @Column
  usedCount: number;

  @Column
  targetCompanyId: number;

  @Column
  validUntil: Date;

  @Column
  effectiveDate: Date;

  @Column
  appliedAt: Date;

  @Default(true)
  @Column
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlCoupon;
