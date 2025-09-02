import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { signInWithGoogle } from "@/services/auth.api";
import { toast } from "sonner";
// import { Route } from "@/routes/";

export const SignInWithGoogleButton = () => {
  const signInMutation = useMutation({
    mutationFn: () => signInWithGoogle(),
    onError: (error: any) => {
      toast.error(`Error: ${error.message}`);
    },
    // onSuccess: () => {
    //   Route.navigate({ to: "/dashboard" });
    // },
  });

  const onClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    signInMutation.mutate();
  };

  return (
    <Button
      disabled={signInMutation.isPending}
      type="submit"
      size="lg"
      className="bg-black hover:bg-gray-800 text-white mb-0"
      onClick={onClick}
    >
      Sign In Test
      {signInMutation.isPending && (
        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
      )}
    </Button>
  );
};
