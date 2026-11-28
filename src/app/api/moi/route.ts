// Ce que l'interface doit savoir : qui est connecté, son rôle, ses bases et ses questions restantes aujourd'hui.
import { listerBases } from "@/lib/bases-utilisateurs";
import { identifierAuteur, questionsRestantes, roleDuProfil } from "@/lib/limites";
import { supabaseUtilisateur } from "@/lib/supabase/serveur";

export async function GET() {
  const auteur = await identifierAuteur();
  if ("refus" in auteur) return Response.json({ erreur: auteur.refus }, { status: 403 });
  const quota = await questionsRestantes(auteur);
  if (auteur.sorte === "visiteur") {
    return Response.json({ connecte: false, restantes: quota.restantes, limite: quota.limite, bases: [] });
  }
  const { data } = await (await supabaseUtilisateur()).auth.getUser();
  return Response.json({
    connecte: true,
    email: data.user?.email,
    administrateur: (await roleDuProfil(auteur.profilId)) === "administrateur",
    restantes: quota.restantes,
    limite: quota.limite,
    bases: await listerBases(auteur.profilId),
  });
}
