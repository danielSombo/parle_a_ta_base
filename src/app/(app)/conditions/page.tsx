// Conditions d'utilisation et données (maquette « Conditions d'utilisation et données »).
import type { Metadata } from "next";
import Link from "next/link";
import { LIMITE_INSCRIT, LIMITE_VISITEUR } from "@/lib/limites";

export const metadata: Metadata = { title: "Conditions d'utilisation et données · ParleÀTaBase" };

const SECTIONS: { id: string; titre: string; contenu: React.ReactNode }[] = [
  {
    id: "service",
    titre: "À quoi sert ParleÀTaBase",
    contenu: (
      <p>
        ParleÀTaBase vous permet de poser des questions en français sur une base de données PostgreSQL ou MongoDB. L&apos;agent écrit la requête, l&apos;exécute en lecture seule et vous montre la réponse, avec la requête utilisée.
      </p>
    ),
  },
  {
    id: "ia",
    titre: "Ce qui est envoyé à l'IA",
    contenu: (
      <>
        <p>
          Pour répondre, l&apos;agent envoie à un service d&apos;IA en ligne (Groq, et Gemini de Google en secours, avec leurs offres gratuites) la question, la structure de la base, 5 lignes d&apos;exemple et les résultats des requêtes. Avec une offre gratuite, ces services peuvent utiliser ces informations selon leurs propres conditions.
        </p>
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <strong>N&apos;utilisez donc pas de données sensibles</strong> : préférez des données fictives ou publiques.
        </p>
      </>
    ),
  },
  {
    id: "mots-de-passe",
    titre: "Vos mots de passe",
    contenu: <p>Les mots de passe de vos bases sont chiffrés. Ils ne sont jamais affichés après l&apos;enregistrement et jamais envoyés à l&apos;IA.</p>,
  },
  {
    id: "lecture-seule",
    titre: "Lecture seule",
    contenu: (
      <p>
        L&apos;agent ne peut pas modifier vos données : il n&apos;exécute que des requêtes de lecture. Nous vous conseillons aussi d&apos;utiliser un compte de base de données qui peut seulement lire.
      </p>
    ),
  },
  {
    id: "enregistrement",
    titre: "Ce que nous enregistrons",
    contenu: (
      <p>
        Pour chaque question, nous enregistrons le texte de la question, la requête exécutée, la durée, le résultat (réussie, en échec ou refusée) et votre avis éventuel. Nous n&apos;enregistrons jamais les résultats des requêtes.
      </p>
    ),
  },
  {
    id: "administrateur",
    titre: "Ce que voit l'administrateur",
    contenu: (
      <p>
        L&apos;administrateur voit des statistiques d&apos;utilisation, ainsi que le texte des questions en échec avec le type de base (PostgreSQL ou MongoDB), pour améliorer l&apos;agent. Il ne voit jamais le nom de vos bases ni vos résultats.
      </p>
    ),
  },
  {
    id: "limites",
    titre: "Limites",
    contenu: (
      <p>
        Sans compte, vous avez {LIMITE_VISITEUR} questions par jour ; avec un compte gratuit, {LIMITE_INSCRIT}. Toute question envoyée compte, même une demande de précision ou une question arrêtée.
      </p>
    ),
  },
  {
    id: "compte",
    titre: "Votre compte",
    contenu: (
      <p>
        Vous pouvez supprimer vos bases à tout moment depuis <Link href="/mes-bases" className="font-medium text-sarcelle hover:underline">Mes bases</Link>. Pour supprimer votre compte, écrivez à{" "}
        <a href="mailto:contact@parleatabase.test" className="font-medium text-sarcelle hover:underline">contact@parleatabase.test</a>.
      </p>
    ),
  },
];

export default function Conditions() {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:items-start">
      <nav aria-labelledby="sommaire" className="rounded-lg border border-slate-200 bg-white p-4 lg:sticky lg:top-6 lg:w-60 lg:flex-none">
        <h2 id="sommaire" className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Sommaire</h2>
        <ol className="flex flex-col gap-0.5 text-sm">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="block rounded px-2 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-slate-900">{s.titre}</a>
            </li>
          ))}
        </ol>
      </nav>
      <article className="flex min-w-0 flex-1 flex-col gap-7">
        <header className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Conditions d&apos;utilisation et données</h1>
          <p className="text-sm text-slate-500">Mise à jour le 28 nov. 2026</p>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titre`} className="flex scroll-mt-6 flex-col gap-2.5 leading-relaxed text-slate-700">
            <h2 id={`${s.id}-titre`} className="text-xl font-semibold text-slate-900">{s.titre}</h2>
            {s.contenu}
          </section>
        ))}
      </article>
    </div>
  );
}
