import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { useFooter } from '../hooks/useFooter';
import EditableIcon from './ui/EditableIcon';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function Footer({ content, onAdmin, onHome, isAdminPage }) {
  const { info } = useFooter();
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [showLinks, setShowLinks] = useState(false);
  const year = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date());
  const instaHref = info.insta_link
    || (info.insta_label ? 'https://instagram.com/' + info.insta_label.replace(/^@/, '') : null);

  const saveFooter = (k) => (v) => site?.saveFooterPatch({ [k]: v });

  const showPhoneIcon = !site?.isElementDeleted('icon.footer.phone');
  const showPhoneText = useElementVisible('footer.phone', { value: info.phone });
  const showPhoneBlock = (Boolean(info.phone) || editMode) && (showPhoneIcon || showPhoneText);

  const showInstaIcon = !site?.isElementDeleted('icon.footer.instagram');
  const showInstaText = useElementVisible('footer.insta_label', { value: info.insta_label });
  const showInstaBlock = (Boolean(instaHref) || editMode) && (showInstaIcon || showInstaText);

  const showAddressIcon = !site?.isElementDeleted('icon.footer.address');
  const showAddressText = useElementVisible('footer.address', { value: info.address });
  const showAddressBlock = (Boolean(info.address) || editMode) && (showAddressIcon || showAddressText);

  const showSlogan = !site?.isElementDeleted('footer.slogan') && Boolean(content.slogan || editMode);
  const showCopyright = useElementVisible('footer.copyright', { value: content.copyright, fallback: '© ' + year + ' تابلوسازی ملکی' });
  const showBrand = !site?.isElementDeleted('footer.brandName') && Boolean(content.brandName || editMode);
  const showAdminBtn = useElementVisible(isAdminPage ? 'footer.viewSiteBtn' : 'footer.adminBtn', {
    textKey: isAdminPage ? 'footer.viewSiteBtn' : 'footer.adminBtn',
    fallback: isAdminPage ? 'مشاهده وبسایت' : 'ورود مدیر',
  });

  return (
    <footer data-live-section="footer" className="relative wrap foot">
      <div className="card px-5 py-5">
        {(showPhoneBlock || showInstaBlock || showAddressBlock || editMode) && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-sm">
            <span className="inline-flex flex-wrap items-center gap-x-5 gap-y-2">
              {showPhoneBlock && (
                info.phone_link && !editMode
                  ? (
                    <a href={info.phone_link} aria-label={info.phone ? `تماس تلفنی با ${info.phone}` : 'تماس تلفنی با تابلوسازی ملکی'} className="inline-flex items-center gap-2">
                      {showPhoneIcon && <EditableIcon elementId="icon.footer.phone" defaultIcon="Phone" size={16} className="shrink-0" style={{ color: 'var(--acc)' }} section="footer" label="آیکون تلفن فوتر" />}
                      {showPhoneText && <span>{info.phone}</span>}
                    </a>
                  )
                  : (
                    <span className="inline-flex items-center gap-2">
                      {showPhoneIcon && <EditableIcon elementId="icon.footer.phone" defaultIcon="Phone" size={16} className="shrink-0" style={{ color: 'var(--acc)' }} section="footer" label="آیکون تلفن فوتر" />}
                      {showPhoneText && <EditableText elementId="footer.phone" section="footer" label="شماره تماس فوتر" value={info.phone} placeholder="افزودن شماره تماس" onSave={saveFooter('phone')} />}
                    </span>
                  )
              )}
              {showInstaBlock && (
                instaHref && !editMode
                  ? (
                    <a href={instaHref} target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام" className="inline-flex items-center gap-2">
                      {showInstaIcon && <EditableIcon elementId="icon.footer.instagram" defaultIcon="Instagram" size={18} style={{ color: 'var(--acc)' }} section="footer" label="آیکون اینستاگرام فوتر" />}
                      {showInstaText && info.insta_label ? <span>{info.insta_label}</span> : null}
                    </a>
                  )
                  : (
                    <span className="inline-flex items-center gap-2">
                      {showInstaIcon && <EditableIcon elementId="icon.footer.instagram" defaultIcon="Instagram" size={18} style={{ color: 'var(--acc)' }} section="footer" label="آیکون اینستاگرام فوتر" />}
                      {showInstaText && <EditableText elementId="footer.insta_label" section="footer" label="آیدی اینستاگرام فوتر" value={info.insta_label} placeholder="آیدی اینستاگرام" onSave={saveFooter('insta_label')} />}
                    </span>
                  )
              )}
              {showAddressBlock && (
                info.map_link && !editMode
                  ? (
                    <a href={info.map_link} target="_blank" rel="noopener noreferrer" aria-label={info.address ? `مشاهده موقعیت کارگاه روی نقشه: ${info.address}` : 'مشاهده موقعیت کارگاه روی نقشه'} className="inline-flex items-center gap-2">
                      {showAddressIcon && <EditableIcon elementId="icon.footer.address" defaultIcon="MapPin" size={16} className="shrink-0" style={{ color: 'var(--acc)' }} section="footer" label="آیکون آدرس فوتر" />}
                      {showAddressText && <span>{info.address}</span>}
                    </a>
                  )
                  : (
                    <span className="inline-flex items-center gap-2">
                      {showAddressIcon && <EditableIcon elementId="icon.footer.address" defaultIcon="MapPin" size={16} className="shrink-0" style={{ color: 'var(--acc)' }} section="footer" label="آیکون آدرس فوتر" />}
                      {showAddressText && <EditableText elementId="footer.address" section="footer" label="آدرس فوتر" value={info.address} placeholder="افزودن آدرس کارگاه" onSave={saveFooter('address')} />}
                    </span>
                  )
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
              <EditableText elementId="footer.phone_link" section="footer" value={info.phone_link} placeholder="989121234567" onSave={saveFooter('phone_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mut shrink-0">اینستاگرام:</span>
              <EditableText elementId="footer.insta_link" section="footer" value={info.insta_link} placeholder="https://instagram.com/..." onSave={saveFooter('insta_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="mut shrink-0">نقشه:</span>
              <EditableText elementId="footer.map_link" section="footer" value={info.map_link} placeholder="https://maps.google.com/..." onSave={saveFooter('map_link')} className="px-1.5 py-0.5 truncate" style={{ direction: 'ltr' }} />
            </div>
          </div>
        )}

        <div className="border-t my-4" style={{ borderColor: 'var(--line)' }} />
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-sm">
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            {showSlogan && (
              <EditableText
                elementId="footer.slogan"
                section="footer"
                label="شعار فوتر"
                value={content.slogan || ''}
                placeholder="افزودن شعار برند"
                onSave={(v) => site?.saveContentField('slogan', v)}
                className="font-bold"
              />
            )}
            {showCopyright && (
              <EditableText
                elementId="footer.copyright"
                section="footer"
                label="کپی‌رایت فوتر"
                value={content.copyright}
                fallback={'© ' + year + ' تابلوسازی ملکی'}
                placeholder="متن کپی‌رایت"
                onSave={(v) => site?.saveContentField('copyright', v)}
                className="mut"
              />
            )}
          </span>
          <span className="inline-flex items-center gap-3 shrink-0">
            {content.logoUrl
              ? <img src={content.logoUrl} alt={content.brandName ? `لوگوی ${content.brandName}` : 'لوگوی تابلوسازی ملکی'} width="32" height="32" loading="lazy" decoding="async" className="h-8 w-auto max-w-[160px] object-contain" />
              : null}
            {showBrand && (
              <b className="whitespace-nowrap">
                <EditableText
                  elementId="footer.brandName"
                  section="footer"
                  label="نام برند در فوتر"
                  value={content.brandName || ''}
                  placeholder="نام برند"
                  onSave={(v) => site?.saveContentField('brandName', v)}
                />
              </b>
            )}
            {showAdminBtn && (
              isAdminPage
                ? <EditSafe type="button" className="btn-ghost !py-1.5 !px-3 text-xs shrink-0" onClick={onHome}><EditableText textKey="footer.viewSiteBtn" section="footer" label="دکمه مشاهده وبسایت" fallback="مشاهده وبسایت" /></EditSafe>
                : <EditSafe type="button" className="btn-ghost !py-1.5 !px-3 text-xs shrink-0" onClick={onAdmin}><EditableText textKey="footer.adminBtn" section="footer" label="دکمه ورود مدیر" fallback="ورود مدیر" /></EditSafe>
            )}
          </span>
        </div>
      </div>
      <LiveCustomLayer sectionId="footer" />
    </footer>
  );
}
