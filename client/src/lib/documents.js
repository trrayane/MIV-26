const OFFICE = /\.(docx?|pptx?|ppsx?|xlsx?)$/i;

/**
 * How a resource opens: { type: 'pdf' | 'embed', src, download } inside the page,
 * { type: 'download', src } for archives, null for other websites (most refuse to be embedded).
 */
export function openMode(url) {
  if (!url) return null;
  if (url.startsWith('/files/')) return /\.pdf(\?|$)/i.test(url) ? { type: 'pdf', src: url, download: url } : null;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const { hostname, pathname } = parsed;

  if (hostname.endsWith('.public.blob.vercel-storage.com')) {
    // Browsers ignore <a download> across sites: this parameter makes the storage send an attachment.
    const file = new URL(url);
    file.searchParams.set('download', '1');
    const download = file.href;
    if (/\.pdf$/i.test(pathname)) return { type: 'pdf', src: url, download };
    if (OFFICE.test(pathname)) {
      return { type: 'embed', src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`, download };
    }
    return { type: 'download', src: download };
  }

  if (hostname === 'drive.google.com') {
    const [, kind, id] = pathname.match(/\/(file\/d|folders)\/([\w-]+)/) ?? [];
    if (kind === 'folders') return { type: 'embed', src: `https://drive.google.com/embeddedfolderview?id=${id}#list` };
    if (id) {
      return {
        type: 'embed',
        src: `https://drive.google.com/file/d/${id}/preview`,
        download: `https://drive.google.com/uc?export=download&id=${id}`,
      };
    }
  }
  return null;
}
