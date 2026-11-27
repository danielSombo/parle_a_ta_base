// Connecteur PostgreSQL : les trois outils de l'agent, toujours en lecture seule.
import { Client, escapeIdentifier, types } from "pg";
import {
  DELAI_MAX_MS,
  ErreurBase,
  LIMITE_LIGNES,
  type ConnecteurBase,
  type ResultatRequete,
  type StructureBase,
  type Table,
} from "./types";

// Les grands entiers (COUNT, SUM) et les décimaux arrivent en texte par défaut : on les convertit en nombres.
types.setTypeParser(20, (valeur) => Number(valeur)); // BIGINT
types.setTypeParser(1700, (valeur) => Number(valeur)); // NUMERIC

// Structure lue dans le catalogue de PostgreSQL (pg_catalog) : information_schema cache les clés étrangères
// à un compte qui n'est pas propriétaire des tables, comme notre compte en lecture seule.
const SQL_COLONNES = `
  SELECT n.nspname AS schema, c.relname AS table, a.attname AS colonne,
         format_type(a.atttypid, a.atttypmod) AS type,
         col_description(c.oid, a.attnum) AS description_colonne,
         obj_description(c.oid, 'pg_class') AS description_table,
         c.reltuples::bigint AS lignes
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  WHERE c.relkind IN ('r', 'p', 'v', 'm')
    AND n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%'
    AND has_table_privilege(c.oid, 'SELECT')
  ORDER BY n.nspname, c.relname, a.attnum`;

const SQL_CLES_ETRANGERES = `
  SELECT n.nspname AS schema, cl.relname AS table, a.attname AS colonne,
         rn.nspname AS schema_ref, rcl.relname AS table_ref, ra.attname AS colonne_ref
  FROM pg_constraint co
  JOIN pg_class cl ON cl.oid = co.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace
  JOIN pg_class rcl ON rcl.oid = co.confrelid
  JOIN pg_namespace rn ON rn.oid = rcl.relnamespace
  JOIN LATERAL unnest(co.conkey, co.confkey) AS k(col, col_ref) ON true
  JOIN pg_attribute a ON a.attrelid = co.conrelid AND a.attnum = k.col
  JOIN pg_attribute ra ON ra.attrelid = co.confrelid AND ra.attnum = k.col_ref
  WHERE co.contype = 'f' AND n.nspname NOT IN ('pg_catalog', 'information_schema')`;

const SQL_REGLES = `
  SELECT n.nspname AS schema, cl.relname AS table, pg_get_constraintdef(co.oid) AS regle
  FROM pg_constraint co
  JOIN pg_class cl ON cl.oid = co.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace
  WHERE co.contype = 'c' AND n.nspname NOT IN ('pg_catalog', 'information_schema')`;

/** Nom affiché d'une table : sans le schéma s'il s'agit du schéma public. */
function nomTable(schema: string, table: string): string {
  return schema === "public" ? table : `${schema}.${table}`;
}

export class ConnecteurPostgreSQL implements ConnecteurBase {
  readonly type = "postgresql" as const;
  private client: Client;
  private connexion: Promise<void> | null = null;
  private structure: StructureBase | null = null;

  constructor(adresse: string) {
    // pg traite déjà sslmode=require comme verify-full (certificat du serveur vérifié) ; on l'écrit
    // explicitement pour garder cette sécurité quand pg changera ce comportement.
    const adresseSure = adresse.replace(/sslmode=(require|prefer|verify-ca)\b/, "sslmode=verify-full");
    this.client = new Client({ connectionString: adresseSure, connectionTimeoutMillis: DELAI_MAX_MS });
  }

  private async connecter(): Promise<void> {
    this.connexion ??= this.client.connect().then(
      () => undefined,
      (erreur: Error) => {
        this.connexion = null;
        throw new ErreurBase(`Connexion à la base impossible : ${erreur.message}`);
      },
    );
    await this.connexion;
  }

