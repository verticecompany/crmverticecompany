import {
  AllowNull,
  AutoIncrement,
  BelongsTo,
  Column,
  CreatedAt,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt
} from "sequelize-typescript";
import Company from "./Company";
import MetaLeadForm from "./MetaLeadForm";

@Table({ tableName: "meta_lead_mappings" })
class MetaLeadMapping extends Model<MetaLeadMapping> {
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

  @ForeignKey(() => MetaLeadForm)
  @AllowNull(false)
  @Column
  metaLeadFormId: number;

  @BelongsTo(() => MetaLeadForm)
  metaLeadForm: MetaLeadForm;

  @AllowNull(false)
  @Column
  metaFieldName: string;

  @AllowNull(true)
  @Column
  metaFieldLabel: string | null;

  @Default("custom")
  @Column
  targetField: string;

  @AllowNull(true)
  @Column
  customFieldName: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default MetaLeadMapping;
