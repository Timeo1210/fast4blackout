import { z } from "zod";

// Schema for validating input parameters
export const getUserFacesSchema = z.object({
  albumId: z.number().int().positive(),
  userId: z.string().uuid(),
  threshold: z.number().min(0).max(2),
});

// Type for the response from the database function
export type getUserFacesSchema = z.infer<typeof getUserFacesSchema>;

// Schema for validating input parameters
export const upsertUserFaceCentroidMultiSchema = z.object({
  face_ids: z.array(z.number().int().positive()),
});

// Type for the response from the database function
export type upsertUserFaceCentroidMultiSchema = z.infer<
  typeof upsertUserFaceCentroidMultiSchema
>;
