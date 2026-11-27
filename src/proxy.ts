// Proxy (anciennement « middleware ») : s'exécute avant chaque page et rafraîchit la session Supabase,
// pour que la personne reste connectée d'une page à l'autre.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(requete: NextRequest) {
  let reponse = NextResponse.next({ request: requete });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => requete.cookies.getAll(),
        setAll: (aEcrire) => {
          for (const { name, value } of aEcrire) requete.cookies.set(name, value);
          reponse = NextResponse.next({ request: requete });
          for (const { name, value, options } of aEcrire) reponse.cookies.set(name, value, options);
        },
      },
    },
  );
  // Vérifie la session auprès de Supabase et renouvelle les cookies si besoin
  await supabase.auth.getUser();
  return reponse;
}

export const config = {
  // Pas sur les fichiers statiques ni les images
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
