// Lecture d'une requête MongoDB écrite par l'IA : { "collection": "...", "pipeline": [ ... ] } en Extended JSON.
// Les modèles font souvent de petites erreurs de forme sur les longs pipelines (accolade oubliée ou en trop,
// guillemets échappés deux fois). On les répare ici ; la requête réparée passe ensuite par la vérification
// (liste blanche) comme toute autre requête : la sécurité ne dépend pas de cette réparation.
import { BSON, type Document } from "mongodb";

/** Rééquilibre les accolades et crochets : retire ceux qui ferment sans avoir été ouverts, ajoute ceux qui manquent. */
function equilibrer(texte: string): string {
  const pile: string[] = [];
  let resultat = "";
  let dansTexte = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (dansTexte) {
      resultat += c;
      if (c === "\\") resultat += texte[++i] ?? "";
      else if (c === '"') dansTexte = false;
      continue;
    }
    if (c === '"') dansTexte = true;
    else if (c === "{" || c === "[") pile.push(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") {
      if (pile[pile.length - 1] !== c) continue; // fermeture en trop : on la retire
      pile.pop();
    }
    resultat += c;
  }
  return resultat + pile.reverse().join("");
}

function essayer(texte: string): Document | null {
  try {
    const valeur = BSON.EJSON.parse(texte, { relaxed: true });
    return valeur && typeof valeur === "object" && !Array.isArray(valeur) ? (valeur as Document) : null;
  } catch {
    return null;
  }
}

/** Renvoie la requête lue, ou une erreur qui dit où se trouve le problème (pour que l'IA se corrige). */
export function lireRequeteMongo(brute: string): { demande: Document } | { erreur: string } {
  const texte = brute
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const sansDoubleEchappement = texte.includes('\\"') && !texte.includes('"collection"') ? texte.replace(/\\"/g, '"') : texte;
  for (const candidat of [texte, sansDoubleEchappement, equilibrer(sansDoubleEchappement)]) {
    const demande = essayer(candidat);
    if (demande) return { demande };
  }
  // Une accolade ou un crochet en trop au milieu : on essaie d'en retirer un seul, à chaque position possible
  for (let i = 0; i < sansDoubleEchappement.length; i++) {
    if (sansDoubleEchappement[i] !== "}" && sansDoubleEchappement[i] !== "]") continue;
    const demande = essayer(equilibrer(sansDoubleEchappement.slice(0, i) + sansDoubleEchappement.slice(i + 1)));
    if (demande && Array.isArray(demande.pipeline)) return { demande };
  }
  let detail = "";
  try {
    JSON.parse(sansDoubleEchappement);
  } catch (erreur) {
    detail = ` Erreur de syntaxe : ${(erreur as Error).message}.`;
  }
  return {
    erreur:
      'La requête doit être un JSON valide de la forme { "collection": "...", "pipeline": [ ... ] }.' +
      `${detail} Vérifie que chaque accolade { et chaque crochet [ ouvert est bien fermé, sans guillemets échappés (\\").` +
      ' Les dates s\'écrivent { "$date": "2026-10-01T00:00:00Z" }.',
  };
}
