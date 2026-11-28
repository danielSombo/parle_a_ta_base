"use client";
// Nouveau mot de passe : on arrive ici par le lien reçu par e-mail (la session de récupération est ouverte par /auth/confirmer).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, ChampMotDePasse, erreurMotDePasse, Message, traduireErreurAuth } from "../formulaire";

export default function NouveauMotDePasse() {
  const routeur = useRouter();
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const regle = erreurMotDePasse(motDePasse);
    if (regle) return setErreur(regle);
    setEnCours(true);
    const { error } = await supabaseNavigateur().auth.updateUser({ password: motDePasse });
    setEnCours(false);
    if (error) return setErreur(error.message.match(/session/i) ? "Le lien a expiré. Demandez-en un nouveau." : traduireErreurAuth(error.message));
    routeur.push("/");
    routeur.refresh();
  }

  return (
    <Cadre accroche="Retrouvez vos bases et vos conversations." titre="Nouveau mot de passe" sousTitre="Choisissez le mot de passe de votre compte.">
      <form onSubmit={enregistrer} className="flex flex-col gap-[18px]">
        <ChampMotDePasse id="mdp" libelle="Nouveau mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="new-password" regles />
        <Message texte={erreur} erreur />
        <Bouton enCours={enCours}>Enregistrer</Bouton>
      </form>
    </Cadre>
  );
}
