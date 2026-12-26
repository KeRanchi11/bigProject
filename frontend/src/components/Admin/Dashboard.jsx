import { Check, ChevronDown, ExternalLink, Eye, Images, KeyRound, Link2, LogOut, Settings, Tags, Ticket, Type, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteData } from '../../context/SiteDataContext';
import { DEFAULT_BUSINESS_TAGS } from '../../hooks/useContent';
import { api } from '../../lib/api';
import { copyText, getProjectShareUrl } from '../../lib/share';
import { PALETTE_META } from '../ui/PalettePicker';
import FileField from '../ui/FileField';
import AiCodesTab from './AiCodesTab';
import AiSettingsTab from './AiSettingsTab';
import LiveEditor from './LiveEditor';
import TagPicker from './TagPicker';

const CATS = ['نئون', 'سردر فروشگاه', 'حروف برجسته', 'بیلبورد'];

const ADMIN_TABS = [
  { id: 'live', label: 'پیش‌نمایش زنده', group: 'مدیریت و محتوا', icon: Eye },
  { id: 'projects', label: 'نمونه‌کارها', group: 'مدیریت و محتوا', icon: Images },
  { id: 'cats', label: 'دسته‌بندی‌ها', group: 'مدیریت و محتوا', icon: Tags },
  { id: 'fonts', label: 'فونت‌ها', group: 'مدیریت و محتوا', icon: Type },
  { id: 'ai', label: 'طراحی هوشمند AI', group: 'تنظیمات و امنیت', icon: Wand2 },
  { id: 'ai-codes', label: 'کدهای اعتبار AI', group: 'تنظیمات و امنیت', icon: Ticket },
  { id: 'settings', label: 'تنظیمات سایت', group: 'تنظیمات و امنیت', icon: Settings },
  { id: 'password', label: 'رمز عبور', group: 'تنظیمات و امنیت', icon: KeyRound },
];
const TAB_GROUPS = ['مدیریت و محتوا', 'تنظیمات و امنیت'];

