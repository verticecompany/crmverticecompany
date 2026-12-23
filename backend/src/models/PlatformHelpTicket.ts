import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  ForeignKey, BelongsTo, DataType, Default
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "platform_help_tickets" })
class PlatformHelpTicket extends Model<PlatformHelpTicket> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @ForeignKey(() => Company) @Column companyId: number;
  @BelongsTo(() => Company) company: Company;
  @Column userId: number;
  @Column subject: string;
  @Default("suporte") @Column category: string;
  @Default("normal") @Column priority: string;
  @Default("open") @Column status: string;
  @Column(DataType.TEXT) description: string;
  @Column(DataType.TEXT) resolutionNote: string;
  @Column slaDueAt: Date;
  @Column resolvedAt: Date;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformHelpTicket;
