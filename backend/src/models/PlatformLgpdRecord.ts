import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_lgpd_records" })
class PlatformLgpdRecord extends Model<PlatformLgpdRecord> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column contactId: number;
  @Column subjectIdentifier: string;
  @Column recordType: string;
  @Default(false) @Column consentGranted: boolean;
  @Column channel: string;
  @Column(DataType.TEXT) reason: string;
  @Column(DataType.JSONB) exportedPayload: any;
  @Column executedByUserId: number;
  @Column executedAt: Date;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformLgpdRecord;
