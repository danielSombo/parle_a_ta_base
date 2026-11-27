// Supprimer une base de l'utilisateur connecté (seulement la sienne).
import { supprimerBase } from "@/lib/bases-utilisateurs";
import { profilConnecte } from "@/lib/limites";

export async function DELETE(_requete: Request, contexte: RouteContext<"/api/bases/[id]">) {
  const profilId = await profilConnecte();
  if (!profilId) return Response.json({ erreur: "Connectez-vous." }, { status: 401 });
  const { id } = await contexte.params;
  const supprimee = await supprimerBase(profilId, id);
  return supprimee ? new Response(null, { status: 204 }) : Response.json({ erreur: "Base introuvable." }, { status: 404 });
}
