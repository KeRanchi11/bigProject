import { Ban, Check, CheckCircle2, Copy, Loader2, Plus, RotateCcw, Ticket, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { faNum } from '../../lib/pricing';
import { copyText } from '../../lib/share';

const CREDIT_PRESETS = [5, 10, 20, 50];

function formatFaDateTime(sqlDate) {
  if (!sqlDate) return '';
  try {
    const iso = sqlDate.replace(' ', 'T') + 'Z';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return sqlDate;
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return sqlDate;
  }
}

export default function AiCodesTab({ notify }) {
  const [loading, setLoading] = useState(true);
  const [codes, setCodes] = useState([]);
  const [credits, setCredits] = useState(5);
  const [note, setNote] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [latestCreated, setLatestCreated] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [filter, setFilter] = useState('all'); // all | unused | active | exhausted | revoked
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadCodes = useCallback(async () => {
    try {
      const res = await api.getAiCodes();
      setCodes(Array.isArray(res?.codes) ? res.codes : []);
    } catch {
      notify?.('خطا در بارگذاری کدهای اعتبار');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadCodes();
  }, [loadCodes]);

  const stats = useMemo(() => {
    let unused = 0;
    let active = 0;
    let exhausted = 0;
    let revoked = 0;
    for (const c of codes) {
      if (!c.isActive) revoked++;
      else if (c.remainingCredits <= 0) exhausted++;
      else if (c.redeemed) active++;
      else unused++;
    }
    return { total: codes.length, unused, active, exhausted, revoked };
  }, [codes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return codes.filter((c) => {
      if (filter === 'unused' && (!c.isActive || c.redeemed || c.remainingCredits <= 0)) return false;
      if (filter === 'active' && (!c.isActive || !c.redeemed || c.remainingCredits <= 0)) return false;
      if (filter === 'exhausted' && (!c.isActive || c.remainingCredits > 0)) return false;
      if (filter === 'revoked' && c.isActive) return false;
      if (!q) return true;
      return (c.code || '').toLowerCase().includes(q)
        || (c.note || '').toLowerCase().includes(q);
    });
  }, [codes, filter, query]);

  const handleCopy = async (codeText, idKey) => {
    const ok = await copyText(codeText);
    if (ok) {
      setCopiedId(idKey);
      setTimeout(() => setCopiedId((prev) => (prev === idKey ? null : prev)), 2000);
      notify?.('کد کپی شد');
    } else {
      notify?.('خطا در کپی کد');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (creating) return;
    const count = Math.floor(Number(credits) || 0);
    if (count < 1 || count > 10000) {
      notify?.('تعداد طرح مجاز باید بین ۱ تا ۱۰٬۰۰۰ باشد');
      return;
    }
    setCreating(true);
    try {
      const payload = {
        credits: count,
        note: note.trim(),
        ...(customCode.trim() !== '' ? { code: customCode.trim() } : {}),
      };
      const res = await api.createAiCode(payload);
      if (res?.code) {
        setCodes((prev) => [res.code, ...prev]);
        setLatestCreated(res.code);
      } else {
        await loadCodes();
      }
      setNote('');
      setCustomCode('');
      notify?.('کد اعتبار جدید ساخته شد');
    } catch (err) {
      const c = err?.code || '';
      if (c === 'code_exists') notify?.('این کد قبلاً ثبت شده است');
      else if (c === 'invalid_code') notify?.('فرمت کد دلخواه نامعتبر است (حداقل ۴ کاراکتر انگلیسی/عدد)');
      else notify?.('خطا در ایجاد کد');
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (item) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    const next = !item.isActive;
    try {
      const res = await api.updateAiCode(item.id, { isActive: next });
      setCodes((prev) => prev.map((c) => (c.id === item.id ? (res?.code || { ...c, isActive: next }) : c)));
      notify?.(next ? 'کد دوباره فعال شد' : 'کد لغو و غیرفعال شد');
    } catch {
      notify?.('خطا در تغییر وضعیت کد');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    if (busyId !== null) return;
    if (!confirm(`کد «${item.code}» حذف شود؟`)) return;
    setBusyId(item.id);
    try {
      await api.deleteAiCode(item.id);
      setCodes((prev) => prev.filter((c) => c.id !== item.id));
      if (latestCreated?.id === item.id) setLatestCreated(null);
      notify?.('کد حذف شد');
    } catch {
      notify?.('خطا در حذف کد');
    } finally {
      setBusyId(null);
    }
  };

  const statusMeta = (c) => {
    if (!c.isActive) return { label: 'لغوشده', color: '#ef4444' };
    if (c.remainingCredits <= 0) return { label: 'مصرف‌شده', color: 'var(--mut)' };
    if (c.redeemed) return { label: 'ثبت‌شده (فعال)', color: 'var(--acc)' };
    return { label: 'استفاده‌نشده', color: 'var(--ink)' };
  };

  if (loading) {
    return (
      <div className="card card-pad flex items-center gap-2 mut text-sm max-w-2xl">
        <Loader2 size={16} className="animate-spin" style={{ color: 'var(--acc)' }} />
        <span>در حال بارگذاری…</span>
      </div>
    );
  }

  return (
    <div className="grid gap-4 max-w-2xl">
      <form onSubmit={handleCreate} className="card card-pad grid gap-3.5">
        <div className="flex items-center gap-2">
          <Ticket size={18} style={{ color: 'var(--acc)' }} />
          <div>
            <h3 className="font-extrabold text-base">تولید کد افزایش اعتبار طراحی AI</h3>
            <p className="mut text-xs leading-6">
              هر کاربر به صورت خودکار روزانه ۱ طرح رایگان دارد؛ با این کدها می‌توانید اعتبار اضافه برای مشتریان بسازید.
            </p>
          </div>
        </div>

        <div className="grid gap-2">
          <span className="text-xs mut">تعداد طرح مجاز برای این کد:</span>
          <div className="flex flex-wrap items-center gap-2">
            {CREDIT_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCredits(n)}
                className={'chip !min-h-[36px] !py-1 !px-3.5 text-xs' + (Number(credits) === n ? ' on' : '')}
              >
                {faNum(n)} طرح
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={10000}
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className="inp !w-28 text-sm text-center"
              aria-label="تعداد طرح دلخواه"
              dir="ltr"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          <label className="text-xs grid gap-1">
            <span className="mut">یادداشت یا نام مشتری (اختیاری)</span>
            <input
              className="inp text-sm"
              maxLength={120}
              placeholder="مثلاً سفارش کافه نادری"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <label className="text-xs grid gap-1">
            <span className="mut">کد دلخواه (خالی = ساخت خودکار)</span>
            <input
              className="inp text-sm uppercase"
              dir="ltr"
              maxLength={32}
              placeholder="TM-XXXX-XXXX"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={creating} className="btn-acc grow sm:grow-0">
            {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            <span>{creating ? 'در حال ساخت…' : 'تولید کد اعتبار'}</span>
          </button>
        </div>
      </form>

      {latestCreated && (
        <div className="card card-pad flex flex-wrap items-center justify-between gap-3 text-sm" style={{ borderColor: 'var(--acc)' }}>
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 size={18} className="shrink-0" style={{ color: 'var(--acc)' }} />
            <div className="min-w-0">
              <b className="block text-xs sm:text-sm">کد جدید آماده ارسال است ({faNum(latestCreated.totalCredits)} طرح):</b>
              <code dir="ltr" className="text-sm font-black tracking-wider" style={{ color: 'var(--acc)' }}>
                {latestCreated.code}
              </code>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy(latestCreated.code, 'latest')}
              className="btn-acc !min-h-[36px] !py-1.5 !px-3.5 text-xs"
            >
              {copiedId === 'latest' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedId === 'latest' ? 'کپی شد' : 'کپی کد'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLatestCreated(null)}
              className="btn-ghost !min-h-[36px] !py-1.5 !px-2.5 text-xs"
              aria-label="بستن"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="card card-pad grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base">لیست کدهای صادرشده</h3>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['all', `همه (${faNum(stats.total)})`],
              ['unused', `استفاده‌نشده (${faNum(stats.unused)})`],
              ['active', `ثبت‌شده (${faNum(stats.active)})`],
              ['exhausted', `مصرف‌شده (${faNum(stats.exhausted)})`],
              ['revoked', `لغوشده (${faNum(stats.revoked)})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={'chip !min-h-[34px] !py-1 !px-3 text-xs' + (filter === id ? ' on' : '')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {codes.length > 0 && (
          <input
            className="inp text-sm"
            placeholder="جستجو بر اساس کد یا یادداشت…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}

        {filtered.length === 0 ? (
          <p className="mut text-sm text-center py-6">
            {codes.length === 0 ? 'هنوز کدی تولید نشده است.' : 'کدی با این مشخصات پیدا نشد.'}
          </p>
        ) : (
          <div className="grid gap-2.5">
            {filtered.map((c) => {
              const meta = statusMeta(c);
              const isBusy = busyId === c.id;
              return (
                <div key={c.id} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 grid gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <code dir="ltr" className="text-sm font-black px-2 py-0.5 rounded-lg border border-[var(--line)] bg-[var(--card)]">
                        {c.code}
                      </code>
                      <span
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                        style={{ borderColor: meta.color, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      <span className="text-xs font-bold">
                        {faNum(c.remainingCredits)} از {faNum(c.totalCredits)} باقیمانده
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(c.code, c.id)}
                        className="btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs"
                        title="کپی کد"
                      >
                        {copiedId === c.id ? <Check size={13} style={{ color: 'var(--acc)' }} /> : <Copy size={13} />}
                        <span>{copiedId === c.id ? 'کپی شد' : 'کپی'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleActive(c)}
                        className="btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs"
                      >
                        {c.isActive ? <Ban size={13} /> : <RotateCcw size={13} />}
                        <span>{c.isActive ? 'لغو کد' : 'فعال‌سازی'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(c)}
                        className="btn-ghost !min-h-[34px] !py-1 !px-2 text-xs"
                        aria-label={`حذف ${c.code}`}
                        title="حذف کد"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {(c.note || c.redeemedAt) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mut">
                      {c.note && <span>یادداشت: {c.note}</span>}
                      {c.redeemedAt && <span>زمان ثبت توسط کاربر: {formatFaDateTime(c.redeemedAt)}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
