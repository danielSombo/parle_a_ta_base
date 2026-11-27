"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Bouton, Cadre, Champ, Message, erreurMotDePasse, traduireErreurAuth } from "../formulaire";

// On arrive ici par le lien reçu par e-mail : la session de récupération est déjà ouverte par /auth/confirmer
export default function NouveauMotDePasse() {
  const routeur = useRouter();
  const [motDePasse, setMotDePasse] = useState("");
  const [message, setMessage] = useState({ texte: "", erreur: true });
  const [enCours, setEnCours] = useState(false);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const regle = erreurMotDePasse(motDePasse);
    if (regle) return setMessage({ texte: regle, erreur: true });
    setEnCours(true);
    const { error } = await supabaseNavigateur().auth.updateUser({ password: motDePasse });
    setEnCours(false);
    if (error) return setMessage({ texte: traduireErreurAuth(error.message), erreur: true });
    routeur.push("/compte");
  }

  return (
    <Cadre titre="Nouveau mot de passe">
      <form onSubmit={enregistrer} className="flex flex-col gap-4">
        <Champ id="mdp" libelle="Nouveau mot de passe (8 caractères, une lettre et un chiffre)" type="password" valeur={motDePasse} onChange={setMotDePasse} autoComplete="new-password" />
        <Bouton enCours={enCours}>Enregistrer</Bouton>
      </form>
      <Message {...message} />
    </Cadre>
  );
}
