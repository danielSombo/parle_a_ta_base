// Démonstration de l'objectif O7 : l'agent corrige seul une requête en erreur (3 essais au maximum).
// Les questions sont choisies pour pousser l'agent à se tromper au premier essai (nom de colonne deviné,
// dates MongoDB). Chaque étape est écrite dans le compte rendu, erreurs comprises.
// Lancer : npx tsx --env-file=.env.local scripts/demo-autocorrection.ts [chemin du compte rendu]
import { writeFileSync } from "node:fs";
import { lancerAgent } from "../src/lib/agent/boucle";
import { BASES_DEMO, ouvrirBaseDemo, type CleBaseDemo } from "../src/lib/bases";

const PAUSE_MS = 20_000;

const QUESTIONS: { base: CleBaseDemo; question: string }[] = [
  { base: "paylagune", question: "Quel est le chiffre d'affaires de chaque agent par trimestre et par région ?" },
  { base: "pharmacie", question: "Quelle marge faisons-nous sur chaque fournisseur, mois par mois ?" },
  { base: "paylagune", question: "Quel est le solde de chaque client à la fin octobre 2026 ?" },
];

async function principal() {
  const sortie = process.argv[2] ?? "../07-recette/demo-autocorrection.md";
  const blocs: string[] = ["# ParleÀTaBase : démonstration de l'autocorrection (O7)", ""];
  let corrigees = 0;
  for (const [rang, q] of QUESTIONS.entries()) {
    if (rang > 0) await new Promise((attendre) => setTimeout(attendre, PAUSE_MS));
    const base = ouvrirBaseDemo(q.base);
    const etapes: string[] = [];
    try {
      const r = await lancerAgent({
        question: q.question,
        base,
        nomBase: BASES_DEMO[q.base].nom,
        surEtape: (e) => etapes.push(`- **${e.sorte}** : ${e.message.replace(/\s+/g, " ").slice(0, 300)}`),
      });
      // Seulement les vraies erreurs de requête (renvoyées par la base ou par la vérification),
      // pas les changements de modèle d'IA ni le garde-fou « réponse sans requête »
      const erreurs = etapes.filter((e) => /^- \*\*(erreur|refus)\*\* : (La base a renvoyé|Requête refusée)/.test(e)).length;
      const corrigee = erreurs > 0 && r.statut === "reussie" && !!r.requete;
      if (corrigee) corrigees++;
      blocs.push(
        `## ${BASES_DEMO[q.base].nom} : « ${q.question} »`,
        "",
        `Statut : **${r.statut}**, ${erreurs} requête(s) en erreur, ${r.nbEssais} essai(s), ${(r.dureeMs / 1000).toFixed(1)} s, modèle ${r.modele ?? ""}. ${corrigee ? "**Autocorrection réussie.**" : ""}`,
        "",
        ...etapes,
        "",
        `Réponse : ${r.reponse.replace(/\s+/g, " ")}`,
        "",
        r.requete ? `Requête finale :\n\n\`\`\`\n${r.requete}\n\`\`\`\n` : "",
      );
      console.log(`${q.base} : ${r.statut}, ${erreurs} erreur(s)${corrigee ? ", autocorrection réussie" : ""}`);
    } finally {
      await base.fermer();
    }
  }
  blocs.splice(2, 0, `> Rejouée le ${new Date().toLocaleString("fr-FR", { timeZone: "Africa/Abidjan" })}. Questions corrigées seules après au moins une erreur : **${corrigees} / ${QUESTIONS.length}**.`, "");
  writeFileSync(sortie, blocs.join("\n"), "utf-8");
  console.log(`Compte rendu : ${sortie}`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
