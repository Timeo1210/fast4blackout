import { z } from 'zod'

// Schema pour le filtre de periode
export const PeriodFilterSchema = z.enum(['week', 'month', 'all'])
export type PeriodFilter = z.infer<typeof PeriodFilterSchema>

// Schema pour l'input de getUserImages
export const GetUserImagesInputSchema = z.object({
  period: PeriodFilterSchema.optional().default('all'),
  page: z.number().int().positive().optional().default(1),
  limit: z.number().int().positive().optional().default(50),
  // Seuil de similarité pour distinguer confirmed vs possible (défini côté serveur via env)
})
export type GetUserImagesInput = z.infer<typeof GetUserImagesInputSchema>

// Schema pour l'input de confirmFace / rejectFace
export const FaceFeedbackInputSchema = z.object({
  faceId: z.number().int().positive(),
})
export type FaceFeedbackInput = z.infer<typeof FaceFeedbackInputSchema>

// Schema pour facial_area (coordonnees du visage)
export const FacialAreaSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
})
export type FacialArea = z.infer<typeof FacialAreaSchema>

// Schema pour une image retournee par le RPC
export const UserImageSchema = z.object({
  face_id: z.number(),
  image_id: z.number(),
  album_id: z.number(),
  album_name: z.string(),
  album_date: z.string().nullable(),
  minio_key: z.string(),
  similarity: z.number(),
  facial_area: FacialAreaSchema,
  match_tier: z.enum(['confirmed', 'possible']),
})
export type UserImage = z.infer<typeof UserImageSchema>

// Schema pour la reponse transformee avec URL presignee
export const UserImageWithUrlSchema = UserImageSchema.extend({
  image_url: z.string(),
})
export type UserImageWithUrl = z.infer<typeof UserImageWithUrlSchema>

// Schema pour la reponse du RPC get_user_images
export const GetUserImagesRpcResponseSchema = z.object({
  confirmed: z.array(UserImageSchema),
  possible: z.array(UserImageSchema),
  total_confirmed: z.number(),
  total_possible: z.number(),
})
export type GetUserImagesRpcResponse = z.infer<
  typeof GetUserImagesRpcResponseSchema
>

// Schema pour la reponse finale avec URLs
export const GetUserImagesResponseSchema = z.object({
  confirmed: z.array(UserImageWithUrlSchema),
  possible: z.array(UserImageWithUrlSchema),
  // Nombre de photos dans la page courante
  pageConfirmed: z.number(),
  pagePossible: z.number(),
  // Nombre total de photos dans la BDD (pour la période sélectionnée)
  totalConfirmed: z.number(),
  totalPossible: z.number(),
})
export type GetUserImagesResponse = z.infer<typeof GetUserImagesResponseSchema>

// Schema pour validateSearch de la route
export const MyPhotosSearchSchema = z.object({
  period: PeriodFilterSchema.optional().default('all'),
})
export type MyPhotosSearch = z.infer<typeof MyPhotosSearchSchema>

// Schema pour la reponse de confirmFace
export const ConfirmFaceResponseSchema = z.object({
  success: z.boolean(),
  new_similarity: z.number(),
  new_count: z.number(),
})
export type ConfirmFaceResponse = z.infer<typeof ConfirmFaceResponseSchema>
