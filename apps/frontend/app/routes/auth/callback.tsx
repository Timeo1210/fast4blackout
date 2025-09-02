import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getSupabaseServerClient } from "@/lib/supabase";
import { z } from "zod";

const authCallbackSearchSchema = z.object({
  code: z.string().optional(),
  next: z.string().optional(),
});

// Server function to handle OAuth callback
const handleOAuthCallback = createServerFn()
  .validator(authCallbackSearchSchema)
  .handler(async ({ data }) => {
    const { code, next } = data;

    // Get "next" parameter or default to dashboard
    let redirectPath = next ?? "/dashboard";
    if (!redirectPath.startsWith("/")) {
      // If "next" is not a relative URL, use the default
      redirectPath = "/dashboard";
    }

    if (code) {
      const supabase = getSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        // Successful authentication, redirect to the intended page
        throw redirect({
          to: redirectPath,
          replace: true,
        });
      } else {
        console.error("OAuth exchange error:", error);
      }
    }

    // Return the user to an error page with instructions
    throw redirect({
      to: "/auth/auth-code-error",
      replace: true,
    });
  });

export const Route = createFileRoute("/auth/callback")({
  validateSearch: authCallbackSearchSchema,
  loader: async ({ location }) => {
    // Extract search params from the location
    const search = authCallbackSearchSchema.parse(location.search);
    // Call the server function to handle the OAuth callback
    return await handleOAuthCallback({ data: search });
  },
  component: function AuthCallback() {
    // This component shouldn't render since we redirect in the loader
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-lg font-semibold mb-2">
            Processing authentication...
          </h2>
          <p className="text-gray-600">
            Please wait while we complete your sign-in.
          </p>
        </div>
      </div>
    );
  },
});
