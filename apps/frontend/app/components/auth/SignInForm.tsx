import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { signIn } from "@/services/auth.api";
import { Route } from "@/routes/sign-in";

export const SignInForm = () => {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const queryClient = useQueryClient();

  const signInMutation = useMutation({
    // TODO: explain this
    mutationFn: (data: Parameters<typeof signIn>[0]) => signIn(data),
    onSuccess: (response) => {
      if (response?.error) {
        toast.error(response.error);
        return;
      }

      queryClient.resetQueries();

      navigate({ to: search.redirect || "/dashboard" });
    },
  });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    signInMutation.mutate({
      data: {
        email,
        password,
      },
    });
  };

  return (
    <form className="flex flex-col gap-2 w-full" onSubmit={onSubmit}>
      <Label htmlFor="email">
        Email
        <Input id="email" name="email" required />
      </Label>
      <Label htmlFor="password">
        Password
        <Input id="password" name="password" type="password" required />
      </Label>
      <Button disabled={signInMutation.isPending} type="submit">
        Sign In
        {signInMutation.isPending && (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        )}
      </Button>
    </form>
  );
};
