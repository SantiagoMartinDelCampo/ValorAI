// Landing pública. Se compila en build (scripts/build-landing.mjs):
// se prerenderiza a HTML estático y se hidrata con un bundle de producción.
import React, { useState, useEffect, useRef } from 'react';

// ─── LOGO SVG ───────────────────────────────────────────────────────────────
const LogoSVG = ({ style }) => (
  <svg width="94" height="27" viewBox="0 0 94 27" fill="none" xmlns="http://www.w3.org/2000/svg" style={style}>
    <path d="M23.5549 0L13.5354 25.7695H10.0197L0.00019455 0H3.63887L11.7775 22.0957L19.9162 0H23.5549ZM34.4568 20.8652V16.7344H32.1893C27.3846 16.7344 24.9822 18.041 24.9822 20.6543C24.9822 21.6035 25.3338 22.3359 26.0369 22.8516C26.74 23.3555 27.6893 23.6074 28.8846 23.6074C29.9744 23.6074 31.0291 23.3613 32.0486 22.8691C33.0682 22.377 33.8709 21.709 34.4568 20.8652ZM34.4568 23.8535C32.7693 25.4238 30.5955 26.209 27.9354 26.209C26.0838 26.209 24.5604 25.7109 23.365 24.7148C22.1697 23.707 21.5721 22.4121 21.5721 20.8301C21.5721 16.4707 25.3279 14.291 32.8396 14.291H34.4568C34.4568 12.9551 34.3865 11.9883 34.2459 11.3906C34.1053 10.7812 33.7127 10.2773 33.0682 9.87891C32.4236 9.48047 31.3982 9.28125 29.992 9.28125C27.0389 9.28125 25.5154 10.3359 25.4217 12.4453H22.117C22.3631 8.61328 25.0467 6.69727 30.1678 6.69727C32.5584 6.69727 34.4217 7.17188 35.7576 8.12109C37.0936 9.07031 37.7615 10.9336 37.7615 13.7109V25.7695H34.4568V23.8535ZM42.4057 25.7695H39.0834V0H42.4057V25.7695ZM51.2686 6.69727C53.9287 6.69727 56.0498 7.54687 57.6318 9.24609C59.2256 10.9453 60.0225 13.3477 60.0225 16.4531C60.0225 19.5469 59.2256 21.9492 57.6318 23.6602C56.0498 25.3594 53.9287 26.209 51.2686 26.209C48.6201 26.209 46.499 25.3594 44.9053 23.6602C43.3232 21.9492 42.5322 19.5469 42.5322 16.4531C42.5322 13.3477 43.3232 10.9453 44.9053 9.24609C46.499 7.54687 48.6201 6.69727 51.2686 6.69727ZM51.2686 23.6074C52.8506 23.6074 54.1338 23.0098 55.1182 21.8145C56.1025 20.6074 56.5947 18.8203 56.5947 16.4531C56.5947 14.0742 56.1025 12.2871 55.1182 11.0918C54.1338 9.88477 52.8506 9.28125 51.2686 9.28125C49.6865 9.28125 48.4033 9.88477 47.4189 11.0918C46.4346 12.2871 45.9424 14.0742 45.9424 16.4531C45.9424 18.8203 46.4346 20.6074 47.4189 21.8145C48.4033 23.0098 49.6865 23.6074 51.2686 23.6074ZM69.8346 10.1426C69.3658 10.002 68.692 9.93164 67.8131 9.93164C66.1256 9.93164 64.6783 10.8164 63.4713 12.5859V25.7695H60.149V7.11914H63.4713V9.7207C64.8658 7.70508 66.483 6.69727 68.3228 6.69727C68.7916 6.69727 69.2955 6.74414 69.8346 6.83789V10.1426ZM82.301 15.2227L77.7658 3.26953L73.4416 15.2227H82.301ZM90.1408 25.7695H86.2912L83.3029 17.9297H72.51L69.6623 25.7695H66.0588L75.9553 0H79.6291L90.1408 25.7695ZM93.2381 25.7695H89.8103V0H93.2381V25.7695Z" fill="currentColor"/>
  </svg>
);

// ─── REVEAL HOOK ────────────────────────────────────────────────────────────
// Aparición al hacer scroll: cada .reveal entra por separado, escalonado 80 ms,
// en cuanto asoma en pantalla (sin huecos en blanco en secciones altas).
function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const items = [el, ...el.querySelectorAll('.reveal')];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const siblings = [...e.target.parentElement.children].filter((c) => c.classList.contains('reveal'));
        e.target.style.transitionDelay = `${Math.min(siblings.indexOf(e.target), 6) * 80}ms`;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, []);
  return ref;
}

// ─── HOOKS DE ANIMACIÓN ─────────────────────────────────────────────────────
function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Interpola 0→1 con easing de salida durante `duration` ms, tras `delay` ms.
function useEaseIn(duration, delay) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) { setT(1); return; }
    let frame;
    const start = performance.now() + delay;
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      setT(1 - Math.pow(1 - p, 4));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, delay]);
  return t;
}

const formatMXN = (n) => '$' + Math.round(n).toLocaleString('es-MX');

// ─── HERO: VENTANA DEL PRODUCTO ─────────────────────────────────────────────
function HeroWindow() {
  const t = useEaseIn(1800, 1100);
  return (
    <div className="hero-window">
      <div className="hw-bar">
        <span /><span /><span />
        <div className="hw-url">app.valorai.mx/valuaciones/v-2841</div>
      </div>
      <div className="hw-body">
        <div className="hw-main">
          <div>
            <div className="hw-meta">Casa · 3 rec · 2.5 baños · 180 m²</div>
            <div className="hw-address">Av. Reforma 222, Cuauhtémoc, CDMX</div>
          </div>
          <div className="hw-card">
            <div className="hw-row">
              <div>
                <div className="hw-meta">Valor estimado</div>
                <div className="hw-price" data-i18n-skip="">{formatMXN(4850000 * t)}</div>
              </div>
              <div className="hw-ring" data-i18n-skip="">
                <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="var(--line)" strokeWidth="4" />
                  <circle className="ring-fill" cx="32" cy="32" r="28" fill="none" stroke="var(--green)" strokeWidth="4" strokeLinecap="round" strokeDasharray="176" strokeDashoffset={176 - 162 * t} />
                </svg>
                <div className="hw-ring-label"><strong>{Math.round(92 * t)}%</strong><span>confianza</span></div>
              </div>
            </div>
            <div>
              <div className="hw-range">
                <div className="hw-range-fill" />
                <div className="hw-range-marker" />
              </div>
              <div className="hw-range-labels"><span>$4.51M</span><span>$5.19M</span></div>
            </div>
          </div>
        </div>
        <div className="hw-side">
          <div className="hw-meta">Comparables</div>
          {[['Calle Berlín 18', '$4.60M'], ['Río Nilo 64', '$5.10M'], ['Hamburgo 205', '$4.90M']].map(([n, p], i) => (
            <div key={n} className="hw-comp" style={{ animationDelay: `${1.5 + i * 0.15}s` }}><span>{n}</span><strong>{p}</strong></div>
          ))}
          <div className="hw-note" style={{ animationDelay: '1.95s' }}>3 comparables a menos de 800 m respaldan el rango.</div>
        </div>
      </div>
    </div>
  );
}

function HeroToast() {
  return (
    <div className="hero-toast">
      <div className="avatar-soft">AM</div>
      <div>
        <div className="toast-head"><strong>Andrea M.</strong><span>WhatsApp · ahora</span></div>
        <div className="toast-body">¿Sigue disponible el depto en Polanco? Me interesa agendar visita.</div>
      </div>
    </div>
  );
}

