import { Request, Response, NextFunction } from "express";
import AppError from "../errors/AppError";
import User from "../models/User";
import { isVerticeStationAllowedEmail } from "../helpers/verticeStationAccess";

/**
 * Gate da Estação Vértice: só admin@local.dev, comercialvertice@gmail.com e
 * luiz.fiaux.neves@gmail.com passam. Para qualquer outra conta do CRM
 * (inclusive empresas/clientes vendidos), responde 404 — não revela que a
 * rota existe.
 */
const isVerticeStationAllowed = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.user || {};
  if (!id) {
    throw new AppError("ERR_SESSION_EXPIRED", 401);
  }

  const user = await User.findByPk(id, { attributes: ["id", "email"] });
  if (!user || !isVerticeStationAllowedEmail(user.email)) {
    throw new AppError("ERR_NOT_FOUND", 404);
  }

  return next();
};

export default isVerticeStationAllowed;
