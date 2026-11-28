// Présentation des bases de démonstration et questions d'exemple de l'accueil (maquette « Accueil du visiteur »).
export type PresentationBase = { resume: string; description: string; tables: string[]; exemples: { theme: string; question: string }[] };

export const PRESENTATIONS: Record<string, PresentationBase> = {
  paylagune: {
    resume: "5 tables · de juin à novembre 2026 · données fictives",
    description: "PayLagune est un opérateur de Mobile Money fictif en Côte d'Ivoire : ses villes, ses agents, ses clients, ses marchands et leurs transactions.",
    tables: ["villes", "agents", "clients", "marchands", "transactions"],
    exemples: [
      { theme: "Répartition", question: "Combien de clients y a-t-il dans chaque ville ?" },
      { theme: "Évolution", question: "Comment ont évolué les retraits chaque mois ?" },
      { theme: "Classement", question: "Quel agent de Bouaké a fait le plus de retraits ?" },
      { theme: "Classement", question: "Quels sont les 5 marchands qui ont reçu le plus de paiements ?" },
      { theme: "Inactivité", question: "Quels agents n'ont fait aucune opération en novembre 2026 ?" },
      { theme: "Taux", question: "Quel est le taux de transactions échouées par type ?" },
    ],
  },
  pharmacie: {
    resume: "4 collections · données fictives",
    description: "La Pharmacie des Lagunes est une pharmacie fictive d'Abidjan : ses médicaments, ses fournisseurs, ses clients et leurs ventes.",
    tables: ["medicaments", "fournisseurs", "clients", "ventes"],
    exemples: [
      { theme: "Stock", question: "Quels médicaments faut-il recommander ?" },
      { theme: "Évolution", question: "Comment a évolué le chiffre d'affaires chaque mois ?" },
      { theme: "Classement", question: "Quels sont les 5 médicaments les plus vendus ?" },
      { theme: "Répartition", question: "Quel est le chiffre d'affaires par mode de paiement ?" },
      { theme: "Inactivité", question: "Quels clients n'ont rien acheté depuis le 1er octobre 2026 ?" },
      { theme: "Moyenne", question: "Quel est le panier moyen des clients de chaque quartier ?" },
    ],
  },
};
