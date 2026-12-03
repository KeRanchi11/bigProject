import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, RefreshCw, ShieldCheck, Sparkles, Ticket, Trash2, Upload, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { faNum } from '../../lib/pricing';
import FileField from '../ui/FileField';

const PROTOCOLS = [
  { id: 'openai_images', label: 'OpenAI Images API (مناسب GPT Image 2.5 / 2.6، DALL-E و Flux)' },
  { id: 'openai_chat', label: 'Chat Image API (مناسب OpenRouter و مدل‌های چت تصویرساز)' },
  { id: 'gemini_native', label: 'Google Gemini Image API' },
];

export default function AiSettingsTab({ notify, onChanged, onOpenCodes }) {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState('');
  const [protocol, setProtocol] = useState('openai_images');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('gpt-image-2.6');
  const [hasKey, setHasKey] = useState(false);
  const [keyHint, setKeyHint] = useState('');
  const [newApiKey, setNewApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [models, setModels] = useState([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const applySettings = useCallback((s) => {
    if (!s) return;
    setEnabled(!!s.enabled);
    setSystemPrompt(typeof s.systemPrompt === 'string' ? s.systemPrompt : '');
    setProtocol(PROTOCOLS.some((p) => p.id === s.protocol) ? s.protocol : 'openai_images');
    setBaseUrl(s.baseUrl || '');
    setModel(s.model || '');
    setHasKey(!!s.hasKey);
    setKeyHint(s.keyHint || '');
  }, []);

  useEffect(() => {
    let alive = true;
    api.getAiSettings()
      .then((j) => { if (alive) applySettings(j.settings); })
      .catch(() => { if (alive) notify?.('خطا در بارگذاری تنظیمات'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [applySettings, notify]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setTestResult(null);
    try {
      const payload = {
        enabled,
        systemPrompt: systemPrompt.trim(),
        protocol,
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        ...(newApiKey.trim() !== '' ? { apiKey: newApiKey.trim() } : {}),
      };
      const j = await api.saveAiSettings(payload);
      applySettings(j.settings);
      setNewApiKey('');
      setShowKey(false);
      onChanged?.();
      notify?.('تنظیمات ذخیره شد');
    } catch (err) {
      notify?.(err?.code === 'invalid_api_key' ? 'فرمت کلید API نامعتبر است' : 'خطا در ذخیره تنظیمات');
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    if (!confirm('کلید API حذف شود؟')) return;
    setSaving(true);
    setTestResult(null);
    try {
      const j = await api.saveAiSettings({ enabled, protocol, baseUrl: baseUrl.trim(), model: model.trim(), clearKey: true });
      applySettings(j.settings);
      setNewApiKey('');
      onChanged?.();
      notify?.('کلید حذف شد');
    } catch {
      notify?.('خطا در حذف کلید');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async () => {
    if (!importFile || importing) return;
    setImporting(true);
    setTestResult(null);
    try {
      const j = await api.importAiKeyFile(importFile);
      applySettings(j.settings);
      setImportFile(null);
      setNewApiKey('');
      onChanged?.();
      notify?.('کلید API از فایل ذخیره شد');
    } catch {
      notify?.('کلید معتبری داخل فایل پیدا نشد');
    } finally {
      setImporting(false);
    }
  };

  const handleFetchModels = async () => {
    if (fetchingModels) return;
    setFetchingModels(true);
    try {
      const j = await api.fetchAiModels({
        protocol,
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        ...(newApiKey.trim() !== '' ? { apiKey: newApiKey.trim() } : {}),
      });
      const list = Array.isArray(j.models) ? j.models : [];
      setModels(list);
      notify?.(list.length ? `${list.length} مدل دریافت شد` : 'لیست مدل‌ها خالی بود');
    } catch {
      notify?.('خطا در دریافت لیست مدل‌ها');
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const j = await api.testAiSettings({
        protocol,
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        ...(newApiKey.trim() !== '' ? { apiKey: newApiKey.trim() } : {}),
      });
      setTestResult({
        ok: true,
        message: j.modelFound
          ? `اتصال برقرار شد و مدل «${model}» در دسترس است.`
          : 'اتصال برقرار شد.',
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err?.code === 'api_key_missing'
          ? 'ابتدا کلید API را وارد یا ایمپورت کنید.'
          : ('خطا در اتصال: ' + (err?.data?.detail || err?.code || 'failed')),
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="card card-pad flex items-center gap-2 mut text-sm max-w-xl">
        <Loader2 size={16} className="animate-spin" style={{ color: 'var(--acc)' }} />
        <span>در حال بارگذاری…</span>
      </div>
    );
  }

  return (
    <div className="grid gap-4 max-w-xl">
      <div className="card card-pad flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <ShieldCheck size={20} style={{ color: hasKey ? 'var(--acc)' : 'var(--mut)' }} />
          <div>
            <b className="block">{hasKey ? 'کلید API متصل و ذخیره شده است' : 'کلید API تنظیم نشده است'}</b>
            <span className="mut text-xs">
              {hasKey
                ? <>کلید فعلی: <code dir="ltr" className="px-1.5 py-0.5 rounded bg-[var(--bg)]">{keyHint}</code></>
                : 'کلید به صورت رمزنگاری‌شده در سرور ذخیره می‌شود.'}
            </span>
          </div>
        </div>
        {hasKey && (
          <button type="button" onClick={handleClearKey} disabled={saving} className="btn-ghost !min-h-[38px] !py-1.5 !px-3 text-xs">
            <Trash2 size={14} />
            <span>حذف کلید</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="card card-pad grid gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
          <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            <span>فعال‌سازی بخش طراحی هوشمند در سایت</span>
          </label>
          {onOpenCodes && (
            <button
              type="button"
              onClick={onOpenCodes}
              className="btn-ghost !min-h-[34px] !py-1 !px-3 text-xs"
            >
              <Ticket size={14} style={{ color: 'var(--acc)' }} />
              <span>مدیریت کدهای اعتبار</span>
            </button>
          )}
        </div>

        <p className="mut text-xs leading-6 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2">
          هر کاربر روزانه ۱ طراحی رایگان دارد و پس از آن می‌تواند با وارد کردن کد اعتبار صادرشده توسط مدیر، طرح‌های بیشتری بسازد.
        </p>

        <div className="text-sm grid gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="ai-global-system-prompt" className="inline-flex items-center gap-1.5 font-bold">
              <Sparkles size={15} style={{ color: 'var(--acc)' }} />
              <span>پرامپت سیستم دائمی (Global System Prompt)</span>
            </label>
            {systemPrompt !== '' && (
              <button
                type="button"
                onClick={() => setSystemPrompt('')}
                className="text-xs mut hover:text-[var(--ink)]"
              >
                پاک کردن
              </button>
            )}
          </div>
          <p className="mut text-xs leading-6">
            این متن به‌طور خودکار با هر پرامپت ارسالی کاربر ترکیب شده و به مدل تولید تصویر فرستاده می‌شود.
          </p>
          <textarea
            id="ai-global-system-prompt"
            className="inp leading-7 text-sm"
            rows={4}
            dir="auto"
            maxLength={4000}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder="مثلاً: طراحی رئال و حرفه‌ای تابلوی تبلیغاتی قابل ساخت در کارگاه، با نورپردازی طبیعی، متریال باکیفیت و خوانایی بالای حروف…"
          />
          <span className="mut text-[11px] text-left" dir="ltr">
            {faNum(systemPrompt.length)} / {faNum(4000)}
          </span>
        </div>

        <label className="text-sm grid gap-1">
          <span>نوع API تولید تصویر</span>
          <select className="sel" value={protocol} onChange={(e) => setProtocol(e.target.value)}>
            {PROTOCOLS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>

        <label className="text-sm grid gap-1">
          <span>آدرس پایه API (Base URL)</span>
          <input
            className="inp"
            dir="ltr"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
          />
        </label>

        <div className="grid gap-1.5">
          <div className="flex items-end gap-2">
            <label className="text-sm grid gap-1 flex-1 min-w-0">
              <span>نام مدل تولید تصویر</span>
              <input
                className="inp"
                dir="ltr"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-image-2.6"
              />
            </label>
            <button type="button" onClick={handleFetchModels} disabled={fetchingModels} className="btn-ghost !min-h-[44px] !px-3 text-xs shrink-0">
              <RefreshCw size={14} className={fetchingModels ? 'animate-spin' : ''} />
              <span>دریافت مدل‌ها</span>
            </button>
          </div>
          {models.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)]">
              {models.slice(0, 60).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModel(m)}
                  dir="ltr"
                  className="text-[11px] px-2.5 py-0.5 rounded-full border mut hover:text-[var(--ink)]"
                  style={{ borderColor: model === m ? 'var(--acc)' : 'var(--line)' }}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="text-sm grid gap-1">
          <span className="flex items-center gap-1.5">
            <KeyRound size={15} style={{ color: 'var(--acc)' }} />
            <span>{hasKey ? 'کلید API جدید (خالی = حفظ کلید قبلی)' : 'کلید API'}</span>
          </span>
          <div className="relative">
            <input
              className="inp !pl-10"
              dir="ltr"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              placeholder={hasKey ? 'کلید جدید…' : 'کلید API را وارد کنید…'}
              value={newApiKey}
              onChange={(e) => setNewApiKey(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'مخفی کردن' : 'نمایش'}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 mut hover:text-[var(--ink)] p-1"
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="grid gap-1.5 pt-1 border-t border-[var(--line)]">
          <span className="text-xs mut">یا ایمپورت کلید از فایل (.txt / .env / .json):</span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[180px]">
              <FileField accept=".txt,.env,.json,.key" value={importFile} onChange={setImportFile} />
            </div>
            <button
              type="button"
              onClick={handleImportFile}
              disabled={!importFile || importing}
              className="btn-ghost !min-h-[40px] !py-1.5 !px-3.5 text-xs shrink-0 disabled:opacity-50"
            >
              <Upload size={14} />
              <span>{importing ? '…' : 'ایمپورت فایل'}</span>
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className="p-3 rounded-xl border text-xs flex items-center gap-2 leading-6"
            style={{ borderColor: testResult.ok ? 'var(--acc)' : '#ef4444', background: 'var(--bg)' }}
          >
            {testResult.ok
              ? <CheckCircle2 size={16} className="shrink-0" style={{ color: 'var(--acc)' }} />
              : <XCircle size={16} className="shrink-0 text-red-500" />}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button type="submit" disabled={saving} className="btn-acc grow sm:grow-0">
            {saving ? 'در حال ذخیره…' : 'ذخیره تنظیمات'}
          </button>
          <button type="button" onClick={handleTest} disabled={testing} className="btn-ghost">
            {testing ? <Loader2 size={15} className="animate-spin" /> : null}
            <span>{testing ? 'در حال تست…' : 'تست اتصال'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
