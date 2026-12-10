const WIKIMEDIA_HOSTS = new Set([
  'commons.wikimedia.org',
  'thumb.wikimedia.org',
  'upload.wikimedia.org'
]);

function decodeFileName(pathSegment) {
  try {
    return decodeURIComponent(pathSegment).replace(/^\d+px-/, '');
  } catch {
    return null;
  }
}

export function getOptimizedPhotoUrl(value, width = 640) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (!WIKIMEDIA_HOSTS.has(url.hostname)) return url.href;

    if (
      url.hostname === 'commons.wikimedia.org'
      && !url.pathname.includes('/wiki/Special:FilePath/')
    ) return url.href;

    const fileName = decodeFileName(url.pathname.split('/').pop() || '');
    if (!fileName) return url.href;

    const thumbnailWidth = Number.isFinite(width) && width > 0
      ? Math.round(width)
      : 640;
    const thumbnailUrl = new URL('https://commons.wikimedia.org/w/thumb.php');
    thumbnailUrl.searchParams.set('f', fileName);
    thumbnailUrl.searchParams.set('w', String(thumbnailWidth));
    return thumbnailUrl.href;
  } catch {
    return null;
  }
}
