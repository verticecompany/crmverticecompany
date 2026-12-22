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
  Default,
  HasMany
} from "sequelize-typescript";
import Company from "./Company";
import SchedulingProfessional from "./SchedulingProfessional";
import SchedulingService from "./SchedulingService";
import SchedulingAppointment from "./SchedulingAppointment";

@Table({ tableName: "scheduling_calendars" })
class SchedulingCalendar extends Model<SchedulingCalendar> {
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
  name: string;

  @Column
  unitName: string;

  @Column
  slug: string;

  @Column(DataType.TEXT)
  description: string;

  @Default("America/Sao_Paulo")
  @Column
  timezone: string;

  @Column
  whatsappId: number;

  @Column
  googleConnectionId: number;

  @Default("primary")
  @Column
  googleCalendarId: string;

  @Default({})
  @Column(DataType.JSONB)
  workingHours: Record<string, any>;

  @Default(60)
  @Column
  minNoticeMinutes: number;

  @Default(60)
  @Column
  maxAdvanceDays: number;

  @Default(true)
  @Column
  allowReschedule: boolean;

  @Default(false)
  @Column
  autoConfirm: boolean;

  @Default([1440, 120])
  @Column(DataType.JSONB)
  reminderLeadMinutes: number[];

  @Default(["whatsapp"])
  @Column(DataType.JSONB)
  reminderChannels: string[];

  @Default(true)
  @Column
  isActive: boolean;

  @HasMany(() => SchedulingProfessional)
  professionals: SchedulingProfessional[];

  @HasMany(() => SchedulingService)
  services: SchedulingService[];

  @HasMany(() => SchedulingAppointment)
  appointments: SchedulingAppointment[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SchedulingCalendar;
