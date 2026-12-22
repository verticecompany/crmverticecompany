import {
  AllowNull,
  AutoIncrement,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt
} from "sequelize-typescript";
import Company from "./Company";
import MetaLeadForm from "./MetaLeadForm";

@Table({ tableName: "meta_page_connections" })
class MetaPageConnection extends Model<MetaPageConnection> {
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
  pageId: string;

  @AllowNull(false)
  @Column
  pageName: string;

  @AllowNull(true)
  @Column
  instagramAccountId: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  accessToken: string | null;

  @AllowNull(true)
  @Column
  adAccountId: string | null;

  @AllowNull(true)
  @Column
  adAccountName: string | null;

  @AllowNull(true)
  @Column
  pixelId: string | null;

  @AllowNull(true)
  @Column
  pixelName: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  capiAccessToken: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  permissions: string[] | null;

  @Default("connected")
  @Column
  status: string;

  @AllowNull(true)
  @Column
  lastSyncedAt: Date | null;

  @HasMany(() => MetaLeadForm)
  leadForms: MetaLeadForm[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default MetaPageConnection;
