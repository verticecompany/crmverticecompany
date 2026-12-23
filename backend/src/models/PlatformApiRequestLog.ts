import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt, DataType, Default
} from "sequelize-typescript";

@Table({ tableName: "platform_api_request_logs" })
class PlatformApiRequestLog extends Model<PlatformApiRequestLog> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @Column companyId: number;
  @Column credentialId: number;
  @Column method: string;
  @Column(DataType.TEXT) path: string;
  @Column statusCode: number;
  @Column ipAddress: string;
  @Default(0) @Column durationMs: number;
  @Default([]) @Column(DataType.JSONB) scopesUsed: string[];
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformApiRequestLog;
