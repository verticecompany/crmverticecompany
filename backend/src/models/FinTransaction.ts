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
import FinBankAccount from "./FinBankAccount";
import FinCategory from "./FinCategory";

@Table({ tableName: "fin_transactions" })
class FinTransaction extends Model<FinTransaction> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @ForeignKey(() => FinBankAccount)
  @Column
  bankAccountId: number;

  @BelongsTo(() => FinBankAccount)
  bankAccount: FinBankAccount;

  @ForeignKey(() => FinCategory)
  @Column
  categoryId: number;

  @BelongsTo(() => FinCategory)
  category: FinCategory;

  @Default("payable")
  @Column
  type: string;

  @Column
  description: string;

  @Column
  counterpartyName: string;

  @Column
  counterpartyDocument: string;

  @Column
  dueDate: Date;

  @Column
  paidAt: Date;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  amount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  paidAmount: number;

  @Default("pending")
  @Column
  status: string;

  @Default(false)
  @Column
  isReconciled: boolean;

  @Column
  reconciledAt: Date;

  @Column
  bankStatementRef: string;

  @Column
  nfseNumber: string;

  @Default("none")
  @Column
  nfseStatus: string;

  @Column
  paymentMethod: string;

  @Column(DataType.TEXT)
  notes: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default FinTransaction;
