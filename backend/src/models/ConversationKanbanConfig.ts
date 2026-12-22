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

@Table({ tableName: "conversation_kanban_configs" })
class ConversationKanbanConfig extends Model<ConversationKanbanConfig> {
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

  @AllowNull(true)
  @Column
  userId: number | null;

  @Default("status")
  @Column
  groupBy: string;

  @Default([])
  @Column(DataType.JSONB)
  columns: Array<{
    key: string;
    label: string;
    color?: string;
    visible?: boolean;
  }>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default ConversationKanbanConfig;
