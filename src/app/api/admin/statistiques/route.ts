// Statistiques du tableau de bord (administrateurs seulement).
import { administrateurConnecte, statistiques } from "@/lib/admin";

export async function GET() {
  if (!(await administrateurConnecte())) return Response.json({ erreur: "Accès réservé aux administrateurs." }, { status: 403 });
  return Response.json(await statistiques());
}
