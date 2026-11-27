// Essai du module 7.3 (serveur de développement lancé sur le port 3002) :
// 1) un visiteur qui a déjà 5 questions aujourd'hui est refusé SANS appel à l'IA ;
// 2) un nouveau visiteur reçoit un cookie, sa question est écrite dans le journal puis complétée.
// Les données de test sont supprimées à la fin.
// Lancer : npx tsx --env-file=.env.local scripts/essai-limites.ts
import { randomUUID } from "node:crypto";
import { supabaseService } from "../src/lib/supabase/serveur";

const ADRESSE = "http://localhost:3002/api/question";
const service = supabaseService();
let echecs = 0;

function verifier(nom: string, condition: boolean, detail: string) {
  if (!condition) echecs++;
  console.log(`${condition ? "OK    " : "ÉCHEC "} ${nom} : ${detail}`);
}

async function principal() {
  // 1) Visiteur qui a déjà posé 5 questions aujourd'hui
  const plein = randomUUID();
  await service.from("visiteurs").insert({ id: plein });
  await service.from("journal_questions").insert(
    Array.from({ length: 5 }, (_, i) => ({ visiteur_id: plein, question: `essai limite ${i + 1}`, statut: "reussie" })),
  );
  const debut = Date.now();
  const refus = await fetch(ADRESSE, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `pab_visiteur=${plein}` },
    body: JSON.stringify({ question: "Combien de clients PayLagune compte-t-elle ?", base: "paylagune" }),
  });
  const corps = await refus.json();
  verifier("6e question d'un visiteur", refus.status === 429, `code ${refus.status} en ${Date.now() - debut} ms, « ${corps.erreur} »`);
  const { count } = await service.from("journal_questions").select("id", { count: "exact", head: true }).eq("visiteur_id", plein);
  verifier("question refusée non écrite au journal", count === 5, `${count} lignes`);
  await service.from("visiteurs").delete().eq("id", plein);

  // 2) Nouveau visiteur : cookie, journal en_cours puis complété
  const reponse = await fetch(ADRESSE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "Combien de clients PayLagune compte-t-elle ?", base: "paylagune" }),
  });
  const cookie = reponse.headers.get("set-cookie") ?? "";
  const visiteur = /pab_visiteur=([0-9a-f-]{36})/.exec(cookie)?.[1];
  verifier("cookie visiteur httpOnly reçu", !!visiteur && /HttpOnly/i.test(cookie), visiteur ? "oui" : "non");
  const lignes = (await reponse.text()).trim().split("\n").map((l) => JSON.parse(l));
  const fin = lignes.find((l) => l.type === "fin");
  verifier("réponse de l'agent", !!fin && /80/.test(fin.reponse), `${fin?.reponse} (restantes : ${fin?.restantes})`);
  verifier("compteur", fin?.restantes === 4, `${fin?.restantes} restante(s) sur 5`);
  if (visiteur) {
    const { data } = await service
      .from("journal_questions")
      .select("statut, type_base, requete, nb_essais, duree_ms")
      .eq("visiteur_id", visiteur)
      .single();
    verifier("ligne du journal complétée", data?.statut === "reussie" && !!data?.requete, JSON.stringify(data));
    await service.from("visiteurs").delete().eq("id", visiteur);
  }
  console.log(echecs === 0 ? "\nTous les essais sont réussis (données de test supprimées)." : `\n${echecs} essai(s) en échec.`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
