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
import CaptureFormField from "./CaptureFormField";

@Table({ tableName: "capture_forms" })
class CaptureForm extends Model<CaptureForm> {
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
  @Column(DataType.TEXT)
  description: string | null;

  @Default(true)
  @Column
  active: boolean;

  @AllowNull(true)
  @Column
  title: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  subtitle: string | null;

  @AllowNull(true)
  @Column
  buttonText: string | null;

  @AllowNull(true)
  @Column
  thankYouTitle: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  thankYouMessage: string | null;

  @AllowNull(true)
  @Column
  redirectUrl: string | null;

  @AllowNull(true)
  @Column
  primaryColor: string | null;

  @AllowNull(true)
  @Column
  backgroundColor: string | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  logoUrl: string | null;

  @AllowNull(true)
  @Column
  pipelineId: number | null;

  @AllowNull(true)
  @Column
  stageKey: string | null;

  @AllowNull(true)
  @Column
  origin: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  tagNames: string[] | null;

  @Default("fixed")
  @Column
  distributionMode: string;

  @AllowNull(true)
  @Column
  responsibleUserId: number | null;

  @AllowNull(true)
  @Column
  queueId: number | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  roundRobinUserIds: number[] | null;

  @Default(0)
  @Column
  roundRobinCursor: number;

  @Default(0)
  @Column
  minQualifyScore: number;

  @Default("contact_only")
  @Column
  disqualifyAction: string;

  @AllowNull(true)
  @Column
  whatsappId: number | null;

  @AllowNull(true)
  @Column
  flowId: number | null;

  @AllowNull(true)
  @Column
  promptId: number | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  welcomeMessage: string | null;

  @AllowNull(true)
  @Column
  welcomeTemplateName: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  notifyUserIds: number[] | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  notifyChannels: string[] | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  webhookUrl: string | null;

  @AllowNull(true)
  @Column
  webhookMethod: string | null;

  @AllowNull(true)
  @Column(DataType.JSONB)
  webhookHeaders: Record<string, string> | null;

  @Default(true)
  @Column
  fireCapiLead: boolean;

  @AllowNull(true)
  @Column
  capiPixelId: string | null;

  @Default(0)
  @Column
  viewsCount: number;

  @Default(0)
  @Column
  submissionsCount: number;

  @HasMany(() => CaptureFormField)
  fields: CaptureFormField[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default CaptureForm;
