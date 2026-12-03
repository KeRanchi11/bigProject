import { useSiteData } from '../context/SiteDataContext';
import { useHero } from '../hooks/useHero';
import EditableText, { EditSafe, useElementVisible } from './ui/EditableText';
import LiveCustomLayer from './ui/LiveCustomLayer';

export default function Hero({ onCta, onGallery }) {
  const { hero } = useHero();
  const site = useSiteData();
  const save = (k) => (v) => site?.saveHeroPatch({ [k]: v });

  const showEyebrow = useElementVisible('hero.eyebrow', { value: hero.eyebrow });
  const showHeadline1 = useElementVisible('hero.headline1', { value: hero.headline1 });
  const showHeadline2 = useElementVisible('hero.headline2', { value: hero.headline2 });
  const showDesc = useElementVisible('hero.description', { value: hero.description });
  const showCta = useElementVisible('hero.cta', { value: hero.cta });
  const showSecCta = useElementVisible('hero.secondaryCta', { textKey: 'hero.secondaryCta', fallback: 'دیدن نمونه‌کارها' });
  const showProofNum = useElementVisible('hero.proof_number', { value: hero.proof_number });
  const showProofText = useElementVisible('hero.proof_text', { value: hero.proof_text });
  const showNeonSmall = useElementVisible('hero.neon_small', { value: hero.neon_small });
  const showNeon1 = useElementVisible('hero.neon_line1', { value: hero.neon_line1 });
  const showNeon2 = useElementVisible('hero.neon_line2', { value: hero.neon_line2 });

  return (
    <section data-live-section="hero" className="relative grid md:grid-cols-2 gap-6 md:gap-8 items-center hero-top">
      <div>
        {showEyebrow && (
          <p className="mut text-sm mb-2">
            <EditableText elementId="hero.eyebrow" section="hero" label="عنوان کوچک هیرو" value={hero.eyebrow} placeholder="عنوان کوچک" onSave={save('eyebrow')} />
          </p>
        )}
        {(showHeadline1 || showHeadline2) && (
          <h1 className="text-4xl md:text-5xl font-black leading-[1.4] mb-3">
            {showHeadline1 && <EditableText elementId="hero.headline1" section="hero" label="تیتر اول هیرو" value={hero.headline1} placeholder="تیتر خط اول" onSave={save('headline1')} />}
            {showHeadline1 && showHeadline2 && <br />}
            {showHeadline2 && <EditableText elementId="hero.headline2" section="hero" label="تیتر دوم هیرو" value={hero.headline2} placeholder="تیتر خط دوم" onSave={save('headline2')} style={{ color: 'var(--acc)' }} />}
          </h1>
        )}
        {showDesc && (
          <p className="mut leading-8 mb-5">
            <EditableText elementId="hero.description" section="hero" label="توضیحات هیرو" value={hero.description} placeholder="توضیحات" multiline onSave={save('description')} />
          </p>
        )}
        {(showCta || showSecCta) && (
          <div className="flex flex-wrap gap-2">
            {showCta && (
              <EditSafe type="button" className="btn-acc" onClick={onCta}>
                <EditableText elementId="hero.cta" section="hero" label="دکمه اصلی هیرو" value={hero.cta} placeholder="متن دکمه" onSave={save('cta')} />
              </EditSafe>
            )}
            {showSecCta && (
              <EditSafe type="button" className="btn-ghost" onClick={onGallery}>
                <EditableText textKey="hero.secondaryCta" section="hero" label="دکمه دوم هیرو" fallback="دیدن نمونه‌کارها" />
              </EditSafe>
            )}
          </div>
        )}
        {(showProofNum || showProofText) && (
          <div className="flex items-center gap-3 mt-6 text-sm">
            {showProofNum && (
              <span className="text-2xl font-black" style={{ color: 'var(--acc)' }}>
                <EditableText elementId="hero.proof_number" section="hero" label="عدد آمار هیرو" value={hero.proof_number} placeholder="+۱۲۰" onSave={save('proof_number')} />
              </span>
            )}
            {showProofText && (
              <span className="mut">
                <EditableText elementId="hero.proof_text" section="hero" label="متن آمار هیرو" value={hero.proof_text} placeholder="متن اثبات" onSave={save('proof_text')} />
              </span>
            )}
          </div>
        )}
      </div>
      <div className="card pad-lg text-center neon-frame overflow-hidden" aria-label="نمایش نئون">
        {showNeonSmall && (
          <div className="neon-small mut text-sm">
            <EditableText elementId="hero.neon_small" section="hero" label="متن کوچک تابلو نئون" value={hero.neon_small} placeholder="متن کوچک نئون" onSave={save('neon_small')} />
          </div>
        )}
        {(showNeon1 || showNeon2) && (
          <div className="neon-big">
            {showNeon1 && <EditableText elementId="hero.neon_line1" section="hero" label="خط اول تابلو نئون" className="neon-big-line" value={hero.neon_line1} placeholder="خط اول نئون" onSave={save('neon_line1')} />}
            {showNeon1 && showNeon2 && <br />}
            {showNeon2 && <EditableText elementId="hero.neon_line2" section="hero" label="خط دوم تابلو نئون" className="neon-big-line" value={hero.neon_line2} placeholder="خط دوم نئون" onSave={save('neon_line2')} />}
          </div>
        )}
      </div>
      <LiveCustomLayer sectionId="hero" />
    </section>
  );
}
