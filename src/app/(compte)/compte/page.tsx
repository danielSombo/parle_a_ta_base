// Ancienne page « Mon compte » (étape 7) : le compte est maintenant affiché dans la barre latérale.
// On garde l'adresse pour les anciens liens reçus par e-mail, et on renvoie vers l'écran de l'agent.
import { redirect } from "next/navigation";

export default function Compte() {
  redirect("/");
}
