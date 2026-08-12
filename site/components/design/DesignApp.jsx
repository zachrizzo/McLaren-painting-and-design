"use client";

import React from "react";
const { useState, useEffect, useRef, useMemo } = React;

// No-op shim for the (removed) live tweaks panel. Returns the static defaults
// so consumers can keep destructuring without an extra branch.
function useTweaks(defaults) { return [defaults, () => {}]; }


// ============================================================
// animations.jsx
// ============================================================
// Shared animation utilities + global keyframes
// - <Reveal> wraps a child and fades/rises it in when it scrolls into view
// - <CountUp> animates a number from 0 to target when visible
// - <Rotator> cycles through an array of strings with a crossfade
// - Global keyframes injected once

function injectGlobalAnimations() {
  if (document.getElementById('mcl-anim-keyframes')) return;
  const el = document.createElement('style');
  el.id = 'mcl-anim-keyframes';
  el.textContent = `
    @keyframes mclRise {
      from { opacity: 0; transform: translateY(14px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes mclFade {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes mclWordRise {
      from { opacity: 0; transform: translateY(24px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes mclShimmer {
      0%   { background-position: -200% 0; }
      100% { background-position:  200% 0; }
    }
    @keyframes mclPulse {
      0%, 100% { transform: scale(1);   opacity: 1; }
      50%      { transform: scale(1.05); opacity: .85; }
    }
    @keyframes mclMarquee {
      from { transform: translateX(0); }
      to   { transform: translateX(-50%); }
    }
    @keyframes mclSparkle {
      0%   { transform: scale(.2) rotate(0deg);   opacity: 0; }
      30%  { transform: scale(1)  rotate(90deg);  opacity: 1; }
      100% { transform: scale(.4) rotate(270deg); opacity: 0; }
    }
    @keyframes mclUnderline {
      from { transform: scaleX(0); }
      to   { transform: scaleX(1); }
    }
    @keyframes mclSlide {
      from { transform: translateX(12px); opacity: 0; }
      to   { transform: translateX(0);    opacity: 1; }
    }
    .mcl-reveal { opacity: 0; transform: translateY(18px); transition: opacity .8s cubic-bezier(.2,.6,.2,1), transform .8s cubic-bezier(.2,.6,.2,1); }
    .mcl-reveal.in { opacity: 1; transform: translateY(0); }
  `;
  document.head.appendChild(el);
}

