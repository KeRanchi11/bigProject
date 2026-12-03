import { useEffect, useMemo, useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function FontPreview({ content, onBack }) {
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const defaultSample = site ? site.t('fonts.defaultSample', 'تابلوسازی ملکی') : 'تابلوسازی ملکی';
  const textPh = site ? site.t('fonts.textPlaceholder', 'متن تابلو… همین متن با همه فونت‌ها نمایش داده می‌شود') : 'متن تابلو… همین متن با همه فونت‌ها نمایش داده می‌شود';
  const searchPh = site ? site.t('fonts.searchPlaceholder', 'جست‌وجوی فونت…') : 'جست‌وجوی فونت…';
  const showBackBtn = useElementVisible('fonts.backBtn', { textKey: 'fonts.backBtn', fallback: '→ بازگشت' });

  const fonts = Array.isArray(content.signFonts) && content.signFonts.length
    ? content.signFonts
    : [{ name: 'Vazirmatn', family: 'Vazirmatn', googleUrl: 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700;900&display=swap', fileUrl: '' }];
  const [text, setText] = useState(defaultSample);
  const [size, setSize] = useState(44);
  const [color, setColor] = useState('#ffb03c');
  const [glow, setGlow] = useState(true);
  const [fq, setFq] = useState('');

  useEffect(() => {
    setText(defaultSample);
  }, [defaultSample]);

  const css = useMemo(() => fonts.map((f) => {
    if (!f.fileUrl) return '';
    const fmt = String(f.fileUrl).toLowerCase().endsWith('.otf') ? 'opentype' : 'truetype';
    return "@font-face{font-family:'" + f.family + "';src:url('" + f.fileUrl + "') format('" + fmt + "');font-display:swap}";
  }).join('\n'), [fonts]);

  const shown = fq.trim()
    ? fonts.filter((f) => String(f.name || '').includes(fq.trim()))
    : fonts;

  return (
    <section data-live-section="fonts" className="relative wrap page">
      {showBackBtn && (
        <EditSafe type="button" className="btn-ghost mb-4" onClick={onBack}>
          <EditableText textKey="fonts.backBtn" section="fonts" fallback="→ بازگشت" />
        </EditSafe>
      )}
      <div className="card card-pad mb-4 grid md:grid-cols-4 gap-3">
        <input className="inp md:col-span-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={textPh} />
        <input className="inp" value={fq} onChange={(e) => setFq(e.target.value)} placeholder={searchPh} />
        <EditSafe as="label" editAs="div" className="text-sm mut flex items-center gap-2">
          <EditableText textKey="fonts.sizeLabel" section="fonts" fallback="اندازه" />
          <input type="range" min={20} max={110} value={size} onChange={(e) => setSize(+e.target.value)} className="grow" />
          {size}
        </EditSafe>
        <div className="flex items-center gap-2 text-sm">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="رنگ" />
          <EditSafe as="label" editAs="div" className="mut flex items-center gap-1.5">
            <input type="checkbox" checked={glow} onChange={(e) => setGlow(e.target.checked)} />
            <EditableText textKey="fonts.glowLabel" section="fonts" fallback="درخشش نئون" />
          </EditSafe>
        </div>
        {editMode && (
          <div className="md:col-span-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] mut pt-1 border-t border-[var(--line)]">
            <span>متن پیش‌فرض: <EditableText textKey="fonts.defaultSample" section="fonts" fallback="تابلوسازی ملکی" /></span>
            <span>راهنمای متن: <EditableText textKey="fonts.textPlaceholder" section="fonts" fallback="متن تابلو… همین متن با همه فونت‌ها نمایش داده می‌شود" /></span>
            <span>راهنمای جست‌وجو: <EditableText textKey="fonts.searchPlaceholder" section="fonts" fallback="جست‌وجوی فونت…" /></span>
          </div>
        )}
      </div>
      <p className="mut text-sm mb-3">
        <EditableText textKey="fonts.countPrefix" section="fonts" fallback="مقایسه زنده در" /> {shown.length} <EditableText textKey="fonts.countSuffix" section="fonts" fallback="فونت" />
      </p>
      <style>{css}</style>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((f) => (
          <div key={f.family || f.name} className="card card-pad text-center overflow-hidden flex flex-col min-h-[220px]">
            <p className="mut text-xs mb-2 shrink-0">{f.name}</p>
            <p
              className="neon-demo break-words grow grid place-items-center py-2"
              style={{
                fontFamily: "'" + (f.family || 'Vazirmatn') + "', Vazirmatn, Tahoma, sans-serif",
                fontSize: size,
                color,
                textShadow: glow ? '0 0 14px ' + color + '88, 0 0 44px ' + color + '55' : 'none'
              }}
            >
              {text || '…'}
            </p>
            {!f.fileUrl && f.googleUrl && <link rel="stylesheet" href={f.googleUrl} media="print" onLoad={(e) => { e.currentTarget.media = 'all'; }} />}
          </div>
        ))}
      </div>
      {shown.length === 0 && (
        <div className="card card-pad mut text-sm text-center">
          <EditableText textKey="fonts.empty" section="fonts" fallback="فونتی با این نام پیدا نشد." />
        </div>
      )}
      <LiveCustomLayer sectionId="fonts" />
    </section>
  );
}
