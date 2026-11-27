// Essai des connecteurs sur les bases de démonstration en ligne (Neon et MongoDB Atlas),
// avec les comptes en lecture seule de l'agent. Compare aux bonnes réponses connues.
// Lancer : npx tsx --env-file=.env.local scripts/essai-bases.ts
import { ouvrirBaseDemo, type ConnecteurBase } from "../src/lib/bases";

let echecs = 0;

function verifier(nom: string, condition: boolean, detail: string) {
  if (!condition) echecs++;
  console.log(`  ${condition ? "OK    " : "ÉCHEC "} ${nom} : ${detail}`);
}

async function doitEchouer(nom: string, action: () => Promise<unknown>) {
  try {
    await action();
    verifier(nom, false, "ACCEPTÉ alors que cela devait être refusé");
  } catch (erreur) {
    verifier(nom, true, `refusé (« ${(erreur as Error).message.slice(0, 110)} »)`);
  }
}

async function essayerStructure(base: ConnecteurBase, tableDetail: string) {
  const structure = await base.listerTables();
  verifier(
    "lister_tables",
    structure.tables.length > 0,
    structure.tables.map((t) => `${t.nom} (${t.colonnes.length} champs, ~${t.nombreLignes ?? "?"} lignes)`).join(", "),
  );
  const detail = structure.tables.find((t) => t.nom === tableDetail);
  for (const colonne of detail?.colonnes ?? []) {
    const extras = [
      colonne.reference ? `→ ${colonne.reference}` : "",
      colonne.valeursPossibles ? `valeurs : ${colonne.valeursPossibles.join(", ")}` : "",
    ].filter(Boolean);
    console.log(`         ${tableDetail}.${colonne.nom} : ${colonne.type} ${extras.join(" ; ")}`);
  }
  for (const regle of detail?.regles ?? []) console.log(`         règle : ${regle}`);
}

async function essayerPayLagune() {
  console.log("\n=== PayLagune (PostgreSQL, Neon, compte paylagune_lecture)");
  const base = ouvrirBaseDemo("paylagune");
  try {
    await essayerStructure(base, "transactions");
    const exemples = await base.voirExemples("clients");
    verifier("voir_exemples(clients)", exemples.lignes.length === 5, `${exemples.lignes.length} lignes, colonnes ${exemples.colonnes.join(", ")}`);

    const p01 = await base.executerRequete("SELECT COUNT(id_client) AS nb_clients FROM clients;");
    verifier("P01 nombre de clients", p01.lignes[0]?.nb_clients === 80, `${p01.lignes[0]?.nb_clients} (attendu 80), ${p01.dureeMs} ms`);

    const p08 = await base.executerRequete(
      `SELECT a.nom_point, a.gerant, COUNT(t.id_transaction) AS nb_retraits FROM transactions t
       JOIN agents a ON a.id_agent = t.id_agent JOIN villes v ON v.id_ville = a.id_ville
       WHERE v.nom = 'Bouaké' AND t.type_transaction = 'retrait' AND t.statut = 'reussie'
       GROUP BY a.nom_point, a.gerant ORDER BY nb_retraits DESC LIMIT 1`,
    );
    verifier("P08 agent de Bouaké", p08.lignes[0]?.nb_retraits === 5, JSON.stringify(p08.lignes[0]));

    const tout = await base.executerRequete("SELECT * FROM transactions");
    verifier("limite de 200 lignes", tout.lignes.length === 200 && tout.tronque, `${tout.lignes.length} lignes, coupé : ${tout.tronque}`);

    await doitEchouer("table inconnue dans voir_exemples", () => base.voirExemples("comptes"));
    await doitEchouer("DELETE (lecture seule)", () => base.executerRequete("DELETE FROM clients WHERE id_client = 1"));
    await doitEchouer("deux requêtes à la fois", () => base.executerRequete("SELECT 1; DELETE FROM clients"));
  } finally {
    await base.fermer();
  }
}

async function essayerPharmacie() {
  console.log("\n=== Pharmacie des Lagunes (MongoDB, Atlas, compte pharmacie_lecture)");
  const base = ouvrirBaseDemo("pharmacie");
  try {
    await essayerStructure(base, "ventes");
    const exemples = await base.voirExemples("clients");
    verifier("voir_exemples(clients)", exemples.lignes.length === 5, `${exemples.lignes.length} documents, champs ${exemples.colonnes.join(", ")}`);

    const m02 = await base.executerRequete(
      JSON.stringify({ collection: "medicaments", pipeline: [{ $match: { sur_ordonnance: true } }, { $count: "nb_medicaments" }] }),
    );
    verifier("M02 sur ordonnance", m02.lignes[0]?.nb_medicaments === 9, `${m02.lignes[0]?.nb_medicaments} (attendu 9), ${m02.dureeMs} ms`);

    const m04 = await base.executerRequete(
      JSON.stringify({
        collection: "ventes",
        pipeline: [
          { $match: { date_vente: { $gte: { $date: "2026-10-01T00:00:00Z" }, $lt: { $date: "2026-11-01T00:00:00Z" } } } },
          { $unwind: "$lignes" },
          { $group: { _id: null, chiffre_affaires: { $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] } } } },
        ],
      }),
    );
    verifier("M04 chiffre d'affaires d'octobre", m04.lignes[0]?.chiffre_affaires === 269950, `${m04.lignes[0]?.chiffre_affaires} (attendu 269950)`);

    await doitEchouer("collection inconnue", () => base.executerRequete(JSON.stringify({ collection: "comptes", pipeline: [] })));
    await doitEchouer("JSON invalide", () => base.executerRequete("db.clients.find()"));
    await doitEchouer("$out (écriture, rôle read)", () =>
      base.executerRequete(JSON.stringify({ collection: "clients", pipeline: [{ $match: {} }, { $out: "copie_clients" }] })),
    );
  } finally {
    await base.fermer();
  }
}

async function principal() {
  await essayerPayLagune();
  await essayerPharmacie();
  console.log(`\n${echecs === 0 ? "Tous les essais sont réussis." : `${echecs} essai(s) en échec.`}`);
  process.exit(echecs === 0 ? 0 : 1);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
