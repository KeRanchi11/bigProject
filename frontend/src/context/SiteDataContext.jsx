import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { DEFAULT_ABOUT } from '../hooks/useAbout';
import { DEFAULT_CONTACT } from '../hooks/useContact';
import { normalizeLiveDesign } from '../hooks/useContent';
import { DEFAULT_FOOTER } from '../hooks/useFooter';
import { DEFAULT_HERO } from '../hooks/useHero';

const SiteDataContext = createContext(null);
const EMPTY_OVERRIDE = Object.freeze({});

function stripNoopOverrides(ov) {
  if (!ov || typeof ov !== 'object') return null;
  const out = {};
  if (ov.deleted) out.deleted = true;
  if (Number.isFinite(ov.offsetX) && ov.offsetX !== 0) out.offsetX = Math.round(ov.offsetX * 100) / 100;
  if (Number.isFinite(ov.offsetY) && ov.offsetY !== 0) out.offsetY = Math.round(ov.offsetY * 100) / 100;
  if (Number.isFinite(ov.width) && ov.width > 0) out.width = Math.round(ov.width * 100) / 100;
  if (Number.isFinite(ov.height) && ov.height > 0) out.height = Math.round(ov.height * 100) / 100;
  if (Number.isFinite(ov.rotation) && ov.rotation !== 0) out.rotation = Math.round(ov.rotation * 100) / 100;
  if (Number.isFinite(ov.fontSize) && ov.fontSize > 0) out.fontSize = Math.round(ov.fontSize * 100) / 100;
  if (Number.isFinite(ov.fontWeight) && ov.fontWeight > 0) out.fontWeight = Math.round(ov.fontWeight);
  if (typeof ov.color === 'string' && ov.color !== '') out.color = ov.color;
  if (typeof ov.bgColor === 'string' && ov.bgColor !== '') out.bgColor = ov.bgColor;
  if (typeof ov.textAlign === 'string' && ov.textAlign !== '') out.textAlign = ov.textAlign;
  if (Number.isFinite(ov.opacity) && ov.opacity < 1) out.opacity = Math.round(ov.opacity * 100) / 100;
  if (typeof ov.glow === 'boolean') out.glow = ov.glow;
  if (typeof ov.fontFamily === 'string' && ov.fontFamily !== '') out.fontFamily = ov.fontFamily;
  if (typeof ov.iconName === 'string' && ov.iconName !== '') out.iconName = ov.iconName;
  if (Number.isFinite(ov.size) && ov.size > 0) out.size = Math.round(ov.size * 100) / 100;
  if (Number.isFinite(ov.strokeWidth) && ov.strokeWidth > 0) out.strokeWidth = Math.round(ov.strokeWidth * 100) / 100;
  return Object.keys(out).length ? out : null;
}

