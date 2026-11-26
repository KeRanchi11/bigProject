import { useSiteData } from '../context/SiteDataContext';
import { useHero } from '../hooks/useHero';
import EditableText, { EditSafe } from './ui/EditableText';

export default function Hero({ onCta, onGallery }) {
  const { hero } = useHero();
  const site = useSiteData();
  const save = (k) => (v) => site?.saveHeroPatch({ [k]: v });

  return (
    <section className="grid md:grid-cols-2 gap-6 md:gap-8 items-center hero-top">
      <div>
        <p className="mut text-sm mb-2">
          <EditableText value={hero.eyebrow} placeholder="عنوان کوچک" onSave={save('eyebrow')} />
        </p>
        <h1 className="text-4xl md:text-5xl font-black leading-[1.4] mb-3">
          <EditableText value={hero.headline1} placeholder="تیتر خط اول" onSave={save('headline1')} />
          <br />
          <EditableText value={hero.headline2} placeholder="تیتر خط دوم" onSave={save('headline2')} style={{ color: 'var(--acc)' }} />
        </h1>
        <p className="mut leading-8 mb-5">
          <EditableText value={hero.description} placeholder="توضیحات" multiline onSave={save('description')} />
        </p>
        <div className="flex flex-wrap gap-2">
          <EditSafe type="button" className="btn-acc" onClick={onCta}>
            <EditableText value={hero.cta} placeholder="متن دکمه" onSave={save('cta')} />
          </EditSafe>
          <EditSafe type="button" className="btn-ghost" onClick={onGallery}>
            <EditableText textKey="hero.secondaryCta" fallback="دیدن نمونه‌کارها" />
          </EditSafe>
        </div>
        <div className="flex items-center gap-3 mt-6 text-sm">
          <span className="text-2xl font-black" style={{ color: 'var(--acc)' }}>
            <EditableText value={hero.proof_number} placeholder="+۱۲۰" onSave={save('proof_number')} />
          </span>
          <span className="mut">
            <EditableText value={hero.proof_text} placeholder="متن اثبات" onSave={save('proof_text')} />
          </span>
        </div>
      </div>
      <div className="card pad-lg text-center neon-frame overflow-hidden" aria-label="نمایش نئون">
        <div className="neon-small mut text-sm">
          <EditableText value={hero.neon_small} placeholder="متن کوچک نئون" onSave={save('neon_small')} />
        </div>
        <div className="neon-big">
          <EditableText value={hero.neon_line1} placeholder="خط اول نئون" onSave={save('neon_line1')} />
          <br />
          <EditableText value={hero.neon_line2} placeholder="خط دوم نئون" onSave={save('neon_line2')} />
        </div>
      </div>
    </section>
  );
}
