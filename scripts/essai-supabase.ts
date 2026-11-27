// Essai du module 7.1 : un compte de test créé dans Supabase Auth doit faire apparaître son profil,
// et sa suppression doit supprimer le profil (cascade). Le compte de test est supprimé à la fin.
// Lancer : npx tsx --env-file=.env.local scripts/essai-supabase.ts
import { randomBytes } from "node:crypto";
import { supabaseService } from "../src/lib/supabase/serveur";

async function principal() {
  const supabase = supabaseService();
  const email = `essai-${Date.now()}@parleatabase.test`;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: randomBytes(18).toString("base64url"),
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`Création du compte impossible : ${error?.message}`);
  console.log(`Compte de test créé : ${email}`);

  const { data: profil } = await supabase.from("profils").select("email, role, actif").eq("id", data.user.id).single();
  console.log(`${profil ? "OK    " : "ÉCHEC "} profil créé automatiquement : ${JSON.stringify(profil)}`);

  await supabase.auth.admin.deleteUser(data.user.id);
  const { count } = await supabase.from("profils").select("id", { count: "exact", head: true }).eq("id", data.user.id);
  console.log(`${count === 0 ? "OK    " : "ÉCHEC "} compte supprimé, profil supprimé avec lui (cascade) : ${count} ligne`);
}

principal().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}`);
  process.exit(1);
});
