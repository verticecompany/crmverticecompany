import {
  Table,
  Column,
  Model,
  PrimaryKey,
  AutoIncrement,
  CreatedAt,
  UpdatedAt,
  DataType,
  Default
} from "sequelize-typescript";

@Table({ tableName: "wl_wallet_commissions" })
class WlWalletCommission extends Model<WlWalletCommission> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @Column
  ownerCompanyId: number;

  @Column
  targetCompanyId: number;

  @Column
  invoiceId: number;

  @Column
  entryType: string;

  @Column
  affiliateCode: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  amount: number;

  @Column(DataType.TEXT)
  description: string;

  @Default("pending")
  @Column
  status: string;

  @Column
  settledAt: Date;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlWalletCommission;
