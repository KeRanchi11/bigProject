import { Check, ChevronDown, Plus, Store, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { faNum } from '../../lib/pricing';

/** Stylish collapsible dropdown selector for Business/Industry tags with manual add & delete. */
export default function TagPicker({ options = [], value = [], onChange, onAddOption, onDeleteOption, floating = false }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const boxRef = useRef(null);

  const selected = Array.isArray(value) ? value : [];
  const allOptions = Array.from(new Set([...options, ...selected]));

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (tag) => {
    if (selected.includes(tag)) {
      onChange(selected.filter((t) => t !== tag));
    } else if (selected.length < 12) {
      onChange([...selected, tag]);
    }
  };

  const addCustom = async () => {
    const clean = custom.trim().slice(0, 60);
    if (!clean) return;
    if (!selected.includes(clean) && selected.length < 12) {
      onChange([...selected, clean]);
    }
    if (!options.includes(clean) && onAddOption) {
      await onAddOption(clean);
    }
    setCustom('');
  };

  const handleDelete = async (e, tag) => {
    e.stopPropagation();
    if (selected.includes(tag)) {
      onChange(selected.filter((t) => t !== tag));
    }
    if (onDeleteOption) {
      await onDeleteOption(tag);
    }
  };

  const triggerLabel = selected.length === 0
    ? null
    : selected.length === 1
      ? selected[0]
      : `${selected[0]} (+${faNum(selected.length - 1)})`;

  return (
    <div className={floating ? 'relative' : 'grid gap-2'} ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inp flex items-center justify-between gap-2 text-right text-sm min-h-[46px] cursor-pointer"
        style={open ? { borderColor: 'var(--acc)' } : undefined}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Store size={16} className="shrink-0" style={{ color: 'var(--acc)' }} />
          {!triggerLabel ? (
            <span className="mut truncate">نوع کسب‌وکار…</span>
          ) : (
            <span className="truncate font-medium">{triggerLabel}</span>
          )}
        </span>
        <ChevronDown
          size={16}
          className={'shrink-0 mut transition-transform duration-200 ' + (open ? 'rotate-180' : '')}
        />
      </button>

      {!floating && selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
              style={{
                background: 'color-mix(in srgb, var(--acc) 16%, transparent)',
                border: '1px solid color-mix(in srgb, var(--acc) 45%, transparent)',
                color: 'var(--ink)',
              }}
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => toggle(tag)}
                className="mut hover:text-[var(--ink)]"
                aria-label={'حذف انتخاب ' + tag}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div
          className={(floating
            ? 'absolute top-full right-0 mt-1.5 z-30 w-full min-w-[260px] max-w-[calc(100vw-3rem)] '
            : '') + 'card p-2.5 grid gap-2 shadow-xl'}
          style={{ borderColor: 'color-mix(in srgb, var(--acc) 40%, var(--line))' }}
        >
          <div className="flex gap-1.5">
            <input
              className="inp !py-1.5 !px-2.5 text-xs"
              placeholder="افزودن کسب‌وکار جدید (مثلاً گل‌فروشی)…"
              value={custom}
              maxLength={60}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustom();
                }
              }}
            />
            <button
              type="button"
              className="btn-acc !min-h-[34px] !py-1 !px-3 text-xs shrink-0"
              onClick={addCustom}
            >
              <Plus size={14} />
              <span>افزودن</span>
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto grid gap-1 pr-0.5">
            {allOptions.map((tag) => {
              const on = selected.includes(tag);
              const canDelete = Boolean(onDeleteOption && options.includes(tag) && options.length > 1);
              return (
                <div
                  key={tag}
                  className="flex items-center justify-between gap-1 rounded-xl px-2 py-1.5 text-xs transition-colors"
                  style={on ? { background: 'color-mix(in srgb, var(--acc) 14%, transparent)' } : undefined}
                >
                  <button
                    type="button"
                    onClick={() => toggle(tag)}
                    className="flex-1 flex items-center gap-2 text-right min-w-0 py-0.5"
                  >
                    <span
                      className="w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        borderColor: on ? 'var(--acc)' : 'var(--line)',
                        background: on ? 'var(--acc)' : 'transparent',
                        color: '#16110c',
                      }}
                    >
                      {on && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span className={'truncate ' + (on ? 'font-bold' : '')}>{tag}</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, tag)}
                      className="p-1.5 rounded-lg mut hover:text-red-400 shrink-0"
                      title="حذف از لیست کسب‌وکارها"
                      aria-label={'حذف ' + tag}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
