import { AlertCircle, Download, Loader2, MessageCircle, Sparkles, Wand2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { api } from '../lib/api';
import EditableText, { EditSafe } from './ui/EditableText';

export default function SignDesigner({
  aiStatus = { enabled: true, configured: false },
  whatsapp = '989121234567',
  notify,
}) {
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e) => { if (e.key === 'Escape') setZoomed(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  const generate = async (e) => {
    e.preventDefault();
    if (editMode || busy) return;
    if (!aiStatus?.configured) {
      notify?.('طراحی هوشمند در حال حاضر در دسترس نیست');
      return;
    }
    const clean = prompt.trim();
    if (clean.length < 3) {
      notify?.('لطفاً توضیح تابلوی مورد نظر خود را بنویسید');
      return;
    }
    setErrorMsg('');
    setResult(null);
    setBusy(true);
    try {
      const res = await api.aiGenerate({ prompt: clean });
      if (!res?.imageUrl) throw new Error('no_image_returned');
      setResult({ imageUrl: res.imageUrl, prompt: clean });
      notify?.('طرح تابلوی شما آماده شد');
    } catch (err) {
      const code = err?.code || '';
      let msg = 'امکان ساخت تصویر در این لحظه وجود نداشت — لطفاً دوباره تلاش کنید';
      if (code === 'ai_daily_limit' || code === 'rate_limited') {
        msg = 'سقف مجاز درخواست طراحی برای امروز تکمیل شده است';
      } else if (code === 'ai_not_configured' || code === 'ai_disabled') {
        msg = 'طراحی هوشمند در حال حاضر فعال نیست';
      } else if (err?.data?.detail) {
        msg = err.data.detail;
      }
      setErrorMsg(msg);
      notify?.(msg);
    } finally {
      setBusy(false);
    }
  };

  const promptPh = site
    ? site.t('aiDesign.promptPlaceholder', 'توضیح دهید چه تابلویی می‌خواهید (نوع تابلو، متن، رنگ نور، سبک و محل نصب)…')
    : 'توضیح دهید چه تابلویی می‌خواهید (نوع تابلو، متن، رنگ نور، سبک و محل نصب)…';

  const whatsappHref = result
    ? 'https://wa.me/' + (whatsapp || '989121234567') + '?text=' + encodeURIComponent(
      'سلام، این طرح تابلوی پیشنهادی را برای ساخت می‌خواهم:\n'
      + result.prompt
      + (typeof window !== 'undefined' ? '\n' + window.location.origin + result.imageUrl : '')
    )
    : '#';

  return (
    <section id="ai-design" className="stack-sm">
      <div className="text-center max-w-2xl mx-auto">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold mb-1" style={{ color: 'var(--acc)' }}>
          <Sparkles size={14} />
          <EditableText textKey="aiDesign.eyebrow" fallback="طراحی هوشمند تابلو" />
        </p>
        <h2 className="text-2xl md:text-3xl font-black leading-[1.5]">
          <EditableText textKey="aiDesign.title" fallback="ایده تابلوی خود را به تصویر بکشید" />
        </h2>
        <p className="mut text-sm md:text-base leading-7 mt-1">
          <EditableText
            textKey="aiDesign.subtitle"
            fallback="هر نوع تابلو، متن و رنگ‌بندی که در ذهن دارید بنویسید تا با الهام از نمونه‌کارهای ما طراحی شود."
            multiline
          />
        </p>
      </div>

      <div className="card pad-lg max-w-3xl mx-auto w-full grid gap-5">
        <form onSubmit={generate} className="grid gap-3">
          <textarea
            className="inp leading-7 text-sm md:text-base"
            rows={3}
            placeholder={promptPh}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={1500}
            aria-label="توضیح طرح تابلو"
          />

          {!aiStatus?.configured && (
            <p className="mut text-xs text-center">طراحی هوشمند در حال حاضر غیرفعال است.</p>
          )}

          <div className="flex justify-center">
            <EditSafe
              type="submit"
              disabled={busy || !aiStatus?.configured}
              className="btn-acc w-full sm:w-auto sm:min-w-[220px] disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
              <span>{busy ? 'در حال طراحی…' : 'طراحی کن'}</span>
            </EditSafe>
          </div>
        </form>

        {busy && (
          <div className="rounded-2xl border border-[var(--line)] min-h-[260px] grid place-items-center p-6 text-center bg-[var(--bg)]">
            <div className="grid place-items-center gap-3">
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--acc)' }} />
              <span className="text-sm font-bold">در حال طراحی تابلوی شما…</span>
            </div>
          </div>
        )}

        {!busy && errorMsg && (
          <div className="rounded-2xl border border-[var(--line)] p-5 text-center grid place-items-center gap-2 bg-[var(--bg)]">
            <AlertCircle size={22} className="text-red-400" />
            <p className="mut text-xs leading-6 break-words max-w-md">{errorMsg}</p>
          </div>
        )}

        {!busy && !errorMsg && result && (
          <div className="grid gap-3">
            <div className="rounded-2xl overflow-hidden border border-[var(--line)] bg-black">
              <img
                src={result.imageUrl}
                alt={result.prompt}
                onClick={() => setZoomed(true)}
                className="w-full max-h-[460px] object-contain cursor-zoom-in mx-auto block"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={result.imageUrl}
                download="tablosazi-design.png"
                className="btn-ghost !min-h-[40px] !py-2 !px-4 text-xs"
              >
                <Download size={15} style={{ color: 'var(--acc)' }} />
                <span>دانلود تصویر</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="btn-acc !min-h-[40px] !py-2 !px-5 text-xs"
              >
                <MessageCircle size={15} />
                <span>سفارش ساخت این طرح</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {zoomed && result && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center p-4"
          style={{ background: 'rgba(0,0,0,.78)' }}
          onClick={() => setZoomed(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="card max-w-4xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="relative bg-black">
              <img src={result.imageUrl} alt={result.prompt} className="w-full max-h-[80vh] object-contain mx-auto block" />
              <button
                type="button"
                onClick={() => setZoomed(false)}
                aria-label="بستن"
                className="absolute top-3 left-3 card !rounded-full p-2"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
