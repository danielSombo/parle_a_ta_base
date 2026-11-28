// Mise en page des écrans de l'application (accueil, agent, bases, administration) : coquille commune.
import { Coquille } from "@/components/coquille";
import { EtatApp } from "@/components/etat-app";

export default function MiseEnPageApp({ children }: LayoutProps<"/">) {
  return (
    <EtatApp>
      <Coquille>{children}</Coquille>
    </EtatApp>
  );
}