export function SiteDataProvider({
  content,
  saveContent,
  projectsHook,
  likes,
  themeProps,
  notify,
  children,
}) {
  const [hero, setHero] = useState(DEFAULT_HERO);
  const [about, setAbout] = useState(DEFAULT_ABOUT);
  const [contact, setContact] = useState(DEFAULT_CONTACT);
  const [footer, setFooter] = useState(DEFAULT_FOOTER);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const pendingRef = useRef(0);
  const savedTimerRef = useRef(null);

  const [liveDesign, setLiveDesign] = useState(() => normalizeLiveDesign(content?.liveDesign));
  const liveDesignRef = useRef(liveDesign);
  const dirtyDesignRef = useRef(false);
  const designSeqRef = useRef(0);
  const designSaveTimerRef = useRef(null);

  useEffect(() => {
    api.getHero().then((j) => { if (j.hero) setHero({ ...DEFAULT_HERO, ...j.hero }); }).catch(() => {});
    api.getAbout().then((j) => { if (j.about) setAbout({ ...DEFAULT_ABOUT, ...j.about }); }).catch(() => {});
    api.getContact().then((j) => { if (j.contact) setContact({ ...DEFAULT_CONTACT, ...j.contact }); }).catch(() => {});
    api.getFooter().then((j) => { if (j.footer) setFooter({ ...DEFAULT_FOOTER, ...j.footer }); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (dirtyDesignRef.current) return;
    const normalized = normalizeLiveDesign(content?.liveDesign);
    liveDesignRef.current = normalized;
    setLiveDesign(normalized);
  }, [content?.liveDesign]);

  useEffect(() => () => clearTimeout(designSaveTimerRef.current), []);

  const trackSave = useCallback(async (fn) => {
    clearTimeout(savedTimerRef.current);
    pendingRef.current += 1;
    setSaveState('saving');
    try {
      await fn();
      pendingRef.current = Math.max(0, pendingRef.current - 1);
      if (pendingRef.current === 0) {
        setSaveState('saved');
        savedTimerRef.current = setTimeout(() => setSaveState('idle'), 2400);
      }
    } catch (err) {
      pendingRef.current = Math.max(0, pendingRef.current - 1);
      setSaveState('error');
      throw err;
    }
  }, []);

  const commitLiveDesign = useCallback(async (snapshot, seq) => {
    try {
      await trackSave(() => saveContent({ liveDesign: snapshot }));
      if (seq === designSeqRef.current) {
        dirtyDesignRef.current = false;
      }
    } catch {
      notify?.('خطا در ذخیره تغییرات طراحی');
    }
  }, [notify, saveContent, trackSave]);

  const mutateLiveDesign = useCallback((updater, { immediate = false } = {}) => {
    const seq = ++designSeqRef.current;
    dirtyDesignRef.current = true;
    const prev = liveDesignRef.current;
    const next = normalizeLiveDesign(typeof updater === 'function' ? updater(prev) : updater);
    liveDesignRef.current = next;
    setLiveDesign(next);
    clearTimeout(designSaveTimerRef.current);
    designSaveTimerRef.current = null;
    if (immediate) {
      commitLiveDesign(next, seq);
    } else {
      designSaveTimerRef.current = setTimeout(() => {
        designSaveTimerRef.current = null;
        commitLiveDesign(liveDesignRef.current, designSeqRef.current);
      }, 320);
    }
    return next;
  }, [commitLiveDesign]);

  const flushLiveDesignSave = useCallback(() => {
    if (designSaveTimerRef.current) {
      clearTimeout(designSaveTimerRef.current);
      designSaveTimerRef.current = null;
      commitLiveDesign(liveDesignRef.current, designSeqRef.current);
    }
  }, [commitLiveDesign]);

  const siteTexts = useMemo(
    () => (content && typeof content.siteTexts === 'object' && content.siteTexts ? content.siteTexts : {}),
    [content]
  );

  // Explicit empty strings in siteTexts are preserved so deleted/cleared texts never snap back to fallback.
  const t = useCallback((key, fallback = '') => {
    if (Object.prototype.hasOwnProperty.call(siteTexts, key)) {
      return siteTexts[key];
    }
    return fallback;
  }, [siteTexts]);

  const rawText = useCallback((key, fallback = '') => {
    if (Object.prototype.hasOwnProperty.call(siteTexts, key)) {
      return siteTexts[key];
    }
    return fallback;
  }, [siteTexts]);

  const saveSiteText = useCallback(async (key, value) => {
    await trackSave(() => saveContent({ siteTexts: { [key]: value } }));
  }, [saveContent, trackSave]);

  const saveContentField = useCallback(async (key, value) => {
    await trackSave(() => saveContent({ [key]: value }));
  }, [saveContent, trackSave]);

  const saveHeroPatch = useCallback(async (patch) => {
    setHero((prev) => ({ ...prev, ...patch }));
    await trackSave(() => api.saveHero(patch));
  }, [trackSave]);

  const saveAboutPatch = useCallback(async (patch) => {
    setAbout((prev) => ({ ...prev, ...patch }));
    await trackSave(() => api.saveAbout(patch));
  }, [trackSave]);

  const saveContactPatch = useCallback(async (patch) => {
    setContact((prev) => ({ ...prev, ...patch }));
    await trackSave(() => api.saveContact(patch));
  }, [trackSave]);

  const saveFooterPatch = useCallback(async (patch) => {
    setFooter((prev) => ({ ...prev, ...patch }));
    await trackSave(() => api.saveFooter(patch));
  }, [trackSave]);

  const getOverride = useCallback((id) => {
    if (!id) return EMPTY_OVERRIDE;
    return liveDesign.overrides?.[id] || EMPTY_OVERRIDE;
  }, [liveDesign.overrides]);

  const isElementDeleted = useCallback((id) => {
    if (!id) return false;
    return Boolean(liveDesign.overrides?.[id]?.deleted);
  }, [liveDesign.overrides]);

  const updateElementOverride = useCallback((id, patch, opts = {}) => {
    if (!id) return;
    mutateLiveDesign((prev) => {
      const nextOverrides = { ...(prev.overrides || {}) };
      const merged = { ...(nextOverrides[id] || {}), ...patch };
      const clean = stripNoopOverrides(merged);
      if (clean) nextOverrides[id] = clean;
      else delete nextOverrides[id];
      return { ...prev, overrides: nextOverrides };
    }, opts);
  }, [mutateLiveDesign]);

  const resetElementTransform = useCallback((id) => {
    if (!id) return;
    mutateLiveDesign((prev) => {
      const customIdx = (prev.customElements || []).findIndex((c) => c.id === id);
      if (customIdx >= 0) {
        const nextCustom = [...prev.customElements];
        const cur = nextCustom[customIdx];
        nextCustom[customIdx] = {
          ...cur,
          rotation: 0,
          width: cur.type === 'text' ? null : undefined,
          height: null,
        };
        return { ...prev, customElements: nextCustom };
      }
      const nextOverrides = { ...(prev.overrides || {}) };
      if (!nextOverrides[id]) return prev;
      const { offsetX, offsetY, width, height, rotation, ...rest } = nextOverrides[id];
      const clean = stripNoopOverrides(rest);
      if (clean) nextOverrides[id] = clean;
      else delete nextOverrides[id];
      return { ...prev, overrides: nextOverrides };
    }, { immediate: true });
  }, [mutateLiveDesign]);

  const addCustomElement = useCallback((element) => {
    const id = element.id || ('ce_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
    const full = {
      section: 'hero',
      xPct: 50,
      yPx: 120,
      width: null,
      height: null,
      rotation: 0,
      zIndex: 25,
      color: '',
      bgColor: '',
      glow: false,
      opacity: 1,
      ...element,
      id,
    };
    mutateLiveDesign((prev) => ({
      ...prev,
      customElements: [...(prev.customElements || []), full],
    }), { immediate: true });
    return full;
  }, [mutateLiveDesign]);

  const updateCustomElement = useCallback((id, patch, opts = {}) => {
    if (!id) return;
    mutateLiveDesign((prev) => ({
      ...prev,
      customElements: (prev.customElements || []).map((el) => (el.id === id ? { ...el, ...patch } : el)),
    }), opts);
  }, [mutateLiveDesign]);

  const deleteDesignElement = useCallback((id) => {
    if (!id) return;
    mutateLiveDesign((prev) => {
      const isCustom = (prev.customElements || []).some((el) => el.id === id);
      if (isCustom) {
        return {
          ...prev,
          customElements: (prev.customElements || []).filter((el) => el.id !== id),
        };
      }
      const nextOverrides = { ...(prev.overrides || {}) };
      nextOverrides[id] = { ...(nextOverrides[id] || {}), deleted: true };
      return { ...prev, overrides: nextOverrides };
    }, { immediate: true });
  }, [mutateLiveDesign]);

  const restoreBuiltInElement = useCallback((id) => {
    if (!id) return;
    mutateLiveDesign((prev) => {
      const nextOverrides = { ...(prev.overrides || {}) };
      if (!nextOverrides[id]) return prev;
      const { deleted, ...rest } = nextOverrides[id];
      const clean = stripNoopOverrides(rest);
      if (clean) nextOverrides[id] = clean;
      else delete nextOverrides[id];
      return { ...prev, overrides: nextOverrides };
    }, { immediate: true });
  }, [mutateLiveDesign]);

  const restoreAllDeletedElements = useCallback(() => {
    mutateLiveDesign((prev) => {
      const nextOverrides = {};
      for (const [k, ov] of Object.entries(prev.overrides || {})) {
        if (!ov || typeof ov !== 'object') continue;
        const { deleted, ...rest } = ov;
        const clean = stripNoopOverrides(rest);
        if (clean) nextOverrides[k] = clean;
      }
      return { ...prev, overrides: nextOverrides };
    }, { immediate: true });
  }, [mutateLiveDesign]);

  const duplicateDesignElement = useCallback((id, meta = null) => {
    const cur = liveDesignRef.current;
    const existingCustom = (cur.customElements || []).find((el) => el.id === id);
    if (existingCustom) {
      const copy = {
        ...existingCustom,
        id: 'ce_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        xPct: Math.min(92, Math.max(8, Number(existingCustom.xPct || 50) - 3)),
        yPx: Number(existingCustom.yPx || 40) + 26,
      };
      addCustomElement(copy);
      return copy.id;
    }
    if (!meta) return null;
    const ov = cur.overrides?.[id] || {};
    const base = {
      type: meta.type === 'icon' ? 'icon' : 'text',
      section: meta.section || 'hero',
      xPct: Number.isFinite(meta.xPct) ? meta.xPct : 50,
      yPx: Number.isFinite(meta.yPx) ? meta.yPx + 28 : 80,
      rotation: Number(ov.rotation || 0),
      zIndex: 26,
      color: ov.color || meta.defaultColor || '',
      bgColor: ov.bgColor || '',
      glow: typeof ov.glow === 'boolean' ? ov.glow : false,
      opacity: Number.isFinite(ov.opacity) ? ov.opacity : 1,
    };
    if (base.type === 'icon') {
      base.iconName = ov.iconName || meta.defaultIcon || 'Sparkles';
      base.size = Number(ov.size || meta.defaultSize || 32);
      base.strokeWidth = Number(ov.strokeWidth || meta.defaultStrokeWidth || 2);
    } else {
      base.text = meta.currentText || 'متن جدید';
      base.fontSize = Number(ov.fontSize || meta.computedFontSize || 18);
      base.fontWeight = Number(ov.fontWeight || meta.computedFontWeight || 700);
      base.textAlign = ov.textAlign || 'center';
      base.fontFamily = ov.fontFamily || '';
      base.width = ov.width || null;
    }
    const created = addCustomElement(base);
    return created.id;
  }, [addCustomElement]);

  const replaceLiveDesign = useCallback((nextDesign) => {
    mutateLiveDesign(nextDesign, { immediate: true });
  }, [mutateLiveDesign]);

  const customFontsCss = useMemo(() => {
    const list = Array.isArray(content?.signFonts) ? content.signFonts : [];
    return list
      .filter((f) => f && typeof f.fileUrl === 'string' && f.fileUrl && typeof f.family === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(f.family))
      .map((f) => {
        const cleanUrl = f.fileUrl.replace(/['"\\()\r\n]/g, '');
        if (!cleanUrl.startsWith('/fonts/') && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) return '';
        const fmt = cleanUrl.toLowerCase().endsWith('.otf') ? 'opentype' : 'truetype';
        return `@font-face{font-family:'${f.family}';src:url('${cleanUrl}') format('${fmt}');font-display:swap}`;
      })
      .filter(Boolean)
      .join('\n');
  }, [content?.signFonts]);

  const value = useMemo(() => ({
    content,
    saveContent,
    saveContentField,
    siteTexts,
    t,
    rawText,
    saveSiteText,
    hero,
    saveHeroPatch,
    about,
    saveAboutPatch,
    contact,
    saveContactPatch,
    footer,
    saveFooterPatch,
    projectsHook,
    likes,
    themeProps,
    notify,
    saveState,
    liveDesign,
    liveDesignRef,
    getOverride,
    isElementDeleted,
    updateElementOverride,
    resetElementTransform,
    addCustomElement,
    updateCustomElement,
    deleteDesignElement,
    restoreBuiltInElement,
    restoreAllDeletedElements,
    duplicateDesignElement,
    replaceLiveDesign,
    flushLiveDesignSave,
  }), [
    content, saveContent, saveContentField, siteTexts, t, rawText, saveSiteText,
    hero, saveHeroPatch, about, saveAboutPatch, contact, saveContactPatch,
    footer, saveFooterPatch, projectsHook, likes, themeProps, notify, saveState,
    liveDesign, getOverride, isElementDeleted, updateElementOverride,
    resetElementTransform, addCustomElement, updateCustomElement,
    deleteDesignElement, restoreBuiltInElement, restoreAllDeletedElements,
    duplicateDesignElement, replaceLiveDesign, flushLiveDesignSave,
  ]);

  return (
    <SiteDataContext.Provider value={value}>
      {customFontsCss && <style>{customFontsCss}</style>}
      {children}
    </SiteDataContext.Provider>
  );
}

const DEFAULT_LIVE_EDIT = {
  editMode: false,
  selectedId: null,
  setSelectedId: () => {},
  editingTextId: null,
  setEditingTextId: () => {},
  placeMode: null,
  setPlaceMode: () => {},
  registerElement: () => {},
  unregisterElement: () => {},
  getRegisteredElement: () => null,
  getAllRegisteredElements: () => [],
  registryVersion: 0,
  startDirectMove: () => {},
  openIconPicker: () => {},
  pushUndoSnapshot: () => {},
};

const LiveEditContext = createContext(DEFAULT_LIVE_EDIT);

export function LiveEditProvider({ editMode = false, controller = null, children }) {
  const value = useMemo(() => {
    if (!editMode) return DEFAULT_LIVE_EDIT;
    return { ...DEFAULT_LIVE_EDIT, ...(controller || {}), editMode: true };
  }, [editMode, controller]);
  return <LiveEditContext.Provider value={value}>{children}</LiveEditContext.Provider>;
}

export function useSiteData() {
  return useContext(SiteDataContext);
}

export function useLiveEdit() {
  return useContext(LiveEditContext);
}
