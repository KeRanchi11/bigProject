import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import EditableIcon from './ui/EditableIcon';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';
import PalettePicker from './ui/PalettePicker';

const NAV_ITEMS = [
  ['gallery', 'nav.gallery', 'نمونه‌کارها'],
  ['ai-design', 'nav.aiDesign', 'طراحی هوشمند'],
  ['about', 'nav.about', 'درباره ما'],
  ['contact', 'nav.contact', 'تماس'],
  ['price', 'nav.price', 'محاسبه قیمت'],
  ['fonts', 'nav.fonts', 'پیش‌نمایش فونت'],
];

export default function Header({ content, themeProps, onNav, onAdmin, isPreview = false }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { editMode } = useLiveEdit();
  const site = useSiteData();

  useEffect(() => {
    if (isPreview) return;
    const fn = () => setScrolled(window.scrollY > 20);
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, [isPreview]);

  const go = (id) => {
    setOpen(false);
    onNav(id);
  };

  const goAdmin = () => {
    setOpen(false);
    onAdmin();
  };

  const showBrandIcon = !site?.isElementDeleted('icon.header.brand');
  const showBrandName = !site?.isElementDeleted('header.brandName') && Boolean(content.brandName || editMode);
  const showHeaderCta = useElementVisible('header.cta', { value: content.headerCta, fallback: 'مشاوره رایگان' });
  const showAdminBtn = useElementVisible('header.adminBtn', { textKey: 'header.adminBtn', fallback: 'ورود مدیر' });

  return (
    <header
      data-live-section="header"
      className={'site-header' + (scrolled ? ' scrolled' : '') + (isPreview ? ' !relative !top-auto' : '')}
    >
      <div className="wrap flex items-center justify-between py-3 gap-3">
        <EditSafe
          type="button"
          onClick={() => go('top')}
          aria-label={content.brandName ? `${content.brandName} — بازگشت به صفحه اصلی` : 'صفحه اصلی تابلوسازی ملکی'}
          className="flex items-center gap-2 font-extrabold text-lg cursor-pointer shrink-0"
        >
          {content.logoUrl
            ? <img src={content.logoUrl} alt={content.brandName ? `لوگوی ${content.brandName} — تابلو سازی دزفول` : 'لوگوی تابلوسازی ملکی در دزفول'} width="36" height="36" decoding="async" className="h-9 w-auto max-w-[180px] object-contain" />
            : (showBrandIcon && (
              <span className="grid place-items-center min-h-9 min-w-9 p-2 rounded-xl btn-acc">
                <EditableIcon elementId="icon.header.brand" defaultIcon="Sparkles" size={19} section="header" label="آیکون برند هدر" />
              </span>
            ))}
          {showBrandName && (
            <EditableText
              elementId="header.brandName"
              section="header"
              label="نام برند در هدر"
              value={content.brandName || ''}
              placeholder="نام برند"
              onSave={(v) => site?.saveContentField('brandName', v)}
            />
          )}
        </EditSafe>
        <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 text-[14px] lg:text-[15px] whitespace-nowrap" aria-label="منوی اصلی">
          {NAV_ITEMS.map(([id, textKey, def]) => {
            if (site?.isElementDeleted(textKey)) return null;
            if (!editMode && site?.t(textKey, def) === '') return null;
            return (
              <EditSafe key={id} type="button" onClick={() => go(id)} className="mut hover:text-[var(--ink)] cursor-pointer">
                <EditableText textKey={textKey} fallback={def} section="header" label={def} />
              </EditSafe>
            );
          })}
        </nav>
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <PalettePicker theme={themeProps.theme} toggleTheme={themeProps.toggleTheme} />
          {showHeaderCta && (
            <EditSafe type="button" className="btn-acc whitespace-nowrap shrink-0" onClick={() => go('contact')}>
              <EditableText
                elementId="header.cta"
                section="header"
                label="دکمه مشاوره هدر"
                value={content.headerCta}
                fallback="مشاوره رایگان"
                onSave={(v) => site?.saveContentField('headerCta', v)}
              />
            </EditSafe>
          )}
        </div>
        <button type="button" className="md:hidden btn-ghost !px-3 !py-2" onClick={() => setOpen((o) => !o)} aria-label="منو" aria-expanded={open}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <div className="md:hidden wrap pb-4 flex flex-col gap-2">
          {NAV_ITEMS.map(([id, textKey, def]) => {
            if (site?.isElementDeleted(textKey)) return null;
            if (!editMode && site?.t(textKey, def) === '') return null;
            return (
              <EditSafe key={id} type="button" onClick={() => go(id)} className="card px-4 py-3 text-right cursor-pointer">
                <EditableText elementId={'mobile.' + textKey} textKey={textKey} fallback={def} section="header" label={def} />
              </EditSafe>
            );
          })}
          <PalettePicker theme={themeProps.theme} toggleTheme={themeProps.toggleTheme} />
          {showAdminBtn && (
            <EditSafe type="button" className="btn-ghost" onClick={goAdmin}>
              <EditableText textKey="header.adminBtn" fallback="ورود مدیر" section="header" label="دکمه ورود مدیر" />
            </EditSafe>
          )}
        </div>
      )}
      <LiveCustomLayer sectionId="header" />
    </header>
  );
}
