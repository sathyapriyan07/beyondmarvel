import { adminApi } from './api';

type AdminImageCategory = 'portrait' | 'banner';

export async function uploadAdminImage(
  token: string,
  file: File,
  title: string,
  category: AdminImageCategory
): Promise<string> {
  const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP image.');
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be larger than 0 bytes and no larger than 5 MB.');
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image.'));
    };
    reader.readAsDataURL(file);
  });

  const assetTitle = (title.trim() || file.name.replace(/\.[^.]+$/, '') || 'image').slice(0, 160);
  const result = await adminApi.uploadMedia(token, {
    title: assetTitle,
    category,
    alt_text: assetTitle,
    base64Data,
  });

  if (typeof result?.file_url !== 'string' || !result.file_url) {
    throw new Error('Image upload completed without returning its URL.');
  }
  return result.file_url;
}
