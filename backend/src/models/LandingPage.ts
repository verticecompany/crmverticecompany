import {
  AllowNull,
  AutoIncrement,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt
} from "sequelize-typescript";
import Company from "./Company";

@Table({ tableName: "landing_pages" })
class LandingPage extends Model<LandingPage> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @AllowNull(false)
  @Column
  title: string;

  @AllowNull(false)
  @Column
  slug: string;

  @Default(false)
  @Column
  published: boolean;

  @AllowNull(true)
  @Column
  primaryColor: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  logoUrl: string | null;

  @AllowNull(true)
  @Column
  metaPixelId: string | null;

  @AllowNull(true)
  @Column
  captureFormId: number | null;

  @AllowNull(true)
  @Column
  whatsappTrackingLinkId: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  blocks: Array<Record<string, any>> | null;

  @Default(0)
  @Column
  viewsCount: number;

  @Default(0)
  @Column
  conversionsCount: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default LandingPage;
