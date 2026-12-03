import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';
import { getCatalogIconComponent } from '../../lib/iconCatalog';

function placeCaretAtEnd(el) {
  if (!el || typeof window === 'undefined') return;
  try {
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  } catch {
    el.focus?.();
  }
}

export default function CustomDesignElement({ element }) {
  const liveEdit = useLiveEdit();
  const { editMode } = liveEdit;
  const site = useSiteData();
  const elRef = useRef(null);
  const isFocusedRef = useRef(false);
  const initialRef = useRef('');
  const isEditingInline = Boolean(editMode && liveEdit.editingTextId === element.id && element.type === 'text');
  const isSelected = Boolean(editMode && liveEdit.selectedId === element.id);

  const commitText = useCallback((raw) => {
    const clean = String(raw ?? '').replace(/\r/g, '').trim();
    if (clean === (element.text || '')) return;
    site?.updateCustomElement(element.id, { text: clean }, { immediate: true });
  }, [element.id, element.text, site]);

  const commitRef = useRef(commitText);
  commitRef.current = commitText;

  useEffect(() => {
    if (!editMode || !elRef.current) return undefined;
    const node = elRef.current;
    liveEdit.registerElement(element.id, {
      id: element.id,
      node,
      type: element.type,
      isCustom: true,
      section: element.section,
      label: element.type === 'icon' ? (element.iconName || 'آیکون') : (element.text || 'متن سفارشی'),
      multiline: true,
      currentText: element.text || '',
      commitText: (val) => commitRef.current(val),
      rotation: Number(element.rotation || 0),
    });
    return () => liveEdit.unregisterElement(element.id, node);
  }, [editMode, element.id, element.type, element.section, liveEdit.registerElement, liveEdit.unregisterElement]);

  useEffect(() => {
    if (!editMode || !elRef.current) return;
    liveEdit.registerElement(element.id, {
      id: element.id,
      node: elRef.current,
      type: element.type,
      isCustom: true,
      section: element.section,
      label: element.type === 'icon' ? (element.iconName || 'آیکون') : (element.text || 'متن سفارشی'),
      multiline: true,
      currentText: element.text || '',
      commitText: (val) => commitRef.current(val),
      rotation: Number(element.rotation || 0),
    });
  }, [
    editMode,
    element.id,
    element.type,
    element.section,
    element.iconName,
    element.text,
    element.rotation,
    liveEdit.registerElement,
  ]);

  useEffect(() => {
    if (!editMode || element.type !== 'text' || !elRef.current || isFocusedRef.current) return;
    const txt = element.text ?? '';
    if (elRef.current.textContent !== txt) {
      elRef.current.textContent = txt;
    }
  }, [editMode, element.type, element.text, isEditingInline]);

  useEffect(() => {
    if (!isEditingInline || !elRef.current) return;
    const node = elRef.current;
    const raf = requestAnimationFrame(() => placeCaretAtEnd(node));
    return () => cancelAnimationFrame(raf);
  }, [isEditingInline]);

  const wrapperStyle = useMemo(() => {
    const rot = Number(element.rotation || 0);
    const s = {
      position: 'absolute',
      left: `${element.xPct ?? 50}%`,
      top: `${element.yPx ?? 40}px`,
      transform: `translate(-50%, -50%)${rot ? ` rotate(${rot}deg)` : ''}`,
      transformOrigin: 'center center',
      zIndex: element.zIndex ?? 25,
      opacity: element.opacity ?? 1,
      pointerEvents: 'auto',
    };

    if (element.type === 'text') {
      s.fontSize = `${element.fontSize || 20}px`;
      s.fontWeight = element.fontWeight || 700;
      s.textAlign = element.textAlign || 'center';
      s.lineHeight = 1.45;
      s.whiteSpace = 'pre-wrap';
      s.wordBreak = 'break-word';
      s.color = element.color || 'var(--ink)';
      if (element.fontFamily) {
        s.fontFamily = `'${element.fontFamily}', Vazirmatn, Tahoma, sans-serif`;
      }
      if (element.width) {
        s.width = `${element.width}px`;
        s.maxWidth = 'calc(100vw - 24px)';
      } else {
        s.maxWidth = 'min(90vw, 680px)';
      }
      if (element.height) s.minHeight = `${element.height}px`;
      if (element.bgColor) {
        s.backgroundColor = element.bgColor;
        s.padding = '6px 14px';
        s.borderRadius = '12px';
      }
      if (element.glow) {
        const c = element.color || 'var(--acc)';
        s.textShadow = `0 0 12px ${c}, 0 0 28px ${c}`;
      }
    } else {
      s.display = 'inline-flex';
      s.alignItems = 'center';
      s.justifyContent = 'center';
      s.lineHeight = 0;
      s.color = element.color || 'var(--acc)';
      if (element.bgColor) {
        s.backgroundColor = element.bgColor;
        s.padding = '10px';
        s.borderRadius = '14px';
      }
      if (element.glow) {
        const c = element.color || 'var(--acc)';
        s.filter = `drop-shadow(0 0 10px ${c}) drop-shadow(0 0 24px ${c})`;
      }
    }
    return s;
  }, [element]);

  const handlePointerDown = (e) => {
    if (!editMode || liveEdit.placeMode) return;
    if (isEditingInline) {
      e.stopPropagation();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    liveEdit.startDirectMove(element.id, e, { allowTextEditOnClick: element.type === 'text' });
  };

  const handleDoubleClick = (e) => {
    if (!editMode || liveEdit.placeMode || element.type !== 'text') return;
    e.preventDefault();
    e.stopPropagation();
    liveEdit.setSelectedId(element.id);
    liveEdit.setEditingTextId(element.id);
  };

  if (element.type === 'icon') {
    const IconComp = getCatalogIconComponent(element.iconName);
    return (
      <div
        ref={elRef}
        data-live-el={editMode ? element.id : undefined}
        className={(editMode ? 'editable-icon custom-live-el ' : '') + (isSelected ? 'is-live-selected ' : '')}
        style={wrapperStyle}
        onClick={editMode ? (e) => { if (!liveEdit.placeMode) { e.preventDefault(); e.stopPropagation(); } } : undefined}
        onPointerDown={editMode ? handlePointerDown : undefined}
        onMouseDown={editMode ? (e) => { if (!liveEdit.placeMode) e.stopPropagation(); } : undefined}
        onTouchStart={editMode ? (e) => { if (!liveEdit.placeMode) e.stopPropagation(); } : undefined}
      >
        <IconComp size={Number(element.size || 40)} strokeWidth={Number(element.strokeWidth || 2)} />
      </div>
    );
  }

  if (!editMode) {
    if (!element.text) return null;
    return (
      <div className="custom-live-el" style={wrapperStyle}>
        {element.text}
      </div>
    );
  }

  return (
    <div
      ref={elRef}
      data-live-el={element.id}
      contentEditable={isEditingInline || undefined}
      suppressContentEditableWarning
      role={isEditingInline ? 'textbox' : undefined}
      aria-multiline={isEditingInline ? true : undefined}
      data-placeholder="متن خود را بنویسید…"
      className={
        'editable-text custom-live-el '
        + (isSelected ? 'is-live-selected ' : '')
        + (isEditingInline ? 'is-live-editing ' : '')
      }
      style={wrapperStyle}
      onClick={(e) => { if (!liveEdit.placeMode) { e.preventDefault(); e.stopPropagation(); } }}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onMouseDown={(e) => { if (!liveEdit.placeMode) e.stopPropagation(); }}
      onTouchStart={(e) => { if (!liveEdit.placeMode) e.stopPropagation(); }}
      onFocus={isEditingInline ? (e) => { isFocusedRef.current = true; initialRef.current = e.currentTarget.innerText; } : undefined}
      onBlur={isEditingInline ? (e) => {
        isFocusedRef.current = false;
        const finalText = e.currentTarget.innerText.replace(/\r/g, '').trim();
        if (e.currentTarget.textContent !== finalText) e.currentTarget.textContent = finalText;
        commitText(finalText);
        if (liveEdit.editingTextId === element.id) liveEdit.setEditingTextId(null);
      } : undefined}
      onKeyDown={isEditingInline ? (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          e.currentTarget.textContent = initialRef.current;
          e.currentTarget.blur();
        }
      } : undefined}
      onPaste={isEditingInline ? (e) => {
        e.preventDefault();
        const plain = e.clipboardData?.getData('text/plain') || '';
        if (typeof document.execCommand === 'function') {
          document.execCommand('insertText', false, plain);
        }
      } : undefined}
    />
  );
}
