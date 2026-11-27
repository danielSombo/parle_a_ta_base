// Page d'arrivée des liens envoyés par e-mail (confirmation du compte, mot de passe oublié).
// Le lien contient un code à usage unique : on l'échange contre une session, puis on redirige.
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { supabaseUtilisateur } from "@/lib/supabase/serveur";

/** Seulement une adresse interne au site (« /compte »), jamais un autre site (« //pirate.example »). */
function suiteSure(suite: string | null): string {
  return suite && suite.startsWith("/") && !suite.startsWith("//") ? suite : "/compte";
}

export async function GET(requete: Request) {
  const url = new URL(requete.url);
  const suite = suiteSure(url.searchParams.get("suite"));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await supabaseUtilisateur();

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("lien incomplet") };

  if (error) return NextResponse.redirect(new URL("/connexion?lien=invalide", url.origin));
  return NextResponse.redirect(new URL(suite, url.origin));
}
