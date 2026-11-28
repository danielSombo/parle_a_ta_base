// Compte de test temporaire pour essayer les écrans connectés dans le navigateur (étape 9).
// « creer [administrateur] » : crée un compte confirmé et affiche un lien de connexion à usage unique (pas de mot de passe à taper).
// « supprimer <e-mail> » : supprime ce compte de test (seulement une adresse en @parleatabase.test).
// Lancer : npx tsx --env-file=.env.local scripts/compte-essai-navigateur.ts creer
import { randomBytes } from "node:crypto";
import { supabaseService } from "../src/lib/supabase/serveur";

async function principal() {
  const service = supabaseService();
  const [action, adresse] = process.argv.slice(2);

  if (action === "creer") {
    const email = `navigateur-${Date.now()}@parleatabase.test`;
    const { data: cree, error } = await service.auth.admin.createUser({ email, password: randomBytes(18).toString("base64url"), email_confirm: true });
    if (error) throw error;
    // « creer administrateur » : le compte de test reçoit le rôle administrateur (essais de l'étape 9.5)
    if (adresse === "administrateur") await service.from("profils").update({ role: "administrateur" }).eq("id", cree.user.id);
    const { data, error: erreurLien } = await service.auth.admin.generateLink({ type: "magiclink", email });
    if (erreurLien) throw erreurLien;
    console.log(`Compte : ${email}`);
    console.log(`Lien : http://localhost:3002/auth/confirmer?token_hash=${data.properties.hashed_token}&type=magiclink&suite=${adresse === "administrateur" ? "/admin" : "/mes-bases"}`);
    return;
  }

  if (action === "supprimer" && adresse?.endsWith("@parleatabase.test")) {
    const { data } = await service.auth.admin.listUsers({ perPage: 1000 });
    const compte = data.users.find((u) => u.email === adresse);
    if (!compte) return console.log("Compte introuvable.");
    await service.from("bases_connectees").delete().eq("profil_id", compte.id);
    const { error } = await service.auth.admin.deleteUser(compte.id);
    console.log(error ? `Échec : ${error.message}` : `Compte ${adresse} supprimé.`);
    return;
  }
  console.log("Usage : creer | supprimer <adresse@parleatabase.test>");
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
