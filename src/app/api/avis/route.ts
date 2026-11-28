// Avis sur une réponse (F27) : « utile » ou « pas utile », enregistré dans le journal.
// Seul l'auteur de la question (compte ou visiteur) peut donner son avis sur sa ligne du journal.
import { identifierAuteur } from "@/lib/limites";
import { supabaseService } from "@/lib/supabase/serveur";

export async function POST(requete: Request) {
  const corps = (await requete.json().catch(() => null)) as { idJournal?: unknown; avis?: unknown } | null;
  if (typeof corps?.idJournal !== "number" || (corps.avis !== "utile" && corps.avis !== "pas_utile")) {
    return Response.json({ erreur: "Avis incomplet." }, { status: 400 });
  }
  const auteur = await identifierAuteur();
  if ("refus" in auteur) return Response.json({ erreur: auteur.refus }, { status: 403 });
  const { count } = await supabaseService()
    .from("journal_questions")
    .update({ avis: corps.avis }, { count: "exact" })
    .eq("id", corps.idJournal)
    .eq(auteur.sorte === "inscrit" ? "profil_id" : "visiteur_id", auteur.sorte === "inscrit" ? auteur.profilId : auteur.visiteurId);
  return count ? new Response(null, { status: 204 }) : Response.json({ erreur: "Question introuvable." }, { status: 404 });
}
