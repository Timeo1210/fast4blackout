import { LogOut } from "lucide-react";
import { Button } from "../ui/button";
import { signOut } from "@/services/auth.api";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

export const SignOutButton = ({ className }: { className?: string }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleSignOut = async () => {
    await signOut();
    queryClient.resetQueries();
    navigate({ to: "/" });
  };

  return (
    <Button
      size="icon"
      variant="outline"
      onClick={handleSignOut}
      aria-label="Sign Out"
      aria-description="Sign out of your account"
      className={className}
    >
      <LogOut className="h-5 w-5" />
      <span className="sr-only">Sign Out</span>
    </Button>
  );
};
