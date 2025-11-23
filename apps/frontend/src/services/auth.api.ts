import { createServerFn } from '@tanstack/react-start'
import { redirect } from '@tanstack/react-router'
import { SignInSchema, SignUpSchema, UserIsBoardedSchema } from './auth.schema'
import type { AuthState } from './auth.schema'
import { getSupabaseServerClient } from '@/lib/supabase'

export const signUp = createServerFn()
  .inputValidator(SignUpSchema)
  .handler(async ({ data }) => {
    console.log('data', data) // TODO: Remove this ligne
    const { data: userData, error } =
      await getSupabaseServerClient().auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            display_name: data.username,
          },
        },
      })

    if (error) {
      console.log(error)
      switch (error.code) {
        case 'email_exists':
          throw new Error('Email already exists.')
        case 'weak_password':
          throw new Error('Password is too weak.')
        default:
          throw new Error(error.message)
      }
    }

    if (userData.user) {
      return userData.user.id
    }

    throw new Error('Something went wrong.')
  })

export const signIn = createServerFn()
  .inputValidator(SignInSchema)
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    if (error) {
      return { error: error.message }
    }
  })

export const signInWithGoogle = createServerFn().handler(async () => {
  const supabase = getSupabaseServerClient()

  // Determine the correct callback URL based on environment
  const isLocalEnv = import.meta.env.MODE === 'development'
  const baseUrl = isLocalEnv
    ? 'http://localhost:3000'
    : import.meta.env.VITE_APP_URL // Production domain

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${baseUrl}/auth/callback`,
    },
  })

  if (error) {
    throw new Error(error.message)
  }

  // if (data.url) {
  //   throw redirect({ href: data.url }); // Redirect to Google OAuth
  // }
  return data
})

export const signOut = createServerFn().handler(async () => {
  await getSupabaseServerClient().auth.signOut()
})

export const getUser = createServerFn().handler<Promise<AuthState>>(
  async () => {
    const supabase = getSupabaseServerClient()

    const { data } = await supabase.auth.getUser()

    if (!data.user) {
      return { isAuthenticated: false as const }
    }

    const { data: userData, error: userError } = await supabase.rpc(
      'fetch_or_create_user',
      {
        p_id: data.user.id,
      },
    )

    if (userError) {
      throw new Error('Failed to fetch or create user')
    }

    return {
      isAuthenticated: true as const,
      user: {
        id: data.user.id,
        email: data.user.email,
        meta: {
          display_name: data.user.user_metadata.display_name,
        },
        isOnboarded: userData.is_onboarded,
      },
    }
  },
)

export const beforeLoadAuth =
  (fallback: string) =>
  async ({ context, location }: { context: any; location: any }) => {
    if (!context.authState.isAuthenticated) {
      throw redirect({
        to: '/sign-in',
        search: { redirect: fallback },
      })
    } else if (
      !context.authState.user.isOnboarded &&
      location.href !== '/on-boarding'
    ) {
      throw redirect({ to: '/on-boarding' })
    }
  }

export const updateUserOnboardingStatus = createServerFn({ method: 'POST' })
  .inputValidator(UserIsBoardedSchema)
  .handler(async ({ data }: { data: { isOnboarded: boolean } }) => {
    const supabase = getSupabaseServerClient()
    const { data: user, error } = await supabase.auth.getUser()

    if (error) {
      throw new Error('User not authenticated')
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ is_onboarded: data.isOnboarded })
      .eq('id', user.user.id)

    if (updateError) {
      throw new Error(updateError.message)
    }
  })
