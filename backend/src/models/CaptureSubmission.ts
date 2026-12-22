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

@Table({ tableName: "capture_submissions" })
class CaptureSubmission extends Model<CaptureSubmission> {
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

  @Default("form")
  @Column
  sourceType: string;

  @AllowNull(true)
  @Column
  formId: number | null;

  @AllowNull(true)
  @Column
  metaLeadFormId: number | null;

  @AllowNull(true)
  @Column
  metaLeadgenId: string | null;

  @AllowNull(true)
  @Column
  contactId: number | null;

  @AllowNull(true)
  @Column
  leadSaleId: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  payload: Record<string, any> | null;

  @Default(0)
  @Column
  computedScore: number;

  @Default(true)
  @Column
  qualified: boolean;

  @Default(false)
  @Column
  deduplicated: boolean;

  @Default("created")
  @Column
  status: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  errorMessage: string | null;

  @AllowNull(true)
  @Column
  webhookStatus: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  webhookResponse: Record<string, any> | null;

  @AllowNull(true)
  @Column
  utmSource: string | null;

  @AllowNull(true)
  @Column
  utmMedium: string | null;

  @AllowNull(true)
  @Column
  utmCampaign: string | null;

  @AllowNull(true)
  @Column
  utmContent: string | null;

  @AllowNull(true)
  @Column
  utmTerm: string | null;

  @AllowNull(true)
  @Column
  ipAddress: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  userAgent: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CaptureSubmission;
