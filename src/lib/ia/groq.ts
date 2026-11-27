// Fournisseur Groq (API compatible OpenAI) : le seul fichier qui parle à Groq.
// Groq exécute des modèles ouverts (Qwen, Llama…) sur des puces spécialisées : réponses très rapides.
import { ErreurFournisseur, ErreurIA, type AppelOutil, type Message, type ParametresTour, type TourIA } from "./types";

const ADRESSE = "https://api.groq.com/openai/v1";
const DELAI_MS = 30_000;

type MessageOpenAI = Record<string, unknown>;

function cle(): string {
  const valeur = process.env.GROQ_API_KEY;
  if (!valeur) throw new ErreurIA("configuration", "La clé GROQ_API_KEY manque dans les variables d'environnement.");
  return valeur;
}

/** Traduit l'historique commun au format de Groq (messages system, user, assistant et tool). */
function versGroq(instructions: string, historique: Message[]): MessageOpenAI[] {
  const messages: MessageOpenAI[] = [{ role: "system", content: instructions }];
  for (const message of historique) {
    if (message.role === "utilisateur") {
      messages.push({ role: "user", content: message.texte });
    } else if (message.role === "modele") {
      messages.push({
        role: "assistant",
        content: message.texte || null,
        ...(message.appels.length > 0
          ? {
              tool_calls: message.appels.map((appel) => ({
                id: appel.id,
                type: "function",
                function: { name: appel.nom, arguments: JSON.stringify(appel.arguments) },
              })),
            }
          : {}),
      });
    } else {
      for (const { appel, resultat } of message.resultats) {
        messages.push({ role: "tool", tool_call_id: appel.id, content: JSON.stringify(resultat) });
      }
    }
  }
  return messages;
}

async function requete(chemin: string, corps?: unknown): Promise<Record<string, unknown>> {
  const reponse = await fetch(`${ADRESSE}${chemin}`, {
    method: corps ? "POST" : "GET",
    headers: { Authorization: `Bearer ${cle()}`, "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
    signal: AbortSignal.timeout(DELAI_MS),
  });
  if (!reponse.ok) {
    throw new ErreurFournisseur(reponse.status, `Groq a répondu ${reponse.status} : ${(await reponse.text()).slice(0, 300)}`);
  }
  return (await reponse.json()) as Record<string, unknown>;
}

export async function appelerGroq(modele: string, params: ParametresTour): Promise<TourIA> {
  const donnees = await requete("/chat/completions", {
    model: modele,
    messages: versGroq(params.instructions, params.historique),
    tools: params.outils.length
      ? params.outils.map((outil) => ({
          type: "function",
          function: { name: outil.nom, description: outil.description, parameters: outil.parametres },
        }))
      : undefined,
    temperature: 0.2,
  });
  const choix = (donnees.choices as { message: Record<string, unknown> }[] | undefined)?.[0]?.message ?? {};
  // Certains modèles écrivent leur réflexion entre <think> et </think> : on ne la montre pas
  const texte = String(choix.content ?? "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .trim();
  const appels: AppelOutil[] = ((choix.tool_calls as { id: string; function: { name: string; arguments: string } }[]) ?? []).map(
    (appel) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(appel.function.arguments || "{}");
      } catch {
        args = {};
      }
      return { id: appel.id, nom: appel.function.name, arguments: args };
    },
  );
  return {
    texte,
    appels,
    messageModele: { role: "modele", texte, appels, fournisseur: "groq" },
    modele: `groq:${modele}`,
  };
}

/** Liste les modèles Groq disponibles avec la clé. */
export async function listerModelesGroq(): Promise<string[]> {
  const donnees = await requete("/models");
  return ((donnees.data as { id: string }[]) ?? []).map((modele) => modele.id).sort();
}
