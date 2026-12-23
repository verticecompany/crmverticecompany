import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_custom_roles" })
class PlatformCustomRole extends Model<PlatformCustomRole> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column name: string;
  @Column(DataType.TEXT) description: string;
  @Default({}) @Column(DataType.JSONB) matrix: Record<string, any>;
  @Default(false) @Column isSystem: boolean;
  @Default(true) @Column isActive: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformCustomRole;
