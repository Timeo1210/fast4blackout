import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createServerFn } from "@tanstack/react-start";
import {
  makePresignedUrlsBulkSchema,
  makePresignedUrlSchema,
} from "./minio.schema";

const s3Client = new S3Client({
  endpoint: process.env.MINIO_URL as string, // ton endpoint MinIO
  region: "us-east-1", // valeur arbitraire pour MinIO
  forcePathStyle: true, // important pour MinIO
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY as string,
    secretAccessKey: process.env.MINIO_SECRET_KEY as string,
  },
});

export const makePresignedUrl = createServerFn()
  .validator(makePresignedUrlSchema)
  .handler(async ({ data }): Promise<string> => {
    const { objectKey, bucket, ttlSeconds } = data;

    const bucketName = bucket || (process.env.MINIO_BUCKET as string);
    const ttl = ttlSeconds || Number(process.env.MINIO_OBJECT_TTL);

    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: objectKey,
    });

    const signedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: ttl,
    });

    return signedUrl;
  });

export const makePresignedUrlsBulk = createServerFn()
  .validator(makePresignedUrlsBulkSchema)
  .handler(async ({ data }): Promise<string[]> => {
    const { objectKey, bucket, ttlSeconds } = data;

    const bucketName = bucket || (process.env.MINIO_BUCKET as string);
    const ttl = ttlSeconds || Number(process.env.MINIO_OBJECT_TTL);

    // On génère les URLs en parallèle, en réutilisant le même client
    const promises = objectKey.map((key) => {
      try {
        const command = new GetObjectCommand({ Bucket: bucketName, Key: key });
        return getSignedUrl(s3Client, command, { expiresIn: ttl });
      } catch (error) {
        console.error(`Error generating signed URL for key ${key}:`, error);
        return ""; // or handle the error as needed
      }
    });

    return Promise.all(promises);
  });
