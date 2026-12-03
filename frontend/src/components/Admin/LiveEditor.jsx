import {
  AlertCircle,
  Check,
  Crosshair,
  Loader2,
  MousePointerClick,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import IconPickerModal from './IconPickerModal';
import LiveElementInspector from './LiveElementInspector';
import LiveSelectionOverlay from './LiveSelectionOverlay';

const PREVIEW_PAGES = [
  ['home', 'صفحه اصلی'],
  ['price', 'محاسبه قیمت'],
  ['fonts', 'پیش‌نمایش فونت'],
];

const BUILTIN_LABELS = {
  'header.brandName': 'نام برند در هدر',
  'header.cta': 'دکمه مشاوره هدر',
  'header.adminBtn': 'دکمه ورود مدیر',
  'icon.header.brand': 'آیکون برند هدر',
  'icon.header.theme': 'آیکون تغییر تم',
  'nav.gallery': 'منوی نمونه‌کارها',
  'nav.aiDesign': 'منوی طراحی هوشمند',
  'nav.about': 'منوی درباره ما',
  'nav.contact': 'منوی تماس',
  'nav.price': 'منوی محاسبه قیمت',
  'nav.fonts': 'منوی پیش‌نمایش فونت',
  'hero.eyebrow': 'عنوان کوچک هیرو',
  'hero.headline1': 'تیتر اول هیرو',
  'hero.headline2': 'تیتر دوم هیرو',
  'hero.description': 'توضیحات هیرو',
  'hero.cta': 'دکمه اصلی هیرو',
  'hero.secondaryCta': 'دکمه دوم هیرو',
  'hero.proof_number': 'عدد آمار هیرو',
  'hero.proof_text': 'متن آمار هیرو',
  'hero.neon_small': 'متن کوچک تابلو نئون',
  'hero.neon_line1': 'خط اول تابلو نئون',
  'hero.neon_line2': 'خط دوم تابلو نئون',
  'icon.slider.eyebrow': 'آیکون منتخب‌ها',
  'icon.slider.prev': 'آیکون قبلی اسلایدر',
  'icon.slider.next': 'آیکون بعدی اسلایدر',
  'slider.eyebrow': 'عنوان کوچک اسلایدر',
  'slider.title': 'تیتر اسلایدر',
  'slider.dragHint': 'راهنمای چرخش اسلایدر',
  'icon.gallery.search': 'آیکون جست‌وجو گالری',
  'icon.gallery.business': 'آیکون کسب‌وکار گالری',
  'icon.gallery.businessChevron': 'آیکون فلش کسب‌وکار',
  'icon.gallery.loadMore': 'آیکون مشاهده بیشتر',
  'gallery.businessFilterLabel': 'دکمه نوع کسب‌وکار',
  'gallery.allCategory': 'برچسب همه دسته‌ها',
  'gallery.loadMoreBtn': 'دکمه مشاهده بیشتر',
  'icon.aiDesign.eyebrow': 'آیکون طراحی هوشمند',
  'icon.aiDesign.location': 'آیکون آپلود عکس محل',
  'icon.aiDesign.submit': 'آیکون دکمه طراحی کن',
  'icon.aiDesign.ticket': 'آیکون کد اعتبار',
  'aiDesign.eyebrow': 'عنوان کوچک طراحی هوشمند',
  'aiDesign.title': 'تیتر طراحی هوشمند',
  'aiDesign.subtitle': 'زیرتیتر طراحی هوشمند',
  'aiDesign.submitBtn': 'متن دکمه طراحی کن',
  'about.eyebrow': 'عنوان کوچک درباره ما',
  'about.headline1': 'تیتر اول درباره ما',
  'about.headline2': 'تیتر دوم درباره ما',
  'about.description': 'توضیحات درباره ما',
  'about.imagePlaceholder': 'متن جایگزین تصویر درباره ما',
  'contact.eyebrow': 'عنوان کوچک تماس',
  'contact.headline1': 'تیتر اول تماس',
  'contact.headline2': 'تیتر دوم تماس',
  'contact.description': 'توضیحات تماس',
  'contact.whatsappBtn': 'دکمه واتساپ تماس',
  'contact.instagramBtn': 'دکمه اینستاگرام تماس',
  'contact.submitBtn': 'دکمه ارسال فرم تماس',
  'contact.note': 'توضیح زیر فرم تماس',
  'icon.footer.phone': 'آیکون تلفن فوتر',
  'icon.footer.instagram': 'آیکون اینستاگرام فوتر',
  'icon.footer.address': 'آیکون آدرس فوتر',
  'footer.phone': 'شماره تماس فوتر',
  'footer.insta_label': 'آیدی اینستاگرام فوتر',
  'footer.address': 'آدرس فوتر',
  'footer.slogan': 'شعار فوتر',
  'footer.copyright': 'کپی‌رایت فوتر',
  'footer.brandName': 'نام برند در فوتر',
  'footer.adminBtn': 'دکمه ورود مدیر فوتر',
};

function findSectionAndCoordsAtPoint(stageEl, clientX, clientY) {
  if (!stageEl) return { section: 'hero', xPct: 50, yPx: 80 };
  const sections = Array.from(stageEl.querySelectorAll('[data-live-section]'));
  if (!sections.length) return { section: 'hero', xPct: 50, yPx: 80 };

  let target = sections.find((sec) => {
    const r = sec.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  });

  if (!target) {
    let bestDist = Infinity;
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      const dist = Math.abs(clientY - cy);
      if (dist < bestDist) {
        bestDist = dist;
        target = sec;
      }
    }
  }

  const r = target.getBoundingClientRect();
  const xPct = Math.round(((clientX - r.left) / Math.max(r.width, 40)) * 10000) / 100;
  const yPx = Math.round(clientY - r.top);
  return {
    section: target.getAttribute('data-live-section') || 'hero',
    xPct: Math.max(4, Math.min(96, xPct)),
    yPx: Math.max(12, Math.min(Math.max(r.height - 12, 24), yPx)),
  };
}

