import { z } from "zod";

export const makePresignedUrlSchema = z.object({
  objectKey: z.string(),
  bucket: z.string().optional(),
  ttlSeconds: z.number().optional(),
});
export type makePresignedUrlSchema = z.infer<typeof makePresignedUrlSchema>;

export const makePresignedUrlsBulkSchema = z.object({
  objectKey: z.string().array(),
  bucket: z.string().optional(),
  ttlSeconds: z.number().optional(),
});
export type makePresignedUrlsBulkSchema = z.infer<
  typeof makePresignedUrlsBulkSchema
>;
