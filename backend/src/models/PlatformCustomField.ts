import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_custom_fields" })
class PlatformCustomField extends Model<PlatformCustomField> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Default("contact") @Column entityType: string;
  @Column fieldKey: string;
  @Column label: string;
  @Default("text") @Column fieldType: string;
  @Default([]) @Column(DataType.JSONB) options: string[];
  @Default(false) @Column isRequired: boolean;
  @Default(true) @Column usableInFilters: boolean;
  @Default(true) @Column usableInAutomations: boolean;
  @Default(true) @Column isActive: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformCustomField;
