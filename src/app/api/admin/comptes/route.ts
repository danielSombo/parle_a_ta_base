// Liste des comptes avec recherche et pages (administrateurs seulement).
import { administrateurConnecte, listerComptes } from "@/lib/admin";

export async function GET(requete: Request) {
  if (!(await administrateurConnecte())) return Response.json({ erreur: "Accès réservé aux administrateurs." }, { status: 403 });
  const url = new URL(requete.url);
  const page = Math.max(0, Number.parseInt(url.searchParams.get("page") ?? "0", 10) || 0);
  return Response.json(await listerComptes(url.searchParams.get("recherche") ?? "", page));
}
