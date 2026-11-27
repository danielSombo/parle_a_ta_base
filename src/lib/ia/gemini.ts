// Fournisseur Gemini (Google) : le seul fichier qui parle à Gemini. Utilisé en secours de Groq.
import { GoogleGenAI, type Content } from "@google/genai";
import { ErreurIA, type AppelOutil, type Message, type ParametresTour, type TourIA } from "./types";

let client: GoogleGenAI | null = null;

function obtenirClient(): GoogleGenAI {
  const cle = process.env.GEMINI_API_KEY;
  if (!cle) throw new ErreurIA("configuration", "La clé GEMINI_API_KEY manque dans les variables d'environnement.");
  client ??= new GoogleGenAI({
    apiKey: cle,
    // 30 s au maximum par appel, une seule tentative : le modèle de secours sert de nouvelle tentative
    httpOptions: { timeout: 30_000, retryOptions: { attempts: 1 } },
  });
  return client;
}

/** Traduit l'historique commun au format de Gemini. */
function versGemini(historique: Message[]): Content[] {
  return historique.map((message): Content => {
    if (message.role === "utilisateur") return { role: "user", parts: [{ text: message.texte }] };
    if (message.role === "modele") {
      // Réponse brute de Gemini : renvoyée telle quelle, car elle contient les signatures de réflexion
      if (message.fournisseur === "gemini" && message.brut) return message.brut as Content;
      return {
        role: "model",
        parts: [
          ...(message.texte ? [{ text: message.texte }] : []),
          ...message.appels.map((appel) => ({ functionCall: { id: appel.id, name: appel.nom, args: appel.arguments } })),
        ],
      };
    }
    return {
      role: "user",
      parts: message.resultats.map(({ appel, resultat }) => ({
        functionResponse: { id: appel.id, name: appel.nom, response: { resultat } },
      })),
    };
  });
}

export async function appelerGemini(modele: string, params: ParametresTour): Promise<TourIA> {
  const reponse = await obtenirClient().models.generateContent({
    model: modele,
    contents: versGemini(params.historique),
    config: {
      systemInstruction: params.instructions,
      tools: params.outils.length
        ? [
            {
              functionDeclarations: params.outils.map((outil) => ({
                name: outil.nom,
                description: outil.description,
                parametersJsonSchema: outil.parametres,
              })),
            },
          ]
        : undefined,
    },
  });
  const brut: Content = reponse.candidates?.[0]?.content ?? { role: "model", parts: [] };
  // Le texte de la réponse, sans les « pensées » internes du modèle
  const texte = (brut.parts ?? [])
    .filter((partie) => typeof partie.text === "string" && !partie.thought)
    .map((partie) => partie.text)
    .join("")
    .trim();
  const appels: AppelOutil[] = (reponse.functionCalls ?? []).map((appel) => ({
    id: appel.id,
    nom: appel.name ?? "",
    arguments: (appel.args ?? {}) as Record<string, unknown>,
  }));
  return {
    texte,
    appels,
    messageModele: { role: "modele", texte, appels, brut, fournisseur: "gemini" },
    modele: `gemini:${modele}`,
  };
}

/** Liste les modèles Gemini capables de générer du texte avec la clé. */
export async function listerModelesGemini(): Promise<string[]> {
  const modeles: string[] = [];
  for await (const modele of await obtenirClient().models.list()) {
    if (modele.supportedActions?.includes("generateContent")) modeles.push((modele.name ?? "").replace("models/", ""));
  }
  return modeles;
}
