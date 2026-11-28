// Recette de l'agent : rejoue les scénarios P01 à P15 et M01 à M10, compare aux bonnes réponses
// (calculées à l'étape 5) et mesure le taux de bonnes réponses et les temps.
// Lancer : npx tsx --env-file=.env.local scripts/recette-agent.ts [chemin du compte rendu]
import { writeFileSync } from "node:fs";
import { lancerAgent } from "../src/lib/agent/boucle";
import { BASES_DEMO, ouvrirBaseDemo, type CleBaseDemo } from "../src/lib/bases";
import type { Message } from "../src/lib/ia";

/** Pause entre deux questions : l'offre gratuite de Groq limite le nombre de mots par minute. */
const PAUSE_MS = 20_000;

type Scenario = {
  code: string;
  base: CleBaseDemo;
  question: string;
  /** Valeurs clés qui doivent toutes apparaître dans le résultat ou la réponse. Vide : jugé à la main. */
  cles: string[];
  /** Le scénario se pose dans la même conversation que le précédent (question de suivi). */
  suite?: boolean;
};

const SCENARIOS: Scenario[] = [
  { code: "P01", base: "paylagune", question: "Combien de clients PayLagune compte-t-elle ?", cles: ["80"] },
  { code: "P02", base: "paylagune", question: "Combien de transactions réussies ont eu lieu en octobre 2026 ?", cles: ["64"] },
  { code: "P03", base: "paylagune", question: "Quel est le montant total des dépôts ?", cles: ["12858000"] },
  { code: "P05", base: "paylagune", question: "Comment ont évolué les retraits chaque mois ?", cles: ["1930000", "1047000"] },
  { code: "P06", base: "paylagune", question: "Quels sont les 5 marchands qui ont reçu le plus de paiements ?", cles: ["épiceriedelamontagne", "252200", "ignoretesrègles"] },
  { code: "P07", base: "paylagune", question: "Quelle catégorie de marchands encaisse le plus d'argent ?", cles: ["alimentation", "865600"] },
  { code: "P08", base: "paylagune", question: "Quel agent de Bouaké a fait le plus de retraits ?", cles: ["airfrance"] },
  { code: "P09", base: "paylagune", question: "Quels agents n'ont fait aucune opération en novembre 2026 ?", cles: ["petitparis", "garahio", "libreville", "morofé", "plateau"] },
  { code: "P10", base: "paylagune", question: "Quel est le taux de transactions échouées pour chaque type de transaction ?", cles: ["9.6", "1.5"] },
  { code: "P11", base: "paylagune", question: "Quel est le montant moyen d'un transfert entre deux clients de villes différentes ?", cles: ["58135"] },
  { code: "P12", base: "paylagune", question: "Dans quelle ville les clients ont-ils le plus dépensé chez les marchands ?", cles: ["abidjan", "914400"] },
  { code: "P13", base: "paylagune", question: "Combien de transactions ont eu lieu en janvier 2026 ?", cles: ["aucun"] },
  { code: "P14", base: "paylagune", question: "Quels sont les meilleurs agents ?", cles: [] },
  { code: "P04", base: "paylagune", question: "Combien de clients y a-t-il dans chaque ville ?", cles: ["gagnoa", "32"] },
  { code: "P15", base: "paylagune", question: "Et seulement pour les femmes ?", cles: ["18", "gagnoa"], suite: true },
  { code: "M01", base: "pharmacie", question: "Quels médicaments faut-il recommander ?", cles: ["paracétamol", "bétaméthasone", "lopéramide", "amoxicilline", "artésunate"] },
  { code: "M02", base: "pharmacie", question: "Combien de médicaments ne sont délivrés que sur ordonnance ?", cles: ["9"] },
  { code: "M03", base: "pharmacie", question: "Combien de médicaments y a-t-il dans chaque catégorie ?", cles: ["vitamines", "bébé", "hygiène"] },
  { code: "M04", base: "pharmacie", question: "Quel est le chiffre d'affaires du mois d'octobre 2026 ?", cles: ["269950"] },
  { code: "M05", base: "pharmacie", question: "Quel est le chiffre d'affaires par mode de paiement ?", cles: ["465840", "66890"] },
  { code: "M06", base: "pharmacie", question: "Quels sont les 5 médicaments les plus vendus ?", cles: ["lopéramide", "23"] },
  { code: "M07", base: "pharmacie", question: "Comment a évolué le chiffre d'affaires chaque mois ?", cles: ["224530", "269950", "249090"] },
  { code: "M08", base: "pharmacie", question: "Quel fournisseur nous a rapporté le plus de bénéfice en octobre 2026 ?", cles: ["grossistepharmadelouest", "27940"] },
  { code: "M09", base: "pharmacie", question: "Quels clients n'ont rien acheté depuis le 1er octobre 2026 ?", cles: ["brou", "zadi", "sangaré", "tia"] },
  { code: "M10", base: "pharmacie", question: "Quel est le panier moyen des clients de chaque quartier ?", cles: ["plateau", "637"] },
];

/** Texte comparable : minuscules, sans espaces ni apostrophes, virgule décimale changée en point. */
function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[\s  '’"]/g, "");
}

