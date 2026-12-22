import {
  Table,
  Column,
  CreatedAt,
  UpdatedAt,
  Model,
  PrimaryKey,
  ForeignKey,
  BelongsTo,
  HasMany,
  AutoIncrement,
  Default,
  BeforeCreate,
  BelongsToMany,
  AllowNull,
  DataType
} from "sequelize-typescript";
import { randomUUID } from "crypto";

import Contact from "./Contact";
import Message from "./Message";
import Queue from "./Queue";
import User from "./User";
import Whatsapp from "./Whatsapp";
import Company from "./Company";
import Tag from "./Tag";
import TicketTag from "./TicketTag";
import QueueIntegrations from "./QueueIntegrations";
// Removido import de date-fns (não utilizado)

@Table
class Ticket extends Model<Ticket> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @Column({ defaultValue: "pending" })
  status: string;

  @Column
  unreadMessages: number;

  @Column
  lastMessage: string;

  @Default(false)
  @Column
  isGroup: boolean;

  @Column
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @ForeignKey(() => User)
  @Column
  userId: number;

  @BelongsTo(() => User)
  user: User;

  @ForeignKey(() => Contact)
  @Column
  contactId: number;

  @BelongsTo(() => Contact)
  contact: Contact;

  @ForeignKey(() => Whatsapp)
  @Column
  whatsappId: number;

  @BelongsTo(() => Whatsapp)
  whatsapp: Whatsapp;

  @ForeignKey(() => Queue)
  @Column
  queueId: number;

  @BelongsTo(() => Queue)
  queue: Queue;

  @Default(false)
  @Column
  isBot: boolean;

  @HasMany(() => Message)
  messages: Message[];

  @HasMany(() => TicketTag)
  ticketTags: TicketTag[];

  @BelongsToMany(() => Tag, () => TicketTag)
  tags: Tag[];

  @ForeignKey(() => Company)
  @Column
  companyId: number;

  @BelongsTo(() => Company)
  company: Company;

  @Column
  uuid: string;

  @Default("whatsapp")
  @Column
  channel: string;

  @AllowNull(false)
  @Default(0)
  @Column
  amountUsedBotQueues: number;

  @AllowNull(false)
  @Default(0)
  @Column
  amountUsedBotQueuesNPS: number;

  @BeforeCreate
  static setUUID(ticket: Ticket) {
    ticket.uuid = randomUUID();
    if (!ticket.protocol) {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
      ticket.protocol = `VRT-${y}${m}${d}-${rand}`;
    }
  }

  @Default(false)
  @Column
  fromMe: boolean;

  @Default(false)
  @Column
  sendInactiveMessage: boolean;

  @Column
  lgpdSendMessageAt: Date;

  @Column
  lgpdAcceptedAt: Date;

  @Column
  imported: Date;

  @Default(false)
  @Column
  isOutOfHour: boolean;

  @Default(false)
  @Column
  useIntegration: boolean;

  @ForeignKey(() => QueueIntegrations)
  @Column
  integrationId: number;

  @BelongsTo(() => QueueIntegrations)
  queueIntegration: QueueIntegrations;

  @Column
  isActiveDemand: boolean;

  @Column
  typebotSessionId: string;

  @Default(false)
  @Column
  typebotStatus: boolean;

  @Column
  typebotSessionTime: Date;

  @Column
  flowWebhook: boolean;

  @Column
  lastFlowId: string;

  @Column
  hashFlowId: string;

  @Column
  flowStopped: string;

  @Column(DataType.JSON)
  dataWebhook: {
    variables?: Record<string, string>;
    flowVariables?: Record<string, any>;
    pendingQuestion?: string;
    coexistencePhoneReplied?: boolean;
    coexistencePhoneRepliedAt?: string;
    lastPhoneEchoMessageId?: string;
    waitingInput?: boolean;
    waitingInputNodeId?: string;
    waitingInputVariable?: string;
    sgp?: {
      cpfUsuario?: string;
      senhaUsuario?: string;
      aguardandoSenha?: boolean;
      aguardandoContrato?: boolean;
      contratoSelecionado?: string;
    };
    agentProactive?: {
      followUpAttempts?: number;
      lastFollowUpAt?: string;
      lastUserInboundAt?: string;
      hotPending?: boolean;
      hotProposalSent?: boolean;
      automationInactive?: boolean;
      inactiveMarkedAt?: string;
      lastReengagementAt?: string;
    };
    [key: string]: any;
  } | null;

  /** Atribuição Meta/Google Ads (CTWA referral, UTM, click IDs). */
  @Column(DataType.JSON)
  attribution: any;

  @AllowNull(false)
  @Default(0)
  @Column
  maxUseInactiveTime: number;

  @Column({ type: DataType.FLOAT, allowNull: true })
  valorVenda: number | null;

  @Column({ type: DataType.STRING, allowNull: true })
  motivoNaoVenda: string | null;

  @Column({ type: DataType.STRING, allowNull: true })
  motivoFinalizacao: string | null;

  @Default(false)
  @Column
  finalizadoComVenda: boolean;

  @AllowNull(true)
  @Column
  protocol: string | null;

  @Default("medium")
  @Column
  priority: string;

  @AllowNull(true)
  @Column
  firstResponseAt: Date | null;

  @AllowNull(true)
  @Column
  firstResponseSeconds: number | null;

  @AllowNull(true)
  @Column
  resolutionSeconds: number | null;

  @AllowNull(true)
  @Column
  slaFirstResponseMinutes: number | null;

  @AllowNull(true)
  @Column
  slaResolutionMinutes: number | null;

  @Default(false)
  @Column
  slaBreached: boolean;

  @AllowNull(true)
  @Column
  aiHandoffAt: Date | null;

  @AllowNull(true)
  @Column
  sentiment: string | null;

  @AllowNull(true)
  @Column(DataType.FLOAT)
  sentimentScore: number | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  aiSummary: string | null;
}

export default Ticket;
