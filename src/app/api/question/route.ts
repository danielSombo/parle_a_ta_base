// Route API : reçoit une question, fait travailler l'agent et renvoie les étapes EN DIRECT (streaming).
// Format NDJSON : une ligne JSON par événement ({ "type": "etape" }, puis { "type": "fin" } ou { "type": "erreur" }).
// Étape 6 : bases de démonstration seulement ; comptes, limites et journal viendront à l'étape 7.
import { lancerAgent } from "@/lib/agent/boucle";
import { BASES_DEMO, ouvrirBaseDemo, type CleBaseDemo } from "@/lib/bases";
import type { Message } from "@/lib/ia";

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
  let corps: { question?: unknown; base?: unknown; conversation?: unknown };
  try {
    corps = await requete.json();
  } catch {
    return Response.json({ erreur: "La demande doit être un JSON." }, { status: 400 });
  }
  const question = typeof corps.question === "string" ? corps.question.trim() : "";
  if (!question || question.length > QUESTION_MAX) {
    return Response.json({ erreur: `La question doit faire entre 1 et ${QUESTION_MAX} caractères.` }, { status: 400 });
  }
  if (typeof corps.base !== "string" || !(corps.base in BASES_DEMO)) {
    return Response.json({ erreur: "Base inconnue." }, { status: 400 });
  }
  const cle = corps.base as CleBaseDemo;
  const conversation = nettoyerConversation(corps.conversation);

  const encodeur = new TextEncoder();
  const flux = new ReadableStream({
    async start(controleur) {
      const envoyer = (evenement: unknown) => controleur.enqueue(encodeur.encode(`${JSON.stringify(evenement)}\n`));
      const base = ouvrirBaseDemo(cle);
      try {
        const resultat = await lancerAgent({
          question,
          base,
          nomBase: BASES_DEMO[cle].nom,
          conversation,
          surEtape: (etape) => envoyer({ type: "etape", ...etape }),
        });
        envoyer({ type: "fin", ...resultat });
      } catch {
        envoyer({ type: "erreur", message: "Une erreur inattendue est survenue. Réessayez." });
      } finally {
        await base.fermer();
        controleur.close();
      }
    },
  });

  return new Response(flux, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
