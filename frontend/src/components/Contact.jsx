import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { useLiveEdit, useSiteData } from '../context/SiteDataContext';
import { useContact } from '../hooks/useContact';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function Contact({ notify }) {
  const { contact } = useContact();
  const { editMode } = useLiveEdit();
  const site = useSiteData();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [showLinks, setShowLinks] = useState(false);
  const wa = contact.whatsapp || '989121234567';
  const save = (k) => (v) => site?.saveContactPatch({ [k]: v });

  const namePh = site ? site.t('contact.namePlaceholder', 'نام شما') : 'نام شما';
  const phonePh = site ? site.t('contact.phonePlaceholder', 'شماره تماس (مثل 09120000000)') : 'شماره تماس (مثل 09120000000)';
  const msgPh = site ? site.t('contact.msgPlaceholder', 'درباره تابلو چه چیزی در ذهن دارید؟ ابعاد، متن، رنگ…') : 'درباره تابلو چه چیزی در ذهن دارید؟ ابعاد، متن، رنگ…';

  const showEyebrow = useElementVisible('contact.eyebrow', { value: contact.eyebrow, fallback: 'وقتشه بدرخشید' });
  const showH1 = useElementVisible('contact.headline1', { value: contact.headline1, fallback: 'برای دیده شدن' });
  const showH2 = useElementVisible('contact.headline2', { value: contact.headline2, fallback: 'آماده‌ید؟' });
  const showDesc = useElementVisible('contact.description', { value: contact.description });
  const showWhatsappBtn = useElementVisible('contact.whatsappBtn', { textKey: 'contact.whatsappBtn', fallback: 'گفت‌وگو در واتساپ' });
  const showInstaBtn = useElementVisible('contact.instagramBtn', { textKey: 'contact.instagramBtn', fallback: 'اینستاگرام' }) && Boolean(contact.instagram || editMode);
  const showSubmitBtn = useElementVisible('contact.submitBtn', { textKey: 'contact.submitBtn', fallback: 'ارسال درخواست مشاوره' });
  const showNote = useElementVisible('contact.note', { textKey: 'contact.note', fallback: 'با ارسال فرم، مستقیم به واتساپ مجموعه وصل می‌شوید. بدون اسپم.' });

  const submit = (e) => {
    e.preventDefault();
    if (editMode) return;
    if (!name.trim() || !phone.trim()) { notify('نام و شماره تماس لازم است'); return; }
    const text = 'سلام، من ' + name + ' هستم (' + phone + '). ' + msg;
    window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank');
    notify('در واتساپ ادامه دهید');
  };

  return (
    <section id="contact" data-live-section="contact" className="relative">
      <div className="card pad-lg grid md:grid-cols-2 gap-5 md:gap-6">
        <div>
          {showEyebrow && (
            <p className="mut text-sm mb-1">
              <EditableText elementId="contact.eyebrow" section="contact" label="عنوان کوچک تماس" value={contact.eyebrow} fallback="وقتشه بدرخشید" placeholder="عنوان کوچک" onSave={save('eyebrow')} />
            </p>
          )}
          {(showH1 || showH2) && (
            <h2 className="text-3xl font-black leading-[1.6] mb-2">
              {showH1 && <EditableText elementId="contact.headline1" section="contact" label="تیتر اول تماس" value={contact.headline1} fallback="برای دیده شدن" placeholder="تیتر خط اول" onSave={save('headline1')} />}
              {showH1 && showH2 && <br />}
              {showH2 && <EditableText elementId="contact.headline2" section="contact" label="تیتر دوم تماس" value={contact.headline2} fallback="آماده‌ید؟" placeholder="تیتر خط دوم" onSave={save('headline2')} style={{ color: 'var(--acc)' }} />}
            </h2>
          )}
          {showDesc && (
            <p className="mut leading-7 mb-4">
              <EditableText elementId="contact.description" section="contact" label="توضیحات تماس" value={contact.description} placeholder="توضیحات بخش تماس" multiline onSave={save('description')} />
            </p>
          )}
          {(showWhatsappBtn || showInstaBtn) && (
            <div className="flex flex-wrap gap-2 text-sm">
              {showWhatsappBtn && (
                <EditSafe
                  as="a"
                  className="btn-acc"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="گفت‌وگو و مشاوره رایگان در واتساپ"
                  href={'https://wa.me/' + wa}
                >
                  <EditableText textKey="contact.whatsappBtn" section="contact" label="دکمه واتساپ تماس" fallback="گفت‌وگو در واتساپ" />
                </EditSafe>
              )}
              {showInstaBtn && (
                <EditSafe
                  as="a"
                  className="btn-ghost"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="صفحه اینستاگرام تابلوسازی ملکی"
                  href={contact.instagram || '#'}
                >
                  <EditableText textKey="contact.instagramBtn" section="contact" label="دکمه اینستاگرام تماس" fallback="اینستاگرام" />
                </EditSafe>
              )}
            </div>
          )}
          {editMode && (
            <div className="mt-3">
              <button type="button" onClick={() => setShowLinks((s) => !s)} className="text-xs mut hover:text-[var(--ink)] inline-flex items-center gap-1">
                <Link2 size={13} />
                <span>{showLinks ? 'بستن لینک‌های تماس' : 'ویرایش شماره واتساپ و لینک اینستاگرام'}</span>
              </button>
              {showLinks && (
                <div className="mt-2 p-2.5 rounded-xl border border-[var(--line)] grid gap-2 text-xs bg-[var(--bg)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mut shrink-0">واتساپ:</span>
                    <EditableText
                      elementId="contact.whatsapp"
                      section="contact"
                      label="شماره واتساپ"
                      value={contact.whatsapp}
                      placeholder="989121234567"
                      onSave={(v) => save('whatsapp')(v.replace(/\D/g, ''))}
                      className="px-1.5 py-0.5"
                      style={{ direction: 'ltr' }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="mut shrink-0">اینستاگرام:</span>
                    <EditableText
                      elementId="contact.instagram"
                      section="contact"
                      label="لینک اینستاگرام"
                      value={contact.instagram}
                      placeholder="https://instagram.com/..."
                      onSave={save('instagram')}
                      className="px-1.5 py-0.5 truncate max-w-[220px]"
                      style={{ direction: 'ltr' }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        <form onSubmit={submit} className="grid gap-3">
          <div>
            {editMode && (
              <div className="text-[11px] mut mb-1">
                متن راهنما: <EditableText textKey="contact.namePlaceholder" section="contact" fallback="نام شما" />
              </div>
            )}
            <input className="inp" placeholder={namePh} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            {editMode && (
              <div className="text-[11px] mut mb-1">
                متن راهنما: <EditableText textKey="contact.phonePlaceholder" section="contact" fallback="شماره تماس (مثل 09120000000)" />
              </div>
            )}
            <input className="inp" placeholder={phonePh} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            {editMode && (
              <div className="text-[11px] mut mb-1">
                متن راهنما: <EditableText textKey="contact.msgPlaceholder" section="contact" fallback="درباره تابلو چه چیزی در ذهن دارید؟ ابعاد، متن، رنگ…" />
              </div>
            )}
            <textarea className="inp" rows={4} placeholder={msgPh} value={msg} onChange={(e) => setMsg(e.target.value)} />
          </div>
          {showSubmitBtn && (
            <EditSafe className="btn-acc" type="submit">
              <EditableText textKey="contact.submitBtn" section="contact" label="دکمه ارسال فرم تماس" fallback="ارسال درخواست مشاوره" />
            </EditSafe>
          )}
          {showNote && (
            <p className="mut text-xs leading-6">
              <EditableText textKey="contact.note" section="contact" label="توضیح زیر فرم تماس" fallback="با ارسال فرم، مستقیم به واتساپ مجموعه وصل می‌شوید. بدون اسپم." />
            </p>
          )}
        </form>
      </div>
      <LiveCustomLayer sectionId="contact" />
    </section>
  );
}
