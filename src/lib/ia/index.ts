// Point d'entrée de l'IA : choisit le fournisseur et le modèle, avec des secours (ENF19).
// La liste IA_MODELES donne les modèles par ordre de préférence, sous la forme « fournisseur:modèle »,
// par exemple « groq:qwen/qwen3-32b,gemini:gemini-3.5-flash ».
import { ApiError } from "@google/genai";
import { appelerGemini } from "./gemini";
import { appelerGroq } from "./groq";
import { ErreurFournisseur, ErreurIA, type AppelOutil, type Message, type ParametresTour, type TourIA } from "./types";

export * from "./types";

function modelesDeSecours(): string[] {
  const liste = (process.env.IA_MODELES ?? "")
    .split(",")
    .map((modele) => modele.trim())
    .filter(Boolean);
  if (liste.length === 0) throw new ErreurIA("configuration", "La liste IA_MODELES manque dans les variables d'environnement.");
  return liste;
}

function codeHttp(erreur: unknown): number | undefined {
  if (erreur instanceof ErreurFournisseur || erreur instanceof ApiError) return erreur.status;
  return undefined;
}

function delaiDepasse(erreur: unknown): boolean {
  return (
    erreur instanceof Error &&
    (erreur.name === "AbortError" || erreur.name === "TimeoutError" || /timed? ?out|abort/i.test(erreur.message))
  );
}

/**
 * Vrai si un autre modèle peut répondre : quota (429), panne passagère (5xx), délai dépassé,
 * ou appel d'outil mal formé par le modèle (Groq renvoie alors un 400 « tool_use_failed »).
 */
function modeleIndisponible(erreur: unknown): boolean {
  const outilMalForme =
    erreur instanceof ErreurFournisseur && erreur.status === 400 && /tool_use_failed|failed to call a function/i.test(erreur.message);
  return [429, 500, 502, 503, 504].includes(codeHttp(erreur) ?? 0) || delaiDepasse(erreur) || outilMalForme;
}

function traduireErreur(erreur: unknown): ErreurIA {
  if (erreur instanceof ErreurIA) return erreur;
  const code = codeHttp(erreur);
  if (code === 429) return new ErreurIA("quota", "Le quota gratuit de l'IA est atteint pour le moment. Réessayez plus tard.");
  if (code && code >= 500) return new ErreurIA("service", "L'IA est très demandée en ce moment. Réessayez dans quelques minutes.");
  if (code) return new ErreurIA("cle", `L'IA a refusé la demande (code ${code}). Vérifiez la clé et le modèle.`);
  if (delaiDepasse(erreur)) return new ErreurIA("service", "L'IA met trop de temps à répondre. Réessayez dans quelques minutes.");
  return new ErreurIA("service", "Le service d'IA est injoignable pour le moment.");
}

function appeler(modeleComplet: string, params: ParametresTour): Promise<TourIA> {
  const [fournisseur, ...reste] = modeleComplet.split(":");
  const modele = reste.join(":");
  if (fournisseur === "groq") return appelerGroq(modele, params);
  if (fournisseur === "gemini") return appelerGemini(modele, params);
  throw new ErreurIA("configuration", `Fournisseur d'IA inconnu : ${fournisseur}.`);
}

/**
 * Un tour de la boucle. Au premier tour d'une question, les modèles de secours sont essayés dans l'ordre.
 * Aux tours suivants, on redonne le modèle qui a répondu (réessayé une fois après 3 s s'il est indisponible).
 */
export async function envoyerTour(
  params: ParametresTour & { modele?: string; exclure?: string[] },
): Promise<TourIA> {
  const candidats = params.modele
    ? [params.modele, params.modele]
    : modelesDeSecours().filter((modele) => !params.exclure?.includes(modele));
  if (candidats.length === 0) throw new ErreurIA("service", "Aucun modèle d'IA n'est disponible pour le moment.");
  let derniereErreur: unknown = null;
  for (const [rang, modele] of candidats.entries()) {
    if (params.modele && rang > 0) await new Promise((attendre) => setTimeout(attendre, 3_000));
    try {
      return await appeler(modele, params);
    } catch (erreur) {
      derniereErreur = erreur;
      if (!modeleIndisponible(erreur)) break;
    }
  }
  throw traduireErreur(derniereErreur);
}

export function messageUtilisateur(texte: string): Message {
  return { role: "utilisateur", texte };
}

export function messageResultats(resultats: { appel: AppelOutil; resultat: unknown }[]): Message {
  return { role: "resultats", resultats };
}
