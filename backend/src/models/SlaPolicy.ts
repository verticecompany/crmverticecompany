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
import Queue from "./Queue";

@Table({ tableName: "sla_policies" })
class SlaPolicy extends Model<SlaPolicy> {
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

  @ForeignKey(() => Queue)
  @AllowNull(true)
  @Column
  queueId: number | null;

  @BelongsTo(() => Queue)
  queue: Queue;

  @Default("medium")
  @Column
  priority: string;

  @Default(15)
  @Column
  firstResponseMinutes: number;

  @Default(240)
  @Column
  resolutionMinutes: number;

  @Default(true)
  @Column
  businessHoursOnly: boolean;

  @AllowNull(true)
  @Column(DataType.JSONB)
  businessHours: {
    start?: string;
    end?: string;
    days?: number[];
  } | null;

  @Default(true)
  @Column
  active: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SlaPolicy;
