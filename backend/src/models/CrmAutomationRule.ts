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

@Table({ tableName: "CrmAutomationRules" })
class CrmAutomationRule extends Model<CrmAutomationRule> {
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

  /**
   * stage_entered | activity_completed | ticket_closed | time_in_stage | time_without_activity | tag_added
   */
  @AllowNull(false)
  @Column
  triggerType: string;

  @AllowNull(true)
  @Column(DataType.JSONB)
  triggerConfig: Record<string, any> | null;

  /**
   * move_stage | transfer_ticket_queue | trigger_flow | add_tag | assign_responsible
   */
  @AllowNull(false)
  @Column
  actionType: string;

  @AllowNull(true)
  @Column(DataType.JSONB)
  actionConfig: Record<string, any> | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CrmAutomationRule;
