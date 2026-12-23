import {
  Table, Column, Model, PrimaryKey, AutoIncrement, CreatedAt, UpdatedAt,
  DataType, Default
} from "sequelize-typescript";

@Table({ tableName: "platform_kb_articles" })
class PlatformKbArticle extends Model<PlatformKbArticle> {
  @PrimaryKey @AutoIncrement @Column id: number;
  @Column companyId: number;
  @Default("kb") @Column kind: string;
  @Column title: string;
  @Default("geral") @Column category: string;
  @Column(DataType.TEXT) content: string;
  @Column statusTag: string;
  @Default(true) @Column isPublished: boolean;
  @CreatedAt createdAt: Date;
  @UpdatedAt updatedAt: Date;
}
export default PlatformKbArticle;
