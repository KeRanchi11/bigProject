import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { api } from '../lib/api';

export const DEFAULT_ABOUT = {
  eyebrow: 'داستان ما',
  headline1: 'ما فقط تابلو',
  headline2: 'نمی‌سازیم.',
  description: 'کمک می‌کنیم برند شما دیده و به یاد سپرده شود.',
  image: ''
};

// About reads its dedicated table (GET /api/about) — shared via SiteDataContext when available.
export function useAbout() {
  const ctx = useSiteData();
  const [about, setAbout] = useState(DEFAULT_ABOUT);
  useEffect(() => {
    if (ctx) return;
    api.getAbout()
      .then((j) => { if (j.about) setAbout({ ...DEFAULT_ABOUT, ...j.about }); })
      .catch(() => {});
  }, [ctx]);
  return { about: ctx ? ctx.about : about };
}
