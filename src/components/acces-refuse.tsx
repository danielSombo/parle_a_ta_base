// Message des pages d'administration : accès refusé, erreur ou chargement.
export function AccesRefuse({ texte }: { texte: string }) {
  return (
    <div className="mx-auto w-full max-w-[880px] px-6 py-10">
      <h1 className="text-2xl font-bold">Administration</h1>
      <p className="mt-2 text-slate-600">{texte}</p>
    </div>
  );
}
