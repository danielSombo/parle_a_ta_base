"use client";
// Connexion (maquette « Se connecter »). Après connexion, retour à l'écran de l'agent.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, ChampMotDePasse, lien, Message, traduireErreurAuth } from "../formulaire";

export default function Connexion() {
  const routeur = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function connecter(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    const supabase = supabaseNavigateur();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
    if (error || !data.user) {
      setEnCours(false);
      return setErreur(traduireErreurAuth(error?.message ?? ""));
    }
    // Un compte désactivé par l'administrateur ne peut pas se connecter (F19)
    const { data: profil } = await supabase.from("profils").select("actif").eq("id", data.user.id).single();
    if (!profil?.actif) {
      await supabase.auth.signOut();
      setEnCours(false);
      return setErreur("Ce compte a été désactivé. Contactez l'administrateur.");
    }
    routeur.push("/");
    routeur.refresh();
  }

  return (
    <Cadre accroche="Retrouvez vos bases et vos conversations." titre="Se connecter" sousTitre="Content de vous revoir.">
      <form onSubmit={connecter} className="flex flex-col gap-[18px]">
        <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
        <div className="flex flex-col gap-2">
          <ChampMotDePasse id="mdp" libelle="Mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="current-password" />
          <Link href="/mot-de-passe-oublie" className={`${lien} self-end text-sm`}>Mot de passe oublié ?</Link>
        </div>
        <Message texte={erreur} erreur />
        <Bouton enCours={enCours}>Se connecter</Bouton>
      </form>
      <p className="border-t border-slate-100 pt-4 text-sm text-slate-600">
        Pas encore de compte ? <Link href="/inscription" className={lien}>Créer un compte</Link>
      </p>
    </Cadre>
  );
}
