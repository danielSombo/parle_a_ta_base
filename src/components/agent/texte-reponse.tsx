// Affiche la phrase de l'agent : paragraphes, listes « - » et **gras** (un petit morceau de Markdown).
// On ne passe jamais par innerHTML : le texte reste du texte, donc aucun code ne peut être injecté.
function EnLigne({ texte }: { texte: string }) {
  return (
    <>
      {texte.split(/(\*\*[^*]+\*\*)/g).map((morceau, i) =>
        morceau.startsWith("**") && morceau.endsWith("**") ? (
          <strong key={i} className="font-semibold">{morceau.slice(2, -2)}</strong>
        ) : (
          morceau
        ),
      )}
    </>
  );
}

export function TexteReponse({ texte }: { texte: string }) {
  const blocs = texte.trim().split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-2 text-[15px] leading-relaxed text-slate-900">
      {blocs.map((bloc, i) => {
        const lignes = bloc.split("\n");
        if (lignes.every((l) => /^\s*[-*•]\s/.test(l))) {
          return (
            <ul key={i} className="list-disc pl-5">
              {lignes.map((l, j) => (
                <li key={j}><EnLigne texte={l.replace(/^\s*[-*•]\s/, "")} /></li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {lignes.map((l, j) => (
              <span key={j}>{j > 0 && <br />}<EnLigne texte={l} /></span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
