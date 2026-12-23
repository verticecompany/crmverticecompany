import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_webhooks" })
class PlatformWebhook extends Model<PlatformWebhook> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column name: string;
  @Column(DataType.TEXT) url: string;
  @Column secret: string;
  @Default([]) @Column(DataType.JSONB) events: string[];
  @Default({}) @Column(DataType.JSONB) headers: Record<string, string>;
  @Default(3) @Column maxRetries: number;
  @Default(true) @Column isActive: boolean;
  @Column lastStatus: string;
  @Column lastTriggeredAt: Date;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformWebhook;