export default function Dashboard({ content, initialTab = 'live', onAiChanged, onContent, notify, onExit }) {
  const site = useSiteData();
  const [tab, setTab] = useState(initialTab || 'live');
  const [navOpen, setNavOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [rowsPage, setRowsPage] = useState(1);
  const [rowsHasMore, setRowsHasMore] = useState(false);
  const [rowsLoadingMore, setRowsLoadingMore] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'نئون', image: '', featured: false, tags: [] });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [createdShare, setCreatedShare] = useState(null);
  /* ── edit-project modal state ── */
  const [editProject, setEditProject] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', category: '', image: '', thumbnail_url: '', featured: false, tags: [] });
  const [editFile, setEditFile] = useState(null);
  const [editBusy, setEditBusy] = useState(false);
  /* ────────────────────────────── */
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [brand, setBrand] = useState(content.brandName || '');
  const [slogan, setSlogan] = useState(content.slogan || '');
  const [copyright, setCopyright] = useState(content.copyright || '');
  const [wa, setWa] = useState(content.whatsapp || '');
  const [pal, setPal] = useState(content.activePalette || 'ember');
  const [logoFile, setLogoFile] = useState(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [fontQueue, setFontQueue] = useState([]);
  const [fontBusy, setFontBusy] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newBizTag, setNewBizTag] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [editCatVal, setEditCatVal] = useState('');

  const fonts = Array.isArray(content.signFonts) ? content.signFonts : [];
  // Categories come from the database; hardcoded list is only a fallback.
  const catList = Array.isArray(content.categories) && content.categories.length ? content.categories : CATS;
  const businessTagList = Array.isArray(content.businessTags) && content.businessTags.length ? content.businessTags : DEFAULT_BUSINESS_TAGS;

  const registerBusinessTag = async (tag) => {
    const clean = String(tag || '').trim().slice(0, 60);
    if (!clean) return;
    if (businessTagList.includes(clean)) { notify('این کسب‌وکار وجود دارد'); return; }
    if (businessTagList.length >= 30) { notify('حداکثر ۳۰ کسب‌وکار'); return; }
    await onContent({ businessTags: [...businessTagList, clean] });
    notify('کسب‌وکار اضافه شد');
  };

  const addBusinessTagFromTab = async (e) => {
    e.preventDefault();
    const clean = newBizTag.trim().slice(0, 60);
    if (!clean) return;
    await registerBusinessTag(clean);
    setNewBizTag('');
  };

  const removeBusinessTag = async (tag) => {
    if (businessTagList.length <= 1) { notify('حداقل یک تگ کسب‌وکار باید بماند'); return; }
    await onContent({ businessTags: businessTagList.filter((t) => t !== tag) });
    notify('تگ کسب‌وکار حذف شد');
  };

  useEffect(() => {
    if (initialTab && ADMIN_TABS.some((t) => t.id === initialTab)) {
      setTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    setBrand(content.brandName || '');
    setSlogan(content.slogan || '');
    setCopyright(content.copyright || '');
    setWa(content.whatsapp || '');
    setPal(content.activePalette || 'ember');
  }, [content.brandName, content.slogan, content.copyright, content.whatsapp, content.activePalette]);

  const load = async (targetPage = 1, append = false) => {
    try {
      if (append) setRowsLoadingMore(true);
      const j = await api.projects({ page: targetPage, limit: 24, sort: 'new' });
      const list = j.items || j.projects || [];
      setRows((prev) => {
        if (!append) return list;
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...list.filter((x) => !seen.has(x.id))];
      });
      setRowsPage(targetPage);
      setRowsHasMore(Boolean(j.hasMore));
      if (!append) site?.projectsHook?.reload?.();
    } catch { notify('خطا در بارگذاری'); }
    finally { setRowsLoadingMore(false); }
  };
  useEffect(() => {
    load();
  }, []);

  const copyShareLink = async (projectOrUrl, key = 'banner') => {
    const url = typeof projectOrUrl === 'string' ? projectOrUrl : getProjectShareUrl(projectOrUrl);
    if (!url) return;
    const ok = await copyText(url);
    if (ok) {
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
      notify('لینک اختصاصی تصویر کپی شد');
    } else {
      notify('خطا در کپی لینک');
    }
  };

  const uploadThenCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { notify('عنوان لازم است'); return; }
    setBusy(true);
    try {
      let image = '';
      let thumbnail_url = '';
      if (file) {
        const j = await api.uploadImage(file);
        image = j.image_url || j.url;
        thumbnail_url = j.thumbnail_url || image;
      }
      if (!image) { notify('لطفاً یک تصویر انتخاب کنید'); setBusy(false); return; }
      const category = catList.includes(form.category) ? form.category : (catList[0] || 'نئون');
      const newId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      const title = form.title.trim();
      const created = await api.createProject({ id: newId, title, category, image, thumbnail_url, featured: form.featured, tags: form.tags });
      const shareUrl = getProjectShareUrl(created.shareCode || created.share_code || created.id || newId);
      setCreatedShare(shareUrl ? { title, url: shareUrl } : null);
      setForm({ title: '', category, image: '', featured: false, tags: [] });
      setFile(null);
      await load();
      notify('ذخیره شد');
    } catch (err) {
      notify('خطا: ' + (err.message || 'save_failed'));
    } finally { setBusy(false); }
  };

  const del = async (id) => {
    if (!confirm('حذف شود؟')) return;
    await api.deleteProject(id);
    await load();
  };

  const toggleFeat = async (p) => {
    await api.updateProject(p.id, { featured: !p.featured });
    await load();
  };

  const changeProjectCategory = async (p, category) => {
    try {
      await api.updateProject(p.id, { category });
      await load();
    } catch { notify('خطا در تغییر دسته‌بندی'); }
  };

  /* ── open / save / cancel edit ── */
  const openEdit = (p) => {
    setEditProject(p);
    setEditForm({
      title: p.title || '',
      category: p.category || catList[0] || '',
      image: p.image_url || p.image || '',
      thumbnail_url: p.thumbnail_url || '',
      featured: !!p.featured,
      tags: Array.isArray(p.tags) ? p.tags : [],
    });
    setEditFile(null);
    setEditBusy(false);
  };

  const cancelEdit = () => {
    setEditProject(null);
    setEditFile(null);
    setEditBusy(false);
  };

  const saveEdit = async () => {
    if (!editProject) return;
    if (!editForm.title.trim()) { notify('عنوان لازم است'); return; }
    setEditBusy(true);
    try {
      let image = editForm.image.trim();
      let thumbnail_url = editForm.thumbnail_url || '';
      // If a new file was chosen, upload it first
      if (editFile) {
        const j = await api.uploadImage(editFile);
        image = j.image_url || j.url;
        thumbnail_url = j.thumbnail_url || image;
      }
      if (!image) { notify('تصویر لازم است'); setEditBusy(false); return; }
      const category = catList.includes(editForm.category) ? editForm.category : (catList[0] || 'نئون');
      await api.updateProject(editProject.id, {
        title: editForm.title.trim(),
        category,
        image,
        thumbnail_url: thumbnail_url || null,
        featured: editForm.featured,
        tags: editForm.tags,
      });
      cancelEdit();
      await load();
      notify('پروژه ویرایش شد');
    } catch (err) {
      notify('خطا: ' + (err.message || 'update_failed'));
    } finally { setEditBusy(false); }
  };
  /* ─────────────────────────────── */

  const saveSettings = async () => {
    await onContent({ brandName: brand, slogan, copyright, whatsapp: wa, activePalette: pal });
    notify('تنظیمات ذخیره شد — پالت جدید برای همه اعمال شد');
  };

  // ---- categories (stored in DB via site_content) ----
  const addCat = async (e) => {
    e.preventDefault();
    const name = newCat.trim().slice(0, 60);
    if (!name) return;
    if (catList.includes(name)) { notify('این دسته‌بندی وجود دارد'); return; }
    if (catList.length >= 20) { notify('حداکثر ۲۰ دسته‌بندی'); return; }
    await onContent({ categories: [...catList, name] });
    setNewCat('');
    notify('دسته‌بندی اضافه شد');
  };

  const saveRenameCat = async () => {
    const to = editCatVal.trim().slice(0, 60);
    const from = editingCat;
    if (!to || !from) { setEditingCat(null); return; }
    if (to === from) { setEditingCat(null); return; }
    if (catList.includes(to)) { notify('این نام وجود دارد'); return; }
    try {
      const j = await api.renameCategory(from, to);
      await onContent({ categories: catList.map((c) => (c === from ? to : c)) });
      setEditingCat(null);
      notify('ویرایش شد (' + (j.moved || 0) + ' پروژه منتقل شد)');
      await load();
    } catch { notify('خطا در ویرایش دسته‌بندی'); }
  };

  const delCat = async (name) => {
    if (!confirm('«' + name + '» حذف شود؟')) return;
    try {
      await api.deleteCategory(name);
      await onContent({ categories: catList.filter((c) => c !== name) });
      notify('دسته‌بندی حذف شد');
    } catch (err) {
      if (err.code === 'category_in_use' || err.status === 409) {
        const n = (err.data && err.data.count) || rows.filter((p) => p.category === name).length;
        notify('اول پروژه‌ها را از این دسته منتقل کنید (' + n + ' پروژه)');
        await load();
      } else notify('خطا در حذف دسته‌بندی');
    }
  };

  // Single logo record: upload replaces logoUrl in DB; server deletes the old file.
  const uploadLogo = async () => {
    if (!logoFile || logoBusy) return;
    setLogoBusy(true);
    try {
      const j = await api.uploadImage(logoFile, { thumb: false });
      await onContent({ logoUrl: j.image_url || j.url });
      setLogoFile(null);
      notify('لوگو جایگزین شد');
    } catch { notify('خطا در آپلود لوگو'); }
    finally { setLogoBusy(false); }
  };

  const removeLogo = async () => {
    if (!confirm('لوگو حذف شود؟')) return;
    await onContent({ logoUrl: '' });
    notify('لوگو حذف شد');
  };

  const uploadFonts = async () => {
    if (!fontQueue.length || fontBusy) return;
    setFontBusy('شروع آپلود…');
    const list = [...fonts];
    let done = 0;
    for (let i = 0; i < fontQueue.length; i++) {
      const f = fontQueue[i];
      setFontBusy('در حال آپلود ' + (i + 1) + ' از ' + fontQueue.length + '…');
      try {
        const j = await api.uploadFont(f);
        const base = (f.name || 'font').replace(/\.(ttf|otf)$/i, '').replace(/[_-]+/g, ' ').trim() || 'فونت';
        list.push({
          name: base.slice(0, 60),
          family: 'F' + Date.now().toString(36) + i,
          fileUrl: j.url,
          googleUrl: ''
        });
        done++;
      } catch { notify('خطا در آپلود ' + (f.name || '')); }
    }
    // One DB write for the whole batch (metadata stored in site_content).
    await onContent({ signFonts: list });
    setFontQueue([]);
    setFontBusy('');
    notify(done + ' فونت ذخیره و در پایگاه داده ثبت شد');
  };

  const delFont = async (idx) => {
    if (!confirm('این فونت حذف شود؟')) return;
    const list = [...fonts];
    const [rm] = list.splice(idx, 1);
    if (rm && rm.fileUrl) {
      try { await api.deleteFont(rm.fileUrl); } catch { /* entry still removed below */ }
    }
    await onContent({ signFonts: list });
    notify('فونت حذف شد');
  };

  const changePass = async () => {
    if (nw.length < 8) { notify('رمز جدید حداقل ۸ حرف'); return; }
    try {
      await api.changePassword(cur, nw);
      setCur(''); setNw('');
      notify('رمز عوض شد');
    } catch { notify('رمز فعلی اشتباه است'); }
  };

  const activeTab = ADMIN_TABS.find((t) => t.id === tab) || ADMIN_TABS[0];
  const ActiveIcon = activeTab.icon;

  return (
    <section className="wrap page">
      {/* Mobile: compact single-row section picker + expandable grouped menu */}
      <div className="md:hidden card p-2 mb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNavOpen((o) => !o)}
            aria-expanded={navOpen}
            aria-controls="admin-mobile-nav"
            className="flex-1 min-w-0 min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-sm font-bold"
          >
            <span className="flex items-center gap-2 min-w-0">
              <ActiveIcon size={17} className="shrink-0 text-[var(--acc)]" />
              <span className="truncate">{activeTab.label}</span>
              <span className="text-[11px] font-normal mut truncate hidden min-[380px]:inline">· {activeTab.group}</span>
            </span>
            <ChevronDown size={17} className={'shrink-0 mut transition-transform duration-200 ' + (navOpen ? 'rotate-180' : '')} />
          </button>
          <button
            type="button"
            className="btn-ghost !min-h-[42px] !py-2 !px-3 text-xs shrink-0"
            onClick={onExit}
            aria-label="خروج از مدیریت"
          >
            <LogOut size={15} />
            <span>خروج</span>
          </button>
        </div>

        {navOpen && (
          <nav id="admin-mobile-nav" aria-label="بخش‌های پنل مدیریت" className="border-t border-[var(--line)] mt-2.5 pt-3 grid gap-3">
            {TAB_GROUPS.map((group) => (
              <div key={group}>
                <div className="text-[11px] font-semibold mut px-1 mb-1.5">{group}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ADMIN_TABS.filter((t) => t.group === group).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { setTab(id); setNavOpen(false); }}
                      className={'chip !rounded-xl !justify-start !w-full !px-3 !py-2 gap-2 text-xs' + (tab === id ? ' on' : '')}
                    >
                      <Icon size={15} className="shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        )}
      </div>

      {/* Desktop: inline horizontal tab strip */}
      <div className="hidden md:flex flex-wrap items-center gap-2 mb-4">
        {ADMIN_TABS.map(({ id, label }) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={'chip' + (tab === id ? ' on' : '')}>{label}</button>
        ))}
        <span className="grow" />
        <button type="button" className="btn-ghost" onClick={onExit}>خروج از مدیریت</button>
      </div>

      {tab === 'live' && <LiveEditor />}

      {tab === 'projects' && (
        <>
          <form onSubmit={uploadThenCreate} className="card card-pad grid gap-3 mb-4">
            <div className="grid md:grid-cols-12 gap-2.5 items-center">
              <input className="inp md:col-span-4 min-h-[46px]" placeholder="عنوان نمونه‌کار" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select className="sel md:col-span-2 min-h-[46px]" value={catList.includes(form.category) ? form.category : (catList[0] || '')} onChange={(e) => setForm({ ...form, category: e.target.value })} aria-label="نوع تابلو">
                {catList.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="md:col-span-3">
                <TagPicker
                  floating
                  options={businessTagList}
                  value={form.tags}
                  onChange={(tags) => setForm({ ...form, tags })}
                  onAddOption={registerBusinessTag}
                  onDeleteOption={removeBusinessTag}
                />
              </div>
              <div className="md:col-span-3 min-h-[46px] flex items-center">
                <FileField accept="image/jpeg,image/png,image/webp,image/gif,image/avif" value={file} onChange={setFile} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-sm flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
                منتخب
              </label>
              <button className="btn-acc grow sm:grow-0 sm:min-w-[200px]" disabled={busy}>{busy ? 'در حال ذخیره…' : 'افزودن نمونه‌کار'}</button>
            </div>
          </form>
          {createdShare && (
            <div className="card card-pad mb-4 flex flex-wrap items-center gap-2.5 text-sm" style={{ borderColor: 'var(--acc)' }}>
              <span className="font-bold shrink-0">لینک اختصاصی «{createdShare.title}»:</span>
              <input
                className="inp text-xs flex-1 min-w-[200px]"
                dir="ltr"
                readOnly
                value={createdShare.url}
                onClick={(e) => e.target.select()}
              />
              <button type="button" className="btn-acc !min-h-0 !py-2 !px-3.5 text-xs shrink-0" onClick={() => copyShareLink(createdShare.url, 'created')}>
                {copiedId === 'created' ? <Check size={14} /> : <Link2 size={14} />}
                <span>{copiedId === 'created' ? 'کپی شد' : 'کپی لینک'}</span>
              </button>
              <a href={createdShare.url} target="_blank" rel="noopener noreferrer" aria-label="باز کردن لینک تصویر" className="btn-ghost !min-h-0 !py-2 !px-3 text-xs shrink-0">
                <ExternalLink size={14} />
                <span>مشاهده</span>
              </a>
              <button type="button" className="btn-ghost !min-h-0 !py-2 !px-2.5 text-xs shrink-0" onClick={() => setCreatedShare(null)} aria-label="بستن">✕</button>
            </div>
          )}
          <div className="grid-gal">
            {rows.map((p) => {
              const shareUrl = getProjectShareUrl(p);
              return (
              <div key={p.id} className="card overflow-hidden">
                <img src={p.thumbnail_url || p.image_url || p.image} alt={p.title} width="320" height="144" loading="lazy" decoding="async" className="gal-img !h-36" />
                <div className="p-3 text-sm grid gap-2">
                  <b className="truncate">{p.title}</b>
                  <div className="flex items-center gap-2">
                    <select className="sel !py-1 !px-2 text-xs" value={catList.includes(p.category) ? p.category : ''} onChange={(e) => changeProjectCategory(p, e.target.value)} aria-label="دسته‌بندی">
                      {!catList.includes(p.category) && <option value={p.category}>{p.category} (قدیمی)</option>}
                      {catList.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <span className="mut text-xs shrink-0">❤️ {p.likes}</span>
                  </div>
                  {Array.isArray(p.tags) && p.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {p.tags.map((tItem) => (
                        <span key={tItem} className="text-[11px] px-2 py-0.5 rounded-full border mut" style={{ borderColor: 'var(--line)' }}>
                          {tItem}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" className="btn-ghost !min-h-0 !py-1.5 !px-2.5 text-xs" onClick={() => copyShareLink(p, p.id)}>
                      {copiedId === p.id ? <Check size={13} style={{ color: 'var(--acc)' }} /> : <Link2 size={13} style={{ color: 'var(--acc)' }} />}
                      <span>{copiedId === p.id ? 'کپی شد' : 'کپی لینک'}</span>
                    </button>
                    <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost !min-h-0 !py-1.5 !px-2 text-xs" title="باز کردن لینک تصویر" aria-label="باز کردن لینک تصویر">
                      <ExternalLink size={13} />
                    </a>
                    <button type="button" className="btn-ghost !min-h-0 !py-1.5 !px-2 text-xs" onClick={() => openEdit(p)}>✏️ ویرایش</button>
                    <button type="button" className="btn-ghost !min-h-0 !py-1.5 !px-2 text-xs" onClick={() => toggleFeat(p)}>{p.featured ? 'حذف از منتخب' : 'منتخب کن'}</button>
                    <button type="button" className="btn-ghost !min-h-0 !py-1.5 !px-2 text-xs" onClick={() => del(p.id)}>حذف</button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>

          {rowsHasMore && (
            <div className="flex justify-center mt-4">
              <button
                type="button"
                className="btn-ghost text-sm"
                disabled={rowsLoadingMore}
                onClick={() => load(rowsPage + 1, true)}
              >
                {rowsLoadingMore ? 'در حال بارگذاری…' : 'مشاهده نمونه‌کارهای بیشتر'}
              </button>
            </div>
          )}

          {/* ── Edit Project Modal ── */}
          {editProject && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }} onClick={(e) => { if (e.target === e.currentTarget) cancelEdit(); }}>
              <div className="card card-pad w-full max-w-lg grid gap-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-lg">ویرایش نمونه‌کار</h3>
                  <button className="btn-ghost !py-1 !px-2 text-lg" onClick={cancelEdit} aria-label="بستن">✕</button>
                </div>

                {/* Current image preview */}
                <div className="text-sm">
                  <span className="mut">تصویر فعلی:</span>
                  <div className="mt-2 rounded-lg overflow-hidden border" style={{ borderColor: 'var(--line)' }}>
                    <img src={editFile ? URL.createObjectURL(editFile) : editForm.image} alt={editForm.title} width="512" height="192" decoding="async" className="w-full h-48 object-cover" />
                  </div>
                </div>

                {/* Title */}
                <label className="text-sm">
                  عنوان
                  <input className="inp mt-1" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
                </label>

                {/* Category */}
                <label className="text-sm">
                  دسته‌بندی
                  <select className="sel mt-1" value={catList.includes(editForm.category) ? editForm.category : (catList[0] || '')} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}>
                    {!catList.includes(editForm.category) && <option value={editForm.category}>{editForm.category} (قدیمی)</option>}
                    {catList.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>

                {/* Image URL */}
                <label className="text-sm">
                  آدرس تصویر
                  <input className="inp mt-1" dir="ltr" value={editForm.image} onChange={(e) => { setEditForm({ ...editForm, image: e.target.value, thumbnail_url: '' }); setEditFile(null); }} />
                </label>

                {/* Unique Share Link */}
                <div className="text-sm">
                  <span>لینک اختصاصی اشتراک‌گذاری</span>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      className="inp text-xs flex-1 min-w-0"
                      dir="ltr"
                      readOnly
                      value={getProjectShareUrl(editProject)}
                      onClick={(e) => e.target.select()}
                    />
                    <button type="button" className="btn-ghost !min-h-0 !py-2 !px-3 text-xs shrink-0" onClick={() => copyShareLink(editProject, 'modal')}>
                      {copiedId === 'modal' ? <Check size={14} style={{ color: 'var(--acc)' }} /> : <Link2 size={14} style={{ color: 'var(--acc)' }} />}
                      <span>{copiedId === 'modal' ? 'کپی شد' : 'کپی'}</span>
                    </button>
                    <a href={getProjectShareUrl(editProject)} target="_blank" rel="noopener noreferrer" className="btn-ghost !min-h-0 !py-2 !px-2.5 text-xs shrink-0" title="باز کردن لینک تصویر" aria-label="باز کردن لینک تصویر">
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>

                {/* Upload new image */}
                <div className="text-sm">
                  یا آپلود تصویر جدید:
                  <div className="mt-1">
                    <FileField accept="image/jpeg,image/png,image/webp,image/gif,image/avif" value={editFile} onChange={(f) => setEditFile(f)} />
                  </div>
                </div>

                {/* Business/Industry Tags */}
                <div className="pt-1 border-t border-[var(--line)]">
                  <TagPicker
                    options={businessTagList}
                    value={editForm.tags}
                    onChange={(tags) => setEditForm({ ...editForm, tags })}
                    onAddOption={registerBusinessTag}
                    onDeleteOption={removeBusinessTag}
                  />
                </div>

                {/* Featured toggle */}
                <label className="text-sm flex items-center gap-2">
                  <input type="checkbox" checked={editForm.featured} onChange={(e) => setEditForm({ ...editForm, featured: e.target.checked })} />
                  منتخب
                </label>

                {/* Action buttons */}
                <div className="flex gap-3 pt-2">
                  <button className="btn-acc grow" disabled={editBusy} onClick={saveEdit}>
                    {editBusy ? 'در حال ذخیره…' : '💾 ذخیره تغییرات'}
                  </button>
                  <button className="btn-ghost" onClick={cancelEdit} disabled={editBusy}>انصراف</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'cats' && (
        <>
          <form onSubmit={addCat} className="card card-pad mb-4 flex gap-2">
            <input className="inp" placeholder="نام دسته‌بندی جدید (مثلاً چلنیوم)" value={newCat} onChange={(e) => setNewCat(e.target.value)} maxLength={60} />
            <button className="btn-acc shrink-0" type="submit">افزودن</button>
          </form>
          <div className="grid gap-2">
            {catList.map((c) => {
              const used = rows.filter((p) => p.category === c).length;
              return (
                <div key={c} className="card px-4 py-3 flex items-center gap-2 text-sm">
                  {editingCat === c ? (
                    <>
                      <input className="inp" value={editCatVal} onChange={(e) => setEditCatVal(e.target.value)} maxLength={60} />
                      <button className="btn-acc !py-1 !px-3 text-xs shrink-0" onClick={saveRenameCat}>ذخیره</button>
                      <button className="btn-ghost !py-1 !px-3 text-xs shrink-0" onClick={() => setEditingCat(null)}>لغو</button>
                    </>
                  ) : (
                    <>
                      <b className="grow truncate">{c}</b>
                      <span className="mut text-xs shrink-0">{used} پروژه</span>
                      <button className="btn-ghost !py-1 !px-2 text-xs shrink-0" onClick={() => { setEditingCat(c); setEditCatVal(c); }}>ویرایش</button>
                      <button className="btn-ghost !py-1 !px-2 text-xs shrink-0" disabled={used > 0} title={used > 0 ? 'ابتدا پروژه‌ها را به دسته دیگری منتقل کنید' : 'حذف'} onClick={() => delCat(c)}>حذف</button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mut text-xs leading-6 mt-3">ویرایش نام، همه پروژه‌های آن دسته را هم منتقل می‌کند. حذف فقط وقتی ممکن است که هیچ پروژه‌ای در آن دسته نباشد.</p>

          <div className="mt-6 pt-5 border-t border-[var(--line)]">
            <h3 className="font-extrabold mb-3 text-sm">تگ‌های کسب‌وکار (فیلتر گالری)</h3>
            <form onSubmit={addBusinessTagFromTab} className="card card-pad mb-3 flex gap-2">
              <input className="inp" placeholder="نام کسب‌وکار جدید (مثلاً گل‌فروشی)" value={newBizTag} onChange={(e) => setNewBizTag(e.target.value)} maxLength={60} />
              <button className="btn-acc shrink-0" type="submit">افزودن</button>
            </form>
            <div className="flex flex-wrap gap-2">
              {businessTagList.map((tItem) => (
                <div key={tItem} className="chip gap-2 text-xs">
                  <span>{tItem}</span>
                  <button
                    type="button"
                    onClick={() => removeBusinessTag(tItem)}
                    className="mut hover:text-[var(--ink)] font-bold"
                    aria-label={'حذف ' + tItem}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === 'fonts' && (
        <>
          <div className="card card-pad mb-4 grid gap-3">
            <h3 className="font-extrabold">آپلود گروهی فونت <span className="mut font-normal text-sm">(TTF / OTF — هر تعداد)</span></h3>
            <FileField accept=".ttf,.otf" multiple value={fontQueue} onChange={(files) => setFontQueue(files.slice(0, 100))} />
            {fontBusy && <p className="text-sm" style={{ color: 'var(--acc)' }}>{fontBusy}</p>}
            <button className="btn-acc" disabled={!fontQueue.length || !!fontBusy} onClick={uploadFonts}>
              {fontBusy || 'آپلود و ثبت در پایگاه داده'}
            </button>
          </div>
          <div className="grid gap-2">
            {fonts.length === 0 && <div className="card card-pad mut text-sm text-center">هنوز فونتی ثبت نشده است.</div>}
            {fonts.map((f, i) => (
              <div key={(f.family || '') + i} className="card px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <b className="block truncate" style={{ fontFamily: f.fileUrl ? "'" + f.family + "', Tahoma, sans-serif" : undefined }}>{f.name || f.family}</b>
                  <span className="mut text-xs">{f.fileUrl ? 'فونت آپلودشده' : 'فونت گوگل'}</span>
                </div>
                <button className="btn-ghost !py-1 !px-2 text-xs shrink-0" onClick={() => delFont(i)}>حذف</button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'ai' && <AiSettingsTab notify={notify} onChanged={onAiChanged} onOpenCodes={() => setTab('ai-codes')} />}

      {tab === 'ai-codes' && <AiCodesTab notify={notify} />}

      {tab === 'settings' && (
        <div className="card card-pad grid grid-cols-[minmax(0,1fr)] gap-3 max-w-xl">
          <label className="text-sm min-w-0">نام برند<input className="inp mt-1" value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
          <label className="text-sm">شعار (زیر نام برند در فوتر)<input className="inp mt-1" value={slogan} onChange={(e) => setSlogan(e.target.value)} /></label>
          <label className="text-sm">متن کپی‌رایت فوتر<input className="inp mt-1" value={copyright} onChange={(e) => setCopyright(e.target.value)} /></label>
          <label className="text-sm">واتساپ (فقط عدد، مثل 989121234567)<input className="inp mt-1" value={wa} onChange={(e) => setWa(e.target.value)} dir="ltr" /></label>
          <div className="text-sm">لوگوی سایت (تک‌رکورد — آپلود جدید جایگزین قبلی می‌شود)
            <div className="flex items-center gap-3 mt-2">
              {content.logoUrl
                ? <img src={content.logoUrl} alt="لوگوی سایت" width="56" height="56" decoding="async" className="h-14 w-auto max-w-[220px] object-contain rounded-lg border" style={{ borderColor: 'var(--line)' }} />
                : <span className="mut text-xs">بدون لوگو (آیکون پیش‌فرض)</span>}
              <FileField accept="image/jpeg,image/png,image/webp,image/gif,image/avif" value={logoFile} onChange={setLogoFile} />
            </div>
            <div className="flex gap-2 mt-2">
              <button className="btn-acc !min-h-0 !py-2 !px-4 text-sm" disabled={!logoFile || logoBusy} onClick={uploadLogo}>{logoBusy ? '…' : 'آپلود و جایگزینی لوگو'}</button>
              {content.logoUrl && <button className="btn-ghost !min-h-0 !py-2 !px-4 text-sm" onClick={removeLogo}>حذف لوگو</button>}
            </div>
          </div>
          <div className="text-sm">پالت رنگ سایت (برای همه کاربران)
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {PALETTE_META.map((m) => (
                <button key={m.id} type="button" title={m.name} aria-label={m.name} onClick={() => setPal(m.id)} className={'sw' + (pal === m.id ? ' on' : '')} style={{ background: m.dot }} />
              ))}
              <span className="mut text-xs">{(PALETTE_META.find((m) => m.id === pal) || {}).name || pal}</span>
            </div>
            <p className="mut text-xs leading-6 mt-1">روشن/تیره همچنان انتخاب هر کاربر است و تغییر نمی‌کند.</p>
          </div>
          <button className="btn-acc" onClick={saveSettings}>ذخیره تنظیمات</button>
        </div>
      )}

      {tab === 'password' && (
        <div className="card card-pad grid gap-3 max-w-xl">
          <label className="text-sm">رمز فعلی<input className="inp mt-1" type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></label>
          <label className="text-sm">رمز جدید (حداقل ۸ حرف)<input className="inp mt-1" type="password" value={nw} onChange={(e) => setNw(e.target.value)} /></label>
          <button className="btn-acc" onClick={changePass}>تغییر رمز</button>
        </div>
      )}
    </section>
  );
}
