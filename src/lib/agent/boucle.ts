// La boucle de l'agent, codée à la main (sans bibliothèque d'agents) :
// 1. on envoie la question à Gemini avec les règles et les outils ;
// 2. Gemini demande un outil, le serveur l'exécute (après vérification) et lui renvoie le résultat ;
// 3. on recommence jusqu'à la réponse finale, 8 tours et 3 échecs de requête au maximum.
import type { ConnecteurBase, ResultatRequete } from "../bases";
import { envoyerTour, ErreurIA, messageResultats, messageUtilisateur, type Message } from "../ia";
import { instructionsAgent, MARQUE_REFUS } from "./instructions";
import { executerOutil, outilsPour } from "./outils";

export const TOURS_MAX = 8;
export const ECHECS_MAX = 3;

/** Une étape montrée en direct à l'utilisateur (streaming). */
export type Etape = {
  sorte: "outil" | "requete" | "refus" | "erreur" | "reponse";
  message: string;
  requete?: string;
  /** Vrai seulement si une requête a été exécutée et que la base a renvoyé une erreur. */
  echecRequete?: boolean;
};

export type ResultatAgent = {
  statut: "reussie" | "echec" | "refusee";
  reponse: string;
  /** Dernière requête exécutée avec succès, et son résultat (pour le tableau, le graphique et le journal). */
  requete?: string;
  resultat?: ResultatRequete;
  nbEssais: number;
  tours: number;
  dureeMs: number;
  modele?: string;
  /** Historique court pour la question suivante (questions de suivi) : questions et réponses finales seulement. */
  conversation: Message[];
};

export async function lancerAgent(params: {
  question: string;
  base: ConnecteurBase;
  nomBase: string;
  /** Historique court des questions précédentes de la même conversation. */
  conversation?: Message[];
  surEtape?: (etape: Etape) => void;
}): Promise<ResultatAgent> {
  const debut = Date.now();
  const signaler = params.surEtape ?? (() => undefined);
  const instructions = instructionsAgent(params.base.type, params.nomBase);
  const outils = outilsPour(params.base.type);
  const conversation = params.conversation ?? [];
  const historique: Message[] = [...conversation, messageUtilisateur(params.question)];

  let modele: string | undefined;
  /** Modèles tombés en panne pendant cette question : on ne les réessaie pas en recommençant. */
  const modelesEnPanne: string[] = [];
  let nbEssais = 0;
  let echecs = 0;
  let refus = 0;
  let derniereRequete: string | undefined;
  let dernierResultat: ResultatRequete | undefined;
  let relanceSansRequete = false;

  const terminer = (statut: ResultatAgent["statut"], reponse: string, tours: number): ResultatAgent => {
    signaler({ sorte: "reponse", message: reponse });
    // Dans l'historique, seulement la réponse : si on y recopiait la requête, le modèle pourrait imiter
    // ce texte à la question suivante et répondre sans rien exécuter (hallucination observée en essai)
    const resume = reponse;
    return {
      statut,
      reponse,
      requete: derniereRequete,
      resultat: dernierResultat,
      nbEssais,
      tours,
      dureeMs: Date.now() - debut,
      modele,
      conversation: [...historique.slice(0, conversation.length + 1), { role: "modele", texte: resume, appels: [] }],
    };
  };

  for (let tour = 1; tour <= TOURS_MAX; tour++) {
    let reponseGemini;
    try {
      reponseGemini = await envoyerTour({ instructions, historique, outils, modele, exclure: modelesEnPanne });
    } catch (erreur) {
      // « cle » couvre aussi un appel d'outil mal formé qui a épuisé les essais : un autre modèle peut réussir
      const passagere = erreur instanceof ErreurIA && erreur.sorte !== "configuration";
      // Le modèle est tombé en panne au milieu de la question : on ne peut pas changer de modèle en cours
      // de route (signatures de réflexion), donc on recommence la question depuis le début avec un autre modèle.
      // Deux redémarrages au plus, chacun avec un modèle différent (par exemple Groq, puis Gemini)
      if (passagere && modele && modelesEnPanne.length < 2) {
        modelesEnPanne.push(modele);
        signaler({ sorte: "erreur", message: "L'IA a été interrompue : je recommence avec un autre modèle." });
        historique.splice(conversation.length + 1);
        modele = undefined;
        nbEssais = echecs = refus = 0;
        derniereRequete = undefined;
        dernierResultat = undefined;
        tour = 0;
        continue;
      }
      const message = erreur instanceof ErreurIA ? erreur.message : "L'IA est injoignable pour le moment.";
      signaler({ sorte: "erreur", message });
      return terminer("echec", message, tour);
    }
    modele = reponseGemini.modele;
    historique.push(reponseGemini.messageModele);

    // Pas d'outil demandé : c'est la réponse finale
    if (reponseGemini.appels.length === 0) {
      const texte = reponseGemini.texte ?? "";
      const annonceRefus = texte.includes(MARQUE_REFUS);
      const reponse = texte.replaceAll(MARQUE_REFUS, "").trim() || "Je n'ai pas réussi à formuler une réponse.";
      // Garde-fou contre l'hallucination (ENF12) : un chiffre sans aucune requête exécutée pour CETTE question
      // est refusé par le serveur, et l'agent doit d'abord exécuter une requête (une seule relance)
      if (!derniereRequete && /\d/.test(reponse) && !relanceSansRequete) {
        relanceSansRequete = true;
        signaler({ sorte: "erreur", message: "Réponse sans requête refusée : je vérifie dans la base." });
        historique.push(
          messageUtilisateur(
            "Tu n'as exécuté aucune requête pour cette question. Exécute une requête avec executer_requete " +
              "avant de répondre : aucun chiffre ne doit venir d'une réponse précédente ni de ta mémoire.",
          ),
        );
        continue;
      }
      // Une question refusée (modification, hors sujet) se termine sans requête exécutée
      const statut = !derniereRequete && (annonceRefus || refus > 0) ? "refusee" : "reussie";
      return terminer(statut, reponse, tour);
    }

    // Le serveur exécute les outils demandés, l'un après l'autre
    const resultats = [];
    for (const appel of reponseGemini.appels) {
      const execution = await executerOutil(appel, params.base);
      if (appel.nom === "executer_requete") {
        nbEssais++;
        if (execution.echec === "refusee") refus++;
        if (execution.echec) echecs++;
        else {
          derniereRequete = execution.requete;
          dernierResultat = execution.resultat;
        }
        if (execution.requete) signaler({ sorte: "requete", message: "J'écris la requête.", requete: execution.requete });
      }
      signaler({
        sorte: execution.echec === "refusee" ? "refus" : execution.echec ? "erreur" : "outil",
        message: execution.message,
        ...(appel.nom === "executer_requete" && execution.echec === "erreur" ? { echecRequete: true } : {}),
      });
      resultats.push({ appel, resultat: execution.pourGemini });
    }
    historique.push(messageResultats(resultats));

    if (echecs >= ECHECS_MAX) {
      return terminer(
        refus >= ECHECS_MAX ? "refusee" : "echec",
        "Je n'ai pas réussi à trouver la réponse après 3 essais. Essayez de reformuler la question, par exemple en précisant la période ou ce que vous voulez compter.",
        tour,
      );
    }
  }

  return terminer(
    "echec",
    `Je n'ai pas trouvé la réponse en ${TOURS_MAX} étapes. Essayez une question plus simple ou plus précise.`,
    TOURS_MAX,
  );
}
