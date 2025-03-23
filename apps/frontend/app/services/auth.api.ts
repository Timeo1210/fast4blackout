import { createServerFn } from "@tanstack/react-start";
import { getSupabaseServerClient } from "@/lib/supabase";
import { SignInSchema, SignUpSchema, UserMetaSchema } from "./auth.schema";
import type { AuthState } from "./auth.schema";

export const signUp = createServerFn()
  .validator(SignUpSchema)
  .handler(async ({ data }) => {
    console.log("data", data);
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
      console.error("iuehfiwehviehrig");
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
      email: data.user.email,
      meta: {
        display_name: data.user.user_metadata.display_name,
      },
    },
  };
});
