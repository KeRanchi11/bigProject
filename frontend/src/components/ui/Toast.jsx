import { useEffect, useState } from 'react';

export default function Toast({ toast }) {
  const [show, setShow] = useState(false);
  const text = typeof toast === 'string' ? toast.split(' @')[0] : '';
  useEffect(() => {
    if (toast && text) {
      setShow(true);
      const t = setTimeout(() => setShow(false), 2600);
      return () => clearTimeout(t);
    }
  }, [toast, text]);
  if (!text || !show) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] card px-5 py-3 text-sm" role="status">
      {text}
    </div>
  );
}
