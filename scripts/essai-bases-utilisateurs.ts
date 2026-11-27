// Essai du module 7.4 : chiffrement, ajout d'une base (avec test de connexion), mot de passe illisible et jamais
// renvoyé, interrogation, suppression. Un compte de test temporaire est créé puis supprimé.
// Lancer : npx tsx --env-file=.env.local scripts/essai-bases-utilisateurs.ts
import { randomBytes } from "node:crypto";
import { ajouterBase, listerBases, ouvrirBaseUtilisateur, supprimerBase, testerBase } from "../src/lib/bases-utilisateurs";
import { chiffrer, dechiffrer } from "../src/lib/chiffrement";
import { supabaseService } from "../src/lib/supabase/serveur";

let echecs = 0;
function verifier(nom: string, condition: boolean, detail: string) {
  if (!condition) echecs++;
  console.log(`${condition ? "OK    " : "ÉCHEC "} ${nom} : ${detail}`);
}

async function principal() {
  // 1) Chiffrement
  const secret = "MotDePasse-Essai-2026";
  const chiffre = chiffrer(secret);
  verifier("chiffrement aller-retour", dechiffrer(chiffre) === secret && !chiffre.includes(secret), chiffre.slice(0, 30) + "…");
  verifier("deux chiffrements différents (vecteur au hasard)", chiffrer(secret) !== chiffre, "oui");
  const modifie = chiffre.slice(0, -4) + (chiffre.endsWith("AAAA") ? "BBBB" : "AAAA");
  let refuse = false;
  try {
    dechiffrer(modifie);
  } catch {
    refuse = true;
  }
  verifier("texte chiffré modifié détecté (GCM)", refuse, refuse ? "refusé" : "accepté");

  // 2) Compte de test temporaire
  const service = supabaseService();
  const { data: compte } = await service.auth.admin.createUser({
    email: `essai-${Date.now()}@parleatabase.test`,
    password: randomBytes(18).toString("base64url"),
    email_confirm: true,
  });
  const profilId = compte.user!.id;
  try {
    const url = new URL(process.env.PHARMACIE_URL!);
    const chaine = `${url.protocol}//${url.username}:${url.password}@${url.host}`;
    const motDePasse = decodeURIComponent(url.password);

    const mauvais = await testerBase({ type: "mongodb", nom: "Essai", chaine: chaine.replace(url.password, "mauvais"), nomBase: "pharmacie" });
    verifier("mauvais mot de passe", !mauvais.ok, mauvais.ok ? "accepté" : mauvais.erreur);

    const ajout = await ajouterBase(profilId, { type: "mongodb", nom: "Ma pharmacie", chaine, nomBase: "pharmacie" });
    verifier("ajout après test de connexion", ajout.ok, ajout.ok ? JSON.stringify(ajout.base) : ajout.erreur);
    if (!ajout.ok) return;

    const liste = await listerBases(profilId);
    verifier("liste sans mot de passe", liste.length === 1 && !JSON.stringify(liste).includes(motDePasse), JSON.stringify(liste[0]));
    const { data: ligne } = await service.from("bases_connectees").select("mot_de_passe_chiffre").eq("id", ajout.base.id).single();
    verifier("mot de passe illisible dans Supabase", !!ligne && !ligne.mot_de_passe_chiffre.includes(motDePasse), ligne?.mot_de_passe_chiffre.slice(0, 30) + "…");

    const autre = await ouvrirBaseUtilisateur("00000000-0000-0000-0000-000000000000", ajout.base.id);
    verifier("un autre compte ne peut pas l'ouvrir", autre === null, autre ? "ouverte" : "refusée");

    const ouverte = await ouvrirBaseUtilisateur(profilId, ajout.base.id);
    const resultat = await ouverte!.connecteur.executerRequete(JSON.stringify({ collection: "clients", pipeline: [{ $count: "n" }] }));
    await ouverte!.connecteur.fermer();
    verifier("interrogation de la base", resultat.lignes[0]?.n === 50, `${resultat.lignes[0]?.n} clients`);

    verifier("suppression", await supprimerBase(profilId, ajout.base.id), "supprimée");
  } finally {
    await service.auth.admin.deleteUser(profilId);
  }
  console.log(echecs === 0 ? "\nTous les essais sont réussis (compte de test supprimé)." : `\n${echecs} essai(s) en échec.`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
