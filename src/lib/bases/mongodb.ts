// Connecteur MongoDB : les trois outils de l'agent, en lecture seule.
// MongoDB n'a pas de transaction en lecture seule : on n'appelle QUE des commandes de lecture
// (listCollections, find, aggregate), et le compte de l'agent n'a que le rôle « read ».
import { BSON, MongoClient, type Db, type Document } from "mongodb";
import { verifierPipeline } from "../securite/verifier-pipeline";
import { lireRequeteMongo } from "./requete-mongo";
import {
  DELAI_MAX_MS,
  ErreurBase,
  LIMITE_LIGNES,
  type Colonne,
  type ConnecteurBase,
  type ResultatRequete,
  type StructureBase,
} from "./types";

/** Nombre de documents lus par collection pour deviner ses champs (une collection n'a pas de structure fixe). */
const TAILLE_ECHANTILLON = 20;

/** Nom simple du type d'une valeur MongoDB. */
function typeDe(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "null";
  if (valeur instanceof Date) return "date";
  if (Array.isArray(valeur)) return "tableau";
  if (valeur instanceof BSON.ObjectId) return "objectId";
  if (valeur instanceof BSON.Decimal128 || valeur instanceof BSON.Double) return "nombre décimal";
  if (valeur instanceof BSON.Int32 || valeur instanceof BSON.Long) return "nombre entier";
  if (typeof valeur === "number") return Number.isInteger(valeur) ? "nombre entier" : "nombre décimal";
  if (typeof valeur === "boolean") return "booléen";
  if (typeof valeur === "string") return "texte";
  if (typeof valeur === "object") return "document";
  return typeof valeur;
}

/**
 * Parcourt un document et note chaque champ avec ses types. Les champs imbriqués s'écrivent avec un point
 * (« lignes.quantite ») : c'est l'écriture qu'utilise MongoDB dans les requêtes.
 */
function noterChamps(valeur: unknown, chemin: string, champs: Map<string, Set<string>>): void {
  if (chemin) {
    if (!champs.has(chemin)) champs.set(chemin, new Set());
    const type = typeDe(valeur);
    if (Array.isArray(valeur) && valeur.length > 0 && typeDe(valeur[0]) === "document") {
      champs.get(chemin)!.add("tableau de documents");
    } else {
      champs.get(chemin)!.add(type);
    }
  }
  // Les champs des documents rangés dans un tableau s'écrivent comme ceux d'un document (« lignes.quantite »)
  const documents = Array.isArray(valeur) ? valeur.filter((element) => typeDe(element) === "document") : [valeur];
  for (const document of documents) {
    if (typeDe(document) !== "document") continue;
    for (const [cle, sousValeur] of Object.entries(document as Document)) {
      noterChamps(sousValeur, chemin ? `${chemin}.${cle}` : cle, champs);
    }
  }
}

/** Les valeurs permises (enum) déclarées dans le validateur $jsonSchema d'une collection, par champ. */
function valeursDuValidateur(validateur: Document | undefined): Map<string, string[]> {
  const valeurs = new Map<string, string[]>();
  const schemas: Document[] = [];
  if (validateur?.$jsonSchema) schemas.push(validateur.$jsonSchema);
  for (const partie of (validateur?.$and as Document[] | undefined) ?? []) {
    if (partie.$jsonSchema) schemas.push(partie.$jsonSchema);
  }
  const parcourir = (schema: Document, chemin: string) => {
    if (Array.isArray(schema.enum) && chemin) valeurs.set(chemin, schema.enum.map(String));
    for (const [cle, sousSchema] of Object.entries((schema.properties as Document) ?? {})) {
      parcourir(sousSchema as Document, chemin ? `${chemin}.${cle}` : cle);
    }
    if (schema.items) parcourir(schema.items as Document, chemin);
  };
  for (const schema of schemas) parcourir(schema, "");
  return valeurs;
}

/** Transforme un document MongoDB en objet JSON simple (dates en texte ISO, identifiants en texte). */
function versJson(valeur: unknown): unknown {
  if (valeur === null || valeur === undefined) return null;
  if (valeur instanceof Date) return valeur.toISOString();
  if (valeur instanceof BSON.ObjectId) return valeur.toHexString();
  if (valeur instanceof BSON.Decimal128) return Number(valeur.toString());
  if (valeur instanceof BSON.Long) return valeur.toNumber();
  if (valeur instanceof BSON.Int32 || valeur instanceof BSON.Double) return valeur.valueOf();
  if (Array.isArray(valeur)) return valeur.map(versJson);
  if (typeof valeur === "object") {
    return Object.fromEntries(Object.entries(valeur as Document).map(([cle, v]) => [cle, versJson(v)]));
  }
  return valeur;
}

