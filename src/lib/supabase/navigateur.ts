// Client Supabase côté navigateur : seulement la clé publique, pour l'inscription et la connexion.
import { createBrowserClient } from "@supabase/ssr";

export function supabaseNavigateur() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
