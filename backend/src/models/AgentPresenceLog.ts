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
import User from "./User";

@Table({ tableName: "agent_presence_logs" })
class AgentPresenceLog extends Model<AgentPresenceLog> {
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

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column
  userId: number;

  @BelongsTo(() => User)
  user: User;

  @AllowNull(false)
  @Column
  status: string;

  @AllowNull(true)
  @Column
  previousStatus: string | null;

  @Default(() => new Date())
  @Column
  startedAt: Date;

  @AllowNull(true)
  @Column
  endedAt: Date | null;

  @AllowNull(true)
  @Column
  durationSeconds: number | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  note: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default AgentPresenceLog;
