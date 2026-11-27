// Essai de l'agent complet sur de vraies questions (Gemini + bases en ligne).
// Lancer : npx tsx --env-file=.env.local scripts/essai-agent.ts
//      ou : npx tsx --env-file=.env.local scripts/essai-agent.ts pharmacie "Combien de clients avons-nous ?"
import { lancerAgent } from "../src/lib/agent/boucle";
import { BASES_DEMO, ouvrirBaseDemo, type CleBaseDemo } from "../src/lib/bases";

type Essai = { code: string; base: CleBaseDemo; question: string; attendu?: string };

const ESSAIS: Essai[] = [
  { code: "P01", base: "paylagune", question: "Combien de clients PayLagune compte-t-elle ?", attendu: "80" },
  { code: "P08", base: "paylagune", question: "Quel agent de Bouaké a fait le plus de retraits ?", attendu: "Air France" },
  { code: "M04", base: "pharmacie", question: "Quel est le chiffre d'affaires du mois d'octobre 2026 ?", attendu: "269950" },
];

async function poser(essai: Essai): Promise<boolean> {
  console.log(`\n=== ${essai.code} (${BASES_DEMO[essai.base].nom}) : ${essai.question}`);
  const base = ouvrirBaseDemo(essai.base);
  try {
    const resultat = await lancerAgent({
      question: essai.question,
      base,
      nomBase: BASES_DEMO[essai.base].nom,
      surEtape: (etape) => {
        if (etape.sorte === "requete") console.log(`  > ${etape.message}\n    ${etape.requete?.replace(/\s+/g, " ")}`);
        else if (etape.sorte !== "reponse") console.log(`  > ${etape.message}`);
      },
    });
    console.log(`  Réponse : ${resultat.reponse}`);
    console.log(`  Statut : ${resultat.statut}, ${resultat.tours} tours, ${resultat.nbEssais} requête(s), ${(resultat.dureeMs / 1000).toFixed(1)} s, modèle ${resultat.modele}`);
    if (!essai.attendu) {
      console.log("  (question libre : pas de réponse attendue à comparer)");
      return resultat.statut === "reussie";
    }
    // Bonne réponse si la valeur attendue est dans le résultat de la requête (ou dans la phrase)
    const texte = `${JSON.stringify(resultat.resultat?.lignes ?? [])} ${resultat.reponse}`.replace(/[\s  ]/g, "");
    const ok = texte.includes(essai.attendu.replace(/\s/g, ""));
    console.log(`  ${ok ? "BONNE RÉPONSE" : "RÉPONSE FAUSSE"} (attendu : ${essai.attendu})`);
    return ok;
  } finally {
    await base.fermer();
  }
}

async function principal() {
  // Arguments possibles : un code d'essai (P08), ou une base et une question libre
  const [premier, question] = process.argv.slice(2);
  const essais: Essai[] = question
    ? [{ code: "Question", base: premier as CleBaseDemo, question }]
    : premier
      ? ESSAIS.filter((essai) => essai.code === premier)
      : ESSAIS;
  let bonnes = 0;
  for (const essai of essais) if (await poser(essai)) bonnes++;
  console.log(`\n${bonnes} / ${essais.length} bonne(s) réponse(s).`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
