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

@Table({ tableName: "wl_billing_invoices" })
class WlBillingInvoice extends Model<WlBillingInvoice> {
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
  billingRunId: number;

  @Column
  periodMonth: string;

  @Column
  dueDate: Date;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  amount: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  paidAmount: number;

  @Default("open")
  @Column
  status: string;

  @Default("pix")
  @Column
  paymentMethod: string;

  @Column(DataType.TEXT)
  pixCopyPaste: string;

  @Column
  boletoDigitableLine: string;

  @Column(DataType.TEXT)
  paymentLink: string;

  @Column
  nfseNumber: string;

  @Default("none")
  @Column
  nfseStatus: string;

  @Column
  nfseIssuedAt: Date;

  @Column
  paidAt: Date;

  @Column(DataType.TEXT)
  externalReconciliationNote: string;

  @Column
  reconciledByUserId: number;

  @Default([])
  @Column(DataType.JSONB)
  cadenceRemindersSent: any[];

  @Default({})
  @Column(DataType.JSONB)
  splitBreakdown: Record<string, any>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default WlBillingInvoice;
