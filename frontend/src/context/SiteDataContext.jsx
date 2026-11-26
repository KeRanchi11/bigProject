import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { DEFAULT_ABOUT } from '../hooks/useAbout';
import { DEFAULT_CONTACT } from '../hooks/useContact';
import { DEFAULT_FOOTER } from '../hooks/useFooter';
import { DEFAULT_HERO } from '../hooks/useHero';

const SiteDataContext = createContext(null);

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

  useEffect(() => {
    api.getHero().then((j) => { if (j.hero) setHero({ ...DEFAULT_HERO, ...j.hero }); }).catch(() => {});
    api.getAbout().then((j) => { if (j.about) setAbout({ ...DEFAULT_ABOUT, ...j.about }); }).catch(() => {});
    api.getContact().then((j) => { if (j.contact) setContact({ ...DEFAULT_CONTACT, ...j.contact }); }).catch(() => {});
    api.getFooter().then((j) => { if (j.footer) setFooter({ ...DEFAULT_FOOTER, ...j.footer }); }).catch(() => {});
  }, []);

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

  const siteTexts = useMemo(
    () => (content && typeof content.siteTexts === 'object' && content.siteTexts ? content.siteTexts : {}),
    [content]
  );

  const t = useCallback((key, fallback = '') => {
    if (Object.prototype.hasOwnProperty.call(siteTexts, key)) {
      const v = siteTexts[key];
      return v === '' ? fallback : v;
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
  }), [
    content, saveContent, saveContentField, siteTexts, t, rawText, saveSiteText,
    hero, saveHeroPatch, about, saveAboutPatch, contact, saveContactPatch,
    footer, saveFooterPatch, projectsHook, likes, themeProps, notify, saveState,
  ]);

  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
}

const LiveEditContext = createContext({ editMode: false });

export function LiveEditProvider({ editMode = false, children }) {
  const value = useMemo(() => ({ editMode }), [editMode]);
  return <LiveEditContext.Provider value={value}>{children}</LiveEditContext.Provider>;
}

export function useSiteData() {
  return useContext(SiteDataContext);
}

export function useLiveEdit() {
  return useContext(LiveEditContext);
}
