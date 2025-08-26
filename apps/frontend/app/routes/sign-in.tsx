import { createFileRoute, redirect } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { SignInForm } from "@/components/auth/SignInForm";
import { Layout } from "@/components/layout";

export const Route = createFileRoute("/sign-in")({
  component: RouteComponent,
  beforeLoad: async ({ context, search }: { context: any; search: any }) => {
    if (context.authState.isAuthenticated) {
      throw redirect({
        to: search.redirect || "/dashboard",
      });
    }
  },
});

function RouteComponent() {
  return (
    <Layout className="items-center gap-2 max-w-md">
      <SignInForm />
      <small className="group">
        <Link to="/sign-up">
          Don't have an account?{" "}
          <span className="underline group-hover:no-underline">Sign up</span>
        </Link>
      </small>
    </Layout>
  );
}