function enResultat(documents: Document[], debut: number): ResultatRequete {
  const lignes = documents.slice(0, LIMITE_LIGNES).map((doc) => versJson(doc) as Record<string, unknown>);
  const colonnes: string[] = [];
  for (const ligne of lignes) for (const cle of Object.keys(ligne)) if (!colonnes.includes(cle)) colonnes.push(cle);
  return { colonnes, lignes, tronque: documents.length > LIMITE_LIGNES, dureeMs: Date.now() - debut };
}

export class ConnecteurMongoDB implements ConnecteurBase {
  readonly type = "mongodb" as const;
  private client: MongoClient;
  private db: Db | null = null;
  private structure: StructureBase | null = null;

  constructor(adresse: string) {
    this.client = new MongoClient(adresse, {
      serverSelectionTimeoutMS: DELAI_MAX_MS,
      connectTimeoutMS: DELAI_MAX_MS,
      maxPoolSize: 2,
    });
  }

  private async base(): Promise<Db> {
    if (!this.db) {
      try {
        await this.client.connect();
      } catch (erreur) {
        throw new ErreurBase(`Connexion à la base impossible : ${(erreur as Error).message}`);
      }
      // La base est celle écrite dans l'adresse de connexion (…mongodb.net/pharmacie?…)
      this.db = this.client.db();
    }
    return this.db;
  }

  async listerTables(): Promise<StructureBase> {
    if (this.structure) return this.structure;
    const db = await this.base();
    try {
      const collections = (await db.listCollections({ type: "collection" }).toArray()).filter(
        (c) => !c.name.startsWith("system."),
      );
      const tables = [];
      for (const collection of collections) {
        const echantillon = await db
          .collection(collection.name)
          .aggregate([{ $sample: { size: TAILLE_ECHANTILLON } }], { maxTimeMS: DELAI_MAX_MS })
          .toArray();
        const champs = new Map<string, Set<string>>();
        for (const document of echantillon) noterChamps(document, "", champs);
        const enums = valeursDuValidateur((collection as Document).options?.validator);
        const colonnes: Colonne[] = [...champs.entries()].map(([nom, sortes]) => ({
          nom,
          type: [...sortes].join(" ou "),
          valeursPossibles: enums.get(nom),
        }));
        tables.push({
          nom: collection.name,
          colonnes,
          nombreLignes: await db.collection(collection.name).estimatedDocumentCount(),
        });
      }
      this.structure = { type: this.type, tables };
      return this.structure;
    } catch (erreur) {
      if (erreur instanceof ErreurBase) throw erreur;
      throw new ErreurBase((erreur as Error).message);
    }
  }

  /** Vérifie que la collection existe : on ne passe jamais un nom inventé à la base. */
  private async verifierCollection(nom: unknown): Promise<string> {
    const structure = await this.listerTables();
    if (typeof nom !== "string" || !structure.tables.some((t) => t.nom === nom)) {
      throw new ErreurBase(
        `La collection « ${String(nom)} » n'existe pas. Collections disponibles : ${structure.tables.map((t) => t.nom).join(", ")}.`,
      );
    }
    return nom;
  }

  async voirExemples(table: string): Promise<ResultatRequete> {
    const nom = await this.verifierCollection(table);
    const db = await this.base();
    const debut = Date.now();
    const documents = await db.collection(nom).find({}, { maxTimeMS: DELAI_MAX_MS }).limit(5).toArray();
    return enResultat(documents, debut);
  }

  /**
   * La requête est un JSON { "collection": "...", "pipeline": [ ... ] }, écrit en Extended JSON :
   * une date s'écrit { "$date": "2026-10-01T00:00:00Z" }. Seule la commande de lecture aggregate est utilisée.
   */
  async executerRequete(requete: string): Promise<ResultatRequete> {
    // Défense en profondeur : MongoDB n'a pas de transaction en lecture seule, donc le connecteur refuse
    // LUI-MÊME toute étape hors de la liste blanche ($out, $merge...), même si l'appelant a oublié la vérification
    const verification = verifierPipeline(requete);
    if (!verification.autorisee) throw new ErreurBase(verification.raison);
    // Même lecture (avec réparation des petites erreurs de forme) que la vérification
    const lecture = lireRequeteMongo(requete);
    if ("erreur" in lecture) throw new ErreurBase(lecture.erreur);
    const demande = lecture.demande;
    if (!Array.isArray(demande.pipeline)) {
      throw new ErreurBase('Le champ « pipeline » doit être un tableau d\'étapes, par exemple [ { "$match": { ... } } ].');
    }
    const nom = await this.verifierCollection(demande.collection);
    const db = await this.base();
    const debut = Date.now();
    try {
      const documents = await db
        .collection(nom)
        .aggregate([...demande.pipeline, { $limit: LIMITE_LIGNES + 1 }], { maxTimeMS: DELAI_MAX_MS })
        .toArray();
      return enResultat(documents, debut);
    } catch (erreur) {
      throw new ErreurBase((erreur as Error).message);
    }
  }

  async fermer(): Promise<void> {
    await this.client.close().catch(() => undefined);
    this.db = null;
  }
}
