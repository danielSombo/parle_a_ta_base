// Page d'accueil provisoire : la vraie interface (PWA) sera construite plus tard.
export default function Accueil() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-xl flex flex-col gap-4">
        <h1 className="text-3xl font-bold text-sarcelle">ParleÀTaBase</h1>
        <p className="text-lg leading-8 text-slate-700">
          Posez une question en français à votre base de données : l&apos;agent écrit la requête,
          l&apos;exécute en lecture seule et vous montre chaque étape.
        </p>
        <p className="text-sm text-slate-500">Application en construction.</p>
      </div>
    </main>
  );
}
