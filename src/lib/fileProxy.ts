import { getApiBaseUrl, getStoredAuthToken } from '@/lib/api';

function resolveMimeType(name?: string, mime?: string, fallbackType?: string): string | undefined {
  if (mime && mime !== 'application/octet-stream') return mime;
  if (/\.pdf$/i.test(name || '')) return 'application/pdf';
  if (/\.docx$/i.test(name || '')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (/\.doc$/i.test(name || '')) return 'application/msword';
  if (/\.xlsx$/i.test(name || '')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (/\.xls$/i.test(name || '')) return 'application/vnd.ms-excel';
  if (/\.csv$/i.test(name || '')) return 'text/csv';
  if (/\.txt$/i.test(name || '')) return 'text/plain';
  return fallbackType && fallbackType !== 'application/octet-stream' ? fallbackType : undefined;
}

export function getProxiedFileUrl(
  url: string,
  name: string,
  mime?: string,
  disposition: 'inline' | 'attachment' = 'inline'
): string {
  if (!url) return url;
  if (url.includes('res.cloudinary.com')) {
    const params = new URLSearchParams({
      url,
      name: name || 'document',
      disposition,
    });
    if (mime) params.set('mime', mime);
    return `${getApiBaseUrl()}/uploads/proxy?${params.toString()}`;
  }
  return url;
}

async function fetchProxiedBlobUrl(
  url: string,
  name: string,
  mime?: string,
  disposition: 'inline' | 'attachment' = 'inline'
): Promise<string> {
  if (!url.includes('res.cloudinary.com')) return url;

  const targetUrl = getProxiedFileUrl(url, name, mime, disposition);
  const token = getStoredAuthToken();
  const res = await fetch(targetUrl, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Unable to open file (${res.status})`);
  }
  const rawBlob = await res.blob();
  const resolvedMime = resolveMimeType(name, mime, rawBlob.type);
  const typedBlob =
    resolvedMime && rawBlob.type !== resolvedMime
      ? new Blob([rawBlob], { type: resolvedMime })
      : rawBlob;
  return URL.createObjectURL(typedBlob);
}

export async function openProxiedDocument(url: string, name: string, mime?: string): Promise<void> {
  if (!url) return;
  if (!url.includes('res.cloudinary.com')) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  const win = window.open('', '_blank');
  try {
    const objectUrl = await fetchProxiedBlobUrl(url, name, mime, 'inline');
    if (win) {
      win.location.href = objectUrl;
    } else {
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    }
  } catch (err) {
    if (win) win.close();
    throw err;
  }
}

export async function downloadProxiedDocument(url: string, name: string, mime?: string): Promise<void> {
  if (!url) return;
  const objectUrl = await fetchProxiedBlobUrl(url, name, mime, 'attachment');
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = name || 'document';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (objectUrl.startsWith('blob:')) {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  }
}
