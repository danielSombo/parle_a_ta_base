// Accueil provisoire dans la coquille finale (étape 9.1) : l'écran de l'agent arrive au module 9.2.
export default function Accueil() {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-1 flex-col justify-center gap-3 px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Posez une question à votre base</h1>
      <p className="text-slate-600">L&apos;agent écrit et exécute la requête pour vous, en lecture seule. Vous voyez chaque étape.</p>
    </div>
  );
}
