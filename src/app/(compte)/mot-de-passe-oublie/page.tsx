"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, Message } from "../formulaire";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState({ texte: "", erreur: false });
  const [enCours, setEnCours] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    await supabaseNavigateur().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirmer?suite=/nouveau-mot-de-passe`,
    });
    setEnCours(false);
    // Message neutre : on ne révèle pas si un compte existe avec cette adresse
    setMessage({ texte: "Si un compte existe avec cette adresse, un lien vient d'être envoyé.", erreur: false });
  }

  return (
    <Cadre titre="Mot de passe oublié">
      <form onSubmit={envoyer} className="flex flex-col gap-4">
        <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
        <Bouton enCours={enCours}>Recevoir un lien</Bouton>
      </form>
      <Message {...message} />
      <Link href="/connexion" className="text-sm text-sarcelle underline">Retour à la connexion</Link>
    </Cadre>
  );
}
