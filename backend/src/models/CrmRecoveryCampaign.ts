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

@Table({ tableName: "crm_recovery_campaigns" })
class CrmRecoveryCampaign extends Model<CrmRecoveryCampaign> {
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

  @AllowNull(false)
  @Column
  name: string;

  @Default(true)
  @Column
  active: boolean;

  @Default(7)
  @Column
  inactivityDays: number;

  @AllowNull(true)
  @Column(DataType.JSONB)
  queueIds: number[] | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  tagNames: string[] | null;

  @AllowNull(false)
  @Column(DataType.TEXT)
  messageTemplate: string;

  @AllowNull(true)
  @Column
  metaTemplateName: string | null;

  @Default(50)
  @Column
  dailyLimit: number;

  @Default(0)
  @Column
  sendsToday: number;

  @AllowNull(true)
  @Column(DataType.DATEONLY)
  lastRunDate: string | null;

  @Default(true)
  @Column
  respectWindow24h: boolean;

  @Default(0)
  @Column
  totalSent: number;

  @Default(0)
  @Column
  totalRecovered: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmRecoveryCampaign;
