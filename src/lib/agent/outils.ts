// Les trois outils de l'agent : leur description pour Gemini, et leur exécution par le serveur.
// Gemini ne fait que DEMANDER un outil ; c'est toujours le serveur qui l'exécute, après vérification.
import { ErreurBase, type ConnecteurBase, type ResultatRequete, type TypeBase } from "../bases";
import type { AppelOutil, OutilDeclare } from "../ia";
import { verifierRequete } from "../securite";

/** Nombre maximum de lignes envoyées à Gemini (l'écran, lui, peut en afficher 200). */
const LIGNES_POUR_GEMINI = 100;

export function outilsPour(type: TypeBase): OutilDeclare[] {
  const sql = type === "postgresql";
  return [
    {
      nom: "lister_tables",
      description: sql
        ? "Donne la structure de la base PostgreSQL : tables, colonnes et types, liens entre tables (clés étrangères), règles (valeurs permises). À appeler en premier."
        : "Donne la structure de la base MongoDB : collections et champs trouvés dans un échantillon de documents (les champs imbriqués s'écrivent avec un point, par exemple lignes.quantite), valeurs permises. À appeler en premier.",
      parametres: { type: "object", properties: {} },
    },
    {
      nom: "voir_exemples",
      description: sql
        ? "Montre 5 lignes d'une table, pour comprendre les valeurs réelles (par exemple les valeurs d'une colonne de statut)."
        : "Montre 5 documents d'une collection, pour comprendre les valeurs réelles et la forme des documents.",
      parametres: {
        type: "object",
        properties: { table: { type: "string", description: sql ? "Nom exact de la table." : "Nom exact de la collection." } },
        required: ["table"],
      },
    },
    {
      nom: "executer_requete",
      description: sql
        ? "Exécute UNE requête SQL de lecture (SELECT ou WITH) sur PostgreSQL et renvoie les lignes (200 au maximum). Toute modification est refusée."
        : 'Exécute un pipeline d\'agrégation MongoDB de lecture et renvoie les documents (200 au maximum). Le paramètre requete est un texte JSON : {"collection": "nom", "pipeline": [ ...étapes... ]}. Les dates s\'écrivent {"$date": "2026-10-01T00:00:00Z"}. $out, $merge, $where et $function sont refusés.',
      parametres: {
        type: "object",
        properties: {
          requete: {
            type: "string",
            description: sql
              ? "La requête SQL complète."
              : 'Le texte JSON {"collection": "...", "pipeline": [...]}.',
          },
        },
        required: ["requete"],
      },
    },
  ];
}

/** Ce que l'outil a produit, pour la boucle (étapes, journal) et pour Gemini. */
export type ExecutionOutil = {
  /** Résultat renvoyé à Gemini (objet JSON simple). */
  pourGemini: unknown;
  /** Phrase en langage simple pour l'utilisateur (ENF18). */
  message: string;
  /** Pour executer_requete : la requête et son résultat, ou la raison de l'échec. */
  requete?: string;
  resultat?: ResultatRequete;
  echec?: "refusee" | "erreur";
};

function lignesPourGemini(resultat: ResultatRequete) {
  return {
    colonnes: resultat.colonnes,
    lignes: resultat.lignes.slice(0, LIGNES_POUR_GEMINI),
    nombre_de_lignes: resultat.lignes.length,
    coupe: resultat.tronque || resultat.lignes.length > LIGNES_POUR_GEMINI,
  };
}

export async function executerOutil(appel: AppelOutil, base: ConnecteurBase): Promise<ExecutionOutil> {
  const sql = base.type === "postgresql";
  try {
    if (appel.nom === "lister_tables") {
      const structure = await base.listerTables();
      const nombre = structure.tables.length;
      return {
        pourGemini: structure,
        message: `Je regarde la structure de la base : ${nombre} ${sql ? "table" : "collection"}${nombre > 1 ? "s" : ""} trouvée${nombre > 1 ? "s" : ""}.`,
      };
    }

    if (appel.nom === "voir_exemples") {
      const table = String(appel.arguments.table ?? "");
      const resultat = await base.voirExemples(table);
      return {
        pourGemini: lignesPourGemini(resultat),
        message: `Je regarde ${resultat.lignes.length} ${sql ? "lignes de la table" : "documents de la collection"} ${table}.`,
      };
    }

    if (appel.nom === "executer_requete") {
      // Gemini envoie parfois le pipeline MongoDB comme un objet au lieu d'un texte : on accepte les deux
      const brute = appel.arguments.requete;
      const requete = typeof brute === "string" ? brute : JSON.stringify(brute ?? "");
      const verification = verifierRequete(base.type, requete);
      if (!verification.autorisee) {
        return {
          pourGemini: { refusee: true, raison: verification.raison },
          message: `Requête refusée : ${verification.raison}`,
          requete,
          echec: "refusee",
        };
      }
      const resultat = await base.executerRequete(requete);
      return {
        pourGemini: lignesPourGemini(resultat),
        message: `J'exécute la requête en lecture seule : ${resultat.lignes.length} ${sql ? "ligne" : "document"}${resultat.lignes.length > 1 ? "s" : ""} en ${resultat.dureeMs} ms.`,
        requete,
        resultat,
      };
    }

    return { pourGemini: { erreur: `Outil inconnu : ${appel.nom}` }, message: `Outil inconnu : ${appel.nom}.`, echec: "erreur" };
  } catch (erreur) {
    const message = erreur instanceof ErreurBase ? erreur.message : "Erreur inattendue de la base.";
    const brute = appel.arguments.requete;
    return {
      pourGemini: { erreur: message },
      message: `La base a renvoyé une erreur : ${message}`,
      requete: appel.nom === "executer_requete" ? (typeof brute === "string" ? brute : JSON.stringify(brute)) : undefined,
      echec: "erreur",
    };
  }
}
