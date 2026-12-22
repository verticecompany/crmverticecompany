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
import SchedulingProfessional from "./SchedulingProfessional";
import SchedulingService from "./SchedulingService";
import Contact from "./Contact";

@Table({ tableName: "scheduling_appointments" })
class SchedulingAppointment extends Model<SchedulingAppointment> {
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

  @ForeignKey(() => SchedulingProfessional)
  @Column
  professionalId: number;

  @BelongsTo(() => SchedulingProfessional)
  professional: SchedulingProfessional;

  @ForeignKey(() => SchedulingService)
  @Column
  serviceId: number;

  @BelongsTo(() => SchedulingService)
  service: SchedulingService;

  @ForeignKey(() => Contact)
  @Column
  contactId: number;

  @BelongsTo(() => Contact)
  contact: Contact;

  @Column
  ticketId: number;

  @Column
  leadSaleId: number;

  @Column
  userId: number;

  @Column
  customerName: string;

  @Column
  customerPhone: string;

  @Column
  customerEmail: string;

  @Column
  startAt: Date;

  @Column
  endAt: Date;

  @Column
  bufferEndAt: Date;

  @Default("scheduled")
  @Column
  status: string;

  @Column(DataType.TEXT)
  notes: string;

  @Column
  publicToken: string;

  @Default("none")
  @Column
  recurrenceRule: string;

  @Default(1)
  @Column
  recurrenceCount: number;

  @Column
  recurrenceGroupId: string;

  @Column
  reminder24hSentAt: Date;

  @Column
  reminder2hSentAt: Date;

  @Column
  confirmedAt: Date;

  @Column
  canceledAt: Date;

  @Column
  cancelReason: string;

  @Default(0)
  @Column
  rescheduledCount: number;

  @Column
  googleEventId: string;

  @Column(DataType.TEXT)
  googleHtmlLink: string;

  @Default(0)
  @Column(DataType.DECIMAL(12, 2))
  price: number;

  @Default("manual")
  @Column
  source: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SchedulingAppointment;
