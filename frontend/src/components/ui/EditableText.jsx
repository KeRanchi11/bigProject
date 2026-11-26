import { useCallback, useEffect, useRef } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';

export function EditSafe({ as: NormalTag = 'button', editAs: EditTag = 'div', children, ...props }) {
  const { editMode } = useLiveEdit();
  if (!editMode) {
    return <NormalTag {...props}>{children}</NormalTag>;
  }
  const { href, target, rel, type, htmlFor, ...rest } = props;
  return <EditTag {...rest}>{children}</EditTag>;
}

function normalizeText(raw, multiline) {
  const s = String(raw || '').replace(/\r/g, '');
  if (multiline) return s.replace(/\n$/, '');
  return s.replace(/\n+/g, ' ');
}

export default function EditableText({
  textKey,
  value,
  fallback = '',
  placeholder = 'کلیک برای ویرایش…',
  onSave,
  multiline = false,
  as: Tag = 'span',
  className = '',
  style,
}) {
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const elRef = useRef(null);
  const isEditingRef = useRef(false);
  const timerRef = useRef(null);
  const initialRef = useRef('');
  const lastSavedRef = useRef('');

  const resolvedPublic = textKey && site
    ? site.t(textKey, fallback)
    : (value !== undefined && value !== null && value !== '' ? value : fallback);

  const resolvedEdit = textKey && site
    ? site.rawText(textKey, fallback)
    : (value !== undefined && value !== null && value !== '' ? value : fallback);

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

  useEffect(() => {
    if (!editMode || !elRef.current || isEditingRef.current) return;
    const text = resolvedEdit ?? '';
    if (elRef.current.textContent !== text) {
      elRef.current.textContent = text;
    }
    lastSavedRef.current = String(text).trim();
  }, [editMode, resolvedEdit]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  if (!editMode) {
    if (className || style || Tag !== 'span') {
      return <Tag className={className} style={style}>{resolvedPublic}</Tag>;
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
    }, 600);
  };

  const handleBlur = (e) => {
    isEditingRef.current = false;
    clearTimeout(timerRef.current);
    const finalVal = normalizeText(e.currentTarget.innerText, multiline).trim();
    if (e.currentTarget.textContent !== finalVal) {
      e.currentTarget.textContent = finalVal;
    }
    commit(finalVal);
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

  const stopBubble = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <Tag
      ref={elRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={multiline || undefined}
      data-placeholder={placeholder}
      className={('editable-text ' + className).trim()}
      style={style}
      onClick={stopBubble}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onFocus={handleFocus}
      onInput={handleInput}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
    />
  );
}
