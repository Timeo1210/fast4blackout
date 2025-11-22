import { makePresignedUrlsBulk } from "@/services/minio.api";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export async function populateImageUrls(data: any[]) {
  const imgMinioKeys = data.map((item: any) => item.minio_key) || [];

  const imgUrls = await makePresignedUrlsBulk({
    data: { objectKey: imgMinioKeys },
  });

  const processedResults =
    data.map((item: any, index: number) => ({
      ...item,
      image_url: imgUrls[index],
    })) || [];

  return processedResults;
}
