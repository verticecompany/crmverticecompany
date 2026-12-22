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

@Table({ tableName: "monitored_whatsapp_groups" })
class MonitoredWhatsappGroup extends Model<MonitoredWhatsappGroup> {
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
  groupJid: string;

  @Column
  subject: string;

  @Default(0)
  @Column
  participantsCount: number;

  @Default(true)
  @Column
  isMonitored: boolean;

  @Default(false)
  @Column
  allowBotReply: boolean;

  @Default(false)
  @Column
  autoExtractLeads: boolean;

  @Column
  queueId: number;

  @Default(0)
  @Column
  messagesCount: number;

  @Column
  lastMessageAt: Date;

  @Default({})
  @Column(DataType.JSONB)
  metadata: Record<string, any>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default MonitoredWhatsappGroup;
