import {
  Table,
  Column,
  CreatedAt,
  UpdatedAt,
  Model,
  DataType,
  PrimaryKey,
  AutoIncrement
} from "sequelize-typescript";

/**
 * Banco de dados genérico (coleção + docId + JSON) da Estação Vértice.
 * Área interna dos sócios, isolada de qualquer empresa (tenant) do CRM —
 * ver helpers/verticeStationAccess.ts e middleware/isVerticeStationAllowed.ts.
 */
@Table({ tableName: "VerticeStationDocs" })
class VerticeStationDoc extends Model<VerticeStationDoc> {
  @PrimaryKey
  @AutoIncrement
  @Column
  id: number;

  @Column
  collection: string;

  @Column
  docId: string;

  @Column(DataType.JSONB)
  data: Record<string, unknown>;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default VerticeStationDoc;
