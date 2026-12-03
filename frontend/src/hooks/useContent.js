import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

export const DEFAULT_BUSINESS_TAGS = [
  'پوشاک و مزون',
  'کافه و رستوران',
  'آرایشگاه و زیبایی',
  'طلا و جواهر',
  'داروخانه و کلینیک',
  'سوپرمارکت و هایپرمارکت',
  'موبایل و دیجیتال',
  'املاک و دفاتر',
  'باشگاه و ورزشی',
  'شیرینی و قنادی',
];

export const DEFAULT_CONTENT = {
  brandName: 'تابلوسازی ملکی',
  slogan: 'تابلوی شما، امضای ما',
  heroHeadline1: 'تابلوی شما،',
  heroHeadline2: 'امضای ماست.',
  heroDescription: 'ما برای برندهایی تابلو می‌سازیم که می‌خواهند در ذهن‌ها بمانند.',
  heroCta: 'شروع یک همکاری',
  headerCta: 'مشاوره رایگان',
  whatsapp: '989121234567',
  activePalette: 'ember',
  businessTags: DEFAULT_BUSINESS_TAGS,
  liveDesign: { customElements: [], overrides: {} },
};

export function normalizeLiveDesign(raw) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const customElements = Array.isArray(obj.customElements)
    ? obj.customElements.filter((el) => el && typeof el === 'object' && typeof el.id === 'string' && (el.type === 'text' || el.type === 'icon'))
    : [];
  const overrides = obj.overrides && typeof obj.overrides === 'object' && !Array.isArray(obj.overrides)
    ? obj.overrides
    : {};
  return { customElements, overrides };
}

function parseContent(raw) {
  const out = { ...DEFAULT_CONTENT };
  const jsonKeys = ['navItems', 'contactMethods', 'categories', 'businessTags', 'signFonts', 'aboutValues', 'heroProofAvatars', 'siteTexts', 'liveDesign'];
  for (const [k, v] of Object.entries(raw || {})) {
    if (jsonKeys.includes(k) && typeof v === 'string') {
      try { out[k] = JSON.parse(v); } catch { out[k] = v; }
    } else {
      out[k] = v;
    }
  }
  if (!Array.isArray(out.categories)) out.categories = ['نئون', 'سردر فروشگاه', 'حروف برجسته', 'بیلبورد'];
  if (!Array.isArray(out.businessTags) || !out.businessTags.length) out.businessTags = DEFAULT_BUSINESS_TAGS;
  if (!out.siteTexts || typeof out.siteTexts !== 'object' || Array.isArray(out.siteTexts)) out.siteTexts = {};
  out.liveDesign = normalizeLiveDesign(out.liveDesign);
  return out;
}

export function useContent() {
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.content().then((j) => setContent(parseContent(j.content))).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const save = useCallback(async (patch) => {
    await api.saveContent(patch);
    setContent((c) => ({
      ...c,
      ...patch,
      ...(patch.siteTexts ? { siteTexts: { ...(c.siteTexts || {}), ...patch.siteTexts } } : {}),
      ...(patch.liveDesign ? { liveDesign: normalizeLiveDesign(patch.liveDesign) } : {}),
    }));
  }, []);

  return { content, setContent, save, loading };
}
