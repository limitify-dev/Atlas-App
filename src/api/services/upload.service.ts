import { apiClient } from '../client';

export interface PickedImage {
  uri: string;
  name?: string | null;
  mimeType?: string | null;
}

/**
 * Shared media upload. Wraps `POST /upload/images` (multipart, field `files`,
 * ≤20 files / 10 MB each, jpeg·png·webp·gif·heic → Supabase `atlas-moments`),
 * which responds with public URLs in original order.
 */
export const uploadService = {
  /** Upload one image, resolve to its public URL. */
  async uploadImage(image: PickedImage): Promise<string> {
    const [url] = await uploadService.uploadImages([image]);
    return url;
  },

  /** Upload a batch in one request; returned URLs match input order. */
  async uploadImages(images: PickedImage[]): Promise<string[]> {
    const formData = new FormData();
    images.forEach((image, index) => {
      const name = image.name || image.uri.split('/').pop() || `photo-${index}.jpg`;
      const type = image.mimeType || guessMime(name);
      // React Native's FormData file shape.
      // @ts-ignore — RN accepts { uri, name, type }
      formData.append('files', { uri: image.uri, name, type });
    });

    const res = await apiClient.upload<{ urls?: string[] } | string[]>(
      '/upload/images',
      formData,
    );
    const payload: any = res.data;
    const urls: string[] = Array.isArray(payload) ? payload : (payload?.urls ?? []);
    if (urls.length !== images.length) {
      throw new Error('Some photos failed to upload. Please try again.');
    }
    return urls;
  },
};

function guessMime(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'heic':
      return 'image/heic';
    default:
      return 'image/jpeg';
  }
}
