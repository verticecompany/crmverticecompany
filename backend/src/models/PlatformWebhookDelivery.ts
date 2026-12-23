import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import PlatformWebhook from "./PlatformWebhook";

@Table({ tableName: "platform_webhook_deliveries" })
class PlatformWebhookDelivery extends Model<PlatformWebhookDelivery> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @Column companyId: number;
  @ForeignKey(() => PlatformWebhook) @Column webhookId: number;
  @BelongsTo(() => PlatformWebhook) webhook: PlatformWebhook;
  @Column eventName: string;
  @Default({}) @Column(DataType.JSONB) payload: Record<string, any>;
  @Column httpStatus: number;
  @Column(DataType.TEXT) responseBody: string;
  @Default(1) @Column attempt: number;
  @Default("pending") @Column status: string;
  @Column nextRetryAt: Date;
  @Column(DataType.TEXT) errorMessage: string;
  @Column deliveredAt: Date;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformWebhookDelivery;
