// Affiche les modèles utilisables avec les clés de .env.local (pour choisir IA_MODELES).
// Lancer : npx tsx --env-file=.env.local scripts/lister-modeles.ts
import { listerModelesGemini } from "../src/lib/ia/gemini";
import { listerModelesGroq } from "../src/lib/ia/groq";

async function afficher(nom: string, lister: () => Promise<string[]>) {
  try {
    const modeles = await lister();
    console.log(`${nom} (${modeles.length}) : ${modeles.join(", ")}\n`);
  } catch (erreur) {
    console.log(`${nom} : erreur, ${(erreur as Error).message}\n`);
  }
}

async function principal() {
  await afficher("Groq", listerModelesGroq);
  await afficher("Gemini", listerModelesGemini);
}

principal();
