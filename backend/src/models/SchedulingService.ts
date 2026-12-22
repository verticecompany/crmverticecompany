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
import SchedulingCalendar from "./SchedulingCalendar";

@Table({ tableName: "scheduling_services" })
class SchedulingService extends Model<SchedulingService> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @ForeignKey(() => SchedulingCalendar)
  @Column
  calendarId: number;

  @BelongsTo(() => SchedulingCalendar)
  calendar: SchedulingCalendar;

  @Column
  inventoryItemId: number;

  @Column
  name: string;

  @Column(DataType.TEXT)
  description: string;

  @Default(30)
  @Column
  durationMinutes: number;

  @Default(0)
  @Column
  bufferBeforeMinutes: number;

  @Default(10)
  @Column
  bufferAfterMinutes: number;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  price: number;

  @Default("#2563EB")
  @Column
  color: string;

  @Default(true)
  @Column
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SchedulingService;
