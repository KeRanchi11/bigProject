// Unique share link helpers (environment-agnostic: works in Vite dev, XAMPP subfolder, and cPanel).

export function getProjectShareCode(project) {
  if (!project) return '';
  return String(project.shareCode || project.share_code || project.id || '').trim();
}

export function getProjectShareUrl(projectOrCode) {
  const code = typeof projectOrCode === 'string'
    ? projectOrCode.trim()
    : getProjectShareCode(projectOrCode);
  if (!code || typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('photo', code);
  return url.toString();
}

export function getPhotoParamFromUrl() {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('photo') || params.get('project') || params.get('id') || '').trim();
}

export function syncPhotoUrl(projectOrCode, mode = 'replace') {
  if (typeof window === 'undefined') return;
  const code = typeof projectOrCode === 'string'
    ? projectOrCode.trim()
    : getProjectShareCode(projectOrCode);
  const url = new URL(window.location.href);
  url.searchParams.delete('project');
  url.searchParams.delete('id');
  if (code) {
    url.searchParams.set('photo', code);
  } else {
    url.searchParams.delete('photo');
  }
  const next = url.toString();
  if (next === window.location.href) return;
  const fn = mode === 'push' ? 'pushState' : 'replaceState';
  window.history[fn](null, '', next);
}

export async function copyText(text) {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fallback below */ }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
