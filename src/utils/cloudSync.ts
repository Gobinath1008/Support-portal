import { upload } from '@vercel/blob/client';

export type PortalBlobPath =
  | 'portal/main-session.json'
  | 'portal/all-support.json'
  | 'portal/escalation-wednesday.json'
  | 'portal/escalation-friday.json'
  | 'portal/support-review.json'
  | 'portal/temp-sol-registry.json'
  | 'portal/reopen-status.json'
  | 'portal/temp-sol-analysis.json'
  | 'portal/target-dates.json'
  | 'portal/support-tat.json';

export interface PortalBlobEntry {
  url: string;
  uploadedAt: string;
  size: number;
}

export async function uploadPortalJson(pathname: PortalBlobPath, data: unknown): Promise<boolean> {
  try {
    const jsonString = JSON.stringify(data);
    const blob = new Blob([jsonString], { type: 'application/json' });
    await upload(pathname, blob, {
      access: 'public',
      handleUploadUrl: '/api/blob-upload',
      contentType: 'application/json',
      multipart: blob.size > 4 * 1024 * 1024,
    });
    return true;
  } catch (err) {
    console.warn(`[CloudSync] Failed to upload ${pathname}:`, err);
    return false;
  }
}

export async function fetchPortalManifest(): Promise<Record<string, PortalBlobEntry> | null> {
  try {
    const res = await fetch(`/api/portal-data?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.ok || !json.files) return null;
    return json.files as Record<string, PortalBlobEntry>;
  } catch {
    return null;
  }
}

export async function fetchPortalJson<T>(url: string): Promise<T | null> {
  try {
    const separator = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${separator}t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
