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

@Table({ tableName: "chip_warmup_plans" })
class ChipWarmupPlan extends Model<ChipWarmupPlan> {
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
  name: string;

  @Default("active")
  @Column
  status: string;

  @Default(1)
  @Column
  currentDay: number;

  @Default(21)
  @Column
  totalDays: number;

  @Default(15)
  @Column
  startDailyTarget: number;

  @Default(15)
  @Column
  dailyIncrement: number;

  @Default(300)
  @Column
  maxDailyLimit: number;

  @Default(0)
  @Column
  sentToday: number;

  @Default(0)
  @Column
  receivedToday: number;

  @Column
  lastResetDate: string;

  @Column
  lastProgressAt: Date;

  @Column(DataType.TEXT)
  notes: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default ChipWarmupPlan;
