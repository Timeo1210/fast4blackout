import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/auth/auth-code-error")({
  component: function AuthCodeError() {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-8 text-center">
          <div className="mb-6">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-8 h-8 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Authentication Error
            </h1>
            <p className="text-gray-600">
              There was an error processing your authentication request.
            </p>
          </div>

          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 text-left">
              <h3 className="font-semibold text-gray-900 mb-2">
                What happened?
              </h3>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• The authentication code may have expired</li>
                <li>• The request may have been tampered with</li>
                <li>• There was a temporary server error</li>
              </ul>
            </div>

            <div className="space-y-3">
              <Link
                to="/sign-in"
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors duration-200 inline-block"
              >
                Try Signing In Again
              </Link>

              <Link
                to="/"
                className="w-full bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors duration-200 inline-block"
              >
                Go Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  },
});
