import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import About from './components/About';
import Dashboard from './components/Admin/Dashboard';
import Login from './components/Admin/Login';
import Contact from './components/Contact';
import FeaturedSlider from './components/FeaturedSlider';
import FontPreview from './components/FontPreview';
import Footer from './components/Footer';
import Gallery from './components/Gallery';
import Header from './components/Header';
import Hero from './components/Hero';
import Lightbox from './components/Lightbox';
import PriceCalculator from './components/PriceCalculator';
import SignDesigner from './components/SignDesigner';
import SoftBackground from './components/ui/SoftBackground';
import Toast from './components/ui/Toast';
import { SiteDataProvider } from './context/SiteDataContext';
import { useContent } from './hooks/useContent';
import { useLikes } from './hooks/useLikes';
import { useProjects } from './hooks/useProjects';
import { useTheme } from './hooks/useTheme';
import { api } from './lib/api';
import { getPhotoParamFromUrl, getProjectShareCode, syncPhotoUrl } from './lib/share';
import './styles/tokens.css';
import './styles/base.css';

export default function App() {
  const { content, save, loading: contentLoading } = useContent();
  const themeProps = useTheme(content.activePalette);
  const projectsHook = useProjects();
  const likes = useLikes();
  const [page, setPage] = useState('home'); // home | price | fonts | admin
  const [toast, setToast] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [deepLinkedProject, setDeepLinkedProject] = useState(null);
  const [deepLinkLoading, setDeepLinkLoading] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [adminTab, setAdminTab] = useState('live');
  const [aiStatus, setAiStatus] = useState({
    enabled: true,
    configured: false,
    freeDailyLimit: 1,
    freeUsedToday: 0,
    freeRemaining: 1,
    codeCredits: 0,
    totalAvailable: 1,
    canGenerate: false,
    maxReferences: 2,
  });
  const deepLinkReqRef = useRef(0);
  const allKnownRef = useRef([]);

  const notify = useCallback((t) => setToast(t + ' @' + Date.now()), []);

  const refreshAiStatus = useCallback(() => {
    api.aiStatus().then((j) => {
      if (j && typeof j === 'object') setAiStatus((prev) => ({ ...prev, ...j }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.status().then((j) => setAdmin(!!j.admin)).catch(() => {});
    refreshAiStatus();
  }, [refreshAiStatus]);

  const sliderItems = useMemo(
    () => (projectsHook.featuredProjects?.length ? projectsHook.featuredProjects : projectsHook.projects),
    [projectsHook.featuredProjects, projectsHook.projects]
  );
  const allKnownProjects = useMemo(() => {
    const map = new Map();
    [deepLinkedProject, ...projectsHook.projects, ...(projectsHook.featuredProjects || [])]
      .filter(Boolean)
      .forEach((p) => {
        if (p?.id) map.set(p.id, p);
      });
    return Array.from(map.values());
  }, [deepLinkedProject, projectsHook.projects, projectsHook.featuredProjects]);
  allKnownRef.current = allKnownProjects;

  const selected = selectedId ? allKnownProjects.find((p) => p.id === selectedId) || null : null;
  const idx = selected ? allKnownProjects.findIndex((p) => p.id === selected.id) : -1;

  const resolvePhotoFromUrl = useCallback(async () => {
    const param = getPhotoParamFromUrl();
    if (!param) {
      deepLinkReqRef.current += 1;
      setDeepLinkLoading(false);
      setSelectedId(null);
      setDeepLinkedProject(null);
      return;
    }
    setPage('home');
    const local = allKnownRef.current.find(
      (p) => getProjectShareCode(p) === param || p.id === param
    );
    if (local) {
      setDeepLinkedProject(local);
      setSelectedId(local.id);
      setDeepLinkLoading(false);
      const canonical = getProjectShareCode(local);
      if (canonical && canonical !== param) syncPhotoUrl(local, 'replace');
      return;
    }
    const reqId = ++deepLinkReqRef.current;
    setDeepLinkLoading(true);
    try {
      const j = await api.project(param);
      if (reqId !== deepLinkReqRef.current) return;
      if (j?.project) {
        setDeepLinkedProject(j.project);
        setSelectedId(j.project.id);
        syncPhotoUrl(j.project, 'replace');
      } else {
        setSelectedId(null);
        setDeepLinkedProject(null);
        syncPhotoUrl('', 'replace');
        notify('تصویر مورد نظر پیدا نشد');
      }
    } catch {
      if (reqId !== deepLinkReqRef.current) return;
      setSelectedId(null);
      setDeepLinkedProject(null);
      syncPhotoUrl('', 'replace');
      notify('تصویر مورد نظر پیدا نشد');
    } finally {
      if (reqId === deepLinkReqRef.current) {
        setDeepLinkLoading(false);
      }
    }
  }, [notify]);

  const openProject = useCallback((id) => {
    deepLinkReqRef.current += 1;
    setDeepLinkLoading(false);
    const found = allKnownRef.current.find((p) => p.id === id || getProjectShareCode(p) === id);
    syncPhotoUrl(found || id, 'push');
    if (found) {
      setSelectedId(found.id);
    } else {
      resolvePhotoFromUrl();
    }
  }, [resolvePhotoFromUrl]);

  const closeLightbox = useCallback(() => {
    deepLinkReqRef.current += 1;
    setDeepLinkLoading(false);
    setSelectedId(null);
    setDeepLinkedProject(null);
    syncPhotoUrl('', 'replace');
  }, []);

  const step = (d) => {
    if (!allKnownProjects.length) return;
    const base = idx >= 0 ? idx : 0;
    const n = (base + d + allKnownProjects.length) % allKnownProjects.length;
    const nextProj = allKnownProjects[n];
    setSelectedId(nextProj.id);
    syncPhotoUrl(nextProj, 'replace');
  };

  useEffect(() => {
    resolvePhotoFromUrl();
    window.addEventListener('popstate', resolvePhotoFromUrl);
    return () => window.removeEventListener('popstate', resolvePhotoFromUrl);
  }, [resolvePhotoFromUrl]);

  const scrollTo = useCallback((id) => {
    closeLightbox();
    if (id === 'top') { setPage('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (['price', 'fonts', 'admin'].includes(id)) { setPage(id); window.scrollTo({ top: 0 }); return; }
    setPage('home');
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
  }, [closeLightbox]);

  return (
    <SiteDataProvider
      content={content}
      saveContent={save}
      projectsHook={projectsHook}
      likes={likes}
      themeProps={themeProps}
      notify={notify}
    >
      <div>
        <SoftBackground />
        <Header content={content} themeProps={themeProps} onNav={scrollTo} onAdmin={() => { setAdminTab('live'); scrollTo('admin'); }} />

        {page === 'home' && (
          <main className="wrap page flow">
            <Hero onCta={() => scrollTo('contact')} onGallery={() => scrollTo('gallery')} />
            <FeaturedSlider items={sliderItems} onOpen={openProject} />
            <Gallery hook={projectsHook} likes={likes} onOpen={openProject} notify={notify} categories={content.categories} />
            <SignDesigner
              aiStatus={aiStatus}
              whatsapp={content.whatsapp}
              notify={notify}
              onQuotaChanged={(nextQuota) => {
                if (nextQuota && typeof nextQuota === 'object') {
                  setAiStatus((prev) => ({ ...prev, ...nextQuota }));
                } else {
                  refreshAiStatus();
                }
              }}
            />
            <About />
            <Contact notify={notify} />
          </main>
        )}
        {page === 'price' && <PriceCalculator content={content} onBack={() => scrollTo('top')} notify={notify} />}
        {page === 'fonts' && <FontPreview content={content} onBack={() => scrollTo('top')} />}
        {page === 'admin' && (
          admin
            ? <Dashboard content={content} initialTab={adminTab} onAiChanged={refreshAiStatus} notify={notify} onContent={async (patch) => { await save(patch); }} onExit={async () => { await api.logout(); setAdmin(false); refreshAiStatus(); scrollTo('top'); }} />
            : <Login notify={notify} onOk={() => { setAdmin(true); refreshAiStatus(); notify('خوش آمدید'); }} />
        )}

        <Footer content={content} onAdmin={() => { setAdminTab('live'); scrollTo('admin'); }} onHome={() => scrollTo('top')} isAdminPage={page === 'admin'} />

        <Lightbox
          project={selected}
          loading={deepLinkLoading}
          all={allKnownProjects}
          liked={selected ? likes.liked.has(selected.id) : false}
          count={selected ? (likes.counts[selected.id] ?? selected.likes) : 0}
          onClose={closeLightbox}
          onPrev={() => step(1)}
          onNext={() => step(-1)}
          onLike={() => selected && likes.toggle(selected, selected.likes)}
          whatsapp={content.whatsapp}
          notify={notify}
        />
        <Toast toast={toast} />
        {contentLoading && <span className="hidden" />}
      </div>
    </SiteDataProvider>
  );
}
