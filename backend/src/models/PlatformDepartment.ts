import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_departments" })
class PlatformDepartment extends Model<PlatformDepartment> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column queueId: number;
  @Column name: string;
  @Column teamName: string;
  @Column(DataType.TEXT) description: string;
  @Default("round_robin") @Column distributionMode: string;
  @Default([]) @Column(DataType.JSONB) whatsappIds: number[];
  @Default([]) @Column(DataType.JSONB) attendantUserIds: number[];
  @Default({}) @Column(DataType.JSONB) workingHours: Record<string, any>;
  @Column(DataType.TEXT) greetingMessage: string;
  @Column(DataType.TEXT) awayMessage: string;
  @Default(true) @Column isActive: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformDepartment;
