import { Copy, Move, Pencil, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';

const HANDLES = [
  { id: 'nw', x: 0, y: 0, cursor: 'nwse-resize', corner: true },
  { id: 'n', x: 50, y: 0, cursor: 'ns-resize', corner: false },
  { id: 'ne', x: 100, y: 0, cursor: 'nesw-resize', corner: true },
  { id: 'e', x: 100, y: 50, cursor: 'ew-resize', corner: false },
  { id: 'se', x: 100, y: 100, cursor: 'nwse-resize', corner: true },
  { id: 's', x: 50, y: 100, cursor: 'ns-resize', corner: false },
  { id: 'sw', x: 0, y: 100, cursor: 'nesw-resize', corner: true },
  { id: 'w', x: 0, y: 50, cursor: 'ew-resize', corner: false },
];

export default function LiveSelectionOverlay({ stageRef, onDeleteSelected, onDuplicateSelected, onMoveAction }) {
  const liveEdit = useLiveEdit();
  const site = useSiteData();
  const { selectedId, editingTextId, getRegisteredElement, registryVersion, setEditingTextId, openIconPicker, pushUndoSnapshot } = liveEdit;
  const [box, setBox] = useState(null);
  const [hud, setHud] = useState('');
  const gestureRef = useRef(null);

  const meta = selectedId ? getRegisteredElement(selectedId) : null;
  const customEl = selectedId ? (site?.liveDesign?.customElements || []).find((el) => el.id === selectedId) || null : null;
  const ov = selectedId && !customEl ? site?.getOverride(selectedId) : null;
  const rotation = customEl ? Number(customEl.rotation || 0) : Number(ov?.rotation || 0);
  const isInlineEditing = Boolean(selectedId && editingTextId === selectedId);

  const measure = useCallback(() => {
    const stage = stageRef?.current;
    const reg = selectedId ? getRegisteredElement(selectedId) : null;
    const node = reg?.node;
    if (!stage || !node || !node.isConnected) {
      setBox(null);
      return;
    }
    const sRect = stage.getBoundingClientRect();
    const eRect = node.getBoundingClientRect();
    const w = Math.max(node.offsetWidth || eRect.width || 24, 20);
    const h = Math.max(node.offsetHeight || eRect.height || 24, 20);
    const cx = eRect.left + eRect.width / 2 - sRect.left;
    const cy = eRect.top + eRect.height / 2 - sRect.top;
    setBox((prev) => {
      if (
        prev
        && Math.abs(prev.cx - cx) < 0.25
        && Math.abs(prev.cy - cy) < 0.25
        && Math.abs(prev.w - w) < 0.25
        && Math.abs(prev.h - h) < 0.25
        && prev.stageW === sRect.width
      ) {
        return prev;
      }
      return { cx, cy, w, h, stageW: sRect.width };
    });
  }, [getRegisteredElement, selectedId, stageRef]);

  useLayoutEffect(() => {
    measure();
  }, [measure, registryVersion, site?.liveDesign, site?.hero, site?.about, site?.contact, site?.footer, site?.content]);

  useEffect(() => {
    const reg = selectedId ? getRegisteredElement(selectedId) : null;
    const node = reg?.node;
    const stage = stageRef?.current;
    if (!node || !stage) return undefined;

    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(node);
    ro?.observe(stage);

    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
    mo?.observe(node, { attributes: true, childList: true, characterData: true, subtree: true });

    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [getRegisteredElement, measure, selectedId, stageRef, registryVersion]);

  const startResize = (handleId, e) => {
    if (!meta || !meta.node || !site) return;
    e.preventDefault();
    e.stopPropagation();
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    setEditingTextId(null);

    const node = meta.node;
    const rect = node.getBoundingClientRect();
    const cs = window.getComputedStyle(node);
    const startW = Math.max(node.offsetWidth || rect.width, 20);
    const startH = Math.max(node.offsetHeight || rect.height, 20);
    const startFontSize = customEl
      ? Number(customEl.fontSize || 20)
      : Number(ov?.fontSize || parseFloat(cs.fontSize) || 16);
    const startIconSize = customEl
      ? Number(customEl.size || 40)
      : Number(ov?.size || meta.defaultSize || Math.min(startW, startH) || 20);

    const beforeSnapshot = site.liveDesignRef.current;
    let changed = false;
    gestureRef.current = {
      type: 'resize',
      handleId,
      startX: e.clientX,
      startY: e.clientY,
      startW,
      startH,
      startFontSize,
      startIconSize,
      rotRad: (rotation * Math.PI) / 180,
    };

    const onMove = (ev) => {
      const g = gestureRef.current;
      if (!g) return;
      const dx = ev.clientX - g.startX;
      const dy = ev.clientY - g.startY;
      const cos = Math.cos(g.rotRad);
      const sin = Math.sin(g.rotRad);
      // Project pointer delta onto the element's local rotated axes
      const localDx = dx * cos + dy * sin;
      const localDy = -dx * sin + dy * cos;

      const xSign = g.handleId.includes('e') ? 1 : (g.handleId.includes('w') ? -1 : 0);
      const ySign = g.handleId.includes('s') ? 1 : (g.handleId.includes('n') ? -1 : 0);
      const isCorner = xSign !== 0 && ySign !== 0;

      if (meta.type === 'icon') {
        const deltaW = xSign * localDx * 1.4;
        const deltaH = ySign * localDy * 1.4;
        const delta = isCorner ? (Math.abs(deltaW) > Math.abs(deltaH) ? deltaW : deltaH) : (xSign ? deltaW : deltaH);
        const nextSize = Math.round(Math.max(10, Math.min(320, g.startIconSize + delta)));
        changed = true;
        setHud(`${nextSize}px`);
        if (customEl) {
          site.updateCustomElement(selectedId, { size: nextSize }, { immediate: false });
        } else {
          site.updateElementOverride(selectedId, { size: nextSize }, { immediate: false });
        }
        return;
      }

      // Text element resize
      if (isCorner) {
        const scaleFromW = Math.max(0.35, (g.startW + xSign * localDx * 1.5) / g.startW);
        const scaleFromH = Math.max(0.35, (g.startH + ySign * localDy * 1.5) / g.startH);
        const scale = Math.abs(localDx) > Math.abs(localDy) ? scaleFromW : scaleFromH;
        const nextFs = Math.round(Math.max(10, Math.min(180, g.startFontSize * scale)));
        const nextW = Math.round(Math.max(36, Math.min(1200, g.startW * scale)));
        changed = true;
        setHud(`${nextFs}px`);
        if (customEl) {
          site.updateCustomElement(selectedId, { fontSize: nextFs, width: nextW }, { immediate: false });
        } else {
          site.updateElementOverride(selectedId, { fontSize: nextFs, width: nextW }, { immediate: false });
        }
      } else if (xSign !== 0) {
        const nextW = Math.round(Math.max(36, Math.min(1200, g.startW + xSign * localDx * 1.5)));
        changed = true;
        setHud(`عرض ${nextW}px`);
        if (customEl) {
          site.updateCustomElement(selectedId, { width: nextW }, { immediate: false });
        } else {
          site.updateElementOverride(selectedId, { width: nextW }, { immediate: false });
        }
      } else if (ySign !== 0) {
        const scale = Math.max(0.4, (g.startH + ySign * localDy * 1.5) / g.startH);
        const nextFs = Math.round(Math.max(10, Math.min(180, g.startFontSize * scale)));
        changed = true;
        setHud(`${nextFs}px`);
        if (customEl) {
          site.updateCustomElement(selectedId, { fontSize: nextFs }, { immediate: false });
        } else {
          site.updateElementOverride(selectedId, { fontSize: nextFs }, { immediate: false });
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      gestureRef.current = null;
      setHud('');
      if (changed) {
        pushUndoSnapshot(beforeSnapshot);
        site.flushLiveDesignSave();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startRotate = (e) => {
    if (!meta || !meta.node || !site) return;
    e.preventDefault();
    e.stopPropagation();
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    setEditingTextId(null);

    const rect = meta.node.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startPointerAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    const startRot = rotation;
    const beforeSnapshot = site.liveDesignRef.current;
    let changed = false;

    const onMove = (ev) => {
      const curAngle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * (180 / Math.PI);
      let delta = curAngle - startPointerAngle;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      let nextRot = startRot + delta;
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      if (ev.shiftKey) {
        nextRot = Math.round(nextRot / 15) * 15;
      } else if (Math.abs(nextRot) < 2.5) {
        nextRot = 0;
      } else {
        nextRot = Math.round(nextRot);
      }
      changed = true;
      setHud(`${nextRot}°`);
      if (customEl) {
        site.updateCustomElement(selectedId, { rotation: nextRot }, { immediate: false });
      } else {
        site.updateElementOverride(selectedId, { rotation: nextRot }, { immediate: false });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setHud('');
      if (changed) {
        pushUndoSnapshot(beforeSnapshot);
        site.flushLiveDesignSave();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  if (!selectedId || !box || !meta) return null;

  const isIcon = meta.type === 'icon';
  const visibleHandles = isIcon ? HANDLES.filter((h) => h.corner) : HANDLES;
  const barNearTop = box.cy - box.h / 2 < 64;

  return (
    <div
      data-live-overlay="true"
      className="live-selection-overlay"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 55,
      }}
    >
      {/* Rotated Bounding Frame */}
      <div
        style={{
          position: 'absolute',
          left: `${box.cx}px`,
          top: `${box.cy}px`,
          width: `${box.w + 10}px`,
          height: `${box.h + 10}px`,
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
          transformOrigin: 'center center',
          border: '2px solid var(--acc)',
          borderRadius: '8px',
          boxShadow: '0 0 0 1px rgba(0,0,0,0.45), 0 0 16px color-mix(in srgb, var(--acc) 35%, transparent)',
          pointerEvents: 'none',
        }}
      >
        {/* Center drag surface when NOT inline-editing */}
        {!isInlineEditing && (
          <div
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              e.stopPropagation();
              onMoveAction?.(selectedId, e, { allowTextEditOnClick: meta.type === 'text' });
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDoubleClick={(e) => {
              if (meta.type !== 'text') return;
              e.preventDefault();
              e.stopPropagation();
              setEditingTextId(selectedId);
            }}
            style={{
              position: 'absolute',
              inset: '4px',
              cursor: 'move',
              pointerEvents: 'auto',
            }}
            title="بکشید برای جابجایی"
          />
        )}

        {/* Rotation Stem & Knob */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            left: '50%',
            top: '-28px',
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            pointerEvents: 'auto',
          }}
        >
          <button
            type="button"
            onPointerDown={startRotate}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            aria-label="چرخش المان"
            title="چرخش (نگه‌داشتن Shift برای زاویه ۱۵ درجه)"
            className="w-6 h-6 rounded-full flex items-center justify-center shadow-md border-2 border-white cursor-grab active:cursor-grabbing"
            style={{ background: 'var(--acc)', color: '#14100c' }}
          >
            <RotateCw size={12} strokeWidth={2.5} />
          </button>
          <div style={{ width: '2px', height: '8px', background: 'var(--acc)' }} />
        </div>

        {/* Resize Handles */}
        {visibleHandles.map((h) => (
          <div
            key={h.id}
            role="presentation"
            onPointerDown={(e) => startResize(h.id, e)}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            title="تغییر اندازه"
            style={{
              position: 'absolute',
              left: `${h.x}%`,
              top: `${h.y}%`,
              width: h.corner ? '11px' : (h.x === 50 ? '18px' : '8px'),
              height: h.corner ? '11px' : (h.y === 50 ? '18px' : '8px'),
              transform: 'translate(-50%, -50%)',
              background: '#ffffff',
              border: '2px solid var(--acc)',
              borderRadius: h.corner ? '999px' : '4px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.45)',
              cursor: h.cursor,
              pointerEvents: 'auto',
            }}
          />
        ))}

        {/* Live Angle / Size HUD */}
        {hud && (
          <div
            className="px-2 py-0.5 rounded-md text-[11px] font-bold shadow-lg whitespace-nowrap"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '-28px',
              transform: `translateX(-50%) rotate(${-rotation}deg)`,
              background: '#111',
              color: '#fff',
              border: '1px solid var(--acc)',
              pointerEvents: 'none',
            }}
            dir="ltr"
          >
            {hud}
          </div>
        )}
      </div>

      {/* Floating Quick Toolbar (unrotated so buttons are always easy to click) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1 px-1.5 py-1 rounded-xl shadow-xl border"
        style={{
          position: 'absolute',
          left: `${Math.min(Math.max(box.cx, 110), Math.max(box.stageW - 110, 110))}px`,
          top: barNearTop ? `${box.cy + box.h / 2 + 18}px` : `${Math.max(8, box.cy - box.h / 2 - 58)}px`,
          transform: 'translateX(-50%)',
          background: 'var(--card)',
          borderColor: 'color-mix(in srgb, var(--acc) 45%, var(--line))',
          pointerEvents: 'auto',
          zIndex: 56,
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            setEditingTextId(null);
            onMoveAction?.(selectedId, e, { allowTextEditOnClick: false });
          }}
          className="px-2 py-1 rounded-lg text-[11px] font-medium hover:bg-[var(--bg)] inline-flex items-center gap-1 cursor-move"
          title="جابجایی المان"
        >
          <Move size={13} style={{ color: 'var(--acc)' }} />
          <span className="hidden sm:inline">جابجایی</span>
        </button>

        {meta.type === 'text' ? (
          <button
            type="button"
            onClick={() => setEditingTextId(isInlineEditing ? null : selectedId)}
            className="px-2 py-1 rounded-lg text-[11px] font-medium hover:bg-[var(--bg)] inline-flex items-center gap-1"
            style={isInlineEditing ? { background: 'color-mix(in srgb, var(--acc) 18%, transparent)', color: 'var(--acc)' } : undefined}
            title="ویرایش متن"
          >
            <Pencil size={13} />
            <span className="hidden sm:inline">{isInlineEditing ? 'پایان' : 'ویرایش'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openIconPicker(selectedId)}
            className="px-2 py-1 rounded-lg text-[11px] font-medium hover:bg-[var(--bg)] inline-flex items-center gap-1"
            title="تغییر آیکون"
          >
            <Sparkles size={13} style={{ color: 'var(--acc)' }} />
            <span className="hidden sm:inline">آیکون</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onDuplicateSelected?.(selectedId)}
          className="p-1.5 rounded-lg hover:bg-[var(--bg)] mut hover:text-[var(--ink)]"
          title="تکثیر المان"
          aria-label="تکثیر المان"
        >
          <Copy size={13} />
        </button>

        <button
          type="button"
          onClick={() => onDeleteSelected?.(selectedId)}
          className="px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 text-red-400 hover:bg-red-500/15"
          title="حذف کامل المان"
          aria-label="حذف کامل المان"
        >
          <Trash2 size={13} />
          <span>حذف</span>
        </button>
      </div>
    </div>
  );
}
