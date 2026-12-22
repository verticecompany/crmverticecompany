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

@Table({ tableName: "capi_event_logs" })
class CapiEventLog extends Model<CapiEventLog> {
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
  pixelId: string | null;

  @AllowNull(false)
  @Column
  eventName: string;

  @AllowNull(false)
  @Column
  eventId: string;

  @Default("form")
  @Column
  sourceType: string;

  @AllowNull(true)
  @Column
  sourceId: number | null;

  @AllowNull(true)
  @Column
  contactId: number | null;

  @AllowNull(true)
  @Column
  leadSaleId: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  hashedUserData: Record<string, any> | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  customData: Record<string, any> | null;

  @Default("sent")
  @Column
  status: string;

  @AllowNull(true)
  @Column
  httpStatus: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  responsePayload: Record<string, any> | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  errorMessage: string | null;

  @Default(false)
  @Column
  isTest: boolean;

  @AllowNull(true)
  @Column
  testEventCode: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CapiEventLog;
