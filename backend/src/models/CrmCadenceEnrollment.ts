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
import CrmFollowUpCadence from "./CrmFollowUpCadence";
import LeadSale from "./LeadSale";
import Contact from "./Contact";

@Table({ tableName: "crm_cadence_enrollments" })
class CrmCadenceEnrollment extends Model<CrmCadenceEnrollment> {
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

  @ForeignKey(() => CrmFollowUpCadence)
  @AllowNull(false)
  @Column
  cadenceId: number;

  @BelongsTo(() => CrmFollowUpCadence)
  cadence: CrmFollowUpCadence;

  @ForeignKey(() => LeadSale)
  @AllowNull(true)
  @Column
  leadSaleId: number | null;

  @BelongsTo(() => LeadSale)
  leadSale: LeadSale;

  @ForeignKey(() => Contact)
  @AllowNull(true)
  @Column
  contactId: number | null;

  @BelongsTo(() => Contact)
  contact: Contact;

  @Default("active")
  @Column
  status: string;

  @Default(0)
  @Column
  currentStepIndex: number;

  @Default(0)
  @Column
  sendsToday: number;

  @AllowNull(true)
  @Column(DataType.DATEONLY)
  lastSentDate: string | null;

  @AllowNull(true)
  @Column
  nextRunAt: Date | null;

  @Default(() => new Date())
  @Column
  enrolledAt: Date;

  @AllowNull(true)
  @Column
  stoppedAt: Date | null;

  @AllowNull(true)
  @Column
  stopReason: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmCadenceEnrollment;
