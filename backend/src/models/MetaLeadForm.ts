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
import MetaPageConnection from "./MetaPageConnection";
import MetaLeadMapping from "./MetaLeadMapping";

@Table({ tableName: "meta_lead_forms" })
class MetaLeadForm extends Model<MetaLeadForm> {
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

  @ForeignKey(() => MetaPageConnection)
  @AllowNull(false)
  @Column
  pageConnectionId: number;

  @BelongsTo(() => MetaPageConnection)
  pageConnection: MetaPageConnection;

  @AllowNull(false)
  @Column
  metaFormId: string;

  @AllowNull(false)
  @Column
  name: string;

  @Default("ACTIVE")
  @Column
  status: string;

  @Default(true)
  @Column
  autoSync: boolean;

  @Default(0)
  @Column
  leadsCount: number;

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

  @AllowNull(true)
  @Column
  whatsappId: number | null;

  @AllowNull(true)
  @Column
  flowId: number | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  welcomeMessage: string | null;

  @AllowNull(true)
  @Column
  welcomeTemplateName: string | null;

  @Default(true)
  @Column
  fireCapiLead: boolean;

  @AllowNull(true)
  @Column
  lastImportedAt: Date | null;

  @HasMany(() => MetaLeadMapping)
  mappings: MetaLeadMapping[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default MetaLeadForm;
