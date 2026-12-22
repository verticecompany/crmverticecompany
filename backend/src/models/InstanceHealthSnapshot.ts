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

@Table({ tableName: "instance_health_snapshots" })
class InstanceHealthSnapshot extends Model<InstanceHealthSnapshot> {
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
  channel: string;

  @Default("UNKNOWN")
  @Column
  qualityRating: string;

  @Column
  messagingLimit: string;

  @Column
  statusSnapshot: string;

  @Default(0)
  @Column
  riskScore: number;

  @Default("healthy")
  @Column
  riskLevel: string;

  @Default(0)
  @Column
  blockedCount24h: number;

  @Default(0)
  @Column
  reportCount24h: number;

  @Default(0)
  @Column(DataType.DECIMAL(6, 2))
  failureRate24h: number;

  @Default([])
  @Column(DataType.JSONB)
  recommendations: string[];

  @Default(false)
  @Column
  alertTriggered: boolean;

  @Column
  syncedAt: Date;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default InstanceHealthSnapshot;
