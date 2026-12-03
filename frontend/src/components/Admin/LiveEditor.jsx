import { Check, Loader2, MousePointerClick, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { LiveEditProvider, useSiteData } from '../../context/SiteDataContext';
import About from '../About';
import Contact from '../Contact';
import FeaturedSlider from '../FeaturedSlider';
import FontPreview from '../FontPreview';
import Footer from '../Footer';
import Gallery from '../Gallery';
import Header from '../Header';
import Hero from '../Hero';
import Lightbox from '../Lightbox';
import PriceCalculator from '../PriceCalculator';
import SignDesigner from '../SignDesigner';

const PREVIEW_PAGES = [
  ['home', 'صفحه اصلی'],
  ['price', 'محاسبه قیمت'],
  ['fonts', 'پیش‌نمایش فونت'],
];

export default function LiveEditor() {
  const site = useSiteData();
  const [previewPage, setPreviewPage] = useState('home');
  const [previewSelectedId, setPreviewSelectedId] = useState(null);

  if (!site) return null;
  const { content, themeProps, projectsHook, likes, notify, saveState } = site;
  const sliderItems = projectsHook.featuredProjects?.length ? projectsHook.featuredProjects : (projectsHook.projects || []);
  const allProjects = (() => {
    const map = new Map();
    [...(projectsHook.projects || []), ...(projectsHook.featuredProjects || [])].forEach((p) => {
      if (p?.id) map.set(p.id, p);
    });
    return Array.from(map.values());
  })();
  const selected = previewSelectedId ? allProjects.find((p) => p.id === previewSelectedId) || null : null;
  const idx = selected ? allProjects.findIndex((p) => p.id === selected.id) : -1;

  const step = (d) => {
    if (!allProjects.length) return;
    const n = (idx + d + allProjects.length) % allProjects.length;
    setPreviewSelectedId(allProjects[n].id);
  };

  const handlePreviewNav = (id) => {
    if (id === 'price' || id === 'fonts') {
      setPreviewPage(id);
    } else {
      setPreviewPage('home');
    }
  };

  return (
    <div className="grid gap-3">
      {/* Live Editor Toolbar */}
      <div className="card p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {PREVIEW_PAGES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreviewPage(id)}
              className={'chip !min-h-[36px] !py-1.5 !px-3 text-xs' + (previewPage === id ? ' on' : '')}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="mut hidden sm:inline-flex items-center gap-1.5">
            <MousePointerClick size={14} className="text-[var(--acc)]" />
            <span>روی هر متن کلیک کنید و بنویسید؛ خودکار ذخیره می‌شود</span>
          </span>

          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium"
            style={{
              borderColor: saveState === 'error' ? '#ef4444' : 'var(--line)',
              color: saveState === 'saving' ? 'var(--acc)' : saveState === 'error' ? '#ef4444' : 'var(--ink)',
            }}
            aria-live="polite"
          >
            {saveState === 'saving' && <><Loader2 size={13} className="animate-spin" /><span>در حال ذخیره…</span></>}
            {saveState === 'saved' && <><Check size={13} style={{ color: 'var(--acc)' }} /><span>ذخیره خودکار شد</span></>}
            {saveState === 'error' && <><AlertCircle size={13} /><span>خطا در ذخیره</span></>}
            {saveState === 'idle' && <><span className="w-2 h-2 rounded-full bg-[var(--acc)]" /><span className="mut">ذخیره خودکار فعال</span></>}
          </span>
        </div>
      </div>

      {/* Interactive Live Website Preview */}
      <div className="card overflow-hidden preview-frame border-2" style={{ borderColor: 'color-mix(in srgb, var(--acc) 35%, var(--line))' }}>
        <LiveEditProvider editMode={true}>
          <div className="bg-[var(--bg)]">
            <Header
              content={content}
              themeProps={themeProps}
              onNav={handlePreviewNav}
              onAdmin={() => {}}
              isPreview={true}
            />

            {previewPage === 'home' && (
              <main className="wrap page flow">
                <Hero onCta={() => {}} onGallery={() => {}} />
                <FeaturedSlider items={sliderItems} onOpen={setPreviewSelectedId} />
                <Gallery
                  hook={projectsHook}
                  likes={likes}
                  onOpen={setPreviewSelectedId}
                  notify={notify}
                  categories={content.categories}
                />
                <SignDesigner
                  aiStatus={{
                    enabled: true,
                    configured: true,
                    freeDailyLimit: 1,
                    freeUsedToday: 0,
                    freeRemaining: 1,
                    codeCredits: 0,
                    totalAvailable: 1,
                    canGenerate: true,
                  }}
                  whatsapp={content.whatsapp}
                  notify={notify}
                />
                <About />
                <Contact notify={notify} />
              </main>
            )}

            {previewPage === 'price' && (
              <PriceCalculator content={content} onBack={() => setPreviewPage('home')} notify={notify} />
            )}

            {previewPage === 'fonts' && (
              <FontPreview content={content} onBack={() => setPreviewPage('home')} />
            )}

            <Footer
              content={content}
              onAdmin={() => {}}
              onHome={() => setPreviewPage('home')}
              isAdminPage={false}
            />

            <Lightbox
              project={selected}
              all={allProjects}
              liked={selected ? likes.liked.has(selected.id) : false}
              count={selected ? (likes.counts[selected.id] ?? selected.likes) : 0}
              onClose={() => setPreviewSelectedId(null)}
              onPrev={() => step(1)}
              onNext={() => step(-1)}
              onLike={() => selected && likes.toggle(selected, selected.likes)}
              whatsapp={content.whatsapp}
              notify={notify}
            />
          </div>
        </LiveEditProvider>
      </div>
    </div>
  );
}
