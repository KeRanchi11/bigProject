import { AlertCircle, Download, Loader2, Lock, MessageCircle, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { api } from '../lib/api';
import { faNum } from '../lib/pricing';
import EditableIcon from './ui/EditableIcon';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

const QUOTA_EXHAUSTED_MSG = 'سهمیه رایگان روزانه شما به پایان رسیده است. اگر می‌خواهید دوباره از این سرویس استفاده کنید، لطفاً فردا برگردید. در صورتی که مایل به طراحی‌های بیشتر هستید، لطفاً با مدیر وب‌سایت تماس بگیرید.';
const MAX_LOCATION_BYTES = 12 * 1024 * 1024;
const ALLOWED_LOCATION_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

function formatFileSizeFa(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${faNum(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
  }
  const mb = bytes / (1024 * 1024);
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(mb)} مگابایت`;
}

function redeemErrorText(err) {
  const c = err?.code || '';
  if (c === 'invalid_code') return 'کد واردشده معتبر نیست';
  if (c === 'code_revoked') return 'این کد توسط مدیر لغو یا غیرفعال شده است';
  if (c === 'code_exhausted') return 'اعتبار این کد به پایان رسیده است';
  if (c === 'code_already_active') return 'این کد هم‌اکنون برای شما فعال است';
  if (c === 'code_already_redeemed') return 'این کد قبلاً توسط کاربر دیگری استفاده شده است';
  if (c === 'rate_limited') return 'تلاش بیش از حد — کمی بعد دوباره امتحان کنید';
  return 'امکان ثبت کد وجود نداشت';
}

export default function SignDesigner({
  aiStatus = { enabled: true, configured: false, freeDailyLimit: 1, freeUsedToday: 0, freeRemaining: 1, codeCredits: 0, totalAvailable: 1, canGenerate: false },
  whatsapp = '989121234567',
  notify,
  onQuotaChanged,
}) {
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const fileInputId = useId();
  const [prompt, setPrompt] = useState('');
  const [locationFile, setLocationFile] = useState(null);
  const [locationPreview, setLocationPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [zoomed, setZoomed] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState(null);

  useEffect(() => {
    if (!locationFile) {
      setLocationPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(locationFile);
    setLocationPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [locationFile]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e) => { if (e.key === 'Escape') setZoomed(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  const isEnabled = !!aiStatus?.enabled;
  const isConfigured = !!aiStatus?.configured;
  const freeRemaining = Number(aiStatus?.freeRemaining ?? 0);
  const codeCredits = Number(aiStatus?.codeCredits ?? 0);
  const totalAvailable = Number(aiStatus?.totalAvailable ?? (freeRemaining + codeCredits));
  const quotaExhausted = isEnabled && isConfigured && totalAvailable <= 0;

  const handleLocationChange = (e) => {
    const file = e.target.files?.[0] || null;
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_LOCATION_BYTES) {
      notify?.('حجم عکس محل نصب نباید بیشتر از ۱۲ مگابایت باشد');
      return;
    }
    if (file.type && !ALLOWED_LOCATION_TYPES.includes(file.type.toLowerCase())) {
      notify?.('فرمت فایل انتخاب‌شده پشتیبانی نمی‌شود (فقط JPG، PNG، WebP)');
      return;
    }
    setLocationFile(file);
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (editMode || redeeming) return;
    const clean = codeInput.trim();
    if (clean.length < 4) {
      notify?.('لطفاً کد اعتبار را وارد کنید');
      return;
    }
    setRedeeming(true);
    setRedeemFeedback(null);
    try {
      const res = await api.aiRedeem(clean);
      setCodeInput('');
      onQuotaChanged?.(res);
      const added = Number(res?.addedCredits ?? 0);
      const msg = added > 0
        ? `کد ثبت شد — ${faNum(added)} اعتبار طراحی به حساب شما اضافه شد`
        : 'کد اعتبار با موفقیت فعال شد';
      setRedeemFeedback({ ok: true, text: msg });
      notify?.(msg);
    } catch (err) {
      const msg = redeemErrorText(err);
      setRedeemFeedback({ ok: false, text: msg });
      notify?.(msg);
    } finally {
      setRedeeming(false);
    }
  };

  const generate = async (e) => {
    e.preventDefault();
    if (editMode || busy) return;
    if (!isEnabled || !isConfigured) {
      notify?.('طراحی هوشمند در حال حاضر در دسترس نیست');
      return;
    }
    if (totalAvailable <= 0) {
      notify?.(QUOTA_EXHAUSTED_MSG);
      return;
    }
    const clean = prompt.trim();
    if (clean.length < 3) {
      notify?.('لطفاً توضیح تابلوی مورد نظر خود را بنویسید');
      return;
    }
    if (locationFile && locationFile.size > MAX_LOCATION_BYTES) {
      notify?.('حجم عکس محل نصب نباید بیشتر از ۱۲ مگابایت باشد');
      return;
    }
    setErrorMsg('');
    setResult(null);
    setBusy(true);
    try {
      const res = await api.aiGenerate({
        prompt: clean,
        ...(locationFile ? { locationImage: locationFile } : {}),
      });
      if (!res?.imageUrl) throw new Error('no_image_returned');
      setResult({ imageUrl: res.imageUrl, prompt: clean });
      onQuotaChanged?.(res.quota || null);
      notify?.('طرح تابلوی شما آماده شد');
    } catch (err) {
      const code = err?.code || '';
      let msg = 'امکان ساخت تصویر در این لحظه وجود نداشت — لطفاً دوباره تلاش کنید';
      if (code === 'ai_daily_quota_exceeded') {
        msg = QUOTA_EXHAUSTED_MSG;
        onQuotaChanged?.(err?.data?.quota || null);
      } else if (code === 'location_too_large') {
        msg = 'حجم عکس محل نصب نباید بیشتر از ۱۲ مگابایت باشد';
      } else if (code === 'location_bad_type' || code === 'location_bad_image' || code === 'location_bad_dimensions') {
        msg = 'تصویر انتخاب‌شده معتبر نیست یا فرمت آن پشتیبانی نمی‌شود';
      } else if (code === 'location_upload_failed') {
        msg = 'خطا در آپلود عکس محل نصب — لطفاً دوباره تلاش کنید';
      } else if (code === 'rate_limited') {
        msg = 'تعداد درخواست‌ها زیاد است — لطفاً چند لحظه صبر کنید';
      } else if (code === 'ai_not_configured' || code === 'ai_disabled') {
        msg = 'طراحی هوشمند در حال حاضر فعال نیست';
        onQuotaChanged?.(null);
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

  const contactAdminHref = 'https://wa.me/' + (whatsapp || '989121234567') + '?text=' + encodeURIComponent(
    'سلام، سهمیه رایگان طراحی هوشمند من تمام شده است و درخواست کد اعتبار اضافه دارم.'
  );

  const showEyebrowIcon = !site?.isElementDeleted('icon.aiDesign.eyebrow');
  const showEyebrowText = useElementVisible('aiDesign.eyebrow', { textKey: 'aiDesign.eyebrow', fallback: 'طراحی هوشمند تابلو' });
  const showTitle = useElementVisible('aiDesign.title', { textKey: 'aiDesign.title', fallback: 'ایده تابلوی خود را به تصویر بکشید' });
  const showSubtitle = useElementVisible('aiDesign.subtitle', { textKey: 'aiDesign.subtitle', fallback: 'هر نوع تابلو، متن و رنگ‌بندی که در ذهن دارید بنویسید تا با الهام از نمونه‌کارهای ما طراحی شود.' });
  const showLocationIcon = !site?.isElementDeleted('icon.aiDesign.location');
  const showSubmitIcon = !site?.isElementDeleted('icon.aiDesign.submit');
  const showSubmitText = useElementVisible('aiDesign.submitBtn', { textKey: 'aiDesign.submitBtn', fallback: 'طراحی کن' });
  const showTicketIcon = !site?.isElementDeleted('icon.aiDesign.ticket');

  return (
    <section id="ai-design" data-live-section="ai-design" className="relative stack-sm">
      {(showEyebrowIcon || showEyebrowText || showTitle || showSubtitle) && (
        <div className="text-center max-w-2xl mx-auto">
          {(showEyebrowIcon || showEyebrowText) && (
            <p className="inline-flex items-center gap-1.5 text-xs font-bold mb-1" style={{ color: 'var(--acc)' }}>
              {showEyebrowIcon && (
                <EditableIcon elementId="icon.aiDesign.eyebrow" defaultIcon="Sparkles" size={14} section="ai-design" label="آیکون طراحی هوشمند" />
              )}
              {showEyebrowText && <EditableText textKey="aiDesign.eyebrow" section="ai-design" label="عنوان کوچک طراحی هوشمند" fallback="طراحی هوشمند تابلو" />}
            </p>
          )}
          {showTitle && (
            <h2 className="text-2xl md:text-3xl font-black leading-[1.5]">
              <EditableText textKey="aiDesign.title" section="ai-design" label="تیتر طراحی هوشمند" fallback="ایده تابلوی خود را به تصویر بکشید" />
            </h2>
          )}
          {showSubtitle && (
            <p className="mut text-sm md:text-base leading-7 mt-1">
              <EditableText
                textKey="aiDesign.subtitle"
                section="ai-design"
                label="زیرتیتر طراحی هوشمند"
                fallback="هر نوع تابلو، متن و رنگ‌بندی که در ذهن دارید بنویسید تا با الهام از نمونه‌کارهای ما طراحی شود."
                multiline
              />
            </p>
          )}
        </div>
      )}

      <div className="card pad-lg max-w-3xl mx-auto w-full grid gap-4">
        {!isEnabled && (
          <div className="rounded-2xl border border-[var(--line)] p-6 text-center grid place-items-center gap-2 bg-[var(--bg)]">
            <Lock size={22} className="mut" />
            <p className="font-bold text-sm">بخش طراحی هوشمند در حال حاضر غیرفعال است.</p>
          </div>
        )}

        {isEnabled && !isConfigured && (
          <div className="rounded-2xl border border-[var(--line)] p-6 text-center grid place-items-center gap-2 bg-[var(--bg)]">
            <Sparkles size={22} className="mut" />
            <p className="mut text-xs">طراحی هوشمند در حال حاضر غیرفعال است.</p>
          </div>
        )}

        {isEnabled && isConfigured && (
          <>
            {!quotaExhausted ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]">
                <span className="mut">سهمیه طراحی در دسترس:</span>
                <span className="font-bold inline-flex items-center gap-2" style={{ color: 'var(--acc)' }}>
                  {codeCredits > 0 ? (
                    <>
                      <span>{faNum(codeCredits)} اعتبار کد</span>
                      {freeRemaining > 0 && <span className="mut font-normal">+ {faNum(freeRemaining)} رایگان امروز</span>}
                    </>
                  ) : (
                    <span>{faNum(freeRemaining)} طرح رایگان امروز</span>
                  )}
                </span>
              </div>
            ) : (
              <div
                className="rounded-xl border p-3.5 text-xs sm:text-sm leading-7 grid gap-2.5 bg-[var(--bg)]"
                style={{ borderColor: 'var(--acc)' }}
                role="status"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle size={18} className="shrink-0 mt-1" style={{ color: 'var(--acc)' }} />
                  <p className="m-0">{QUOTA_EXHAUSTED_MSG}</p>
                </div>
                <div className="flex justify-end">
                  <a
                    href={contactAdminHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="تماس با مدیر وب‌سایت در واتساپ"
                    className="btn-ghost !min-h-[36px] !py-1.5 !px-3.5 text-xs"
                  >
                    <MessageCircle size={14} style={{ color: 'var(--acc)' }} />
                    <span>تماس با مدیر وب‌سایت</span>
                  </a>
                </div>
              </div>
            )}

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

              {/* Optional location photo upload for realistic on-site mockup */}
              <div className="grid gap-2">
                <input
                  id={fileInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="hidden"
                  disabled={busy || editMode}
                  onChange={handleLocationChange}
                />
                {!locationFile ? (
                  <label
                    htmlFor={fileInputId}
                    className={
                      'rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors '
                      + (busy || editMode ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-[var(--acc)]')
                    }
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      {showLocationIcon && (
                        <EditableIcon elementId="icon.aiDesign.location" defaultIcon="ImagePlus" size={16} style={{ color: 'var(--acc)' }} section="ai-design" label="آیکون آپلود عکس محل" />
                      )}
                      <span>آپلود عکس محل نصب تابلو (اختیاری)</span>
                    </span>
                    <span className="mut">حداکثر ۱۲ مگابایت · JPG / PNG / WebP</span>
                  </label>
                ) : (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5 flex items-center gap-3">
                    {locationPreview && (
                      <img
                        src={locationPreview}
                        alt={locationFile.name ? `پیش‌نمایش عکس محل نصب تابلو: ${locationFile.name}` : 'پیش‌نمایش عکس محل نصب تابلو'}
                        width="56"
                        height="56"
                        decoding="async"
                        className="w-14 h-14 rounded-lg object-cover border border-[var(--line)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 grid gap-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <b className="text-xs truncate" dir="ltr">{locationFile.name}</b>
                        <span className="mut text-[11px] shrink-0">{formatFileSizeFa(locationFile.size)}</span>
                      </div>
                      <span className="mut text-[11px] leading-5">
                        نمای ساختمان و محیط این عکس حفظ شده و تابلو روی آن شبیه‌سازی می‌شود.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setLocationFile(null)}
                      aria-label="حذف عکس محل نصب"
                      className="btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs shrink-0"
                    >
                      <Trash2 size={14} />
                      <span className="hidden sm:inline">حذف</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <EditSafe
                  type="submit"
                  disabled={busy || quotaExhausted}
                  className="btn-acc w-full sm:w-auto sm:min-w-[220px] disabled:opacity-55"
                >
                  {busy
                    ? <Loader2 size={18} className="animate-spin" />
                    : (showSubmitIcon && <EditableIcon elementId="icon.aiDesign.submit" defaultIcon="Wand2" size={18} section="ai-design" label="آیکون دکمه طراحی کن" />)}
                  {busy
                    ? <span>در حال طراحی…</span>
                    : (showSubmitText ? <EditableText textKey="aiDesign.submitBtn" section="ai-design" label="متن دکمه طراحی کن" fallback="طراحی کن" /> : null)}
                </EditSafe>
              </div>
            </form>

            {/* Simple inline usage code redemption within the prompt section */}
            <form onSubmit={handleRedeem} className="pt-3 border-t border-[var(--line)] grid gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs mut shrink-0">
                  {showTicketIcon && (
                    <EditableIcon elementId="icon.aiDesign.ticket" defaultIcon="Ticket" size={14} style={{ color: 'var(--acc)' }} section="ai-design" label="آیکون کد اعتبار" />
                  )}
                  <span>کد افزایش اعتبار دارید؟</span>
                </span>
                <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                  <input
                    className="inp !py-2 text-xs sm:text-sm uppercase flex-1 min-w-0"
                    dir="ltr"
                    maxLength={32}
                    placeholder="TM-XXXX-XXXX"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    aria-label="کد افزایش اعتبار"
                  />
                  <EditSafe
                    type="submit"
                    disabled={redeeming || !codeInput.trim()}
                    className="btn-ghost !min-h-[40px] !py-1.5 !px-3.5 text-xs shrink-0 disabled:opacity-50"
                  >
                    {redeeming ? <Loader2 size={14} className="animate-spin" /> : null}
                    <span>{redeeming ? 'در حال بررسی…' : 'اعمال کد'}</span>
                  </EditSafe>
                </div>
              </div>
              {redeemFeedback && (
                <p
                  className="text-xs leading-6 m-0"
                  style={{ color: redeemFeedback.ok ? 'var(--acc)' : '#f87171' }}
                >
                  {redeemFeedback.text}
                </p>
              )}
            </form>
          </>
        )}

        {busy && (
          <div className="rounded-2xl border border-[var(--line)] min-h-[260px] grid place-items-center p-6 text-center bg-[var(--bg)]">
            <div className="grid place-items-center gap-3">
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--acc)' }} />
              <span className="text-sm font-bold">
                {locationFile
                  ? 'در حال شبیه‌سازی تابلو روی عکس محل نصب…'
                  : 'در حال طراحی تابلوی شما…'}
              </span>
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
                alt={result.prompt ? `طرح پیشنهادی تابلو: ${result.prompt}` : 'طرح پیشنهادی تابلو تبلیغاتی'}
                width="768"
                height="460"
                decoding="async"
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
                rel="noopener noreferrer"
                aria-label="سفارش ساخت این طرح تابلو در واتساپ"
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
              <img src={result.imageUrl} alt={result.prompt ? `طرح پیشنهادی تابلو: ${result.prompt}` : 'طرح پیشنهادی تابلو تبلیغاتی'} width="896" height="600" decoding="async" className="w-full max-h-[80vh] object-contain mx-auto block" />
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
      <LiveCustomLayer sectionId="ai-design" />
    </section>
  );
}
