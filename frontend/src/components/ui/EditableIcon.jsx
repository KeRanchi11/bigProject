import { useEffect, useMemo, useRef } from 'react';
import { useLiveEdit, useSiteData } from '../../context/SiteDataContext';
import { getCatalogIconComponent } from '../../lib/iconCatalog';

export default function EditableIcon({
  elementId,
  defaultIcon = 'Sparkles',
  size = 16,
  strokeWidth = 2,
  className = '',
  style,
  section = 'hero',
  label,
  ariaHidden = true,
}) {
  const liveEdit = useLiveEdit();
  const { editMode } = liveEdit;
  const site = useSiteData();
  const wrapRef = useRef(null);

  const isDeleted = elementId && site ? site.isElementDeleted(elementId) : false;
  const ov = elementId && site ? site.getOverride(elementId) : {};

  const iconName = ov.iconName || defaultIcon;
  const finalSize = Number(ov.size || size);
  const finalStroke = Number(ov.strokeWidth || strokeWidth);
  const IconComp = getCatalogIconComponent(iconName);

  useEffect(() => {
    if (!editMode || isDeleted || !elementId) return undefined;
    const node = wrapRef.current;
    if (!node) return undefined;
    liveEdit.registerElement(elementId, {
      id: elementId,
      node,
      type: 'icon',
      isCustom: false,
      section,
      label: label || iconName,
      defaultIcon,
      defaultSize: size,
      defaultStrokeWidth: strokeWidth,
      defaultColor: style?.color || '',
      rotation: Number(ov.rotation || 0),
    });
    return () => liveEdit.unregisterElement(elementId, node);
  }, [editMode, isDeleted, elementId, section, liveEdit.registerElement, liveEdit.unregisterElement]);

  useEffect(() => {
    if (!editMode || isDeleted || !elementId || !wrapRef.current) return;
    liveEdit.registerElement(elementId, {
      id: elementId,
      node: wrapRef.current,
      type: 'icon',
      isCustom: false,
      section,
      label: label || iconName,
      defaultIcon,
      defaultSize: size,
      defaultStrokeWidth: strokeWidth,
      defaultColor: style?.color || '',
      rotation: Number(ov.rotation || 0),
    });
  }, [
    editMode,
    isDeleted,
    elementId,
    section,
    label,
    iconName,
    defaultIcon,
    size,
    strokeWidth,
    style?.color,
    ov.rotation,
    liveEdit.registerElement,
  ]);

  const wrapperStyle = useMemo(() => {
    const s = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      lineHeight: 0,
      flexShrink: 0,
      ...(style || {}),
    };
    if (ov.color) s.color = ov.color;
    if (ov.bgColor) {
      s.backgroundColor = ov.bgColor;
      s.padding = '5px';
      s.borderRadius = '10px';
    }
    if (typeof ov.opacity === 'number') s.opacity = ov.opacity;
    if (ov.glow === true) {
      const c = ov.color || style?.color || 'var(--acc)';
      s.filter = `drop-shadow(0 0 8px ${c}) drop-shadow(0 0 18px ${c})`;
    } else if (ov.glow === false) {
      s.filter = 'none';
    }
    const tx = Number(ov.offsetX || 0);
    const ty = Number(ov.offsetY || 0);
    const rot = Number(ov.rotation || 0);
    if (tx || ty || rot) {
      s.transform = `translate(${tx}px, ${ty}px)${rot ? ` rotate(${rot}deg)` : ''}`;
      s.transformOrigin = 'center center';
    }
    return s;
  }, [ov, style]);

  if (isDeleted) return null;

  const isSelected = Boolean(editMode && elementId && liveEdit.selectedId === elementId);

  const handlePointerDown = (e) => {
    if (!editMode || liveEdit.placeMode) return;
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    liveEdit.startDirectMove(elementId, e);
  };

  const handleClick = (e) => {
    if (!editMode || liveEdit.placeMode) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <span
      ref={wrapRef}
      data-live-el={editMode && elementId ? elementId : undefined}
      className={
        (editMode ? 'editable-icon ' : '')
        + (isSelected ? 'is-live-selected ' : '')
        + className
      }
      style={wrapperStyle}
      aria-hidden={ariaHidden || undefined}
      onClick={editMode ? handleClick : undefined}
      onPointerDown={editMode ? handlePointerDown : undefined}
      onMouseDown={editMode ? (e) => { if (!liveEdit.placeMode) e.stopPropagation(); } : undefined}
      onTouchStart={editMode ? (e) => { if (!liveEdit.placeMode) e.stopPropagation(); } : undefined}
    >
      <IconComp size={finalSize} strokeWidth={finalStroke} />
    </span>
  );
}
