import { Check, Link2, Loader2, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { faNum } from '../lib/pricing';
import { copyText, getProjectShareUrl } from '../lib/share';
import EditableText, { EditSafe } from './ui/EditableText';

export default function Lightbox({ project, loading = false, all, liked, count, onClose, onPrev, onNext, onLike, whatsapp, notify }) {
  const site = useSiteData();
  const showToast = notify || site?.notify;
  const [copied, setCopied] = useState(false);
  const likedText = site ? site.t('lightbox.likedLabel', 'پسندیده شد') : 'پسندیده شد';
  const likeText = site ? site.t('lightbox.likeLabel', 'بپسند') : 'بپسند';
  const orderText = site ? site.t('lightbox.orderBtn', 'سفارش در واتساپ') : 'سفارش در واتساپ';
  const shareUrl = getProjectShareUrl(project);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    setCopied(false);
  }, [project?.id]);

  useEffect(() => {
    if (!project && !loading) return;
    const fn = (e) => {
      if (e.key === 'Escape') onClose();
      if (!project) return;
      if (e.key === 'ArrowLeft') onNext();
      if (e.key === 'ArrowRight') onPrev();
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [project, loading, onClose, onNext, onPrev]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopied(true);
      showToast?.('لینک اختصاصی تصویر کپی شد');
      setTimeout(() => setCopied(false), 2200);
    } else {
      showToast?.('کپی خودکار ممکن نشد — لینک را از نوار آدرس کپی کنید');
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.share({ title: project?.title || 'تابلوسازی ملکی', url: shareUrl });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        handleCopyLink();
      }
    }
  };

  if (!project && loading) {
    return (
      <div className="fixed inset-0 z-[60] grid place-items-center p-4" style={{ background: 'rgba(0,0,0,.65)' }} onClick={onClose} role="dialog" aria-modal="true" aria-label="در حال بارگذاری تصویر">
        <div className="card pad flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
          <Loader2 size={20} className="animate-spin" style={{ color: 'var(--acc)' }} />
          <span className="text-sm font-bold">در حال بارگذاری تصویر…</span>
          <button type="button" onClick={onClose} aria-label="بستن" className="btn-ghost !min-h-0 !p-1.5"><X size={16} /></button>
        </div>
      </div>
    );
  }

  if (!project) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4" style={{ background: 'rgba(0,0,0,.65)' }} onClick={onClose} role="dialog" aria-modal="true">
      <div className="card max-w-3xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="relative">
          <img src={project.image_url || project.image} alt={project.title ? `${project.title} — نمونه کار ${project.category || 'تابلو'} در دزفول` : 'نمونه کار تابلو سازی در دزفول'} width={project.portrait ? 600 : 800} height={project.portrait ? 800 : 600} decoding="async" className="w-full max-h-[60vh] object-contain bg-black" />
          <button onClick={onClose} aria-label="بستن" className="absolute top-3 left-3 card !rounded-full p-2"><X size={18} /></button>
        </div>
        <div className="pad flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold">{project.title}</h3>
            <p className="mut text-sm mt-1">{project.category}{project.location?.address ? ' — ' + project.location.address : ''}</p>
            {Array.isArray(project.tags) && project.tags.length > 0 && (
              <p className="mut text-xs mt-1">{project.tags.join(' • ')}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <EditSafe type="button" className="btn-ghost" onClick={onLike}>
              ❤️ {faNum(count ?? project.likes ?? 0)} <EditableText textKey={liked ? 'lightbox.likedLabel' : 'lightbox.likeLabel'} fallback={liked ? likedText : likeText} />
            </EditSafe>
            <button type="button" className="btn-ghost" onClick={handleCopyLink} aria-label="کپی لینک اختصاصی تصویر">
              {copied ? <Check size={16} style={{ color: 'var(--acc)' }} /> : <Link2 size={16} style={{ color: 'var(--acc)' }} />}
              <span>{copied ? 'کپی شد' : 'کپی لینک'}</span>
            </button>
            {canNativeShare && (
              <button type="button" className="btn-ghost !px-3" onClick={handleNativeShare} aria-label="اشتراک‌گذاری تصویر" title="اشتراک‌گذاری">
                <Share2 size={16} style={{ color: 'var(--acc)' }} />
              </button>
            )}
            <EditSafe as="a" className="btn-acc" target="_blank" rel="noopener noreferrer" aria-label={project.title ? `سفارش و مشاوره ${project.title} در واتساپ` : 'سفارش و مشاوره در واتساپ'} href={'https://wa.me/' + (whatsapp || '989121234567') + '?text=' + encodeURIComponent('سلام، درباره «' + project.title + '» مشاوره می‌خواهم.' + (shareUrl ? '\n' + shareUrl : ''))}>
              <EditableText textKey="lightbox.orderBtn" fallback={orderText} />
            </EditSafe>
          </div>
        </div>
      </div>
    </div>
  );
}
