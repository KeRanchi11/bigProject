import { Check, Heart, Link2, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { DEFAULT_BUSINESS_TAGS } from '../hooks/useContent';
import { faNum } from '../lib/pricing';
import { copyText, getProjectShareUrl } from '../lib/share';
import EditableIcon from './ui/EditableIcon';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function Gallery({ hook, likes, onOpen, notify, categories }) {
  const { projects, total, limit, hasMore, setPage, category, setCategory, tag, setTag, sort, setSort, q, setQ, loading, loadingMore, loadMore } = hook;
  const [box, setBox] = useState(q);
  const [bizOpen, setBizOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const copyTimerRef = useRef(null);
  const bizRef = useRef(null);
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const allLabel = site ? site.t('gallery.allCategory', 'همه') : 'همه';
  const allBusinessLabel = site ? site.t('gallery.allBusiness', 'همه کسب‌وکارها') : 'همه کسب‌وکارها';
  const searchPh = site ? site.t('gallery.searchPlaceholder', 'جست‌وجو در نمونه‌کارها…') : 'جست‌وجو در نمونه‌کارها…';
  const sortNewLabel = site ? site.t('gallery.sortNew', 'جدیدترین') : 'جدیدترین';
  const sortPopularLabel = site ? site.t('gallery.sortPopular', 'پرطرفدارترین') : 'پرطرفدارترین';
  const cats = ['همه', ...((categories || []).filter((c) => typeof c === 'string' && c))];
  const savedBusinessTags = Array.isArray(site?.content?.businessTags) && site.content.businessTags.length
    ? site.content.businessTags
    : DEFAULT_BUSINESS_TAGS;
  const businessOptions = savedBusinessTags.filter((t) => typeof t === 'string' && t && t !== 'همه');

  // debounce search -> server-side query (old version filtered huge list in memory)
  useEffect(() => {
    const t = setTimeout(() => { setQ(box); setPage(1); }, 450);
    return () => clearTimeout(t);
  }, [box, setQ, setPage]);

  useEffect(() => {
    if (!bizOpen) return;
    const onDoc = (e) => {
      if (bizRef.current && !bizRef.current.contains(e.target)) setBizOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setBizOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [bizOpen]);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const handleCopyCardLink = async (p) => {
    const url = getProjectShareUrl(p);
    if (!url) return;
    const ok = await copyText(url);
    if (ok) {
      setCopiedId(p.id);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
      notify?.('لینک اختصاصی تصویر کپی شد');
    } else {
      notify?.('خطا در کپی لینک');
    }
  };

  const remaining = Math.max(0, total - projects.length);
  const nextBatch = Math.min(limit || 12, remaining);
  const showSearchIcon = !site?.isElementDeleted('icon.gallery.search');
  const showBizIcon = !site?.isElementDeleted('icon.gallery.business');
  const showBizLabel = useElementVisible('gallery.businessFilterLabel', { textKey: 'gallery.businessFilterLabel', fallback: 'نوع کسب‌وکار' });
  const showBizChevron = !site?.isElementDeleted('icon.gallery.businessChevron');
  const showAllCatChip = useElementVisible('gallery.allCategory', { textKey: 'gallery.allCategory', fallback: allLabel });
  const showEmptyText = useElementVisible('gallery.empty', { textKey: 'gallery.empty', fallback: 'نمونه‌کاری پیدا نشد. عبارت دیگری را امتحان کنید.' });
  const showLoadMoreIcon = !site?.isElementDeleted('icon.gallery.loadMore');
  const showLoadMoreText = useElementVisible('gallery.loadMoreBtn', { textKey: 'gallery.loadMoreBtn', fallback: 'مشاهده نمونه‌کارهای بیشتر' });

  return (
    <section id="gallery" data-live-section="gallery" className="relative stack-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative grow min-w-[200px]">
          <input className={'inp ' + (showSearchIcon ? '!pr-10' : '')} placeholder={searchPh} value={box} onChange={(e) => setBox(e.target.value)} />
          {showSearchIcon && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 mut">
              <EditableIcon elementId="icon.gallery.search" defaultIcon="Search" size={17} section="gallery" label="آیکون جست‌وجو گالری" />
            </span>
          )}
        </div>

        {/* Single Business Type dropdown filter */}
        {(showBizIcon || showBizLabel || showBizChevron) && (
          <div className="relative" ref={bizRef}>
            <EditSafe
              type="button"
              onClick={() => setBizOpen((o) => !o)}
              aria-expanded={bizOpen}
              aria-haspopup="listbox"
              className="btn-ghost !min-h-[44px] !py-2 !px-3.5 text-sm whitespace-nowrap"
              style={tag !== 'همه' ? { borderColor: 'var(--acc)', background: 'color-mix(in srgb, var(--acc) 10%, transparent)' } : undefined}
            >
              {showBizIcon && (
                <EditableIcon elementId="icon.gallery.business" defaultIcon="Store" size={16} style={{ color: 'var(--acc)' }} section="gallery" label="آیکون کسب‌وکار گالری" />
              )}
              {tag === 'همه'
                ? (showBizLabel ? <EditableText textKey="gallery.businessFilterLabel" section="gallery" label="دکمه نوع کسب‌وکار" fallback="نوع کسب‌وکار" /> : null)
                : <span>{tag}</span>}
              {showBizChevron && (
                <EditableIcon
                  elementId="icon.gallery.businessChevron"
                  defaultIcon="ChevronDown"
                  size={15}
                  className={'mut transition-transform duration-200 ' + (bizOpen ? 'rotate-180' : '')}
                  section="gallery"
                  label="آیکون فلش کسب‌وکار"
                />
              )}
            </EditSafe>

          {bizOpen && (
            <div
              role="listbox"
              aria-label="انتخاب نوع کسب‌وکار"
              className="absolute top-full mt-1.5 right-0 z-30 w-60 max-w-[calc(100vw-2rem)] card p-1.5 shadow-xl max-h-72 overflow-y-auto grid gap-0.5"
              style={{ borderColor: 'color-mix(in srgb, var(--acc) 40%, var(--line))' }}
            >
              <button
                type="button"
                role="option"
                aria-selected={tag === 'همه'}
                onClick={() => { setTag('همه'); setPage(1); setBizOpen(false); }}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-right transition-colors"
                style={tag === 'همه' ? { background: 'color-mix(in srgb, var(--acc) 16%, transparent)', fontWeight: 700 } : undefined}
              >
                <span>{allBusinessLabel}</span>
                {tag === 'همه' && <Check size={14} style={{ color: 'var(--acc)' }} />}
              </button>
              <div className="border-t my-1" style={{ borderColor: 'var(--line)' }} />
              {businessOptions.map((b) => {
                const active = tag === b;
                return (
                  <button
                    key={b}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { setTag(b); setPage(1); setBizOpen(false); }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-right transition-colors"
                    style={active ? { background: 'color-mix(in srgb, var(--acc) 16%, transparent)', fontWeight: 700 } : undefined}
                  >
                    <span className="truncate">{b}</span>
                    {active && <Check size={14} className="shrink-0" style={{ color: 'var(--acc)' }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        )}

        <select className="sel !w-auto" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
          <option value="new">{sortNewLabel}</option>
          <option value="popular">{sortPopularLabel}</option>
        </select>
      </div>
      {editMode && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] mut">
          <span>متن جست‌وجو: <EditableText textKey="gallery.searchPlaceholder" section="gallery" fallback="جست‌وجو در نمونه‌کارها…" /></span>
          <span>گزینه همه کسب‌وکارها: <EditableText textKey="gallery.allBusiness" section="gallery" fallback="همه کسب‌وکارها" /></span>
          <span>مرتب‌سازی ۱: <EditableText textKey="gallery.sortNew" section="gallery" fallback="جدیدترین" /></span>
          <span>مرتب‌سازی ۲: <EditableText textKey="gallery.sortPopular" section="gallery" fallback="پرطرفدارترین" /></span>
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {cats.map((c) => (
          c === 'همه'
            ? (showAllCatChip ? (
              <EditSafe key={c} type="button" onClick={() => { setCategory(c); setPage(1); }} className={'chip' + (category === c ? ' on' : '')}>
                <EditableText textKey="gallery.allCategory" section="gallery" label="برچسب همه دسته‌ها" fallback={allLabel} />
              </EditSafe>
            ) : null)
            : (
              <button key={c} type="button" onClick={() => { setCategory(c); setPage(1); }} className={'chip' + (category === c ? ' on' : '')}>
                {c}
              </button>
            )
        ))}
      </div>
      {loading ? (
        <div className="grid-gal">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="card h-64 animate-pulse" />)}</div>
      ) : projects.length === 0 ? (
        showEmptyText ? (
          <div className="card pad-lg text-center mut">
            <EditableText textKey="gallery.empty" section="gallery" fallback="نمونه‌کاری پیدا نشد. عبارت دیگری را امتحان کنید." />
          </div>
        ) : null
      ) : (
        <>
          <div className="grid-gal">
            {projects.map((p) => {
              const count = likes.counts[p.id] ?? p.likes ?? 0;
              const isLiked = likes.liked.has(p.id);
              return (
                <article key={p.id} className="card overflow-hidden">
                  <button onClick={() => onOpen(p.id)} aria-label={p.title ? `مشاهده جزئیات ${p.title}` : 'مشاهده جزئیات نمونه‌کار'} className="block w-full">
                    <img src={p.thumbnail_url || p.image_url || p.image} alt={p.title ? `${p.title} — نمونه کار ${p.category || 'تابلو'} در دزفول` : 'نمونه کار تابلو سازی اجرا شده در دزفول'} width="400" height="230" loading="lazy" decoding="async" className="gal-img" />
                  </button>
                  <div className="p-3 grid gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm truncate">{p.title}</h3>
                        <p className="mut text-xs mt-0.5">{p.category}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label="کپی لینک اختصاصی تصویر"
                          title="کپی لینک اختصاصی تصویر"
                          onClick={() => handleCopyCardLink(p)}
                          className="btn-ghost !px-2.5 !py-2 flex items-center justify-center text-sm shrink-0"
                        >
                          {copiedId === p.id ? <Check size={16} style={{ color: 'var(--acc)' }} /> : <Link2 size={16} />}
                        </button>
                        <button
                          aria-label="پسندیدن"
                          onClick={() => likes.toggle(p, p.likes)}
                          className="btn-ghost !px-2.5 !py-2 flex items-center gap-1 text-sm shrink-0"
                        >
                          <Heart size={16} style={isLiked ? { fill: 'var(--acc)', stroke: 'var(--acc)' } : undefined} />
                          {faNum(count)}
                        </button>
                      </div>
                    </div>
                    {Array.isArray(p.tags) && p.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {p.tags.slice(0, 3).map((tItem) => (
                          <button
                            key={tItem}
                            type="button"
                            onClick={() => { setTag(tItem); setPage(1); }}
                            className="text-[11px] px-2 py-0.5 rounded-full border mut hover:text-[var(--ink)] transition-colors"
                            style={{ borderColor: 'var(--line)' }}
                          >
                            {tItem}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {hasMore && (showLoadMoreIcon || showLoadMoreText) && (
            <div className="flex flex-col items-center gap-2 pt-3">
              <EditSafe
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="btn-ghost !px-6 text-sm"
              >
                {loadingMore
                  ? <Loader2 size={16} className="animate-spin" style={{ color: 'var(--acc)' }} />
                  : (showLoadMoreIcon && <EditableIcon elementId="icon.gallery.loadMore" defaultIcon="ChevronDown" size={16} style={{ color: 'var(--acc)' }} section="gallery" label="آیکون مشاهده بیشتر" />)}
                {showLoadMoreText && <EditableText textKey="gallery.loadMoreBtn" section="gallery" label="دکمه مشاهده بیشتر" fallback="مشاهده نمونه‌کارهای بیشتر" />}
                {remaining > 0 && (
                  <span className="mut text-xs">({faNum(nextBatch)} مورد بعدی)</span>
                )}
              </EditSafe>
              <span className="mut text-xs">
                نمایش {faNum(projects.length)} از {faNum(total)} نمونه‌کار
              </span>
            </div>
          )}
        </>
      )}
      <LiveCustomLayer sectionId="gallery" />
    </section>
  );
}
