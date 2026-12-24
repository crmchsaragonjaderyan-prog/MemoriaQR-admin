import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import type { ContributionStatus, MediaType, MemorialMediaItem } from '@/types/database';

export const MEMORIAL_BUCKET = 'memorial-media';
export const MAX_MEDIA_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const SIGNED_URL_EXPIRY_SECONDS = 3600; // 1 hour

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const ALLOWED_VIDEO_MIME = ['video/mp4', 'video/quicktime', 'video/webm'];
const ALLOWED_MIME = new Set([...ALLOWED_IMAGE_MIME, ...ALLOWED_VIDEO_MIME]);

export function inferMimeType(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType && ALLOWED_MIME.has(asset.mimeType.toLowerCase())) {
    return asset.mimeType.toLowerCase();
  }
  const lowerUri = (asset.fileName ?? asset.uri).toLowerCase();
  if (lowerUri.endsWith('.png')) return 'image/png';
  if (lowerUri.endsWith('.webp')) return 'image/webp';
  if (lowerUri.endsWith('.heic')) return 'image/heic';
  if (lowerUri.endsWith('.heif')) return 'image/heif';
  if (lowerUri.endsWith('.mov')) return 'video/quicktime';
  if (lowerUri.endsWith('.webm')) return 'video/webm';
  if (lowerUri.endsWith('.mp4') || asset.type === 'video') return 'video/mp4';
  return 'image/jpeg';
}

function extensionForMime(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    case 'image/heif':
      return 'heif';
    case 'video/quicktime':
      return 'mov';
    case 'video/webm':
      return 'webm';
    case 'video/mp4':
      return 'mp4';
    default:
      return 'jpg';
  }
}

export async function pickMediaAsset(mode: 'photo' | 'video' | 'both' = 'both'): Promise<{
  asset: ImagePicker.ImagePickerAsset | null;
  error: string | null;
}> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return { asset: null, error: 'Photo library permission is required to select media.' };
  }

  const mediaTypes: ImagePicker.MediaType[] =
    mode === 'photo' ? ['images'] : mode === 'video' ? ['videos'] : ['images', 'videos'];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes,
    allowsEditing: mode === 'photo',
    quality: 0.85,
    videoMaxDuration: 120,
  });

  if (result.canceled || !result.assets?.[0]) {
    return { asset: null, error: null };
  }

  const asset = result.assets[0];
  const mime = inferMimeType(asset);
  if (!ALLOWED_MIME.has(mime)) {
    return {
      asset: null,
      error: 'Unsupported file format. Please choose JPG, PNG, WebP, HEIC, MP4, MOV, or WebM.',
    };
  }

  if (asset.fileSize && asset.fileSize > MAX_MEDIA_SIZE_BYTES) {
    return {
      asset: null,
      error: 'File exceeds the 25 MB upload limit. Please select a smaller photo or video.',
    };
  }

  return { asset, error: null };
}

/**
 * Reads an image/video URI into an ArrayBuffer for reliable Supabase Storage uploads
 * across React Native iOS, Android, and Web.
 */
async function readUriAsArrayBuffer(uri: string): Promise<{ buffer: ArrayBuffer; byteLength: number }> {
  const response = await fetch(uri);
  const blob = await response.blob();
  if (blob.size > MAX_MEDIA_SIZE_BYTES) {
    throw new Error('File exceeds the 25 MB upload limit.');
  }
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file bytes.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsArrayBuffer(blob);
  });
  return { buffer, byteLength: buffer.byteLength };
}