// ─── BENTO: DEMOS ANIMADAS ──────────────────────────────────────────────────
const TYPED_COPY = {
  es: 'Luminosa casa en Coyoacán con jardín privado, cocina integral y acabados de cantera. A dos calles del Jardín Centenario, ideal para familias que buscan tranquilidad sin alejarse de la ciudad.',
  en: 'Bright house in Coyoacán with a private garden, fitted kitchen and quarry-stone finishes. Two blocks from Jardín Centenario, ideal for families seeking calm without leaving the city.',
};

// El texto se escribe letra por letra; el idioma se lee del <html lang> que fija landing.i18n.js.
function TypewriterDemo() {
  const [n, setN] = useState(0);
  const [lang, setLang] = useState('es');
  useEffect(() => {
    const full = () => TYPED_COPY[document.documentElement.lang === 'en' ? 'en' : 'es'];
    if (prefersReducedMotion()) { setN(full().length); return; }
    const id = setInterval(() => {
      setLang(document.documentElement.lang === 'en' ? 'en' : 'es');
      setN((prev) => (prev > full().length + 60 ? 0 : prev + 1));
    }, 38);
    return () => clearInterval(id);
  }, []);
  const text = TYPED_COPY[lang];
  return (
    <div className="demo-panel demo-type" aria-label={text} data-i18n-skip="">
      <div className="demo-label">Descripción · generando</div>
      <span aria-hidden="true">{text.slice(0, n)}</span><span className="caret" aria-hidden="true" />
    </div>
  );
}

function MapDemo() {
  return (
    <div className="demo-panel demo-map" aria-hidden="true">
      <svg width="100%" height="100%" viewBox="0 0 520 316" preserveAspectRatio="xMidYMid slice">
        <g stroke="var(--map-road)" strokeWidth="10" fill="none" strokeLinecap="round">
          <path d="M-20 80 C 120 60, 220 140, 540 110" /><path d="M60 -20 C 90 120, 70 220, 110 340" />
          <path d="M-20 240 C 160 220, 300 260, 540 230" /><path d="M330 -20 C 300 100, 360 200, 320 340" />
        </g>
        <g stroke="var(--map-street)" strokeWidth="4" fill="none">
          <path d="M-20 170 L 540 150" /><path d="M200 -20 L 230 340" /><path d="M430 -20 L 450 340" />
        </g>
      </svg>
      <span className="pin pin-main" style={{ left: '52%', top: '46%' }} />
      <span className="pin" style={{ left: '30%', top: '28%', animationDelay: '.8s' }} />
      <span className="pin" style={{ left: '72%', top: '62%', animationDelay: '1.6s' }} />
      <span className="pin" style={{ left: '63%', top: '20%', animationDelay: '.4s' }} />
      <div className="map-stats">
        <div><span>Tu propiedad</span><strong>$4.85M</strong></div>
        <div><span>Mediana zona</span><strong>$4.78M</strong></div>
      </div>
    </div>
  );
}

function KanbanDemo() {
  return (
    <div className="demo-kanban" aria-hidden="true">
      {[['Nuevo', 2], ['Visita', 1], ['Cierre', 1]].map(([label, rows], i) => (
        <div key={label} className="demo-col">
          <div className="demo-col-head"><span className={i === 2 ? 'dot dot-accent' : 'dot'} />{label}</div>
          {Array.from({ length: rows }).map((_, j) => <div key={j} className="demo-ghost" />)}
        </div>
      ))}
      <div className="demo-traveler"><span className="avatar-soft avatar-xs">LR</span>Luis R.</div>
    </div>
  );
}

function ChatDemo() {
  return (
    <div className="demo-chat" aria-hidden="true">
      <div className="bubble bubble-in b1">Hola, ¿tiene estacionamiento?</div>
      <div className="bubble bubble-out b2">Sí, 2 lugares techados. ¿Quieres verla el sábado?</div>
      <div className="bubble bubble-in b3 typing"><span /><span /><span /></div>
    </div>
  );
}

function PdfDemo() {
  return (
    <div className="demo-pdf" aria-hidden="true">
      <div className="sheet sheet-back" />
      <div className="sheet sheet-front">
        <div className="sheet-head"><LogoSVG style={{ height: 9, width: 'auto', color: '#09090B' }} /><span className="sheet-line" style={{ width: 40 }} /></div>
        <div className="sheet-photo" />
        <div className="sheet-price">$4,850,000</div>
        <span className="sheet-line" style={{ width: '80%' }} />
        <span className="sheet-line" style={{ width: '60%' }} />
      </div>
    </div>
  );
}

// ─── THEME TOGGLE ────────────────────────────────────────────────────────────
function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);
  function toggle() {
    const isDark = document.documentElement.classList.toggle('dark');
    setDark(isDark);
    try { localStorage.setItem('valorai-theme', isDark ? 'dark' : 'light'); } catch(e) {}
  }
  return (
    <button
      onClick={toggle}
      aria-label={dark ? 'Modo claro' : 'Modo oscuro'}
      style={{
        width: 36, height: 36, borderRadius: 8,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--muted)', background: 'transparent',
        border: '1px solid var(--line)',
        cursor: 'pointer', transition: 'all 0.2s ease',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--ink)'; e.currentTarget.style.borderColor = 'var(--ink)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--muted)'; e.currentTarget.style.borderColor = 'var(--line)'; }}
    >
      {dark ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      )}
    </button>
  );
}

