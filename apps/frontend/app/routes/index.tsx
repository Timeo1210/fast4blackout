import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuthentification } from "@/services/queries";
import { Shield, Clock, Users, ChevronRight } from "lucide-react";
import { SignInWithGoogleButton } from "@/components/auth/SignInWithGoogleButton";
import { SignOutButton } from "@/components/auth/SignOut";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { data } = useAuthentification();
  const isAuthenticated = data?.isAuthenticated;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <main className="flex-grow">
        {/* HERO */}
        <section className="px-4 pt-10 pb-8 sm:pt-14 sm:pb-10">
          <div className="max-w-4xl mx-auto text-center space-y-4">
            {/* Small label */}
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[10px] font-medium text-slate-500 shadow-sm ring-1 ring-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Comm&apos;Flash • réservé aux étudiants de ton école
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight">
              Retrouve toutes tes photos de soirées Comm&apos;Flash en quelques
              secondes.
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-slate-600 max-w-2xl mx-auto">
              Upload un selfie, confirme les photos où tu apparais, et accède à
              toutes tes photos de soirées. Télécharge-les directement sur ton
              téléphone ou ton ordinateur.
            </p>
          </div>

          {/* PRIMARY CTA */}
          <div className="mt-8 flex flex-col items-center gap-3">
            {!isAuthenticated ? (
              <>
                {/* Google = main path */}
                <div className="w-full max-w-sm">
                  <SignInWithGoogleButton className="w-full h-12 text-sm sm:text-base font-medium rounded-full bg-slate-900 text-white hover:bg-slate-800 shadow-md shadow-slate-300/60" />
                </div>

                <p className="text-[10px] text-slate-500 max-w-xs text-center">
                  Connexion ultra rapide avec Google. Ton email n&apos;est pas
                  utilisé pour du spam, juste pour t&apos;identifier.
                </p>

                {/* de-emphasized other options */}
                <div className="mt-1 text-[10px] text-slate-500">
                  <span className="opacity-70">Pas Google ?</span>{" "}
                  <Link
                    to="/sign-in"
                    className="underline underline-offset-4 hover:text-slate-800"
                  >
                    Voir les autres options
                  </Link>
                </div>
              </>
            ) : (
              <>
                <Button
                  size="lg"
                  className="mt-4 bg-slate-900 text-white hover:bg-slate-800 rounded-full px-7 py-2 text-sm sm:text-base shadow-md shadow-slate-300/60"
                >
                  <Link to="/dashboard" className="flex items-center gap-2">
                    Voir mes photos
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
                <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                  <span className="leading-none">Déconnexion</span>
                  <SignOutButton />
                </div>
              </>
            )}
          </div>
        </section>

        {/* HOW IT WORKS + FEATURES */}
        <section className="bg-white border-t border-slate-200 px-4 py-8 sm:py-10">
          <div className="max-w-5xl mx-auto space-y-8">
            {/* 3-step flow */}
            <div className="rounded-2xl bg-slate-50 p-4 sm:p-5 border border-slate-200">
              <h2 className="text-sm sm:text-base font-semibold mb-3">
                Comment ça marche ?
              </h2>
              <ol className="space-y-2 text-xs sm:text-sm text-slate-600">
                <li>
                  <span className="font-semibold text-slate-900 mr-1">1.</span>
                  Connecte-toi avec Google (30 secondes, pas de formulaire
                  relou).
                </li>
                <li>
                  <span className="font-semibold text-slate-900 mr-1">2.</span>
                  Upload un selfie récent. Fast4Blackout scanne les photos
                  Comm&apos;Flash ajoutées récemment et te propose celles où tu
                  apparais pour entraîner l&apos;IA.
                </li>
                <li>
                  <span className="font-semibold text-slate-900 mr-1">3.</span>
                  Une fois validé, accède à toutes les photos où tu es détecté·e
                  et télécharge-les directement sur ton téléphone ou ton
                  ordinateur.
                </li>
              </ol>
            </div>

            {/* Features */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100">
                  <Users className="h-4 w-4 text-slate-900" />
                </div>
                <h3 className="text-sm font-semibold mb-1">Ultra simple</h3>
                <p className="text-xs text-slate-600">
                  Pensé pour le mobile : un selfie, quelques taps, et c&apos;est
                  bon.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100">
                  <Clock className="h-4 w-4 text-slate-900" />
                </div>
                <h3 className="text-sm font-semibold mb-1">Rapide</h3>
                <p className="text-xs text-slate-600">
                  On scanne automatiquement les albums Comm&apos;Flash les plus
                  récents.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100">
                  <Shield className="h-4 w-4 text-slate-900" />
                </div>
                <h3 className="text-sm font-semibold mb-1">
                  Respect de ta vie privée
                </h3>
                <p className="text-xs text-slate-600">
                  Tes selfies servent uniquement à retrouver tes photos. Pas de
                  revente, pas de diffusion.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100">
                  {/* Simple download icon via raw HTML, swap for lucide if tu veux */}
                  <span className="text-slate-900 text-xs font-bold">↓</span>
                </div>
                <h3 className="text-sm font-semibold mb-1">
                  Télécharge tes photos
                </h3>
                <p className="text-xs text-slate-600">
                  Enregistre tes photos en haute qualité directement dans ta
                  pellicule ou sur ton ordi.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-5xl mx-auto px-4 text-center text-[10px] text-slate-500 space-y-1">
          <p>
            © {new Date().getFullYear()} Fast4Blackout. Tous droits réservés.
          </p>
          <p>
            Projet étudiant en collaboration avec Comm&apos;Flash. Réservé aux
            étudiants de ton école.
          </p>
          <p>
            Un problème ? Contacte le créateur sur{" "}
            <a
              href="https://www.facebook.com/timeo.boulhol.7"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
            >
              Facebook
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
