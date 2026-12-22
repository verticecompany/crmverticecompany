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

@Table({ tableName: "tracking_links" })
class TrackingLink extends Model<TrackingLink> {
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
  name: string;

  @AllowNull(false)
  @Column
  slug: string;

  @AllowNull(true)
  @Column
  whatsappId: number | null;

  @AllowNull(true)
  @Column
  phoneNumber: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  prefillMessage: string | null;

  @AllowNull(true)
  @Column
  utmSource: string | null;

  @AllowNull(true)
  @Column
  utmMedium: string | null;

  @AllowNull(true)
  @Column
  utmCampaign: string | null;

  @AllowNull(true)
  @Column
  utmContent: string | null;

  @AllowNull(true)
  @Column
  utmTerm: string | null;

  @AllowNull(true)
  @Column
  queueId: number | null;

  @AllowNull(true)
  @Column
  responsibleUserId: number | null;

  @AllowNull(true)
  @Column
  pipelineId: number | null;

  @AllowNull(true)
  @Column
  stageKey: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  tagNames: string[] | null;

  @Default(0)
  @Column
  clicksCount: number;

  @Default(0)
  @Column
  conversationsCount: number;

  @Default(0)
  @Column
  leadsCount: number;

  @Default(true)
  @Column
  active: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default TrackingLink;
