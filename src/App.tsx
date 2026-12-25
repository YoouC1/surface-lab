import { useCallback, useEffect, useRef, useState } from 'react';
import { dicts, LangContext, useT, type Lang } from './i18n';
import { setTheme, useAppState } from './core/store';
import { IconArrow, IconClose, IconMenu, IconMoon, IconSun } from './components/icons';
import { ToastProvider } from './components/Toast';
import { Lab1Light } from './labs/Lab1Light';
import { Lab2Layers } from './labs/Lab2Layers';
import { Lab3Elevation } from './labs/Lab3Elevation';
import { Lab4DarkDepth } from './labs/Lab4DarkDepth';
import { Lab5ColourShadow } from './labs/Lab5ColourShadow';
import { Lab6BlurScrim } from './labs/Lab6BlurScrim';
import { Lab7Refraction } from './labs/Lab7Refraction';
import { Lab8Stage } from './labs/Lab8Stage';
import { ExportWorkbench } from './labs/ExportWorkbench';
import { CloudPresetGallery } from './labs/CloudPresetGallery';

function langFromPath(pathname: string): Lang {
  return /^\/zh(\/|$)/i.test(pathname) ? 'zh' : 'en';
}

function canonicalUrl(lang: Lang): string {
  const origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'https://surface-light-lab.vercel.app';
  return `${origin}${lang === 'zh' ? '/zh/' : '/'}`;
}

function BrandMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="flex-none">
      <rect x="4" y="4" width="18" height="18" rx="4" fill="var(--sl-paper)" stroke="var(--sl-hairline-strong)" />
      <rect x="9" y="9" width="18" height="18" rx="4" fill="var(--sl-paper)" stroke="var(--sl-hairline-strong)" />
      <rect x="14" y="14" width="16" height="16" rx="4" fill="var(--sl-ink)" />
      <circle cx="22" cy="22" r="2.4" fill="var(--sl-page)" />
    </svg>
  );
}

function LangSwitch({ lang, onSwitch }: { lang: Lang; onSwitch: (next: Lang) => void }) {
  const { t } = useT();
  return (
    <div className="segmented w-full" role="group" aria-label={t.ui.langAria}>
      <button
        type="button"
        className="flex-1"
        aria-pressed={lang === 'en'}
        onClick={() => onSwitch('en')}
        lang="en"
      >
        EN
      </button>
      <button
        type="button"
        className="flex-1"
        aria-pressed={lang === 'zh'}
        onClick={() => onSwitch('zh')}
        lang="zh-CN"
      >
        中文
      </button>
    </div>
  );
}

function ThemeToggle() {
  const { t } = useT();
  const theme = useAppState((s) => s.theme);
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t.ui.themeAria}
      className="btn w-full justify-between"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <span className="flex items-center gap-2">
        {dark ? <IconMoon width={14} height={14} /> : <IconSun width={14} height={14} />}
        {dark ? t.ui.themeDark : t.ui.themeLight}
      </span>
      <span className="switch-track" aria-hidden="true" />
    </button>
  );
}

