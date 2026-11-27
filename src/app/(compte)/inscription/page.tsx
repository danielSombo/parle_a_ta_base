"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, Message, erreurMotDePasse, traduireErreurAuth } from "../formulaire";

export default function Inscription() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState({ texte: "", erreur: false });
  const [enCours, setEnCours] = useState(false);

  async function inscrire(e: React.FormEvent) {
    e.preventDefault();
    const regle = erreurMotDePasse(motDePasse);
    if (regle) return setMessage({ texte: regle, erreur: true });
    if (motDePasse !== confirmation) return setMessage({ texte: "Les deux mots de passe sont différents.", erreur: true });
    setEnCours(true);
    const { error } = await supabaseNavigateur().auth.signUp({
      email,
      password: motDePasse,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirmer?suite=/compte` },
    });
    setEnCours(false);
    setMessage(
      error
        ? { texte: traduireErreurAuth(error.message), erreur: true }
        : { texte: `Un e-mail de confirmation vient d'être envoyé à ${email}. Cliquez sur le lien pour activer votre compte.`, erreur: false },
    );
  }

  return (
    <Cadre titre="Créer un compte">
      <p className="text-sm text-slate-600">Gratuit : 30 questions par jour et vos propres bases PostgreSQL ou MongoDB.</p>
      <form onSubmit={inscrire} className="flex flex-col gap-4">
        <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
        <Champ id="mdp" libelle="Mot de passe (8 caractères, une lettre et un chiffre)" type="password" valeur={motDePasse} onChange={setMotDePasse} autoComplete="new-password" />
        <Champ id="mdp2" libelle="Confirmez le mot de passe" type="password" valeur={confirmation} onChange={setConfirmation} autoComplete="new-password" />
        <Bouton enCours={enCours}>Créer mon compte</Bouton>
      </form>
      <Message {...message} />
      <Link href="/connexion" className="text-sm text-sarcelle underline">J&apos;ai déjà un compte</Link>
    </Cadre>
  );
}
