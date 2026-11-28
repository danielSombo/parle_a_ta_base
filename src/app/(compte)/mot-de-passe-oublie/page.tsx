"use client";
// Mot de passe oublié (maquette « Mot de passe oublié » puis « Lien envoyé »).
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, lien } from "../formulaire";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [enCours, setEnCours] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    await supabaseNavigateur().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/confirmer?suite=/nouveau-mot-de-passe` });
    setEnCours(false);
    setEnvoye(true);
  }

  return (
    <Cadre
      accroche="Retrouvez vos bases et vos conversations."
      titre="Mot de passe oublié"
      sousTitre={envoye ? undefined : "Indiquez l'adresse e-mail de votre compte. Vous recevrez un lien pour choisir un nouveau mot de passe."}
    >
      {envoye ? (
        // Message neutre : on ne révèle pas si un compte existe avec cette adresse
        <div role="status" className="flex flex-col gap-2 rounded-lg border border-green-200 bg-green-50 p-4">
          <p className="font-semibold text-green-900">Regardez votre boîte de réception</p>
          <p className="text-sm text-green-900">Si un compte existe avec cette adresse, un lien vient d&apos;être envoyé.</p>
          <p className="text-sm text-slate-600">Pensez aussi à vos courriers indésirables.</p>
        </div>
      ) : (
        <form onSubmit={envoyer} className="flex flex-col gap-[18px]">
          <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
          <Bouton enCours={enCours}>Recevoir un lien</Bouton>
        </form>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-sm">
        <Link href="/connexion" className={lien}>Retour à la connexion</Link>
        {envoye && <button type="button" onClick={() => setEnvoye(false)} className={lien}>Utiliser une autre adresse</button>}
      </p>
    </Cadre>
  );
}
