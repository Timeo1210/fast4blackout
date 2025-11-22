import { z } from "zod";

export const UserMetaSchema = z.object({
  display_name: z.string().min(3).max(32),
});

export type UserMeta = z.infer<typeof UserMetaSchema>;

// TODO: Make password and confirmPassword match
export const SignUpSchema = z.object({
  username: UserMetaSchema.shape.display_name,
  email: z.string().email(),
  password: z.string().min(8),
});

export type SignUpSchema = z.infer<typeof SignUpSchema>;

export const SignInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export type SignInSchema = z.infer<typeof SignInSchema>;

export type User = {
  email?: string;
  id: string;
  meta: UserMeta;
  isOnboarded: boolean;
};

export type AuthState =
  | {
      isAuthenticated: false;
    }
  | {
      isAuthenticated: true;
      user: User;
    };

export const UserIsBoardedSchema = z.object({
  isOnboarded: z.boolean(),
});
