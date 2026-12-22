import {
  AllowNull,
  AutoIncrement,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt
} from "sequelize-typescript";
import Company from "./Company";
import LeadSale from "./LeadSale";
import Contact from "./Contact";

@Table({ tableName: "crm_documents" })
class CrmDocument extends Model<CrmDocument> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @AllowNull(true)
  @Column
  templateId: number | null;

  @ForeignKey(() => LeadSale)
  @AllowNull(true)
  @Column
  leadSaleId: number | null;

  @BelongsTo(() => LeadSale)
  leadSale: LeadSale;

  @ForeignKey(() => Contact)
  @AllowNull(true)
  @Column
  contactId: number | null;

  @BelongsTo(() => Contact)
  contact: Contact;

  @AllowNull(true)
  @Column
  createdById: number | null;

  @AllowNull(false)
  @Column
  title: string;

  @Default("proposal")
  @Column
  docType: string;

  @AllowNull(false)
  @Column(DataType.TEXT)
  renderedHtml: string;

  @AllowNull(true)
  @Column(DataType.JSONB)
  items: Array<{
    inventoryId?: number;
    name: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
    costPrice?: number;
    recurrence?: string;
    subtotal: number;
  }> | null;

  @Default(0)
  @Column(DataType.DECIMAL)
  totalValue: number;

  @Default("draft")
  @Column
  status: string;

  @AllowNull(false)
  @Column
  signToken: string;

  @AllowNull(true)
  @Column
  signerName: string | null;

  @AllowNull(true)
  @Column
  signerDocument: string | null;

  @AllowNull(true)
  @Column
  signerEmail: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  signatureDataUrl: string | null;

  @AllowNull(true)
  @Column
  signerIp: string | null;

  @AllowNull(true)
  @Column
  sentAt: Date | null;

  @AllowNull(true)
  @Column
  signedAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmDocument;
