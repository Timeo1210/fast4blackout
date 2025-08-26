import { createServerFn } from "@tanstack/react-start";
import { getSupabaseServerClient } from "@/lib/supabase";
import { SignInSchema, SignUpSchema } from "./auth.schema";
import type { AuthState } from "./auth.schema";
import { redirect } from "@tanstack/react-router";

export const signUp = createServerFn()
  .validator(SignUpSchema)
  .handler(async ({ data }) => {
    console.log("data", data); // TODO: Remove this ligne
    const { data: userData, error } =
      await getSupabaseServerClient().auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            display_name: data.username,
          },
        },
      });

    if (error) {
      console.log(error);
      switch (error.code) {
        case "email_exists":
          throw new Error("Email already exists.");
        case "weak_password":
          throw new Error("Password is too weak.");
        default:
          throw new Error(error.message);
      }
    }

    if (userData.user) {
      return userData.user.id;
    }

    throw new Error("Something went wrong.");
  });

export const signIn = createServerFn()
  .validator(SignInSchema)
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      return { error: error.message };
    }
  });

export const signOut = createServerFn().handler(async () => {
  await getSupabaseServerClient().auth.signOut();
});

export const getUser = createServerFn().handler<AuthState>(async () => {
  const supabase = getSupabaseServerClient();

  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return { isAuthenticated: false };
  }

  return {
    isAuthenticated: true,
    user: {
      id: data.user.id,
      email: data.user.email,
      meta: {
        display_name: data.user.user_metadata.display_name,
      },
    },
  };
});

export const beforeLoadAuth =
  (fallback: string) =>
  async ({ context }: { context: any }) => {
    if (!context.authState.isAuthenticated) {
      throw redirect({
        to: "/sign-in",
        search: { redirect: fallback },
      });
    }
  };