function findViewportCenterPlacement(stageEl, previewPage) {
  const defaultSection = previewPage === 'price' ? 'price' : (previewPage === 'fonts' ? 'fonts' : 'hero');
  if (!stageEl) return { section: defaultSection, xPct: 50, yPx: 90 };
  const sections = Array.from(stageEl.querySelectorAll('[data-live-section]'));
  if (!sections.length) return { section: defaultSection, xPct: 50, yPx: 90 };

  const viewMidY = window.innerHeight / 2;
  let chosen = sections.find((sec) => {
    const r = sec.getBoundingClientRect();
    return r.height > 20 && r.top <= viewMidY && r.bottom >= viewMidY;
  });

  if (!chosen) {
    let bestDist = Infinity;
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      if (r.height < 20) continue;
      const mid = r.top + r.height / 2;
      const dist = Math.abs(mid - viewMidY);
      if (dist < bestDist) {
        bestDist = dist;
        chosen = sec;
      }
    }
  }

  if (!chosen) return { section: defaultSection, xPct: 50, yPx: 90 };
  const r = chosen.getBoundingClientRect();
  const localY = viewMidY - r.top;
  const clampedY = Math.round(Math.max(28, Math.min(Math.max(r.height - 28, 36), localY)));
  return {
    section: chosen.getAttribute('data-live-section') || defaultSection,
    xPct: 50,
    yPx: clampedY,
  };
}

