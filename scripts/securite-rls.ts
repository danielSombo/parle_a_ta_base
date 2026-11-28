// Étape 8.3 : règles d'accès par ligne (RLS) de Supabase, testées avec la clé PUBLIQUE (celle du navigateur).
// Deux comptes de test A et B : A ne doit rien voir de B ; un visiteur anonyme ne doit rien lire ; personne ne
// doit pouvoir écrire directement dans les tables. Les comptes de test sont supprimés à la fin.
// Lancer : npx tsx --env-file=.env.local scripts/securite-rls.ts
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { chiffrer } from "../src/lib/chiffrement";
import { supabaseService } from "../src/lib/supabase/serveur";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const service = supabaseService();
let echecs = 0;

function verifier(nom: string, condition: boolean, detail: string) {
  if (!condition) echecs++;
  console.log(`${condition ? "OK    " : "ÉCHEC "} ${nom} : ${detail}`);
}

async function creerCompte() {
  const email = `essai-rls-${Date.now()}-${randomBytes(3).toString("hex")}@parleatabase.test`;
  const motDePasse = randomBytes(18).toString("base64url");
  const { data } = await service.auth.admin.createUser({ email, password: motDePasse, email_confirm: true });
  const client = createClient(URL, PUBLIQUE, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: motDePasse });
  return { id: data.user!.id, client };
}

async function principal() {
  const a = await creerCompte();
  const b = await creerCompte();
  try {
    // Données de B : une base connectée et une question au journal (écrites par le serveur, avec la clé secrète)
    await service.from("bases_connectees").insert({
      profil_id: b.id, nom: "Base de B", type_base: "postgresql", hote: "exemple.test", port: 5432,
      nom_base: "b", utilisateur: "b", mot_de_passe_chiffre: chiffrer("secret-de-B"),
    });
    await service.from("journal_questions").insert({ profil_id: b.id, question: "question de B", statut: "reussie" });

    // A, connecté, avec la clé publique
    const profilsVus = await a.client.from("profils").select("id");
    verifier("A ne voit que son profil", profilsVus.data?.length === 1 && profilsVus.data[0].id === a.id, `${profilsVus.data?.length} profil(s)`);
    const basesVues = await a.client.from("bases_connectees").select("id");
    verifier("A ne voit pas la base de B", basesVues.data?.length === 0, `${basesVues.data?.length} base(s)`);
    const journalVu = await a.client.from("journal_questions").select("id");
    verifier("A ne voit pas le journal de B", journalVu.data?.length === 0, `${journalVu.data?.length} ligne(s)`);
    const visiteursVus = await a.client.from("visiteurs").select("id");
    verifier("A ne voit pas les visiteurs", visiteursVus.data?.length === 0, `${visiteursVus.data?.length} ligne(s)`);

    // B voit bien ses propres données (la règle n'est pas « tout est caché »)
    const basesDeB = await b.client.from("bases_connectees").select("nom");
    verifier("B voit sa base", basesDeB.data?.length === 1, `${basesDeB.data?.length} base(s)`);
    const motDePasseDeB = await b.client.from("bases_connectees").select("mot_de_passe_chiffre");
    verifier("B ne peut pas lire le mot de passe chiffré, même le sien", !!motDePasseDeB.error, motDePasseDeB.error ? "refusé" : "LISIBLE");

    // Écritures directes depuis le navigateur : aucune règle d'écriture, donc refusées
    const ecriture = await a.client.from("bases_connectees").insert({
      profil_id: a.id, nom: "pirate", type_base: "postgresql", hote: "x", port: 1, nom_base: "x", utilisateur: "x", mot_de_passe_chiffre: "x",
    });
    verifier("A ne peut pas écrire directement dans bases_connectees", !!ecriture.error, ecriture.error ? "refusé" : "accepté");
    const promotion = await a.client.from("profils").update({ role: "administrateur" }).eq("id", a.id).select("role");
    verifier("A ne peut pas se donner le rôle administrateur", !promotion.data?.length, promotion.data?.length ? "ACCEPTÉ" : "refusé");
    const effacement = await a.client.from("journal_questions").delete().neq("id", 0).select("id");
    verifier("A ne peut pas effacer le journal", !effacement.data?.length, effacement.data?.length ? "ACCEPTÉ" : "refusé");

    // Visiteur anonyme (clé publique, sans connexion)
    const anonyme = createClient(URL, PUBLIQUE, { auth: { persistSession: false } });
    for (const table of ["profils", "bases_connectees", "journal_questions", "visiteurs"]) {
      const { data } = await anonyme.from(table).select("*").limit(5);
      verifier(`anonyme ne lit rien dans ${table}`, (data?.length ?? 0) === 0, `${data?.length ?? 0} ligne(s)`);
    }
  } finally {
    await service.auth.admin.deleteUser(a.id);
    await service.auth.admin.deleteUser(b.id);
  }
  console.log(echecs === 0 ? "\nTous les essais RLS sont réussis (comptes de test supprimés)." : `\n${echecs} essai(s) en échec.`);
}

principal().catch((e) => {
  console.error(`Erreur : ${e.message}`);
  process.exit(1);
});
