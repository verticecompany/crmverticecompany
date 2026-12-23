import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_embed_configs" })
class PlatformEmbedConfig extends Model<PlatformEmbedConfig> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column name: string;
  @Default("whatsapp_widget") @Column embedType: string;
  @Column publicKey: string;
  @Default([]) @Column(DataType.JSONB) allowedDomains: string[];
  @Default(["widget:chat"]) @Column(DataType.JSONB) scopes: string[];
  @Column whatsappId: number;
  @Default("#2563EB") @Column themeColor: string;
  @Column welcomeText: string;
  @Default(0) @Column accessCount: number;
  @Column lastAccessedAt: Date;
  @Column lastOrigin: string;
  @Default(true) @Column isActive: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformEmbedConfig;
