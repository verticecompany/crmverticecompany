import {
  Table,
  Column,
  CreatedAt,
  UpdatedAt,
  Model,
  DataType,
  PrimaryKey,
  Default
} from "sequelize-typescript";

/**
 * Arquivos (imagens/PDFs) da Estação Vértice, guardados como base64 — mesmo
 * padrão do antigo app standalone (station_assets). Área interna dos sócios.
 */
@Table({ tableName: "VerticeStationAssets" })
class VerticeStationAsset extends Model<VerticeStationAsset> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column
  filename: string;

  @Column
  mimeType: string;

  @Default(0)
  @Column
  sizeBytes: number;

  @Column(DataType.TEXT)
  contentBase64: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

export default VerticeStationAsset;
