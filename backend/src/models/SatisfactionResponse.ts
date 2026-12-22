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
import SatisfactionSurvey from "./SatisfactionSurvey";
import Ticket from "./Ticket";
import Contact from "./Contact";
import User from "./User";
import Queue from "./Queue";

@Table({ tableName: "satisfaction_responses" })
class SatisfactionResponse extends Model<SatisfactionResponse> {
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

  @ForeignKey(() => SatisfactionSurvey)
  @AllowNull(false)
  @Column
  surveyId: number;

  @BelongsTo(() => SatisfactionSurvey)
  survey: SatisfactionSurvey;

  @ForeignKey(() => Ticket)
  @AllowNull(true)
  @Column
  ticketId: number | null;

  @BelongsTo(() => Ticket)
  ticket: Ticket;

  @ForeignKey(() => Contact)
  @AllowNull(true)
  @Column
  contactId: number | null;

  @BelongsTo(() => Contact)
  contact: Contact;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column
  userId: number | null;

  @BelongsTo(() => User)
  user: User;

  @ForeignKey(() => Queue)
  @AllowNull(true)
  @Column
  queueId: number | null;

  @BelongsTo(() => Queue)
  queue: Queue;

  @AllowNull(false)
  @Column
  token: string;

  @Default("pending")
  @Column
  status: string;

  @AllowNull(true)
  @Column(DataType.FLOAT)
  overallScore: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  answers: Array<{
    questionId: string;
    label?: string;
    type?: string;
    value: any;
  }> | null;

  @Default(() => new Date())
  @Column
  sentAt: Date;

  @AllowNull(true)
  @Column
  respondedAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SatisfactionResponse;
