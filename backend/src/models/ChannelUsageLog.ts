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

@Table({ tableName: "channel_usage_logs" })
class ChannelUsageLog extends Model<ChannelUsageLog> {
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
  whatsappId: number;

  @Default("whatsapp_oficial")
  @Column
  channel: string;

  @Default("utility")
  @Column
  category: string;

  @Default(1)
  @Column
  quantity: number;

  @Default(0)
  @Column(DataType.DECIMAL(10, 4))
  unitCostUsd: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  totalCostBrl: number;

  @Column
  periodDate: string;

  @Column
  referenceId: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default ChannelUsageLog;
