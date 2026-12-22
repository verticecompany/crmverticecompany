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
import CaptureForm from "./CaptureForm";

@Table({ tableName: "capture_form_fields" })
class CaptureFormField extends Model<CaptureFormField> {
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

  @ForeignKey(() => CaptureForm)
  @AllowNull(false)
  @Column
  formId: number;

  @BelongsTo(() => CaptureForm)
  form: CaptureForm;

  @AllowNull(false)
  @Column
  label: string;

  @AllowNull(false)
  @Column
  fieldKey: string;

  @Default("text")
  @Column
  fieldType: string;

  @AllowNull(true)
  @Column
  placeholder: string | null;

  @Default(false)
  @Column
  required: boolean;

  @AllowNull(true)
  @Column
  validationRegex: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  options: Array<{ label: string; value: string; score?: number }> | null;

  @AllowNull(true)
  @Column
  mapTarget: string | null;

  @Default(0)
  @Column
  sortOrder: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CaptureFormField;
