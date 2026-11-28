// Route API : reçoit une question, fait travailler l'agent et renvoie les étapes EN DIRECT (streaming).
// Format NDJSON : une ligne JSON par événement ({ "type": "etape" }, puis { "type": "fin" } ou { "type": "erreur" }).
// Limites du jour vérifiées et question écrite dans le journal avant tout appel à l'IA (étape 7.3).
import { lancerAgent } from "@/lib/agent/boucle";
import { BASES_DEMO, ouvrirBaseDemo, type CleBaseDemo, type ConnecteurBase, type TypeBase } from "@/lib/bases";
import { ouvrirBaseUtilisateur } from "@/lib/bases-utilisateurs";
import type { Message } from "@/lib/ia";
import { identifierAuteur, journalDebut, journalFin, questionsRestantes } from "@/lib/limites";

const QUESTION_MAX = 500;
const CONVERSATION_MAX = 10;

/**
 * L'historique vient du navigateur : on ne garde que des textes (questions et réponses), jamais des appels
 * d'outils ou des résultats, pour qu'on ne puisse pas glisser de faux résultats dans la conversation.
 */
function nettoyerConversation(brute: unknown): Message[] {
  if (!Array.isArray(brute)) return [];
  return brute
    .slice(-CONVERSATION_MAX)
    .filter(
      (m): m is { role: "utilisateur" | "modele"; texte: string } =>
        !!m && (m.role === "utilisateur" || m.role === "modele") && typeof m.texte === "string",
    )
    .map((m) =>
      m.role === "utilisateur"
        ? { role: "utilisateur", texte: m.texte.slice(0, QUESTION_MAX) }
        : { role: "modele", texte: m.texte.slice(0, 4_000), appels: [] },
    );
}

export async function POST(requete: Request) {
  let corps: { question?: unknown; base?: unknown; baseId?: unknown; conversation?: unknown };
  try {
    corps = await requete.json();
  } catch {
    return Response.json({ erreur: "La demande doit être un JSON." }, { status: 400 });
  }
  const question = typeof corps.question === "string" ? corps.question.trim() : "";
  if (!question || question.length > QUESTION_MAX) {
    return Response.json({ erreur: `La question doit faire entre 1 et ${QUESTION_MAX} caractères.` }, { status: 400 });
  }
  const baseId = typeof corps.baseId === "string" ? corps.baseId : null;
  if (!baseId && (typeof corps.base !== "string" || !(corps.base in BASES_DEMO))) {
    return Response.json({ erreur: "Base inconnue." }, { status: 400 });
  }
  const conversation = nettoyerConversation(corps.conversation);

  // Qui pose la question, et lui reste-t-il des questions aujourd'hui ? (avant tout appel à l'IA)
  const auteur = await identifierAuteur();
  if ("refus" in auteur) return Response.json({ erreur: auteur.refus }, { status: 403 });

  // La base : une base de démonstration, ou une base de l'utilisateur (comptes connectés seulement)
  let choix: { base: ConnecteurBase; nom: string; type: TypeBase };
  if (baseId) {
    if (auteur.sorte !== "inscrit") {
      return Response.json({ erreur: "Connectez-vous pour interroger vos propres bases." }, { status: 401 });
    }
    const ouverte = await ouvrirBaseUtilisateur(auteur.profilId, baseId);
    if (!ouverte) return Response.json({ erreur: "Base introuvable." }, { status: 404 });
    choix = { base: ouverte.connecteur, nom: ouverte.nom, type: ouverte.type };
  } else {
    const cle = corps.base as CleBaseDemo;
    choix = { base: ouvrirBaseDemo(cle), nom: BASES_DEMO[cle].nom, type: BASES_DEMO[cle].type };
  }

  const quota = await questionsRestantes(auteur);
  if (quota.restantes === 0) {
    await choix.base.fermer();
    return Response.json({ erreur: quota.message, limiteAtteinte: true, restantes: 0 }, { status: 429 });
  }
  const idJournal = await journalDebut(auteur, question, choix.type, baseId ?? undefined);

  const encodeur = new TextEncoder();
  const depart = Date.now();
  let arretee = false;
  // Connexion coupée : l'utilisateur a cliqué sur Arrêter ou a fermé la page
  const coupee = () => arretee || requete.signal.aborted;
  let journalComplet = false;
  const flux = new ReadableStream({
    async start(controleur) {
      const envoyer = (evenement: unknown) => controleur.enqueue(encodeur.encode(`${JSON.stringify(evenement)}\n`));
      const base = choix.base;
      try {
        const resultat = await lancerAgent({
          question,
          base,
          nomBase: choix.nom,
          conversation,
          // Si la connexion est coupée, l'agent s'arrête à l'étape suivante au lieu de continuer pour rien
          surEtape: (etape) => {
            if (coupee()) throw new Error("Question arrêtée");
            envoyer({ type: "etape", ...etape });
          },
        });
        if (coupee()) throw new Error("Question arrêtée");
        await journalFin(idJournal, resultat);
        journalComplet = true;
        envoyer({ type: "fin", ...resultat, restantes: quota.restantes - 1, idJournal });
      } catch {
        if (!journalComplet) {
          await journalFin(idJournal, { statut: coupee() ? "arretee" : "echec", nbEssais: 0, dureeMs: Date.now() - depart });
        }
        if (!coupee()) envoyer({ type: "erreur", message: "Une erreur inattendue est survenue. Réessayez." });
      } finally {
        await base.fermer();
        if (!arretee) controleur.close();
      }
    },
    cancel() {
      arretee = true;
    },
  });

  return new Response(flux, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
