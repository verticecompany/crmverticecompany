import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_audio_assets" })
class PlatformAudioAsset extends Model<PlatformAudioAsset> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column title: string;
  @Default("geral") @Column category: string;
  @Column(DataType.TEXT) fileUrl: string;
  @Default(0) @Column durationSeconds: number;
  @Column(DataType.TEXT) transcription: string;
  @Default(true) @Column isActive: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformAudioAsset;
