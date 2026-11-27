// Clients Supabase côté serveur.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function variable(nom: string): string {
  const valeur = process.env[nom];
  if (!valeur) throw new Error(`La variable ${nom} manque dans les variables d'environnement.`);
  return valeur;
}

/**
 * Client lié à la personne connectée : il lit la session dans les cookies du navigateur.
 * Les règles d'accès par ligne (RLS) s'appliquent : chacun ne voit que ses propres lignes.
 */
export async function supabaseUtilisateur() {
  const magasin = await cookies();
  return createServerClient(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => magasin.getAll(),
      setAll: (aEcrire) => {
        try {
          for (const { name, value, options } of aEcrire) magasin.set(name, value, options);
        } catch {
          // Appelé depuis une page (lecture seule) : le proxy rafraîchit déjà la session
        }
      },
    },
  });
}

/**
 * Client « service » avec la clé secrète : il passe outre les règles RLS.
 * À utiliser SEULEMENT dans le code serveur, pour le journal, les limites et les bases connectées.
 */
export function supabaseService() {
  return createClient(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
