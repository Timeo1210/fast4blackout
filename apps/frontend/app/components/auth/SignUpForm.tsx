import { useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { signUp } from "@/services/auth.api";
import { useRouter } from "@tanstack/react-router";

export const SignUpForm = () => {
  const queryClient = useQueryClient();
  const router = useRouter();

  const signUpMutation = useMutation({
    mutationFn: signUp,
    onSuccess: async () => {
      toast.success("You have signed up successfully.");

      queryClient.resetQueries(); // TODO: explain this
      // router.invalidate();
      router.navigate({ to: "/on-boarding" });
    },
  });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const username = formData.get("username") as string;
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    signUpMutation.mutate({
      data: {
        username,
        email,
        password,
      },
    });
  };

  return (
    <form className="flex flex-col gap-2 w-full" onSubmit={onSubmit}>
      <Label htmlFor="username">
        Username
        <Input id="username" name="username" autoComplete="off" required />
      </Label>
      <Label htmlFor="email">
        Email
        <Input id="email" name="email" required />
      </Label>
      <Label htmlFor="password">
        Password
        <Input id="password" name="password" type="password" required />
      </Label>
      <Button disabled={signUpMutation.isPending} type="submit">
        Sign Up
        {signUpMutation.isPending && (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        )}
      </Button>
    </form>
  );
};