function TocList({
  active,
  onNavigate,
}: {
  active: string;
  onNavigate: (id: string) => void;
}) {
  const { t } = useT();
  return (
    <nav aria-label={t.toc.label} className="mt-6">
      <p className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{t.toc.label}</p>
      <ul className="space-y-0.5">
        {t.toc.chapters.map((ch) => (
          <li key={ch.id}>
            <a
              href={`#${ch.id}`}
              className="toc-link"
              aria-current={active === ch.id ? 'true' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(ch.id);
              }}
            >
              <span className="toc-dot" aria-hidden="true" />
              <span>{ch.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SidebarContent({
  lang,
  onSwitchLang,
  active,
  onNavigate,
}: {
  lang: Lang;
  onSwitchLang: (next: Lang) => void;
  active: string;
  onNavigate: (id: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="flex min-h-full flex-col px-5 py-6">
      <a
        href="#intro"
        className="flex items-center gap-3"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('intro');
        }}
      >
        <BrandMark />
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold leading-tight tracking-[-0.01em]">{t.brand.name}</span>
          <span className="mt-0.5 block font-mono text-[10px] text-muted">{t.brand.kicker}</span>
        </span>
      </a>

      <div className="min-h-0 flex-1">
        <TocList active={active} onNavigate={onNavigate} />
      </div>

      <div className="mt-6 space-y-2.5 border-t border-hairline pt-4">
        <LangSwitch lang={lang} onSwitch={onSwitchLang} />
        <ThemeToggle />
        <a
          href="#export"
          className="btn btn-primary w-full"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('export');
          }}
        >
          {t.ui.exportJump}
          <IconArrow width={14} height={14} />
        </a>
      </div>
    </div>
  );
}

function HeroSpecimen() {
  return (
    <div className="relative hidden h-[220px] overflow-hidden rounded-2xl border border-hairline bg-subtle hairline-grid sm:block">
      <div className="absolute left-[9%] top-[18%] w-[120px] rounded-xl border border-hairline bg-paper p-3">
        <div className="h-1.5 w-10 rounded-full bg-subtle-2" />
        <div className="mt-3 h-1.5 w-16 rounded-full bg-subtle" />
        <span className="anno absolute -top-5 left-0">L0</span>
      </div>
      <div
        className="absolute left-[34%] top-[26%] w-[140px] rounded-xl border border-hairline bg-paper p-3"
        style={{ boxShadow: '0 1px 2px rgba(0,0,0,.06), 0 3px 6px rgba(0,0,0,.05), 0 12px 24px -8px rgba(0,0,0,.16)' }}
      >
        <div className="h-1.5 w-12 rounded-full bg-subtle-2" />
        <div className="mt-3 h-1.5 w-20 rounded-full bg-subtle" />
        <div className="mt-2 h-1.5 w-12 rounded-full bg-subtle" />
        <span className="anno anno-box absolute -top-6 left-0">L2</span>
      </div>
      <div
        className="absolute left-[63%] top-[14%] w-[150px] rounded-xl border border-hairline bg-paper p-3"
        style={{ boxShadow: '0 1px 2px rgba(0,0,0,.08), 0 6px 12px -2px rgba(0,0,0,.07), 0 18px 34px -10px rgba(0,0,0,.18), 0 36px 60px -18px rgba(0,0,0,.14)' }}
      >
        <div className="h-1.5 w-14 rounded-full bg-subtle-2" />
        <div className="mt-3 h-1.5 w-24 rounded-full bg-subtle" />
        <div className="mt-2 h-1.5 w-16 rounded-full bg-subtle" />
        <span className="anno anno-box absolute -top-6 left-0">L4</span>
      </div>
      {/* red measurement guide */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 720 220" preserveAspectRatio="none" aria-hidden="true">
        <line x1="64" y1="196" x2="660" y2="196" stroke="var(--sl-red)" strokeWidth="1" strokeDasharray="3 5" />
        <line x1="64" y1="190" x2="64" y2="202" stroke="var(--sl-red)" strokeWidth="1" />
        <line x1="660" y1="190" x2="660" y2="202" stroke="var(--sl-red)" strokeWidth="1" />
      </svg>
      <span className="anno anno-box absolute bottom-3 right-3">elevation · 0 → 4</span>
    </div>
  );
}

function Intro() {
  const { t } = useT();
  const c = t.intro;
  return (
    <section id="intro" aria-labelledby="intro-title" className="scroll-mt-24 pt-2 lg:pt-6">
      <div className="essay-col">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{c.eyebrow}</p>
        <h1 id="intro-title" className="essay-title mt-4 text-[2.5rem] sm:text-[3.3rem]">
          {c.title}
        </h1>
        <p className="mt-5 text-[1.18rem] leading-relaxed text-ink-soft">{c.lede}</p>
        <div className="mt-6 hidden sm:block">
          <HeroSpecimen />
        </div>
        <div className="essay-prose mt-6">
          {c.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>

      <div className="essay-col mt-8">
        <div className="rounded-2xl border border-hairline bg-paper p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold">{c.principlesTitle}</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {c.principles.map((p, i) => (
              <li key={i}>
                <span className="font-mono text-[10.5px] tabular text-muted">0{i + 1}</span>
                <h3 className="mt-1 text-[13.5px] font-semibold">{p.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{p.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-hairline bg-subtle p-4">
          <span className="red-pill mt-1.5 flex-none" aria-hidden="true" />
          <div>
            <p className="text-[13px] font-semibold">{c.legendTitle}</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{c.legendBody}</p>
          </div>
        </div>
        <p className="mt-4 text-[12.5px] leading-relaxed text-muted">{c.startHint}</p>
      </div>
    </section>
  );
}

function References() {
  const { t } = useT();
  const c = t.references;
  return (
    <section id="references" aria-labelledby="references-title" className="scroll-mt-24 pt-20 lg:pt-28">
      <div className="essay-col">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{c.eyebrow}</p>
        <h2 id="references-title" className="essay-h2 mt-3 text-[1.9rem] sm:text-[2.35rem]">
          {c.title}
        </h2>
        <p className="mt-4 text-[1.05rem] leading-relaxed text-ink-soft">{c.lede}</p>
        <ul className="mt-6 divide-y divide-hairline rounded-2xl border border-hairline bg-paper">
          {c.items.map((item) => (
            <li key={item.url}>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-subtle sm:px-5"
              >
                <span>
                  <span className="block text-[13.5px] font-medium text-ink group-hover:underline">{item.title}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">{item.note}</span>
                </span>
                <span className="mt-0.5 font-mono text-[12px] text-muted" aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Footer() {
  const { t } = useT();
  return (
    <footer className="essay-col mt-24 border-t border-hairline pb-10 pt-8">
      <p className="text-[12.5px] leading-relaxed text-muted">{t.footer.line}</p>
      <p className="mt-1.5 text-[12px] text-muted">{t.footer.note}</p>
      <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">MIT License · 2026</p>
    </footer>
  );
}

function Essay() {
  return (
    <main id="content" className="lg:pl-[272px]">
      <div className="mx-auto max-w-[980px] px-5 pb-8 pt-6 sm:px-8 lg:pt-14">
        <Intro />
        <Lab1Light />
        <Lab2Layers />
        <Lab3Elevation />
        <Lab4DarkDepth />
        <Lab5ColourShadow />
        <Lab6BlurScrim />
        <Lab7Refraction />
        <Lab8Stage />
        <ExportWorkbench />
        <CloudPresetGallery />
        <References />
        <Footer />
      </div>
    </main>
  );
}

function Shell() {
  const [lang, setLang] = useState<Lang>(() => langFromPath(window.location.pathname));
  const [active, setActive] = useState('intro');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const { t } = useT();

  // Localised document metadata
  useEffect(() => {
    const d = dicts[lang];
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.body.classList.toggle('zh', lang === 'zh');
    document.title = d.meta.title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', d.meta.description);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', canonicalUrl(lang));
  }, [lang]);

  useEffect(() => {
    const onPop = () => setLang(langFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Scroll spy
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const ids = dicts[lang].toc.chapters.map((c) => c.id);
      let current = ids[0] ?? 'intro';
      const probe = window.innerWidth >= 1024 ? 140 : 180;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top - probe <= 0) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = ids[ids.length - 1] ?? current;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [lang]);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      const first = drawerRef.current?.querySelector<HTMLElement>('button, a');
      first?.focus();
    }, 30);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [drawerOpen]);

  const navigate = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    setDrawerOpen(false);
    try {
      const base = lang === 'zh' ? '/zh/' : '/';
      window.history.replaceState(null, '', `${base}${window.location.search}#${id}`);
    } catch {
      /* history may be unavailable in odd embeddings */
    }
  }, [lang]);

  const switchLang = useCallback((next: Lang) => {
    if (next === lang) return;
    const path = next === 'zh' ? '/zh/' : '/';
    try {
      window.history.pushState(null, '', `${path}${window.location.search}${window.location.hash}`);
    } catch {
      /* ignore */
    }
    setLang(next);
  }, [lang]);

  const sidebarProps = { lang, onSwitchLang: switchLang, active, onNavigate: navigate };
  const theme = useAppState((s) => s.theme);

  return (
    <LangContext.Provider value={lang}>
      <a
        href="#content"
        className="btn btn-sm sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100]"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        {t.ui.skipToContent}
      </a>
      <div className="hidden lg:block">
        <aside className="sidebar" aria-label={t.brand.name}>
          <SidebarContent {...sidebarProps} />
        </aside>
      </div>

      {/* mobile top bar */}
      <header className="mobile-bar">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-label={t.ui.menu}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <IconMenu width={16} height={16} />
          <span>{t.ui.menu}</span>
        </button>
        <a href="#intro" className="min-w-0 flex-1 truncate text-center text-[13px] font-semibold" onClick={(e) => { e.preventDefault(); navigate('intro'); }}>
          {t.brand.name}
        </a>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-label={t.ui.themeAria}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <IconMoon width={15} height={15} /> : <IconSun width={15} height={15} />}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost font-medium"
          aria-label={t.ui.langAria}
          onClick={() => switchLang(lang === 'zh' ? 'en' : 'zh')}
        >
          {lang === 'zh' ? 'EN' : '中文'}
        </button>
      </header>

      {drawerOpen ? (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <div className="drawer" role="dialog" aria-modal="true" aria-label={t.toc.label} ref={drawerRef}>
            <button
              type="button"
              className="btn btn-sm btn-ghost absolute right-3 top-4"
              aria-label={t.ui.close}
              onClick={() => setDrawerOpen(false)}
            >
              <IconClose width={16} height={16} />
            </button>
            <SidebarContent {...sidebarProps} />
          </div>
        </>
      ) : null}

      <Essay />
    </LangContext.Provider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
