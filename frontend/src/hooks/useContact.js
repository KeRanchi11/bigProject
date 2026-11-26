import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { api } from '../lib/api';

export const DEFAULT_CONTACT = {
  eyebrow: 'وقتشه بدرخشید',
  headline1: 'برای دیده شدن',
  headline2: 'آماده‌ید؟',
  description: 'یک تماس کوتاه، شروع یک اتفاق بزرگ است.',
  whatsapp: '989121234567',
  instagram: ''
};

// Contact reads its dedicated table (GET /api/contact) — shared via SiteDataContext when available.
export function useContact() {
  const ctx = useSiteData();
  const [contact, setContact] = useState(DEFAULT_CONTACT);
  useEffect(() => {
    if (ctx) return;
    api.getContact()
      .then((j) => { if (j.contact) setContact({ ...DEFAULT_CONTACT, ...j.contact }); })
      .catch(() => {});
  }, [ctx]);
  return { contact: ctx ? ctx.contact : contact };
}
