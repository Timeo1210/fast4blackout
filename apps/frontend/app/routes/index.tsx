import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuthentification } from "@/services/queries";
import { Shield, Clock, Users, ChevronRight } from "lucide-react";
import { SignInWithGoogleButton } from "@/components/auth/SignInWithGoogleButton";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { data } = useAuthentification();
  const isAuthenticated = data?.isAuthenticated;

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* Hero Section */}
      <main className="flex-grow">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          {/* Header */}
          <div className="text-center mb-16">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-6">
              Trouvez tes photos de soirée parmi celles prises par Comm'Flash
            </h1>
            <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto">
              Fast4Blackout utilise la reconnaissance faciale pour t'aider à
              retrouver tes meilleurs moments des soirées.
            </p>
          </div>

          <div className="flex md:flex-col flex-col-reverse gap-16">
            {/* Features */}
            <div className="flex flex-col md:flex-row max-md:items-center justify-center gap-8 shri">
              {/* Feature 1 */}
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 max-w-[250px] flex-1">
                <div className="h-12 w-12 bg-blue-50 rounded-lg flex items-center justify-center mb-4">
                  <Users className="h-6 w-6 text-blue-900" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Facile à utiliser
                </h3>
                <p className="text-gray-600">
                  Upload 2 photos de toi et Fast4Blackout trouvera toutes tes
                  photos pour toi.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 max-w-[250px] flex-1">
                <div className="h-12 w-12 bg-blue-50 rounded-lg flex items-center justify-center mb-4">
                  <Clock className="h-6 w-6 text-blue-900" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Recherche rapide
                </h3>
                <p className="text-gray-600">
                  Fast4Blackout trouve tes photos instantanément.
                </p>
              </div>

              {/* Feature 3 */}
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 max-w-[250px] flex-1">
                <div className="h-12 w-12 bg-blue-50 rounded-lg flex items-center justify-center mb-4">
                  <Shield className="h-6 w-6 text-blue-900" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Respect de la vie privée
                </h3>
                <p className="text-gray-600">
                  Aucunne photo de toi n'est stockée sur Fast4Blackout
                </p>
              </div>
            </div>

            {/* CTA Section */}
            <div className="text-center">
              {!isAuthenticated ? (
                <div className="flex justify-center items-center space-y-6 gap-8">
                  <Button
                    size="lg"
                    className="bg-black hover:bg-gray-800 text-white mb-0"
                  >
                    <Link to="/sign-up" className="flex items-center">
                      Créer un compte <ChevronRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <div>
                    <Link
                      to="/sign-in"
                      className="font-medium text-blue-900 hover:text-blue-700 transition-colors"
                    >
                      Se connecter
                    </Link>
                  </div>
                  <SignInWithGoogleButton />
                </div>
              ) : (
                <Button
                  size="lg"
                  className="bg-black hover:bg-gray-800 text-white"
                >
                  <Link to="/dashboard">
                    <span className="flex items-center">
                      Accéder à mon compte
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </span>
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-gray-500 text-sm">
            © {new Date().getFullYear()} Fast4Blackout. Tous droits réservés.
          </p>
        </div>
      </footer>
    </div>
  );
}
