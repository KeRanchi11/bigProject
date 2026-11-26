import { ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { useAbout } from '../hooks/useAbout';
import { api } from '../lib/api';
import EditableText from './ui/EditableText';

export default function About() {
  const { about } = useAbout();
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [busy, setBusy] = useState(false);
  const save = (k) => (v) => site?.saveAboutPatch({ [k]: v });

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
    <section id="about" className="grid md:grid-cols-2 gap-6 items-center">
      <div>
        <p className="mut text-sm mb-1">
          <EditableText value={about.eyebrow} fallback="داستان ما" placeholder="عنوان کوچک" onSave={save('eyebrow')} />
        </p>
        <h2 className="text-3xl font-black leading-[1.6] mb-3">
          <EditableText value={about.headline1} fallback="ما فقط تابلو" placeholder="تیتر خط اول" onSave={save('headline1')} />
          <br />
          <EditableText value={about.headline2} fallback="نمی‌سازیم." placeholder="تیتر خط دوم" onSave={save('headline2')} style={{ color: 'var(--acc)' }} />
        </h2>
        <p className="mut leading-8">
          <EditableText value={about.description} fallback="کمک می‌کنیم برند شما دیده و به یاد سپرده شود." placeholder="توضیحات درباره ما" multiline onSave={save('description')} />
        </p>
      </div>
      <div className="card overflow-hidden relative">
        {about.image
          ? <img src={about.image} alt="درباره ما" loading="lazy" className="w-full h-72 object-cover" />
          : (
            <div className="h-72 grid place-items-center mut px-4 text-center">
              <EditableText textKey="about.imagePlaceholder" fallback="تصویر کارگاه / نمونه‌کار شاخص" />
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
    </section>
  );
}
