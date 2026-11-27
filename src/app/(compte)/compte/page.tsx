"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { Cadre } from "../formulaire";

export default function Compte() {
  const routeur = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    supabaseNavigateur()
      .auth.getUser()
      .then(({ data }) => {
        setEmail(data.user?.email ?? null);
        setCharge(true);
      });
  }, []);

  async function deconnecter() {
    await supabaseNavigateur().auth.signOut();
    routeur.push("/connexion");
    routeur.refresh();
  }

  if (!charge) return <Cadre titre="Mon compte"><p className="text-sm">Chargement…</p></Cadre>;
  if (!email) {
    return (
      <Cadre titre="Mon compte">
        <p className="text-sm">Vous n&apos;êtes pas connecté.</p>
        <Link href="/connexion" className="text-sarcelle underline">Se connecter</Link>
      </Cadre>
    );
  }
  return (
    <Cadre titre="Mon compte">
      <p>Connecté avec <strong>{email}</strong>.</p>
      <Link href="/essai" className="text-sarcelle underline">Poser une question à l&apos;agent</Link>
      <button type="button" onClick={deconnecter} className="h-11 rounded-md border border-slate-300 font-medium">Se déconnecter</button>
    </Cadre>
  );
}
