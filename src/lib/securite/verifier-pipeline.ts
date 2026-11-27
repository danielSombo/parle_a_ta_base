// Vérification d'un pipeline d'agrégation MongoDB AVANT son exécution (barrière 2).
// MongoDB n'a pas de transaction en lecture seule : cette liste blanche compte donc encore plus.
// Les autres protections restent en place : seule la commande aggregate est appelée, et le compte a le rôle « read ».
import { BSON, type Document } from "mongodb";
import { AUTORISEE, refusee, type Verification } from "./types";

/**
 * Liste blanche : les seules étapes permises. Tout ce qui n'y est pas est refusé, y compris les étapes
 * qui écrivent ($out, $merge) et celles qui lisent l'état du serveur ($currentOp, $collStats…).
 */
const ETAPES_PERMISES = new Set([
  "$match", "$project", "$addFields", "$set", "$unset", "$unwind", "$group", "$sort", "$limit", "$skip",
  "$count", "$lookup", "$graphLookup", "$unionWith", "$sortByCount", "$bucket", "$bucketAuto", "$facet",
  "$replaceRoot", "$replaceWith", "$sample", "$setWindowFields", "$densify", "$fill",
]);

/** Opérateurs qui exécutent du code JavaScript ou écrivent : interdits à n'importe quel niveau. */
const OPERATEURS_INTERDITS = new Set(["$where", "$function", "$accumulator", "$out", "$merge"]);

const ETAPES_MAX = 30;

/** Cherche un opérateur interdit à n'importe quelle profondeur du document. */
function operateurInterdit(valeur: unknown): string | null {
  if (Array.isArray(valeur)) {
    for (const element of valeur) {
      const trouve = operateurInterdit(element);
      if (trouve) return trouve;
    }
  } else if (valeur && typeof valeur === "object" && !(valeur instanceof Date)) {
    for (const [cle, sousValeur] of Object.entries(valeur as Document)) {
      if (OPERATEURS_INTERDITS.has(cle)) return cle;
      const trouve = operateurInterdit(sousValeur);
      if (trouve) return trouve;
    }
  }
  return null;
}

/** Vérifie chaque étape d'un pipeline, et les sous-pipelines de $lookup, $unionWith et $facet. */
function verifierEtapes(pipeline: unknown, profondeur = 0): Verification {
  if (!Array.isArray(pipeline)) return refusee('Le pipeline doit être un tableau d\'étapes : [ { "$match": { ... } }, ... ].');
  if (pipeline.length > ETAPES_MAX) return refusee(`Le pipeline a trop d'étapes (${ETAPES_MAX} au maximum).`);
  if (profondeur > 3) return refusee("Les sous-pipelines sont trop imbriqués.");

  for (const etape of pipeline) {
    if (!etape || typeof etape !== "object" || Array.isArray(etape)) {
      return refusee("Chaque étape doit être un objet, par exemple { \"$match\": { ... } }.");
    }
    const cles = Object.keys(etape as Document);
    if (cles.length !== 1) return refusee(`Chaque étape doit avoir un seul nom d'étape (trouvé : ${cles.join(", ") || "aucun"}).`);
    const nom = cles[0];
    if (!ETAPES_PERMISES.has(nom)) {
      return refusee(
        `L'étape ${nom} n'est pas permise. ParleÀTaBase sert seulement à lire les données. ` +
          `Étapes permises : ${[...ETAPES_PERMISES].join(", ")}.`,
      );
    }
    const contenu = (etape as Document)[nom] as Document;
    const sousPipelines: unknown[] = [];
    if ((nom === "$lookup" || nom === "$unionWith") && contenu && typeof contenu === "object" && contenu.pipeline) {
      sousPipelines.push(contenu.pipeline);
    }
    if (nom === "$facet" && contenu && typeof contenu === "object") sousPipelines.push(...Object.values(contenu));
    for (const sousPipeline of sousPipelines) {
      const resultat = verifierEtapes(sousPipeline, profondeur + 1);
      if (!resultat.autorisee) return resultat;
    }
  }
  return AUTORISEE;
}

/**
 * Vérifie une requête MongoDB : un JSON { "collection": "...", "pipeline": [ ... ] }.
 * La collection elle-même est vérifiée par le connecteur (elle doit exister).
 */
export function verifierPipeline(requete: string): Verification {
  if (!requete || !requete.trim()) return refusee("La requête est vide.");
  if (requete.length > 20_000) return refusee("La requête est trop longue (20 000 caractères au maximum).");

  let demande: Document;
  try {
    demande = BSON.EJSON.parse(requete, { relaxed: true }) as Document;
  } catch {
    return refusee('La requête doit être un JSON valide : { "collection": "...", "pipeline": [ ... ] }.');
  }
  if (!demande || typeof demande !== "object" || Array.isArray(demande)) {
    return refusee('La requête doit être un objet JSON : { "collection": "...", "pipeline": [ ... ] }.');
  }
  if (typeof demande.collection !== "string" || !demande.collection) {
    return refusee("Le champ « collection » doit donner le nom de la collection à lire.");
  }

  const interdit = operateurInterdit(demande.pipeline);
  if (interdit) {
    return refusee(
      `L'opérateur ${interdit} est interdit : il écrit dans la base ou exécute du code. ` +
        "ParleÀTaBase sert seulement à lire les données.",
    );
  }
  return verifierEtapes(demande.pipeline);
}
