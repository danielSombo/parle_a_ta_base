// Le contrat commun que chaque type de base doit respecter (ENF20).
// La boucle de l'agent n'utilise que ce contrat : elle ne sait pas si elle parle à PostgreSQL ou à MongoDB.

export type TypeBase = "postgresql" | "mongodb";

/** Limites de chaque requête (ENF4) : 200 lignes ou documents, 10 secondes. */
export const LIMITE_LIGNES = 200;
export const DELAI_MAX_MS = 10_000;

export type Colonne = {
  nom: string;
  /** Type de la colonne (PostgreSQL) ou du champ (MongoDB : déduit d'un échantillon de documents). */
  type: string;
  description?: string;
  /** Lien vers une autre table ou collection, par exemple « villes.id_ville ». */
  reference?: string;
  /** Valeurs permises, quand la base les fixe (liste d'un validateur MongoDB, par exemple). */
  valeursPossibles?: string[];
};

export type Table = {
  /** Nom de la table (PostgreSQL) ou de la collection (MongoDB). */
  nom: string;
  description?: string;
  colonnes: Colonne[];
  /** Règles fixées par la base (contraintes CHECK de PostgreSQL), utiles pour connaître les valeurs permises. */
  regles?: string[];
  /** Nombre approximatif de lignes ou de documents. */
  nombreLignes?: number;
};

/** La structure de la base, renvoyée par l'outil lister_tables. */
export type StructureBase = {
  type: TypeBase;
  tables: Table[];
};

/** Le résultat d'une requête, renvoyé par les outils voir_exemples et executer_requete. */
export type ResultatRequete = {
  colonnes: string[];
  lignes: Record<string, unknown>[];
  /** Vrai si le résultat a été coupé à LIMITE_LIGNES. */
  tronque: boolean;
  dureeMs: number;
};

export interface ConnecteurBase {
  readonly type: TypeBase;
  /** Outil lister_tables : tables ou collections, colonnes ou champs, descriptions et liens. */
  listerTables(): Promise<StructureBase>;
  /** Outil voir_exemples : 5 lignes ou 5 documents d'une table ou d'une collection existante. */
  voirExemples(table: string): Promise<ResultatRequete>;
  /**
   * Outil executer_requete, en lecture seule.
   * PostgreSQL : le texte SQL. MongoDB : un JSON { "collection": "...", "pipeline": [ ... ] }.
   * La vérification de la requête (liste des requêtes permises) se fait AVANT, dans le module de vérification.
   */
  executerRequete(requete: string): Promise<ResultatRequete>;
  fermer(): Promise<void>;
}

/** Erreur de base de données à renvoyer à l'agent, pour qu'il corrige sa requête. */
export class ErreurBase extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurBase";
  }
}
