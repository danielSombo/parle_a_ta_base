"use client";
// Tableau de bord administrateur (maquette « Tableau de bord administrateur », F18).
import { useEffect, useState } from "react";
import { AccesRefuse } from "@/components/acces-refuse";

type Stats = {
  date: string;
  comptes: number;
  actifs7Jours: number;
  visiteursAujourdhui: number;
  questionsAujourdhui: number;
  questionsVisiteursAujourdhui: number;
  plafondVisiteurs: number;
  parJour: { date: string; visiteurs: number; inscrits: number }[];
  statuts: { total: number; reussie: number; echec: number; refusee: number };
  basesParType: { postgresql: number; mongodb: number };
  avis: { utile: number; pasUtile: number };
  echecs: { question: string; typeBase: string; demo: boolean; date: string; essais: number }[];
};

const carte = "rounded-lg border border-slate-200 bg-white p-5";
const pourcent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
const dateCourte = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const dateHeure = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}, ${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function TableauDeBord() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    fetch("/api/admin/statistiques").then(async (r) => {
      const corps = await r.json();
      if (r.ok) setStats(corps);
      else setErreur(corps.erreur ?? "Chargement impossible.");
    });
  }, []);

  if (erreur) return <AccesRefuse texte={erreur} />;
  if (!stats) return <AccesRefuse texte="Chargement des statistiques…" />;

  const restePlafond = Math.max(stats.plafondVisiteurs - stats.questionsVisiteursAujourdhui, 0);
  const totalAvis = stats.avis.utile + stats.avis.pasUtile;
  const totalBases = stats.basesParType.postgresql + stats.basesParType.mongodb;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Administration</p>
          <h1 className="text-3xl font-bold tracking-tight">Tableau de bord</h1>
        </div>
        <p className="text-sm text-slate-500">Données du {new Date(stats.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Comptes créés", stats.comptes],
          ["Utilisateurs actifs sur 7 jours", stats.actifs7Jours],
          ["Visiteurs aujourd'hui", stats.visiteursAujourdhui],
          ["Questions aujourd'hui", stats.questionsAujourdhui],
        ].map(([libelle, valeur]) => (
          <div key={libelle} className={`${carte} flex flex-col-reverse gap-1`}>
            <dt className="text-sm text-slate-600">{libelle}</dt>
            <dd className="text-3xl font-bold tabular-nums">{valeur}</dd>
          </div>
        ))}
      </dl>

      <section className={carte} aria-labelledby="plafond">
        <h2 id="plafond" className="font-semibold">Questions des visiteurs aujourd&apos;hui</h2>
        <p className="mt-1 text-sm text-slate-600">
          <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.questionsVisiteursAujourdhui}</span> sur {stats.plafondVisiteurs} (plafond global)
        </p>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={stats.plafondVisiteurs}
          aria-valuenow={stats.questionsVisiteursAujourdhui}
          aria-label="Questions des visiteurs par rapport au plafond"
        >
          <div className="h-full rounded-full bg-sarcelle" style={{ width: `${pourcent(stats.questionsVisiteursAujourdhui, stats.plafondVisiteurs)}%` }} />
        </div>
        <p className="mt-1 flex justify-between text-xs text-slate-500" aria-hidden="true"><span>0</span><span>50</span><span>100</span><span>150</span></p>
        <p className="mt-2 text-sm text-slate-600">Ce plafond est commun à tous les visiteurs sans compte. Il reste {restePlafond} questions pour aujourd&apos;hui.</p>
      </section>

      <section className={carte} aria-labelledby="par-jour">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="par-jour" className="font-semibold">Questions par jour sur 30 jours</h2>
          <p className="flex gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal-300" />Visiteurs</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sarcelle" />Inscrits</span>
          </p>
        </div>
        <Histogramme parJour={stats.parJour} />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className={carte} aria-labelledby="reussite">
          <h2 id="reussite" className="font-semibold">Réussite des réponses <span className="font-normal text-slate-500">· 30 jours</span></h2>
          <ul className="mt-4 flex flex-col gap-3">
            {[
              ["Réussies", stats.statuts.reussie, "bg-green-600", ""],
              ["En échec", stats.statuts.echec, "bg-red-600", ""],
              ["Refusées", stats.statuts.refusee, "bg-amber-500", "Questions hors sujet ou pièges"],
            ].map(([nom, n, couleur, aide]) => (
              <li key={nom as string} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm"><span>{nom}</span><strong className="tabular-nums">{pourcent(n as number, stats.statuts.total)} %</strong></span>
                <span className="h-2 rounded-full bg-slate-100"><span className={`block h-full rounded-full ${couleur}`} style={{ width: `${pourcent(n as number, stats.statuts.total)}%` }} /></span>
                {aide && <span className="text-xs text-slate-500">{aide}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className={carte} aria-labelledby="types">
          <h2 id="types" className="font-semibold">Types de bases connectées</h2>
          <p className="mt-1 text-sm text-slate-500">{totalBases} base{totalBases > 1 ? "s" : ""}</p>
          <ul className="mt-4 flex flex-col gap-3">
            {[
              ["PostgreSQL", stats.basesParType.postgresql],
              ["MongoDB", stats.basesParType.mongodb],
            ].map(([nom, n]) => (
              <li key={nom} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm"><span>{nom}</span><strong className="tabular-nums">{n}</strong></span>
                <span className="h-2 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-sarcelle" style={{ width: `${pourcent(n as number, totalBases)}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
        <section className={carte} aria-labelledby="avis">
          <h2 id="avis" className="font-semibold">Avis des utilisateurs <span className="font-normal text-slate-500">· 30 jours</span></h2>
          <p className="mt-3"><span className="text-3xl font-bold tabular-nums">{totalAvis ? `${pourcent(stats.avis.utile, totalAvis)} %` : "–"}</span> <span className="text-sm text-slate-600">d&apos;avis positifs</span></p>
          <dl className="mt-3 flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between"><dt>Réponses jugées utiles</dt><dd className="font-semibold tabular-nums">{stats.avis.utile}</dd></div>
            <div className="flex justify-between"><dt>Réponses jugées pas utiles</dt><dd className="font-semibold tabular-nums">{stats.avis.pasUtile}</dd></div>
          </dl>
        </section>
      </div>

      <section className={carte} aria-labelledby="echecs">
        <h2 id="echecs" className="font-semibold">Dernières questions en échec</h2>
        <p className="mt-1 text-sm text-slate-500">Les résultats des requêtes ne sont pas affichés ici. Le nom des bases des utilisateurs n&apos;est jamais affiché.</p>
        {stats.echecs.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">Aucune question en échec sur 30 jours.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th scope="col" className="py-2 pr-3 font-medium">Question</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Type de base</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                  <th scope="col" className="py-2 text-right font-medium">Essais</th>
                </tr>
              </thead>
              <tbody>
                {stats.echecs.map((e, i) => (
                  <tr key={i} className="border-b border-slate-100 align-top">
                    <td className="py-2 pr-3">{e.question}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{e.typeBase === "mongodb" ? "MongoDB" : "PostgreSQL"}{e.demo && <span className="text-slate-500"> (démo)</span>}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate-600">{dateHeure(e.date)}</td>
                    <td className="py-2 text-right tabular-nums">{e.essais}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/** Barres empilées dessinées en SVG : inscrits en bas, visiteurs au-dessus. */
function Histogramme({ parJour }: { parJour: Stats["parJour"] }) {
  const L = 900, H = 220, mg = 32, mb = 26, mh = 10;
  const max = Math.max(...parJour.map((j) => j.visiteurs + j.inscrits), 4);
  const pas = (L - mg) / parJour.length;
  const y = (v: number) => mh + (1 - v / max) * (H - mh - mb);
  const total = parJour.reduce((s, j) => s + j.visiteurs + j.inscrits, 0);
  return (
    <svg viewBox={`0 0 ${L} ${H}`} className="mt-4 h-auto w-full" role="img" aria-label={`Questions par jour sur 30 jours : ${total} au total`}>
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={mg} x2={L} y1={y(max * t)} y2={y(max * t)} stroke="#E2E8F0" />
          <text x={mg - 6} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="#64748B">{Math.round(max * t)}</text>
        </g>
      ))}
      {parJour.map((j, i) => {
        const x = mg + i * pas + pas * 0.15;
        const l = pas * 0.7;
        return (
          <g key={j.date}>
            <title>{`${dateCourte(j.date)} : ${j.inscrits} inscrits, ${j.visiteurs} visiteurs`}</title>
            <rect x={x} y={y(j.inscrits)} width={l} height={y(0) - y(j.inscrits)} fill="#0F766E" />
            <rect x={x} y={y(j.inscrits + j.visiteurs)} width={l} height={y(j.inscrits) - y(j.inscrits + j.visiteurs)} fill="#5EEAD4" />
            {(i % 7 === 1 || i === parJour.length - 1) && <text x={x + l / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#64748B">{dateCourte(j.date)}</text>}
          </g>
        );
      })}
    </svg>
  );
}
