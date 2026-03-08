import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/lib/supabase'
import { populateImageUrls } from '@/lib/utils'
import {
  GetUserImagesInputSchema,
  FaceFeedbackInputSchema,
  type GetUserImagesResponse,
  type UserImage,
  type UserImageWithUrl,
  type ConfirmFaceResponse,
} from './user-images.schema'

/**
 * Recupere les images de l'utilisateur connecte
 * Appelle le RPC `get_user_images` cote Supabase
 */
export const getUserImages = createServerFn()
  .inputValidator(GetUserImagesInputSchema)
  .handler(async ({ data }): Promise<GetUserImagesResponse> => {
    const supabase = getSupabaseServerClient()

    // Verifier l'authentification
    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      throw new Error('User not authenticated')
    }

    // Calculer l'offset pour la pagination
    const offset = ((data.page ?? 1) - 1) * (data.limit ?? 50)

    // Seuil de similarité depuis les variables d'environnement
    const similarityThreshold = parseFloat(
      process.env.SIMILARITY_THRESHOLD ?? '0.50',
    )

    // Appeler le RPC avec la periode et le seuil de similarité
    const { data: rpcResult, error } = await supabase.rpc('get_user_images', {
      p_user_id: authData.user.id,
      p_period: data.period ?? 'all',
      p_limit: data.limit ?? 50,
      p_offset: offset,
      p_similarity_threshold: similarityThreshold,
    })

    if (error) {
      console.error('Error fetching user images:', error)
      throw new Error('Failed to fetch images')
    }

    // Le RPC retourne un objet JSON avec confirmed, possible et les totaux
    const result = rpcResult as {
      confirmed: UserImage[]
      possible: UserImage[]
      total_confirmed: number
      total_possible: number
    }

    // Ajouter les URLs presignees pour les images confirmed
    const confirmedWithUrls =
      result.confirmed.length > 0
        ? ((await populateImageUrls(result.confirmed)) as UserImageWithUrl[])
        : []

    // Ajouter les URLs presignees pour les images possible
    const possibleWithUrls =
      result.possible.length > 0
        ? ((await populateImageUrls(result.possible)) as UserImageWithUrl[])
        : []

    return {
      confirmed: confirmedWithUrls,
      possible: possibleWithUrls,
      pageConfirmed: confirmedWithUrls.length,
      pagePossible: possibleWithUrls.length,
      totalConfirmed: result.total_confirmed,
      totalPossible: result.total_possible,
    }
  })

/**
 * Confirme qu'un visage appartient bien a l'utilisateur
 * Appelle le RPC `confirm_face_match`
 * Met a jour le centroid de l'utilisateur
 */
export const confirmFace = createServerFn()
  .inputValidator(FaceFeedbackInputSchema)
  .handler(async ({ data }): Promise<ConfirmFaceResponse> => {
    const supabase = getSupabaseServerClient()

    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      throw new Error('User not authenticated')
    }

    const { data: rpcResult, error } = await supabase.rpc(
      'confirm_face_match',
      {
        p_user_id: authData.user.id,
        p_face_id: data.faceId,
      },
    )

    if (error) {
      console.error('Error confirming face:', error)
      throw new Error('Failed to confirm face')
    }

    return rpcResult as ConfirmFaceResponse
  })

/**
 * Rejette un visage (ce n'est pas l'utilisateur)
 * Appelle le RPC `reject_face_match`
 * Ajoute le visage a la liste des rejets
 */
export const rejectFace = createServerFn()
  .inputValidator(FaceFeedbackInputSchema)
  .handler(async ({ data }): Promise<{ success: boolean }> => {
    const supabase = getSupabaseServerClient()

    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      throw new Error('User not authenticated')
    }

    const { error } = await supabase.rpc('reject_face_match', {
      p_user_id: authData.user.id,
      p_face_id: data.faceId,
    })

    if (error) {
      console.error('Error rejecting face:', error)
      throw new Error('Failed to reject face')
    }

    return { success: true }
  })
