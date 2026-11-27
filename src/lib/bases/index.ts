// Point d'entrée des connecteurs : ouvre le bon connecteur selon le type de base.
import { ConnecteurMongoDB } from "./mongodb";
import { ConnecteurPostgreSQL } from "./postgresql";
import { ErreurBase, type ConnecteurBase, type TypeBase } from "./types";

export * from "./types";

export function ouvrirConnecteur(type: TypeBase, adresse: string): ConnecteurBase {
  return type === "postgresql" ? new ConnecteurPostgreSQL(adresse) : new ConnecteurMongoDB(adresse);
}

/** Les deux bases de démonstration, interrogées avec des comptes en lecture seule. */
export const BASES_DEMO = {
  paylagune: { nom: "PayLagune", type: "postgresql", variable: "PAYLAGUNE_URL" },
  pharmacie: { nom: "Pharmacie des Lagunes", type: "mongodb", variable: "PHARMACIE_URL" },
} as const satisfies Record<string, { nom: string; type: TypeBase; variable: string }>;

export type CleBaseDemo = keyof typeof BASES_DEMO;

export function ouvrirBaseDemo(cle: CleBaseDemo): ConnecteurBase {
  const base = BASES_DEMO[cle];
  const adresse = process.env[base.variable];
  if (!adresse) throw new ErreurBase(`L'adresse ${base.variable} manque dans les variables d'environnement.`);
  return ouvrirConnecteur(base.type, adresse);
}
