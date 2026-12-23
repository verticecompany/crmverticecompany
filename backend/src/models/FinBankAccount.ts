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

@Table({ tableName: "fin_bank_accounts" })
class FinBankAccount extends Model<FinBankAccount> {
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
  name: string;

  @Column
  bankName: string;

  @Column
  agency: string;

  @Column
  accountNumber: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  initialBalance: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  currentBalance: number;

  @Default(true)
  @Column
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default FinBankAccount;