export async function createSignedMediaUrl(pathOrUrl: string | null | undefined): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const { data, error } = await supabase.storage
    .from(MEMORIAL_BUCKET)
    .createSignedUrl(pathOrUrl, SIGNED_URL_EXPIRY_SECONDS);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function uploadProfilePhoto(
  deceasedId: string,
  asset: ImagePicker.ImagePickerAsset
): Promise<{ path: string | null; signedUrl: string | null; error: string | null }> {
  try {
    const mime = inferMimeType(asset);
    if (!ALLOWED_IMAGE_MIME.includes(mime)) {
      return { path: null, signedUrl: null, error: 'Profile photograph must be an image file.' };
    }
    const { buffer } = await readUriAsArrayBuffer(asset.uri);
    const ext = extensionForMime(mime);
    const objectPath = `${deceasedId}/profile-${Crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(MEMORIAL_BUCKET)
      .upload(objectPath, buffer, {
        contentType: mime,
        upsert: false,
      });

    if (uploadError) {
      return { path: null, signedUrl: null, error: uploadError.message };
    }

    const signedUrl = await createSignedMediaUrl(objectPath);
    return { path: objectPath, signedUrl, error: null };
  } catch (err) {
    return {
      path: null,
      signedUrl: null,
      error: err instanceof Error ? err.message : 'Profile photo upload failed.',
    };
  }
}

export async function uploadMemorialMedia(
  deceasedId: string,
  asset: ImagePicker.ImagePickerAsset,
  caption: string,
  uploadedBy: string,
  options?: {
    description?: string;
    memoryDate?: string | null;
    status?: ContributionStatus;
  }
): Promise<{ item: MemorialMediaItem | null; error: string | null }> {
  try {
    const mime = inferMimeType(asset);
    if (!ALLOWED_MIME.has(mime)) {
      return { item: null, error: 'Unsupported media format.' };
    }
    const mediaType: MediaType = ALLOWED_VIDEO_MIME.includes(mime) ? 'video' : 'photo';
    const { buffer, byteLength } = await readUriAsArrayBuffer(asset.uri);
    const ext = extensionForMime(mime);
    const objectPath = `${deceasedId}/${Crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(MEMORIAL_BUCKET)
      .upload(objectPath, buffer, {
        contentType: mime,
        upsert: false,
      });

    if (uploadError) {
      return { item: null, error: uploadError.message };
    }

    const { data, error: dbError } = await supabase
      .from('memorial_media')
      .insert({
        deceased_id: deceasedId,
        media_type: mediaType,
        file_url: objectPath,
        caption: caption.trim() || null,
        description: options?.description?.trim() || null,
        memory_date: options?.memoryDate || null,
        status: options?.status ?? 'approved',
        uploaded_by: uploadedBy,
        mime_type: mime,
        file_size: byteLength,
      })
      .select(
        'id, deceased_id, media_type, file_url, caption, description, memory_date, status, reviewed_by, reviewed_at, uploaded_by, mime_type, file_size, created_at'
      )
      .single();

    if (dbError || !data) {
      // Clean up orphaned storage object
      await supabase.storage.from(MEMORIAL_BUCKET).remove([objectPath]);
      return { item: null, error: dbError?.message ?? 'Failed to save media record.' };
    }

    const signedUrl = await createSignedMediaUrl(objectPath);
    return { item: { ...(data as MemorialMediaItem), signed_url: signedUrl }, error: null };
  } catch (err) {
    return {
      item: null,
      error: err instanceof Error ? err.message : 'Media upload failed.',
    };
  }
}

export async function submitWrittenMemory(params: {
  deceasedId: string;
  title: string;
  description: string;
  memoryDate: string | null;
  uploadedBy: string;
  status: ContributionStatus;
}): Promise<{ item: MemorialMediaItem | null; error: string | null }> {
  if (!params.title.trim()) {
    return { item: null, error: 'Please enter a title or caption for this memory.' };
  }
  if (!params.description.trim()) {
    return { item: null, error: 'Please write your memory description.' };
  }

  const { data, error } = await supabase
    .from('memorial_media')
    .insert({
      deceased_id: params.deceasedId,
      media_type: 'story',
      file_url: null,
      caption: params.title.trim(),
      description: params.description.trim(),
      memory_date: params.memoryDate || null,
      status: params.status,
      uploaded_by: params.uploadedBy,
    })
    .select(
      'id, deceased_id, media_type, file_url, caption, description, memory_date, status, reviewed_by, reviewed_at, uploaded_by, mime_type, file_size, created_at'
    )
    .single();

  return { item: (data as MemorialMediaItem) ?? null, error: error?.message ?? null };
}

export async function updateMemoryDetails(
  mediaId: string,
  updates: {
    caption: string;
    description: string;
    memory_date: string | null;
  }
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('memorial_media')
    .update({
      caption: updates.caption.trim() || null,
      description: updates.description.trim() || null,
      memory_date: updates.memory_date || null,
    })
    .eq('id', mediaId);
  return { error: error?.message ?? null };
}

export async function reviewContribution(
  mediaId: string,
  status: 'approved' | 'rejected',
  reviewerId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('memorial_media')
    .update({
      status,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', mediaId);
  return { error: error?.message ?? null };
}

export async function deleteMemorialMedia(item: MemorialMediaItem): Promise<{ error: string | null }> {
  const { error: dbError } = await supabase.from('memorial_media').delete().eq('id', item.id);
  if (dbError) {
    return { error: dbError.message };
  }
  if (item.file_url && !/^https?:\/\//i.test(item.file_url)) {
    await supabase.storage.from(MEMORIAL_BUCKET).remove([item.file_url]);
  }
  return { error: null };
}

export async function attachSignedUrls(items: MemorialMediaItem[]): Promise<MemorialMediaItem[]> {
  return Promise.all(
    items.map(async (item) => ({
      ...item,
      signed_url: item.file_url ? await createSignedMediaUrl(item.file_url) : null,
    }))
  );
}
