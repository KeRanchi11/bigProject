import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';
import { getCatalogIconComponent } from '../../lib/iconCatalog';

const QUICK_COLORS = [
  { label: 'پیش‌فرض', value: '' },
  { label: 'رنگ قالب', value: 'var(--acc)' },
  { label: 'سفید', value: '#ffffff' },
  { label: 'مشکی', value: '#111111' },
  { label: 'نارنجی نئون', value: '#ff6b35' },
  { label: 'طلایی', value: '#f5b301' },
  { label: 'فیروزه‌ای', value: '#22b8e6' },
  { label: 'سبز نئون', value: '#4ade80' },
  { label: 'بنفش', value: '#a78bfa' },
  { label: 'صورتی/رز', value: '#fb4d6d' },
];

export default function LiveElementInspector({ onDelete, onDuplicate }) {
  const liveEdit = useLiveEdit();
  const site = useSiteData();
  const { selectedId, setSelectedId, getRegisteredElement, openIconPicker, pushUndoSnapshot } = liveEdit;
  const [draftText, setDraftText] = useState('');
  const textTimerRef = useRef(null);
  const isTextareaFocusedRef = useRef(false);
  const prevSelectedIdRef = useRef(null);

  const meta = selectedId ? getRegisteredElement(selectedId) : null;
  const customEl = selectedId ? (site?.liveDesign?.customElements || []).find((el) => el.id === selectedId) || null : null;
  const ov = selectedId && !customEl ? site?.getOverride(selectedId) : null;

  const isCustom = Boolean(customEl);
  const type = customEl ? customEl.type : (meta?.type || 'text');

  useEffect(() => {
    const selectionChanged = prevSelectedIdRef.current !== selectedId;
    prevSelectedIdRef.current = selectedId;
    if (selectionChanged) {
      clearTimeout(textTimerRef.current);
      isTextareaFocusedRef.current = false;
    }
    if (!selectedId) {
      setDraftText('');
      return;
    }
    if (isTextareaFocusedRef.current && !selectionChanged) return;
    if (customEl && customEl.type === 'text') {
      setDraftText(customEl.text || '');
    } else if (meta && meta.type === 'text') {
      setDraftText(meta.currentText ?? meta.node?.textContent ?? '');
    }
  }, [selectedId, customEl?.text, meta?.currentText]);

  useEffect(() => () => clearTimeout(textTimerRef.current), []);

  if (!selectedId || (!customEl && !meta)) return null;

  const updateProp = (patch, immediate = true) => {
    if (!site) return;
    pushUndoSnapshot(site.liveDesignRef.current);
    if (isCustom) {
      site.updateCustomElement(selectedId, patch, { immediate });
    } else {
      site.updateElementOverride(selectedId, patch, { immediate });
    }
  };

  const handleTextChange = (nextVal) => {
    setDraftText(nextVal);
    if (meta?.node && liveEdit.editingTextId !== selectedId) {
      meta.node.textContent = nextVal;
    }
    clearTimeout(textTimerRef.current);
    textTimerRef.current = setTimeout(() => {
      if (isCustom) {
        site?.updateCustomElement(selectedId, { text: nextVal }, { immediate: true });
      } else {
        meta?.commitText?.(nextVal);
      }
    }, 280);
  };

  const flushTextCommit = () => {
    clearTimeout(textTimerRef.current);
    if (isCustom) {
      site?.updateCustomElement(selectedId, { text: draftText.trim() }, { immediate: true });
    } else {
      meta?.commitText?.(draftText);
    }
  };

  const fonts = Array.isArray(site?.content?.signFonts) ? site.content.signFonts : [];
  const computedCs = meta?.node && typeof window !== 'undefined' ? window.getComputedStyle(meta.node) : null;
  const currentFontSize = isCustom
    ? Number(customEl.fontSize || 20)
    : Number(ov?.fontSize || Math.round(parseFloat(computedCs?.fontSize || '16')));
  const currentFontWeight = isCustom
    ? Number(customEl.fontWeight || 700)
    : Number(ov?.fontWeight || Number(computedCs?.fontWeight || 700) || 700);
  const currentColor = isCustom ? (customEl.color || '') : (ov?.color || '');
  const currentBgColor = isCustom ? (customEl.bgColor || '') : (ov?.bgColor || '');
  const currentAlign = isCustom ? (customEl.textAlign || 'center') : (ov?.textAlign || '');
  const currentFontFamily = isCustom ? (customEl.fontFamily || '') : (ov?.fontFamily || '');
  const currentGlow = isCustom ? Boolean(customEl.glow) : ov?.glow === true;
  const currentOpacity = isCustom ? Number(customEl.opacity ?? 1) : Number(ov?.opacity ?? 1);
  const currentWidth = isCustom ? (customEl.width || '') : (ov?.width || '');
  const currentRotation = isCustom ? Number(customEl.rotation || 0) : Number(ov?.rotation || 0);
  const currentIconName = isCustom ? (customEl.iconName || 'Sparkles') : (ov?.iconName || meta?.defaultIcon || 'Sparkles');
  const currentIconSize = isCustom ? Number(customEl.size || 40) : Number(ov?.size || meta?.defaultSize || 20);
  const currentStroke = isCustom ? Number(customEl.strokeWidth || 2) : Number(ov?.strokeWidth || meta?.defaultStrokeWidth || 2);
  const IconPreview = type === 'icon' ? getCatalogIconComponent(currentIconName) : null;

  return (
    <div
      data-live-inspector="true"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[min(1080px,calc(100vw-24px))] max-h-[42vh] overflow-y-auto z-[58] card p-3 grid gap-2.5 text-xs border shadow-2xl"
      style={{
        borderColor: 'color-mix(in srgb, var(--acc) 55%, var(--line))',
        background: 'color-mix(in srgb, var(--card) 96%, transparent)',
        backdropFilter: 'blur(12px)',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Inspector Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0"
            style={{ background: 'color-mix(in srgb, var(--acc) 18%, transparent)', color: 'var(--acc)' }}
          >
            {type === 'icon' ? (isCustom ? 'آیکون سفارشی' : 'آیکون قالب') : (isCustom ? 'متن سفارشی' : 'متن قالب')}
          </span>
          <span className="truncate font-semibold max-w-[200px] sm:max-w-xs">
            {type === 'icon' ? currentIconName : (draftText || meta?.label || selectedId)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isCustom && (
            <>
              <button
                type="button"
                onClick={() => updateProp({ zIndex: Math.min(45, Number(customEl.zIndex || 25) + 1) })}
                className="btn-ghost !min-h-[30px] !py-1 !px-2 text-[11px]"
                title="آوردن به جلو"
              >
                <ArrowUp size={13} />
                <span className="hidden sm:inline">جلو</span>
              </button>
              <button
                type="button"
                onClick={() => updateProp({ zIndex: Math.max(1, Number(customEl.zIndex || 25) - 1) })}
                className="btn-ghost !min-h-[30px] !py-1 !px-2 text-[11px]"
                title="بردن به عقب"
              >
                <ArrowDown size={13} />
                <span className="hidden sm:inline">عقب</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onDuplicate?.(selectedId)}
            className="btn-ghost !min-h-[30px] !py-1 !px-2 text-[11px]"
            title="تکثیر"
          >
            <Copy size={13} />
            <span className="hidden sm:inline">تکثیر</span>
          </button>
          <button
            type="button"
            onClick={() => {
              pushUndoSnapshot(site.liveDesignRef.current);
              site.resetElementTransform(selectedId);
            }}
            className="btn-ghost !min-h-[30px] !py-1 !px-2 text-[11px]"
            title="بازنشانی موقعیت و چرخش"
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">بازنشانی</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(selectedId)}
            className="btn-ghost !min-h-[30px] !py-1 !px-2.5 text-[11px] !border-red-500/40 text-red-400 hover:bg-red-500/15"
            title="حذف کامل"
          >
            <Trash2 size={13} />
            <span>حذف کامل</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="btn-ghost !min-h-[30px] !p-1.5"
            aria-label="بستن انتخاب"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Main Property Controls */}
      {type === 'text' ? (
        <div className="grid gap-2.5">
          <div className="grid md:grid-cols-12 gap-2 items-start">
            <div className="md:col-span-5">
              <textarea
                rows={meta?.multiline || isCustom ? 2 : 1}
                className="inp !py-1.5 !px-2.5 text-xs leading-6"
                placeholder="متن المان را بنویسید…"
                value={draftText}
                onFocus={() => { isTextareaFocusedRef.current = true; }}
                onChange={(e) => handleTextChange(e.target.value)}
                onBlur={() => {
                  isTextareaFocusedRef.current = false;
                  flushTextCommit();
                }}
              />
            </div>

            <div className="md:col-span-7 flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
                <span className="mut">اندازه:</span>
                <input
                  type="number"
                  min={10}
                  max={180}
                  value={currentFontSize}
                  onChange={(e) => updateProp({ fontSize: Math.max(10, Math.min(180, Number(e.target.value) || 16)) })}
                  className="w-12 bg-transparent text-center font-bold outline-none"
                  dir="ltr"
                />
                <span className="mut">px</span>
              </label>

              <select
                className="sel !w-auto !py-1.5 !px-2 text-xs"
                value={currentFontWeight}
                onChange={(e) => updateProp({ fontWeight: Number(e.target.value) })}
                aria-label="ضخامت فونت"
              >
                <option value={400}>عادی</option>
                <option value={500}>متوسط</option>
                <option value={700}>ضخیم</option>
                <option value={900}>فوق‌ضخیم</option>
              </select>

              {fonts.length > 0 && (
                <select
                  className="sel !w-auto !py-1.5 !px-2 text-xs max-w-[140px]"
                  value={currentFontFamily}
                  onChange={(e) => updateProp({ fontFamily: e.target.value })}
                  aria-label="فونت"
                >
                  <option value="">فونت پیش‌فرض</option>
                  {fonts.map((f, idx) => (
                    <option key={(f.family || '') + idx} value={f.family || ''}>{f.name || f.family}</option>
                  ))}
                </select>
              )}

              <div className="inline-flex rounded-lg border border-[var(--line)] overflow-hidden bg-[var(--bg)]">
                {[
                  ['right', AlignRight, 'راست‌چین'],
                  ['center', AlignCenter, 'وسط‌چین'],
                  ['left', AlignLeft, 'چپ‌چین'],
                ].map(([val, Icon, ttl]) => (
                  <button
                    key={val}
                    type="button"
                    title={ttl}
                    aria-label={ttl}
                    onClick={() => updateProp({ textAlign: val })}
                    className="p-1.5 hover:bg-[var(--card)]"
                    style={currentAlign === val ? { background: 'var(--acc)', color: '#14100c' } : undefined}
                  >
                    <Icon size={13} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => updateProp({ glow: !currentGlow })}
                className={'chip !min-h-[30px] !py-1 !px-2.5 text-[11px]' + (currentGlow ? ' on' : '')}
              >
                <Sparkles size={12} />
                <span className="mr-1">نئون</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openIconPicker(selectedId)}
            className="btn-ghost !min-h-[34px] !py-1 !px-3 text-xs"
          >
            {IconPreview && <IconPreview size={16} style={{ color: 'var(--acc)' }} />}
            <span>تغییر آیکون</span>
          </button>

          <label className="inline-flex items-center gap-1.5 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
            <span className="mut">اندازه:</span>
            <input
              type="range"
              min={12}
              max={220}
              value={currentIconSize}
              onChange={(e) => updateProp({ size: Number(e.target.value) }, false)}
              onPointerUp={() => site.flushLiveDesignSave()}
              className="w-20 sm:w-24"
            />
            <input
              type="number"
              min={10}
              max={320}
              value={currentIconSize}
              onChange={(e) => updateProp({ size: Math.max(10, Math.min(320, Number(e.target.value) || 24)) })}
              className="w-11 bg-transparent text-center font-bold outline-none"
              dir="ltr"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
            <span className="mut">ضخامت خط:</span>
            <input
              type="number"
              min={0.75}
              max={4}
              step={0.25}
              value={currentStroke}
              onChange={(e) => updateProp({ strokeWidth: Math.max(0.5, Math.min(4, Number(e.target.value) || 2)) })}
              className="w-11 bg-transparent text-center font-bold outline-none"
              dir="ltr"
            />
          </label>

          <button
            type="button"
            onClick={() => updateProp({ glow: !currentGlow })}
            className={'chip !min-h-[30px] !py-1 !px-2.5 text-[11px]' + (currentGlow ? ' on' : '')}
          >
            <Sparkles size={12} />
            <span className="mr-1">درخشش نئون</span>
          </button>
        </div>
      )}

      {/* Color, Background, Transform & Rotation Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
        {/* Color swatches + picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mut">رنگ:</span>
          {QUICK_COLORS.map((c) => {
            const active = currentColor === c.value;
            return (
              <button
                key={c.label}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => updateProp({ color: c.value })}
                className="w-5 h-5 rounded-full border transition-transform hover:scale-110"
                style={{
                  background: c.value === ''
                    ? 'linear-gradient(135deg, var(--ink) 50%, var(--bg) 50%)'
                    : c.value,
                  borderColor: active ? 'var(--acc)' : 'var(--line)',
                  outline: active ? '2px solid var(--acc)' : 'none',
                  outlineOffset: '1px',
                }}
              />
            );
          })}
          <input
            type="color"
            value={currentColor.startsWith('#') ? currentColor.slice(0, 7) : '#ffb03c'}
            onChange={(e) => updateProp({ color: e.target.value })}
            aria-label="رنگ دلخواه"
            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
          />

          <span className="mut mr-2">کادر:</span>
          <input
            type="color"
            value={currentBgColor.startsWith('#') ? currentBgColor.slice(0, 7) : '#181410'}
            onChange={(e) => updateProp({ bgColor: e.target.value })}
            aria-label="رنگ پس‌زمینه"
            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
          />
          {currentBgColor && (
            <button
              type="button"
              onClick={() => updateProp({ bgColor: '' })}
              className="text-[11px] mut hover:text-[var(--ink)] underline"
            >
              حذف کادر
            </button>
          )}
        </div>

        {/* Numeric Position / Width / Rotation / Opacity */}
        <div className="flex flex-wrap items-center gap-2">
          {type === 'text' && (
            <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
              <span className="mut">عرض:</span>
              <input
                type="number"
                min={36}
                max={1200}
                placeholder="خودکار"
                value={currentWidth}
                onChange={(e) => {
                  const val = e.target.value === '' ? null : Math.max(36, Math.min(1200, Number(e.target.value) || 200));
                  updateProp({ width: val });
                }}
                className="w-12 bg-transparent text-center outline-none"
                dir="ltr"
              />
            </label>
          )}

          {isCustom ? (
            <>
              <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
                <span className="mut">X%:</span>
                <input
                  type="number"
                  min={-20}
                  max={120}
                  value={Math.round(customEl.xPct ?? 50)}
                  onChange={(e) => updateProp({ xPct: Number(e.target.value) || 0 })}
                  className="w-10 bg-transparent text-center outline-none"
                  dir="ltr"
                />
              </label>
              <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
                <span className="mut">Y:</span>
                <input
                  type="number"
                  min={-200}
                  max={3000}
                  value={Math.round(customEl.yPx ?? 40)}
                  onChange={(e) => updateProp({ yPx: Number(e.target.value) || 0 })}
                  className="w-11 bg-transparent text-center outline-none"
                  dir="ltr"
                />
              </label>
            </>
          ) : (
            <>
              <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
                <span className="mut">X:</span>
                <input
                  type="number"
                  min={-1000}
                  max={1000}
                  value={Math.round(ov?.offsetX || 0)}
                  onChange={(e) => updateProp({ offsetX: Number(e.target.value) || 0 })}
                  className="w-11 bg-transparent text-center outline-none"
                  dir="ltr"
                />
              </label>
              <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
                <span className="mut">Y:</span>
                <input
                  type="number"
                  min={-1000}
                  max={1000}
                  value={Math.round(ov?.offsetY || 0)}
                  onChange={(e) => updateProp({ offsetY: Number(e.target.value) || 0 })}
                  className="w-11 bg-transparent text-center outline-none"
                  dir="ltr"
                />
              </label>
            </>
          )}

          <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
            <span className="mut">چرخش:</span>
            <input
              type="number"
              min={-180}
              max={180}
              value={Math.round(currentRotation)}
              onChange={(e) => updateProp({ rotation: Math.max(-180, Math.min(180, Number(e.target.value) || 0)) })}
              className="w-11 bg-transparent text-center outline-none"
              dir="ltr"
            />
            <span className="mut">°</span>
          </label>

          <label className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--line)] rounded-lg px-2 py-1">
            <span className="mut">شفافیت:</span>
            <input
              type="number"
              min={10}
              max={100}
              step={5}
              value={Math.round(currentOpacity * 100)}
              onChange={(e) => updateProp({ opacity: Math.max(0.1, Math.min(1, (Number(e.target.value) || 100) / 100)) })}
              className="w-10 bg-transparent text-center outline-none"
              dir="ltr"
            />
            <span className="mut">%</span>
          </label>
        </div>
      </div>
    </div>
  );
}
