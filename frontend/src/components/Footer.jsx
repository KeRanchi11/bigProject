import { Instagram, Link2, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { useFooter } from '../hooks/useFooter';
import EditableText, { EditSafe } from './ui/EditableText';

export default function Footer({ content, onAdmin, onHome, isAdminPage }) {
  const { info } = useFooter();
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [showLinks, setShowLinks] = useState(false);
  const year = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date());
  const instaHref = info.insta_link
    || (info.insta_label ? 'https://instagram.com/' + info.insta_label.replace(/^@/, '') : null);

  const saveFooter = (k) => (v) => site?.saveFooterPatch({ [k]: v });

  return (
    <footer className="wrap foot">
      <div className="card px-5 py-5">
        {(info.phone || instaHref || info.address || editMode) && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-sm">
            <span className="inline-flex flex-wrap items-center gap-x-5 gap-y-2">
              {(info.phone || editMode) && (
                info.phone_link && !editMode
                  ? <a href={info.phone_link} className="inline-flex items-center gap-2"><Phone size={16} className="shrink-0" style={{ color: 'var(--acc)' }} /><span>{info.phone}</span></a>
                  : <span className="inline-flex items-center gap-2"><Phone size={16} className="shrink-0" style={{ color: 'var(--acc)' }} /><EditableText value={info.phone} placeholder="افزودن شماره تماس" onSave={saveFooter('phone')} /></span>
              )}
              {(instaHref || editMode) && (
                instaHref && !editMode
                  ? <a href={instaHref} target="_blank" rel="noreferrer" aria-label="اینستاگرام" className="inline-flex items-center gap-2"><Instagram size={18} style={{ color: 'var(--acc)' }} />{info.insta_label ? <span>{info.insta_label}</span> : null}</a>
                  : <span className="inline-flex items-center gap-2"><Instagram size={18} style={{ color: 'var(--acc)' }} /><EditableText value={info.insta_label} placeholder="آیدی اینستاگرام" onSave={saveFooter('insta_label')} /></span>
              )}
              {(info.address || editMode) && (
                info.map_link && !editMode
                  ? <a href={info.map_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2"><MapPin size={16} className="shrink-0" style={{ color: 'var(--acc)' }} /><span>{info.address}</span></a>
                  : <span className="inline-flex items-center gap-2"><MapPin size={16} className="shrink-0" style={{ color: 'var(--acc)' }} /><EditableText value={info.address} placeholder="افزودن آدرس کارگاه" onSave={saveFooter('address')} /></span>
              )}
            </span>
            {editMode && (
              <button type="button" onClick={() => setShowLinks((s) => !s)} className="text-xs mut hover:text-[var(--ink)] inline-flex items-center gap-1">
                <Link2 size={13} />
                <span>{showLinks ? 'بستن لینک‌ها' : 'ویرایش لینک‌های فوتر'}</span>
              </button>
            )}
          </div>
        )}

        {editMode && showLinks && (
          <div className="mt-3 p-2.5 rounded-xl border border-[var(--line)] grid sm:grid-cols-3 gap-2 text-xs bg-[var(--bg)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mut shrink-0">تلفن:</span>
              <EditableText value={info.phone_link} placeholder="989121234567" onSave={saveFooter('phone_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mut shrink-0">اینستاگرام:</span>
              <EditableText value={info.insta_link} placeholder="https://instagram.com/..." onSave={saveFooter('insta_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mut shrink-0">نقشه:</span>
              <EditableText value={info.map_link} placeholder="https://maps.google.com/..." onSave={saveFooter('map_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
          </div>
        )}

        <div className="border-t my-4" style={{ borderColor: 'var(--line)' }} />
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-sm">
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            {(content.slogan || editMode) && (
              <EditableText
                value={content.slogan || ''}
                placeholder="افزودن شعار برند"
                onSave={(v) => site?.saveContentField('slogan', v)}
                className="font-bold"
              />
            )}
            <EditableText
              value={content.copyright}
              fallback={'© ' + year + ' تابلوسازی ملکی'}
              placeholder="متن کپی‌رایت"
              onSave={(v) => site?.saveContentField('copyright', v)}
              className="mut"
            />
          </span>
          <span className="inline-flex items-center gap-3 shrink-0">
            {content.logoUrl
              ? <img src={content.logoUrl} alt={content.brandName} className="h-8 w-auto max-w-[160px] object-contain" />
              : null}
            {(content.brandName || editMode) && (
              <b className="whitespace-nowrap">
                <EditableText
                  value={content.brandName || ''}
                  placeholder="نام برند"
                  onSave={(v) => site?.saveContentField('brandName', v)}
                />
              </b>
            )}
            {isAdminPage
              ? <EditSafe type="button" className="btn-ghost !py-1.5 !px-3 text-xs shrink-0" onClick={onHome}><EditableText textKey="footer.viewSiteBtn" fallback="مشاهده وبسایت" /></EditSafe>
              : <EditSafe type="button" className="btn-ghost !py-1.5 !px-3 text-xs shrink-0" onClick={onAdmin}><EditableText textKey="footer.adminBtn" fallback="ورود مدیر" /></EditSafe>}
          </span>
        </div>
      </div>
    </footer>
  );
}
