import { ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { useAbout } from '../hooks/useAbout';
import { api } from '../lib/api';
import EditableText, { useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function About() {
  const { about } = useAbout();
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [busy, setBusy] = useState(false);
  const save = (k) => (v) => site?.saveAboutPatch({ [k]: v });

  const showEyebrow = useElementVisible('about.eyebrow', { value: about.eyebrow, fallback: 'داستان ما' });
  const showH1 = useElementVisible('about.headline1', { value: about.headline1, fallback: 'ما فقط تابلو' });
  const showH2 = useElementVisible('about.headline2', { value: about.headline2, fallback: 'نمی‌سازیم.' });
  const showDesc = useElementVisible('about.description', { value: about.description, fallback: 'کمک می‌کنیم برند شما دیده و به یاد سپرده شود.' });
  const showImgPh = useElementVisible('about.imagePlaceholder', { textKey: 'about.imagePlaceholder', fallback: 'تصویر کارگاه / نمونه‌کار شاخص' });

  const uploadImg = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    try {
      const j = await api.uploadImage(file, { thumb: false });
      await site?.saveAboutPatch({ image: j.image_url || j.url });
      site?.notify?.('تصویر ذخیره شد');
    } catch {
      site?.notify?.('خطا در آپلود تصویر');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="about" data-live-section="about" className="relative grid md:grid-cols-2 gap-6 items-center">
      <div>
        {showEyebrow && (
          <p className="mut text-sm mb-1">
            <EditableText elementId="about.eyebrow" section="about" label="عنوان کوچک درباره ما" value={about.eyebrow} fallback="داستان ما" placeholder="عنوان کوچک" onSave={save('eyebrow')} />
          </p>
        )}
        {(showH1 || showH2) && (
          <h2 className="text-3xl font-black leading-[1.6] mb-3">
            {showH1 && <EditableText elementId="about.headline1" section="about" label="تیتر اول درباره ما" value={about.headline1} fallback="ما فقط تابلو" placeholder="تیتر خط اول" onSave={save('headline1')} />}
            {showH1 && showH2 && <br />}
            {showH2 && <EditableText elementId="about.headline2" section="about" label="تیتر دوم درباره ما" value={about.headline2} fallback="نمی‌سازیم." placeholder="تیتر خط دوم" onSave={save('headline2')} style={{ color: 'var(--acc)' }} />}
          </h2>
        )}
        {showDesc && (
          <p className="mut leading-8">
            <EditableText elementId="about.description" section="about" label="توضیحات درباره ما" value={about.description} fallback="کمک می‌کنیم برند شما دیده و به یاد سپرده شود." placeholder="توضیحات درباره ما" multiline onSave={save('description')} />
          </p>
        )}
      </div>
      <div className="card overflow-hidden relative">
        {about.image
          ? <img src={about.image} alt={about.headline1 || about.headline2 ? `کارگاه تابلوسازی ملکی در دزفول — ${[about.headline1, about.headline2].filter(Boolean).join(' ')}` : 'کارگاه و نمونه کار تابلوسازی ملکی در دزفول'} width="640" height="288" loading="lazy" decoding="async" className="w-full h-72 object-cover" />
          : (
            <div className="h-72 grid place-items-center mut px-4 text-center">
              {showImgPh && <EditableText textKey="about.imagePlaceholder" section="about" label="متن جایگزین تصویر" fallback="تصویر کارگاه / نمونه‌کار شاخص" />}
            </div>
          )}
        {editMode && (
          <div className="p-2.5 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs bg-[var(--card)]">
            <label className="btn-ghost !min-h-[36px] !py-1.5 !px-3 cursor-pointer">
              <ImagePlus size={14} />
              <span>{busy ? 'در حال آپلود…' : (about.image ? 'تغییر تصویر' : 'آپلود تصویر')}</span>
              <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={uploadImg} disabled={busy} />
            </label>
            {about.image && (
              <button
                type="button"
                className="btn-ghost !min-h-[36px] !py-1.5 !px-3"
                disabled={busy}
                onClick={() => site?.saveAboutPatch({ image: '' })}
              >
                <Trash2 size={14} />
                <span>حذف تصویر</span>
              </button>
            )}
          </div>
        )}
      </div>
      <LiveCustomLayer sectionId="about" />
    </section>
  );
}
