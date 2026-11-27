"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, Message, traduireErreurAuth } from "../formulaire";

export default function Connexion() {
  const routeur = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [message, setMessage] = useState({ texte: "", erreur: true });
  const [enCours, setEnCours] = useState(false);

  async function connecter(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    const supabase = supabaseNavigateur();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
    if (error || !data.user) {
      setEnCours(false);
      return setMessage({ texte: traduireErreurAuth(error?.message ?? ""), erreur: true });
    }
    // Un compte désactivé par l'administrateur ne peut pas se connecter (F19)
    const { data: profil } = await supabase.from("profils").select("actif").eq("id", data.user.id).single();
    if (!profil?.actif) {
      await supabase.auth.signOut();
      setEnCours(false);
      return setMessage({ texte: "Ce compte a été désactivé. Contactez l'administrateur.", erreur: true });
    }
    routeur.push("/compte");
    routeur.refresh();
  }

  return (
    <Cadre titre="Connexion">
      <form onSubmit={connecter} className="flex flex-col gap-4">
        <Champ id="email" libelle="Adresse e-mail" type="email" valeur={email} onChange={setEmail} autoComplete="email" />
        <Champ id="mdp" libelle="Mot de passe" type="password" valeur={motDePasse} onChange={setMotDePasse} autoComplete="current-password" />
        <Bouton enCours={enCours}>Se connecter</Bouton>
      </form>
      <Message {...message} />
      <div className="flex justify-between text-sm">
        <Link href="/mot-de-passe-oublie" className="text-sarcelle underline">Mot de passe oublié</Link>
        <Link href="/inscription" className="text-sarcelle underline">Créer un compte</Link>
      </div>
    </Cadre>
  );
}
