"use client";
// Inscription (maquette « Créer un compte »), puis écran « Vérifiez votre e-mail ».
import Link from "next/link";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, ChampMotDePasse, erreurMotDePasse, lien, Marque, Message, traduireErreurAuth } from "../formulaire";

const redirection = () => `${window.location.origin}/auth/confirmer?suite=/`;

export default function Inscription() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const rempli = !!email && !!motDePasse && !!confirmation;

  async function inscrire(e: React.FormEvent) {
    e.preventDefault();
    const regle = erreurMotDePasse(motDePasse);
    if (regle) return setErreur(regle);
    if (motDePasse !== confirmation) return setErreur("Les deux mots de passe sont différents.");
    setEnCours(true);
    const { error } = await supabaseNavigateur().auth.signUp({ email, password: motDePasse, options: { emailRedirectTo: redirection() } });
    setEnCours(false);
    if (error) return setErreur(traduireErreurAuth(error.message));
    setErreur("");
    setEnvoye(true);
  }

  if (envoye) return <Verification email={email} changer={() => setEnvoye(false)} />;

  return (
    <Cadre accroche="Posez vos questions à vos propres bases, en français." titre="Créer un compte" sousTitre="C'est gratuit.">
      <form onSubmit={inscrire} className="flex flex-col gap-[18px]" noValidate>
        <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
        <ChampMotDePasse id="mdp" libelle="Mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="new-password" regles />
        <ChampMotDePasse id="mdp2" libelle="Confirmer le mot de passe" valeur={confirmation} onChange={setConfirmation} autoComplete="new-password" />
        <Message texte={erreur} erreur />
        <Bouton enCours={enCours} actif={rempli}>Créer mon compte</Bouton>
        {!rempli && <p className="-mt-2 text-center text-[13px] text-slate-500">Remplissez les trois champs pour continuer.</p>}
      </form>
      <p className="text-[13px] text-slate-500">
        En créant un compte, vous acceptez les <Link href="/conditions" className={lien}>conditions d&apos;utilisation</Link>.
      </p>
      <p className="border-t border-slate-100 pt-4 text-sm">
        <Link href="/connexion" className={lien}>J&apos;ai déjà un compte</Link>
      </p>
    </Cadre>
  );
}

/** Maquette « Vérifiez votre e-mail » : le lien de confirmation est parti, on peut le renvoyer. */
function Verification({ email, changer }: { email: string; changer: () => void }) {
  const [message, setMessage] = useState({ texte: "", erreur: false });
  const [enCours, setEnCours] = useState(false);

  async function renvoyer() {
    setEnCours(true);
    const { error } = await supabaseNavigateur().auth.resend({ type: "signup", email, options: { emailRedirectTo: redirection() } });
    setEnCours(false);
    setMessage(error ? { texte: traduireErreurAuth(error.message), erreur: true } : { texte: "Un nouvel e-mail vient d'être envoyé.", erreur: false });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="px-8 py-6"><Marque taille="text-lg" /></header>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-24 pt-8 text-center">
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-teal-50 text-sarcelle" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m22 7-10 6L2 7" />
          </svg>
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Vérifiez votre e-mail</h1>
        <p className="max-w-md leading-relaxed text-slate-700">
          Un lien de confirmation a été envoyé à <span className="font-semibold text-slate-900">{email}</span>. Cliquez dessus pour activer votre compte.
        </p>
        <p className="text-[13px] text-slate-500">Vous ne le trouvez pas ? Regardez dans vos courriers indésirables.</p>
        <div className="flex w-full max-w-md flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-slate-100 pt-2">
          <button type="button" onClick={renvoyer} disabled={enCours} className={`${lien} h-11 disabled:opacity-50`}>{enCours ? "Envoi…" : "Renvoyer l'e-mail"}</button>
          <button type="button" onClick={changer} className={`${lien} h-11`}>Changer d&apos;adresse</button>
        </div>
        <div className="w-full max-w-md"><Message {...message} /></div>
      </main>
    </div>
  );
}
