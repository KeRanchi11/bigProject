import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { api } from '../lib/api';

export const DEFAULT_FOOTER = {
  phone: '',
  phone_link: '',
  insta_label: '',
  insta_link: '',
  address: '',
  map_link: ''
};

// Footer contact block reads its dedicated table (GET /api/footer) — shared via SiteDataContext when available.
export function useFooter() {
  const ctx = useSiteData();
  const [info, setInfo] = useState(DEFAULT_FOOTER);
  useEffect(() => {
    if (ctx) return;
    api.getFooter()
      .then((j) => { if (j.footer) setInfo({ ...DEFAULT_FOOTER, ...j.footer }); })
      .catch(() => {});
  }, [ctx]);
  return { info: ctx ? ctx.info || ctx.footer : info };
}
