import { getApiBaseUrl, getStoredAuthToken } from '@/lib/api';

function resolveMimeType(name?: string, mime?: string, fallbackType?: string): string | undefined {
  if (/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/i.test(name || '')) return 'text/plain';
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

async function fetchProxiedBlob(
  url: string,
  name: string,
  mime: string | undefined,
  disposition: 'inline' | 'attachment'
): Promise<{ objectUrl: string; resolvedMime: string }> {
  if (!url.includes('res.cloudinary.com')) {
    return { objectUrl: url, resolvedMime: resolveMimeType(name, mime || '', '') || '' };
  }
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
  const resolvedMime = resolveMimeType(name, mime || '', rawBlob.type) || rawBlob.type || '';
  const typedBlob =
    resolvedMime && rawBlob.type !== resolvedMime
      ? new Blob([rawBlob], { type: resolvedMime })
      : rawBlob;
  return { objectUrl: URL.createObjectURL(typedBlob), resolvedMime };
}

function isInlinePreviewableMime(mime: string): boolean {
  const m = (mime || '').toLowerCase();
  return (
    m === 'application/pdf' ||
    m.startsWith('image/') ||
    m.startsWith('text/') ||
    m.startsWith('video/') ||
    m.startsWith('audio/') ||
    m === 'application/json' ||
    m === 'application/javascript'
  );
}

export async function openProxiedDocument(url: string, name: string, mime?: string): Promise<void> {
  if (!url) return;
  if (!url.includes('res.cloudinary.com')) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  const win = window.open('', '_blank');
  if (win) {
    try {
      win.document.write(
        '<!doctype html><html><head><title>Loading document...</title></head><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;"><div style="text-align:center"><div style="font-size:15px;font-weight:600;">Opening document...</div><div style="font-size:12px;opacity:.7;margin-top:6px;">Please wait while the file loads</div></div></body></html>'
      );
      win.document.close();
    } catch {
      // ignore cross-origin write failures
    }
  }
  try {
    const { objectUrl, resolvedMime } = await fetchProxiedBlob(url, name, mime, 'inline');
    if (!isInlinePreviewableMime(resolvedMime)) {
      if (win) win.close();
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = name || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (objectUrl.startsWith('blob:')) {
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      }
      return;
    }
    if (win) {
      win.location.replace(objectUrl);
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
  const { objectUrl } = await fetchProxiedBlob(url, name, mime, 'attachment');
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

export async function fetchProxiedText(url: string, name: string, mime?: string): Promise<string> {
  if (!url) throw new Error('File URL is missing');
  const targetUrl = url.includes('res.cloudinary.com')
    ? getProxiedFileUrl(url, name, mime || 'text/plain', 'inline')
    : url;
  const token = getStoredAuthToken();
  const res = await fetch(targetUrl, {
    credentials: 'include',
    headers: token && url.includes('res.cloudinary.com') ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Unable to load file (${res.status})`);
  }
  return res.text();
}