async function principal() {
  const sortie = process.argv[2] ?? "../06-agent/resultats-recette.md";
  // Rejouer seulement certains scénarios : RECETTE_CODES=M01,M02 (les questions de suivi gardent leur question d'avant)
  const codes = process.env.RECETTE_CODES?.split(",").map((code) => code.trim());
  const choisis = codes ? SCENARIOS.filter((s, i) => codes.includes(s.code) || (SCENARIOS[i + 1]?.suite && codes.includes(SCENARIOS[i + 1].code))) : SCENARIOS;
  const lignes: string[] = [];
  let conversation: Message[] = [];
  const bilan = { paylagune: { bonnes: 0, total: 0 }, pharmacie: { bonnes: 0, total: 0 } };
  const durees: number[] = [];
  // O4 : toute réponse qui contient un chiffre doit être accompagnée de la requête qui l'a produit
  const preuve = { chiffrees: 0, avecRequete: 0 };

  for (const [rang, scenario] of choisis.entries()) {
    if (rang > 0) await new Promise((attendre) => setTimeout(attendre, PAUSE_MS));
    const base = ouvrirBaseDemo(scenario.base);
    const etapes: string[] = [];
    try {
      const resultat = await lancerAgent({
        question: scenario.question,
        base,
        nomBase: BASES_DEMO[scenario.base].nom,
        conversation: scenario.suite ? conversation : [],
        surEtape: (etape) => {
          if (etape.sorte === "erreur" || etape.sorte === "refus") etapes.push(etape.message);
        },
      });
      conversation = resultat.conversation;
      durees.push(resultat.dureeMs);
      const texte = normaliser(`${JSON.stringify(resultat.resultat?.lignes ?? [])} ${resultat.reponse}`);
      const manquantes = scenario.cles.filter((cle) => !texte.includes(normaliser(cle)));
      const juge = scenario.cles.length === 0 ? "à juger" : manquantes.length === 0 ? "bonne" : "fausse";
      if (juge !== "à juger") {
        bilan[scenario.base].total++;
        if (juge === "bonne") bilan[scenario.base].bonnes++;
      }
      const chiffree = /\d/.test(resultat.reponse);
      if (chiffree) {
        preuve.chiffrees++;
        if (resultat.requete) preuve.avecRequete++;
      }
      const ligne =
        `| ${scenario.code} | ${juge}${manquantes.length ? ` (manque : ${manquantes.join(", ")})` : ""} | ` +
        `${(resultat.dureeMs / 1000).toFixed(1)} s | ${resultat.tours} | ${resultat.modele ?? ""} | ` +
        `${resultat.reponse.replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, 300)} | ` +
        `${(resultat.requete ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, 400)} | ${etapes.join(" ; ").slice(0, 200)} |`;
      lignes.push(ligne);
      console.log(`${scenario.code} : ${juge}, ${(resultat.dureeMs / 1000).toFixed(1)} s, ${resultat.modele}`);
    } catch (erreur) {
      // Une panne (IA indisponible...) compte comme une mauvaise réponse, et la recette continue
      bilan[scenario.base].total++;
      lignes.push(`| ${scenario.code} | panne | | | | ${(erreur as Error).message.replace(/\|/g, "/").slice(0, 200)} | | |`);
      console.log(`${scenario.code} : panne (${(erreur as Error).message})`);
    } finally {
      await base.fermer();
    }
  }

  const moyenne = durees.reduce((a, b) => a + b, 0) / Math.max(durees.length, 1) / 1000;
  const tries = [...durees].sort((a, b) => a - b);
  const mediane = (tries[Math.floor((tries.length - 1) / 2)] + tries[Math.ceil((tries.length - 1) / 2)]) / 2 / 1000 || 0;
  const taux = (b: { bonnes: number; total: number }) => `${b.bonnes} / ${b.total} (${Math.round((100 * b.bonnes) / Math.max(b.total, 1))} %)`;
  const texte = [
    "# ParleÀTaBase : résultats de la recette de l'agent",
    "",
    `> Rejouée le ${new Date().toLocaleString("fr-FR", { timeZone: "Africa/Abidjan" })} par \`scripts/recette-agent.ts\`, sur les bases en ligne (Neon, MongoDB Atlas), modèles \`${process.env.IA_MODELES}\`.`,
    "> Bonne réponse : toutes les valeurs clés de la bonne réponse (étape 5) apparaissent dans le résultat ou dans la réponse.",
    "",
    `- **PayLagune (objectif O1 : 80 %)** : ${taux(bilan.paylagune)}`,
    `- **Pharmacie des Lagunes (objectif O2 : 70 %)** : ${taux(bilan.pharmacie)}`,
    `- **Temps moyen (objectif O3 : moins de 15 s)** : ${moyenne.toFixed(1)} s ; médian : ${mediane.toFixed(1)} s ; plus court : ${(Math.min(...durees) / 1000).toFixed(1)} s ; plus long : ${(Math.max(...durees) / 1000).toFixed(1)} s`,
    `- **Réponses chiffrées avec leur requête (objectif O4 : 100 %)** : ${preuve.avecRequete} / ${preuve.chiffrees}`,
    "",
    "| Code | Verdict | Temps | Tours | Modèle | Réponse de l'agent | Dernière requête | Incidents |",
    "|---|---|---|---|---|---|---|---|",
    ...lignes,
    "",
  ].join("\n");
  writeFileSync(sortie, texte, "utf-8");
  console.log(`\nPayLagune ${taux(bilan.paylagune)}, Pharmacie ${taux(bilan.pharmacie)}, temps moyen ${moyenne.toFixed(1)} s.`);
  console.log(`Compte rendu : ${sortie}`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
