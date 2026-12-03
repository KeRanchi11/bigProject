import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ICON_CATALOG, ICON_CATEGORIES, ICON_MAP } from '../../lib/iconCatalog';

export default function IconPickerModal({
  open,
  title = 'انتخاب آیکون',
  currentIcon = '',
  onSelect,
  onClose,
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCat('all');
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ICON_CATALOG.filter((item) => {
      if (cat !== 'all' && item.cat !== cat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q)
        || item.label.toLowerCase().includes(q)
        || item.keywords.toLowerCase().includes(q)
      );
    });
  }, [query, cat]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] grid place-items-center p-4"
      style={{ background: 'rgba(0,0,0,0.62)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 border-b border-[var(--line)] flex items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm md:text-base">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="btn-ghost !min-h-[34px] !p-1.5"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-3 border-b border-[var(--line)] grid gap-2.5 bg-[var(--bg)]">
          <div className="relative">
            <input
              type="text"
              autoFocus
              className="inp !pr-9 !py-2 text-xs sm:text-sm"
              placeholder="جست‌وجوی آیکون (مثلاً ستاره، فروشگاه، تلفن، نئون، star)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 mut" />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ICON_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={'chip !min-h-[32px] !py-1 !px-3 text-xs' + (cat === c.id ? ' on' : '')}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 overflow-y-auto grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
          {filtered.map((item) => {
            const Comp = ICON_MAP[item.name];
            if (!Comp) return null;
            const active = currentIcon === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => onSelect(item.name)}
                className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors hover:border-[var(--acc)]"
                style={{
                  borderColor: active ? 'var(--acc)' : 'var(--line)',
                  background: active ? 'color-mix(in srgb, var(--acc) 14%, var(--bg))' : 'var(--bg)',
                }}
                title={`${item.label} (${item.name})`}
              >
                <Comp size={22} style={{ color: active ? 'var(--acc)' : 'var(--ink)' }} />
                <span className="text-[11px] leading-4 truncate max-w-full mut">{item.label}</span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-10 text-center mut text-xs">
              آیکونی با این عبارت پیدا نشد.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