// ─── HEADER ─────────────────────────────────────────────────────────────────
function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { document.body.classList.toggle('menu-open', open); }, [open]);

  const links = [
    ['Features', '#features'],
    ['Funciones', '#funciones'],
    ['Cómo funciona', '#solucion'],
    ['Precios', '#precios'],
  ];

  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: scrolled ? 'color-mix(in srgb, var(--bg) 92%, transparent)' : 'var(--bg)',
      backdropFilter: scrolled ? 'saturate(180%) blur(12px)' : 'none',
      WebkitBackdropFilter: scrolled ? 'saturate(180%) blur(12px)' : 'none',
      borderBottom: scrolled ? '1px solid var(--line)' : '1px solid transparent',
      transition: 'all 0.25s ease',
    }}>
      <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 72 }}>
        <a href="#" aria-label="ValorAI" style={{ display: 'flex', alignItems: 'center', color: 'var(--ink)' }}>
          <LogoSVG style={{ height: 22, width: 'auto' }} />
        </a>

        <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
          {links.map(([label, href]) => (
            <a key={label} href={href} className="nav-link">{label}</a>
          ))}
        </nav>

        <div className="desktop-cta" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <ThemeToggle />
          <a href="/auth/login" className="nav-link">Entrar</a>
          <a href="#cta" className="btn btn-primary btn-sm">Prueba gratis</a>
        </div>

        <div style={{ display: 'none' }} className="mobile-actions">
          <ThemeToggle />
          <button className="mobile-toggle" aria-label="Menú" onClick={() => setOpen(!open)} style={{ width: 40, height: 40, borderRadius: 8 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open
                ? <><path d="M6 6 L18 18" /><path d="M18 6 L6 18" /></>
                : <><path d="M4 7 L20 7" /><path d="M4 12 L20 12" /><path d="M4 17 L20 17" /></>}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div style={{ position: 'fixed', inset: '72px 0 0 0', background: 'var(--bg)', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 4, borderTop: '1px solid var(--line)' }}>
          {links.map(([label, href]) => (
            <a key={label} href={href} onClick={() => setOpen(false)} style={{ padding: '16px 4px', fontSize: 18, fontWeight: 500, color: 'var(--ink)', borderBottom: '1px solid var(--line)' }}>{label}</a>
          ))}
          <a href="#cta" onClick={() => setOpen(false)} className="btn btn-primary" style={{ marginTop: 20 }}>Prueba Gratis</a>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .desktop-nav, .desktop-cta { display: none !important; }
          .mobile-actions { display: inline-flex !important; align-items: center; gap: 8px; }
        }
      `}</style>
    </header>
  );
}

// ─── HERO ────────────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="hero">
      <div className="hero-dots" aria-hidden="true" />
      <div className="hero-glow" aria-hidden="true" />
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="live-badge fu" style={{ animationDelay: '.1s' }}>
            <span className="live-dot" />
            Nuevo: valuaciones ancladas a comparables reales
          </span>
          <h1 className="hero-title fu" style={{ animationDelay: '.2s' }}>
            Valúa cualquier propiedad en minutos. <span className="accent">No en días.</span>
          </h1>
          <p className="hero-sub fu" style={{ animationDelay: '.3s' }}>
            Precio con IA, CRM de leads, descripciones y reportes PDF profesionales. Todo lo que un agente inmobiliario necesita, en un solo lugar.
          </p>
          <div className="hero-ctas fu" style={{ animationDelay: '.4s' }}>
            <a href="/auth/signup" className="btn btn-primary btn-lg">Empezar gratis <Arrow /></a>
            <a href="#features" className="btn btn-outline btn-lg">Ver funciones</a>
          </div>
          <div className="hero-trust fu" style={{ animationDelay: '.55s' }}>
            <span>14 días gratis</span><i>/</i><span>Sin tarjeta</span><i>/</i><span>Cancela cuando quieras</span>
          </div>
        </div>
        <div className="hero-visual">
          <HeroWindow />
          <HeroToast />
        </div>
      </div>
    </section>
  );
}

function Arrow() {
  return (
    <span className="arrow" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </span>
  );
}

// ─── PROBLEM ─────────────────────────────────────────────────────────────────
function Problem() {
  const ref = useReveal();
  const cards = [
    {
      icon: <svg width="32" height="32" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="17" r="11" stroke="currentColor" strokeWidth="1.5" /><path d="M16 11 L16 17 L20 19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M12 4 L20 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
      title: '3 horas perdidas',
      copy: 'Agentes gastan 3 horas a la semana en valuación manual. Menos tiempo para vender, más tiempo en hojas de cálculo.',
      stat: '3h / semana',
    },
    {
      icon: <svg width="32" height="32" viewBox="0 0 32 32" fill="none"><path d="M4 24 L12 16 L17 21 L28 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M28 8 L28 15 M28 8 L21 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M4 24 L4 28 L28 28" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>,
      title: 'Descripciones pobres',
      copy: 'Descripciones manuales = menos leads, menos ventas. El SEO importa, pero escribir 200 palabras por propiedad agota.',
      stat: '−40% leads',
    },
    {
      icon: <svg width="32" height="32" viewBox="0 0 32 32" fill="none"><path d="M16 4 L29 26 L3 26 Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M16 12 L16 19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="16" cy="22.5" r="1.2" fill="currentColor" /></svg>,
      title: 'Riesgo legal',
      copy: 'Documentos manuales = errores costosos. Un error en un contrato puede costar más que una comisión completa.',
      stat: '$$$ en juego',
    },
  ];

  return (
    <section id="problema" className="section" ref={ref}>
      <div className="container">
        <div className="section-head reveal">
          <div className="eyebrow">El problema</div>
          <h2>Tu tiempo se va en lo que no vende.</h2>
          <p>Cada hora frente a una hoja de cálculo es una hora menos frente a un cliente. Hoy, los agentes mexicanos pierden semanas enteras en procesos que la IA resuelve en segundos.</p>
        </div>
        <div className="problem-grid reveal" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
          {cards.map((c) => (
            <div key={c.title} className="card" style={{ padding: 32 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--green-soft)', color: 'var(--green-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>{c.icon}</div>
              <h3 style={{ fontSize: 22, marginBottom: 12, letterSpacing: '-0.02em' }}>{c.title}</h3>
              <p style={{ color: 'var(--muted)', fontSize: 15, marginBottom: 24 }}>{c.copy}</p>
              <div style={{ fontSize: 12, color: 'var(--green-deep)', fontWeight: 500, paddingTop: 16, borderTop: '1px solid var(--line)' }}>{c.stat}</div>
            </div>
          ))}
        </div>
      </div>
      <style>{`@media (max-width: 900px) { .problem-grid { grid-template-columns: 1fr !important; } }`}</style>
    </section>
  );
}

// ─── SOLUTION ────────────────────────────────────────────────────────────────
function Solution() {
  const ref = useReveal();
  const steps = [
    { n: '01', title: 'Sube foto + detalles', copy: 'Dirección, m², recámaras, baños. Drag & drop una foto. 30 segundos y listo.', time: '30s', pill: 'Tu input', icon: <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><rect x="3" y="6" width="22" height="17" rx="2" stroke="currentColor" strokeWidth="2" /><circle cx="14" cy="14" r="4" stroke="currentColor" strokeWidth="2" /><path d="M10 6 L11 4 L17 4 L18 6" stroke="currentColor" strokeWidth="2" /></svg> },
    { n: '02', title: 'IA estima precio', copy: 'Nuestro modelo busca comparables, analiza la zona y predice valor con ±7% de accuracy. Resultado en segundos.', time: '1.8s', pill: 'ValorAI ML', icon: <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><rect x="5" y="9" width="18" height="13" rx="3" stroke="currentColor" strokeWidth="2" /><path d="M14 5 L14 9" stroke="currentColor" strokeWidth="2" /><circle cx="14" cy="4" r="1.5" fill="currentColor" /><circle cx="10.5" cy="15" r="1.4" fill="currentColor" /><circle cx="17.5" cy="15" r="1.4" fill="currentColor" /><path d="M11 19 L17 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg> },
    { n: '03', title: 'Descripción automática', copy: 'Gemini Vision analiza la foto, condición y estilo. Genera 180 palabras SEO-optimizadas listas para Inmuebles24.', time: '4s', pill: 'Gemini Vision', icon: <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><path d="M14 3 L16 9 L22 11 L16 13 L14 19 L12 13 L6 11 L12 9 Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M22 20 L23 23 L26 24 L23 25 L22 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> },
    { n: '04', title: 'Bot captura leads', copy: 'WhatsApp bot responde 24/7. Cada lead entra al CRM con contexto, etapa y prioridad, sin que muevas un dedo. Incluido en Plan Pro y Agencia.', time: '24 / 7', pill: 'Pro+', icon: <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><path d="M5 21 L7 17 A9 9 0 1 1 11 21 L5 22 Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="11" cy="14" r="1.2" fill="currentColor" /><circle cx="15" cy="14" r="1.2" fill="currentColor" /><circle cx="19" cy="14" r="1.2" fill="currentColor" /></svg> },
  ];

  return (
    <section id="solucion" className="section section-soft" ref={ref}>
      <div className="container">
        <div className="section-head reveal">
          <div className="eyebrow">Cómo funciona</div>
          <h2>De foto a lead cualificado en 2 minutos.</h2>
          <p>Cuatro pasos. Tú haces el primero, ValorAI hace los otros tres. Mientras tomas un café, ya tienes valuación, descripción y un bot atendiendo a tus prospectos.</p>
        </div>
        <div className="timeline reveal" style={{ position: 'relative', maxWidth: 920, margin: '0 auto' }}>
          <div aria-hidden="true" style={{ position: 'absolute', left: 39, top: 30, bottom: 30, width: 1, background: 'var(--line)' }} className="timeline-rail" />
          {steps.map((s, i) => (
            <div key={s.n} style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 24, marginBottom: i === steps.length - 1 ? 0 : 24, alignItems: 'flex-start' }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--card)', border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--green-deep)', position: 'relative', zIndex: 2 }}>
                {s.icon}
                <div style={{ fontSize: 10, fontWeight: 500, marginTop: 4, color: 'var(--muted)' }}>{s.n}</div>
              </div>
              <div className="card" style={{ padding: '24px 28px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 20 }}>{s.title}</h3>
                  <span className="badge badge-green">{s.pill}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)', fontWeight: 500 }}>~{s.time}</span>
                </div>
                <p style={{ color: 'var(--muted)', fontSize: 15 }}>{s.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── FEATURES (BENTO) ────────────────────────────────────────────────────────
function Features() {
  const ref = useReveal();
  const cards = [
    { cls: 'bento-wide', title: 'Valuación anclada a comparables', copy: 'La IA pondera propiedades reales de la zona y te dice por qué llegó a ese precio.', Demo: MapDemo, icon: true },
    { title: 'Descripciones que venden', copy: 'Listas para portales y redes, en tu tono.', Demo: TypewriterDemo },
    { title: 'Un CRM que se mueve contigo', copy: 'Arrastra, puntúa y da seguimiento sin perder un lead.', Demo: KanbanDemo },
    { title: 'WhatsApp que responde 24/7', copy: 'El bot atiende y tú recibes el lead calificado.', Demo: ChatDemo },
    { title: 'Reportes PDF profesionales', copy: 'Lo que tu cliente recibe, se ve profesional.', Demo: PdfDemo },
  ];

  return (
    <section id="features" className="section" ref={ref}>
      <div className="container">
        <div className="bento-head">
          <div className="reveal">
            <div className="eyebrow">Funciones</div>
            <h2>Todo tu negocio inmobiliario, <span className="muted-text">en un solo lugar.</span></h2>
          </div>
          <p className="reveal">Deja de saltar entre Excel, WhatsApp y cinco portales. ValorAI conecta la valuación con el seguimiento del cliente.</p>
        </div>
        <div className="bento">
          {cards.map(({ cls, title, copy, Demo, icon }) => (
            <article key={title} className={`bento-card reveal ${cls || ''}`}>
              <div className="bento-text">
                {icon && (
                  <div className="bento-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
                  </div>
                )}
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
              <Demo />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── PRICING ─────────────────────────────────────────────────────────────────
function Pricing() {
  const ref = useReveal();
  const [annual, setAnnual] = useState(false);

  const plans = [
    {
      name: 'Trial',
      badge: { text: 'Gratis 14 días', kind: 'gray' },
      price: '$0',
      sub: 'sin tarjeta de crédito',
      blurb: 'Conoce la plataforma sin compromiso.',
      features: [{ t: '3 valuaciones totales', on: true }, { t: 'Valuación con IA', on: true }, { t: '3 descripciones con fotos', on: true }, { t: 'Sin acceso al CRM', on: false }, { t: 'Soporte por email', on: false }, { t: 'Acceso a todas las funciones', on: false }],
      cta: { text: 'Empezar gratis', kind: 'outline', plan: 'trial' },
      highlight: false,
    },
    {
      name: 'Starter',
      badge: { text: 'Para agentes', kind: 'gray' },
      price: annual ? '$279' : '$349',
      sub: annual ? 'MXN / mes · facturado anual' : 'MXN / mes',
      blurb: 'Perfecto para el agente independiente.',
      features: [{ t: '10 valuaciones / mes', on: true }, { t: '5 predictivas + valuación por foto', on: true }, { t: '8 descripciones con fotos', on: true }, { t: 'CRM 30 leads + WhatsApp (100/mes)', on: true }, { t: 'Publica en Facebook e Instagram', on: true }, { t: 'OCR de documentos + Google Places', on: true }],
      cta: { text: 'Comenzar ahora', kind: 'outline', plan: 'starter' },
      highlight: false,
    },
    {
      name: 'Pro',
      badge: { text: 'Más popular', kind: 'green' },
      price: annual ? '$639' : '$799',
      sub: annual ? 'MXN / mes · facturado anual' : 'MXN / mes',
      blurb: 'Para el agente activo que cierra más.',
      features: [{ t: '25 valuaciones / mes', on: true }, { t: '40 predictivas + análisis por foto', on: true }, { t: 'CRM 200 leads + WhatsApp (500/mes)', on: true }, { t: 'Bot WhatsApp 24/7 con IA', on: true }, { t: 'Análisis de mercado por zona', on: true }, { t: 'Publica en redes + soporte prioritario', on: true }],
      cta: { text: 'Comenzar ahora', kind: 'primary', plan: 'pro' },
      highlight: true,
    },
    {
      name: 'Agencia',
      badge: { text: 'Equipos', kind: 'gray' },
      price: annual ? '$1,599' : '$1,999',
      sub: annual ? 'MXN / mes · facturado anual' : 'MXN / mes',
      blurb: 'Para equipos y agencias inmobiliarias.',
      features: [{ t: '80 valuaciones / mes', on: true }, { t: 'Todo lo de Pro, con más volumen', on: true }, { t: 'Reportes PDF profesionales (50/mes)', on: true }, { t: 'WhatsApp (2,000/mes) + bot 24/7', on: true }, { t: 'Asistente de negociación IA', on: true }, { t: 'Soporte dedicado + onboarding', on: true }],
      cta: { text: 'Agendar demo', kind: 'outline', plan: 'agencia' },
      highlight: false,
    },
  ];

  return (
    <section id="precios" className="section" ref={ref}>
      <div className="container">
        <div className="section-head reveal">
          <div className="eyebrow">Precios</div>
          <h2>Planes simples, precios justos.</h2>
          <p>Sin sorpresas. Sin permanencia. Cancela cuando quieras.</p>
          <div style={{ display: 'inline-flex', marginTop: 28, background: 'var(--soft)', padding: 4, borderRadius: 999, border: '1px solid var(--line)' }}>
            {[['Mensual', false], ['Anual − 20%', true]].map(([label, val]) => (
              <button key={label} onClick={() => setAnnual(val)} style={{ padding: '8px 18px', borderRadius: 999, fontSize: 13, fontWeight: 500, background: annual === val ? 'var(--card)' : 'transparent', color: annual === val ? 'var(--ink)' : 'var(--muted)', border: annual === val ? '1px solid var(--line)' : '1px solid transparent', transition: 'all 0.2s ease' }}>{label}</button>
            ))}
          </div>
        </div>

        <div className="pricing-grid reveal" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, alignItems: 'stretch' }}>
          {plans.map((p) => (
            <div key={p.name} style={{ background: 'var(--card)', border: p.highlight ? '1px solid var(--green)' : '1px solid var(--line)', borderRadius: 16, padding: 32, position: 'relative', display: 'flex', flexDirection: 'column' }}>
              {p.highlight && (
                <div style={{ position: 'absolute', top: -13, left: '50%', transform: 'translateX(-50%)', background: 'var(--green)', color: '#fff', fontSize: 11, fontWeight: 500, letterSpacing: 0.6, padding: '5px 12px', borderRadius: 999 }}>MÁS POPULAR</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <h3 style={{ fontSize: 20 }}>{p.name}</h3>
                {!p.highlight && <span className={`badge badge-${p.badge.kind}`}>{p.badge.text}</span>}
              </div>
              <p style={{ color: 'var(--muted)', fontSize: 14, minHeight: 42 }}>{p.blurb}</p>
              <div style={{ margin: '20px 0 6px', display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span style={{ fontSize: p.price === 'Custom' ? 32 : 48, fontWeight: 500, color: 'var(--ink)', letterSpacing: '-0.035em', lineHeight: 1 }}>{p.price}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 24 }}>{p.sub}</div>
              <div style={{ height: 1, background: 'var(--line)', margin: '0 0 20px' }} />
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, marginBottom: 24, flex: 1 }}>
                {p.features.map((f) => (
                  <li key={f.t} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', color: f.on ? 'var(--ink)' : '#B5BCB8', fontSize: 14 }}>
                    <span style={{ marginTop: 3, flexShrink: 0 }}>
                      {f.on ? (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7 L6 10 L11 4" stroke="var(--green)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4 7 L10 7" stroke="#B5BCB8" strokeWidth="1.6" strokeLinecap="round" /></svg>
                      )}
                    </span>
                    {f.t}
                  </li>
                ))}
              </ul>
              <a href={p.cta.plan === 'agencia' ? 'mailto:valoraimx@gmail.com?subject=Demo%20Plan%20Agencia' : '/auth/signup'} className={`btn btn-${p.cta.kind}`} style={{ width: '100%' }}>{p.cta.text}</a>
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @media (max-width: 1100px) {
          .pricing-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .pricing-grid > div { transform: none !important; }
        }
        @media (max-width: 600px) {
          .pricing-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </section>
  );
}

// ─── PRICING TABLE ───────────────────────────────────────────────────────────
function PricingTable() {
  const ref = useReveal();

  const CHECK = <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8 L6.5 11.5 L13 5" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  const DASH  = <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 8 L12 8" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" /></svg>;

  const plans = ['Trial', 'Starter', 'Pro', 'Agencia'];
  const isPro = (i) => i === 2;

  const rows = [
    { group: 'Valuaciones', items: [
      { label: 'Valuaciones (venta o renta) / mes', values: ['3 total', '10', '25', '80'] },
      { label: 'Valuación predictiva (6/12 meses)', values: [DASH, '5/mes', CHECK, CHECK] },
      { label: 'Valuación por foto con IA', values: [DASH, CHECK, CHECK, CHECK] },
      { label: 'Reporte PDF para el cliente', values: ['1', '5/mes', '20/mes', '50/mes'] },
    ]},
    { group: 'CRM y Leads', items: [
      { label: 'CRM de leads', values: [DASH, '30 leads', '200 leads', '500 leads'] },
      { label: 'Lead scoring automático', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Follow-up automático por email', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Matching lead ↔ propiedad', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Bot WhatsApp 24/7', values: [DASH, DASH, CHECK, CHECK] },
    ]},
    { group: 'Contenido e inteligencia', items: [
      { label: 'Descripciones IA / mes', values: ['3 total', '5', '20', '60'] },
      { label: 'Posts para redes sociales', values: [DASH, '10/mes', '60/mes', '200/mes'] },
      { label: 'Análisis de mercado por zona', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'OCR de documentos (escrituras / predial)', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Detección de oportunidades de mercado', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Google Places en direcciones', values: [DASH, CHECK, CHECK, CHECK] },
    ]},
    { group: 'Funciones Premium', items: [
      { label: 'Asistente de negociación con datos', values: [DASH, DASH, DASH, CHECK] },
    ]},
    { group: 'Soporte', items: [
      { label: 'Soporte por email', values: [DASH, CHECK, CHECK, CHECK] },
      { label: 'Soporte prioritario', values: [DASH, DASH, CHECK, CHECK] },
      { label: 'Soporte dedicado + onboarding', values: [DASH, DASH, DASH, CHECK] },
    ]},
  ];

  const COL_W = 'minmax(0, 1.4fr)';
  const FEAT_W = 'minmax(0, 2fr)';

  return (
    <section ref={ref} style={{ paddingBottom: 80 }}>
      <div className="container">
        <div className="reveal" style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 640 }}>

            {/* Sticky header */}
            <div style={{ display: 'grid', gridTemplateColumns: `${FEAT_W} repeat(4, ${COL_W})`, gap: 0, position: 'sticky', top: 72, zIndex: 10, background: 'var(--bg)', borderBottom: '2px solid var(--line)', paddingBottom: 12, marginBottom: 0 }}>
              <div />
              {plans.map((p, i) => (
                <div key={p} style={{ textAlign: 'center', padding: '12px 8px', background: isPro(i) ? 'var(--green-soft)' : 'transparent', borderRadius: isPro(i) ? '12px 12px 0 0' : 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: isPro(i) ? 'var(--green-deep)' : 'var(--ink)' }}>{p}</div>
                  {isPro(i) && <div style={{ fontSize: 10, color: 'var(--green-deep)', fontWeight: 600, letterSpacing: 0.4 }}>MÁS POPULAR</div>}
                </div>
              ))}
            </div>

            {/* Rows by group */}
            {rows.map((group) => (
              <div key={group.group}>
                {/* Group header */}
                <div style={{ display: 'grid', gridTemplateColumns: `${FEAT_W} repeat(4, ${COL_W})`, borderTop: '1px solid var(--line)', background: 'var(--soft)', padding: '10px 0' }}>
                  <div style={{ paddingLeft: 4, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)' }}>{group.group}</div>
                  {plans.map((p, i) => (
                    <div key={p} style={{ background: isPro(i) ? 'var(--green-soft)' : 'transparent' }} />
                  ))}
                </div>
                {/* Feature rows */}
                {group.items.map((row, ri) => (
                  <div key={row.label} style={{ display: 'grid', gridTemplateColumns: `${FEAT_W} repeat(4, ${COL_W})`, borderTop: '1px solid var(--line)', background: ri % 2 === 0 ? 'var(--bg)' : 'var(--soft)' }}>
                    <div style={{ padding: '13px 4px', fontSize: 13.5, color: 'var(--ink)' }}>{row.label}</div>
                    {row.values.map((v, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '13px 8px', background: isPro(i) ? 'rgba(16,185,129,0.05)' : 'transparent', fontSize: 13, fontWeight: typeof v === 'string' ? 500 : 400, color: typeof v === 'string' ? 'var(--ink)' : undefined, textAlign: 'center' }}>
                        {v}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}

          </div>
        </div>
      </div>
    </section>
  );
}


// ─── TESTIMONIALS ────────────────────────────────────────────────────────────
// Sección vacía temporalmente — se llenará con testimonios reales después del beta
function Testimonials() {
  const ref = useReveal();
  return (
    <section id="testimonios" className="section section-soft" ref={ref}>
      <div className="container">
        <div className="reveal" style={{ padding: '32px 40px', background: 'var(--card)', borderRadius: 16, border: '1px solid var(--line)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24, textAlign: 'center' }}>
          {[['10h', 'menos trabajo manual / semana'], ['±7%', 'accuracy en valuación'], ['3 min', 'de formulario a resultado'], ['24/7', 'CRM siempre activo']].map(([n, l]) => (
            <div key={n}>
              <div style={{ fontSize: 36, fontWeight: 500, color: 'var(--ink)', letterSpacing: '-0.035em' }}>{n}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── FINAL CTA ───────────────────────────────────────────────────────────────
function FinalCTA() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!ok) { setError('Ingresa un email válido'); setStatus('error'); return; }
    setError(''); setStatus('submitting');
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Error desconocido');
      setStatus('ok');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  };

  return (
    <section id="cta" style={{ position: 'relative', background: 'var(--soft)', color: 'var(--ink)', overflow: 'hidden', padding: '120px 0', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
      <div aria-hidden="true" style={{ position: 'absolute', width: 520, height: 520, borderRadius: '50%', background: 'radial-gradient(circle, rgba(16,185,129,0.10) 0%, transparent 65%)', bottom: -260, left: '50%', transform: 'translateX(-50%)', pointerEvents: 'none' }} />
      <div className="container" style={{ position: 'relative', textAlign: 'center', maxWidth: 720 }}>
        <span className="badge badge-green">
          <span style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--green)' }} />
          Acceso anticipado · plazas limitadas
        </span>
        <h2 style={{ marginTop: 20, fontSize: 'clamp(32px, 4.5vw, 52px)', letterSpacing: '-0.035em', lineHeight: 1.05 }}>
          ¿Listo para vender más<br/>en menos tiempo?
        </h2>
        <p style={{ marginTop: 20, fontSize: 18, color: 'var(--muted)', lineHeight: 1.6, maxWidth: 560, margin: '20px auto 0' }}>
          Únete a los agentes que ya están cerrando más ventas con ValorAI. Sin tarjeta de crédito, sin permanencia.
        </p>

        {status !== 'ok' ? (
          <form onSubmit={submit} className="cta-form" style={{ marginTop: 36, display: 'flex', gap: 8, maxWidth: 460, margin: '36px auto 0', background: 'var(--card)', padding: 6, borderRadius: 999, border: '1px solid var(--line)' }}>
            <input
              type="email" value={email}
              onChange={(e) => { setEmail(e.target.value); if (status === 'error') setStatus('idle'); }}
              placeholder="tu@email.com"
              style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', padding: '12px 18px', fontSize: 15, color: 'var(--ink)', fontFamily: 'inherit' }}
            />
            <button type="submit" disabled={status === 'submitting'} className="btn btn-primary" style={{ padding: '12px 24px', opacity: status === 'submitting' ? 0.7 : 1 }}>
              {status === 'submitting' ? 'Enviando…' : 'Solicitar acceso'}
            </button>
          </form>
        ) : (
          <div style={{ marginTop: 36, maxWidth: 460, margin: '36px auto 0', background: 'var(--green-soft)', border: '1px solid var(--green-line)', borderRadius: 16, padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left' }}>
            <span style={{ width: 36, height: 36, borderRadius: 99, background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M4 10 L8 14 L16 6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--ink)' }}>¡Bienvenido a la lista!</div>
              <div style={{ fontSize: 14, color: 'var(--muted)' }}>Te escribimos en menos de 24h con tus credenciales.</div>
            </div>
          </div>
        )}

        {error && <div style={{ marginTop: 12, fontSize: 13, color: '#B91C1C' }}>{error}</div>}
      </div>
      <style>{`
        @media (max-width: 600px) {
          .cta-form { flex-direction: column; padding: 12px; border-radius: 16px; }
          .cta-form .btn { padding: 14px !important; border-radius: 999px; }
        }
      `}</style>
    </section>
  );
}

// ─── MODALES LEGALES ─────────────────────────────────────────────────────────
function LegalModal({ id, title, onClose, children }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 16, maxWidth: 680, width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 80px rgba(0,0,0,0.18)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 28px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}>
          <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>{title}</h3>
          <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid var(--line)', background: 'transparent', cursor: 'pointer', fontSize: 18, color: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
        </div>
        <div style={{ overflowY: 'auto', padding: '24px 28px', fontSize: 14, color: 'var(--muted)', lineHeight: 1.7 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function LegalSection({ title, children }) {
  return <div style={{ marginBottom: 24 }}><h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>{title}</h4>{children}</div>;
}

const LEGAL_CONTENT = {
  terminos: {
    title: 'Términos y Condiciones',
    body: () => (
      <>
        <p style={{ marginBottom: 16, fontSize: 12, color: 'var(--muted)' }}>Última actualización: 1 de junio de 2026</p>
        <LegalSection title="1. Aceptación de los términos">
          <p>Al acceder y utilizar ValorAI (valorai.mx), operado por ValorAI Technologies, S.A. de C.V., usted acepta quedar vinculado por estos Términos y Condiciones. Si no está de acuerdo con alguna parte de estos términos, no podrá acceder al servicio.</p>
        </LegalSection>
        <LegalSection title="2. Descripción del servicio">
          <p>ValorAI es una plataforma SaaS de valuación inmobiliaria asistida por inteligencia artificial, dirigida a agentes y profesionales del sector inmobiliario en México. El servicio incluye valuaciones automatizadas, generación de descripciones y un CRM básico.</p>
        </LegalSection>
        <LegalSection title="3. Uso de la plataforma">
          <p>Usted se compromete a utilizar la plataforma únicamente para fines lícitos y de conformidad con estos términos. Está prohibido: (a) usar el servicio para actividades fraudulentas, (b) intentar acceder a cuentas de otros usuarios, (c) realizar ingeniería inversa del software, (d) revender el servicio sin autorización escrita.</p>
        </LegalSection>
        <LegalSection title="4. Planes y pagos">
          <p>Los precios están expresados en pesos mexicanos (MXN) e incluyen IVA. Los planes de suscripción se renuevan automáticamente al final de cada período. Puede cancelar en cualquier momento desde su panel de configuración; el acceso se mantiene hasta el fin del período pagado.</p>
        </LegalSection>
        <LegalSection title="5. Precisión de las valuaciones">
          <p>Las valuaciones generadas por ValorAI son estimaciones basadas en datos del mercado y modelos de inteligencia artificial. No constituyen una valuación oficial, pericial o certificada. ValorAI no se hace responsable de decisiones financieras tomadas con base en estas estimaciones. Para operaciones que requieran valuación oficial, consulte a un perito valuador certificado.</p>
        </LegalSection>
        <LegalSection title="6. Propiedad intelectual">
          <p>Todo el contenido, diseño, código fuente y marca de ValorAI son propiedad exclusiva de ValorAI Technologies, S.A. de C.V. Los datos ingresados por el usuario permanecen como propiedad del usuario.</p>
        </LegalSection>
        <LegalSection title="7. Limitación de responsabilidad">
          <p>En ningún caso ValorAI será responsable por daños indirectos, incidentales, especiales o consecuentes derivados del uso o imposibilidad de uso del servicio. La responsabilidad máxima de ValorAI se limita al monto pagado por el usuario en los últimos 3 meses.</p>
        </LegalSection>
        <LegalSection title="8. Modificaciones">
          <p>Nos reservamos el derecho de modificar estos términos en cualquier momento. Notificaremos cambios materiales por correo electrónico con al menos 15 días de anticipación.</p>
        </LegalSection>
        <LegalSection title="9. Ley aplicable">
          <p>Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Cualquier controversia se someterá a la jurisdicción de los tribunales competentes de Guadalajara, Jalisco.</p>
        </LegalSection>
        <LegalSection title="10. Contacto">
          <p>Para consultas sobre estos términos: <strong>legal@valorai.mx</strong> · Tel: +52 (33) 2345-6789</p>
        </LegalSection>
      </>
    ),
  },
  privacidad: {
    title: 'Política de Privacidad',
    body: () => (
      <>
        <p style={{ marginBottom: 16, fontSize: 12, color: 'var(--muted)' }}>Última actualización: 1 de junio de 2026</p>
        <LegalSection title="1. Responsable del tratamiento">
          <p>ValorAI Technologies, S.A. de C.V., con domicilio en Guadalajara, Jalisco, México, es el responsable del tratamiento de sus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).</p>
        </LegalSection>
        <LegalSection title="2. Datos que recopilamos">
          <p>Recopilamos los siguientes datos: <br />
          <strong>Datos de cuenta:</strong> nombre, correo electrónico, contraseña (cifrada con bcrypt), teléfono, empresa y ciudad.<br />
          <strong>Datos de uso:</strong> valuaciones realizadas, propiedades ingresadas, fotos subidas, leads del CRM.<br />
          <strong>Datos técnicos:</strong> dirección IP, tipo de navegador, sistema operativo, páginas visitadas y duración de sesión.</p>
        </LegalSection>
        <LegalSection title="3. Finalidad del tratamiento">
          <p>Sus datos se usan para: (a) proveer el servicio de valuación y CRM, (b) mejorar los modelos de IA con datos anonimizados, (c) enviar comunicaciones transaccionales (confirmaciones, facturas), (d) soporte técnico, (e) cumplimiento de obligaciones legales y fiscales.</p>
        </LegalSection>
        <LegalSection title="4. Terceros que reciben datos">
          <p><strong>Supabase</strong> (base de datos y almacenamiento) · <strong>Google Cloud / Gemini API</strong> (procesamiento de IA) · <strong>Google Maps Platform</strong> (datos de ubicación) · <strong>Vercel</strong> (infraestructura) · <strong>Resend</strong> (correos transaccionales). Todos bajo contratos de confidencialidad y protección de datos.</p>
        </LegalSection>
        <LegalSection title="5. Derechos ARCO">
          <p>Usted tiene derecho a Acceder, Rectificar, Cancelar u Oponerse al tratamiento de sus datos. Envíe su solicitud a <strong>privacidad@valorai.mx</strong> con identificación oficial. Responderemos en un plazo máximo de 20 días hábiles.</p>
        </LegalSection>
        <LegalSection title="6. Retención de datos">
          <p>Conservamos sus datos mientras su cuenta esté activa y hasta 3 años después de la cancelación, o el tiempo que exijan las leyes fiscales mexicanas.</p>
        </LegalSection>
        <LegalSection title="7. Seguridad">
          <p>Implementamos cifrado TLS en tránsito, cifrado AES-256 en reposo, autenticación segura con NextAuth.js, y políticas de acceso mínimo (Row Level Security en base de datos). Realizamos revisiones de seguridad periódicas.</p>
        </LegalSection>
        <LegalSection title="8. Contacto">
          <p><strong>privacidad@valorai.mx</strong> · +52 (33) 2345-6789</p>
        </LegalSection>
      </>
    ),
  },
  cookies: {
    title: 'Política de Cookies',
    body: () => (
      <>
        <p style={{ marginBottom: 16, fontSize: 12, color: 'var(--muted)' }}>Última actualización: 1 de junio de 2026</p>
        <LegalSection title="¿Qué son las cookies?">
          <p>Las cookies son pequeños archivos de texto que se almacenan en su dispositivo cuando visita un sitio web. Nos permiten recordar sus preferencias y mejorar su experiencia.</p>
        </LegalSection>
        <LegalSection title="Cookies que usamos">
          <p><strong>Estrictamente necesarias:</strong> Cookies de sesión para mantenerle autenticado (next-auth.session-token). No se pueden desactivar.<br /><br />
          <strong>Funcionales:</strong> Recuerdan sus preferencias de tema (claro/oscuro) y configuración de la app.<br /><br />
          <strong>Analíticas:</strong> Datos anonimizados de uso para mejorar la plataforma (páginas visitadas, tiempo en sesión). No contienen información personal identificable.<br /><br />
          <strong>Google Maps:</strong> Google puede establecer cookies propias cuando se carga el mapa interactivo. Consulte la política de privacidad de Google para más información.</p>
        </LegalSection>
        <LegalSection title="Cómo controlar las cookies">
          <p>Puede configurar su navegador para rechazar o eliminar cookies. Sin embargo, desactivar cookies estrictamente necesarias impedirá el funcionamiento correcto de la aplicación. Para Chrome, Firefox o Safari, acceda a Configuración → Privacidad → Cookies.</p>
        </LegalSection>
        <LegalSection title="Contacto">
          <p><strong>privacidad@valorai.mx</strong></p>
        </LegalSection>
      </>
    ),
  },
  aviso: {
    title: 'Aviso de Privacidad',
    body: () => (
      <>
        <p style={{ marginBottom: 16, fontSize: 12, color: 'var(--muted)' }}>Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares</p>
        <LegalSection title="Identidad del responsable">
          <p><strong>ValorAI Technologies, S.A. de C.V.</strong><br />
          Guadalajara, Jalisco, México<br />
          Correo: <strong>privacidad@valorai.mx</strong><br />
          Tel: <strong>+52 (33) 2345-6789</strong></p>
        </LegalSection>
        <LegalSection title="Datos personales recabados">
          <p>Nombre completo, correo electrónico, número de teléfono, empresa o razón social, ciudad de operación, información de propiedades ingresadas para valuación, imágenes de propiedades subidas a la plataforma.</p>
        </LegalSection>
        <LegalSection title="Finalidades del tratamiento">
          <p><strong>Primarias (necesarias para el servicio):</strong> Creación y gestión de cuenta, prestación del servicio de valuación inmobiliaria con IA, gestión del CRM de leads, emisión de facturas y comprobantes.<br /><br />
          <strong>Secundarias (puede oponerse):</strong> Envío de comunicaciones promocionales y novedades del producto, mejora de modelos de IA con datos anonimizados.</p>
        </LegalSection>
        <LegalSection title="Ejercicio de derechos ARCO">
          <p>Para ejercer sus derechos de Acceso, Rectificación, Cancelación u Oposición, envíe un correo a <strong>privacidad@valorai.mx</strong> con: nombre completo, copia de identificación oficial y descripción de su solicitud.</p>
        </LegalSection>
        <LegalSection title="Transferencias">
          <p>Sus datos pueden ser transferidos a proveedores tecnológicos (Supabase, Google Cloud, Vercel) únicamente para la prestación del servicio y bajo estrictas medidas de confidencialidad. No vendemos ni compartimos sus datos con terceros con fines comerciales.</p>
        </LegalSection>
        <LegalSection title="Cambios al aviso">
          <p>Cualquier modificación a este aviso de privacidad será notificada a través del correo registrado en su cuenta con al menos 15 días de anticipación.</p>
        </LegalSection>
      </>
    ),
  },
};

// ─── FOOTER ──────────────────────────────────────────────────────────────────
function Footer() {
  const [modal, setModal] = useState(null);

  const navCols = [
    {
      title: 'Producto',
      items: [
        { label: 'Features', href: '#features' },
        { label: 'Cómo funciona', href: '#solucion' },
        { label: 'Precios', href: '#precios' },
      ],
    },
    {
      title: 'Empresa',
      items: [
        { label: 'Sobre nosotros', href: '#sobre' },
        { label: 'Contacto', href: 'mailto:valoraimx@gmail.com' },
      ],
    },
    {
      title: 'Legal',
      items: [
        { label: 'Términos y condiciones', modal: 'terminos' },
        { label: 'Política de privacidad', modal: 'privacidad' },
        { label: 'Política de cookies', modal: 'cookies' },
        { label: 'Aviso de privacidad', modal: 'aviso' },
      ],
    },
  ];

  const legalInfo = modal ? LEGAL_CONTENT[modal] : null;

  return (
    <>
      {legalInfo && (
        <LegalModal title={legalInfo.title} onClose={() => setModal(null)}>
          <legalInfo.body />
        </LegalModal>
      )}

      <footer style={{ background: 'var(--bg)', color: 'var(--ink)', padding: '72px 0 28px', borderTop: '1px solid var(--line)' }}>
        <div className="container">
          <div className="footer-grid" style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr 1fr 1fr', gap: 56, paddingBottom: 56, borderBottom: '1px solid var(--line)' }}>

            {/* Columna marca */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18, color: 'var(--ink)' }}>
                <LogoSVG style={{ height: 22, width: 'auto' }} />
              </div>
              <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, maxWidth: 300, marginBottom: 24 }}>
                Valuaciones inteligentes para agentes inmobiliarios en México. IA que ahorra horas, no que te suplanta.
              </p>

              {/* Contacto directo */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                <a href="mailto:valoraimx@gmail.com" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--muted)', textDecoration: 'none', transition: 'color 0.2s' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--ink)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted)'}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>
                  valoraimx@gmail.com
                </a>
                <a href="tel:+523342097148" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--muted)', textDecoration: 'none', transition: 'color 0.2s' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--ink)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted)'}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.6 10.8a15.05 15.05 0 006.6 6.6l2.2-2.2a1 1 0 011.02-.24 11.4 11.4 0 003.57.72 1 1 0 011 1V21a1 1 0 01-1 1C9.61 22 2 14.39 2 5a1 1 0 011-1h3.5a1 1 0 011 1 11.4 11.4 0 00.72 3.57 1 1 0 01-.22 1.03L6.6 10.8z"/></svg>
                  +52 (33) 4209-7148
                </a>
              </div>

              {/* Redes sociales */}
              <div style={{ display: 'flex', gap: 8 }}>
                {[
                  { icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.11 1 2.5 1s2.48 1.12 2.48 2.5zM.22 8h4.56v14H.22V8zm7.4 0h4.37v1.92h.06c.61-1.15 2.1-2.36 4.32-2.36 4.62 0 5.47 3.04 5.47 7v7.44h-4.55v-6.59c0-1.57-.03-3.6-2.19-3.6-2.2 0-2.53 1.71-2.53 3.49V22H7.62V8z"/></svg>, href: 'https://linkedin.com' },
                  { icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2H21.5l-7.6 8.69L23 22h-7l-5.48-7.16L4.2 22H.94l8.13-9.29L.8 2h7.18l4.95 6.55L18.244 2zm-1.22 18h1.83L7.06 4H5.12l11.9 16z"/></svg>, href: 'https://x.com' },
                ].map((s, i) => (
                  <a key={i} href={s.href} target="_blank" rel="noreferrer"
                    style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', transition: 'all 0.2s ease' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--green)'; e.currentTarget.style.color = 'var(--green-deep)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--line)'; e.currentTarget.style.color = 'var(--muted)'; }}>
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>

            {/* Columnas de navegación */}
            {navCols.map((col) => (
              <div key={col.title}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.8, textTransform: 'uppercase', color: 'var(--ink)', marginBottom: 20 }}>{col.title}</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {col.items.map((item) => (
                    <li key={item.label}>
                      {item.modal ? (
                        <button onClick={() => setModal(item.modal)}
                          style={{ fontSize: 14, color: 'var(--muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', transition: 'color 0.2s', textAlign: 'left' }}
                          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--ink)'}
                          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted)'}>
                          {item.label}
                        </button>
                      ) : (
                        <a href={item.href}
                          style={{ fontSize: 14, color: 'var(--muted)', textDecoration: 'none', transition: 'color 0.2s' }}
                          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--ink)'}
                          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted)'}>
                          {item.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Barra inferior */}
          <div style={{ paddingTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'var(--muted)' }}>
            <div>© 2026 ValorAI Technologies, S.A. de C.V. Todos los derechos reservados.</div>
            <div>Hecho en Guadalajara, Jalisco 🇲🇽</div>
          </div>
        </div>
        <style>{`
          @media (max-width: 900px) { .footer-grid { grid-template-columns: 1fr 1fr !important; gap: 32px !important; } }
          @media (max-width: 560px) { .footer-grid { grid-template-columns: 1fr !important; } }
        `}</style>
      </footer>
    </>
  );
}

// ─── POWER FEATURES ──────────────────────────────────────────────────────────
function PowerFeatures() {
  const ref = useReveal();

  const features = [
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>,
      title: 'Valuación predictiva',
      desc: 'Proyección del valor a 6 y 12 meses basada en tendencias reales de la zona. Llega a tu cita con datos que ningún competidor puede generar.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>,
      title: 'Valuación por foto',
      desc: 'Sube fotos del interior y la IA detecta acabados, estado de conservación y ajusta el precio. "Esta cocina con granito sube el valor un 8%."',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
      title: 'Lead scoring automático',
      desc: 'La IA analiza el comportamiento de cada lead y te dice "este tiene 85% de probabilidad de cerrar esta semana — llámalo hoy."',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
      title: 'Follow-up automático',
      desc: 'Emails de seguimiento personalizados según el contexto del lead, generados y enviados automáticamente para mantener viva cada conversación.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>,
      title: 'Matching inteligente',
      desc: 'Sube una propiedad y la IA cruza contra todos tus leads: "Tienes 3 clientes que buscan exactamente esto." O al revés: llega un lead y te sugiere las 5 propiedades perfectas.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
      title: 'Generación de contenido',
      desc: 'Sube 10 fotos y en 30 segundos tienes descripción profesional + posts para redes sociales con copy optimizado. Listo para copiar a Inmuebles24.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
      title: 'Análisis de mercado por zona',
      desc: '"En Colonia Roma, los deptos de 2 rec. subieron 12% este trimestre. Tiempo promedio de venta: 28 días." Datos accionables que nadie tiene sin investigar.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
      title: 'Reportes PDF profesionales',
      desc: 'Reporte con valuación, comparables, análisis de zona, recomendaciones de mejora y proyección de tiempo de venta. El agente llega a la cita armado.',
      plan: 'Plan Pro',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>,
      title: 'Asistente de negociación',
      desc: 'El comprador ofrece 10% menos. La IA responde: "Margen promedio en esta zona: 7%. Sugiero contra-oferta al 5% con estos argumentos…" con datos reales.',
      plan: 'Plan Agencia',
    },
    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6M9 17h4"/></svg>,
      title: 'OCR de documentos',
      desc: 'Sube escrituras, prediales o contratos y la IA extrae automáticamente superficies, linderos, valor catastral y adeudos. Cero captura manual.',
      plan: 'Plan Pro',
    },

    {
      icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>,
      title: 'Detección de oportunidades',
      desc: 'La IA monitorea el mercado y te alerta: "Hay una propiedad en tu zona que bajó precio 15% y lleva 90 días. Contacta al dueño — puede necesitar un agente nuevo."',
      plan: 'Plan Pro',
    },
  ];

  return (
    <section id="funciones" className="section" ref={ref}>
      <div className="container">
        <div className="section-head reveal">
          <div className="eyebrow">Plataforma completa</div>
          <h2>Cada herramienta que necesita<br/>un agente top.</h2>
          <p>Más allá de la valuación. ValorAI cubre todo el ciclo: captación, negociación, cierre y seguimiento — con IA en cada paso.</p>
        </div>

        <div className="reveal" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
          {features.map((f) => (
            <div key={f.title} className="card" style={{ padding: '28px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--green-soft)', color: 'var(--green-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {f.icon}
                </div>
                <span className={f.plan === 'Plan Pro' ? 'badge badge-green' : 'badge badge-gray'}>
                  {f.plan}
                </span>
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 10, letterSpacing: '-0.01em', lineHeight: 1.3 }}>{f.title}</h3>
              <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.65 }}>{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="reveal" style={{ textAlign: 'center', marginTop: 48 }}>
          <a href="#precios" className="btn btn-primary btn-lg">Ver planes <Arrow /></a>
          <p style={{ marginTop: 14, fontSize: 13, color: 'var(--muted)' }}>14 días gratis · Sin permanencia · Cancela cuando quieras</p>
        </div>
      </div>
      <style>{`@media (max-width: 900px) { #funciones .reveal > div { grid-template-columns: 1fr 1fr !important; } } @media (max-width: 600px) { #funciones .reveal > div { grid-template-columns: 1fr !important; } }`}</style>
    </section>
  );
}

// ─── APP ─────────────────────────────────────────────────────────────────────
function App() {
  return (
    <React.Fragment>
      <Header />
      <main>
        <Hero />
        <Problem />
        <Solution />
        <Features />
        <PowerFeatures />
        <Pricing />
        <PricingTable />
        <Testimonials />
        <FinalCTA />
      </main>
      <Footer />
    </React.Fragment>
  );
}

export default App;
