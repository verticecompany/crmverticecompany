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
import SatisfactionResponse from "./SatisfactionResponse";

@Table({ tableName: "satisfaction_surveys" })
class SatisfactionSurvey extends Model<SatisfactionSurvey> {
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
  triggerOnClose: boolean;

  @AllowNull(true)
  @Column(DataType.JSONB)
  queueIds: number[] | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  introMessage: string | null;

  @Default([])
  @Column(DataType.JSONB)
  questions: Array<{
    id: string;
    label: string;
    type: "rating" | "scale" | "multiple" | "text";
    required?: boolean;
    options?: string[];
  }>;

  @Default(true)
  @Column
  active: boolean;

  @HasMany(() => SatisfactionResponse)
  responses: SatisfactionResponse[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default SatisfactionSurvey;
