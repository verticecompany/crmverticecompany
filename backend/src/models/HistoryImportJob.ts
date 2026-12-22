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
import Whatsapp from "./Whatsapp";

@Table({ tableName: "history_import_jobs" })
class HistoryImportJob extends Model<HistoryImportJob> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @ForeignKey(() => Whatsapp)
  @Column
  whatsappId: number;

  @BelongsTo(() => Whatsapp)
  whatsapp: Whatsapp;

  @Column
  userId: number;

  @Default("queued")
  @Column
  status: string;

  @Column
  fromDate: Date;

  @Column
  toDate: Date;

  @Default(false)
  @Column
  includeGroups: boolean;

  @Default(0)
  @Column
  totalFound: number;

  @Default(0)
  @Column
  importedCount: number;

  @Default(0)
  @Column
  duplicateCount: number;

  @Default(0)
  @Column
  errorCount: number;

  @Default([])
  @Column(DataType.JSONB)
  duplicateReport: any[];

  @Column(DataType.TEXT)
  errorMessage: string;

  @Column
  startedAt: Date;

  @Column
  finishedAt: Date;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default HistoryImportJob;
