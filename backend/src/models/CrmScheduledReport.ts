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

@Table({ tableName: "crm_scheduled_reports" })
class CrmScheduledReport extends Model<CrmScheduledReport> {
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

  @Default("sales")
  @Column
  reportType: string;

  @Default("weekly")
  @Column
  frequency: string;

  @Default([])
  @Column(DataType.JSONB)
  recipientEmails: string[];

  @AllowNull(true)
  @Column(DataType.JSONB)
  filters: Record<string, any> | null;

  @Default(true)
  @Column
  active: boolean;

  @AllowNull(true)
  @Column
  lastSentAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmScheduledReport;
