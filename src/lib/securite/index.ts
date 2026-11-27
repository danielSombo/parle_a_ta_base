// Barrière 2 : vérifie une requête selon le type de base, avant toute exécution.
import type { TypeBase } from "../bases/types";
import type { Verification } from "./types";
import { verifierPipeline } from "./verifier-pipeline";
import { verifierSql } from "./verifier-sql";

export type { Verification } from "./types";

export function verifierRequete(type: TypeBase, requete: string): Verification {
  return type === "postgresql" ? verifierSql(requete) : verifierPipeline(requete);
}