// ─────────────────────────────────────────────────────────────
// <Reveal> — scroll-triggered fade + rise
// ─────────────────────────────────────────────────────────────
function Reveal({ children, delay = 0 }) {
  const ref = React.useRef(null);
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShown(true);
        observer.disconnect();
      }
    }, { threshold: 0.15 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`mcl-reveal ${shown ? 'in' : ''}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// <CountUp> — animates number 0 → value when first visible
// ─────────────────────────────────────────────────────────────
function CountUp({ value, duration = 1400, format = (n) => n.toLocaleString(), suffix = '', decimals = 0 }) {
  const ref = React.useRef(null);
  const [displayValue, setDisplayValue] = React.useState(0);
  const startedRef = React.useRef(false);
  const rafRef = React.useRef(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !startedRef.current) {
        startedRef.current = true;
        const startTime = performance.now();
        const step = (now) => {
          const progress = Math.min(1, (now - startTime) / duration);
          // easeOutCubic
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = eased * value;
          setDisplayValue(decimals ? Number(current.toFixed(decimals)) : Math.round(current));
          if (progress < 1) rafRef.current = requestAnimationFrame(step);
          else setDisplayValue(value);
        };
        rafRef.current = requestAnimationFrame(step);
        observer.disconnect();
      }
    }, { threshold: 0.4 });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, decimals]);
  return <span ref={ref} style={{ fontFeatureSettings: '"tnum"' }}>{decimals ? displayValue.toFixed(decimals) : format(displayValue)}{suffix}</span>;
}

// ─────────────────────────────────────────────────────────────
// <Rotator> — crossfades through items[]; returns children via render prop
// ─────────────────────────────────────────────────────────────
function Rotator({ items, interval = 2600, render }) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [fading, setFading] = React.useState(false);
  React.useEffect(() => {
    let fadeTimeoutId;
    const intervalId = setInterval(() => {
      setFading(true);
      fadeTimeoutId = setTimeout(() => {
        setActiveIndex((prev) => (prev + 1) % items.length);
        setFading(false);
      }, 260);
    }, interval);
    return () => {
      clearInterval(intervalId);
      if (fadeTimeoutId) clearTimeout(fadeTimeoutId);
    };
  }, [items.length, interval]);
  // Reserve width: stack all items; invisible longest sets the box size.
  return (
    <span style={{ display: 'inline-grid', verticalAlign: 'baseline' }}>
      {items.map((item, idx) => {
        const rendered = render ? render(item, idx) : item;
        const isActive = idx === activeIndex;
        let opacity = 0;
        if (isActive) opacity = fading ? 0 : 1;
        return (
          <span key={idx} style={{
            gridArea: '1 / 1',
            opacity,
            transform: isActive && !fading ? 'translateY(0)' : 'translateY(8px)',
            transition: 'opacity .26s ease, transform .26s ease',
            pointerEvents: isActive ? 'auto' : 'none',
            whiteSpace: 'nowrap',
          }}>
            {rendered}
          </span>
        );
      })}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// <WordStagger> — splits string into words, each rises in sequence
// ─────────────────────────────────────────────────────────────
function WordStagger({ text, delay = 0 }) {
  const words = text.split(' ');
  const PER_WORD_MS = 70;
  return (
    <span>
      {words.map((word, idx) => (
        <React.Fragment key={idx}>
          <span style={{ display: 'inline-block', overflow: 'hidden', paddingBottom: '.06em', verticalAlign: 'bottom' }}>
            <span style={{
              display: 'inline-block',
              animation: `mclWordRise .9s cubic-bezier(.2,.7,.2,1) both`,
              animationDelay: `${delay + idx * PER_WORD_MS}ms`,
            }}>
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// <Marquee> — infinite horizontal scroll of children list
// ─────────────────────────────────────────────────────────────
function Marquee({ items, speed = 40, accent }) {
  // duplicate list for seamless loop
  const doubled = [...items, ...items];
  return (
    <div style={{ overflow: 'hidden', width: '100%' }}>
      <div style={{
        display: 'flex',
        gap: 40,
        animation: `mclMarquee ${speed}s linear infinite`,
        width: 'max-content',
        whiteSpace: 'nowrap',
        fontFamily: 'Inter, sans-serif',
        fontSize: 12,
        letterSpacing: '.16em',
        textTransform: 'uppercase',
        fontWeight: 500,
      }}>
        {doubled.map((item, idx) => (
          <span key={idx} style={{ display: 'flex', alignItems: 'center', gap: 40, color: 'inherit' }}>
            <span>{item}</span>
            <span style={{ color: accent || 'currentColor', opacity: .6 }}>·</span>
          </span>
        ))}
      </div>
    </div>
  );
}


// ============================================================
// pages-shared.jsx
// ============================================================
// Shared primitives used across pages-b, pages-c, pages-services

function Eyebrow({ accent, children, style = {} }) {
  return (
    <div style={{
      fontFamily: 'Inter, sans-serif',
      fontSize: 11,
      letterSpacing: '.18em',
      textTransform: 'uppercase',
      color: accent,
      fontWeight: 600,
      marginBottom: 16,
      ...style,
    }}>{children}</div>
  );
}

function SectionTitle({ accent, eyebrow, title, italic, align = 'left', maxWidth, children }) {
  // Accepts both the new (eyebrow/title/italic props) and old (children) shapes.
  return (
    <div style={{
      textAlign: align,
      maxWidth: maxWidth || 'none',
      marginInline: align === 'center' ? 'auto' : 0,
    }}>
      {eyebrow && <Eyebrow accent={accent}>{eyebrow}</Eyebrow>}
      {(title || italic) && (
        <h2 style={{
          fontFamily: 'Fraunces, serif',
          fontSize: 'clamp(36px, 4.5vw, 56px)',
          fontWeight: 300,
          letterSpacing: '-.025em',
          lineHeight: 1.05,
          color: '#0A2540',
          margin: 0,
        }}>
          {title} {italic && <span style={{ fontStyle: 'italic', color: accent }}>{italic}</span>}
        </h2>
      )}
      {children}
    </div>
  );
}

function PageHeader({ eyebrow, title, italic, sub, accent }) {
  return (
    <section style={{ padding: '80px 40px 60px', background: '#FAF9F4' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <Eyebrow accent={accent}>{eyebrow}</Eyebrow>
        <h1 style={{
          fontFamily: 'Fraunces, serif',
          fontSize: 'clamp(52px, 7vw, 108px)',
          fontWeight: 300,
          letterSpacing: '-.03em',
          lineHeight: .98,
          color: '#0A2540',
          margin: 0,
          maxWidth: 1100,
        }}>
          {title} <span style={{ fontStyle: 'italic', color: accent }}>{italic}</span>
        </h1>
        {sub && (
          <p style={{
            fontFamily: 'Inter, sans-serif',
            fontSize: 18,
            lineHeight: 1.55,
            color: 'rgba(10,37,64,.7)',
            maxWidth: 720,
            marginTop: 28,
          }}>{sub}</p>
        )}
      </div>
    </section>
  );
}

function CTAStrip({ accent, onNav }) {
  return (
    <section style={{ padding: '80px 40px 100px', background: '#FAF9F4', borderTop: '1px solid rgba(10,37,64,.08)' }}>
      <div style={{
        maxWidth: 1280, margin: '0 auto',
        background: '#0A2540', color: '#FAFAFA',
        borderRadius: 16, padding: '64px 56px',
        display: 'grid', gridTemplateColumns: '1.3fr auto', gap: 40, alignItems: 'center',
      }}>
        <div>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 18 }}>Ready when you are</div>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(36px, 4.5vw, 56px)', fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1 }}>
            Painting, done right.<br /><span style={{ fontStyle: 'italic', color: accent }}>On time.</span>
          </div>
          <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.55, color: 'rgba(255,255,255,.7)', marginTop: 22, maxWidth: 540 }}>
            Get a real price range in 60 seconds. Rob gets texted the moment you finish — typical reply within the hour.
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button onClick={() => onNav && onNav('quote')} style={{
            background: accent, color: '#fff', border: 0, padding: '18px 28px',
            fontSize: 15, fontWeight: 500, cursor: 'pointer', borderRadius: 999,
            fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}>Start instant quote <Icon name="arrow" size={14} /></button>
          <a href="tel:7035872670" style={{
            padding: '18px 28px', fontSize: 15, fontWeight: 500, fontFamily: 'Inter, sans-serif',
            color: '#FAFAFA', textDecoration: 'none', border: '1px solid rgba(255,255,255,.2)',
            borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center',
          }}><Icon name="phone" size={14} /> 703-587-2670</a>
        </div>
      </div>
    </section>
  );
}

function FAQBlock({ items, faq, accent }) {
  const list = items || faq || [];
  const [open, setOpen] = React.useState(0);
  return (
    <section style={{ padding: '80px 40px', background: '#FAF9F4' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 80, alignItems: 'start' }}>
        <div>
          <Eyebrow accent={accent}>Frequently asked</Eyebrow>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(36px, 4.2vw, 56px)', fontWeight: 300, letterSpacing: '-.025em', lineHeight: 1, color: '#0A2540', margin: 0 }}>
            Answers, <span style={{ fontStyle: 'italic', color: accent }}>ahead of time.</span>
          </h2>
          <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, lineHeight: 1.6, color: 'rgba(10,37,64,.7)', marginTop: 22 }}>
            If something isn't here, text Rob at 703-587-2670. He still picks up his own phone.
          </p>
        </div>
        <div>
          {list.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <div key={i} style={{
                borderTop: i === 0 ? '1px solid rgba(10,37,64,.12)' : 0,
                borderBottom: '1px solid rgba(10,37,64,.12)',
                fontFamily: 'Inter, sans-serif',
              }}>
                <button onClick={() => setOpen(isOpen ? -1 : i)} style={{
                  width: '100%', padding: '22px 0', background: 'transparent', border: 0, cursor: 'pointer',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20,
                  fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em', textAlign: 'left',
                }}>
                  <span>{q}</span>
                  <span style={{ fontSize: 24, color: accent, transform: isOpen ? 'rotate(45deg)' : 'none', transition: 'transform .2s', fontWeight: 300 }}>+</span>
                </button>
                {isOpen && (
                  <div style={{ paddingBottom: 22, fontSize: 15, lineHeight: 1.7, color: 'rgba(10,37,64,.75)', maxWidth: 680 }}>{a}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}


// ============================================================
// homepage.jsx
// ============================================================
// homepage.jsx — McLaren Painting & Design homepage
// Editorial + SaaS hybrid. Navy + warm paper + burnt orange accent.


// ─────────────────────────────────────────────────────────────────────────────
// Shared bits
// ─────────────────────────────────────────────────────────────────────────────

function Icon({ name, size = 20, stroke = 1.5, color = 'currentColor' }) {
  const common = {
    width: size, height: size, viewBox: '0 0 24 24',
    fill: 'none', stroke: color, strokeWidth: stroke,
    strokeLinecap: 'round', strokeLinejoin: 'round',
  };
  const paths = {
    check: <polyline points="20 6 9 17 4 12" />,
    arrow: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
    arrowDown: <><line x1="12" y1="5" x2="12" y2="19" /><polyline points="5 12 12 19 19 12" /></>,
    star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    badge: <><circle cx="12" cy="8" r="6" /><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" /></>,
    clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
    pin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
    phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
    brush: <><path d="M9.06 11.9 17.73 3.23a2.5 2.5 0 1 1 3.54 3.54L12.6 15.44" /><path d="M9.06 11.9c-1.5 0-3 .5-3.5 2.5s-1 4-3 4.5c2 1 5 1.5 7 0s2-3.5 2-5" /></>,
    home: <><path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" /></>,
    building: <><rect x="4" y="2" width="16" height="20" rx="1" /><line x1="9" y1="7" x2="9" y2="7" /><line x1="15" y1="7" x2="15" y2="7" /><line x1="9" y1="12" x2="9" y2="12" /><line x1="15" y1="12" x2="15" y2="12" /><path d="M10 22v-4h4v4" /></>,
    hammer: <><path d="m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9" /><path d="M17.64 15 22 10.64" /><path d="m20.91 11.7-1.25-1.25a2.12 2.12 0 0 1 0-3L19.3 7.2" /><path d="m13.2 5.3 1.25-1.25a2.12 2.12 0 0 1 3 0l1 1a2.12 2.12 0 0 1 0 3L17.2 9.3" /></>,
    fence: <><path d="M4 9v13M4 9l2-3 2 3M8 9v13M8 9l2-3 2 3M12 9v13M12 9l2-3 2 3M16 9v13M16 9l2-3 2 3M20 9v13M4 14h16M4 18h16" /></>,
    chevronR: <polyline points="9 18 15 12 9 6" />,
    chevronL: <polyline points="15 18 9 12 15 6" />,
    play: <polygon points="5 3 19 12 5 21 5 3" />,
    menu: <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>,
    zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
    sparkle: <><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" /></>,
    calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
    send: <><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>,
    mapPin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
    quote: <><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.75-2-2-2H4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h2c0 3-2 6-3 8z" /><path d="M14 21c3 0 7-1 7-8V5c0-1.25-.75-2-2-2h-4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h2c0 3-2 6-3 8z" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function mediaSrc(src) {
  if (!src) return src;
  if (/^(https?:|data:|\/)/.test(src)) return src;
  return `/${src}`;
}

// Real-photo component (also used as fallback when no src)
function Photo({ src, alt = '', tag, label, children, ratio = '4/3', style = {}, objectPosition = 'center' }) {
  return (
    <div style={{
      position: 'relative', aspectRatio: ratio, borderRadius: 14, overflow: 'hidden',
      background: '#E8E2D2', boxShadow: 'inset 0 0 0 1px rgba(10,37,64,.04)',
      ...style,
    }}>
      {src && <img src={mediaSrc(src)} alt={alt} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition, display: 'block' }} />}
      {tag && (
        <div style={{
          position: 'absolute', top: 14, left: 14, zIndex: 2,
          fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase',
          color: '#fff', background: 'rgba(10,37,64,.7)',
          padding: '5px 10px', borderRadius: 999,
          backdropFilter: 'blur(6px)', fontWeight: 500,
        }}>{tag}</div>
      )}
      {label && (
        <div style={{
          position: 'absolute', bottom: 14, left: 16, right: 16, zIndex: 2,
          fontSize: 12, letterSpacing: '.02em',
          color: '#fff', fontWeight: 500,
          textShadow: '0 1px 3px rgba(0,0,0,.5)',
        }}>{label}</div>
      )}
      {children}
    </div>
  );
}

// Painterly fallback used for upload slots and any missing image source.
function PaintSwatch({ label, tone = 'warm', tag, children, ratio = '4/3', style = {} }) {
  const tones = {
    warm:    ['#D4A373', '#BC6C25', '#E9C46A'],
    sage:    ['#8A9A7B', '#5F6F52', '#B7C4A3'],
    navy:    ['#2B3A4B', '#0A2540', '#4A5A6B'],
    clay:    ['#C77D52', '#8C4A2B', '#E3A875'],
    stone:   ['#D6CFC4', '#B0A896', '#EDE7DB'],
    ink:     ['#1C1C1C', '#3A3A3A', '#5E5E5E'],
    paper:   ['#F5EFE3', '#E8DDC8', '#D7C8A8'],
  };
  const [a, b, c] = tones[tone] || tones.warm;
  return (
    <div style={{
      position: 'relative', aspectRatio: ratio, borderRadius: 14, overflow: 'hidden',
      background: `linear-gradient(135deg, ${a} 0%, ${b} 55%, ${c} 100%)`,
      boxShadow: 'inset 0 0 80px rgba(0,0,0,.15)',
      ...style,
    }}>
      {/* painterly texture overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `
          radial-gradient(ellipse at 20% 30%, rgba(255,255,255,.18) 0%, transparent 40%),
          radial-gradient(ellipse at 80% 80%, rgba(0,0,0,.25) 0%, transparent 45%),
          repeating-linear-gradient(110deg, transparent 0 6px, rgba(0,0,0,.03) 6px 7px)
        `,
        mixBlendMode: 'overlay',
      }} />
      {tag && (
        <div style={{
          position: 'absolute', top: 12, left: 12, zIndex: 2,
          fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase',
          color: 'rgba(255,255,255,.92)', background: 'rgba(0,0,0,.25)',
          padding: '4px 8px', borderRadius: 2,
          backdropFilter: 'blur(4px)', fontWeight: 500,
        }}>{tag}</div>
      )}
      {label && (
        <div style={{
          position: 'absolute', bottom: 12, left: 12, right: 12, zIndex: 2,
          fontSize: 11, letterSpacing: '.04em',
          color: 'rgba(255,255,255,.88)', fontWeight: 500,
          textShadow: '0 1px 2px rgba(0,0,0,.3)',
        }}>{label}</div>
      )}
      {children}
    </div>
  );
}

let beforeAfterAnimationSeed = 0;

// Before/After real-photo split (still supports tones as fallback)
function BeforeAfter({ srcA, srcB, toneA = 'stone', toneB = 'navy', city, job, ratio = '4/3' }) {
  const [pos, setPos] = useState(55);
  const ref = useRef(null);
  const dragging = useRef(false);
  const dragMoved = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const hasAnimated = useRef(false);
  const animationCompleted = useRef(false);
  const userInteracted = useRef(false);
  const animationSettings = useRef(null);

  if (!animationSettings.current) {
    const id = beforeAfterAnimationSeed++;
    animationSettings.current = {
      delay: 450 + (id % 6) * 220,
      duration: 3200 + (id % 5) * 220,
      min: 18 + (id % 3) * 2,
      max: 82 - (id % 4) * 2,
      rest: 55,
    };
  }

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    let checkTimer = 0;
    let intervalTimer = 0;
    let cancelled = false;
    let listening = false;

    const ease = (value) => (1 - Math.cos(value * Math.PI)) / 2;
    const lerp = (from, to, amount) => from + (to - from) * amount;
    const sweepValue = (progress) => {
      const { min, max, rest } = animationSettings.current;
      if (progress < 0.34) return lerp(rest, max, ease(progress / 0.34));
      if (progress < 0.72) return lerp(max, min, ease((progress - 0.34) / 0.38));
      return lerp(min, rest, ease((progress - 0.72) / 0.28));
    };

    const runOnce = () => {
      if (hasAnimated.current || userInteracted.current || cancelled) return;
      hasAnimated.current = true;
      const { delay, duration, rest } = animationSettings.current;
      const start = performance.now() + delay;

      intervalTimer = window.setInterval(() => {
        if (cancelled || dragging.current || userInteracted.current) {
          window.clearInterval(intervalTimer);
          return;
        }

        const now = performance.now();
        if (now < start) return;

        const progress = Math.min(1, (now - start) / duration);
        setPos(sweepValue(progress));

        if (progress >= 1) {
          window.clearInterval(intervalTimer);
          animationCompleted.current = true;
          setPos(rest);
        }
      }, 40);
    };

    const removeViewportListeners = () => {
      if (!listening) return;
      window.removeEventListener('scroll', checkInView);
      window.removeEventListener('resize', checkInView);
      listening = false;
    };

    const isInView = () => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
      const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
      return visibleHeight / rect.height >= 0.35 && visibleWidth / rect.width >= 0.5;
    };

    function checkInView() {
      const visible = isInView();
      if (cancelled || hasAnimated.current || userInteracted.current || !visible) return;
      removeViewportListeners();
      if (checkTimer) window.clearInterval(checkTimer);
      runOnce();
    }

    listening = true;
    window.addEventListener('scroll', checkInView, { passive: true });
    window.addEventListener('resize', checkInView);
    checkTimer = window.setInterval(checkInView, 240);
    checkInView();

    return () => {
      cancelled = true;
      removeViewportListeners();
      if (checkTimer) window.clearInterval(checkTimer);
      if (intervalTimer) window.clearInterval(intervalTimer);
      if (hasAnimated.current && !animationCompleted.current && !userInteracted.current) {
        hasAnimated.current = false;
      }
    };
  }, []);

  const updateFromClientX = (clientX) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = clientX - rect.left;
    setPos(Math.max(2, Math.min(98, (offsetX / rect.width) * 100)));
  };

  const startDrag = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragging.current = true;
    dragMoved.current = false;
    userInteracted.current = true;
    dragStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const moveDrag = (event) => {
    if (!dragging.current) return;
    event.preventDefault();
    event.stopPropagation();
    const dx = Math.abs(event.clientX - dragStart.current.x);
    const dy = Math.abs(event.clientY - dragStart.current.y);
    if (dx > 3 || dy > 3) dragMoved.current = true;
    updateFromClientX(event.clientX);
  };

  const stopDrag = (event) => {
    if (!dragging.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragging.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const onKeyDown = (event) => {
    const step = event.shiftKey ? 10 : 5;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      userInteracted.current = true;
      setPos((value) => Math.max(2, value - step));
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      userInteracted.current = true;
      setPos((value) => Math.min(98, value + step));
    }
    if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      userInteracted.current = true;
      setPos(2);
    }
    if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      userInteracted.current = true;
      setPos(98);
    }
  };

  const eatClick = (event) => {
    event.stopPropagation();
    if (dragMoved.current) event.preventDefault();
  };

  return (
    <div ref={ref} style={{
      position: 'relative', aspectRatio: ratio, borderRadius: 14, overflow: 'hidden',
      cursor: 'ew-resize', userSelect: 'none', touchAction: 'none',
    }}
      role="slider"
      tabIndex={0}
      aria-label={`${city || 'Project'} before and after comparison`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${Math.round(pos)} percent before, ${100 - Math.round(pos)} percent after`}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onLostPointerCapture={() => { dragging.current = false; }}
      onClickCapture={eatClick}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
    >
      {srcA ? (
        <>
          <img src={mediaSrc(srcA)} alt="Before" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(.6) brightness(.92)' }} />
          <div style={{ position: 'absolute', top: 14, left: 14, fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#fff', background: 'rgba(10,37,64,.7)', padding: '5px 10px', borderRadius: 999, backdropFilter: 'blur(6px)', fontWeight: 500, zIndex: 2 }}>Before</div>
        </>
      ) : <PaintSwatch tone={toneA} tag="BEFORE" style={{ position: 'absolute', inset: 0, aspectRatio: 'auto', width: '100%', height: '100%', borderRadius: 0 }} />}
      <div className="mcl-ba-after-layer" style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${pos}%)` }}>
        {srcB ? (
          <>
            <img src={mediaSrc(srcB)} alt="After" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', top: 14, right: 14, fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#fff', background: 'rgba(10,37,64,.85)', padding: '5px 10px', borderRadius: 999, fontWeight: 500, zIndex: 2 }}>After</div>
          </>
        ) : <PaintSwatch tone={toneB} tag="AFTER" style={{ position: 'absolute', inset: 0, aspectRatio: 'auto', width: '100%', height: '100%', borderRadius: 0 }} />}
      </div>
      <div className="mcl-ba-divider" style={{
        position: 'absolute', top: 0, bottom: 0, left: `${pos}%`, width: 2,
        background: '#FAFAFA', transform: 'translateX(-1px)', pointerEvents: 'none',
        boxShadow: '0 0 12px rgba(0,0,0,.3)',
      }}>
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 36, height: 36, borderRadius: '50%', background: '#FAFAFA',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 12px rgba(0,0,0,.25)', color: '#0A2540',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
            <polyline points="9 18 15 12 9 6" transform="translate(6 0)" />
          </svg>
        </div>
      </div>
      {(city || job) && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, padding: '14px 16px',
          background: 'linear-gradient(to top, rgba(0,0,0,.6), transparent)',
          color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          pointerEvents: 'none', fontFamily: 'Inter, sans-serif',
        }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', opacity: .75 }}>{city}</div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>{job}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Nav
// ─────────────────────────────────────────────────────────────────────────────

function Nav({ page, onNav, accent }) {
  const items = [
    { id: 'services', label: 'Services' },
    { id: 'portfolio', label: 'Portfolio' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'about', label: 'About' },
    { id: 'blog', label: 'Journal' },
    { id: 'contact', label: 'Contact' },
  ];
  return (
    <nav style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: 'rgba(250, 249, 244, 0.88)',
      backdropFilter: 'blur(14px) saturate(140%)',
      WebkitBackdropFilter: 'blur(14px) saturate(140%)',
      borderBottom: '1px solid rgba(10,37,64,.08)',
    }}>
      <div style={{
        maxWidth: 1280, margin: '0 auto', padding: '14px 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20,
      }}>
        <button onClick={() => onNav('home')} style={{
          display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0,
          background: 'transparent', border: 0, cursor: 'pointer', padding: 0,
        }}>
          <img src="/img/logo-mclaren-transparent.png" alt="McLaren Painting & Design" style={{ height: 34, width: 'auto', objectFit: 'contain', display: 'block' }} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontFamily: 'Inter, sans-serif', fontSize: 14, flexShrink: 0 }}>
          {items.map((i) => {
            const isActive = page === i.id;
            return (
              <button key={i.id} onClick={() => onNav(i.id)} style={{
                background: 'transparent', border: 0, cursor: 'pointer', padding: '6px 0',
                color: isActive ? '#0A2540' : 'rgba(10,37,64,.65)',
                fontWeight: isActive ? 500 : 400,
                borderBottom: `1.5px solid ${isActive ? accent : 'transparent'}`,
                fontFamily: 'inherit', fontSize: 'inherit',
                whiteSpace: 'nowrap',
              }}>{i.label}</button>
            );
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: 'Inter, sans-serif', flexShrink: 0 }}>
          <a href="tel:7035872670" style={{
            display: 'flex', alignItems: 'center', gap: 6,
            color: '#0A2540', textDecoration: 'none', fontSize: 13, fontWeight: 500,
            whiteSpace: 'nowrap',
          }}>
            <Icon name="phone" size={14} />
            703-587-2670
          </a>
          <button onClick={() => onNav('quote')} style={{
            background: accent, color: '#fff', border: 0,
            padding: '11px 18px', fontSize: 13, fontWeight: 500, cursor: 'pointer',
            borderRadius: 999, fontFamily: 'inherit', letterSpacing: '.01em',
            boxShadow: '0 2px 8px -2px rgba(0,184,169,.4)',
            whiteSpace: 'nowrap',
          }}>Get Instant Quote</button>
        </div>
      </div>
    </nav>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hero
// ─────────────────────────────────────────────────────────────────────────────

function Hero({ variant, accent, onNav }) {
  // variant: 'lead-quote' | 'lead-type' | 'lead-image'
  if (variant === 'lead-image') return <HeroImageLed accent={accent} onNav={onNav} />;
  if (variant === 'lead-type') return <HeroTypeLed accent={accent} onNav={onNav} />;
  return <HeroQuoteLed accent={accent} onNav={onNav} />;
}

function HeroQuoteLed({ accent, onNav }) {
  return (
    <section style={{
      position: 'relative', paddingTop: 48, paddingBottom: 72,
      background: `
        radial-gradient(1200px 600px at 85% 10%, rgba(10,37,64,.04), transparent 60%),
        linear-gradient(180deg, #FAF9F4 0%, #F5F2E8 100%)
      `,
      overflow: 'hidden',
    }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 40px', display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 64, alignItems: 'start' }}>
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
          <div style={{ position: 'absolute', right: -80, top: -60, width: 320, height: 320, borderRadius: '50%', background: `radial-gradient(circle, ${accent}18, transparent 65%)`, filter: 'blur(20px)' }} />
        </div>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 999, background: 'rgba(10,37,64,.06)', fontSize: 12, letterSpacing: '.04em', color: 'rgba(10,37,64,.75)', fontFamily: 'Inter, sans-serif', marginBottom: 28 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22A06B', boxShadow: '0 0 0 4px rgba(34,160,107,.15)' }} />
            Booking jobs for May — 2 weeks out
          </div>
          <h1 style={{
            fontFamily: 'Fraunces, serif', fontWeight: 400,
            fontSize: 'clamp(48px, 5.8vw, 84px)', lineHeight: .98, letterSpacing: '-.025em',
            color: '#0A2540', margin: 0,
          }}>
            <WordStagger text="A painting quote" delay={100} />
            <br />
            <span style={{ fontStyle: 'italic', fontWeight: 300 }}>
              <WordStagger text="in sixty seconds." delay={420} />
            </span><br />
            <span style={{ color: accent, display: 'inline-block' }}>
              <WordStagger text="Not " delay={820} />
              <Rotator items={['five days.', 'a week of silence.', 'three follow-up calls.', 'a guess.']} interval={2800} render={(t) => <span>{t}</span>} />
            </span>
          </h1>
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.55,
            color: 'rgba(10,37,64,.72)', maxWidth: 520, marginTop: 28, marginBottom: 36,
          }}>
            McLaren has painted houses across Northern Virginia for twenty years.
            Same licensed crew. No subcontractors. Now with real pricing, on screen,
            before you pick up the phone.
          </p>
          <div style={{ display: 'flex', gap: 12, marginBottom: 40 }}>
            <button onClick={() => onNav('quote')} style={{
              background: '#0A2540', color: '#fff', border: 0,
              padding: '16px 26px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', borderRadius: 999,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              Start instant quote <Icon name="arrow" size={16} />
            </button>
            <button onClick={() => onNav('portfolio')} style={{
              background: 'transparent', color: '#0A2540', border: '1px solid rgba(10,37,64,.2)',
              padding: '16px 26px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', borderRadius: 999,
            }}>
              See our work
            </button>
          </div>
          <div style={{
            display: 'flex', gap: 28, paddingTop: 24,
            borderTop: '1px solid rgba(10,37,64,.1)',
            fontFamily: 'Inter, sans-serif',
          }}>
            {[
              { v: 20, suffix: '', label: 'years in DMV' },
              { v: 1400, suffix: '+', label: 'homes painted', format: (n) => n.toLocaleString() },
              { v: 4.9, suffix: '', label: 'Google rating', decimals: 1 },
              { v: 'W-2', label: 'employees, no subs' },
            ].map((s) => (
              <div key={s.label}>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 28, color: '#0A2540', fontWeight: 400, letterSpacing: '-.02em' }}>
                  {typeof s.v === 'number'
                    ? <CountUp value={s.v} decimals={s.decimals || 0} suffix={s.suffix || ''} format={s.format} />
                    : s.v}
                </div>
                <div style={{ fontSize: 12, color: 'rgba(10,37,64,.55)', marginTop: 2, letterSpacing: '.02em' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: photo + floating quote teaser */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Photo src="/img/portrait-roller.png" alt="McLaren crew lead on the job" ratio="4/5" style={{ borderRadius: 20 }}
            tag="ON THE JOB · VIENNA, VA"
          />
          <div style={{ position: 'absolute', bottom: -40, left: -40, right: 40, zIndex: 2 }}>
            <InlineQuoteTeaser accent={accent} onNav={onNav} />
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroTypeLed({ accent, onNav }) {
  return (
    <section style={{
      padding: '80px 40px 72px',
      background: '#FAF9F4',
      position: 'relative', overflow: 'hidden',
    }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', marginBottom: 24 }}>
          Est. 2005 · Reston, Virginia
        </div>
        <h1 style={{
          fontFamily: 'Fraunces, serif', fontWeight: 300,
          fontSize: 'clamp(64px, 9vw, 148px)', lineHeight: .92, letterSpacing: '-.03em',
          color: '#0A2540', margin: 0, maxWidth: 1200,
        }}>
          Painting,<br />
          done <span style={{ fontStyle: 'italic', color: accent }}>right.</span><br />
          On time.
        </h1>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 60, marginTop: 56, alignItems: 'end' }}>
          <p style={{ fontFamily: 'Fraunces, serif', fontSize: 26, lineHeight: 1.35, color: 'rgba(10,37,64,.8)', fontWeight: 300, maxWidth: 560 }}>
            The #1 complaint about painters is that they ghost, drag the job,
            or hand it to a subcontractor. We built McLaren to be the opposite of that.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
            <button onClick={() => onNav('quote')} style={{
              background: accent, color: '#fff', border: 0,
              padding: '18px 28px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', borderRadius: 2,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              Get your instant quote <Icon name="arrow" size={16} />
            </button>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(10,37,64,.55)' }}>
              Real range, on screen, in 60 seconds
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroImageLed({ accent, onNav }) {
  return (
    <section style={{ background: '#0A2540', color: '#FAFAFA', position: 'relative', overflow: 'hidden' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 40px 80px', display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 60, alignItems: 'end' }}>
        <div style={{ paddingBottom: 80 }}>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(250,250,250,.55)', marginBottom: 28 }}>
            Northern Virginia · Est. 2005
          </div>
          <h1 style={{
            fontFamily: 'Fraunces, serif', fontWeight: 300,
            fontSize: 'clamp(52px, 6.5vw, 92px)', lineHeight: .98, letterSpacing: '-.025em',
            margin: 0,
          }}>
            The painters<br />
            your neighbors <span style={{ fontStyle: 'italic', color: accent }}>already<br/>recommend.</span>
          </h1>
          <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 17, lineHeight: 1.55, color: 'rgba(250,250,250,.72)', maxWidth: 520, marginTop: 28 }}>
            Twenty years, fourteen-hundred homes, one crew.
            Now with instant pricing and real-time job updates —
            the stuff every other painter in DMV forgot to build.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 36 }}>
            <button onClick={() => onNav('quote')} style={{
              background: accent, color: '#fff', border: 0,
              padding: '16px 24px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', borderRadius: 2,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              Start instant quote <Icon name="arrow" size={16} />
            </button>
            <a href="tel:7035872670" style={{
              background: 'transparent', color: '#FAFAFA', border: '1px solid rgba(250,250,250,.25)',
              padding: '16px 24px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', borderRadius: 2, textDecoration: 'none',
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <Icon name="phone" size={14} /> 703-587-2670
            </a>
          </div>
        </div>
        <div style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end' }}>
          <Photo src="/img/crew-three-exterior.png" alt="McLaren crew on exterior job" ratio="3/4" style={{ borderRadius: 16 }} label="Great Falls, VA · Exterior · 5 days" />
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Inline quote teaser (appears in hero + standalone)
// ─────────────────────────────────────────────────────────────────────────────

function InlineQuoteTeaser({ accent, onNav }) {
  const [job, setJob] = useState('interior');
  const [zip, setZip] = useState('');
  const jobs = [
    { id: 'interior', label: 'Interior', icon: 'home' },
    { id: 'exterior', label: 'Exterior', icon: 'brush' },
    { id: 'commercial', label: 'Commercial', icon: 'building' },
    { id: 'repair', label: 'Repair', icon: 'hammer' },
    { id: 'deck', label: 'Deck / Fence', icon: 'fence' },
  ];
  return (
    <div style={{
      background: '#fff', borderRadius: 4, padding: 28,
      boxShadow: '0 1px 0 rgba(10,37,64,.04), 0 24px 60px -20px rgba(10,37,64,.18), 0 0 0 1px rgba(10,37,64,.06)',
      fontFamily: 'Inter, sans-serif',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'rgba(10,37,64,.6)', letterSpacing: '.06em', textTransform: 'uppercase' }}>
          <Icon name="zap" size={12} color={accent} />
          Instant quote
        </div>
        <div style={{ fontSize: 11, color: 'rgba(10,37,64,.45)', fontFeatureSettings: '"tnum"' }}>
          Step 1 of 6
        </div>
      </div>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', marginTop: 14, letterSpacing: '-.01em' }}>
        What are we painting?
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, marginTop: 18 }}>
        {jobs.map((j) => (
          <button key={j.id} onClick={() => setJob(j.id)} style={{
            padding: '14px 8px', border: `1px solid ${job === j.id ? '#0A2540' : 'rgba(10,37,64,.12)'}`,
            background: job === j.id ? '#0A2540' : '#fff',
            color: job === j.id ? '#fff' : '#0A2540',
            borderRadius: 2, cursor: 'pointer', fontFamily: 'inherit',
            fontSize: 11, fontWeight: 500,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            transition: 'all .15s',
          }}>
            <Icon name={j.icon} size={18} stroke={1.3} />
            {j.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 18 }}>
        <label style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', fontWeight: 500 }}>
          Your zip code
        </label>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input value={zip} onChange={(e) => setZip(e.target.value)}
            placeholder="20191" maxLength={5}
            style={{
              flex: 1, padding: '12px 14px', border: '1px solid rgba(10,37,64,.15)',
              borderRadius: 2, fontSize: 15, fontFamily: 'inherit',
              outline: 'none', color: '#0A2540', letterSpacing: '.04em',
            }}
          />
          <button onClick={() => onNav('quote', { job, zip })} style={{
            background: accent, color: '#fff', border: 0,
            padding: '12px 20px', fontSize: 14, fontWeight: 500, cursor: 'pointer',
            fontFamily: 'inherit', borderRadius: 2,
            display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
          }}>
            Continue <Icon name="arrow" size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, marginTop: 20, paddingTop: 20, borderTop: '1px solid rgba(10,37,64,.08)', fontSize: 11, color: 'rgba(10,37,64,.55)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="clock" size={12} /> ~60 seconds</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="shield" size={12} /> No spam, no pressure</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="check" size={12} /> Real price range</span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Trust bar
// ─────────────────────────────────────────────────────────────────────────────

function TrustBar({ accent }) {
  const items = [
    { icon: 'badge', label: 'Licensed', detail: 'DPOR #2705179336' },
    { icon: 'shield', label: 'Insured', detail: 'Nationwide' },
    { icon: 'clock', label: '20 years', detail: 'Est. 2005' },
    { icon: 'pin', label: 'Reston, VA', detail: 'Local owner-operator' },
    { icon: 'star', label: '4.9 Google', detail: '287 reviews' },
    { icon: 'check', label: 'No subs', detail: 'W-2 crew only' },
  ];
  return (
    <section style={{
      background: '#0A2540', color: '#FAFAFA',
      padding: '20px 40px', borderTop: '1px solid rgba(255,255,255,.06)',
    }}>
      <div style={{
        maxWidth: 1280, margin: '0 auto',
        display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 24,
        fontFamily: 'Inter, sans-serif',
      }}>
        {items.map((i) => (
          <div key={i.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ color: accent, flexShrink: 0 }}>
              <Icon name={i.icon} size={22} stroke={1.3} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#FAFAFA', letterSpacing: '.01em' }}>{i.label}</div>
              <div style={{ fontSize: 11, color: 'rgba(250,250,250,.55)', marginTop: 1 }}>{i.detail}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// How it works
// ─────────────────────────────────────────────────────────────────────────────

function HowItWorks({ accent, onNav }) {
  const steps = [
    {
      n: '01',
      title: 'Quote in 60 seconds',
      body: 'Tell us what you’re painting. Get a real price range on screen — no forms to download, no follow-up calls to schedule the follow-up call.',
      time: '1 min',
      icon: 'zap',
    },
    {
      n: '02',
      title: 'We schedule a site visit',
      body: 'Rob or a crew lead stops by within 48 hours to walk the job and confirm the quote. Bring questions. Bring the neighbor who recommended us.',
      time: '48 hrs',
      icon: 'calendar',
    },
    {
      n: '03',
      title: 'Your job, tracked live',
      body: 'Every customer gets a private job page with the crew’s faces, the schedule, and a daily photo of progress. No guessing where we are.',
      time: 'Start to finish',
      icon: 'eye',
    },
  ];
  return (
    <section style={{ padding: '120px 40px', background: '#FAF9F4' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ maxWidth: 700, marginBottom: 72 }}>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, marginBottom: 16, fontWeight: 500 }}>
            How it works
          </div>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(36px, 4.5vw, 64px)', lineHeight: 1.02, letterSpacing: '-.02em', color: '#0A2540', margin: 0 }}>
            Three steps. <span style={{ fontStyle: 'italic' }}>No surprises.</span>
          </h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, background: 'rgba(10,37,64,.1)' }}>
          {steps.map((step) => (
            <div key={step.n} style={{ background: '#FAF9F4', padding: 40, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 40 }}>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 48, color: accent, fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1 }}>{step.n}</div>
                <div style={{ fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', padding: '4px 10px', border: '1px solid rgba(10,37,64,.15)', borderRadius: 999 }}>
                  {step.time}
                </div>
              </div>
              <h3 style={{ fontFamily: 'Fraunces, serif', fontSize: 26, color: '#0A2540', fontWeight: 400, letterSpacing: '-.01em', margin: 0, marginBottom: 14 }}>
                {step.title}
              </h3>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(10,37,64,.72)', margin: 0 }}>
                {step.body}
              </p>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 56 }}>
          <button onClick={() => onNav('quote')} style={{
            background: '#0A2540', color: '#fff', border: 0,
            padding: '16px 28px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
            fontFamily: 'Inter, sans-serif', borderRadius: 2,
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            Start my quote <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Portfolio strip
// ─────────────────────────────────────────────────────────────────────────────

const PORTFOLIO = [
  { src: 'img/projects/mclean-blue-after.jpg', before: 'img/projects/mclean-blue-before.jpg', after: 'img/projects/mclean-blue-after.jpg', pos: '50% 50%', city: 'McLean, VA', job: 'Living room repaint, slate blue', days: '2 days', price: '$3.4K – $4.1K', type: 'Interior' },
  { src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%', city: 'Great Falls, VA', job: 'Exterior + trim refresh', days: '5 days', price: '$18.4K – $22.1K', type: 'Exterior' },
  { src: 'img/projects/arl-ceiling-after.jpg', before: 'img/projects/arl-ceiling-before.jpg', after: 'img/projects/arl-ceiling-after.jpg', pos: '50% 50%', city: 'Arlington, VA', job: 'Ceiling patch + full repaint', days: '4 days', price: '$6.8K – $8.2K', type: 'Interior' },
  { src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%', city: 'Reston, VA', job: 'Full exterior, 4,200 sqft', days: '5 days', price: '$18.4K – $22.1K', type: 'Exterior' },
  { src: 'img/projects/vienna-bed-after.jpg', before: 'img/projects/vienna-bed-before.jpg', after: 'img/projects/vienna-bed-after.jpg', pos: '50% 50%', city: 'Vienna, VA', job: 'Interior bedroom + hallway', days: '3 days', price: '$4.1K – $5.2K', type: 'Interior' },
  { src: 'img/projects/herndon-feat-after.jpg', before: 'img/projects/herndon-feat-before.jpg', after: 'img/projects/herndon-feat-after.jpg', pos: '50% 50%', city: 'Herndon, VA', job: 'Feature wall, primary bedroom', days: '2 days', price: '$3.4K – $4.1K', type: 'Interior' },
];

function PortfolioStrip({ accent, onNav }) {
  return (
    <section style={{ padding: '120px 0', background: '#fff' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 40px 56px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 40 }}>
        <div>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, marginBottom: 16, fontWeight: 500 }}>
            Recent work
          </div>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(36px, 4.5vw, 56px)', lineHeight: 1.02, letterSpacing: '-.02em', color: '#0A2540', margin: 0, maxWidth: 720 }}>
            Six homes. Six <span style={{ fontStyle: 'italic' }}>before-and-afters.</span> One crew standard.
          </h2>
        </div>
        <button onClick={() => onNav('portfolio')} style={{
          background: 'transparent', border: '1px solid rgba(10,37,64,.2)',
          color: '#0A2540', padding: '12px 18px', cursor: 'pointer',
          fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 500, borderRadius: 2,
          display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
        }}>
          View all 248 projects <Icon name="arrow" size={14} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, padding: '0 40px', maxWidth: 1280, margin: '0 auto' }}>
        {PORTFOLIO.map((project, idx) => {
          const spans = [
            { col: 'span 5', ratio: '4/5' },
            { col: 'span 4', ratio: '4/5' },
            { col: 'span 3', ratio: '4/5' },
            { col: 'span 4', ratio: '1/1' },
            { col: 'span 4', ratio: '1/1' },
            { col: 'span 4', ratio: '1/1' },
          ][idx];
          return (
            <div key={idx} style={{ gridColumn: spans.col, cursor: 'pointer' }}>
              {project.before && project.after ? (
                <BeforeAfter srcA={project.before} srcB={project.after} ratio={spans.ratio} />
              ) : (
                <Photo src={project.src} objectPosition={project.pos} ratio={spans.ratio} label={`${project.city} · ${project.job}`} style={{ borderRadius: 14 }} />
              )}
              <div style={{ paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: 'Inter, sans-serif' }}>
                <div>
                  <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: accent, fontWeight: 500 }}>{project.type}</div>
                  <div style={{ fontSize: 15, color: '#0A2540', fontWeight: 500, marginTop: 2 }}>{project.city}</div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12, color: 'rgba(10,37,64,.6)' }}>
                  <div>{project.days}</div>
                  <div style={{ color: '#0A2540', fontWeight: 500, marginTop: 2 }}>{project.price}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Reviews
// ─────────────────────────────────────────────────────────────────────────────

const REVIEWS = [
  { name: 'Jennifer K.', city: 'McLean', rating: 5, days: '3 weeks ago',
    body: 'Quote came in at 11:42am. Rob showed up Thursday. Crew started Monday. Done by Friday. The thing nobody tells you: they put back every piece of furniture exactly where it was. Unreal.' },
  { name: 'David M.', city: 'Arlington', rating: 5, days: '1 month ago',
    body: 'Four painters, zero subcontractors, no surprise line items. I got three quotes — McLaren wasn’t the cheapest but they were the only one that walked the job with me first. Hired them.' },
  { name: 'Priya S.', city: 'Reston', rating: 5, days: '6 weeks ago',
    body: 'The live job-update page is genuinely delightful. I checked it every morning from my office. Photo of the progress, name of the lead on site that day. Other painters just… disappear for a week.' },
  { name: 'Thomas W.', city: 'Vienna', rating: 5, days: '2 months ago',
    body: '20-year-old cedar siding. I’d had two other companies tell me "it’s fine, just paint it." McLaren’s lead walked me through what actually needed to be replaced first. Saved me a repaint in 3 years.' },
];

function Reviews({ accent, onNav }) {
  return (
    <section style={{ padding: '120px 40px', background: '#0A2540', color: '#FAFAFA', position: 'relative', overflow: 'hidden' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60, alignItems: 'end', marginBottom: 64 }}>
          <div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, marginBottom: 16, fontWeight: 500 }}>
              Reviews
            </div>
            <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(36px, 4.5vw, 56px)', lineHeight: 1.02, letterSpacing: '-.02em', margin: 0 }}>
              287 five-star reviews. <span style={{ fontStyle: 'italic', color: accent }}>Zero paid ones.</span>
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, fontFamily: 'Inter, sans-serif' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '18px 20px', border: '1px solid rgba(255,255,255,.15)',
              borderRadius: 2,
            }}>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 40, lineHeight: 1, fontWeight: 300 }}>4.9</div>
              <div>
                <div style={{ display: 'flex', gap: 2, color: accent, marginBottom: 4 }}>
                  {[...Array(5)].map((_, i) => <Icon key={i} name="star" size={12} stroke={0} color={accent} />)}
                </div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,.6)' }}>Google · 287 reviews</div>
              </div>
            </div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,.55)', maxWidth: 220 }}>
              Pulled live from Google. Click any to read the full review on Google.
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
          {REVIEWS.map((r, i) => (
            <div key={i} style={{
              padding: 32, border: '1px solid rgba(255,255,255,.1)',
              background: 'rgba(255,255,255,.02)',
              fontFamily: 'Inter, sans-serif', borderRadius: 2,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div style={{ display: 'flex', gap: 2, color: accent }}>
                  {[...Array(r.rating)].map((_, i) => <Icon key={i} name="star" size={13} stroke={0} color={accent} />)}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', letterSpacing: '.02em' }}>
                  via Google · {r.days}
                </div>
              </div>
              <p style={{ fontFamily: 'Fraunces, serif', fontSize: 19, lineHeight: 1.45, fontWeight: 300, margin: 0, marginBottom: 20, color: 'rgba(250,250,250,.95)', letterSpacing: '-.005em' }}>
                “{r.body}”
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,.08)' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 500, color: '#FAFAFA' }}>
                  {r.name.split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{r.name}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', marginTop: 1 }}>{r.city}, VA</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Service area map
// ─────────────────────────────────────────────────────────────────────────────

// Geographic positions roughly matching NoVA layout.
// x, y are 0–100 percentages inside the map viewbox.
const CITIES = [
  { name: 'Reston',       zips: '20190–94', jobs: 412, x: 31, y: 44, hq: true,  lead: 'Rob Simpson + Carlos Mendez' },
  { name: 'Herndon',      zips: '20170–72', jobs: 108, x: 27, y: 32, lead: 'Carlos Mendez' },
  { name: 'Great Falls',  zips: '22066',    jobs:  94, x: 42, y: 28, lead: 'James Ortiz' },
  { name: 'McLean',       zips: '22101–03', jobs: 154, x: 55, y: 38, lead: 'James Ortiz' },
  { name: 'Tysons',       zips: '22102',    jobs:  38, x: 51, y: 46, lead: 'James Ortiz' },
  { name: 'Vienna',       zips: '22180–82', jobs: 127, x: 45, y: 52, lead: 'Carlos Mendez' },
  { name: 'Oakton',       zips: '22124',    jobs:  67, x: 39, y: 58, lead: 'Carlos Mendez' },
  { name: 'Fairfax',      zips: '22030–39', jobs: 198, x: 38, y: 68, lead: 'Luis Bravo' },
  { name: 'Falls Church', zips: '22041–46', jobs:  52, x: 62, y: 58, lead: 'Luis Bravo' },
  { name: 'Arlington',    zips: '22201–13', jobs: 176, x: 74, y: 56, lead: 'Luis Bravo' },
];

function ServiceArea({ accent, onNav }) {
  const [hovered, setHovered] = React.useState('Reston');
  const active = CITIES.find(c => c.name === hovered) || CITIES[0];
  const totalJobs = CITIES.reduce((s, c) => s + c.jobs, 0);

  return (
    <section style={{
      background: '#0A2540', color: '#FAFAFA', position: 'relative', overflow: 'hidden',
      paddingTop: 120,
    }}>
      {/* Faint topographic lines decoration */}
      <svg viewBox="0 0 1200 200" style={{ position: 'absolute', top: 0, left: 0, right: 0, width: '100%', height: 200, opacity: .06, pointerEvents: 'none' }}>
        {[0,1,2,3,4,5].map(i => (
          <path key={i} d={`M 0 ${40 + i * 20} Q 300 ${10 + i * 20} 600 ${35 + i * 20} T 1200 ${30 + i * 20}`}
                stroke="#FAFAFA" strokeWidth=".5" fill="none" />
        ))}
      </svg>

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 40px', position: 'relative' }}>

        {/* Header row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 40, alignItems: 'end', marginBottom: 72 }}>
          <div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, marginBottom: 20, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 28, height: 1, background: accent }} />
              Service area — Northern Virginia
            </div>
            <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(44px, 6vw, 88px)', lineHeight: .98, letterSpacing: '-.025em', margin: 0, maxWidth: 900 }}>
              Ten cities.<br />
              One <span style={{ fontStyle: 'italic', color: accent }}>forty-minute</span> radius<br />
              from our Reston shop.
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 48, fontFamily: 'Inter, sans-serif', paddingBottom: 8 }}>
            <Stat n={totalJobs.toLocaleString()} label="Homes painted" accent={accent} />
            <Stat n="40min" label="Max drive time" accent={accent} />
            <Stat n="20yr" label="In the DMV" accent={accent} />
          </div>
        </div>

        {/* Main map + sidebar */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 0, border: '1px solid rgba(255,255,255,.1)', borderRadius: 2, overflow: 'hidden', background: 'rgba(0,0,0,.15)' }}>

          {/* Map */}
          <NovaMap accent={accent} cities={CITIES} hovered={hovered} onHover={setHovered} onNav={onNav} />

          {/* Right sidebar: live detail card + city picker */}
          <div style={{ borderLeft: '1px solid rgba(255,255,255,.1)', display: 'flex', flexDirection: 'column', background: 'rgba(10,37,64,.6)' }}>

            {/* Active city card */}
            <div style={{ padding: 32, borderBottom: '1px solid rgba(255,255,255,.1)', minHeight: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, marginBottom: 16, fontWeight: 500 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: accent, boxShadow: `0 0 0 4px ${accent}33` }} />
                {active.hq ? 'Headquarters' : 'Active market'}
              </div>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 44, lineHeight: 1, fontWeight: 300, letterSpacing: '-.02em', marginBottom: 4 }}>
                {active.name}
              </div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(255,255,255,.55)', fontFeatureSettings: '"tnum"', marginBottom: 28 }}>
                VA · ZIP {active.zips}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 28, fontFamily: 'Inter, sans-serif' }}>
                <div>
                  <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, letterSpacing: '-.01em' }}>{active.jobs}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,.55)', textTransform: 'uppercase', letterSpacing: '.1em', marginTop: 2 }}>Homes painted</div>
                </div>
                <div>
                  <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, letterSpacing: '-.01em' }}>{active.hq ? '0 min' : Math.round(Math.hypot(active.x - 31, active.y - 44) * 1.2) + ' min'}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,.55)', textTransform: 'uppercase', letterSpacing: '.1em', marginTop: 2 }}>From HQ</div>
                </div>
              </div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(255,255,255,.55)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 6 }}>Crew lead</div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: '#FAFAFA', marginBottom: 24 }}>{active.lead}</div>
              <button onClick={() => onNav('city', active.name)} style={{
                width: '100%', padding: '14px 18px', border: `1px solid ${accent}`,
                background: 'transparent', color: accent, cursor: 'pointer',
                fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 500, letterSpacing: '.02em',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2,
              }}>
                See {active.name} projects <Icon name="arrow" size={14} color={accent} />
              </button>
            </div>

            {/* Compact city list */}
            <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 2, fontFamily: 'Inter, sans-serif', flex: 1 }}>
              {CITIES.map(c => {
                const isActive = c.name === hovered;
                return (
                  <button key={c.name}
                    onMouseEnter={() => setHovered(c.name)}
                    onClick={() => onNav('city', c.name)}
                    style={{
                      display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center',
                      padding: '8px 12px', background: isActive ? 'rgba(255,255,255,.06)' : 'transparent',
                      border: 0, color: '#FAFAFA', cursor: 'pointer', textAlign: 'left',
                      fontFamily: 'inherit', borderRadius: 2, transition: 'background .15s',
                    }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                      <span style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: c.hq ? accent : (isActive ? '#FAFAFA' : 'rgba(255,255,255,.3)'),
                        flexShrink: 0,
                      }} />
                      <span style={{ fontWeight: isActive ? 500 : 400 }}>{c.name}</span>
                      {c.hq && <span style={{ fontSize: 8, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>HQ</span>}
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', fontFeatureSettings: '"tnum"' }}>{c.jobs}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Expansion strip */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 32, alignItems: 'center',
          padding: '32px 0', marginTop: 40, borderTop: '1px solid rgba(255,255,255,.08)',
          fontFamily: 'Inter, sans-serif',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 300, fontStyle: 'italic', color: accent }}>Next</div>
            <div style={{ width: 28, height: 1, background: 'rgba(255,255,255,.3)' }} />
          </div>
          <div style={{ display: 'flex', gap: 40, fontSize: 13, color: 'rgba(255,255,255,.75)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>🍊</span>
              <div>
                <div style={{ color: '#FAFAFA', fontWeight: 500 }}>Orlando, FL</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)' }}>Q2 2026 · Taking waitlist</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>🌵</span>
              <div>
                <div style={{ color: '#FAFAFA', fontWeight: 500 }}>Phoenix, AZ</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)' }}>Q4 2026</div>
              </div>
            </div>
          </div>
          <button onClick={() => onNav('contact')} style={{
            background: 'transparent', border: '1px solid rgba(255,255,255,.25)', color: '#FAFAFA',
            padding: '12px 18px', fontSize: 12, fontWeight: 500, letterSpacing: '.04em',
            fontFamily: 'inherit', cursor: 'pointer', borderRadius: 2,
          }}>Join expansion waitlist →</button>
        </div>

      </div>

      {/* Bottom spacer so next section starts clean */}
      <div style={{ height: 80 }} />
    </section>
  );
}

function Stat({ n, label, accent }) {
  return (
    <div>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 42, fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1, color: '#FAFAFA' }}>{n}</div>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.12em', color: 'rgba(255,255,255,.55)', marginTop: 8, fontWeight: 500 }}>{label}</div>
    </div>
  );
}

function NovaMap({ accent, cities, hovered, onHover, onNav }) {
  // SVG viewBox in 0–100 coords, aspect 1.2 : 1
  const VB_W = 100, VB_H = 80;

  return (
    <div style={{ position: 'relative', background: '#0E2B4A', overflow: 'hidden', minHeight: 520 }}>

      {/* Gradient glow around HQ */}
      <div style={{
        position: 'absolute', left: '31%', top: '44%',
        width: 420, height: 420, transform: 'translate(-50%, -50%)',
        background: `radial-gradient(circle, ${accent}26 0%, transparent 60%)`,
        pointerEvents: 'none',
      }} />

      {/* Map SVG */}
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <defs>
          <pattern id="dotgrid" width="2.5" height="2.5" patternUnits="userSpaceOnUse">
            <circle cx="1.25" cy="1.25" r=".15" fill="rgba(255,255,255,.08)" />
          </pattern>
          <radialGradient id="haze" cx="31%" cy="44%" r="60%">
            <stop offset="0%" stopColor={accent} stopOpacity=".14" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width={VB_W} height={VB_H} fill="url(#dotgrid)" />
        <rect width={VB_W} height={VB_H} fill="url(#haze)" />

        {/* Potomac river — curving along the NE edge */}
        <path d="M 78 10 Q 72 20 80 32 Q 88 42 82 52 Q 76 62 86 72 L 100 80 L 100 10 Z"
              fill="rgba(120, 175, 200, .08)" />
        <path d="M 78 10 Q 72 20 80 32 Q 88 42 82 52 Q 76 62 86 72"
              stroke="rgba(120, 175, 200, .35)" strokeWidth=".25" fill="none" />

        {/* Beltway (I-495) — rough oval */}
        <ellipse cx="58" cy="55" rx="22" ry="14" stroke="rgba(255,255,255,.12)" strokeWidth=".35" fill="none" strokeDasharray=".8 .6" />
        {/* Route 7 / Toll road east-west */}
        <path d="M 18 42 Q 40 38 60 40 Q 72 42 88 36" stroke="rgba(255,255,255,.14)" strokeWidth=".35" fill="none" />
        {/* I-66 */}
        <path d="M 14 66 Q 35 60 55 64 Q 72 66 90 62" stroke="rgba(255,255,255,.14)" strokeWidth=".35" fill="none" />
        {/* Fairfax County Pkwy */}
        <path d="M 20 25 Q 28 45 36 72" stroke="rgba(255,255,255,.1)" strokeWidth=".3" fill="none" />

        {/* Service-area hull — soft organic polygon around all cities */}
        <path d="M 22 26 Q 14 40 18 58 Q 26 74 42 74 Q 62 78 78 66 Q 82 58 80 48 Q 78 32 62 24 Q 42 18 22 26 Z"
              fill={accent} fillOpacity=".05"
              stroke={accent} strokeOpacity=".35" strokeWidth=".25" strokeDasharray="1 .8" />

        {/* Road labels */}
        <text x="18" y="41" fill="rgba(255,255,255,.3)" fontSize="1.6" fontFamily="Inter, sans-serif" fontWeight="500" letterSpacing=".1">RT 7</text>
        <text x="14" y="65" fill="rgba(255,255,255,.3)" fontSize="1.6" fontFamily="Inter, sans-serif" fontWeight="500" letterSpacing=".1">I-66</text>
        <text x="80" y="54" fill="rgba(120, 175, 200, .5)" fontSize="1.6" fontFamily="Inter, sans-serif" fontWeight="500" fontStyle="italic">Potomac</text>

        {/* "DC" marker */}
        <circle cx="88" cy="58" r=".7" fill="rgba(255,255,255,.35)" />
        <text x="90" y="59" fill="rgba(255,255,255,.5)" fontSize="2" fontFamily="Inter, sans-serif" fontWeight="600">D.C.</text>

        {/* Drive-time rings from HQ */}
        {[12, 22, 32].map((r, i) => (
          <circle key={r} cx="31" cy="44" r={r}
                  stroke={accent} strokeOpacity={.18 - i * .04}
                  strokeWidth=".15" fill="none" strokeDasharray=".4 .6" />
        ))}
      </svg>

      {/* City pins */}
      {cities.map(c => {
        const isActive = c.name === hovered;
        return (
          <div key={c.name}
               onMouseEnter={() => onHover(c.name)}
               onClick={() => onNav('city', c.name)}
               style={{
                 position: 'absolute', left: `${c.x}%`, top: `${c.y}%`,
                 transform: 'translate(-50%, -50%)',
                 cursor: 'pointer', zIndex: isActive ? 5 : (c.hq ? 4 : 2),
               }}>
            {/* Pulse for active or HQ */}
            {(isActive || c.hq) && (
              <div style={{
                position: 'absolute', left: '50%', top: '50%',
                transform: 'translate(-50%, -50%)',
                width: c.hq ? 56 : 40, height: c.hq ? 56 : 40, borderRadius: '50%',
                background: accent, opacity: .18,
                animation: 'scanPulse 2.4s ease-out infinite',
                pointerEvents: 'none',
              }} />
            )}
            {/* Pin */}
            <div style={{
              position: 'relative',
              width: c.hq ? 18 : 10, height: c.hq ? 18 : 10,
              borderRadius: '50%',
              background: c.hq ? accent : (isActive ? '#FAFAFA' : 'rgba(255,255,255,.55)'),
              border: c.hq ? '2px solid #FAFAFA' : (isActive ? `2px solid ${accent}` : '1px solid rgba(255,255,255,.2)'),
              boxShadow: c.hq ? `0 0 0 4px ${accent}33, 0 4px 12px rgba(0,0,0,.4)` : '0 2px 6px rgba(0,0,0,.3)',
              transition: 'all .2s',
            }} />
            {/* Label */}
            <div style={{
              position: 'absolute', top: c.hq ? 24 : 16, left: '50%',
              transform: 'translateX(-50%)', whiteSpace: 'nowrap',
              fontFamily: 'Inter, sans-serif',
              fontSize: c.hq ? 12 : 10,
              fontWeight: c.hq || isActive ? 600 : 500,
              letterSpacing: '.02em',
              color: isActive || c.hq ? '#FAFAFA' : 'rgba(255,255,255,.7)',
              textShadow: '0 1px 4px rgba(0,0,0,.8)',
              pointerEvents: 'none',
            }}>
              {c.name}
              {c.hq && <span style={{ color: accent, marginLeft: 6, fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase' }}>HQ</span>}
            </div>
          </div>
        );
      })}

      {/* Overlay: top-left title chip */}
      <div style={{
        position: 'absolute', top: 20, left: 20, zIndex: 6,
        fontFamily: 'Inter, sans-serif', fontSize: 11,
        color: 'rgba(255,255,255,.55)', letterSpacing: '.14em', textTransform: 'uppercase',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ADE80', boxShadow: '0 0 8px #4ADE80' }} />
        Live — Crews out today: 3
      </div>

      {/* Overlay: bottom legend */}
      <div style={{
        position: 'absolute', bottom: 20, left: 20, zIndex: 6,
        display: 'flex', gap: 20, fontFamily: 'Inter, sans-serif', fontSize: 11,
        color: 'rgba(255,255,255,.55)',
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: accent, border: '1.5px solid #FAFAFA' }} /> HQ
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,.6)' }} /> City we serve
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 14, height: 1, background: accent, opacity: .5 }} /> Drive-time ring
        </span>
      </div>

      {/* Overlay: bottom-right coord readout (subtle tech flair) */}
      <div style={{
        position: 'absolute', bottom: 20, right: 20, zIndex: 6,
        fontFamily: 'Inter, sans-serif', fontSize: 10,
        color: 'rgba(255,255,255,.35)', letterSpacing: '.08em',
        fontFeatureSettings: '"tnum"', textAlign: 'right',
      }}>
        38.9586° N, 77.3570° W<br />
        McLaren Painting — Reston shop
      </div>

      <style>{`
        @keyframes scanPulse {
          0%   { transform: translate(-50%, -50%) scale(.6); opacity: .35; }
          80%  { transform: translate(-50%, -50%) scale(1.8); opacity: 0; }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Final CTA
// ─────────────────────────────────────────────────────────────────────────────

function FinalCTA({ accent, onNav }) {
  return (
    <section style={{
      padding: '120px 40px',
      background: `
        radial-gradient(ellipse at 70% 20%, rgba(230,126,34,.08), transparent 60%),
        #FAF9F4
      `,
      borderTop: '1px solid rgba(10,37,64,.08)',
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, letterSpacing: '.18em', textTransform: 'uppercase', color: accent, marginBottom: 20, fontWeight: 500 }}>
          Let’s get you a quote
        </div>
        <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(40px, 5.5vw, 80px)', lineHeight: 1, letterSpacing: '-.025em', color: '#0A2540', margin: 0 }}>
          Painting, <span style={{ fontStyle: 'italic' }}>done right.</span><br />
          On time.
        </h2>
        <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.55, color: 'rgba(10,37,64,.7)', maxWidth: 580, margin: '28px auto 40px' }}>
          Get a real range in 60 seconds. We’ll text you within 24 hours to schedule a free on-site confirmation.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={() => onNav('quote')} style={{
            background: accent, color: '#fff', border: 0,
            padding: '18px 28px', fontSize: 15, fontWeight: 500, cursor: 'pointer',
            fontFamily: 'Inter, sans-serif', borderRadius: 2,
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            Start instant quote <Icon name="arrow" size={16} />
          </button>
          <a href="tel:7035872670" style={{
            background: '#0A2540', color: '#fff',
            padding: '18px 28px', fontSize: 15, fontWeight: 500,
            fontFamily: 'Inter, sans-serif', borderRadius: 2, textDecoration: 'none',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <Icon name="phone" size={14} /> 703-587-2670
          </a>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Footer
// ─────────────────────────────────────────────────────────────────────────────

function Footer({ accent }) {
  const cols = [
    ['Services', ['Interior painting', 'Exterior painting', 'Commercial', 'Repair & carpentry', 'Deck & fence']],
    ['Service area', ['Reston', 'Fairfax', 'Arlington', 'McLean', 'Vienna', 'All cities']],
    ['Company', ['About the crew', 'Reviews', 'Portfolio', 'Blog', 'Careers']],
    ['Customers', ['Instant quote', 'Job portal login', 'Pay invoice', 'Warranty claim', 'Contact']],
  ];
  return (
    <footer style={{ background: '#0A2540', color: '#FAFAFA', padding: '80px 40px 40px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr repeat(4, 1fr)', gap: 60, paddingBottom: 56, borderBottom: '1px solid rgba(255,255,255,.1)' }}>
          <div>
            <div style={{ marginBottom: 24 }}>
              <img src="/img/logo-mclaren-transparent.png" alt="McLaren Painting & Design" style={{ height: 44, width: 'auto', display: 'block', filter: 'brightness(0) invert(1)' }} />
            </div>
            <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, lineHeight: 1.6, color: 'rgba(250,250,250,.6)', maxWidth: 300, margin: 0, marginBottom: 24 }}>
              Painting Northern Virginia since 2005. Licensed, insured, and run by a family that answers the phone.
            </p>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(250,250,250,.75)', lineHeight: 1.7 }}>
              <div>2478 Ridgehampton Court</div>
              <div>Reston, VA 20191</div>
              <div style={{ marginTop: 10 }}>
                <a href="tel:7035872670" style={{ color: '#FAFAFA', textDecoration: 'none', fontWeight: 500 }}>703-587-2670</a>
              </div>
              <div style={{ marginTop: 2 }}>
                <a href="mailto:hello@mclarenpainting.com" style={{ color: 'rgba(250,250,250,.75)', textDecoration: 'none' }}>hello@mclarenpainting.com</a>
              </div>
            </div>
          </div>
          {cols.map(([title, items]) => (
            <div key={title}>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.15em', textTransform: 'uppercase', color: accent, marginBottom: 18, fontWeight: 500 }}>
                {title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontFamily: 'Inter, sans-serif', fontSize: 13 }}>
                {items.map((it) => (
                  <a key={it} href="#" style={{ color: 'rgba(250,250,250,.7)', textDecoration: 'none' }}>{it}</a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{
          paddingTop: 32,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16,
          fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(250,250,250,.5)',
        }}>
          <div style={{ display: 'flex', gap: 24 }}>
            <span>© 2026 McLaren Painting & Design, LLC</span>
            <span>DPOR #2705179336</span>
            <span>SCC #S3762210</span>
            <span>Insured via Nationwide</span>
          </div>
          <div style={{ display: 'flex', gap: 20 }}>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Privacy</a>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Terms</a>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Warranty</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Homepage assembly
// ─────────────────────────────────────────────────────────────────────────────

function Homepage({ heroVariant, accent, onNav }) {
  const sectionProps = { accent, onNav };
  return (
    <>
      <Hero variant={heroVariant} {...sectionProps} />
      <TrustBar accent={accent} />
      <div style={{ background: '#0A2540', color: '#FAFAFA', padding: '18px 0', borderTop: '1px solid rgba(255,255,255,.08)' }}>
        <Marquee
          accent={accent}
          speed={50}
          items={[
            'Painting, done right',
            'On time, every time',
            '20 years in Northern Virginia',
            'W-2 employees, zero subcontractors',
            'Licensed DPOR #2705179336',
            'Insured through Nationwide',
            '3-year workmanship warranty',
            'Real crew · real quotes · real dates',
          ]}
        />
      </div>
      <Reveal><HowItWorks {...sectionProps} /></Reveal>
      <Reveal><PortfolioStrip {...sectionProps} /></Reveal>
      <Reveal><Reviews {...sectionProps} /></Reveal>
      <Reveal><ServiceArea {...sectionProps} /></Reveal>
      <Reveal><FinalCTA {...sectionProps} /></Reveal>
    </>
  );
}


// ============================================================
// quote-tool.jsx
// ============================================================
// quote-tool.jsx — McLaren 6-step instant quote tool
// Pricing engine + stepper + result screen.


// ─────────────────────────────────────────────────────────────────────────────
// Pricing engine
// ─────────────────────────────────────────────────────────────────────────────

const WAGE_BY_ZIP_PREFIX = {
  '201': 62, '202': 64, '220': 64, '221': 66, '222': 60, // DMV
  '328': 48, '327': 48, '348': 50, // Orlando (future)
  '850': 52, '851': 52, '853': 52, // Phoenix (future)
};
const DEFAULT_WAGE = 60;
const ZIP_PREFIX_LEN = 3;

function wageForZip(zip) {
  if (!zip || zip.length < ZIP_PREFIX_LEN) return DEFAULT_WAGE;
  return WAGE_BY_ZIP_PREFIX[zip.slice(0, ZIP_PREFIX_LEN)] || DEFAULT_WAGE;
}

// Pricing constants — production rates (sqft or lin-ft per crew-hour) and
// per-unit hour budgets that turn scope into labor hours.
const SQFT_PER_HOUR_WALLS = 175;
const SQFT_PER_HOUR_CEILINGS = 115;
const LINFT_PER_HOUR_TRIM = 25;
const HOURS_PER_DOOR = 4;
const HOURS_PER_WINDOW = 2.3;
const COATS = 2;

// Prep is a fraction of wall sqft; better-condition walls need less prep.
// Threshold is `>=`, so non-integer slider values still bucket correctly.
const PREP_FACTOR_GOOD = 0.01;     // condition >= 4
const PREP_FACTOR_AVERAGE = 0.03;  // condition >= 3
const PREP_FACTOR_ROUGH = 0.06;    // condition <= 2

// Cost composition.
const MATERIALS_PER_SQFT = 0.35;
const OVERHEAD_RATE = 0.25; // applied to labor + materials
const PROFIT_RATE = 0.20;   // applied to labor + materials + overhead
const RANGE_SPREAD = 0.15;  // ± around the midpoint for low/high
const QUOTE_ROUND_STEP = 50;
const HOURS_PER_CREW_DAY = 24;

// Exterior add-on: assumed window count when "windows" is toggled on.
const ASSUMED_EXTERIOR_WINDOWS = 18;

function prepFactorFor(condition) {
  if (condition >= 4) return PREP_FACTOR_GOOD;
  if (condition >= 3) return PREP_FACTOR_AVERAGE;
  return PREP_FACTOR_ROUGH;
}

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

function estimateQuote({ job, rooms, surfaces, addOns, condition, wageRate }) {
  // Very rough scope inference — this is a v1 pricing module per the brief.
  let wall_sqft = 0;
  let ceiling_sqft = 0;
  let trim_ft = 0;
  let door_count = 0;
  let window_count = 0;

  if (job === 'interior') {
    rooms.forEach((r) => {
      wall_sqft += r.wallSqft;
      if (addOns.ceilings) ceiling_sqft += r.ceilingSqft;
      if (addOns.trim) trim_ft += r.trimFt;
      if (addOns.doors) door_count += r.doors;
    });
  } else if (job === 'exterior') {
    surfaces.forEach((s) => {
      wall_sqft += s.sqft;
      trim_ft += s.trimFt || 0;
    });
    window_count = addOns.windows ? ASSUMED_EXTERIOR_WINDOWS : 0;
  } else if (job === 'commercial') {
    wall_sqft = 8000; // placeholder until on-site walkthrough
  } else if (job === 'deck') {
    wall_sqft = 600;
  } else if (job === 'repair') {
    wall_sqft = 300;
  }

  const walls_hours = (wall_sqft / SQFT_PER_HOUR_WALLS) * COATS;
  const ceiling_hours = (ceiling_sqft / SQFT_PER_HOUR_CEILINGS) * COATS;
  const trim_hours = trim_ft / LINFT_PER_HOUR_TRIM;
  const door_hours = door_count * HOURS_PER_DOOR;
  const window_hours = window_count * HOURS_PER_WINDOW;
  const prep_hours = wall_sqft * prepFactorFor(condition);

  const total_hours = walls_hours + ceiling_hours + trim_hours + door_hours + window_hours + prep_hours;
  const labor_cost = total_hours * wageRate;
  const materials = wall_sqft * MATERIALS_PER_SQFT;
  const overhead = (labor_cost + materials) * OVERHEAD_RATE;
  const profit = (labor_cost + materials + overhead) * PROFIT_RATE;
  const total = labor_cost + materials + overhead + profit;

  return {
    low: roundTo(total * (1 - RANGE_SPREAD), QUOTE_ROUND_STEP),
    high: roundTo(total * (1 + RANGE_SPREAD), QUOTE_ROUND_STEP),
    mid: roundTo(total, QUOTE_ROUND_STEP),
    hours: Math.round(total_hours),
    days: Math.max(1, Math.ceil(total_hours / HOURS_PER_CREW_DAY)),
    breakdown: {
      labor: Math.round(labor_cost),
      materials: Math.round(materials),
      overhead: Math.round(overhead),
      profit: Math.round(profit),
      prep_hours: Math.round(prep_hours),
      walls_hours: Math.round(walls_hours),
    },
    wall_sqft,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Room / surface presets
// ─────────────────────────────────────────────────────────────────────────────

const ROOM_PRESETS = [
  { id: 'living', label: 'Living room', wallSqft: 520, ceilingSqft: 260, trimFt: 80, doors: 2, icon: '🛋' },
  { id: 'primary', label: 'Primary bedroom', wallSqft: 440, ceilingSqft: 220, trimFt: 70, doors: 2, icon: '🛏' },
  { id: 'bedroom', label: 'Bedroom', wallSqft: 360, ceilingSqft: 180, trimFt: 60, doors: 2, icon: '🛌' },
  { id: 'kitchen', label: 'Kitchen', wallSqft: 380, ceilingSqft: 180, trimFt: 55, doors: 2, icon: '🍳' },
  { id: 'dining', label: 'Dining room', wallSqft: 400, ceilingSqft: 200, trimFt: 70, doors: 1, icon: '🍽' },
  { id: 'bath', label: 'Bathroom', wallSqft: 220, ceilingSqft: 80, trimFt: 40, doors: 1, icon: '🛁' },
  { id: 'hallway', label: 'Hallway / stairs', wallSqft: 500, ceilingSqft: 150, trimFt: 120, doors: 3, icon: '🚪' },
  { id: 'office', label: 'Office / den', wallSqft: 320, ceilingSqft: 160, trimFt: 55, doors: 1, icon: '💼' },
];

const SURFACE_PRESETS = [
  { id: 'siding', label: 'Main siding', sqft: 2400, trimFt: 0 },
  { id: 'trim', label: 'Trim & fascia', sqft: 0, trimFt: 480 },
  { id: 'soffit', label: 'Soffits & eaves', sqft: 420, trimFt: 0 },
  { id: 'shutters', label: 'Shutters', sqft: 180, trimFt: 0 },
  { id: 'garage', label: 'Garage doors', sqft: 320, trimFt: 0 },
  { id: 'porch', label: 'Porch / columns', sqft: 280, trimFt: 60 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Shared controls
// ─────────────────────────────────────────────────────────────────────────────

function StepHeader({ step, total, title, eyebrow, accent }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, fontFamily: 'Inter, sans-serif', fontSize: 12 }}>
        <div style={{ letterSpacing: '.12em', textTransform: 'uppercase', color: accent, fontWeight: 500 }}>
          {eyebrow}
        </div>
        <div style={{ color: 'rgba(10,37,64,.5)', fontFeatureSettings: '"tnum"' }}>
          Step {step} of {total}
        </div>
      </div>
      <div style={{ height: 2, background: 'rgba(10,37,64,.08)', borderRadius: 1, overflow: 'hidden', marginBottom: 28 }}>
        <div style={{ height: '100%', width: `${(step / total) * 100}%`, background: accent, transition: 'width .35s cubic-bezier(.4,0,.2,1)' }} />
      </div>
      <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(32px, 3.6vw, 48px)', lineHeight: 1.05, letterSpacing: '-.02em', color: '#0A2540', margin: 0 }}>
        {title}
      </h2>
    </div>
  );
}

function StepFooter({ step, total, onBack, onNext, canAdvance, accent, nextLabel }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      marginTop: 48, paddingTop: 28, borderTop: '1px solid rgba(10,37,64,.08)',
      fontFamily: 'Inter, sans-serif',
    }}>
      <button onClick={onBack} disabled={step === 1} style={{
        background: 'transparent', border: 0, cursor: step === 1 ? 'default' : 'pointer',
        color: step === 1 ? 'rgba(10,37,64,.25)' : 'rgba(10,37,64,.65)',
        fontFamily: 'inherit', fontSize: 14, fontWeight: 500,
        display: 'flex', alignItems: 'center', gap: 8, padding: 0,
      }}>
        <Icon name="chevronL" size={16} /> Back
      </button>
      <div style={{ fontSize: 12, color: 'rgba(10,37,64,.45)' }}>
        {step < total ? 'Your progress auto-saves' : ''}
      </div>
      <button onClick={onNext} disabled={!canAdvance} style={{
        background: canAdvance ? accent : 'rgba(10,37,64,.12)',
        color: canAdvance ? '#fff' : 'rgba(10,37,64,.35)',
        border: 0, padding: '14px 24px',
        fontFamily: 'inherit', fontSize: 14, fontWeight: 500,
        cursor: canAdvance ? 'pointer' : 'default',
        display: 'flex', alignItems: 'center', gap: 10, borderRadius: 2,
      }}>
        {nextLabel || 'Continue'} <Icon name="arrow" size={15} />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Steps
// ─────────────────────────────────────────────────────────────────────────────

function Step1JobType({ value, onChange, accent }) {
  const jobs = [
    { id: 'interior', label: 'Interior painting', body: 'Rooms, ceilings, trim, doors', icon: 'home', avg: '$4K – $18K' },
    { id: 'exterior', label: 'Exterior painting', body: 'Siding, trim, soffits, shutters', icon: 'brush', avg: '$8K – $28K' },
    { id: 'commercial', label: 'Commercial', body: 'Offices, retail, medical, HOAs', icon: 'building', avg: 'Custom' },
    { id: 'deck', label: 'Deck or fence', body: 'Stain, seal, paint, restore', icon: 'fence', avg: '$2K – $8K' },
    { id: 'repair', label: 'Drywall / repair', body: 'Patching, carpentry, prep', icon: 'hammer', avg: '$500 – $4K' },
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
      {jobs.map((j) => (
        <button key={j.id} onClick={() => onChange(j.id)} style={{
          padding: '24px 24px', textAlign: 'left', cursor: 'pointer',
          background: value === j.id ? 'rgba(10,37,64,.03)' : '#fff',
          border: `1.5px solid ${value === j.id ? accent : 'rgba(10,37,64,.1)'}`,
          borderRadius: 2, fontFamily: 'Inter, sans-serif',
          display: 'flex', gap: 18, alignItems: 'flex-start',
          position: 'relative', transition: 'all .15s',
        }}>
          <div style={{
            width: 44, height: 44, borderRadius: 2, flexShrink: 0,
            background: value === j.id ? accent : 'rgba(10,37,64,.05)',
            color: value === j.id ? '#fff' : '#0A2540',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon name={j.icon} size={22} stroke={1.3} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 20, color: '#0A2540', fontWeight: 400, letterSpacing: '-.01em' }}>{j.label}</div>
              <div style={{ fontSize: 11, color: 'rgba(10,37,64,.55)', fontFeatureSettings: '"tnum"' }}>{j.avg}</div>
            </div>
            <div style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', marginTop: 4 }}>{j.body}</div>
          </div>
          {value === j.id && (
            <div style={{ position: 'absolute', top: 12, right: 12, color: accent }}>
              <Icon name="check" size={16} stroke={2.5} />
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

function Step2Address({ address, onChange, accent }) {
  const suggestions = [
    { street: '1218 Lawyers Rd', city: 'Reston, VA 20190', sqft: '3,140 sq ft · 4 BR' },
    { street: '1218 Lawyers Court', city: 'Reston, VA 20191', sqft: '2,880 sq ft · 4 BR' },
    { street: '1218 Lawyers Lane', city: 'Vienna, VA 22180', sqft: '3,620 sq ft · 5 BR' },
  ];
  const [focused, setFocused] = useState(false);
  return (
    <div>
      <label style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(10,37,64,.65)', fontWeight: 500 }}>
        Property address
      </label>
      <div style={{ position: 'relative', marginTop: 10 }}>
        <input
          value={address.street || ''}
          onChange={(e) => onChange({ ...address, street: e.target.value })}
          onFocus={() => setFocused(true)}
          placeholder="Start typing your address…"
          style={{
            width: '100%', padding: '18px 20px', fontSize: 16,
            border: `1.5px solid ${focused ? accent : 'rgba(10,37,64,.12)'}`,
            borderRadius: 2, fontFamily: 'Inter, sans-serif',
            color: '#0A2540', outline: 'none', background: '#fff',
          }}
        />
        {focused && address.street && address.street.length > 2 && !address.selected && (
          <div style={{
            position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
            background: '#fff', border: '1px solid rgba(10,37,64,.1)',
            boxShadow: '0 16px 40px -12px rgba(10,37,64,.18)', borderRadius: 2,
            zIndex: 10, overflow: 'hidden',
          }}>
            {suggestions.map((s, i) => (
              <button key={i} onMouseDown={(e) => { e.preventDefault(); onChange({ ...address, street: s.street, city: s.city, sqft: s.sqft, selected: true }); setFocused(false); }} style={{
                width: '100%', padding: '14px 20px', textAlign: 'left', cursor: 'pointer',
                background: 'transparent', border: 0, borderTop: i === 0 ? 0 : '1px solid rgba(10,37,64,.06)',
                fontFamily: 'Inter, sans-serif', display: 'flex', gap: 14, alignItems: 'center',
              }}>
                <Icon name="mapPin" size={16} color="rgba(10,37,64,.45)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, color: '#0A2540', fontWeight: 500 }}>{s.street}</div>
                  <div style={{ fontSize: 12, color: 'rgba(10,37,64,.55)', marginTop: 2 }}>{s.city}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {address.selected && (
        <div style={{
          marginTop: 20, padding: 20, background: 'rgba(10,37,64,.03)',
          border: '1px solid rgba(10,37,64,.08)', borderRadius: 2,
          fontFamily: 'Inter, sans-serif',
        }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            <PaintSwatch tone="stone" ratio="4/3" style={{ width: 120, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: accent, fontWeight: 500, marginBottom: 6 }}>
                Pulled from public records
              </div>
              <div style={{ fontSize: 15, color: '#0A2540', fontWeight: 500 }}>{address.street}</div>
              <div style={{ fontSize: 13, color: 'rgba(10,37,64,.6)', marginTop: 2 }}>{address.city}</div>
              <div style={{ fontSize: 13, color: 'rgba(10,37,64,.75)', marginTop: 8 }}>{address.sqft}</div>
            </div>
            <button onClick={() => onChange({ selected: false })} style={{
              background: 'transparent', border: 0, fontSize: 12, color: 'rgba(10,37,64,.55)',
              cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit',
            }}>Change</button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 18, padding: '12px 16px', background: 'rgba(230,126,34,.06)', border: `1px solid rgba(230,126,34,.18)`, borderRadius: 2, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ color: accent, flexShrink: 0, marginTop: 1 }}>
          <Icon name="sparkle" size={14} />
        </div>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(10,37,64,.75)', lineHeight: 1.5 }}>
          We use your address to pull square footage from public records. This is only used to estimate your quote — we won't send anyone to your home until you tell us to.
        </div>
      </div>
    </div>
  );
}

// Scale a room preset by a count so its sqft/lin-ft/door totals reflect the
// number of rooms of that type in the project.
function scaleRoom(preset, count) {
  return {
    ...preset,
    count,
    wallSqft: preset.wallSqft * count,
    ceilingSqft: preset.ceilingSqft * count,
    trimFt: preset.trimFt * count,
    doors: preset.doors * count,
  };
}

// Square checkbox-style toggle button used for Step 3 add-ons.
function AddOnToggle({ label, on, onClick, accent, padding = '14px 14px', fontSize = 13 }) {
  return (
    <button onClick={onClick} style={{
      padding, cursor: 'pointer',
      background: on ? 'rgba(10,37,64,.03)' : '#fff',
      border: `1.5px solid ${on ? accent : 'rgba(10,37,64,.1)'}`,
      borderRadius: 2, fontFamily: 'inherit',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      fontSize, color: '#0A2540', fontWeight: 500,
    }}>
      {label}
      <div style={{
        width: 18, height: 18, borderRadius: 2,
        border: `1.5px solid ${on ? accent : 'rgba(10,37,64,.2)'}`,
        background: on ? accent : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
      }}>
        {on && <Icon name="check" size={11} stroke={3} />}
      </div>
    </button>
  );
}

function Step3Scope({ job, scope, onChange, accent }) {
  const toggleAddOn = (key) => onChange({ ...scope, addOns: { ...scope.addOns, [key]: !scope.addOns[key] } });

  if (job === 'interior') {
    const setRoomCount = (preset, count) => onChange({
      ...scope,
      rooms: scope.rooms.map((sr) => sr.id === preset.id ? scaleRoom(preset, count) : sr),
    });
    const toggleRoom = (preset) => {
      const exists = scope.rooms.some((sr) => sr.id === preset.id);
      onChange({
        ...scope,
        rooms: exists
          ? scope.rooms.filter((sr) => sr.id !== preset.id)
          : [...scope.rooms, scaleRoom(preset, 1)],
      });
    };
    const stepperBtn = { width: 22, height: 22, border: '1px solid rgba(10,37,64,.2)', background: '#fff', cursor: 'pointer', borderRadius: 2, color: '#0A2540', fontSize: 14, lineHeight: 1 };

    return (
      <div>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(10,37,64,.7)', marginBottom: 20 }}>
          Tap every room we'll be painting. You can adjust counts after.
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {ROOM_PRESETS.map((r) => {
            const active = scope.rooms.some((sr) => sr.id === r.id);
            const count = scope.rooms.find((sr) => sr.id === r.id)?.count || 0;
            return (
              <div key={r.id} onClick={() => toggleRoom(r)} style={{
                padding: '18px 14px', cursor: 'pointer',
                background: active ? 'rgba(10,37,64,.03)' : '#fff',
                border: `1.5px solid ${active ? accent : 'rgba(10,37,64,.1)'}`,
                borderRadius: 2, fontFamily: 'Inter, sans-serif', position: 'relative',
              }}>
                <div style={{ fontSize: 28, marginBottom: 10 }}>{r.icon}</div>
                <div style={{ fontSize: 13, color: '#0A2540', fontWeight: 500 }}>{r.label}</div>
                {active && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }} onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => setRoomCount(r, Math.max(1, count - 1))} style={stepperBtn}>–</button>
                    <div style={{ fontSize: 13, fontWeight: 500, color: '#0A2540', minWidth: 16, textAlign: 'center' }}>{count}</div>
                    <button onClick={() => setRoomCount(r, count + 1)} style={stepperBtn}>+</button>
                  </div>
                )}
                {active && (
                  <div style={{ position: 'absolute', top: 10, right: 10, width: 18, height: 18, borderRadius: '50%', background: accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="check" size={11} stroke={3} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 32 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', marginBottom: 16, fontWeight: 400, letterSpacing: '-.01em' }}>
            Add specialty surfaces?
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, fontFamily: 'Inter, sans-serif' }}>
            {[
              ['ceilings', 'Ceilings'],
              ['trim', 'Trim & baseboard'],
              ['doors', 'Doors & frames'],
              ['cabinets', 'Cabinets (kitchen/bath)'],
            ].map(([key, label]) => (
              <AddOnToggle key={key} label={label} on={!!scope.addOns[key]} onClick={() => toggleAddOn(key)} accent={accent} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (job === 'exterior') {
    const toggleSurface = (surface) => {
      const on = scope.surfaces.some((ss) => ss.id === surface.id);
      onChange({
        ...scope,
        surfaces: on
          ? scope.surfaces.filter((ss) => ss.id !== surface.id)
          : [...scope.surfaces, surface],
      });
    };

    return (
      <div>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(10,37,64,.7)', marginBottom: 20 }}>
          Select every surface we're painting on the exterior.
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {SURFACE_PRESETS.map((s) => {
            const on = scope.surfaces.some((ss) => ss.id === s.id);
            return (
              <button key={s.id} onClick={() => toggleSurface(s)} style={{
                padding: '20px', cursor: 'pointer', textAlign: 'left',
                background: on ? 'rgba(10,37,64,.03)' : '#fff',
                border: `1.5px solid ${on ? accent : 'rgba(10,37,64,.1)'}`,
                borderRadius: 2, fontFamily: 'Inter, sans-serif',
              }}>
                <div style={{ fontSize: 15, color: '#0A2540', fontWeight: 500 }}>{s.label}</div>
                <div style={{ fontSize: 12, color: 'rgba(10,37,64,.55)', marginTop: 4 }}>
                  ~{s.sqft || s.trimFt} {s.sqft ? 'sq ft' : 'lin ft'}
                </div>
              </button>
            );
          })}
        </div>
        <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, fontFamily: 'Inter, sans-serif' }}>
          {[['windows', 'Window frames'], ['powerwash', 'Power wash first']].map(([key, label]) => (
            <AddOnToggle key={key} label={label} on={!!scope.addOns[key]} onClick={() => toggleAddOn(key)} accent={accent} padding="14px 16px" fontSize={14} />
          ))}
        </div>
      </div>
    );
  }

  // commercial / deck / repair — free-form notes for on-site follow-up.
  return (
    <div style={{ fontFamily: 'Inter, sans-serif' }}>
      <div style={{ fontSize: 14, color: 'rgba(10,37,64,.7)', marginBottom: 20 }}>
        Tell us a little more — we'll follow up to measure onsite.
      </div>
      <textarea
        value={scope.notes || ''}
        onChange={(e) => onChange({ ...scope, notes: e.target.value })}
        placeholder="e.g. '14,000 sq ft office suite, 4 floors, tenant improvement — needs evening/weekend schedule'"
        style={{
          width: '100%', minHeight: 160, padding: '18px 20px', fontSize: 15,
          border: '1.5px solid rgba(10,37,64,.12)', borderRadius: 2,
          fontFamily: 'Inter, sans-serif', resize: 'vertical', color: '#0A2540', outline: 'none',
        }}
      />
    </div>
  );
}

// Slot-keyed swatch tones for the photo upload placeholders.
const PHOTO_SLOT_TONES = ['stone', 'warm', 'sage', 'clay'];
const MAX_PHOTOS = PHOTO_SLOT_TONES.length;

const CONDITION_LABELS = ['Rough', 'Needs work', 'Average', 'Good', 'Pristine'];
const CONDITION_DESCS = [
  'Cracks, peeling paint, moisture damage, major repairs needed',
  'Patches, nail holes, some peeling — prep-heavy',
  'Normal wear, minor patching, standard prep',
  'Recent paint, minimal prep required',
  'New construction or almost-perfect walls',
];

function Step4Condition({ condition, photos, onConditionChange, onPhotosChange, onPhotoUploadBusyChange, accent }) {
  // Slider goes 1..5; convert to 0..1 for the gradient fill.
  const fillPct = ((condition - 1) / 4) * 100;
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [uploadError, setUploadError] = useState('');

  const removePhoto = (i) => {
    onPhotosChange(photos.filter((_, j) => j !== i));
    setUploadError('');
  };

  const uploadPhoto = async (i, file) => {
    if (!file) return;
    setUploadingSlot(i);
    setUploadError('');
    onPhotoUploadBusyChange?.(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/quote/photos', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'upload_failed');
      }

      const nextPhotos = [...photos];
      nextPhotos[i] = { ...json.photo, previewUrl: json.previewUrl };
      onPhotosChange(nextPhotos.filter(Boolean).slice(0, MAX_PHOTOS));
    } catch (e) {
      console.error('Photo upload failed', e);
      setUploadError('That photo did not upload. Try a JPEG, PNG, WebP, HEIC, or HEIF under 8MB.');
    } finally {
      setUploadingSlot(null);
      onPhotoUploadBusyChange?.(false);
    }
  };

  return (
    <div>
      <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(10,37,64,.7)', marginBottom: 28 }}>
        Prep is half the job. Be honest — a realistic condition gives you a tighter, fairer range.
      </div>

      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'Inter, sans-serif', fontSize: 11, color: 'rgba(10,37,64,.5)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: 10 }}>
          <span>Rough</span><span>Pristine</span>
        </div>
        <input type="range" min={1} max={5} value={condition} onChange={(e) => onConditionChange(Number(e.target.value))}
          style={{
            width: '100%', height: 6, appearance: 'none', WebkitAppearance: 'none',
            background: `linear-gradient(to right, ${accent} 0%, ${accent} ${fillPct}%, rgba(10,37,64,.1) ${fillPct}%, rgba(10,37,64,.1) 100%)`,
            borderRadius: 3, outline: 'none',
          }}
        />
        <style>{`
          input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 24px; height: 24px; border-radius: 50%; background: #fff; border: 2px solid ${accent}; box-shadow: 0 2px 8px rgba(10,37,64,.15); cursor: pointer; }
          input[type=range]::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; background: #fff; border: 2px solid ${accent}; box-shadow: 0 2px 8px rgba(10,37,64,.15); cursor: pointer; }
        `}</style>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'Inter, sans-serif', fontSize: 11, color: 'rgba(10,37,64,.4)', marginTop: 10, fontFeatureSettings: '"tnum"' }}>
          {[1, 2, 3, 4, 5].map((n) => {
            const selected = n === condition;
            return (
              <span key={n} style={{ color: selected ? accent : 'rgba(10,37,64,.4)', fontWeight: selected ? 600 : 400 }}>{n}</span>
            );
          })}
        </div>
      </div>

      <div style={{
        padding: '20px 24px', background: 'rgba(10,37,64,.03)', borderRadius: 2,
        borderLeft: `3px solid ${accent}`, fontFamily: 'Inter, sans-serif', marginBottom: 32,
      }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', fontWeight: 400, letterSpacing: '-.01em' }}>
          {CONDITION_LABELS[condition - 1]}
        </div>
        <div style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', marginTop: 4 }}>{CONDITION_DESCS[condition - 1]}</div>
      </div>

      <div>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(10,37,64,.65)', fontWeight: 500, marginBottom: 12 }}>
          Upload photos (optional — tightens the range)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${MAX_PHOTOS}, 1fr)`, gap: 10 }}>
          {PHOTO_SLOT_TONES.map((_, i) => {
            const photo = photos[i];
            const uploading = uploadingSlot === i;
            return (
              <label key={i} style={{
                padding: 0, cursor: uploading ? 'wait' : 'pointer', aspectRatio: '1',
                background: 'rgba(10,37,64,.03)',
                border: `1.5px dashed rgba(10,37,64,.2)`,
                borderRadius: 2, fontFamily: 'Inter, sans-serif',
                color: 'rgba(10,37,64,.55)', fontSize: 11,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
                gap: 6, overflow: 'hidden', position: 'relative',
              }}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  disabled={uploading}
                  onChange={(e) => uploadPhoto(i, e.target.files?.[0])}
                  style={{ display: 'none' }}
                />
                {photo ? (
                  <>
                    {photo.previewUrl ? (
                      <img src={photo.previewUrl} alt={`Uploaded project photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <PaintSwatch tone={PHOTO_SLOT_TONES[i]} ratio="1" style={{ width: '100%', height: '100%' }} />
                    )}
                    <button type="button" onClick={(e) => { e.preventDefault(); removePhoto(i); }} style={{
                      position: 'absolute', top: 6, right: 6, width: 22, height: 22,
                      border: '1px solid rgba(255,255,255,.75)', borderRadius: 999,
                      background: 'rgba(10,37,64,.75)', color: '#fff', cursor: 'pointer',
                      fontSize: 14, lineHeight: '18px',
                    }}>×</button>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 24 }}>{uploading ? '…' : '＋'}</div>
                    {uploading ? 'Uploading' : `Photo ${i + 1}`}
                  </>
                )}
              </label>
            );
          })}
        </div>
        {uploadError && (
          <div style={{ marginTop: 10, fontFamily: 'Inter, sans-serif', fontSize: 12, color: '#B42318' }}>
            {uploadError}
          </div>
        )}
      </div>
    </div>
  );
}

// Single label + text input row, used throughout Step 5.
function ContactField({ label, value, onChange, type = 'text', placeholder }) {
  return (
    <div>
      <label style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', fontWeight: 500 }}>{label}</label>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ width: '100%', marginTop: 8, padding: '14px 16px', fontSize: 15, border: '1.5px solid rgba(10,37,64,.12)', borderRadius: 2, outline: 'none', color: '#0A2540', fontFamily: 'inherit' }}
      />
    </div>
  );
}

const TIMING_WINDOWS = ['ASAP', 'Within 2 weeks', 'Within a month', '2–3 months out', 'Just exploring'];

function Step5Contact({ contact, onChange, accent }) {
  const setField = (key) => (val) => onChange({ ...contact, [key]: val });

  return (
    <div style={{ display: 'grid', gap: 16, fontFamily: 'Inter, sans-serif' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <ContactField label="First name" value={contact.firstName} onChange={setField('firstName')} />
        <ContactField label="Last name" value={contact.lastName} onChange={setField('lastName')} />
      </div>
      <ContactField label="Email" type="email" placeholder="you@email.com" value={contact.email} onChange={setField('email')} />
      <ContactField label="Phone (we'll text, not spam)" type="tel" placeholder="703-" value={contact.phone} onChange={setField('phone')} />
      <div>
        <label style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', fontWeight: 500, marginBottom: 10, display: 'block' }}>
          When do you want the work done?
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TIMING_WINDOWS.map((w) => {
            const selected = contact.window === w;
            return (
              <button key={w} onClick={() => onChange({ ...contact, window: w })} style={{
                padding: '10px 16px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 500,
                background: selected ? '#0A2540' : '#fff',
                color: selected ? '#fff' : '#0A2540',
                border: `1.5px solid ${selected ? '#0A2540' : 'rgba(10,37,64,.12)'}`,
                borderRadius: 2,
              }}>{w}</button>
            );
          })}
        </div>
      </div>
      <div style={{ marginTop: 8, padding: '14px 16px', background: 'rgba(10,37,64,.03)', borderRadius: 2, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ color: accent, flexShrink: 0, marginTop: 1 }}><Icon name="shield" size={14} /></div>
        <div style={{ fontSize: 12, color: 'rgba(10,37,64,.7)', lineHeight: 1.5 }}>
          Your contact info is only used by Rob and his team at McLaren — never sold, never shared. We'll text you within 24 hours with next steps.
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Result
// ─────────────────────────────────────────────────────────────────────────────

function ResultScreen({ quote, contact, scope, job, address, accent, onBack, onRestart }) {
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: 48, fontFamily: 'Inter, sans-serif' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 16px', background: 'rgba(34,160,107,.1)', borderRadius: 999, fontSize: 12, color: '#22A06B', fontWeight: 500, marginBottom: 20 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22A06B' }} />
          Quote saved · Reference #MCL-{Math.floor(Math.random() * 9000 + 1000)}
        </div>
        <h2 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(32px, 4vw, 48px)', lineHeight: 1.05, letterSpacing: '-.02em', color: '#0A2540', margin: 0 }}>
          Here's your range, {contact.firstName}.
        </h2>
      </div>

      <div style={{
        padding: '48px 40px', background: 'linear-gradient(180deg, #FAF9F4 0%, #F2EEE0 100%)',
        borderRadius: 2, textAlign: 'center', fontFamily: 'Inter, sans-serif',
        border: '1px solid rgba(10,37,64,.08)', position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -40, right: -40, width: 180, height: 180, borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}18, transparent 60%)`,
        }} />
        <div style={{ fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', marginBottom: 14, position: 'relative' }}>
          Estimated range
        </div>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(48px, 7vw, 92px)', lineHeight: 1, letterSpacing: '-.03em', color: '#0A2540', fontWeight: 300, position: 'relative' }}>
          ${quote.low.toLocaleString()} <span style={{ color: 'rgba(10,37,64,.4)', fontStyle: 'italic', fontSize: '.7em' }}>—</span> ${quote.high.toLocaleString()}
        </div>
        <div style={{ fontSize: 14, color: 'rgba(10,37,64,.65)', marginTop: 18, position: 'relative' }}>
          Roughly <b style={{ color: '#0A2540', fontWeight: 600 }}>{quote.days} days</b> of crew time ·
          Labor ~<b style={{ color: '#0A2540', fontWeight: 600 }}>${quote.breakdown.labor.toLocaleString()}</b>,
          materials ~<b style={{ color: '#0A2540', fontWeight: 600 }}>${quote.breakdown.materials.toLocaleString()}</b>
        </div>
      </div>

      <div style={{
        marginTop: 24, padding: '18px 24px', background: '#0A2540', color: '#FAFAFA', borderRadius: 2,
        fontFamily: 'Inter, sans-serif', display: 'flex', gap: 20, alignItems: 'center',
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: '50%', background: accent,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon name="send" size={18} color="#fff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 500 }}>We'll text {contact.firstName} within 24 hours.</div>
          <div style={{ fontSize: 13, color: 'rgba(250,250,250,.65)', marginTop: 2 }}>
            Rob or a crew lead will schedule a free on-site walkthrough to confirm this quote.
          </div>
        </div>
      </div>

      {/* Breakdown */}
      <div style={{ marginTop: 40, fontFamily: 'Inter, sans-serif' }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', fontWeight: 400, marginBottom: 16, letterSpacing: '-.01em' }}>
          What's in that number
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: 'rgba(10,37,64,.08)', borderRadius: 2, overflow: 'hidden', border: '1px solid rgba(10,37,64,.08)' }}>
          {[
            ['Labor', `$${quote.breakdown.labor.toLocaleString()}`, `${quote.hours} hrs`],
            ['Materials', `$${quote.breakdown.materials.toLocaleString()}`, `${Math.round(quote.wall_sqft)} sqft`],
            ['Overhead', `$${quote.breakdown.overhead.toLocaleString()}`, 'Insurance, truck, dump'],
            ['Profit', `$${quote.breakdown.profit.toLocaleString()}`, '20% margin'],
          ].map(([l, v, d]) => (
            <div key={l} style={{ background: '#FAF9F4', padding: '18px 18px' }}>
              <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', fontWeight: 500 }}>{l}</div>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', fontWeight: 400, marginTop: 6, letterSpacing: '-.01em' }}>{v}</div>
              <div style={{ fontSize: 11, color: 'rgba(10,37,64,.55)', marginTop: 3 }}>{d}</div>
            </div>
          ))}
        </div>
        <div style={{
          marginTop: 14, fontSize: 12, color: 'rgba(10,37,64,.55)', lineHeight: 1.5,
          padding: '12px 16px', background: 'rgba(10,37,64,.025)', borderRadius: 2,
        }}>
          <b style={{ color: '#0A2540', fontWeight: 600 }}>This is an estimate.</b> Final price is confirmed in writing after a free on-site walkthrough. Range accounts for unknowns we can't see from here — moisture, rot, lead paint, that kind of thing.
        </div>
      </div>

      {/* Next steps */}
      <div style={{ marginTop: 48, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontFamily: 'Inter, sans-serif' }}>
        <button style={{
          padding: '18px 24px', background: accent, color: '#fff', border: 0,
          fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer', borderRadius: 2,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        }}>
          <Icon name="calendar" size={15} /> Schedule site walkthrough
        </button>
        <a href="tel:7035872670" style={{
          padding: '18px 24px', background: '#0A2540', color: '#fff', textDecoration: 'none',
          fontFamily: 'inherit', fontSize: 14, fontWeight: 500, borderRadius: 2,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        }}>
          <Icon name="phone" size={15} /> Call Rob: 703-587-2670
        </a>
      </div>

      <div style={{ marginTop: 24, textAlign: 'center', fontFamily: 'Inter, sans-serif' }}>
        <button onClick={onRestart} style={{ background: 'transparent', border: 0, color: 'rgba(10,37,64,.6)', fontSize: 13, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit' }}>
          Start over with a different job
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tool wrapper
// ─────────────────────────────────────────────────────────────────────────────

function QuoteTool({ initialJob, initialZip, accent, onNav }) {
  const [step, setStep] = useState(1);
  const [job, setJob] = useState(initialJob || 'interior');
  const [address, setAddress] = useState({ street: '', city: '', sqft: '', selected: false });
  const [scope, setScope] = useState({ rooms: [], surfaces: [], addOns: {}, notes: '' });
  const [condition, setCondition] = useState(3);
  const [photos, setPhotos] = useState([]);
  const [photoUploadBusy, setPhotoUploadBusy] = useState(false);
  const [contact, setContact] = useState({ firstName: '', lastName: '', email: '', phone: '', window: '' });

  const zip = (address.city && address.city.match(/\d{5}/)?.[0]) || initialZip || '20191';
  const wageRate = wageForZip(zip);
  const quote = useMemo(() => estimateQuote({ job, rooms: scope.rooms, surfaces: scope.surfaces, addOns: scope.addOns, condition, wageRate }), [job, scope, condition, wageRate]);

  // Step 3 (commercial/deck/repair) requires a usefully-long notes field
  // before we let the user advance.
  const MIN_NOTES_LENGTH = 10;
  const scopeIsValid =
    job === 'interior' ? scope.rooms.length > 0
    : job === 'exterior' ? scope.surfaces.length > 0
    : (scope.notes || '').length > MIN_NOTES_LENGTH;

  const canAdvance = {
    1: !!job,
    2: !!address.selected,
    3: scopeIsValid,
    4: !photoUploadBusy, // condition slider always has a value, photos optional
    5: !!(contact.firstName && contact.email && contact.phone),
  }[step];

  const totalSteps = 5; // result is step 6 conceptually

  const [submitState, setSubmitState] = useState({ loading: false, error: null });

  let scopeEyebrow = 'Project scope';
  if (job === 'interior') scopeEyebrow = 'Room selection';
  else if (job === 'exterior') scopeEyebrow = 'Surfaces';

  let nextLabel = 'Continue';
  if (step === 5) nextLabel = submitState.loading ? 'Sending…' : 'See my quote';

  // Submit to /api/quote when user finishes step 5 — then advance to result screen.
  const handleNext = async () => {
    if (step < 5) {
      setStep((s) => s + 1);
      return;
    }
    // Step 5 → submit, then step 6 (result)
    setSubmitState({ loading: true, error: null });
    try {
      const submittedPhotos = photos.map((photo) => {
        if (!photo || typeof photo !== 'object') return photo;
        const { previewUrl, ...storedPhoto } = photo;
        return storedPhoto;
      });
      const payload = {
        jobType: job,
        addressLine: address.street || undefined,
        city: address.city?.replace(/\s*\d{5}.*$/, '').trim() || undefined,
        zip: zip || undefined,
        sqft: address.sqft ? Number(address.sqft) || undefined : undefined,
        rooms: scope.rooms,
        surfaces: scope.surfaces,
        addOns: scope.addOns,
        condition,
        photos: submittedPhotos,
        firstName: contact.firstName,
        lastName: contact.lastName || undefined,
        email: contact.email,
        phone: contact.phone,
        preferredWindow: contact.window || undefined,
        quoteLow: quote.low,
        quoteMid: quote.mid,
        quoteHigh: quote.high,
        quoteHours: quote.hours,
        quoteDays: quote.days,
        notes: scope.notes || undefined,
        referer: typeof document !== 'undefined' ? document.referrer : undefined,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      };
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'submit_failed');
      }
      setSubmitState({ loading: false, error: null });
      setStep(6);
      if (typeof window !== 'undefined' && window.gtag) {
        window.gtag('event', 'quote_submitted', { lead_id: json.id, job_type: job });
      }
    } catch (e) {
      // Surface to the result screen anyway — we don't want to lose the lead UX
      console.error('Quote submit failed', e);
      setSubmitState({ loading: false, error: 'We received your estimate but had trouble notifying Rob. Please call 703-587-2670 directly if you do not hear back within the hour.' });
      setStep(6);
    }
  };

  return (
    <div style={{ background: '#FAF9F4', minHeight: '100vh' }}>
      <div style={{
        maxWidth: 760, margin: '0 auto', padding: '56px 40px 120px',
      }}>
        <button onClick={() => onNav('home')} style={{
          background: 'transparent', border: 0, cursor: 'pointer', fontFamily: 'Inter, sans-serif',
          fontSize: 13, color: 'rgba(10,37,64,.55)', display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 32, padding: 0,
        }}>
          <Icon name="chevronL" size={14} /> Back to home
        </button>

        <div style={{
          background: '#fff', padding: 48, borderRadius: 2,
          boxShadow: '0 1px 0 rgba(10,37,64,.04), 0 24px 60px -20px rgba(10,37,64,.14), 0 0 0 1px rgba(10,37,64,.06)',
        }}>
          {step === 6 ? (
            <ResultScreen quote={quote} contact={contact} scope={scope} job={job} address={address} accent={accent}
              onBack={() => setStep(5)} onRestart={() => { setStep(1); }}
            />
          ) : (
            <>
              {step === 1 && (
                <>
                  <StepHeader step={1} total={totalSteps} title="What are we painting?" eyebrow="Instant quote · in 60 seconds" accent={accent} />
                  <Step1JobType value={job} onChange={setJob} accent={accent} />
                </>
              )}
              {step === 2 && (
                <>
                  <StepHeader step={2} total={totalSteps} title="Where's the job?" eyebrow="Your address" accent={accent} />
                  <Step2Address address={address} onChange={setAddress} accent={accent} />
                </>
              )}
              {step === 3 && (
                <>
                  <StepHeader step={3} total={totalSteps} title="What's the scope?" eyebrow={scopeEyebrow} accent={accent} />
                  <Step3Scope job={job} scope={scope} onChange={setScope} accent={accent} />
                </>
              )}
              {step === 4 && (
                <>
                  <StepHeader step={4} total={totalSteps} title="What kind of shape are the walls in?" eyebrow="Condition & prep" accent={accent} />
                  <Step4Condition condition={condition} photos={photos} onConditionChange={setCondition} onPhotosChange={setPhotos} onPhotoUploadBusyChange={setPhotoUploadBusy} accent={accent} />
                </>
              )}
              {step === 5 && (
                <>
                  <StepHeader step={5} total={totalSteps} title="Where do we send your quote?" eyebrow="Contact info" accent={accent} />
                  <Step5Contact contact={contact} onChange={setContact} accent={accent} />
                </>
              )}

              <StepFooter
                step={step}
                total={totalSteps}
                onBack={() => setStep((s) => Math.max(1, s - 1))}
                onNext={handleNext}
                canAdvance={canAdvance && !submitState.loading}
                accent={accent}
                nextLabel={nextLabel}
              />
            </>
          )}
        </div>

        {/* Live estimate peek (steps 3-5) */}
        {step >= 3 && step <= 5 && quote.low > 0 && (
          <div style={{
            marginTop: 20, padding: '16px 24px', background: '#0A2540', color: '#FAFAFA',
            borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            fontFamily: 'Inter, sans-serif',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ color: accent }}><Icon name="zap" size={15} /></div>
              <div style={{ fontSize: 12, color: 'rgba(250,250,250,.7)' }}>Running estimate</div>
            </div>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 300, letterSpacing: '-.01em' }}>
              ${quote.low.toLocaleString()} – ${quote.high.toLocaleString()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================================
// pages-services.jsx
// ============================================================
// ─────────────────────────────────────────────────────────────────────────────
// SERVICES — index + detail
// ─────────────────────────────────────────────────────────────────────────────

const SERVICES = {
  interior: {
    id: 'interior',
    title: 'Interior painting',
    eyebrow: 'Service · Interior',
    tagline: 'done without you moving out',
    sub: 'Whole-house repaints, single rooms, ceilings, trim, doors, and cabinets. Zero-VOC paints, furniture moved by us, daily photo updates, and clean floors at the end of every day.',
    hero: 'img/painter-blue-wall.png',
    heroPos: '50% 50%',
    range: ['$1,800', '$14,800'],
    rangeNote: 'Typical 3BR in NoVa: $8.4K–$14.8K',
    nextServices: ['exterior', 'repair', 'commercial'],
    whatsIncluded: [
      { h: 'Full protection', b: 'Every floor covered, every fixture bagged, every piece of furniture moved to the center and plastic-wrapped. We don\'t rely on your rugs.' },
      { h: 'Honest prep', b: 'Holes patched, stains primed, peeling paint scraped back to sound substrate. Calked where trim meets wall. No shortcuts, photographed daily.' },
      { h: 'Two coats, always', b: 'Benjamin Moore Aura or Sherwin Duration on walls as default. Trim gets an oil-hybrid enamel. We don\'t stretch one coat unless the paint spec genuinely allows it.' },
      { h: 'Clean at 5pm', b: 'Our crews put your house back together each evening — furniture positioned roughly where it was, drop cloths folded, trash out.' },
    ],
    process: [
      ['Day 0', 'Free walk-through', 'Rob or a crew lead walks every room with you. Marks any damaged drywall, agrees on scope in writing.'],
      ['Day 1', 'Prep & protect', 'Furniture moved, surfaces masked, repairs and priming done. Photographed at end of day.'],
      ['Day 2–4', 'Paint', 'Two coats on all walls and ceilings. Trim, doors and casings last. Color confirmed against your walls before we commit to coat 2.'],
      ['Day 5', 'Walk-through', 'Every room walked with you. Touch-ups done same visit. Balance invoice only after you sign off.'],
    ],
    faqs: [
      ['Do I need to move out?', 'Almost never. We work room-by-room, seal off work areas with plastic, and use zero-VOC paints so you can sleep in unpainted rooms the same night.'],
      ['How long does a typical interior take?', 'A 3-bedroom repaint runs 3–5 working days. A single room is 1–2 days. Kitchen cabinets are a separate 4–5 day job.'],
      ['What paint do you use?', 'Benjamin Moore Aura or Regal Select on walls; Sherwin Duration for heavy-traffic areas. Advance waterborne alkyd on trim. Cheaper paint is false economy — it looks tired in 18 months.'],
      ['Can I stay in the house?', 'Yes. We\'ll coordinate which rooms we\'re painting each day so you can plan around us. Pets should be gated away from work zones for safety.'],
      ['What about cleanup?', 'Every evening, floors swept, drop cloths folded, trash taken out. Final day, every room is left cleaner than we found it.'],
    ],
    examples: [
      { tag: 'McLean · 5 rooms', cost: '$7,200', src: 'img/projects/mclean-blue-after.jpg', before: 'img/projects/mclean-blue-before.jpg', after: 'img/projects/mclean-blue-after.jpg', pos: '50% 50%' },
      { tag: 'Fairfax · Whole home', cost: '$12,400', src: 'img/projects/fx-whole-after.jpg', before: 'img/projects/fx-whole-before.jpg', after: 'img/projects/fx-whole-after.jpg', pos: '50% 50%' },
      { tag: 'Vienna · 2 rooms', cost: '$3,100', src: 'img/projects/vienna-bed-after.jpg', before: 'img/projects/vienna-bed-before.jpg', after: 'img/projects/vienna-bed-after.jpg', pos: '50% 50%' },
    ],
  },
  exterior: {
    id: 'exterior',
    title: 'Exterior painting',
    eyebrow: 'Service · Exterior',
    tagline: 'that survives a DMV August',
    sub: 'Full exterior repaints on siding, trim, shutters and doors. Power-washed, scraped, primed, and finished with acrylics rated for Virginia humidity. Three-year workmanship warranty.',
    hero: 'img/crew-exterior-ladder.png',
    heroPos: '50% 50%',
    range: ['$4,800', '$22,000'],
    rangeNote: 'Typical colonial: $7K–$14K',
    nextServices: ['interior', 'deck', 'repair'],
    whatsIncluded: [
      { h: 'Pressure wash', b: 'Every exterior starts with a day of pressure washing. Mildew, chalked paint, dust — all gone before a brush touches the house.' },
      { h: 'Spot prime everything', b: 'Every bare spot, every knot, every repaired section primed before topcoat. Cedar especially — we\'ve seen too many crews skip this.' },
      { h: 'Spray and back-roll', b: 'We spray for coverage speed, then back-roll the same wet pass to push paint into the grain. You get the finish of a brush job with the consistency of a spray.' },
      { h: 'Weather-aware', b: 'We don\'t paint above 85°F surface temp, below 50°F, or when rain is inside 8 hours. We\'ll reschedule. Forever-promises on weather are how jobs get botched.' },
    ],
    process: [
      ['Day 0', 'Walk the perimeter', 'Rob or James walks the entire exterior with you. Identifies repairs needed before paint.'],
      ['Day 1', 'Pressure wash', 'Whole house washed. Left to dry overnight. Plants protected, windows checked for leaks.'],
      ['Day 2–3', 'Prep & prime', 'Scrape, sand, caulk, replace rotted wood, prime every bare area.'],
      ['Day 4–6', 'Topcoats', 'Two coats on siding, two on trim, two on doors and shutters. Back-rolled on textured surfaces.'],
      ['Day 7', 'Walk & punch-list', 'You walk with the lead. Every drip, overspray, and missed spot fixed before we invoice.'],
    ],
    faqs: [
      ['What paint do you use outside?', 'Sherwin Duration or Benjamin Moore Aura Exterior as default. They\'re the two paints we\'ve seen hold up on south-facing walls after 8+ years in DMV weather.'],
      ['Do you replace rotted wood?', 'Yes. If we find rot during prep, we quote the carpentry separately and show you the board before cutting. Our carpenter Eddie has been with Rob 11 years.'],
      ['How long will this paint job last?', '8–12 years on properly-prepped Hardie; 6–9 on cedar; 10–15 on brick. We warranty our workmanship for 3 years.'],
      ['What happens if it rains?', 'We stop. We come back. We don\'t paint wet surfaces and we don\'t paint before rain. You won\'t see us scrambling to finish on a humid afternoon.'],
      ['Do you spray or brush?', 'Spray-and-back-roll is our default on siding. Trim, doors and shutters are brushed. Shutters usually come off the house and get painted on sawhorses for a cleaner finish.'],
    ],
    examples: [
      { tag: 'Great Falls · Full exterior', cost: '$18,400', src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%' },
      { tag: 'Reston · Cedar repaint', cost: '$9,800', src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%' },
      { tag: 'Falls Church · Historic trim', cost: '$16,400', src: 'img/projects/fc-craftsman-after.jpg', before: 'img/projects/fc-craftsman-before.jpg', after: 'img/projects/fc-craftsman-after.jpg', pos: '50% 50%' },
    ],
  },
  commercial: {
    id: 'commercial',
    title: 'Commercial painting',
    eyebrow: 'Service · Commercial',
    tagline: 'without pausing your business',
    sub: 'Offices, medical suites, retail build-outs, HOA common areas and multi-unit exteriors. After-hours crews, zero-VOC paints, and coordinated scheduling so your tenants never see a drop cloth during business hours.',
    hero: 'img/projects/gf-office-after.jpg',
    heroPos: '50% 50%',
    range: ['$6,000', '$85,000+'],
    rangeNote: 'Typical 4K sqft office: $12K–$22K',
    nextServices: ['interior', 'exterior', 'repair'],
    whatsIncluded: [
      { h: 'After-hours crews', b: 'We split jobs across evenings and weekends so you don\'t lose a single billable hour. Standard for medical and professional offices.' },
      { h: 'Zero-VOC only', b: 'Every commercial job uses zero-VOC paint. Tenants can use the space the next morning, no smell, no headache.' },
      { h: 'One COI, one invoice', b: 'Clean certificate of insurance on request, single-line invoicing, W-9 on file, payable Net 30. Our bookkeeping won\'t be the thing that holds up your AP.' },
      { h: 'HOA-friendly', b: 'We handle HOA color approvals, board presentations, and phased multi-unit work. Our project managers speak HOA-board fluently.' },
    ],
    process: [
      ['Week 0', 'Site walk + scope', 'Project manager walks the space after hours. Quote itemized by suite, floor, or building.'],
      ['Week 0.5', 'Scheduling', 'We map work to your hours. Medical offices get 5pm–10pm Mon–Thu. Retail gets overnights. HOAs get phased weekends.'],
      ['Week 1+', 'Execute', 'Nightly start/stop photos sent to your facilities lead. Every space returned to usable state by 7am.'],
      ['Close', 'Sign-off', 'Facilities walk-through, touch-ups same night, invoice and warranty docs delivered electronically.'],
    ],
    faqs: [
      ['Will you work after hours?', 'Yes — and it\'s the default for medical and professional offices. Our crews are comfortable on 5pm–midnight shifts.'],
      ['What about the smell?', 'We use zero-VOC paint exclusively on commercial jobs. Your people can work the next morning, no lingering paint smell.'],
      ['Can you coordinate with our HOA or property manager?', 'Yes. We\'ve presented to 40+ HOA boards and know the typical color-approval process.'],
      ['Do you carry general liability?', '$2M general liability and $1M commercial auto through Nationwide. COI to any certificate holder on request, typically same day.'],
      ['Payment terms?', 'Net 30 standard for commercial. Deposit waived for repeat accounts after the first job.'],
    ],
    examples: [
      { tag: 'Great Falls · Medical office · 4 evenings', cost: '$14,200', src: 'img/projects/gf-office-after.jpg', before: 'img/projects/gf-office-before.jpg', after: 'img/projects/gf-office-after.jpg', pos: '50% 50%' },
      { tag: 'Reston · 22-unit HOA exterior', cost: '$68,000', src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%' },
      { tag: 'Tysons · Condo common area', cost: '$8,900', src: 'img/projects/tys-condo-after.jpg', before: 'img/projects/tys-condo-before.jpg', after: 'img/projects/tys-condo-after.jpg', pos: '50% 50%' },
    ],
  },
  repair: {
    id: 'repair',
    title: 'Drywall & carpentry',
    eyebrow: 'Service · Repair',
    tagline: 'the stuff most painters punt on',
    sub: 'Drywall patches, popcorn removal, skim-coating, rotted trim replacement, casing repairs, and door hanging. Our carpenter has been with Rob for 11 years.',
    hero: 'img/painter-ceiling-patch.png',
    heroPos: '50% 50%',
    range: ['$180', '$8,400'],
    rangeNote: 'Single room patch + skim: $450–$900',
    nextServices: ['interior', 'exterior', 'deck'],
    whatsIncluded: [
      { h: 'Drywall patches', b: 'Small holes, large holes, water-damaged sections cut out and patched. Three-coat compound, sanded, primed, ready for paint.' },
      { h: 'Popcorn removal', b: 'Full room popcorn scraped, skim-coated to level-4 finish, primed. We test for asbestos first on pre-1980 homes — non-negotiable.' },
      { h: 'Rotted trim & carpentry', b: 'Rotted window casing, door casing, exterior trim boards replaced with primed pine or pre-primed PVC. Matched to existing profiles.' },
      { h: 'Door hanging', b: 'Interior doors re-hung or replaced, sticking doors planed, hinges swapped. Small thing, matters a lot.' },
    ],
    process: [
      ['Day 0', 'Walk the job', 'Free walk to identify scope. Photos and a line-itemed quote within 48 hours.'],
      ['Day 1', 'Repairs', 'All drywall and carpentry done first. 24hr cure on compound.'],
      ['Day 2', 'Prime & sand', 'Skim coats sanded smooth, primed. Surrounding wall feathered so repairs are invisible once painted.'],
      ['Day 3', 'Paint', 'If painting the room too, topcoats go on now. Repair-only jobs leave primed, ready for your painter.'],
    ],
    faqs: [
      ['Do you do repairs without painting?', 'Yes. We\'ll leave repairs primed and ready for your painter or your own touch-up.'],
      ['What about popcorn ceilings in older homes?', 'We test for asbestos before any popcorn scrape on homes built before 1980. Non-negotiable and federal law.'],
      ['Can you match existing trim profiles?', 'Usually. We\'ll bring a sample piece to the lumber yard and match as close as stocked profiles allow. Custom milling if needed, at cost.'],
      ['How fast can you start?', 'Most small drywall jobs start within a week. Larger repair + repaint jobs stack into our normal 2–3 week lead time.'],
    ],
    examples: [
      { tag: 'Arlington · Ceiling water damage', cost: '$680', src: 'img/projects/arl-ceiling-after.jpg', before: 'img/projects/arl-ceiling-before.jpg', after: 'img/projects/arl-ceiling-after.jpg', pos: '50% 50%' },
      { tag: 'Herndon · Wall repair + feature color', cost: '$4,100', src: 'img/projects/herndon-feat-after.jpg', before: 'img/projects/herndon-feat-before.jpg', after: 'img/projects/herndon-feat-after.jpg', pos: '50% 50%' },
      { tag: 'Falls Church · Exterior trim rebuild', cost: '$2,400', src: 'img/projects/fc-craftsman-after.jpg', before: 'img/projects/fc-craftsman-before.jpg', after: 'img/projects/fc-craftsman-after.jpg', pos: '50% 50%' },
    ],
  },
  deck: {
    id: 'deck',
    title: 'Deck & fence',
    eyebrow: 'Service · Deck & Fence',
    tagline: 'stained right, once',
    sub: 'Deck and fence strip, sand, and restain. Semi-transparent or solid. Cedar, pressure-treated, or Ipe — we\'ve done all of them. Prep takes longer than staining; that\'s a feature, not a bug.',
    hero: 'img/projects/oak-deck-after.jpg',
    heroPos: '50% 50%',
    range: ['$900', '$8,400'],
    rangeNote: 'Typical 300sqft deck restain: $1.6K–$2.4K',
    nextServices: ['exterior', 'repair', 'interior'],
    whatsIncluded: [
      { h: 'Strip first', b: 'Old failing stain chemically stripped or sanded off. Most crews skip this and slap stain over failing stain — it fails again in a year.' },
      { h: 'Board-by-board inspection', b: 'We flag any rotted or loose boards before we stain. You get a written list with replacement costs if you want them swapped.' },
      { h: 'Penetrating stain', b: 'TWP 1500 or Sikkens Cetol SRD as default. Penetrates the wood rather than filming on top, so it ages by fading rather than peeling.' },
      { h: 'Rail + lattice included', b: 'We stain every accessible surface: tops, faces, risers, rails, lattice. Not just the floor boards.' },
    ],
    process: [
      ['Day 0', 'Walk & flag', 'We walk the deck or fence, note rotted boards, take photos, quote within 48 hours.'],
      ['Day 1', 'Strip & sand', 'Chemical strip where needed, sand to clean wood. Most time-consuming step.'],
      ['Day 2', 'Brighten & dry', '2-part brightener applied to even tone. Deck must be bone-dry before stain (24–48 hrs depending on weather).'],
      ['Day 3–4', 'Stain', 'Two coats of penetrating stain, brushed in. Never sprayed alone on decks — spray lays on top, brush drives it into the grain.'],
    ],
    faqs: [
      ['How long does a deck stain last?', 'Penetrating stain properly applied: 2–4 years on horizontal surfaces, 4–6 years on vertical. We\'ll tell you the honest number, not the sales number.'],
      ['Can you paint a deck?', 'We can, but we almost always recommend stain instead. Paint films on top of wood and eventually peels, especially on horizontal boards. Stain fades gracefully.'],
      ['What about pressure-treated wood?', 'New pressure-treated wood needs to dry out 3–6 months before staining. If you\'ve got brand-new PT deck, wait until spring or we\'ll come back.'],
      ['Do you replace rotted boards?', 'Yes, at cost plus labor. We\'ll match the wood species. Usually comes up most on 15+ year old decks.'],
    ],
    examples: [
      { tag: 'Oakton · 480sqft cedar deck', cost: '$2,400', src: 'img/projects/oak-deck-after.jpg', before: 'img/projects/oak-deck-before.jpg', after: 'img/projects/oak-deck-after.jpg', pos: '50% 50%' },
      { tag: 'Reston · 120ft fence restain', cost: '$1,800', src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%' },
      { tag: 'Great Falls · Ipe + rails', cost: '$6,900', src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%' },
    ],
  },
};

function ServicesIndex({ accent, onNav }) {
  const list = Object.values(SERVICES);
  return (
    <div style={{ background: '#FAF9F4' }}>
      <PageHeader eyebrow="Our services" title="Five things," italic="done right." sub="Twenty years of focus on painting, drywall, and the carpentry that goes with them. No handymen, no subcontractors, no mystery line items." accent={accent} />
      <section style={{ padding: '0 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {list.map((service, idx) => {
            const isLastOdd = idx === list.length - 1 && list.length % 2 === 1;
            return (
              <button key={service.id} onClick={() => onNav(`service-${service.id}`)} style={{
                textAlign: 'left', cursor: 'pointer', padding: 0, background: '#fff',
                borderRadius: 12, overflow: 'hidden', display: 'grid', gridTemplateColumns: '1.1fr 1fr',
                fontFamily: 'inherit', border: '1px solid rgba(10,37,64,.08)',
                ...(isLastOdd ? { gridColumn: '1 / -1', gridTemplateColumns: '1fr 1.4fr' } : {}),
              }}>
                <Photo src={service.hero} objectPosition={service.heroPos} ratio="auto" style={{ height: '100%', minHeight: 280 }} />
                <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>{service.eyebrow}</div>
                  <h3 style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, color: '#0A2540', letterSpacing: '-.015em', lineHeight: 1.05, margin: 0 }}>
                    {service.title}<br /><span style={{ fontStyle: 'italic', color: accent }}>{service.tagline}</span>
                  </h3>
                  <p style={{ fontSize: 14, lineHeight: 1.55, color: 'rgba(10,37,64,.7)', margin: 0 }}>{service.sub}</p>
                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 14, borderTop: '1px solid rgba(10,37,64,.08)' }}>
                    <div>
                      <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', fontWeight: 600 }}>Range</div>
                      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', fontFeatureSettings: '"tnum"', marginTop: 4 }}>{service.range[0]}–{service.range[1]}</div>
                    </div>
                    <span style={{ fontSize: 13, color: accent, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>Details <Icon name="arrow" size={13} color={accent} /></span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}

function ServicePage({ serviceId, accent, onNav }) {
  const service = SERVICES[serviceId] || SERVICES.interior;
  const {
    id, eyebrow, title, tagline, sub, range, rangeNote,
    hero, heroPos, whatsIncluded, process, examples, faqs, nextServices,
  } = service;
  const titleLower = title.toLowerCase();

  return (
    <div style={{ background: '#FAF9F4' }}>
      {/* Hero */}
      <section style={{ padding: '40px 40px 0', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <button onClick={() => onNav('services')} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(10,37,64,.7)', marginBottom: 28 }}>← All services</button>
          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 56, alignItems: 'end' }}>
            <div>
              <Eyebrow accent={accent}>{eyebrow}</Eyebrow>
              <h1 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(48px, 6.2vw, 92px)', fontWeight: 300, letterSpacing: '-.03em', lineHeight: .98, color: '#0A2540', margin: 0 }}>
                {title},<br /><span style={{ fontStyle: 'italic', color: accent }}>{tagline}.</span>
              </h1>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.55, color: 'rgba(10,37,64,.75)', maxWidth: 540, marginTop: 28 }}>{sub}</p>
              <div style={{ display: 'flex', gap: 12, marginTop: 32 }}>
                <button onClick={() => onNav('quote', { job: id })} style={{
                  background: accent, color: '#fff', border: 0, padding: '14px 24px',
                  fontSize: 14, fontWeight: 500, cursor: 'pointer', borderRadius: 999,
                  fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', gap: 10,
                }}>Get a {titleLower} quote <Icon name="arrow" size={14} /></button>
                <a href="tel:7035872670" style={{
                  padding: '14px 22px', fontSize: 14, fontFamily: 'Inter, sans-serif', fontWeight: 500,
                  color: '#0A2540', textDecoration: 'none', border: '1px solid rgba(10,37,64,.15)',
                  borderRadius: 999, display: 'flex', alignItems: 'center', gap: 8, background: '#fff',
                }}><Icon name="phone" size={14} /> 703-587-2670</a>
              </div>
            </div>
            <div style={{ background: '#fff', border: '1px solid rgba(10,37,64,.1)', borderRadius: 12, padding: 28, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 14 }}>Typical investment</div>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 44, fontWeight: 300, color: '#0A2540', letterSpacing: '-.02em', fontFeatureSettings: '"tnum"', lineHeight: 1 }}>{range[0]}<span style={{ fontSize: 22, color: 'rgba(10,37,64,.4)', margin: '0 6px' }}>—</span>{range[1]}</div>
              <div style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', marginTop: 10 }}>{rangeNote}</div>
              <div style={{ height: 1, background: 'rgba(10,37,64,.08)', margin: '20px 0' }} />
              <div style={{ fontSize: 12, color: 'rgba(10,37,64,.65)', lineHeight: 1.55 }}>Every quote is a real range, not a ballpark. Final number confirmed in a free on-site walk-through.</div>
            </div>
          </div>
        </div>
        <div style={{ maxWidth: 1280, margin: '56px auto 0' }}>
          <Photo src={hero} objectPosition={heroPos} ratio="21/9" style={{ borderRadius: 12 }} />
        </div>
      </section>

      {/* What's included */}
      <section style={{ padding: '100px 40px 80px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <SectionTitle accent={accent} eyebrow="What you get" title="Four things every" italic={`${titleLower} job includes.`} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20, marginTop: 56 }}>
            {whatsIncluded.map((item, idx) => (
              <div key={idx} style={{ padding: 32, background: '#fff', border: '1px solid rgba(10,37,64,.08)', borderRadius: 12, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 20, alignItems: 'start' }}>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, color: accent, fontFeatureSettings: '"tnum"', lineHeight: 1 }}>0{idx + 1}</div>
                <div>
                  <h4 style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em', margin: 0 }}>{item.h}</h4>
                  <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, lineHeight: 1.6, color: 'rgba(10,37,64,.7)', margin: '10px 0 0' }}>{item.b}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section style={{ padding: '60px 40px 100px', background: '#0A2540', color: '#FAFAFA' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 56, alignItems: 'start' }}>
            <div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 16 }}>Our process</div>
              <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(36px, 4.2vw, 56px)', fontWeight: 300, letterSpacing: '-.025em', lineHeight: 1, margin: 0 }}>
                Day by day,<br /><span style={{ fontStyle: 'italic', color: accent }}>no mystery.</span>
              </h2>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,.7)', marginTop: 22, maxWidth: 360 }}>
                Painters disappear. We don't. Here's exactly what every day of a {titleLower} job looks like.
              </p>
            </div>
            <div>
              {process.map(([when, what, detail], idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 28, padding: '24px 0', borderTop: '1px solid rgba(255,255,255,.1)', fontFamily: 'Inter, sans-serif' }}>
                  <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, paddingTop: 4 }}>{when}</div>
                  <div>
                    <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#FAFAFA', letterSpacing: '-.01em' }}>{what}</div>
                    <p style={{ fontSize: 14, lineHeight: 1.6, color: 'rgba(255,255,255,.7)', margin: '8px 0 0' }}>{detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recent examples */}
      <section style={{ padding: '100px 40px 80px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <SectionTitle accent={accent} eyebrow="Recent examples" title="What this looks like" italic="in the wild." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginTop: 48 }}>
            {examples.map((example, idx) => (
              <div key={idx} onClick={() => onNav('portfolio')} style={{ cursor: 'pointer' }}>
                {example.before && example.after ? (
                  <BeforeAfter srcA={example.before} srcB={example.after} ratio="4/3" />
                ) : (
                  <Photo src={example.src} objectPosition={example.pos} ratio="4/3" style={{ borderRadius: 10 }} />
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontFamily: 'Inter, sans-serif' }}>
                  <div style={{ fontSize: 13, color: 'rgba(10,37,64,.75)' }}>{example.tag}</div>
                  <div style={{ fontSize: 13, color: '#0A2540', fontWeight: 500, fontFeatureSettings: '"tnum"' }}>{example.cost}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <FAQBlock items={faqs} accent={accent} />

      {/* Related */}
      <section style={{ padding: '80px 40px', background: '#FAF9F4', borderTop: '1px solid rgba(10,37,64,.08)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 20 }}>Also from McLaren</div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${nextServices.length}, 1fr)`, gap: 16 }}>
            {nextServices.map(relatedId => {
              const related = SERVICES[relatedId];
              return (
                <button key={relatedId} onClick={() => onNav(`service-${relatedId}`)} style={{
                  padding: 24, background: '#fff', border: '1px solid rgba(10,37,64,.1)', borderRadius: 12,
                  cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16,
                }}>
                  <div>
                    <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 6 }}>{related.eyebrow}</div>
                    <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em' }}>{related.title}</div>
                  </div>
                  <Icon name="arrow" size={18} color={accent} />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}


// ============================================================
// pages-b.jsx
// ============================================================
// ─────────────────────────────────────────────────────────────────────────────
// CITY SEO PAGE — /painters-in-reston-va (template)
// ─────────────────────────────────────────────────────────────────────────────

const CITY_DATA = {
  Reston:       { jobs: 412, hq: true, pop: '63,226', zipList: '20190, 20191, 20194', founded: 1964, neighborhoods: ['Lake Anne', 'Hunters Woods', 'Reston Town Center', 'South Lakes', 'North Point'], nearest: ['Herndon', 'Vienna', 'Oakton'], lead: 'Rob Simpson + Carlos Mendez', startedHere: 2005, styleNotes: 'Mid-century lakeside homes, 80s colonials, and a wave of new Town Center condos. Cedar and Hardie siding dominate.' },
  Fairfax:      { jobs: 198, pop: '24,319', zipList: '22030–22039', founded: 1805, neighborhoods: ['Fairfax City', 'Mantua', 'Oakton', 'Country Club Hills'], nearest: ['Vienna', 'Oakton', 'Falls Church'], lead: 'Luis Bravo', startedHere: 2007, styleNotes: 'Historic brick colonials alongside 90s-and-newer builder homes. Interior neutrals and exterior white-plus-black trim dominate requests.' },
  Arlington:    { jobs: 176, pop: '238,643', zipList: '22201–22213', founded: 1801, neighborhoods: ['Clarendon', 'Ballston', 'Lyon Park', 'Cherrydale', 'Ashton Heights'], nearest: ['Falls Church', 'McLean', 'Tysons'], lead: 'Luis Bravo', startedHere: 2006, styleNotes: 'Dense mix of 20s-40s bungalows and modern infill. Historic district color approvals are frequent — we know the playbook.' },
  McLean:       { jobs: 154, pop: '50,900', zipList: '22101–22103', founded: 1910, neighborhoods: ['Langley', 'Chesterbrook', 'Salona Village', 'Hamlet'], nearest: ['Great Falls', 'Tysons', 'Falls Church'], lead: 'James Ortiz', startedHere: 2008, styleNotes: 'Large colonials, contemporary new-builds, and estate exteriors. Spray-and-back-roll is our default for Hardie and cedar.' },
  Vienna:       { jobs: 127, pop: '16,590', zipList: '22180–22182', founded: 1890, neighborhoods: ['Vienna Woods', 'Westwood', 'Courthouse'], nearest: ['Oakton', 'Tysons', 'Fairfax'], lead: 'Carlos Mendez', startedHere: 2009, styleNotes: 'Tree-shaded 70s splits and transitional remodels. Trim and door packages are the most-requested add-on.' },
  Herndon:      { jobs: 108, pop: '24,000', zipList: '20170–20172', founded: 1879, neighborhoods: ['Herndon Village', 'Chandon', 'Kingstream'], nearest: ['Reston', 'Oakton', 'Great Falls'], lead: 'Carlos Mendez', startedHere: 2005, styleNotes: 'Townhome clusters and 80s-90s colonials. Townhome exteriors benefit from our multi-unit coordinated scheduling.' },
  'Great Falls':{ jobs: 94, pop: '15,400', zipList: '22066', founded: 1755, neighborhoods: ['Brookmeade', 'Riverbend', 'Innsbruck'], nearest: ['McLean', 'Reston', 'Herndon'], lead: 'James Ortiz', startedHere: 2010, styleNotes: 'Estate-scale exteriors, often 5,000+ sqft. We bring 50-ft extension ladders and lift rental as standard.' },
  Oakton:       { jobs: 67, pop: '34,166', zipList: '22124', founded: 1758, neighborhoods: ['Oakton', 'Five Oaks', 'Tall Oaks'], nearest: ['Vienna', 'Reston', 'Fairfax'], lead: 'Carlos Mendez', startedHere: 2011, styleNotes: 'Large-lot 80s-90s colonials. Deck and fence restains cluster here in spring.' },
  'Falls Church':{ jobs: 52, pop: '14,658', zipList: '22041–22046', founded: 1699, neighborhoods: ['Winter Hill', 'Seven Corners', 'East Falls Church'], nearest: ['Arlington', 'Fairfax', 'McLean'], lead: 'Luis Bravo', startedHere: 2012, styleNotes: 'Tight-lot craftsman and tudor exteriors. Historic-district color approvals handled in-house.' },
  Tysons:       { jobs: 38, pop: '26,600', zipList: '22102', founded: 1794, neighborhoods: ['Tysons Corner', 'Pimmit Hills', 'Westpark'], nearest: ['McLean', 'Vienna', 'Falls Church'], lead: 'James Ortiz', startedHere: 2014, styleNotes: 'High-rise condos and townhome HOAs. Most of our Tysons work is interior, driven by HOA exterior restrictions.' },
};

const CITY_REVIEWS = {
  Reston: [
    { name: 'Priya S.', hood: 'South Lakes', rating: 5, body: 'The live job-update page is genuinely delightful. I checked it every morning from my office. Photo of the progress, name of the lead on site that day.' },
    { name: 'Michael R.', hood: 'Lake Anne', rating: 5, body: 'Cedar on a lake-facing 60s split — we\'d had two other crews punt on it. McLaren pressure-washed, primed every knot, sprayed and back-rolled. Three years in, not a single peel.' },
    { name: 'Sara L.', hood: 'North Point', rating: 5, body: 'Rob himself walked the job with me. Quote in 22 hours. They were the only company that didn\'t try to upsell me ceilings I didn\'t need.' },
  ],
  default: [
    { name: 'Jennifer K.', hood: '', rating: 5, body: 'Quote came in at 11:42am. Rob showed up Thursday. Crew started Monday. Done by Friday. They put back every piece of furniture exactly where it was.' },
    { name: 'David M.', hood: '', rating: 5, body: 'Four painters, zero subcontractors, no surprise line items. I got three quotes — McLaren wasn\'t the cheapest but they were the only one that walked the job with me first. Hired them.' },
    { name: 'Thomas W.', hood: '', rating: 5, body: 'I\'d had two other companies tell me "it\'s fine, just paint it." McLaren\'s lead walked me through what actually needed to be replaced first. Saved me a repaint in 3 years.' },
  ],
};

function CityPage({ city = 'Reston', accent, onNav }) {
  const data = CITY_DATA[city] || CITY_DATA.Reston;
  const reviews = CITY_REVIEWS[city] || CITY_REVIEWS.default;
  const driveMin = data.hq ? 0 : Math.floor(8 + Math.random() * 22);

  return (
    <div style={{ background: '#FAF9F4' }}>
      {/* Hero */}
      <section style={{ padding: '40px 40px 80px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          {/* Breadcrumb */}
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(10,37,64,.55)', marginBottom: 24, display: 'flex', gap: 8, alignItems: 'center' }}>
            <button onClick={() => onNav('home')} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', fontSize: 'inherit', fontFamily: 'inherit', padding: 0 }}>Home</button>
            <span>/</span>
            <span>Service areas</span>
            <span>/</span>
            <span style={{ color: accent, fontWeight: 500 }}>{city}, VA</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 60, alignItems: 'end' }}>
            <div>
              <Eyebrow accent={accent}>{data.hq ? 'Headquarters — est. 2005' : `Serving since ${data.startedHere}`}</Eyebrow>
              <h1 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(56px, 7vw, 108px)', lineHeight: .92, letterSpacing: '-.03em', color: '#0A2540', margin: 0 }}>
                Painters<br/>
                in <span style={{ fontStyle: 'italic', color: accent }}>{city},</span><br/>
                Virginia.
              </h1>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 19, lineHeight: 1.5, color: 'rgba(10,37,64,.75)', maxWidth: 580, margin: '32px 0 0' }}>
                {data.jobs} homes painted in {city} since {data.startedHere}. {data.hq ? 'Our shop is here — we\'re literally down the street.' : `Our crew rolls out of Reston at 7:15am; we're on your driveway by ${8 + Math.round(driveMin / 15)}am.`}
              </p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, fontFamily: 'Inter, sans-serif', borderLeft: `3px solid ${accent}`, paddingLeft: 28 }}>
              <CityStat n={data.jobs} label={`Homes painted in ${city}`} />
              <CityStat n={data.hq ? '0 min' : `${driveMin} min`} label="From our Reston shop" />
              <CityStat n="4.9" label="★ average in this ZIP" />
              <CityStat n="3-yr" label="Workmanship warranty" />
            </div>
          </div>
          {/* CTA */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontFamily: 'Inter, sans-serif', marginTop: 40 }}>
            <button onClick={() => onNav('quote', { zip: data.zipList.split(',')[0].trim() })} style={{
              background: accent, color: '#fff', border: 0, padding: '16px 26px',
              fontSize: 14, fontWeight: 500, cursor: 'pointer', borderRadius: 999,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>Get a {city} quote in 60s <Icon name="arrow" size={14} /></button>
            <a href="tel:7035872670" style={{
              background: 'transparent', color: '#0A2540', border: '1px solid rgba(10,37,64,.2)',
              padding: '16px 26px', fontSize: 14, fontWeight: 500, borderRadius: 999,
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10,
            }}><Icon name="phone" size={14} /> 703-587-2670</a>
          </div>
        </div>
      </section>

      {/* Neighborhood + About strip */}
      <section style={{ background: '#0A2540', color: '#FAFAFA', padding: '80px 40px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 80 }}>
          <div>
            <Eyebrow accent={accent}>What we know about {city}</Eyebrow>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 30, fontWeight: 300, lineHeight: 1.25, letterSpacing: '-.015em', marginTop: 8 }}>
              {data.styleNotes}
            </div>
          </div>
          <div style={{ fontFamily: 'Inter, sans-serif' }}>
            <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 500, marginBottom: 18 }}>Neighborhoods we paint most</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {data.neighborhoods.map(n => (
                <span key={n} style={{ fontSize: 13, color: '#FAFAFA', padding: '8px 14px', border: '1px solid rgba(255,255,255,.2)', borderRadius: 999 }}>{n}</span>
              ))}
            </div>
            <div style={{ marginTop: 36, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,.5)', fontWeight: 500 }}>ZIP codes</div>
                <div style={{ fontSize: 15, marginTop: 6, fontFeatureSettings: '"tnum"' }}>{data.zipList}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,.5)', fontWeight: 500 }}>Crew lead</div>
                <div style={{ fontSize: 15, marginTop: 6 }}>{data.lead}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,.5)', fontWeight: 500 }}>Population</div>
                <div style={{ fontSize: 15, marginTop: 6, fontFeatureSettings: '"tnum"' }}>{data.pop}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,.5)', fontWeight: 500 }}>McLaren since</div>
                <div style={{ fontSize: 15, marginTop: 6, fontFeatureSettings: '"tnum"' }}>{data.startedHere}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent jobs in this city */}
      <section style={{ padding: '100px 40px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', marginBottom: 48, gap: 40 }}>
            <div>
              <Eyebrow accent={accent}>Recent work</Eyebrow>
              <SectionTitle italic={`in ${city}.`} accent={accent}>Six homes</SectionTitle>
            </div>
            <button onClick={() => onNav('portfolio')} style={{
              background: 'transparent', border: '1px solid rgba(10,37,64,.2)',
              color: '#0A2540', padding: '12px 18px', cursor: 'pointer',
              fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 500, borderRadius: 999,
              display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
            }}>
              All {data.jobs} {city} projects <Icon name="arrow" size={14} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {[
              { src: 'img/projects/mclean-blue-after.jpg', before: 'img/projects/mclean-blue-before.jpg', after: 'img/projects/mclean-blue-after.jpg', pos: '50% 50%', title: 'Slate-blue living room', hood: data.neighborhoods[0], days: '3 days', price: '$4.2K – $5.1K' },
              { src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%', title: 'Full exterior + trim', hood: data.neighborhoods[1] || data.neighborhoods[0], days: '5 days', price: '$18.4K – $22.1K' },
              { src: 'img/projects/arl-ceiling-after.jpg', before: 'img/projects/arl-ceiling-before.jpg', after: 'img/projects/arl-ceiling-after.jpg', pos: '50% 50%', title: 'Ceiling + whole-floor repaint', hood: data.neighborhoods[2] || data.neighborhoods[0], days: '4 days', price: '$6.8K – $8.2K' },
              { src: 'img/projects/vienna-bed-after.jpg', before: 'img/projects/vienna-bed-before.jpg', after: 'img/projects/vienna-bed-after.jpg', pos: '50% 50%', title: 'Primary bedroom refresh', hood: data.neighborhoods[0], days: '2 days', price: '$2.8K – $3.5K' },
              { src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%', title: 'Cedar re-stain + trim', hood: data.neighborhoods[1] || data.neighborhoods[0], days: '6 days', price: '$14.2K – $17.8K' },
              { src: 'img/projects/herndon-feat-after.jpg', before: 'img/projects/herndon-feat-before.jpg', after: 'img/projects/herndon-feat-after.jpg', pos: '50% 50%', title: 'Feature wall + trim', hood: data.neighborhoods[0], days: '2 days', price: '$1.9K – $2.4K' },
            ].map((p, i) => (
              <div key={i}>
                {p.before && p.after ? (
                  <BeforeAfter srcA={p.before} srcB={p.after} ratio="4/3" />
                ) : (
                  <Photo src={p.src} objectPosition={p.pos} ratio="4/3" style={{ borderRadius: 10 }} />
                )}
                <div style={{ fontFamily: 'Inter, sans-serif', paddingTop: 12 }}>
                  <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>{city} · {p.hood}</div>
                  <div style={{ fontSize: 15, color: '#0A2540', fontWeight: 500, marginTop: 4 }}>{p.title}</div>
                  <div style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', marginTop: 4, fontFeatureSettings: '"tnum"' }}>{p.days} · {p.price}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews in this city */}
      <section style={{ padding: '100px 40px', background: '#fff', borderTop: '1px solid rgba(10,37,64,.06)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Eyebrow accent={accent}>From your neighbors</Eyebrow>
            <SectionTitle italic="reviews." accent={accent}>Real {city}</SectionTitle>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {reviews.map((r, i) => (
              <div key={i} style={{ padding: 28, border: '1px solid rgba(10,37,64,.1)', borderRadius: 10, background: '#FAF9F4' }}>
                <div style={{ display: 'flex', gap: 2, color: accent, marginBottom: 16 }}>
                  {[...Array(r.rating)].map((_, j) => <Icon key={j} name="star" size={13} stroke={0} color={accent} />)}
                </div>
                <p style={{ fontFamily: 'Fraunces, serif', fontSize: 18, lineHeight: 1.5, fontWeight: 300, margin: 0, marginBottom: 20, color: '#0A2540' }}>
                  "{r.body}"
                </p>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(10,37,64,.65)', paddingTop: 14, borderTop: '1px solid rgba(10,37,64,.08)' }}>
                  <span style={{ fontWeight: 500, color: '#0A2540' }}>{r.name}</span>{r.hood ? <> · {r.hood}, {city}</> : <> · {city}, VA</>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Nearby cities — internal linking for SEO */}
      <section style={{ padding: '80px 40px', background: '#FAF9F4', borderTop: '1px solid rgba(10,37,64,.06)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <Eyebrow accent={accent}>Also painting nearby</Eyebrow>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 16 }}>
            {data.nearest.map(n => (
              <button key={n} onClick={() => onNav('city', n)} style={{
                padding: '20px 28px', border: '1px solid rgba(10,37,64,.15)', borderRadius: 10,
                background: '#fff', cursor: 'pointer', textAlign: 'left', fontFamily: 'Inter, sans-serif',
                minWidth: 220, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16,
              }}>
                <div>
                  <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em' }}>{n}</div>
                  <div style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', marginTop: 4 }}>Painters in {n}, VA</div>
                </div>
                <span style={{ color: accent, fontSize: 18 }}>→</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <CTAStrip accent={accent} onNav={onNav} title={`Ready for your ${city} quote?`} />
    </div>
  );
}

function CityStat({ n, label }) {
  return (
    <div>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 36, fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1, color: '#0A2540' }}>{n}</div>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.12em', color: 'rgba(10,37,64,.6)', marginTop: 8, fontWeight: 500 }}>{label}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PORTFOLIO INDEX + DETAIL
// ─────────────────────────────────────────────────────────────────────────────

const PROJECTS = [
  { id: 'mclean-blue',  city: 'McLean',       hood: 'Langley',        type: 'Interior', title: 'Slate-blue living room', days: 3, price: '$4.2K', cost: 4200, src: 'img/projects/mclean-blue-after.jpg', before: 'img/projects/mclean-blue-before.jpg', after: 'img/projects/mclean-blue-after.jpg', pos: '50% 50%', year: 2025, rooms: 2 },
  { id: 'gf-exterior',  city: 'Great Falls',  hood: 'Brookmeade',     type: 'Exterior', title: 'Full exterior + cedar trim', days: 6, price: '$21.3K', cost: 21300, src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%', year: 2025, rooms: 0 },
  { id: 'arl-ceiling',  city: 'Arlington',    hood: 'Clarendon',      type: 'Interior', title: 'Ceiling patch + full repaint', days: 4, price: '$7.4K', cost: 7400, src: 'img/projects/arl-ceiling-after.jpg', before: 'img/projects/arl-ceiling-before.jpg', after: 'img/projects/arl-ceiling-after.jpg', pos: '50% 50%', year: 2025, rooms: 5 },
  { id: 'reston-hq',    city: 'Reston',       hood: 'South Lakes',    type: 'Exterior', title: 'Full exterior, 4,200 sqft', days: 5, price: '$19.8K', cost: 19800, src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%', year: 2025, rooms: 0 },
  { id: 'vienna-bed',   city: 'Vienna',       hood: 'Vienna Woods',   type: 'Interior', title: 'Primary bedroom + hallway', days: 3, price: '$4.6K', cost: 4600, src: 'img/projects/vienna-bed-after.jpg', before: 'img/projects/vienna-bed-before.jpg', after: 'img/projects/vienna-bed-after.jpg', pos: '50% 50%', year: 2025, rooms: 3 },
  { id: 'herndon-feat', city: 'Herndon',      hood: 'Chandon',        type: 'Interior', title: 'Feature wall, primary bedroom', days: 2, price: '$3.7K', cost: 3700, src: 'img/projects/herndon-feat-after.jpg', before: 'img/projects/herndon-feat-before.jpg', after: 'img/projects/herndon-feat-after.jpg', pos: '50% 50%', year: 2024, rooms: 1 },
  { id: 'mcl-kitchen',  city: 'McLean',       hood: 'Chesterbrook',   type: 'Interior', title: 'Kitchen cabinet respray', days: 4, price: '$5.8K', cost: 5800, src: 'img/projects/mcl-kitchen-after.jpg', before: 'img/projects/mcl-kitchen-before.jpg', after: 'img/projects/mcl-kitchen-after.jpg', pos: '50% 50%', year: 2024, rooms: 1 },
  { id: 'fx-whole',     city: 'Fairfax',      hood: 'Mantua',         type: 'Interior', title: 'Whole-house refresh, 2,400sqft', days: 7, price: '$11.2K', cost: 11200, src: 'img/projects/fx-whole-after.jpg', before: 'img/projects/fx-whole-before.jpg', after: 'img/projects/fx-whole-after.jpg', pos: '50% 50%', year: 2024, rooms: 9 },
  { id: 'fc-craftsman', city: 'Falls Church', hood: 'Winter Hill',    type: 'Exterior', title: 'Historic Craftsman exterior', days: 5, price: '$16.4K', cost: 16400, src: 'img/projects/fc-craftsman-after.jpg', before: 'img/projects/fc-craftsman-before.jpg', after: 'img/projects/fc-craftsman-after.jpg', pos: '50% 50%', year: 2024, rooms: 0 },
  { id: 'oak-deck',     city: 'Oakton',       hood: 'Five Oaks',      type: 'Deck',     title: 'Deck restain + rail repaint', days: 3, price: '$3.4K', cost: 3400, src: 'img/projects/oak-deck-after.jpg', before: 'img/projects/oak-deck-before.jpg', after: 'img/projects/oak-deck-after.jpg', pos: '50% 50%', year: 2024, rooms: 0 },
  { id: 'tys-condo',    city: 'Tysons',       hood: 'Pimmit Hills',   type: 'Interior', title: 'High-rise condo full repaint', days: 3, price: '$5.1K', cost: 5100, src: 'img/projects/tys-condo-after.jpg', before: 'img/projects/tys-condo-before.jpg', after: 'img/projects/tys-condo-after.jpg', pos: '50% 50%', year: 2024, rooms: 4 },
  { id: 'gf-office',    city: 'Great Falls',  hood: 'Riverbend',      type: 'Commercial', title: 'Medical office, after-hours', days: 4, price: '$8.8K', cost: 8800, src: 'img/projects/gf-office-after.jpg', before: 'img/projects/gf-office-before.jpg', after: 'img/projects/gf-office-after.jpg', pos: '50% 50%', year: 2024, rooms: 6 },
];

function PortfolioPage({ accent, onNav, onOpen }) {
  const [type, setType] = React.useState('All');
  const [city, setCity] = React.useState('All');
  const types = ['All', 'Interior', 'Exterior', 'Commercial', 'Deck'];
  const cities = ['All', ...new Set(PROJECTS.map(p => p.city))];
  const filtered = PROJECTS.filter(p => (type === 'All' || p.type === type) && (city === 'All' || p.city === city));

  return (
    <div style={{ background: '#FAF9F4' }}>
      <PageHeader
        eyebrow={`Portfolio · ${PROJECTS.length} of 248 projects`}
        title="Before."
        italic="After."
        sub="Representative before-and-after project sets, tagged by neighborhood and priced from the actual invoice style customers ask about."
        accent={accent}
      />

      {/* Filter bar */}
      <section style={{ padding: '32px 40px', background: '#FAF9F4', borderBottom: '1px solid rgba(10,37,64,.08)', position: 'sticky', top: 73, zIndex: 10, backdropFilter: 'blur(10px)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap', fontFamily: 'Inter, sans-serif' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {types.map(t => (
              <button key={t} onClick={() => setType(t)} style={{
                padding: '8px 16px', fontSize: 13, borderRadius: 999,
                background: type === t ? '#0A2540' : 'transparent',
                color: type === t ? '#FAFAFA' : '#0A2540',
                border: type === t ? 0 : '1px solid rgba(10,37,64,.15)',
                cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500,
              }}>{t}</button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <label style={{ fontSize: 12, color: 'rgba(10,37,64,.6)' }}>City</label>
            <select value={city} onChange={e => setCity(e.target.value)} style={{
              padding: '8px 12px', fontSize: 13, fontFamily: 'inherit',
              border: '1px solid rgba(10,37,64,.15)', borderRadius: 999, background: '#fff',
            }}>
              {cities.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <span style={{ fontSize: 12, color: 'rgba(10,37,64,.6)' }}>· {filtered.length} projects</span>
          </div>
        </div>
      </section>

      <section style={{ padding: '48px 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
          {filtered.map((p, i) => {
            const spans = [[5,'4/5'],[4,'4/5'],[3,'4/5'],[4,'1/1'],[4,'1/1'],[4,'1/1']];
            const [col, ratio] = spans[i % spans.length];
            return (
              <div key={p.id} style={{ gridColumn: `span ${col}`, cursor: 'pointer' }} onClick={() => onOpen(p.id)}>
                {p.before && p.after ? (
                  <BeforeAfter srcA={p.before} srcB={p.after} ratio={ratio} />
                ) : (
                  <Photo src={p.src} objectPosition={p.pos} ratio={ratio} style={{ borderRadius: 10 }} />
                )}
                <div style={{ paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'start', fontFamily: 'Inter, sans-serif', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>{p.type} · {p.year}</div>
                    <div style={{ fontSize: 15, color: '#0A2540', fontWeight: 500, marginTop: 4 }}>{p.title}</div>
                    <div style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', marginTop: 2 }}>{p.city} · {p.hood}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(10,37,64,.7)', whiteSpace: 'nowrap' }}>
                    <div style={{ color: '#0A2540', fontWeight: 500, fontFeatureSettings: '"tnum"' }}>{p.price}</div>
                    <div style={{ marginTop: 2 }}>{p.days} days</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}

function ProjectDetail({ id, accent, onNav }) {
  const project = PROJECTS.find((proj) => proj.id === id) || PROJECTS[0];
  const { src, before, after, pos, type, city, hood, year, title, days, price, rooms } = project;
  const isExterior = type === 'Exterior';

  const detailShots = [
    { src: before || src, pos: '50% 50%', tag: 'Before' },
    { src: after || src, pos: '50% 50%', tag: 'After' },
  ];

  const story = isExterior
    ? `Full exterior repaint with pressure-wash, prime on bare wood, spray-and-back-roll on body, brush on trim and doors. ${days} days end to end, three-person crew.`
    : `${rooms || 'Interior'} room${rooms > 1 ? 's' : ''}, two coats of Benjamin Moore Aura, all trim and doors included. ${days} days with a two-person lead team.`;

  const jobCard = [
    ['Service',      type],
    ['Neighborhood', `${hood}, ${city}`],
    ['Duration',     `${days} days`],
    ['Crew lead',    CITY_DATA[city]?.lead || 'James Ortiz'],
    ['Paint',        isExterior ? 'SW Duration' : 'BM Aura'],
    ['Final cost',   price],
    ['Warranty',     isExterior ? '5 years' : '3 years'],
  ];

  return (
    <div style={{ background: '#FAF9F4' }}>
      <section style={{ padding: '40px 40px 0', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <button onClick={() => onNav('portfolio')} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(10,37,64,.7)', marginBottom: 32 }}>
            <span>←</span> All projects
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 60, alignItems: 'end', marginBottom: 48 }}>
            <div>
              <Eyebrow accent={accent}>{type} · {city}, VA · {year}</Eyebrow>
              <h1 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(40px, 5vw, 72px)', lineHeight: .98, letterSpacing: '-.025em', color: '#0A2540', margin: 0 }}>{title}</h1>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, fontFamily: 'Inter, sans-serif' }}>
              <CityStat n={`${days}d`} label="Duration" />
              <CityStat n={price} label="Final cost" />
              <CityStat n={rooms || '—'} label={rooms ? 'Rooms' : 'Exterior'} />
            </div>
          </div>
        </div>
      </section>
      <section style={{ padding: '20px 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          {before && after ? (
            <div style={{ marginBottom: 16 }}>
              <BeforeAfter srcA={before} srcB={after} ratio="4/3" />
            </div>
          ) : (
            <Photo src={src} objectPosition={pos} ratio="16/9" style={{ borderRadius: 14, marginBottom: 16 }} />
          )}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${detailShots.length}, 1fr)`, gap: 16, marginBottom: 56 }}>
            {detailShots.map((shot, idx) => (
              <div key={idx} style={{ position: 'relative' }}>
                <Photo src={shot.src} objectPosition={shot.pos} ratio="4/3" style={{ borderRadius: 10 }} />
                <span style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(10,37,64,.85)', color: '#FAFAFA', padding: '4px 10px', fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', borderRadius: 999, fontFamily: 'Inter, sans-serif', fontWeight: 600 }}>{shot.tag}</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 80 }}>
            <div>
              <Eyebrow accent={accent}>The story</Eyebrow>
              <SectionTitle size="clamp(26px, 3vw, 36px)">What we did, what it cost.</SectionTitle>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, lineHeight: 1.7, color: 'rgba(10,37,64,.75)', marginTop: 20 }}>
                {story}
              </p>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, lineHeight: 1.7, color: 'rgba(10,37,64,.75)', marginTop: 16 }}>
                Homeowner got daily progress photos through the customer portal. Final walk-through at 4pm on day {days} — two minor punch-list items, both fixed on the spot.
              </p>
            </div>
            <div style={{ background: '#0A2540', color: '#FAFAFA', padding: 40, borderRadius: 14, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 20 }}>Job card</div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <tbody>
                  {jobCard.map(([label, value]) => (
                    <tr key={label} style={{ borderBottom: '1px solid rgba(255,255,255,.08)' }}>
                      <td style={{ padding: '12px 0', color: 'rgba(255,255,255,.55)', fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase' }}>{label}</td>
                      <td style={{ padding: '12px 0', textAlign: 'right', color: '#FAFAFA', fontWeight: 500 }}>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button onClick={() => onNav('quote', { job: type.toLowerCase() })} style={{
                width: '100%', marginTop: 28, background: accent, color: '#fff', border: 0,
                padding: '14px 20px', fontSize: 14, fontWeight: 500, cursor: 'pointer',
                borderRadius: 999, fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              }}>Get a similar quote <Icon name="arrow" size={14} /></button>
            </div>
          </div>
        </div>
      </section>
      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ABOUT / CREW
// ─────────────────────────────────────────────────────────────────────────────

const CREW = [
  { name: 'Rob Simpson', title: 'Founder · Owner (retiring 2026)', years: 20, src: 'img/portrait-roller.png', pos: '50% 30%', bio: 'Started McLaren in a Reston garage in 2005 with one truck and a referral from his landlord. Twenty years later, he still answers his own phone — for now. Passing the business to his software-background nephew at the end of 2026.' },
  { name: 'Daniel Simpson', title: 'Incoming Owner · Operations', years: 2, src: 'img/crew/daniel-simpson.jpg', pos: '50% 35%', bio: 'Rob\'s nephew. Left a software job in DC to take over the business. Built the customer portal and quote tool. Unlike most contractor kids, he reads building codes for fun.' },
  { name: 'Carlos Mendez', title: 'Lead — Reston / Herndon', years: 11, src: 'img/crew-three-exterior.png', pos: '20% 50%', bio: 'Ran his own small crew before joining McLaren in 2014. Cabinet-spray specialist. Speaks English, Spanish, and tile-grout.' },
  { name: 'Luis Bravo', title: 'Lead — Arlington / Fairfax', years: 8, src: 'img/crew/luis-bravo.jpg', pos: '50% 35%', bio: 'Started as a prep apprentice, promoted to lead in 2020. The crew says his caulk lines are straighter than a laser level.' },
  { name: 'James Ortiz', title: 'Lead — McLean / Great Falls', years: 14, src: 'img/crew-exterior-ladder.png', pos: '50% 50%', bio: 'Exterior specialist. Before McLaren, spent ten years on historic restoration. He\'s the reason we don\'t flinch at 60s cedar.' },
  { name: 'Marta Flores', title: 'Scheduling & Customer Ops', years: 6, src: 'img/crew/marta-flores.jpg', pos: '50% 35%', bio: 'The person who actually sends your daily photo update. If your schedule shifts, she\'s the one calling you before you notice.' },
];

function AboutPage({ accent, onNav }) {
  return (
    <div style={{ background: '#FAF9F4' }}>
      <PageHeader
        eyebrow="About · The crew"
        title="Humans sell jobs."
        italic="So here we are."
        sub="Every person on a McLaren job is a W-2 employee on our payroll. No subcontractors, no day labor, no surprises."
        accent={accent}
      />

      {/* Rob's story — full-bleed editorial */}
      <section style={{ background: '#0A2540', color: '#FAFAFA', padding: '100px 40px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 80, alignItems: 'center' }}>
          <Photo src="/img/portrait-roller.png" objectPosition="50% 30%" ratio="4/5" style={{ borderRadius: 14 }} />
          <div>
            <Eyebrow accent={accent}>Rob Simpson · 2005 → present</Eyebrow>
            <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(36px, 4.5vw, 60px)', fontWeight: 300, lineHeight: 1.05, letterSpacing: '-.02em', margin: 0 }}>
              Started in a Reston garage.<br />
              <span style={{ fontStyle: 'italic', color: accent }}>Twenty years later,</span><br />
              same address.
            </h2>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.7, color: 'rgba(255,255,255,.8)', marginTop: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ margin: 0 }}>One truck. One ladder. One customer — my landlord, who needed a townhouse repainted and couldn't get anyone to show up. That was May 2005.</p>
              <p style={{ margin: 0 }}>Two decades in, we've painted 1,400 homes across Northern Virginia and never spent a dollar on advertising. Every job came from a neighbor, a realtor, a contractor, or a door someone held open.</p>
              <p style={{ margin: 0 }}>My nephew Daniel is taking over at the end of the year. He's already built the quote tool and the customer portal. I still walk every first-time estimate, and I'll keep doing it until I can't.</p>
            </div>
            <div style={{ marginTop: 32, fontFamily: 'Fraunces, serif', fontSize: 20, fontStyle: 'italic', color: accent, letterSpacing: '-.01em' }}>
              — Rob
            </div>
          </div>
        </div>
      </section>

      {/* Crew grid */}
      <section style={{ padding: '100px 40px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', marginBottom: 48, gap: 40 }}>
            <div>
              <Eyebrow accent={accent}>The crew</Eyebrow>
              <SectionTitle italic="truck." accent={accent}>The people on your</SectionTitle>
            </div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(10,37,64,.6)', maxWidth: 320 }}>
              When your job starts, you'll get a photo of the lead and the full crew. No strangers on your driveway.
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
            {CREW.map(c => (
              <div key={c.name} style={{ background: '#fff', border: '1px solid rgba(10,37,64,.08)', borderRadius: 12, overflow: 'hidden' }}>
                <Photo src={c.src} objectPosition={c.pos} ratio="4/5" />
                <div style={{ padding: 24, fontFamily: 'Inter, sans-serif' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
                    <div>
                      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 24, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em' }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: accent, fontWeight: 500, marginTop: 4 }}>{c.title}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 28, fontWeight: 300, color: '#0A2540', lineHeight: 1 }}>{c.years}</div>
                      <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', marginTop: 4 }}>years</div>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.55, color: 'rgba(10,37,64,.7)', marginTop: 16, marginBottom: 0 }}>{c.bio}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Credentials strip */}
      <section style={{ padding: '80px 40px', background: '#fff', borderTop: '1px solid rgba(10,37,64,.06)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Eyebrow accent={accent}>The paperwork</Eyebrow>
            <SectionTitle italic="boring, but verifiable." accent={accent} size="clamp(28px, 3.2vw, 40px)">The</SectionTitle>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, fontFamily: 'Inter, sans-serif' }}>
            {[
              { k: 'VA DPOR License', v: '#2705179336', note: 'Class A contractor, painting & drywall' },
              { k: 'SCC ID', v: 'S3762210', note: 'McLaren Painting & Design, LLC' },
              { k: 'General Liability', v: '$2M', note: 'Nationwide — COI on request' },
              { k: 'Workers Comp', v: 'Active', note: 'All W-2, no 1099 labor' },
            ].map(c => (
              <div key={c.k} style={{ padding: 28, background: '#FAF9F4', borderRadius: 12, border: '1px solid rgba(10,37,64,.08)' }}>
                <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 12 }}>{c.k}</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 28, fontWeight: 300, color: '#0A2540', letterSpacing: '-.01em', fontFeatureSettings: '"tnum"', lineHeight: 1 }}>{c.v}</div>
                <div style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', marginTop: 10 }}>{c.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}


// ============================================================
// pages-c.jsx
// ============================================================
// ─────────────────────────────────────────────────────────────────────────────
// REVIEWS — aggregated
// ─────────────────────────────────────────────────────────────────────────────

const ALL_REVIEWS = [
  { src: 'Google',   name: 'Jennifer K.',     city: 'McLean',       rating: 5, ago: '3 wks', verified: true,  svc: 'Interior',
    body: 'Quote came in at 11:42am. Rob showed up Thursday. Crew started Monday. Done by Friday. They put back every piece of furniture exactly where it was. Unreal.' },
  { src: 'Google',   name: 'David M.',        city: 'Arlington',    rating: 5, ago: '1 mo',  verified: true,  svc: 'Exterior',
    body: 'Four painters, zero subcontractors, no surprise line items. I got three quotes — McLaren wasn\'t the cheapest but they were the only one that walked the job with me first. Hired them.' },
  { src: 'Nextdoor', name: 'Priya S.',        city: 'Reston',       rating: 5, ago: '6 wks', verified: true,  svc: 'Interior',
    body: 'The live job-update page is genuinely delightful. I checked it every morning from my office. Photo of the progress, name of the lead on site that day.' },
  { src: 'Houzz',    name: 'Thomas W.',       city: 'Vienna',       rating: 5, ago: '2 mo',  verified: true,  svc: 'Exterior',
    body: '20-year-old cedar siding. I\'d had two other companies tell me "it\'s fine, just paint it." McLaren\'s lead walked me through what actually needed to be replaced first. Saved me a repaint in 3 years.' },
  { src: 'Google',   name: 'Michael R.',      city: 'Reston',       rating: 5, ago: '2 mo',  verified: true,  svc: 'Exterior',
    body: 'Cedar on a lake-facing 60s split — we\'d had two other crews punt on it. McLaren pressure-washed, primed every knot, sprayed and back-rolled. Three years in, not a single peel.' },
  { src: 'Google',   name: 'Sara L.',         city: 'Reston',       rating: 5, ago: '3 mo',  verified: true,  svc: 'Interior',
    body: 'Rob himself walked the job with me. Quote in 22 hours. They were the only company that didn\'t try to upsell me ceilings I didn\'t need.' },
  { src: 'Nextdoor', name: 'Amanda T.',       city: 'Fairfax',      rating: 5, ago: '3 mo',  verified: true,  svc: 'Interior',
    body: 'Whole-house repaint before listing. Came in $4K under the CertaPro quote, finished two days early, and my realtor said it showed like a new build.' },
  { src: 'Google',   name: 'Kevin O.',        city: 'Great Falls',  rating: 5, ago: '4 mo',  verified: true,  svc: 'Exterior',
    body: '5,200 sqft exterior with ten-foot soffits. James had three painters on it from day one. Finished in six days with zero paint on my azaleas. That\'s a miracle.' },
  { src: 'Google',   name: 'Rachel P.',       city: 'Herndon',      rating: 4, ago: '4 mo',  verified: true,  svc: 'Interior',
    body: 'Solid job, crew was friendly, finished on time. One ceiling needed a second touch-up but they came back the next week, no questions. Would hire again.' },
  { src: 'Houzz',    name: 'Mark V.',         city: 'Oakton',       rating: 5, ago: '5 mo',  verified: true,  svc: 'Deck',
    body: 'Deck restain on a 16-year-old cedar deck. Prep took them a full day — other quotes skipped it entirely. Worth the extra.' },
  { src: 'Google',   name: 'Patricia H.',     city: 'Falls Church', rating: 5, ago: '5 mo',  verified: true,  svc: 'Interior',
    body: 'Craftsman in a historic district. They handled the color approval paperwork, which I didn\'t even know was needed. Seamless.' },
  { src: 'Nextdoor', name: 'Daniel W.',       city: 'Tysons',       rating: 5, ago: '6 mo',  verified: true,  svc: 'Commercial',
    body: 'Medical office, needed the job done after 5pm on weekdays. McLaren was the only crew willing to split across four evenings. Patients never noticed.' },
];

function ReviewsPage({ accent, onNav }) {
  const [src, setSrc] = React.useState('All');
  const [rating, setRating] = React.useState('All');
  const sources = ['All', 'Google', 'Nextdoor', 'Houzz'];
  const filtered = ALL_REVIEWS.filter(r => (src === 'All' || r.src === src) && (rating === 'All' || r.rating === rating));
  const avg = (ALL_REVIEWS.reduce((s,r)=>s+r.rating,0) / ALL_REVIEWS.length).toFixed(1);

  return (
    <div style={{ background: '#FAF9F4' }}>
      {/* Hero with huge 4.9 */}
      <section style={{ padding: '60px 40px 80px', background: '#0A2540', color: '#FAFAFA' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 80, alignItems: 'center' }}>
            <div style={{ textAlign: 'center', borderRight: '1px solid rgba(255,255,255,.1)', paddingRight: 80 }}>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(120px, 18vw, 220px)', fontWeight: 300, lineHeight: .9, letterSpacing: '-.04em', color: '#FAFAFA' }}>{avg}</div>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'center', color: accent, marginTop: 8 }}>
                {[...Array(5)].map((_, i) => <Icon key={i} name="star" size={24} stroke={0} color={accent} />)}
              </div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(255,255,255,.6)', marginTop: 16, letterSpacing: '.08em', textTransform: 'uppercase' }}>across 287 reviews</div>
            </div>
            <div>
              <Eyebrow accent={accent}>Reviews</Eyebrow>
              <h1 style={{ fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(48px, 6vw, 88px)', lineHeight: .98, letterSpacing: '-.03em', margin: 0 }}>
                287 five-stars.<br />
                <span style={{ fontStyle: 'italic', color: accent }}>Zero paid</span> ones.
              </h1>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.55, color: 'rgba(255,255,255,.75)', maxWidth: 580, margin: '28px 0 36px' }}>
                Aggregated live from Google, Nextdoor, and Houzz. We never pay for reviews and we never delete them. If something went wrong, it's in here.
              </p>
              <div style={{ display: 'flex', gap: 40, fontFamily: 'Inter, sans-serif' }}>
                {[['Google', 231, 4.9], ['Nextdoor', 42, 5.0], ['Houzz', 14, 4.8]].map(([n, c, r]) => (
                  <div key={n}>
                    <div style={{ fontFamily: 'Fraunces, serif', fontSize: 28, fontWeight: 300, color: '#FAFAFA' }}>{r} <span style={{ fontSize: 14, color: 'rgba(255,255,255,.5)' }}>× {c}</span></div>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.12em', color: 'rgba(255,255,255,.55)', marginTop: 6 }}>{n}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <section style={{ padding: '24px 40px', background: '#FAF9F4', borderBottom: '1px solid rgba(10,37,64,.08)', position: 'sticky', top: 73, zIndex: 10 }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap', fontFamily: 'Inter, sans-serif' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {sources.map(s => (
              <button key={s} onClick={() => setSrc(s)} style={{
                padding: '8px 16px', fontSize: 13, borderRadius: 999,
                background: src === s ? '#0A2540' : 'transparent', color: src === s ? '#FAFAFA' : '#0A2540',
                border: src === s ? 0 : '1px solid rgba(10,37,64,.15)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500,
              }}>{s}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['All', 5, 4].map(r => (
              <button key={r} onClick={() => setRating(r)} style={{
                padding: '8px 16px', fontSize: 13, borderRadius: 999,
                background: rating === r ? '#0A2540' : 'transparent', color: rating === r ? '#FAFAFA' : '#0A2540',
                border: rating === r ? 0 : '1px solid rgba(10,37,64,.15)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500,
              }}>{r === 'All' ? 'Any rating' : `${r}★`}</button>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'rgba(10,37,64,.6)', marginLeft: 'auto' }}>{filtered.length} shown</span>
        </div>
      </section>

      {/* Masonry-style grid */}
      <section style={{ padding: '48px 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', columns: '3 360px', columnGap: 20 }}>
          {filtered.map((r, i) => (
            <div key={i} style={{
              padding: 28, background: '#fff', border: '1px solid rgba(10,37,64,.1)',
              borderRadius: 10, marginBottom: 20, breakInside: 'avoid',
              fontFamily: 'Inter, sans-serif',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 2, color: accent }}>
                  {[...Array(r.rating)].map((_, j) => <Icon key={j} name="star" size={13} stroke={0} color={accent} />)}
                  {r.rating < 5 && [...Array(5 - r.rating)].map((_, j) => <Icon key={`e${j}`} name="star" size={13} stroke={0} color="rgba(10,37,64,.15)" />)}
                </div>
                <span style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase', color: 'rgba(10,37,64,.5)', fontWeight: 600 }}>{r.src} · {r.ago}</span>
              </div>
              <p style={{ fontFamily: 'Fraunces, serif', fontSize: 18, lineHeight: 1.5, fontWeight: 300, margin: 0, marginBottom: 18, color: '#0A2540' }}>
                "{r.body}"
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, borderTop: '1px solid rgba(10,37,64,.08)', fontSize: 12 }}>
                <span style={{ color: '#0A2540', fontWeight: 500 }}>{r.name} · <span style={{ color: 'rgba(10,37,64,.6)', fontWeight: 400 }}>{r.city}, VA</span></span>
                <span style={{ fontSize: 10, letterSpacing: '.1em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>{r.svc}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BLOG — index + article
// ─────────────────────────────────────────────────────────────────────────────

const POSTS = [
  { id: 'cost-3br', category: 'Pricing', date: 'Apr 18, 2026', readMin: 7, title: 'How much does it cost to paint a 3-bedroom house in Northern Virginia?', excerpt: 'Pulled from 248 completed jobs. Median, range, what changes the number, and where quotes lie.', src: 'img/projects/mclean-blue-after.jpg', before: 'img/projects/mclean-blue-before.jpg', after: 'img/projects/mclean-blue-after.jpg', pos: '50% 50%', feature: true },
  { id: 'int-vs-ext', category: 'How-to', date: 'Apr 10, 2026', readMin: 5, title: 'Interior vs. exterior painting: how long does each take?', excerpt: 'Day-by-day breakdowns with weather delays baked in.', src: 'img/projects/gf-exterior-after.jpg', before: 'img/projects/gf-exterior-before.jpg', after: 'img/projects/gf-exterior-after.jpg', pos: '50% 50%' },
  { id: 'va-humidity', category: 'Materials', date: 'Mar 27, 2026', readMin: 6, title: 'Best paint for Virginia humidity and weather', excerpt: 'SW Duration vs BM Aura vs Regal Select — what survives a DMV August.', src: 'img/projects/reston-hq-after.jpg', before: 'img/projects/reston-hq-before.jpg', after: 'img/projects/reston-hq-after.jpg', pos: '50% 50%' },
  { id: 'move-out', category: 'How-to', date: 'Mar 14, 2026', readMin: 4, title: 'Do I need to move out during interior painting?', excerpt: 'Short answer: no. Here\'s the room-by-room logistics.', src: 'img/projects/fx-whole-after.jpg', before: 'img/projects/fx-whole-before.jpg', after: 'img/projects/fx-whole-after.jpg', pos: '50% 50%' },
  { id: 'repaint-how-often', category: 'Maintenance', date: 'Feb 28, 2026', readMin: 5, title: 'How often should you repaint the exterior of your home in DMV?', excerpt: 'By material, orientation, and age. Plus the three signs you\'re already overdue.', src: 'img/projects/fc-craftsman-after.jpg', before: 'img/projects/fc-craftsman-before.jpg', after: 'img/projects/fc-craftsman-after.jpg', pos: '50% 50%' },
  { id: 'pre-sale-roi', category: 'Selling', date: 'Feb 14, 2026', readMin: 8, title: 'Should I paint my house before selling? (ROI breakdown with DMV data)', excerpt: 'We tracked 62 pre-listing paint jobs against final sale prices.', src: 'img/projects/vienna-bed-after.jpg', before: 'img/projects/vienna-bed-before.jpg', after: 'img/projects/vienna-bed-after.jpg', pos: '50% 50%' },
  { id: 'prep-shortcuts', category: 'How-to', date: 'Jan 30, 2026', readMin: 6, title: 'How to prep walls for painting — and why professionals skip steps you shouldn\'t', excerpt: 'The five prep steps every painter should do, and what happens when they don\'t.', src: 'img/projects/arl-ceiling-after.jpg', before: 'img/projects/arl-ceiling-before.jpg', after: 'img/projects/arl-ceiling-after.jpg', pos: '50% 50%' },
  { id: 'sw-vs-bm', category: 'Materials', date: 'Jan 16, 2026', readMin: 7, title: 'Sherwin Williams vs Benjamin Moore: which is worth the money?', excerpt: 'Head-to-head on a real job, same wall, different brands. Photos at 1 year.', src: 'img/projects/herndon-feat-after.jpg', before: 'img/projects/herndon-feat-before.jpg', after: 'img/projects/herndon-feat-after.jpg', pos: '50% 50%' },
  { id: 'commercial-hours', category: 'Commercial', date: 'Jan 03, 2026', readMin: 5, title: 'Commercial painting: how we handle offices without disrupting business', excerpt: 'After-hours scheduling, zero-VOC paints, and how to move file cabinets respectfully.', src: 'img/projects/gf-office-after.jpg', before: 'img/projects/gf-office-before.jpg', after: 'img/projects/gf-office-after.jpg', pos: '50% 50%' },
  { id: 'red-flags', category: 'How-to', date: 'Dec 21, 2025', readMin: 6, title: 'How to choose a painting contractor: 7 red flags to avoid', excerpt: 'Cash-only, no license, starts in 2 days — here\'s what to run from.', src: 'img/projects/tys-condo-after.jpg', before: 'img/projects/tys-condo-before.jpg', after: 'img/projects/tys-condo-after.jpg', pos: '50% 50%' },
];

function BlogIndex({ accent, onNav, onOpen }) {
  const feature = POSTS[0];
  const rest = POSTS.slice(1);
  return (
    <div style={{ background: '#FAF9F4' }}>
      <PageHeader eyebrow="Blog · McLaren Journal" title="Painting," italic="written down." sub="Twenty years of notes on what actually works in DMV homes — pricing, materials, prep, and the tradeoffs we live with on every job." accent={accent} />
      <section style={{ padding: '40px 40px 64px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <article onClick={() => onOpen(feature.id)} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 48, alignItems: 'center', cursor: 'pointer', padding: '40px 0', borderTop: '1px solid rgba(10,37,64,.15)', borderBottom: '1px solid rgba(10,37,64,.15)' }}>
            {feature.before && feature.after ? (
              <BeforeAfter srcA={feature.before} srcB={feature.after} ratio="4/3" />
            ) : (
              <Photo src={feature.src} objectPosition={feature.pos} ratio="4/3" style={{ borderRadius: 12 }} />
            )}
            <div style={{ fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 14 }}>Featured · {feature.category}</div>
              <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(32px, 3.6vw, 44px)', lineHeight: 1.05, fontWeight: 300, color: '#0A2540', letterSpacing: '-.02em', margin: 0 }}>{feature.title}</h2>
              <p style={{ fontSize: 16, lineHeight: 1.55, color: 'rgba(10,37,64,.7)', marginTop: 20 }}>{feature.excerpt}</p>
              <div style={{ fontSize: 12, color: 'rgba(10,37,64,.55)', marginTop: 20, display: 'flex', gap: 12 }}>
                <span>{feature.date}</span><span>·</span><span>{feature.readMin} min read</span>
              </div>
            </div>
          </article>
        </div>
      </section>
      <section style={{ padding: '0 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32 }}>
          {rest.map(p => (
            <article key={p.id} onClick={() => onOpen(p.id)} style={{ cursor: 'pointer' }}>
              {p.before && p.after ? (
                <BeforeAfter srcA={p.before} srcB={p.after} ratio="4/3" />
              ) : (
                <Photo src={p.src} objectPosition={p.pos} ratio="4/3" style={{ borderRadius: 10 }} />
              )}
              <div style={{ fontFamily: 'Inter, sans-serif', paddingTop: 16 }}>
                <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>{p.category}</div>
                <h3 style={{ fontFamily: 'Fraunces, serif', fontSize: 22, lineHeight: 1.15, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em', margin: '10px 0' }}>{p.title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.55, color: 'rgba(10,37,64,.65)', margin: 0 }}>{p.excerpt}</p>
                <div style={{ fontSize: 12, color: 'rgba(10,37,64,.5)', marginTop: 14, display: 'flex', gap: 10 }}>
                  <span>{p.date}</span><span>·</span><span>{p.readMin} min</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <CTAStrip accent={accent} onNav={onNav} />
    </div>
  );
}

function BlogArticle({ id, accent, onNav }) {
  const post = POSTS.find((entry) => entry.id === id) || POSTS[0];
  return (
    <div style={{ background: '#FAF9F4' }}>
      <section style={{ padding: '40px 40px 0', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 780, margin: '0 auto' }}>
          <button onClick={() => onNav('blog')} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontSize: 13, color: 'rgba(10,37,64,.7)', marginBottom: 32 }}>← McLaren Journal</button>
          <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 20 }}>{post.category} · {post.date} · {post.readMin} min read</div>
          <h1 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(36px, 5vw, 64px)', lineHeight: 1.05, fontWeight: 300, color: '#0A2540', letterSpacing: '-.025em', margin: 0 }}>{post.title}</h1>
          <p style={{ fontFamily: 'Fraunces, serif', fontSize: 22, lineHeight: 1.5, color: 'rgba(10,37,64,.75)', fontStyle: 'italic', fontWeight: 300, marginTop: 24 }}>{post.excerpt}</p>
        </div>
      </section>
      <section style={{ padding: '48px 40px 40px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          {post.before && post.after ? (
            <BeforeAfter srcA={post.before} srcB={post.after} ratio="4/3" />
          ) : (
            <Photo src={post.src} objectPosition={post.pos} ratio="16/9" style={{ borderRadius: 12 }} />
          )}
        </div>
      </section>
      <section style={{ padding: '40px 40px 80px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 780, margin: '0 auto', fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.75, color: 'rgba(10,37,64,.85)' }}>
          <p>If you're reading this, you probably just Googled the title. So let's skip the throat-clearing: for a typical 3-bedroom in Northern Virginia, an interior repaint of every room, ceiling, and trim lands between <strong>$8,400 and $14,800</strong>, with the median right around <strong>$10,900</strong>.</p>
          <p>That's pulled from 248 completed McLaren jobs in 2024 and 2025, across Reston, Fairfax, Arlington, McLean, Vienna, Herndon, and Great Falls. Here's what moves the number.</p>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 400, color: '#0A2540', letterSpacing: '-.015em', marginTop: 56, marginBottom: 20 }}>The four variables that actually matter</h2>
          <p><strong>Square footage.</strong> Not the home's total, the <em>wall</em> square footage. A 2,400sqft floorplan with 9-foot ceilings has roughly 5,800sqft of paintable wall. At $1.60–$2.20 per paintable sqft installed, that's $9,280–$12,760 before trim.</p>
          <p><strong>Trim, doors, ceilings.</strong> Trim adds $0.60–$1.10 per linear foot. Doors are $80–$140 each including casing. Ceilings run $1.10 per sqft of floor area if they're flat and in good shape, more if popcorn.</p>
          <p><strong>Prep condition.</strong> We use a 1–5 scale. A 1 (new drywall) adds nothing. A 4 (lots of holes, stained, peeling) adds 20–30% to labor. A 5 (wallpaper removal or lead-paint prep) is a separate quote.</p>
          <p><strong>Paint quality.</strong> We default to Benjamin Moore Aura or Sherwin Duration at around $80/gal. Cheaper contractor-grade paint saves $6–8/gal but looks tired in 18 months. We won't use it.</p>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 400, color: '#0A2540', letterSpacing: '-.015em', marginTop: 56, marginBottom: 20 }}>What cheap quotes are hiding</h2>
          <p>If you're getting a quote that's 30% below everyone else, one of three things is true: they're using contractor-grade paint, they're skipping prep, or they're going to change the number on day 3. Sometimes all three.</p>
          <p>A real quote itemizes labor hours, materials, and prep. If your quote is a single number with no breakdown, you're not looking at a quote — you're looking at a dice roll.</p>
        </div>
      </section>

      {/* Inline CTA */}
      <section style={{ padding: '0 40px 100px' }}>
        <div style={{ maxWidth: 780, margin: '0 auto', background: '#0A2540', color: '#FAFAFA', padding: 40, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 26, fontWeight: 300, letterSpacing: '-.01em' }}>Want your own number?</div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(255,255,255,.7)', marginTop: 6 }}>Instant quote in 60 seconds using the same math above.</div>
          </div>
          <button onClick={() => onNav('quote')} style={{
            background: accent, color: '#fff', border: 0, padding: '14px 24px',
            fontSize: 14, fontWeight: 500, cursor: 'pointer', borderRadius: 999,
            fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', gap: 10,
          }}>Start instant quote <Icon name="arrow" size={14} /></button>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CONTACT
// ─────────────────────────────────────────────────────────────────────────────

function ContactPage({ accent, onNav }) {
  const [sent, setSent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState(null);
  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      phone: String(fd.get('phone') || '').trim() || undefined,
      message: String(fd.get('message') || '').trim(),
      referer: typeof document !== 'undefined' ? document.referrer : undefined,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    };
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'submit_failed');
      setSent(true);
    } catch (err) {
      console.error('contact submit failed', err);
      setError('Submission failed. Please call 703-587-2670 directly.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div style={{ background: '#FAF9F4' }}>
      <PageHeader eyebrow="Contact" title="We'd rather" italic="quote you." sub="The fastest way to reach us is the instant quote tool — Rob gets texted the moment you submit. But if you need to talk first, here's every way to find us." accent={accent} />
      <section style={{ padding: '40px 40px 100px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60 }}>
          {/* Left: direct contacts */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <button onClick={() => onNav('quote')} style={{
              padding: 32, background: '#0A2540', color: '#FAFAFA', border: 0, cursor: 'pointer', textAlign: 'left',
              borderRadius: 12, fontFamily: 'Inter, sans-serif', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24,
            }}>
              <div>
                <div style={{ fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>Fastest — 60 seconds</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, letterSpacing: '-.015em', marginTop: 8 }}>Instant quote tool</div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,.65)', marginTop: 6 }}>Real price range on screen. Rob gets SMS'd instantly.</div>
              </div>
              <span style={{ fontSize: 28, color: accent }}>→</span>
            </button>
            <a href="tel:7035872670" style={{
              padding: 28, background: '#fff', border: '1px solid rgba(10,37,64,.1)', borderRadius: 12,
              fontFamily: 'Inter, sans-serif', textDecoration: 'none', color: '#0A2540',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24,
            }}>
              <div>
                <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600 }}>Phone · 7am–7pm daily</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, letterSpacing: '-.015em', marginTop: 8, fontFeatureSettings: '"tnum"' }}>703-587-2670</div>
                <div style={{ fontSize: 13, color: 'rgba(10,37,64,.6)', marginTop: 6 }}>Rob still picks up his own phone.</div>
              </div>
              <Icon name="phone" size={24} color={accent} />
            </a>
            <div style={{ padding: 28, background: '#fff', border: '1px solid rgba(10,37,64,.1)', borderRadius: 12, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 12 }}>Shop · by appointment</div>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, fontWeight: 400, color: '#0A2540', letterSpacing: '-.01em', lineHeight: 1.25 }}>2478 Ridgehampton Court<br />Reston, VA 20191</div>
              <div style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', marginTop: 12 }}>Swing by if you want to see sample boards in person.</div>
            </div>
            {/* Mini map */}
            <div style={{ height: 180, borderRadius: 12, overflow: 'hidden', background: '#0E2B4A', position: 'relative' }}>
              <svg viewBox="0 0 100 50" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                <defs>
                  <pattern id="dotgrid-c" width="2.5" height="2.5" patternUnits="userSpaceOnUse">
                    <circle cx="1.25" cy="1.25" r=".15" fill="rgba(255,255,255,.1)" />
                  </pattern>
                </defs>
                <rect width="100" height="50" fill="url(#dotgrid-c)" />
                <path d="M 10 30 Q 40 28 70 32 Q 85 34 95 30" stroke="rgba(255,255,255,.15)" strokeWidth=".3" fill="none" />
                <circle cx="50" cy="25" r="15" fill={accent} fillOpacity=".06" stroke={accent} strokeOpacity=".3" strokeWidth=".2" strokeDasharray=".6 .6" />
              </svg>
              <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 14, height: 14, borderRadius: '50%', background: accent, border: '2px solid #fff', boxShadow: `0 0 0 6px ${accent}30` }} />
              <div style={{ position: 'absolute', left: '50%', top: 'calc(50% + 18px)', transform: 'translateX(-50%)', color: '#fff', fontSize: 11, fontFamily: 'Inter, sans-serif', fontWeight: 600 }}>McLaren shop — Reston</div>
            </div>
          </div>

          {/* Right: form */}
          <div style={{ background: '#fff', border: '1px solid rgba(10,37,64,.1)', borderRadius: 12, padding: 36, fontFamily: 'Inter, sans-serif' }}>
            {!sent ? (
              <form onSubmit={handleContactSubmit}>
                <Eyebrow accent={accent}>Send a note</Eyebrow>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 30, fontWeight: 300, color: '#0A2540', letterSpacing: '-.01em', margin: '8px 0 28px' }}>Tell us about the job.</div>
                {/* Honeypot */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} aria-hidden="true" />
                {[
                  ['name', 'Your name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['zip', 'ZIP code', 'text'],
                ].map(([n, l, t]) => (
                  <label key={n} style={{ display: 'block', marginBottom: 16 }}>
                    <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(10,37,64,.6)', fontWeight: 600, marginBottom: 6 }}>{l}</div>
                    <input type={t} name={n} required={n !== 'zip' && n !== 'phone'} style={{ width: '100%', padding: '12px 14px', fontSize: 15, fontFamily: 'inherit', border: '1px solid rgba(10,37,64,.15)', borderRadius: 8, background: '#FAF9F4' }} />
                  </label>
                ))}
                <label style={{ display: 'block', marginBottom: 20 }}>
                  <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(10,37,64,.6)', fontWeight: 600, marginBottom: 6 }}>What do you need?</div>
                  <textarea rows={4} name="message" required style={{ width: '100%', padding: '12px 14px', fontSize: 15, fontFamily: 'inherit', border: '1px solid rgba(10,37,64,.15)', borderRadius: 8, background: '#FAF9F4', resize: 'vertical' }} />
                </label>
                {error && <div style={{ marginBottom: 12, padding: '10px 14px', background: '#FEE4E2', color: '#B42318', borderRadius: 8, fontSize: 13 }}>{error}</div>}
                <button type="submit" disabled={submitting} style={{
                  width: '100%', background: submitting ? 'rgba(10,37,64,.3)' : accent, color: '#fff', border: 0, padding: '16px 20px',
                  fontSize: 14, fontWeight: 500, cursor: submitting ? 'wait' : 'pointer', borderRadius: 999,
                  fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                }}>{submitting ? 'Sending…' : <>Send — Rob gets this within 60 seconds <Icon name="arrow" size={14} /></>}</button>
                <div style={{ fontSize: 11, color: 'rgba(10,37,64,.55)', marginTop: 14, textAlign: 'center' }}>Or skip the form and <button type="button" onClick={() => onNav('quote')} style={{ background: 'none', border: 0, color: accent, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit', fontSize: 'inherit', padding: 0 }}>get an instant quote</button> instead.</div>
              </form>
            ) : (
              <div style={{ padding: '40px 0', textAlign: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: accent, color: '#fff', margin: '0 auto 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>✓</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 30, fontWeight: 300, color: '#0A2540', letterSpacing: '-.01em' }}>Got it.</div>
                <p style={{ fontSize: 15, lineHeight: 1.55, color: 'rgba(10,37,64,.7)', marginTop: 12, maxWidth: 360, marginInline: 'auto' }}>Rob just got an SMS. You'll hear from him within 24 hours — usually same day.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOMER PORTAL — /portal/[slug]  (showpiece)
// ─────────────────────────────────────────────────────────────────────────────

function PortalPage({ accent, onNav }) {
  const today = 3; // of 5
  const updates = [
    { day: 'Day 1 · Mon Apr 21', time: '7:42am', title: 'Protection down', body: 'Crew arrived at 7:40am. All furniture to center, drop cloths and plastic on every floor and fixture. Starting prep after lunch.', photos: 2, by: 'Carlos Mendez', images: ['img/projects/mclean-blue-before.jpg', 'img/projects/fx-whole-before.jpg'] },
    { day: 'Day 1 · Mon Apr 21', time: '4:18pm', title: 'Prep complete', body: 'Patched 14 holes, sanded all trim, caulked the baseboard-to-floor line in the dining room (it was open). Primer on stains above the radiator. Good to paint tomorrow.', photos: 6, by: 'Carlos Mendez', images: ['img/projects/arl-ceiling-before.jpg', 'img/projects/herndon-feat-before.jpg', 'img/projects/vienna-bed-before.jpg', 'img/projects/tys-condo-before.jpg'] },
    { day: 'Day 2 · Tue Apr 22', time: '8:03am', title: 'Starting first coat', body: 'Living room and hallway first. Dining room this afternoon. Will send a color confirmation photo before we commit to coat 2.', photos: 1, by: 'Carlos Mendez', images: ['img/projects/mclean-blue-after.jpg'] },
    { day: 'Day 2 · Tue Apr 22', time: '5:47pm', title: 'First coat done', body: 'All five rooms have coat 1. Looks great. Drying overnight. Photos attached — the south wall in the den is reading a little warm, normal for coat 1. It\'ll even out with coat 2.', photos: 8, by: 'Carlos Mendez', images: ['img/projects/fx-whole-after.jpg', 'img/projects/vienna-bed-after.jpg', 'img/projects/herndon-feat-after.jpg', 'img/projects/arl-ceiling-after.jpg'] },
    { day: 'Day 3 · Wed Apr 23', time: '9:12am', title: 'Second coat in progress', body: 'On the boards by 8. Living room done, dining room in progress. On track to finish coat 2 today.', photos: 3, by: 'Carlos Mendez', images: ['img/projects/mcl-kitchen-before.jpg', 'img/projects/mcl-kitchen-after.jpg', 'img/projects/tys-condo-after.jpg'], current: true },
  ];
  const crew = [
    { name: 'Carlos Mendez', role: 'Crew lead', src: 'img/crew-three-exterior.png', pos: '20% 50%', phone: '703-555-0142' },
    { name: 'Luis Bravo', role: 'Painter · 8 yrs', src: 'img/crew/luis-bravo.jpg', pos: '50% 35%' },
    { name: 'James Ortiz', role: 'Painter · 14 yrs', src: 'img/crew-exterior-ladder.png', pos: '50% 50%' },
  ];

  return (
    <div style={{ background: '#0A2540', minHeight: '100vh', color: '#FAFAFA' }}>
      {/* Portal sub-nav */}
      <div style={{ borderBottom: '1px solid rgba(255,255,255,.08)', padding: '14px 40px', fontFamily: 'Inter, sans-serif', fontSize: 13 }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, color: 'rgba(255,255,255,.55)' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ADE80', boxShadow: '0 0 8px #4ADE80' }} />
            Job live · Project #4821 · Jennifer K. · 2204 Crestwood Ln, McLean
          </div>
          <div style={{ color: 'rgba(255,255,255,.5)' }}>portal.mclarenpainting.com/jennifer-k-4821</div>
        </div>
      </div>

      <section style={{ padding: '48px 40px 32px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <Eyebrow accent={accent}>Your job · Interior repaint · 5 rooms</Eyebrow>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr auto', gap: 40, alignItems: 'end' }}>
            <h1 style={{ fontFamily: 'Fraunces, serif', fontSize: 'clamp(44px, 5.5vw, 76px)', fontWeight: 300, letterSpacing: '-.025em', lineHeight: .98, margin: 0 }}>
              Hi Jennifer,<br />
              today is <span style={{ fontStyle: 'italic', color: accent }}>day three</span><br />
              of five.
            </h1>
            <div style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)', marginBottom: 8 }}>On-site now</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#4ADE80', boxShadow: '0 0 10px #4ADE80' }} />
                <span style={{ fontSize: 14, color: '#FAFAFA', fontWeight: 500 }}>Carlos + 2 painters</span>
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,.5)', marginTop: 6 }}>Arrived 8:02am · Last photo 12 min ago</div>
            </div>
          </div>
        </div>
      </section>

      {/* Progress bar */}
      <section style={{ padding: '16px 40px 32px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {['Prep & protect', 'Coat 1', 'Coat 2', 'Trim & doors', 'Walk-through'].map((s, i) => {
              const done = i < today;
              const current = i === today - 1;
              return (
                <div key={s} style={{ fontFamily: 'Inter, sans-serif' }}>
                  <div style={{ height: 4, background: done ? accent : 'rgba(255,255,255,.12)', borderRadius: 2, marginBottom: 10, position: 'relative' }}>
                    {current && <div style={{ position: 'absolute', right: 0, top: -4, bottom: -4, width: 12, borderRadius: 6, background: accent, boxShadow: `0 0 10px ${accent}` }} />}
                  </div>
                  <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: done ? accent : 'rgba(255,255,255,.5)', fontWeight: 600 }}>Day {i + 1}</div>
                  <div style={{ fontSize: 13, color: done ? '#FAFAFA' : 'rgba(255,255,255,.55)', marginTop: 4, fontWeight: done ? 500 : 400 }}>{s}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section style={{ padding: '24px 40px 80px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 32 }}>

          {/* Live feed */}
          <div>
            <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 20 }}>Daily updates · 5:00pm each evening</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {updates.slice().reverse().map((u, i) => {
                const fallbackImages = ['img/projects/mclean-blue-before.jpg', 'img/projects/mclean-blue-after.jpg', 'img/projects/fx-whole-before.jpg', 'img/projects/fx-whole-after.jpg'];
                const maxVisible = Math.min(u.photos, 4);
                const previewImages = (u.images || []).slice(0, maxVisible);
                const images = previewImages.length ? previewImages : [...Array(maxVisible)].map((_, j) => fallbackImages[(i + j) % fallbackImages.length]);

                return (
                <div key={i} style={{
                  background: u.current ? 'rgba(201,162,39,.08)' : 'rgba(255,255,255,.03)',
                  border: `1px solid ${u.current ? accent + '66' : 'rgba(255,255,255,.08)'}`,
                  borderRadius: 12, padding: 24, fontFamily: 'Inter, sans-serif',
                  position: 'relative', overflow: 'hidden',
                }}>
                  {u.current && <div style={{ position: 'absolute', top: 16, right: 16, fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: accent, boxShadow: `0 0 6px ${accent}` }} /> Live</div>}
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12, fontSize: 12, color: 'rgba(255,255,255,.55)' }}>
                    <span style={{ fontFeatureSettings: '"tnum"' }}>{u.day}</span>
                    <span>·</span>
                    <span style={{ color: '#FAFAFA' }}>{u.time}</span>
                  </div>
                  <div style={{ fontFamily: 'Fraunces, serif', fontSize: 24, fontWeight: 400, color: '#FAFAFA', letterSpacing: '-.01em', marginBottom: 10 }}>{u.title}</div>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: 'rgba(255,255,255,.75)', margin: 0 }}>{u.body}</p>
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(images.length, 1)}, 1fr)`, gap: 6, marginTop: 16 }}>
                    {images.map((src, j) => (
                      <div key={j} style={{ aspectRatio: '4/3', borderRadius: 6, overflow: 'hidden', position: 'relative' }}>
                        <img src={mediaSrc(src)} alt={`Project update ${j + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        {j === images.length - 1 && u.photos > images.length && <div style={{ position: 'absolute', inset: 0, background: 'rgba(10,37,64,.75)', color: '#FAFAFA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Fraunces, serif', fontSize: 20 }}>+{u.photos - images.length}</div>}
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 14, fontSize: 12, color: 'rgba(255,255,255,.55)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Posted by {u.by}</span>
                    <span>{u.photos} photos</span>
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Schedule */}
            <div style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 12, padding: 24, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 18 }}>Schedule</div>
              {[
                ['Mon Apr 21', 'Day 1 · Prep & protect', 'done'],
                ['Tue Apr 22', 'Day 2 · First coat', 'done'],
                ['Wed Apr 23', 'Day 3 · Second coat', 'today'],
                ['Thu Apr 24', 'Day 4 · Trim & doors', 'up'],
                ['Fri Apr 25', 'Day 5 · Walk-through 4pm', 'up'],
              ].map(([date, label, state]) => {
                let dotBg = 'rgba(255,255,255,.2)';
                if (state === 'done') dotBg = accent;
                else if (state === 'today') dotBg = '#4ADE80';
                return (
                  <div key={date} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 12, alignItems: 'center', padding: '10px 0', borderTop: '1px solid rgba(255,255,255,.06)' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: dotBg, boxShadow: state === 'today' ? '0 0 8px #4ADE80' : 'none' }} />
                    <div style={{ fontSize: 13, color: state === 'up' ? 'rgba(255,255,255,.55)' : '#FAFAFA' }}>{label}</div>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', fontFeatureSettings: '"tnum"' }}>{date}</div>
                  </div>
                );
              })}
            </div>

            {/* Your crew */}
            <div style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 12, padding: 24, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 18 }}>Your crew</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {crew.map(c => (
                  <div key={c.name} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 12, alignItems: 'center' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}>
                      <img src={mediaSrc(c.src)} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: c.pos }} />
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500, color: '#FAFAFA' }}>{c.name}</div>
                      <div style={{ fontSize: 11, color: 'rgba(255,255,255,.55)', marginTop: 2 }}>{c.role}</div>
                    </div>
                    {c.phone && <a href={`tel:${c.phone.replace(/-/g,'')}`} style={{ color: accent, textDecoration: 'none', fontSize: 12 }}><Icon name="phone" size={14} /></a>}
                  </div>
                ))}
              </div>
            </div>

            {/* Invoice */}
            <div style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)', borderRadius: 12, padding: 24, fontFamily: 'Inter, sans-serif' }}>
              <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: accent, fontWeight: 600, marginBottom: 18 }}>Invoice</div>
              {[
                ['Quoted', '$7,200', 'rgba(255,255,255,.55)'],
                ['Deposit (50%)', '$3,600', '#FAFAFA', 'Paid Apr 18'],
                ['Balance', '$3,600', '#FAFAFA', 'Due on walk-through'],
              ].map(([k, v, color, sub]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid rgba(255,255,255,.06)' }}>
                  <div>
                    <div style={{ fontSize: 13, color: color }}>{k}</div>
                    {sub && <div style={{ fontSize: 10, color: 'rgba(255,255,255,.45)', marginTop: 2, letterSpacing: '.04em' }}>{sub}</div>}
                  </div>
                  <div style={{ fontSize: 14, color: color, fontFeatureSettings: '"tnum"', fontWeight: 500 }}>{v}</div>
                </div>
              ))}
            </div>

            {/* Quick actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button style={{ background: 'transparent', border: '1px solid rgba(255,255,255,.2)', color: '#FAFAFA', padding: '14px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontSize: 12, fontWeight: 500 }}>Request change</button>
              <button style={{ background: accent, border: 0, color: '#fff', padding: '14px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontSize: 12, fontWeight: 500 }}>Text Carlos</button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer-lite inside portal */}
      <div style={{ padding: '24px 40px', borderTop: '1px solid rgba(255,255,255,.08)', fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(255,255,255,.45)', textAlign: 'center' }}>
        Refreshes automatically every 3 minutes · 3-yr workmanship warranty activates on final payment
      </div>
    </div>
  );
}


// ============================================================
// pages-seo.jsx
// ============================================================
// ─────────────────────────────────────────────────────────────────────────────
// SEO HANDOFF — developer-facing page with per-page metadata, JSON-LD,
// SERP previews, and implementation notes.
// ─────────────────────────────────────────────────────────────────────────────

const SEO_PAGES = [
  {
    id: 'home',
    path: '/',
    priority: 1.0,
    changefreq: 'monthly',
    h1: 'A painting quote in sixty seconds. Not five days.',
    title: 'McLaren Painting & Design — Painters in Northern Virginia | Free Instant Quote',
    desc: 'Licensed painting crew serving Reston, McLean, Arlington, Fairfax and Vienna for 20 years. Get a real price range in 60 seconds — no phone tag, no subcontractors.',
    keywords: ['painters northern virginia', 'painting company reston', 'instant painting quote', 'mclean painters', 'interior exterior painting nova'],
    schema: ['LocalBusiness', 'WebSite', 'BreadcrumbList'],
  },
  {
    id: 'quote',
    path: '/instant-quote',
    priority: 0.95,
    changefreq: 'monthly',
    h1: 'Tell us about your job.',
    title: 'Free Instant Painting Quote — 60 Seconds, No Phone Call | McLaren Painting',
    desc: 'Answer six questions and get an itemized painting estimate on screen — labor, materials, timeline, and a realistic price range. No email required to see the number.',
    keywords: ['instant painting quote', 'free painting estimate online', 'painting cost calculator virginia', 'house painting price'],
    schema: ['BreadcrumbList', 'WebPage', 'FAQPage'],
    noindex: false,
  },
  {
    id: 'services',
    path: '/services',
    priority: 0.9,
    changefreq: 'monthly',
    h1: 'Everything a paintbrush can fix, and a few things it can’t.',
    title: 'Painting Services in Northern Virginia — Interior, Exterior & Commercial | McLaren',
    desc: 'Interior painting, exterior painting, commercial work, carpentry repair, and deck refinishing across Fairfax and Arlington counties. Licensed, insured, same crew since 2005.',
    keywords: ['painting services northern virginia', 'interior painters', 'exterior painters', 'commercial painting nova'],
    schema: ['Service', 'BreadcrumbList', 'ItemList'],
  },
  {
    id: 'service-interior',
    path: '/services/interior-painting',
    priority: 0.85,
    changefreq: 'monthly',
    h1: 'Interior painting that survives family life.',
    title: 'Interior House Painters — Reston, McLean & Arlington VA | McLaren Painting',
    desc: 'Whole-house interior painting with cabinet-grade prep, Benjamin Moore & Sherwin-Williams finishes, and a three-year workmanship warranty. Average 4-bed repaint: 4–6 crew days.',
    keywords: ['interior painters reston va', 'house painters mclean', 'interior painting cost northern virginia', 'cabinet painting nova'],
    schema: ['Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'service-exterior',
    path: '/services/exterior-painting',
    priority: 0.85,
    changefreq: 'monthly',
    h1: 'Exterior paint that holds through a Virginia summer.',
    title: 'Exterior House Painting in Northern VA — Cedar, HardiePlank, Brick | McLaren',
    desc: 'Exterior repaints on cedar siding, HardiePlank, stucco and brick across Fairfax, Loudoun and Arlington. Full pressure-wash, carpentry repair, and spray-plus-backroll finish.',
    keywords: ['exterior painters northern virginia', 'cedar siding painting', 'hardieplank painters', 'exterior house painting cost va'],
    schema: ['Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'service-commercial',
    path: '/services/commercial-painting',
    priority: 0.75,
    changefreq: 'monthly',
    h1: 'Commercial painting on your schedule, not ours.',
    title: 'Commercial Painting Contractor — Offices, Retail & Medical | Northern Virginia',
    desc: 'After-hours and weekend commercial repaints for offices, medical practices, retail and HOAs. OSHA-compliant crews, certificate of insurance on file, net-30 billing.',
    keywords: ['commercial painters virginia', 'office painting nova', 'medical office painter', 'after hours commercial painting'],
    schema: ['Service', 'BreadcrumbList'],
  },
  {
    id: 'service-repair',
    path: '/services/carpentry-repair',
    priority: 0.7,
    changefreq: 'monthly',
    h1: 'We fix what the paint can’t cover.',
    title: 'Carpentry Repair & Rot Replacement — Before Painting | McLaren Painting VA',
    desc: 'Soffit, fascia, window-sill and trim repair before exterior painting. Rotted wood replaced in-kind so the new paint job actually lasts more than one season.',
    keywords: ['carpentry repair before painting', 'rotted wood replacement virginia', 'soffit repair fairfax', 'trim carpentry nova'],
    schema: ['Service', 'BreadcrumbList'],
  },
  {
    id: 'service-deck',
    path: '/services/deck-fence',
    priority: 0.7,
    changefreq: 'monthly',
    h1: 'Deck and fence work that prices prep, not just stain.',
    title: 'Deck Staining & Fence Refinishing — Cedar, Pressure-Treated | Northern Virginia',
    desc: 'Deck sanding, stripping, staining and sealing for cedar, pressure-treated and composite. Most quotes include prep day; ours does too, and it’s on the bid.',
    keywords: ['deck staining virginia', 'fence painting nova', 'cedar deck refinish', 'deck sealing reston'],
    schema: ['Service', 'BreadcrumbList'],
  },
  {
    id: 'portfolio',
    path: '/portfolio',
    priority: 0.8,
    changefreq: 'weekly',
    h1: 'Twenty years of before and after.',
    title: 'Painting Portfolio — Real Projects in Northern VA | McLaren Painting & Design',
    desc: 'Recent interior, exterior and commercial painting projects across McLean, Reston, Arlington, Vienna and Great Falls. Before-and-after photos, project duration, square footage.',
    keywords: ['painting portfolio northern virginia', 'house painting before after', 'mclean painting projects'],
    schema: ['CollectionPage', 'BreadcrumbList', 'ItemList'],
  },
  {
    id: 'project',
    path: '/portfolio/:slug',
    priority: 0.6,
    changefreq: 'yearly',
    h1: 'Project title (dynamic)',
    title: '{Project Name} — {City} VA Painting Project | McLaren Painting',
    desc: 'Dynamic per-project meta. 155-char max. Include: project type, city, key materials, duration, square footage.',
    keywords: ['dynamic — pulled from project tags'],
    schema: ['Article', 'BreadcrumbList', 'ImageGallery'],
    dynamic: true,
  },
  {
    id: 'city-reston',
    path: '/painters/reston-va',
    priority: 0.9,
    changefreq: 'monthly',
    h1: 'Painters in Reston, Virginia.',
    title: 'Reston Painters — Interior & Exterior Painting in Reston, VA | McLaren',
    desc: 'Serving Reston since 2005. 340+ homes painted from Lake Anne to Reston Station. Licensed crew, 60-second quote, three-year warranty. Free walkthrough in Reston 20190–20194.',
    keywords: ['painters reston va', 'reston house painters', 'interior painters reston virginia', 'reston exterior painting'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-mclean',
    path: '/painters/mclean-va',
    priority: 0.9,
    changefreq: 'monthly',
    h1: 'Painters in McLean, Virginia.',
    title: 'McLean VA Painters — Interior & Exterior | McLaren Painting & Design',
    desc: 'Trusted McLean painters since 2005. 280+ projects in 22101, 22102, 22106. Licensed, bonded, insured. Get a real estimate in 60 seconds before we even schedule a visit.',
    keywords: ['mclean va painters', 'painters mclean virginia', 'mclean house painting'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-arlington',
    path: '/painters/arlington-va',
    priority: 0.9,
    changefreq: 'monthly',
    h1: 'Painters in Arlington, Virginia.',
    title: 'Arlington VA Painters — Condo, Townhouse & Single-Family | McLaren',
    desc: 'Arlington painting specialists: condos, rowhouses, Colonial and Craftsman single-families. HOA paperwork handled. Serving 22201–22213 since 2005.',
    keywords: ['arlington va painters', 'arlington condo painting', 'rosslyn painters'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-fairfax',
    path: '/painters/fairfax-va',
    priority: 0.9,
    changefreq: 'monthly',
    h1: 'Painters in Fairfax, Virginia.',
    title: 'Fairfax VA House Painters — Interior & Exterior | McLaren Painting',
    desc: 'Fairfax painters with 20 years in Fairfax County. Licensed (VA 2705-14328A), insured, same crew lead on every job. Free on-site walkthrough anywhere in 22030–22039.',
    keywords: ['fairfax va painters', 'fairfax house painting', 'painters in fairfax virginia'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-vienna',
    path: '/painters/vienna-va',
    priority: 0.85,
    changefreq: 'monthly',
    h1: 'Painters in Vienna, Virginia.',
    title: 'Vienna VA Painters — Historic Home Specialists | McLaren Painting',
    desc: 'Vienna painters for historic and mid-century homes. Lead-safe certified crew, matching trim profiles, color approvals coordinated with the Town of Vienna where required.',
    keywords: ['vienna va painters', 'vienna historic home painting', 'painters vienna virginia'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-herndon',
    path: '/painters/herndon-va',
    priority: 0.85,
    changefreq: 'monthly',
    h1: 'Painters in Herndon, Virginia.',
    title: 'Herndon VA Painters — Interior & Exterior Painting | McLaren',
    desc: 'Herndon painters serving 20170 and 20171 since 2005. 4–6 day whole-house interior repaints. Licensed, insured, no subcontractors — ever.',
    keywords: ['herndon va painters', 'herndon house painters', 'painting company herndon'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'city-great-falls',
    path: '/painters/great-falls-va',
    priority: 0.85,
    changefreq: 'monthly',
    h1: 'Painters in Great Falls, Virginia.',
    title: 'Great Falls VA Painters — Estate & Custom Home Specialists | McLaren',
    desc: 'Great Falls painting crew for estate homes and custom builds in 22066. Two-story exteriors, ten-foot soffits, cedar and HardiePlank. Crew lead on every job.',
    keywords: ['great falls va painters', 'estate home painters virginia', 'great falls house painting'],
    schema: ['LocalBusiness', 'Service', 'FAQPage', 'BreadcrumbList', 'AggregateRating'],
  },
  {
    id: 'about',
    path: '/about',
    priority: 0.6,
    changefreq: 'yearly',
    h1: 'Rob McLaren and a crew of eleven.',
    title: 'About McLaren Painting & Design — Family-Owned Since 2005 | Northern VA',
    desc: 'Rob McLaren started the company in 2005. Today: 11-person licensed crew, zero subcontractors, 340+ five-star reviews, and a workshop in Herndon, VA.',
    keywords: ['mclaren painting about', 'family owned painters virginia', 'licensed painters nova'],
    schema: ['AboutPage', 'Organization', 'BreadcrumbList'],
  },
  {
    id: 'reviews',
    path: '/reviews',
    priority: 0.7,
    changefreq: 'weekly',
    h1: 'Reviews, unedited.',
    title: 'Customer Reviews — 4.9★ on Google, Nextdoor & Houzz | McLaren Painting',
    desc: '340+ verified five-star reviews from Reston, McLean, Arlington, Vienna and Fairfax homeowners. Pulled directly from Google Business Profile, Nextdoor and Houzz.',
    keywords: ['mclaren painting reviews', 'painter reviews northern virginia', 'reston painter reviews'],
    schema: ['CollectionPage', 'AggregateRating', 'Review', 'BreadcrumbList'],
  },
  {
    id: 'blog',
    path: '/journal',
    priority: 0.7,
    changefreq: 'weekly',
    h1: 'Notes from the paint aisle.',
    title: 'The Journal — Painting Guides, Color Advice & Job Stories | McLaren',
    desc: 'Honest painting guides: when to repaint, how long exterior paint actually lasts in Virginia humidity, real cost breakdowns, and field notes from 20 years of crews.',
    keywords: ['painting blog virginia', 'house painting guide', 'exterior paint lifespan', 'painting cost virginia'],
    schema: ['Blog', 'BreadcrumbList', 'ItemList'],
  },
  {
    id: 'blog-article',
    path: '/journal/:slug',
    priority: 0.5,
    changefreq: 'yearly',
    h1: 'Article title (dynamic)',
    title: '{Article Title} | McLaren Painting Journal',
    desc: 'Dynamic per-article meta from frontmatter. 155-char max. Must include publish date in OG tags for Google Discover.',
    keywords: ['dynamic — from article tags'],
    schema: ['BlogPosting', 'BreadcrumbList', 'Person (author)', 'Organization (publisher)'],
    dynamic: true,
  },
  {
    id: 'contact',
    path: '/contact',
    priority: 0.6,
    changefreq: 'yearly',
    h1: 'Say hi.',
    title: 'Contact McLaren Painting & Design — Herndon, VA | 703-587-2670',
    desc: 'Call, text, or send a note. Workshop in Herndon. Free on-site walkthroughs across Fairfax and Arlington counties. We respond to every lead within 24 hours.',
    keywords: ['mclaren painting contact', 'painters phone number virginia'],
    schema: ['ContactPage', 'LocalBusiness', 'BreadcrumbList'],
  },
  {
    id: 'portal',
    path: '/portal',
    priority: 0.1,
    changefreq: 'never',
    h1: 'Your project, day by day.',
    title: 'Customer Portal | McLaren Painting',
    desc: 'Authenticated customer portal — crawlers should not index.',
    keywords: [],
    schema: ['WebPage'],
    noindex: true,
  },
];

// ─── JSON-LD templates ────────────────────────────────────────────────────────

const SCHEMA_LOCAL_BUSINESS = `{
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": "https://mclarenpainting.com/#business",
  "name": "McLaren Painting & Design",
  "alternateName": "McLaren Painting",
  "image": "https://mclarenpainting.com/img/og-default.jpg",
  "logo": "https://mclarenpainting.com/img/logo.png",
  "url": "https://mclarenpainting.com",
  "telephone": "+1-703-587-2670",
  "priceRange": "$$",
  "email": "hello@mclarenpainting.com",
  "foundingDate": "2005",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "337 Elden Street, Suite 104",
    "addressLocality": "Herndon",
    "addressRegion": "VA",
    "postalCode": "20170",
    "addressCountry": "US"
  },
  "geo": { "@type": "GeoCoordinates", "latitude": 38.9695, "longitude": -77.3861 },
  "areaServed": [
    { "@type": "City", "name": "Reston" },
    { "@type": "City", "name": "McLean" },
    { "@type": "City", "name": "Arlington" },
    { "@type": "City", "name": "Fairfax" },
    { "@type": "City", "name": "Vienna" },
    { "@type": "City", "name": "Herndon" },
    { "@type": "City", "name": "Great Falls" }
  ],
  "openingHoursSpecification": [
    { "@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday"], "opens": "07:00", "closes": "18:00" },
    { "@type": "OpeningHoursSpecification", "dayOfWeek": "Saturday", "opens": "08:00", "closes": "14:00" }
  ],
  "sameAs": [
    "https://www.google.com/maps/place/mclaren-painting",
    "https://www.houzz.com/pro/mclaren-painting",
    "https://nextdoor.com/pages/mclaren-painting",
    "https://www.facebook.com/mclarenpainting"
  ],
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.9",
    "reviewCount": "340",
    "bestRating": "5"
  },
  "hasCredential": [
    { "@type": "EducationalOccupationalCredential", "name": "Virginia Class A Contractor License", "credentialCategory": "license", "identifier": "VA-2705-14328A" },
    { "@type": "EducationalOccupationalCredential", "name": "EPA Lead-Safe Certified Firm", "credentialCategory": "certification" }
  ]
}`;

const SCHEMA_SERVICE = `{
  "@context": "https://schema.org",
  "@type": "Service",
  "serviceType": "Interior House Painting",
  "provider": { "@id": "https://mclarenpainting.com/#business" },
  "areaServed": { "@type": "State", "name": "Virginia" },
  "name": "Interior Painting — Northern Virginia",
  "description": "Whole-house interior painting with cabinet-grade prep and a three-year workmanship warranty.",
  "offers": {
    "@type": "Offer",
    "priceSpecification": {
      "@type": "PriceSpecification",
      "priceCurrency": "USD",
      "minPrice": "2400",
      "maxPrice": "18000"
    }
  },
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "Interior painting services",
    "itemListElement": [
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Single room repaint" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Whole-home repaint" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Cabinet refinishing" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Trim and crown molding" } }
    ]
  }
}`;

const SCHEMA_FAQ = `{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How much does it cost to paint the interior of a house in Northern Virginia?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "A whole-home interior repaint in Northern Virginia typically runs $6,500–$14,000 for a 4-bedroom home, depending on ceiling height, trim complexity, and prep required. Our instant-quote tool gives a real range in 60 seconds."
      }
    },
    {
      "@type": "Question",
      "name": "Do you use subcontractors?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. Every McLaren job is completed by our W-2 employees. The same crew lead is on site from walkthrough to walk-out."
      }
    },
    {
      "@type": "Question",
      "name": "How long does an exterior paint job last in Virginia?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Properly prepped exterior paint on HardiePlank lasts 10–15 years in Northern Virginia; cedar siding 7–10 years; stucco 12–18 years. Prep, not paint, is the variable."
      }
    }
  ]
}`;

const SCHEMA_REVIEW = `{
  "@context": "https://schema.org",
  "@type": "Review",
  "itemReviewed": { "@id": "https://mclarenpainting.com/#business" },
  "author": { "@type": "Person", "name": "Jennifer K." },
  "datePublished": "2025-03-14",
  "reviewBody": "Quote came in at 11:42am. Rob showed up Thursday. Crew started Monday. Done by Friday. Unreal.",
  "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" }
}`;

const SCHEMA_BREADCRUMB = `{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",     "item": "https://mclarenpainting.com/" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://mclarenpainting.com/services" },
    { "@type": "ListItem", "position": 3, "name": "Interior Painting", "item": "https://mclarenpainting.com/services/interior-painting" }
  ]
}`;

const SCHEMA_EXAMPLES = [
  { key: 'LocalBusiness',  label: 'LocalBusiness (global — in root layout)', body: SCHEMA_LOCAL_BUSINESS, use: 'Inject once in the root <head>. Sitewide. This is the single highest-impact piece of structured data for a local service business.' },
  { key: 'Service',        label: 'Service (per service page)',               body: SCHEMA_SERVICE,        use: 'One per /services/* page. Adjust serviceType and price range per service.' },
  { key: 'FAQPage',        label: 'FAQPage (service + city pages)',           body: SCHEMA_FAQ,            use: 'Each service page and city page should expose 4–6 questions. Mirror real questions from the quote tool and contact form.' },
  { key: 'Review',         label: 'Review (individual — on reviews page)',    body: SCHEMA_REVIEW,         use: 'Do NOT put individual Review schema on every page. AggregateRating goes sitewide (inside LocalBusiness); individual Review entities go only on /reviews.' },
  { key: 'BreadcrumbList', label: 'BreadcrumbList (every sub-page)',          body: SCHEMA_BREADCRUMB,     use: 'Every page deeper than root. Enables the gray breadcrumb line under the SERP title.' },
];

// ─── SERP preview ─────────────────────────────────────────────────────────────

function SerpPreview({ page, domain = 'mclarenpainting.com' }) {
  const urlPath = page.path === '/' ? '' : page.path;
  const crumbs = urlPath.split('/').filter(Boolean);
  return (
    <div style={{
      background: '#fff', border: '1px solid #dadce0', borderRadius: 8, padding: '20px 24px',
      fontFamily: 'arial, sans-serif', maxWidth: 600,
    }}>
      {/* Site name + url row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <div style={{
          width: 26, height: 26, borderRadius: '50%', background: '#0A2540', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 600, fontFamily: 'Fraunces, serif',
        }}>M</div>
        <div>
          <div style={{ fontSize: 14, color: '#202124', lineHeight: 1.2 }}>McLaren Painting & Design</div>
          <div style={{ fontSize: 12, color: '#5f6368', lineHeight: 1.2, display: 'flex', alignItems: 'center', gap: 4 }}>
            https://{domain}
            {crumbs.map((c, i) => (
              <React.Fragment key={i}>
                <span>›</span><span>{c}</span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      {/* Title */}
      <div style={{
        fontSize: 20, lineHeight: 1.3, color: '#1a0dab', fontWeight: 400,
        marginTop: 4, cursor: 'pointer', textDecoration: 'none',
      }}>
        {page.title.length > 60 ? page.title.slice(0, 57) + '…' : page.title}
      </div>
      {/* Description */}
      <div style={{
        fontSize: 14, color: '#4d5156', lineHeight: 1.58, marginTop: 4,
      }}>
        {page.desc.length > 155 ? page.desc.slice(0, 152) + '…' : page.desc}
      </div>
      {/* Optional: rating pill */}
      {page.schema && page.schema.includes('AggregateRating') && (
        <div style={{ fontSize: 14, color: '#4d5156', marginTop: 6 }}>
          <span style={{ color: '#f57c00' }}>★★★★★</span>
          <span style={{ fontWeight: 600, marginLeft: 4 }}>Rating: 4.9</span>
          <span style={{ color: '#5f6368' }}> · 340 reviews</span>
        </div>
      )}
    </div>
  );
}

// ─── Code block ───────────────────────────────────────────────────────────────

function CodeBlock({ code, label }) {
  const [copied, setCopied] = React.useState(false);
  const onCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return (
    <div style={{
      background: '#0A2540', borderRadius: 10, overflow: 'hidden',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      border: '1px solid rgba(10,37,64,.15)',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,.08)',
        fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.08em',
        textTransform: 'uppercase', color: 'rgba(250,250,250,.55)',
      }}>
        <span>{label}</span>
        <button onClick={onCopy} style={{
          background: copied ? 'rgba(34,160,107,.25)' : 'rgba(255,255,255,.08)',
          color: copied ? '#6DE3A9' : 'rgba(250,250,250,.85)',
          border: 0, padding: '5px 10px', fontSize: 11, fontWeight: 500, borderRadius: 999,
          cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '.04em', textTransform: 'uppercase',
        }}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre style={{
        margin: 0, padding: '18px 20px', color: '#E3F1FF', fontSize: 12.5, lineHeight: 1.6,
        overflowX: 'auto', whiteSpace: 'pre', tabSize: 2,
      }}>{code}</pre>
    </div>
  );
}

// ─── Status pill ──────────────────────────────────────────────────────────────

function StatusPill({ state, label }) {
  const tones = {
    missing:  { bg: 'rgba(220,38,38,.08)',  color: '#B91C1C', border: 'rgba(220,38,38,.18)' },
    partial:  { bg: 'rgba(234,179,8,.1)',   color: '#854D0E', border: 'rgba(234,179,8,.22)' },
    present:  { bg: 'rgba(34,160,107,.1)',  color: '#156B45', border: 'rgba(34,160,107,.22)' },
    info:     { bg: 'rgba(10,37,64,.06)',   color: '#0A2540', border: 'rgba(10,37,64,.12)' },
  }[state] || { bg: 'rgba(10,37,64,.06)', color: '#0A2540', border: 'rgba(10,37,64,.12)' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '3px 10px', fontSize: 11, fontWeight: 500, letterSpacing: '.04em',
      background: tones.bg, color: tones.color, border: `1px solid ${tones.border}`,
      borderRadius: 999, fontFamily: 'Inter, sans-serif', textTransform: 'uppercase',
    }}>
      {label}
    </span>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

function SEOHandoffPage({ accent, onNav }) {
  const [selectedSchema, setSelectedSchema] = React.useState('LocalBusiness');
  const [selectedPageIdx, setSelectedPageIdx] = React.useState(0);
  const schema = SCHEMA_EXAMPLES.find((s) => s.key === selectedSchema);
  const currentSerp = SEO_PAGES[selectedPageIdx];

  return (
    <div style={{ background: '#FAF9F4' }}>
      {/* Header band */}
      <section style={{
        background: 'linear-gradient(180deg, #0A2540 0%, #0d2c4d 100%)',
        color: '#FAFAFA', padding: '72px 40px 88px',
      }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
            <StatusPill state="info" label="Developer Handoff · v1" />
            <span style={{
              fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(250,250,250,.45)',
              letterSpacing: '.04em',
            }}>Last updated {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <h1 style={{
            fontFamily: 'Fraunces, serif', fontWeight: 300, fontSize: 'clamp(40px, 5.2vw, 72px)',
            lineHeight: 1.02, letterSpacing: '-.025em', margin: 0, maxWidth: 1040,
          }}>
            SEO handoff <span style={{ fontStyle: 'italic', color: accent }}>spec.</span>
          </h1>
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 18, lineHeight: 1.55,
            color: 'rgba(250,250,250,.75)', maxWidth: 680, marginTop: 22, marginBottom: 0,
          }}>
            Everything a developer needs to ship this design with search-engine parity:
            per-page titles and descriptions, structured data templates, URL structure,
            and the non-negotiable infrastructure checklist.
          </p>
          <div style={{ display: 'flex', gap: 28, marginTop: 40, flexWrap: 'wrap' }}>
            {[
              ['URLs', SEO_PAGES.length, 'unique routes'],
              ['JSON-LD', SCHEMA_EXAMPLES.length, 'schema templates'],
              ['Service areas', '7', 'city landing pages'],
              ['Core Web Vitals', 'Target 90+', 'on mobile PSI'],
            ].map(([l, v, s]) => (
              <div key={l} style={{ borderLeft: `2px solid ${accent}`, paddingLeft: 16 }}>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: 'rgba(250,250,250,.5)', fontWeight: 500 }}>{l}</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 300, letterSpacing: '-.02em', lineHeight: 1.1, marginTop: 4 }}>{v}</div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: 'rgba(250,250,250,.5)', marginTop: 2 }}>{s}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Current state audit */}
      <section style={{ padding: '72px 40px', background: '#FAF9F4', borderBottom: '1px solid rgba(10,37,64,.08)' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <SectionHead
            label="01 · Current state"
            title={<>What this <span style={{ fontStyle: 'italic' }}>prototype</span> ships with.</>}
            accent={accent}
          />
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.65,
            color: 'rgba(10,37,64,.72)', maxWidth: 720, marginTop: 8, marginBottom: 40,
          }}>
            A hi-fi React prototype — one client-rendered HTML file, one URL, one &lt;title&gt;. It's
            designed to evaluate experience, not to rank. The table below is what a developer should
            wire up during the Next.js / Astro rebuild.
          </p>

          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16,
            fontFamily: 'Inter, sans-serif',
          }}>
            {[
              { state: 'partial', label: 'Semantic HTML', note: 'H1/H2/section/nav/footer correctly used throughout. Good.' },
              { state: 'present', label: 'Mobile-ready layout', note: 'Responsive grid, viewport meta, touch-friendly CTAs.' },
              { state: 'missing', label: 'Unique URLs per page', note: 'All 24 pages share one route. Biggest blocker.' },
              { state: 'missing', label: 'Server-rendered HTML', note: 'Content only exists after Babel + React mount.' },
              { state: 'missing', label: 'Per-page <title> & <meta>', note: 'Only one sitewide title. No descriptions, no OG tags.' },
              { state: 'missing', label: 'Structured data (JSON-LD)', note: 'None. LocalBusiness + Service + Review are required.' },
              { state: 'missing', label: 'Sitemap.xml & robots.txt', note: 'Not generated.' },
              { state: 'partial', label: 'Image optimization', note: 'Project and crew assets are live. A future pass can move them to next/image for responsive delivery.' },
            ].map((row, i) => (
              <div key={i} style={{
                background: '#fff', padding: '20px 22px', borderRadius: 12,
                border: '1px solid rgba(10,37,64,.08)',
                display: 'flex', gap: 16, alignItems: 'flex-start',
              }}>
                <StatusPill state={row.state} label={row.state} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 500, color: '#0A2540' }}>{row.label}</div>
                  <div style={{ fontSize: 13, color: 'rgba(10,37,64,.65)', marginTop: 4, lineHeight: 1.5 }}>{row.note}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Per-page metadata table */}
      <section style={{ padding: '72px 40px', background: '#fff', borderBottom: '1px solid rgba(10,37,64,.08)' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <SectionHead
            label="02 · Page-by-page spec"
            title={<>Titles, meta, URLs, <span style={{ fontStyle: 'italic' }}>schema</span>.</>}
            accent={accent}
          />
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.65,
            color: 'rgba(10,37,64,.72)', maxWidth: 720, marginTop: 8, marginBottom: 28,
          }}>
            One row per route. Titles are under 60 characters, descriptions under 155.
            Click any row to preview how it renders in Google.
          </p>

          <div style={{
            border: '1px solid rgba(10,37,64,.1)', borderRadius: 12, overflow: 'hidden',
            fontFamily: 'Inter, sans-serif',
          }}>
            {/* Header */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '140px 1.6fr 2.2fr 140px 50px',
              gap: 20, padding: '12px 20px', background: '#FAF9F4',
              borderBottom: '1px solid rgba(10,37,64,.08)',
              fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase',
              color: 'rgba(10,37,64,.55)', fontWeight: 500,
            }}>
              <div>Route</div>
              <div>&lt;title&gt;</div>
              <div>&lt;meta description&gt;</div>
              <div>Schema</div>
              <div style={{ textAlign: 'right' }}>#</div>
            </div>
            {SEO_PAGES.map((page, idx) => {
              const isActive = idx === selectedPageIdx;
              return (
                <div
                  key={page.id}
                  onClick={() => setSelectedPageIdx(idx)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '140px 1.6fr 2.2fr 140px 50px',
                    gap: 20, padding: '16px 20px',
                    borderBottom: idx === SEO_PAGES.length - 1 ? 0 : '1px solid rgba(10,37,64,.06)',
                    background: isActive ? 'rgba(0,184,169,.05)' : '#fff',
                    borderLeft: isActive ? `3px solid ${accent}` : '3px solid transparent',
                    paddingLeft: isActive ? 17 : 20,
                    cursor: 'pointer',
                    transition: 'background .2s, padding-left .2s',
                    alignItems: 'start',
                  }}
                >
                  <div>
                    <div style={{
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 12, color: '#0A2540', fontWeight: 500, wordBreak: 'break-all',
                    }}>{page.path}</div>
                    {page.dynamic && <div style={{ fontSize: 10, color: accent, marginTop: 3, letterSpacing: '.04em', textTransform: 'uppercase', fontWeight: 500 }}>Dynamic</div>}
                    {page.noindex && <div style={{ fontSize: 10, color: '#B91C1C', marginTop: 3, letterSpacing: '.04em', textTransform: 'uppercase', fontWeight: 500 }}>noindex</div>}
                  </div>
                  <div style={{ fontSize: 13, color: '#0A2540', lineHeight: 1.5 }}>
                    {page.title}
                    <div style={{ fontSize: 11, color: 'rgba(10,37,64,.45)', marginTop: 3 }}>{page.title.length} chars</div>
                  </div>
                  <div style={{ fontSize: 13, color: 'rgba(10,37,64,.72)', lineHeight: 1.5 }}>
                    {page.desc}
                    <div style={{ fontSize: 11, color: page.desc.length > 155 ? '#B91C1C' : 'rgba(10,37,64,.45)', marginTop: 3 }}>{page.desc.length} chars</div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {page.schema.map((schemaTag) => {
                      const parts = schemaTag.match(/^(.+?)\s*\((.+)\)$/);
                      const main = parts ? parts[1] : schemaTag;
                      const sub = parts ? parts[2] : null;
                      return (
                        <span key={schemaTag} title={sub ? `${main} — ${sub}` : main} style={{
                          fontSize: 10, fontWeight: 500, letterSpacing: '.04em',
                          padding: '2px 6px', borderRadius: 4,
                          background: 'rgba(10,37,64,.06)', color: 'rgba(10,37,64,.72)',
                          textTransform: 'uppercase', whiteSpace: 'nowrap',
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                        }}>
                          {main}
                          {sub && <span style={{ opacity: .55, textTransform: 'lowercase', fontWeight: 400 }}>· {sub}</span>}
                        </span>
                      );
                    })}
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 12, color: 'rgba(10,37,64,.45)', fontWeight: 500, fontFamily: 'Fraunces, serif' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                </div>
              );
            })}
          </div>

          {/* SERP preview for selected row */}
          <div style={{ marginTop: 36 }}>
            <div style={{
              fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.18em',
              textTransform: 'uppercase', color: 'rgba(10,37,64,.55)', fontWeight: 500, marginBottom: 16,
            }}>
              Google SERP preview · <span style={{ color: accent }}>{currentSerp.path}</span>
            </div>
            <SerpPreview page={currentSerp} />
          </div>
        </div>
      </section>

      {/* Structured data explorer */}
      <section style={{ padding: '72px 40px', background: '#FAF9F4', borderBottom: '1px solid rgba(10,37,64,.08)' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <SectionHead
            label="03 · Structured data"
            title={<>JSON-LD, <span style={{ fontStyle: 'italic' }}>ready to copy</span>.</>}
            accent={accent}
          />
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.65,
            color: 'rgba(10,37,64,.72)', maxWidth: 720, marginTop: 8, marginBottom: 36,
          }}>
            Five templates. The LocalBusiness block alone is worth more than any single on-page change —
            it's what powers the Knowledge Panel, Maps Pack, rating stars, and business hours in search.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 32, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {SCHEMA_EXAMPLES.map((s) => {
                const isActive = s.key === selectedSchema;
                return (
                  <button
                    key={s.key}
                    onClick={() => setSelectedSchema(s.key)}
                    style={{
                      textAlign: 'left', cursor: 'pointer',
                      background: isActive ? '#0A2540' : '#fff',
                      color: isActive ? '#fff' : '#0A2540',
                      border: `1px solid ${isActive ? '#0A2540' : 'rgba(10,37,64,.1)'}`,
                      padding: '14px 18px', borderRadius: 10, fontFamily: 'Inter, sans-serif',
                      display: 'flex', flexDirection: 'column', gap: 4,
                      transition: 'background .15s, color .15s',
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{s.key}</div>
                    <div style={{
                      fontSize: 12, color: isActive ? 'rgba(255,255,255,.65)' : 'rgba(10,37,64,.55)',
                      lineHeight: 1.4,
                    }}>{s.label.split('(')[1]?.replace(')', '') || ''}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <div style={{
                fontFamily: 'Inter, sans-serif', fontSize: 14, lineHeight: 1.6,
                color: 'rgba(10,37,64,.72)', padding: '14px 18px',
                background: 'rgba(10,37,64,.04)', borderRadius: 10, marginBottom: 16,
                borderLeft: `3px solid ${accent}`,
              }}>
                <span style={{ color: '#0A2540', fontWeight: 600 }}>When to use:</span> {schema.use}
              </div>
              <CodeBlock code={schema.body} label={`application/ld+json · ${schema.key}`} />
              <div style={{
                fontFamily: 'Inter, sans-serif', fontSize: 12,
                color: 'rgba(10,37,64,.55)', marginTop: 14, lineHeight: 1.6,
              }}>
                Drop inside <code style={{ background: 'rgba(10,37,64,.08)', padding: '2px 6px', borderRadius: 4 }}>&lt;script type="application/ld+json"&gt;</code> in the page <code style={{ background: 'rgba(10,37,64,.08)', padding: '2px 6px', borderRadius: 4 }}>&lt;head&gt;</code>. Validate with Google's Rich Results Test before shipping.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Local SEO section */}
      <section style={{ padding: '72px 40px', background: '#fff', borderBottom: '1px solid rgba(10,37,64,.08)' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <SectionHead
            label="04 · Local SEO"
            title={<>The stuff <span style={{ fontStyle: 'italic' }}>Google</span> actually ranks on.</>}
            accent={accent}
          />
          <p style={{
            fontFamily: 'Inter, sans-serif', fontSize: 16, lineHeight: 1.65,
            color: 'rgba(10,37,64,.72)', maxWidth: 720, marginTop: 8, marginBottom: 40,
          }}>
            Local service searches ("painters near me", "painters Reston VA") are won off-site more
            than on-site. Here's the work, ranked by impact.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {[
              {
                rank: '01',
                title: 'Google Business Profile',
                body: 'Claim, verify, complete every field. Photos weekly. Post updates monthly. Respond to every review within 48 hours. This single channel drives ~60% of local service-business traffic.',
                tag: 'Highest impact',
              },
              {
                rank: '02',
                title: 'NAP consistency',
                body: 'Name / Address / Phone must be byte-identical on the site, GBP, Houzz, Nextdoor, Yelp, BBB, Angi, Thumbtack, HomeAdvisor, Facebook, and the Chamber of Commerce listing.',
                tag: 'Citation signal',
              },
              {
                rank: '03',
                title: 'Review velocity',
                body: 'Ship a post-job text template that deep-links to the GBP review form. Target 4–6 new reviews/month. Recency matters more than total count after the first 100.',
                tag: 'Trust signal',
              },
              {
                rank: '04',
                title: 'City landing pages',
                body: 'Already scoped — 7 in this spec. Each needs 600+ words of unique content, local landmarks, ZIP list, and 3–5 project photos shot in that city.',
                tag: 'On-page',
              },
              {
                rank: '05',
                title: 'Schema markup',
                body: 'LocalBusiness sitewide, Service per service page, AggregateRating on every page, FAQPage on service + city pages, Review on /reviews only.',
                tag: 'On-page',
              },
              {
                rank: '06',
                title: 'Backlinks from local sources',
                body: 'Chamber of Commerce, local HOAs you’ve served, real estate agent network, the Fairfax BBB. Ten local backlinks beat a hundred generic directories.',
                tag: 'Off-page',
              },
            ].map((c) => (
              <div key={c.rank} style={{
                background: '#FAF9F4', borderRadius: 12, padding: '24px 24px 26px',
                border: '1px solid rgba(10,37,64,.08)', position: 'relative',
                display: 'flex', flexDirection: 'column', gap: 10,
              }}>
                <div style={{
                  fontFamily: 'Fraunces, serif', fontSize: 44, fontWeight: 300,
                  color: accent, letterSpacing: '-.02em', lineHeight: 1,
                }}>{c.rank}</div>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, color: '#0A2540', fontWeight: 400, letterSpacing: '-.01em', lineHeight: 1.2 }}>
                  {c.title}
                </div>
                <div style={{
                  fontFamily: 'Inter, sans-serif', fontSize: 13.5,
                  color: 'rgba(10,37,64,.72)', lineHeight: 1.6,
                }}>{c.body}</div>
                <div style={{ marginTop: 'auto', paddingTop: 14 }}>
                  <StatusPill state="info" label={c.tag} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technical checklist */}
      <section style={{ padding: '72px 40px', background: '#FAF9F4' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <SectionHead
            label="05 · Launch checklist"
            title={<>Ship list for <span style={{ fontStyle: 'italic' }}>dev + marketing</span>.</>}
            accent={accent}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 24, marginTop: 32 }}>
            {[
              {
                kind: 'Engineering',
                items: [
                  'Rebuild on Next.js (app router) or Astro; server-render every public route',
                  'Wire next/head metadata API with the per-page table in §02',
                  'Generate sitemap.xml (all 24 routes + dynamic portfolio & journal)',
                  'Add robots.txt with sitemap reference; block /portal',
                  'Canonical URLs on every page (self-referential by default)',
                  'Open Graph + Twitter card images per page (1200×630)',
                  'next/image for every photo, width + height + alt',
                  'Lazy-load below-the-fold images and animations',
                  'Hit Lighthouse 90+ on mobile for LCP, CLS, INP',
                  'Add analytics: GA4 + Search Console verification tag',
                ],
              },
              {
                kind: 'Marketing / Ops',
                items: [
                  'Claim and complete Google Business Profile (all 7 service-area cities)',
                  'Audit NAP across 15+ directories; fix every inconsistency',
                  'Ship post-job review request flow (SMS + email)',
                  'Write 600+ unique words per city landing page',
                  'Photograph 3–5 real projects per service area',
                  'Backlink outreach: Chamber, HOAs, real-estate partners',
                  'Monthly GBP post cadence (before/afters, seasonal tips)',
                  'Respond to every review within 48 hours',
                  'Quarterly rank tracking for target keywords',
                  'Annual schema + meta audit',
                ],
              },
            ].map((col) => (
              <div key={col.kind} style={{
                background: '#fff', borderRadius: 12, padding: '28px 30px',
                border: '1px solid rgba(10,37,64,.08)',
              }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 10,
                  padding: '6px 14px', borderRadius: 999,
                  background: col.kind === 'Engineering' ? 'rgba(10,37,64,.06)' : `${accent}18`,
                  color: col.kind === 'Engineering' ? '#0A2540' : accent,
                  fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 500,
                  fontFamily: 'Inter, sans-serif', marginBottom: 18,
                }}>{col.kind}</div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontFamily: 'Inter, sans-serif' }}>
                  {col.items.map((it, i) => (
                    <li key={i} style={{
                      display: 'flex', gap: 14, padding: '10px 0',
                      borderBottom: i === col.items.length - 1 ? 0 : '1px solid rgba(10,37,64,.06)',
                      fontSize: 14, color: 'rgba(10,37,64,.85)', lineHeight: 1.5,
                    }}>
                      <span style={{
                        width: 18, height: 18, borderRadius: 4,
                        border: '1.5px solid rgba(10,37,64,.18)', flexShrink: 0, marginTop: 1,
                      }} />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Back to prototype */}
          <div style={{
            marginTop: 56, padding: '32px 40px',
            background: '#0A2540', color: '#FAFAFA', borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40, flexWrap: 'wrap',
          }}>
            <div style={{ maxWidth: 600 }}>
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 24, fontWeight: 400, letterSpacing: '-.01em' }}>
                This spec is the bridge. The prototype is the design.
              </div>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: 'rgba(250,250,250,.65)', marginTop: 10, lineHeight: 1.6 }}>
                Engineers: use §02 and §03 during the rebuild. Marketing: start §04 immediately —
                it works independent of the dev timeline.
              </div>
            </div>
            <button onClick={() => onNav('home')} style={{
              background: accent, color: '#fff', border: 0,
              padding: '14px 24px', fontSize: 14, fontWeight: 500, cursor: 'pointer',
              borderRadius: 999, fontFamily: 'Inter, sans-serif', letterSpacing: '.02em',
              display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0,
            }}>
              Back to the prototype <Icon name="arrowR" size={14} color="#fff" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionHead({ label, title, accent }) {
  return (
    <>
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 16,
        fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: '.16em',
        textTransform: 'uppercase', color: accent, fontWeight: 500,
      }}>
        <span style={{ width: 24, height: 1, background: accent }} />
        {label}
      </div>
      <h2 style={{
        fontFamily: 'Fraunces, serif', fontWeight: 300,
        fontSize: 'clamp(32px, 4vw, 52px)', lineHeight: 1.05, letterSpacing: '-.025em',
        color: '#0A2540', margin: 0, maxWidth: 900,
      }}>
        {title}
      </h2>
    </>
  );
}


// ============================================================
// Root App
// ============================================================

const TWEAK_DEFAULTS = {
  accent: "#f02e19",
  heroVariant: "lead-quote",
  density: "editorial",
  showChrome: false,
};

const SERVICE_PAGES = new Set([
  "service-interior",
  "service-exterior",
  "service-commercial",
  "service-repair",
  "service-deck",
]);

const CITY_PAGES = new Set([
  "city-reston",
  "city-mclean",
  "city-arlington",
  "city-fairfax",
  "city-vienna",
  "city-herndon",
  "city-great-falls",
]);

function DesignApp() {
  const [t] = useTweaks(TWEAK_DEFAULTS);
  const [page, setPage] = useState("home");
  const [quoteSeed, setQuoteSeed] = useState(null);

  useEffect(() => {
    injectGlobalAnimations();
  }, []);

  const onNav = (id, seed) => {
    if (id === "quote") setQuoteSeed(seed ?? null);
    setPage(id);
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  };

  const openProject = (id) => {
    setQuoteSeed({ projectId: id });
    onNav("project");
  };
  const openBlogArticle = (id) => {
    setQuoteSeed({ postId: id });
    onNav("blog-article");
  };

  const showChrome = page !== "quote";
  const pageProps = { accent: t.accent, onNav };

  return (
    <div style={{ background: "#FAF9F4", minHeight: "100vh" }}>
      {showChrome && <Nav page={page} {...pageProps} />}
      {page === "home" && <Homepage heroVariant={t.heroVariant} {...pageProps} />}
      {page === "quote" && <QuoteTool initialJob={quoteSeed?.job} initialZip={quoteSeed?.zip} {...pageProps} />}
      {page === "services" && <ServicesIndex {...pageProps} />}
      {SERVICE_PAGES.has(page) && (
        <ServicePage serviceId={page.replace("service-", "")} {...pageProps} />
      )}
      {page === "portfolio" && <PortfolioPage {...pageProps} onOpen={openProject} />}
      {page === "project" && <ProjectDetail projectId={quoteSeed?.projectId} {...pageProps} />}
      {CITY_PAGES.has(page) && (
        <CityPage city={page.replace("city-", "")} {...pageProps} />
      )}
      {page === "about" && <AboutPage {...pageProps} />}
      {page === "reviews" && <ReviewsPage {...pageProps} />}
      {page === "blog" && <BlogIndex {...pageProps} onOpen={openBlogArticle} />}
      {page === "blog-article" && <BlogArticle id={quoteSeed?.postId} {...pageProps} />}
      {page === "contact" && <ContactPage {...pageProps} />}
      {page === "portal" && <PortalPage {...pageProps} />}
      {page === "seo" && <SEOHandoffPage {...pageProps} />}
      {showChrome && <Footer accent={t.accent} />}
    </div>
  );
}

export default DesignApp;

// ── named-exports ──
export {
  Nav,
  Footer,
  Homepage,
  QuoteTool,
  ServicesIndex,
  ServicePage,
  PortfolioPage,
  ProjectDetail,
  CityPage,
  AboutPage,
  ReviewsPage,
  BlogIndex,
  BlogArticle,
  ContactPage,
  PortalPage,
  SEOHandoffPage,
};