  /**
   * Exécute une requête de lecture : transaction en lecture seule (la base refuse toute modification),
   * délai de 10 s, et un curseur pour ne lire que LIMITE_LIGNES + 1 lignes. On annule toujours à la fin.
   */
  private async lire(sql: string): Promise<ResultatRequete> {
    await this.connecter();
    const debut = Date.now();
    const requete = sql.trim().replace(/;+\s*$/, "");
    try {
      await this.client.query("BEGIN TRANSACTION READ ONLY");
      await this.client.query(`SET LOCAL statement_timeout = ${DELAI_MAX_MS}`);
      // Un curseur n'accepte qu'une seule requête de lecture : une modification ou deux requêtes sont refusées
      await this.client.query(`DECLARE resultat NO SCROLL CURSOR FOR ${requete}`);
      const reponse = await this.client.query(`FETCH ${LIMITE_LIGNES + 1} FROM resultat`);
      const lignes = reponse.rows as Record<string, unknown>[];
      return {
        colonnes: reponse.fields.map((champ) => champ.name),
        lignes: lignes.slice(0, LIMITE_LIGNES),
        tronque: lignes.length > LIMITE_LIGNES,
        dureeMs: Date.now() - debut,
      };
    } catch (erreur) {
      throw new ErreurBase((erreur as Error).message);
    } finally {
      await this.client.query("ROLLBACK").catch(() => undefined);
    }
  }

  async listerTables(): Promise<StructureBase> {
    if (this.structure) return this.structure;
    // L'une après l'autre : les trois lectures partagent la même connexion et la même transaction
    const colonnes = await this.lire(SQL_COLONNES);
    const cles = await this.lire(SQL_CLES_ETRANGERES);
    const regles = await this.lire(SQL_REGLES);

    const tables = new Map<string, Table>();
    for (const ligne of colonnes.lignes) {
      const nom = nomTable(String(ligne.schema), String(ligne.table));
      if (!tables.has(nom)) {
        const nombre = Number(ligne.lignes);
        tables.set(nom, {
          nom,
          description: (ligne.description_table as string) ?? undefined,
          colonnes: [],
          nombreLignes: nombre >= 0 ? nombre : undefined,
        });
      }
      tables.get(nom)!.colonnes.push({
        nom: String(ligne.colonne),
        type: String(ligne.type),
        description: (ligne.description_colonne as string) ?? undefined,
      });
    }
    for (const cle of cles.lignes) {
      const table = tables.get(nomTable(String(cle.schema), String(cle.table)));
      const colonne = table?.colonnes.find((c) => c.nom === cle.colonne);
      if (colonne) colonne.reference = `${nomTable(String(cle.schema_ref), String(cle.table_ref))}.${cle.colonne_ref}`;
    }
    for (const regle of regles.lignes) {
      const table = tables.get(nomTable(String(regle.schema), String(regle.table)));
      if (table) (table.regles ??= []).push(String(regle.regle));
    }

    this.structure = { type: this.type, tables: [...tables.values()] };
    return this.structure;
  }

  async voirExemples(table: string): Promise<ResultatRequete> {
    // Le nom doit être celui d'une table existante : on ne met jamais un texte libre dans la requête
    const structure = await this.listerTables();
    if (!structure.tables.some((t) => t.nom === table)) {
      throw new ErreurBase(`La table « ${table} » n'existe pas. Tables disponibles : ${structure.tables.map((t) => t.nom).join(", ")}.`);
    }
    const nomComplet = table.includes(".") ? table.split(".").map(escapeIdentifier).join(".") : escapeIdentifier(table);
    return this.lire(`SELECT * FROM ${nomComplet} LIMIT 5`);
  }

  executerRequete(requete: string): Promise<ResultatRequete> {
    return this.lire(requete);
  }

  async fermer(): Promise<void> {
    if (this.connexion) await this.client.end().catch(() => undefined);
    this.connexion = null;
  }
}
