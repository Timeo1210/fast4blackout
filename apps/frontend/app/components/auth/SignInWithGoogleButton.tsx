import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { signInWithGoogle } from "@/services/auth.api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";

export const SignInWithGoogleButton = ({
  className,
}: {
  className?: string;
}) => {
  const navigate = useNavigate(); // --- IGNORE ---
  const signInMutation = useMutation({
    mutationFn: () => signInWithGoogle(),
    onError: (error: any) => {
      toast.error(`Error: ${error.message}`);
    },
    onSuccess: (data) => {
      if (!data?.url) {
        toast.error(`Error: No URL returned for Google sign-in`);
        return;
      }

      // Redirect to the Google OAuth URL
      navigate({ href: data.url, reloadDocument: true });
    },
  });

  const onClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    signInMutation.mutate();
  };

  return (
    <Button
      type="button"
      disabled={signInMutation.isPending}
      onClick={onClick}
      className={cn(
        "w-full h-11 sm:h-12 rounded-full",
        "bg-white text-slate-800",
        "border border-slate-300 hover:border-slate-400",
        "shadow-sm hover:shadow-md",
        "transition-all duration-150",
        "flex items-center justify-center gap-3",
        signInMutation.isPending && "cursor-wait opacity-90",
        className
      )}
    >
      {/* Google "G" logo */}
      <span className="flex items-center justify-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          viewBox="0 0 48 48"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.57 13.72 17.8 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.14-3.08-.39-4.55H24v9.02h13.02c-.56 2.9-2.26 5.36-4.8 7.02l7.74 6c4.52-4.17 7.02-10.32 7.02-17.49z"
          />
          <path
            fill="#FBBC05"
            d="M10.54 28.59A14.47 14.47 0 0 1 9.5 24c0-1.59.28-3.12.79-4.54l-7.98-6.19A23.86 23.86 0 0 0 0 24c0 3.83.92 7.44 2.56 10.73l7.98-6.14z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.74-6c-2.18 1.47-4.98 2.35-8.16 2.35-6.19 0-11.43-4.19-13.3-9.96l-7.98 6.14C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </span>

      {/* Label (stays centered visually) */}
      <span className="text-sm sm:text-base font-medium">
        {signInMutation.isPending
          ? "Connexion en cours..."
          : "Continuer avec Google"}
      </span>

      {/* Loader on the right, but layout stays balanced thanks to gap & flex */}
      {signInMutation.isSuccess && (
        <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
      )}
    </Button>
  );
};