export default function LiveEditor() {
  const site = useSiteData();
  const [previewPage, setPreviewPage] = useState('home');
  const [previewSelectedId, setPreviewSelectedId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [editingTextId, setEditingTextId] = useState(null);
  const [placeMode, setPlaceMode] = useState(null); // null | { type: 'text' } | { type: 'icon', iconName: string }
  const [iconPickerState, setIconPickerState] = useState({ open: false, mode: 'add', targetId: null, point: null });
  const [deletedMenuOpen, setDeletedMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null); // { x, y, clientX, clientY }
  const [registryVersion, setRegistryVersion] = useState(0);
  const [undoDepth, setUndoDepth] = useState(0);
  const [redoDepth, setRedoDepth] = useState(0);

  const stageRef = useRef(null);
  const elementsRef = useRef(new Map());
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const editingTextIdRef = useRef(editingTextId);
  editingTextIdRef.current = editingTextId;

  const pushUndoSnapshot = useCallback((snapshot) => {
    if (!snapshot) return;
    const serialized = JSON.stringify(snapshot);
    const stack = undoStackRef.current;
    if (stack.length && JSON.stringify(stack[stack.length - 1]) === serialized) return;
    undoStackRef.current = [...stack.slice(-39), JSON.parse(serialized)];
    redoStackRef.current = [];
    setUndoDepth(undoStackRef.current.length);
    setRedoDepth(0);
  }, []);

  const handleUndo = useCallback(() => {
    if (!site || !undoStackRef.current.length) return;
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-39), JSON.parse(JSON.stringify(site.liveDesignRef.current))];
    setUndoDepth(undoStackRef.current.length);
    setRedoDepth(redoStackRef.current.length);
    setEditingTextId(null);
    site.replaceLiveDesign(prev);
    site.notify?.('بازگشت به مرحله قبل');
  }, [site]);

  const handleRedo = useCallback(() => {
    if (!site || !redoStackRef.current.length) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-39), JSON.parse(JSON.stringify(site.liveDesignRef.current))];
    setUndoDepth(undoStackRef.current.length);
    setRedoDepth(redoStackRef.current.length);
    setEditingTextId(null);
    site.replaceLiveDesign(next);
    site.notify?.('انجام مجدد تغییر');
  }, [site]);

  const registerElement = useCallback((id, meta) => {
    const prev = elementsRef.current.get(id);
    elementsRef.current.set(id, meta);
    if (!prev || prev.node !== meta.node) {
      setRegistryVersion((v) => v + 1);
    }
  }, []);

  const unregisterElement = useCallback((id, node) => {
    const cur = elementsRef.current.get(id);
    if (cur && cur.node === node) {
      elementsRef.current.delete(id);
      setRegistryVersion((v) => v + 1);
    }
  }, []);

  const getRegisteredElement = useCallback((id) => elementsRef.current.get(id) || null, []);
  const getAllRegisteredElements = useCallback(() => Array.from(elementsRef.current.values()), []);

  const handleDeleteSelected = useCallback((id = selectedIdRef.current) => {
    if (!id || !site) return;
    pushUndoSnapshot(site.liveDesignRef.current);
    site.deleteDesignElement(id);
    setEditingTextId(null);
    setSelectedId((cur) => (cur === id ? null : cur));
    site.notify?.('المان به طور کامل حذف شد');
  }, [pushUndoSnapshot, site]);

  const handleDuplicateSelected = useCallback((id = selectedIdRef.current) => {
    if (!id || !site) return;
    const reg = elementsRef.current.get(id);
    let fallbackMeta = null;
    if (reg && !reg.isCustom && reg.node) {
      const secEl = reg.node.closest('[data-live-section]');
      const secId = secEl?.getAttribute('data-live-section') || reg.section || 'hero';
      const secRect = secEl?.getBoundingClientRect();
      const nodeRect = reg.node.getBoundingClientRect();
      const cs = window.getComputedStyle(reg.node);
      fallbackMeta = {
        type: reg.type,
        section: secId,
        xPct: secRect ? Math.round(((nodeRect.left + nodeRect.width / 2 - secRect.left) / Math.max(secRect.width, 40)) * 100) : 50,
        yPx: secRect ? Math.round(nodeRect.top + nodeRect.height / 2 - secRect.top) : 80,
        currentText: reg.currentText ?? reg.node.textContent ?? '',
        computedFontSize: Math.round(parseFloat(cs.fontSize || '18')) || 18,
        computedFontWeight: Number(cs.fontWeight || 700) || 700,
        defaultColor: reg.defaultColor || cs.color || '',
        defaultIcon: reg.defaultIcon || 'Sparkles',
        defaultSize: reg.defaultSize || 24,
        defaultStrokeWidth: reg.defaultStrokeWidth || 2,
      };
    }
    pushUndoSnapshot(site.liveDesignRef.current);
    const newId = site.duplicateDesignElement(id, fallbackMeta);
    if (newId) {
      setEditingTextId(null);
      setSelectedId(newId);
      site.notify?.('المان تکثیر شد');
    }
  }, [pushUndoSnapshot, site]);

  const startDirectMove = useCallback((id, e, { allowTextEditOnClick = false } = {}) => {
    if (!site || !id) return;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active && active.isContentEditable && active.getAttribute('data-live-el') !== id) {
      active.blur();
    }
    const wasSelected = selectedIdRef.current === id;
    setSelectedId(id);
    if (editingTextIdRef.current && editingTextIdRef.current !== id) {
      setEditingTextId(null);
    }
    setContextMenu(null);

    const curDesign = site.liveDesignRef.current;
    const customEl = (curDesign.customElements || []).find((el) => el.id === id) || null;
    const ov = !customEl ? (curDesign.overrides?.[id] || {}) : null;

    const reg = elementsRef.current.get(id);
    const secNode = customEl
      ? stageRef.current?.querySelector(`[data-live-section="${customEl.section}"]`)
      : null;
    const secRect = secNode?.getBoundingClientRect() || { width: 800, height: 400 };

    const startX = e.clientX;
    const startY = e.clientY;
    const startXPct = customEl ? Number(customEl.xPct ?? 50) : 50;
    const startYPx = customEl ? Number(customEl.yPx ?? 40) : 40;
    const startOffX = ov ? Number(ov.offsetX || 0) : 0;
    const startOffY = ov ? Number(ov.offsetY || 0) : 0;
    const beforeSnapshot = curDesign;
    let moved = false;

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        setEditingTextId(null);
      }
      if (!moved) return;

      if (customEl) {
        const nextXPct = startXPct + (dx / Math.max(secRect.width, 80)) * 100;
        const nextYPx = startYPx + dy;
        site.updateCustomElement(
          id,
          { xPct: Math.round(nextXPct * 100) / 100, yPx: Math.round(nextYPx) },
          { immediate: false }
        );
      } else {
        site.updateElementOverride(
          id,
          { offsetX: Math.round(startOffX + dx), offsetY: Math.round(startOffY + dy) },
          { immediate: false }
        );
      }
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (moved) {
        // If custom element was dragged over a different section, smoothly re-anchor it there
        if (customEl && stageRef.current && reg?.node) {
          const dropInfo = findSectionAndCoordsAtPoint(stageRef.current, ev.clientX, ev.clientY);
          if (dropInfo.section && dropInfo.section !== customEl.section) {
            const targetSec = stageRef.current.querySelector(`[data-live-section="${dropInfo.section}"]`);
            const nodeRect = reg.node.getBoundingClientRect();
            const targetRect = targetSec?.getBoundingClientRect();
            if (targetRect) {
              const newXPct = Math.round(((nodeRect.left + nodeRect.width / 2 - targetRect.left) / Math.max(targetRect.width, 40)) * 10000) / 100;
              const newYPx = Math.round(nodeRect.top + nodeRect.height / 2 - targetRect.top);
              site.updateCustomElement(id, {
                section: dropInfo.section,
                xPct: Math.max(-10, Math.min(110, newXPct)),
                yPx: Math.max(-100, newYPx),
              }, { immediate: false });
            }
          }
        }
        pushUndoSnapshot(beforeSnapshot);
        site.flushLiveDesignSave();
        return;
      }

      if (allowTextEditOnClick && (ev.detail >= 2 || wasSelected)) {
        setEditingTextId(id);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [pushUndoSnapshot, site]);

  const handleStagePointerDown = useCallback((e) => {
    if (placeMode) return;
    const target = e.target;
    if (target && typeof target.closest === 'function') {
      if (target.closest('[data-live-el], [data-live-overlay], [data-live-inspector], [data-live-menu], input, textarea, select, [contenteditable="true"]')) {
        return;
      }
    }
    setSelectedId(null);
    setEditingTextId(null);
    setContextMenu(null);
    setDeletedMenuOpen(false);
  }, [placeMode]);

  const insertNewText = useCallback((placement) => {
    if (!site) return;
    const pos = placement || findViewportCenterPlacement(stageRef.current, previewPage);
    pushUndoSnapshot(site.liveDesignRef.current);
    const created = site.addCustomElement({
      type: 'text',
      section: pos.section,
      xPct: pos.xPct,
      yPx: pos.yPx,
      text: 'متن جدید',
      fontSize: 22,
      fontWeight: 700,
      color: '',
      bgColor: '',
      textAlign: 'center',
      glow: false,
      opacity: 1,
    });
    setPlaceMode(null);
    setSelectedId(created.id);
    setEditingTextId(null);
    site.notify?.('متن جدید اضافه شد — می‌توانید آن را جابجا، ویرایش یا حذف کنید');
  }, [previewPage, pushUndoSnapshot, site]);

  const insertNewIcon = useCallback((iconName, placement) => {
    if (!site) return;
    const pos = placement || findViewportCenterPlacement(stageRef.current, previewPage);
    pushUndoSnapshot(site.liveDesignRef.current);
    const created = site.addCustomElement({
      type: 'icon',
      section: pos.section,
      xPct: pos.xPct,
      yPx: pos.yPx,
      iconName: iconName || 'Sparkles',
      size: 44,
      strokeWidth: 2,
      color: 'var(--acc)',
      bgColor: '',
      glow: false,
      opacity: 1,
    });
    setPlaceMode(null);
    setEditingTextId(null);
    setSelectedId(created.id);
    site.notify?.('آیکون جدید اضافه شد');
  }, [previewPage, pushUndoSnapshot, site]);

  const openIconPicker = useCallback((targetId = null, point = null) => {
    setIconPickerState({
      open: true,
      mode: targetId ? 'swap' : 'add',
      targetId,
      point,
    });
  }, []);

  const handleIconPicked = useCallback((iconName) => {
    const st = iconPickerState;
    setIconPickerState({ open: false, mode: 'add', targetId: null, point: null });
    if (!site) return;

    if (st.mode === 'swap' && st.targetId) {
      pushUndoSnapshot(site.liveDesignRef.current);
      const isCustom = (site.liveDesignRef.current.customElements || []).some((el) => el.id === st.targetId);
      if (isCustom) {
        site.updateCustomElement(st.targetId, { iconName }, { immediate: true });
      } else {
        site.updateElementOverride(st.targetId, { iconName }, { immediate: true });
      }
      return;
    }

    if (st.mode === 'placeMode') {
      setPlaceMode({ type: 'icon', iconName });
      setSelectedId(null);
      setEditingTextId(null);
      return;
    }

    insertNewIcon(iconName, st.point || null);
  }, [iconPickerState, insertNewIcon, pushUndoSnapshot, site]);

  const handleStagePlacementClick = useCallback((e) => {
    if (!placeMode || !stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const pos = findSectionAndCoordsAtPoint(stageRef.current, e.clientX, e.clientY);
    if (placeMode.type === 'text') {
      insertNewText(pos);
    } else if (placeMode.type === 'icon') {
      insertNewIcon(placeMode.iconName || 'Sparkles', pos);
    }
  }, [insertNewIcon, insertNewText, placeMode]);

  const handleStageContextMenu = useCallback((e) => {
    if (!stageRef.current) return;
    const sRect = stageRef.current.getBoundingClientRect();
    e.preventDefault();
    setContextMenu({
      x: Math.min(Math.max(e.clientX - sRect.left, 12), Math.max(sRect.width - 190, 12)),
      y: Math.min(Math.max(e.clientY - sRect.top, 12), Math.max(sRect.height - 110, 12)),
      clientX: e.clientX,
      clientY: e.clientY,
    });
  }, []);

  // Global keyboard shortcuts inside Live Editor
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && !isTyping) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
          return;
        }
        if (e.key.toLowerCase() === 'd' && selectedIdRef.current) {
          e.preventDefault();
          handleDuplicateSelected(selectedIdRef.current);
          return;
        }
      }

      if (e.key === 'Escape') {
        setContextMenu(null);
        if (placeMode) {
          setPlaceMode(null);
          return;
        }
        if (editingTextId) {
          setEditingTextId(null);
          return;
        }
        if (selectedIdRef.current) {
          setSelectedId(null);
        }
        return;
      }

      if (isTyping || !selectedIdRef.current || !site) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected(selectedIdRef.current);
        return;
      }

      const step = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      const id = selectedIdRef.current;
      const cur = site.liveDesignRef.current;
      const customEl = (cur.customElements || []).find((el) => el.id === id);
      pushUndoSnapshot(cur);
      if (customEl) {
        const secNode = stageRef.current?.querySelector(`[data-live-section="${customEl.section}"]`);
        const w = secNode?.getBoundingClientRect().width || 800;
        site.updateCustomElement(id, {
          xPct: Math.round(((customEl.xPct ?? 50) + (dx / Math.max(w, 80)) * 100) * 100) / 100,
          yPx: Math.round((customEl.yPx ?? 40) + dy),
        }, { immediate: true });
      } else {
        const ov = cur.overrides?.[id] || {};
        site.updateElementOverride(id, {
          offsetX: Math.round((ov.offsetX || 0) + dx),
          offsetY: Math.round((ov.offsetY || 0) + dy),
        }, { immediate: true });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTextId, handleDeleteSelected, handleDuplicateSelected, handleRedo, handleUndo, placeMode, pushUndoSnapshot, site]);

  const liveEditController = useMemo(() => ({
    editMode: true,
    selectedId,
    setSelectedId,
    editingTextId,
    setEditingTextId,
    placeMode,
    setPlaceMode,
    registerElement,
    unregisterElement,
    getRegisteredElement,
    getAllRegisteredElements,
    registryVersion,
    startDirectMove,
    openIconPicker,
    pushUndoSnapshot,
  }), [
    selectedId,
    editingTextId,
    placeMode,
    registerElement,
    unregisterElement,
    getRegisteredElement,
    getAllRegisteredElements,
    registryVersion,
    startDirectMove,
    openIconPicker,
    pushUndoSnapshot,
  ]);

  if (!site) return null;
  const { content, themeProps, projectsHook, likes, notify, saveState, liveDesign } = site;
  const deletedBuiltinIds = Object.entries(liveDesign?.overrides || {})
    .filter(([, ov]) => ov && ov.deleted)
    .map(([id]) => id);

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

  const currentSelectedIconName = (() => {
    if (!iconPickerState.targetId) return '';
    const custom = (liveDesign?.customElements || []).find((el) => el.id === iconPickerState.targetId);
    if (custom) return custom.iconName || '';
    const ov = site.getOverride(iconPickerState.targetId);
    const reg = getRegisteredElement(iconPickerState.targetId);
    return ov?.iconName || reg?.defaultIcon || '';
  })();

  return (
    <LiveEditProvider editMode={true} controller={liveEditController}>
      <div className={'grid gap-3 ' + (selectedId ? 'pb-52' : '')}>
        {/* Sticky Live Editor Toolbar */}
        <div className="md:sticky md:top-[62px] z-40 grid gap-2">
          <div className="card p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2 shadow-lg">
            {/* Page Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PREVIEW_PAGES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPreviewPage(id);
                    setSelectedId(null);
                    setEditingTextId(null);
                  }}
                  className={'chip !min-h-[34px] !py-1 !px-3 text-xs' + (previewPage === id ? ' on' : '')}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Design Creation & History Tools */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertNewText(null)}
                className="btn-acc !min-h-[34px] !py-1 !px-3 text-xs"
                title="افزودن متن جدید به طراحی"
              >
                <Plus size={14} />
                <Type size={14} />
                <span>افزودن متن</span>
              </button>

              <button
                type="button"
                onClick={() => openIconPicker(null, null)}
                className="btn-ghost !min-h-[34px] !py-1 !px-3 text-xs"
                title="افزودن آیکون جدید به طراحی"
              >
                <Plus size={14} style={{ color: 'var(--acc)' }} />
                <Sparkles size={14} style={{ color: 'var(--acc)' }} />
                <span>افزودن آیکون</span>
              </button>

              <button
                type="button"
                onClick={() => setPlaceMode((cur) => (cur ? null : { type: 'text' }))}
                className={'chip !min-h-[34px] !py-1 !px-2.5 text-xs gap-1' + (placeMode ? ' on' : '')}
                title="کلیک در هر نقطه از صفحه برای درج متن در محل دلخواه"
              >
                <Crosshair size={13} />
                <span className="hidden lg:inline">درج در محل دلخواه</span>
              </button>

              {placeMode && (
                <button
                  type="button"
                  onClick={() => setIconPickerState({ open: true, mode: 'placeMode', targetId: null, point: null })}
                  className="btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs"
                >
                  <Sparkles size={13} style={{ color: 'var(--acc)' }} />
                  <span>انتخاب آیکون برای درج</span>
                </button>
              )}

              <div className="flex items-center gap-1 border-r border-[var(--line)] pr-1.5 mr-0.5">
                <button
                  type="button"
                  disabled={!undoDepth}
                  onClick={handleUndo}
                  className="btn-ghost !min-h-[34px] !p-1.5 disabled:opacity-40"
                  title="بازگشت (Ctrl+Z)"
                  aria-label="بازگشت"
                >
                  <Undo2 size={14} />
                </button>
                <button
                  type="button"
                  disabled={!redoDepth}
                  onClick={handleRedo}
                  className="btn-ghost !min-h-[34px] !p-1.5 disabled:opacity-40"
                  title="انجام مجدد (Ctrl+Y)"
                  aria-label="انجام مجدد"
                >
                  <Redo2 size={14} />
                </button>
              </div>

              {deletedBuiltinIds.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setDeletedMenuOpen((o) => !o)}
                    className="btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs"
                    style={deletedMenuOpen ? { borderColor: 'var(--acc)' } : undefined}
                  >
                    <Trash2 size={13} className="text-red-400" />
                    <span>حذف‌شده‌ها ({deletedBuiltinIds.length})</span>
                  </button>

                  {deletedMenuOpen && (
                    <div
                      data-live-menu="true"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-full mt-1.5 w-64 card p-2 shadow-2xl z-50 grid gap-1.5 max-h-72 overflow-y-auto"
                      style={{ borderColor: 'color-mix(in srgb, var(--acc) 40%, var(--line))' }}
                    >
                      <div className="flex items-center justify-between px-1 pb-1 border-b border-[var(--line)] text-[11px]">
                        <span className="font-bold">المان‌های حذف‌شده</span>
                        <button
                          type="button"
                          onClick={() => {
                            pushUndoSnapshot(site.liveDesignRef.current);
                            site.restoreAllDeletedElements();
                            setDeletedMenuOpen(false);
                            site.notify?.('همه موارد بازگردانی شدند');
                          }}
                          className="text-[var(--acc)] hover:underline"
                        >
                          بازگردانی همه
                        </button>
                      </div>
                      {deletedBuiltinIds.map((delId) => (
                        <div key={delId} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg)] text-xs">
                          <span className="truncate">{BUILTIN_LABELS[delId] || delId}</span>
                          <button
                            type="button"
                            onClick={() => {
                              pushUndoSnapshot(site.liveDesignRef.current);
                              site.restoreBuiltInElement(delId);
                              site.notify?.('المان بازگردانی شد');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--acc)] hover:underline shrink-0"
                          >
                            <RotateCcw size={12} />
                            <span>بازگردانی</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Status */}
            <div className="flex items-center gap-2 text-xs">
              <span className="mut hidden xl:inline-flex items-center gap-1">
                <MousePointerClick size={13} className="text-[var(--acc)]" />
                <span>کلیک: انتخاب و جابجایی · دوبار کلیک: ویرایش متن</span>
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

          {placeMode && (
            <div
              className="card px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{ borderColor: 'var(--acc)', background: 'color-mix(in srgb, var(--acc) 12%, var(--card))' }}
            >
              <span className="font-bold flex items-center gap-2">
                <Crosshair size={15} style={{ color: 'var(--acc)' }} />
                <span>
                  {placeMode.type === 'icon'
                    ? `روی هر نقطه از طراحی کلیک کنید تا آیکون «${placeMode.iconName}» آنجا قرار گیرد`
                    : 'روی هر نقطه از طراحی کلیک کنید تا متن جدید آنجا قرار گیرد'}
                </span>
              </span>
              <button type="button" onClick={() => setPlaceMode(null)} className="btn-ghost !min-h-[28px] !py-0.5 !px-2.5 text-[11px]">
                لغو
              </button>
            </div>
          )}

        </div>

        {/* Interactive Live Website Preview */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onContextMenu={handleStageContextMenu}
          className="card overflow-hidden preview-frame border-2 relative"
          style={{
            borderColor: 'color-mix(in srgb, var(--acc) 35%, var(--line))',
            cursor: placeMode ? 'crosshair' : undefined,
          }}
        >
          <div className="bg-[var(--bg)] relative">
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

          {/* Click-to-place capture overlay */}
          {placeMode && (
            <div
              onClick={handleStagePlacementClick}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 58,
                cursor: 'crosshair',
                background: 'color-mix(in srgb, var(--acc) 3%, transparent)',
              }}
            />
          )}

          {/* Selection Box + Move/Resize/Rotate/Delete Overlay */}
          <LiveSelectionOverlay
            stageRef={stageRef}
            onDeleteSelected={handleDeleteSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onMoveAction={startDirectMove}
          />

          {/* Right-Click Quick Insert Context Menu */}
          {contextMenu && (
            <div
              data-live-menu="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="card p-1.5 shadow-2xl grid gap-1 w-48 text-xs"
              style={{
                position: 'absolute',
                left: `${contextMenu.x}px`,
                top: `${contextMenu.y}px`,
                zIndex: 59,
                borderColor: 'color-mix(in srgb, var(--acc) 45%, var(--line))',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  const pos = findSectionAndCoordsAtPoint(stageRef.current, contextMenu.clientX, contextMenu.clientY);
                  setContextMenu(null);
                  insertNewText(pos);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--bg)] text-right"
              >
                <Type size={14} style={{ color: 'var(--acc)' }} />
                <span>افزودن متن اینجا</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const pos = findSectionAndCoordsAtPoint(stageRef.current, contextMenu.clientX, contextMenu.clientY);
                  setContextMenu(null);
                  openIconPicker(null, pos);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--bg)] text-right"
              >
                <Sparkles size={14} style={{ color: 'var(--acc)' }} />
                <span>افزودن آیکون اینجا</span>
              </button>
            </div>
          )}
        </div>

        <LiveElementInspector
          onDelete={handleDeleteSelected}
          onDuplicate={handleDuplicateSelected}
        />

        <IconPickerModal
          open={iconPickerState.open}
          title={iconPickerState.mode === 'swap' ? 'تغییر آیکون' : 'انتخاب آیکون برای افزودن به طراحی'}
          currentIcon={currentSelectedIconName}
          onSelect={handleIconPicked}
          onClose={() => setIconPickerState({ open: false, mode: 'add', targetId: null, point: null })}
        />
      </div>
    </LiveEditProvider>
  );
}
