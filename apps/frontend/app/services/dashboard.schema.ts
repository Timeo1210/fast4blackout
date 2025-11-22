import { z } from "zod";

// Schema for validating input parameters
export const getCoverPhotoForAlbumsSchema = z.object({
  albumIds: z.array(z.number()),
});

export const getImagesFromAlbumSchema = z.object({
  albumId: z.number().int().positive(),
});

// Schema for validating input parameters
export const getUserFacesSchema = z.object({
  albumId: z.number().int().positive(),
  userId: z.string().uuid(),
  threshold: z.number().min(0).max(2),
});

// Type for the response from the database function
export type getUserFacesSchema = z.infer<typeof getUserFacesSchema>;

export const getUserFacesFromAllAlbumsSchema = z.object({
  limit: z.number().int().positive(),
  threshold: z.number().min(0).max(2).optional(),
});
export type getUserFacesFromAllAlbumsSchema = z.infer<
  typeof getUserFacesFromAllAlbumsSchema
>;

// Schema for validating input parameters
export const upsertUserFaceCentroidMultiSchema = z.object({
  face_ids: z.array(z.number().int().positive()),
});

// Type for the response from the database function
export type upsertUserFaceCentroidMultiSchema = z.infer<
  typeof upsertUserFaceCentroidMultiSchema
>;
