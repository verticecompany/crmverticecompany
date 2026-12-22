import {
  AllowNull,
  AutoIncrement,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt
} from "sequelize-typescript";
import Company from "./Company";
import CrmCadenceEnrollment from "./CrmCadenceEnrollment";

@Table({ tableName: "crm_follow_up_cadences" })
class CrmFollowUpCadence extends Model<CrmFollowUpCadence> {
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

  @AllowNull(false)
  @Column
  name: string;

  @Default(true)
  @Column
  active: boolean;

  @AllowNull(true)
  @Column
  pipelineId: number | null;

  @AllowNull(true)
  @Column
  stageKey: string | null;

  @Default(24)
  @Column
  triggerNoReplyHours: number;

  @Default(true)
  @Column
  stopOnReply: boolean;

  @Default(2)
  @Column
  dailyMaxSendsPerLead: number;

  @Default(true)
  @Column
  respectBusinessHours: boolean;

  @Default([])
  @Column(DataType.JSONB)
  steps: Array<{
    order: number;
    delayHours: number;
    channel: "whatsapp" | "task" | "call" | "email";
    subject?: string;
    content: string;
    templateName?: string;
  }>;

  @HasMany(() => CrmCadenceEnrollment)
  enrollments: CrmCadenceEnrollment[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmFollowUpCadence;
