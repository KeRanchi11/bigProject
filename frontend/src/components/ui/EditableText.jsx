import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';

export function EditSafe({ as: NormalTag = 'button', editAs: EditTag = 'div', children, ...props }) {
  const { editMode } = useLiveEdit();
  if (!editMode) {
    return <NormalTag {...props}>{children}</NormalTag>;
  }
  const { href, target, rel, type, htmlFor, ...rest } = props;
  return <EditTag {...rest}>{children}</EditTag>;
}

export function useElementVisible(elementId, { textKey, value, fallback = '' } = {}) {
  const site = useSiteData();
  const { editMode } = useLiveEdit();
  if (!site || !elementId) return true;
  if (site.isElementDeleted(elementId)) return false;
  if (!editMode) {
    if (textKey) return site.t(textKey, fallback) !== '';
    if (value !== undefined && value !== null) return value !== '';
  }
  return true;
}

function normalizeText(raw, multiline) {
  const s = String(raw || '').replace(/\r/g, '');
  if (multiline) return s.replace(/\n$/, '');
  return s.replace(/\n+/g, ' ');
}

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

export default function EditableText({
  elementId,
  textKey,
  value,
  fallback = '',
  placeholder = 'کلیک برای ویرایش…',
  label,
  section = 'hero',
  onSave,
  multiline = false,
  as: Tag = 'span',
  className = '',
  style,
}) {
  const liveEdit = useLiveEdit();
  const { editMode } = liveEdit;
  const site = useSiteData();
  const elRef = useRef(null);
  const isEditingRef = useRef(false);
  const timerRef = useRef(null);
  const initialRef = useRef('');
  const lastSavedRef = useRef('');

  const effectiveId = elementId || textKey || '';
  const isDeleted = effectiveId && site ? site.isElementDeleted(effectiveId) : false;
  const ov = effectiveId && site ? site.getOverride(effectiveId) : {};

  const hasExplicitValue = value !== undefined && value !== null;
  const resolvedPublic = textKey && site
    ? site.t(textKey, fallback)
    : (hasExplicitValue ? value : fallback);

  const resolvedEdit = textKey && site
    ? site.rawText(textKey, fallback)
    : (hasExplicitValue ? value : fallback);

  const isSelected = Boolean(editMode && effectiveId && liveEdit.selectedId === effectiveId);
  const isEditingInline = Boolean(editMode && effectiveId && liveEdit.editingTextId === effectiveId);

  const commit = useCallback(async (nextRaw) => {
    const next = String(nextRaw ?? '').trim();
    if (next === lastSavedRef.current) return;
    lastSavedRef.current = next;
    try {
      if (onSave) {
        await onSave(next);
      } else if (textKey && site) {
        await site.saveSiteText(textKey, next);
      }
    } catch {
      site?.notify?.('خطا در ذخیره خودکار');
    }
  }, [onSave, site, textKey]);

  const commitRef = useRef(commit);
  commitRef.current = commit;
  const resolvedEditRef = useRef(String(resolvedEdit ?? ''));
  resolvedEditRef.current = String(resolvedEdit ?? '');

  useEffect(() => {
    if (!editMode || isDeleted || !elRef.current || isEditingRef.current) return;
    const text = resolvedEdit ?? '';
    if (elRef.current.textContent !== text) {
      elRef.current.textContent = text;
    }
    lastSavedRef.current = String(text).trim();
  }, [editMode, isDeleted, resolvedEdit, isEditingInline]);

  // Register/unregister strictly on identity/mount changes so inline onSave closures never cause transient unregistration.
  useEffect(() => {
    if (!editMode || isDeleted || !effectiveId) return undefined;
    const node = elRef.current;
    if (!node) return undefined;
    liveEdit.registerElement(effectiveId, {
      id: effectiveId,
      node,
      type: 'text',
      isCustom: false,
      section,
      label: label || placeholder || effectiveId,
      textKey: textKey || null,
      multiline,
      currentText: resolvedEditRef.current,
      commitText: (val) => commitRef.current(val),
      rotation: Number(ov.rotation || 0),
    });
    return () => liveEdit.unregisterElement(effectiveId, node);
  }, [editMode, isDeleted, effectiveId, section, liveEdit.registerElement, liveEdit.unregisterElement]);

  // Keep metadata fields in sync without unregistering the node.
  useEffect(() => {
    if (!editMode || isDeleted || !effectiveId || !elRef.current) return;
    liveEdit.registerElement(effectiveId, {
      id: effectiveId,
      node: elRef.current,
      type: 'text',
      isCustom: false,
      section,
      label: label || placeholder || effectiveId,
      textKey: textKey || null,
      multiline,
      currentText: String(resolvedEdit ?? ''),
      commitText: (val) => commitRef.current(val),
      rotation: Number(ov.rotation || 0),
    });
  }, [
    editMode,
    isDeleted,
    effectiveId,
    section,
    label,
    placeholder,
    textKey,
    multiline,
    resolvedEdit,
    ov.rotation,
    liveEdit.registerElement,
  ]);

  useEffect(() => {
    if (!isEditingInline || !elRef.current) return;
    const el = elRef.current;
    const raf = requestAnimationFrame(() => {
      placeCaretAtEnd(el);
    });
    return () => cancelAnimationFrame(raf);
  }, [isEditingInline]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const computedStyle = useMemo(() => {
    const s = { ...(style || {}) };
    const hasTransform = Boolean(ov.offsetX || ov.offsetY || ov.rotation || ov.width || ov.height);
    if ((editMode || hasTransform) && Tag === 'span' && !s.display) {
      s.display = 'inline-block';
    }
    if (ov.fontSize) s.fontSize = `${ov.fontSize}px`;
    if (ov.fontWeight) s.fontWeight = ov.fontWeight;
    if (ov.color) {
      s.color = ov.color;
      s.WebkitTextFillColor = ov.color;
      s.backgroundImage = 'none';
      s.WebkitBackgroundClip = 'border-box';
      s.backgroundClip = 'border-box';
    }
    if (ov.bgColor) {
      s.backgroundColor = ov.bgColor;
      if (!s.padding) s.padding = '2px 8px';
      if (!s.borderRadius) s.borderRadius = '8px';
    }
    if (ov.textAlign) s.textAlign = ov.textAlign;
    if (typeof ov.opacity === 'number') s.opacity = ov.opacity;
    if (ov.fontFamily) {
      s.fontFamily = `'${ov.fontFamily}', Vazirmatn, Tahoma, sans-serif`;
    }
    if (ov.glow === true) {
      const c = ov.color || 'var(--acc)';
      s.textShadow = `0 0 12px ${c}, 0 0 28px ${c}`;
    } else if (ov.glow === false) {
      s.textShadow = 'none';
      s.filter = 'none';
    }
    if (ov.width) {
      s.width = `${ov.width}px`;
      s.maxWidth = '100%';
    }
    if (ov.height) {
      s.minHeight = `${ov.height}px`;
    }
    const tx = Number(ov.offsetX || 0);
    const ty = Number(ov.offsetY || 0);
    const rot = Number(ov.rotation || 0);
    if (tx || ty || rot) {
      s.transform = `translate(${tx}px, ${ty}px)${rot ? ` rotate(${rot}deg)` : ''}`;
      s.transformOrigin = 'center center';
    }
    return Object.keys(s).length ? s : undefined;
  }, [editMode, ov, style, Tag]);

  if (isDeleted) return null;

  if (!editMode) {
    if (resolvedPublic === '' && !hasExplicitValue && !textKey) return null;
    if (resolvedPublic === '') return null;
    if (className || computedStyle || Tag !== 'span') {
      return <Tag className={className} style={computedStyle}>{resolvedPublic}</Tag>;
    }
    return <>{resolvedPublic}</>;
  }

  const handleFocus = (e) => {
    isEditingRef.current = true;
    const cur = normalizeText(e.currentTarget.innerText, multiline).trim();
    initialRef.current = cur;
    lastSavedRef.current = cur;
  };

  const handleInput = (e) => {
    const next = normalizeText(e.currentTarget.innerText, multiline);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      commit(next);
    }, 450);
  };

  const handleBlur = (e) => {
    isEditingRef.current = false;
    clearTimeout(timerRef.current);
    const finalVal = normalizeText(e.currentTarget.innerText, multiline).trim();
    if (e.currentTarget.textContent !== finalVal) {
      e.currentTarget.textContent = finalVal;
    }
    commit(finalVal);
    if (liveEdit.editingTextId === effectiveId) {
      liveEdit.setEditingTextId(null);
    }
  };

  const handleKeyDown = (e) => {
    e.stopPropagation();
    if (!multiline && e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      clearTimeout(timerRef.current);
      e.currentTarget.textContent = initialRef.current;
      commit(initialRef.current);
      isEditingRef.current = false;
      e.currentTarget.blur();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const plain = e.clipboardData?.getData('text/plain') || '';
    const cleaned = multiline ? plain : plain.replace(/[\r\n]+/g, ' ');
    if (typeof document.execCommand === 'function') {
      document.execCommand('insertText', false, cleaned);
    } else {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(cleaned));
        range.collapse(false);
      }
    }
  };

  const handlePointerDown = (e) => {
    if (liveEdit.placeMode) return;
    if (isEditingInline) {
      e.stopPropagation();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    liveEdit.startDirectMove(effectiveId, e, { allowTextEditOnClick: true });
  };

  const handleClick = (e) => {
    if (liveEdit.placeMode) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDoubleClick = (e) => {
    if (liveEdit.placeMode) return;
    e.preventDefault();
    e.stopPropagation();
    liveEdit.setSelectedId(effectiveId);
    liveEdit.setEditingTextId(effectiveId);
  };

  return (
    <Tag
      ref={elRef}
      data-live-el={effectiveId || undefined}
      contentEditable={isEditingInline || undefined}
      suppressContentEditableWarning
      role={isEditingInline ? 'textbox' : undefined}
      aria-multiline={isEditingInline && multiline ? true : undefined}
      data-placeholder={placeholder}
      className={
        'editable-text '
        + (isSelected ? 'is-live-selected ' : '')
        + (isEditingInline ? 'is-live-editing ' : '')
        + className
      }
      style={computedStyle}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onMouseDown={(e) => { if (!liveEdit.placeMode) e.stopPropagation(); }}
      onTouchStart={(e) => { if (!liveEdit.placeMode) e.stopPropagation(); }}
      onFocus={isEditingInline ? handleFocus : undefined}
      onInput={isEditingInline ? handleInput : undefined}
      onBlur={isEditingInline ? handleBlur : undefined}
      onKeyDown={isEditingInline ? handleKeyDown : undefined}
      onPaste={isEditingInline ? handlePaste : undefined}
    />
  );
}
