import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassValue } from 'clsx'
import { makePresignedUrlsBulk } from '@/services/minio.api'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
}

export async function populateImageUrls(data: Array<any>) {
  const imgMinioKeys = data.map((item: any) => item.minio_key)

  const imgUrls = await makePresignedUrlsBulk({
    data: { objectKey: imgMinioKeys },
  })

  const processedResults = data.map((item: any, index: number) => ({
    ...item,
    image_url: imgUrls[index],
  }))

  return processedResults
}
