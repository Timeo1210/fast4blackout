import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { Layout } from "@/components/layout";

export const Route = createFileRoute("/sign-up")({
  component: RouteComponent,
  beforeLoad: async ({ context }: { context: any }) => {
    if (context.authState.isAuthenticated) {
      throw redirect({ to: "/dashboard" });
    }
  },
});

function RouteComponent() {
  return (
    <Layout className="items-center gap-2 max-w-md">
      <SignUpForm />
      <small className="group">
        <Link to="/sign-in">
          Already have an account?{" "}
          <span className="underline group-hover:no-underline">Sign in</span>
        </Link>
      </small>
    </Layout>
  );
}
