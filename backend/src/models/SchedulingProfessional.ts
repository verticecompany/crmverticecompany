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
import User from "./User";

@Table({ tableName: "scheduling_professionals" })
class SchedulingProfessional extends Model<SchedulingProfessional> {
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

  @ForeignKey(() => User)
  @Column
  userId: number;

  @BelongsTo(() => User)
  user: User;

  @Column
  name: string;

  @Column
  email: string;

  @Column
  phone: string;

  @Column
  specialty: string;

  @Column(DataType.JSONB)
  workingHours: Record<string, any>;

  @Column
  googleCalendarId: string;

  @Default(true)
  @Column
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SchedulingProfessional;
