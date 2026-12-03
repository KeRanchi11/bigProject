import { useSiteData } from '../../context/SiteDataContext';
import CustomDesignElement from './CustomDesignElement';

export default function LiveCustomLayer({ sectionId }) {
  const site = useSiteData();
  const items = (site?.liveDesign?.customElements || []).filter((el) => el.section === sectionId);
  if (!items.length) return null;

  return (
    <div className="live-custom-layer" aria-hidden={false}>
      {items.map((el) => (
        <CustomDesignElement key={el.id} element={el} />
      ))}
    </div>
  );
}
