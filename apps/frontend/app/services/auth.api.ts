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

export const signInWithGoogle = createServerFn().handler(async () => {
  const supabase = getSupabaseServerClient();

  // Determine the correct callback URL based on environment
  const isLocalEnv = import.meta.env.MODE === "development";
  const baseUrl = isLocalEnv
    ? "http://localhost:3000"
    : import.meta.env.VITE_APP_URL || "https://yourdomain.com"; // Replace with your production domain

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${baseUrl}/auth/callback`,
    },
  });
  console.log("signInWithGoogle data", data);
  console.log("signInWithGoogle error", error);

  if (error) {
    throw new Error(error.message);
  }

  if (data.url) {
    throw redirect({ href: data.url }); // Redirect to Google OAuth
  }
});

export const signInWithFacebook = createServerFn().handler(async () => {
  const supabase = getSupabaseServerClient();

  // Determine the correct callback URL based on environment
  const isLocalEnv = import.meta.env.MODE === "development";
  const baseUrl = isLocalEnv
    ? "http://localhost:3000"
    : import.meta.env.VITE_APP_URL || "https://yourdomain.com"; // Replace with your production domain

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "facebook",
    options: {
      redirectTo: `${baseUrl}/auth/callback`,
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data.url) {
    throw redirect({ href: data.url }); // Redirect to Facebook OAuth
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

export const beforeLoadAuth2 = createServerFn().handler(async () => {
  // const supabase = getSupabaseServerClient();
  // const { data } = await supabase.auth.getSession();
  // console.log(data);
  // if (!data.session) {
  //   const signInResponse = await supabase.auth.signInAnonymously(); // creates user with no email
  //   console.log("signInAnonymously response", signInResponse);
  //   const response = await supabase.auth.linkIdentity({ provider: "google" });
  //   console.log("linkIdentity response", response);
  // }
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
