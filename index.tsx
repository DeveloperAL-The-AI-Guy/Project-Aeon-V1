import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

// --- STYLES (Component-Specific) ---

const styles = {
  stage: {
    position: 'relative' as const,
    width: '100%',
    minHeight: '600vh', // 6 Scenes roughly
  },
  // Layer 0: Void is handled by body bg
  // Layer 1: Atmosphere
  atmosphere: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none' as const,
    zIndex: 'var(--z-atmosphere)',
    opacity: 0.05,
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
  },
  // Layer 2: Orbital Engine
  orbitalSystem: {
    position: 'fixed' as const,
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '100vmax',
    height: '100vmax',
    zIndex: 'var(--z-engine)',
    pointerEvents: 'none' as const,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    // Reduced motion fallback inside CSS block below
  },
  // Layer 3: HUD / Nav
  navContainer: {
    position: 'fixed' as const,
    zIndex: 'var(--z-hud)',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none' as const, // Let clicks pass through container
  },
  navPill: {
    background: 'var(--color-surface-glass)',
    backdropFilter: 'blur(12px)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-pill)',
    padding: '0 24px',
    height: '56px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'auto' as const,
    transition: 'all 0.6s cubic-bezier(0.19, 1, 0.22, 1)',
  },
  // Layer 4: Content Scenes
  scene: {
    position: 'relative' as const,
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 'var(--z-content)',
    padding: '2rem',
  },
  // Components
  btnPrimary: {
    background: 'var(--color-text-primary)',
    color: 'var(--color-void)',
    border: 'none',
    borderRadius: 'var(--radius-pill)',
    padding: '16px 40px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    position: 'relative' as const,
    overflow: 'hidden',
    transition: 'transform 0.1s linear',
  },
  orb: {
    width: '200px',
    height: '200px',
    borderRadius: 'var(--radius-orb)',
    background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.05), transparent 60%)',
    border: '1px solid var(--color-border)',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(4px)',
    transition: 'border-color 0.3s ease',
  },
};

// --- CSS IN JS FOR ANIMATIONS (To keep file count low) ---
const AnimationStyles = () => (
  <style>{`
    /* SCROLL TIMELINE DEFINITIONS */
    @property --scroll-progress {
      syntax: '<number>';
      inherits: true;
      initial-value: 0;
    }

    /* THE ENGINE ROTATION */
    .orbital-ring {
      position: absolute;
      border: 1px solid var(--color-border);
      border-radius: 50%;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      transition: border-color 0.5s ease;
    }
    
    .ring-1 { width: 30vmin; height: 30vmin; border-style: dashed; opacity: 0.3; }
    .ring-2 { width: 50vmin; height: 50vmin; opacity: 0.5; }
    .ring-3 { width: 80vmin; height: 80vmin; border-color: rgba(255,255,255,0.04); }
    
    /* Scroll Driven Animation for Rings */
    @supports (animation-timeline: scroll()) {
      .orbital-ring {
        animation: rotate-engine linear both;
        animation-timeline: scroll(root);
      }
      .ring-1 { animation-direction: normal; animation-duration: 1ms; /* mapped to scroll */ }
      .ring-2 { animation-direction: reverse; animation-duration: 1ms; }
    }
    
    @keyframes rotate-engine {
      to { transform: translate(-50%, -50%) rotate(360deg); }
    }

    /* NAV MORPH LOGIC */
    .nav-container {
      /* Starts at bottom */
      top: unset;
      bottom: 10vh;
      animation: nav-dock linear both;
      animation-timeline: scroll(root);
      animation-range: 0vh 20vh;
    }

    @keyframes nav-dock {
      to {
        bottom: unset;
        top: 24px;
      }
    }
    
    .nav-pill {
      /* Initial large width */
      width: min(400px, 90vw);
      animation: nav-shrink linear both;
      animation-timeline: scroll(root);
      animation-range: 0vh 20vh;
    }
    
    @keyframes nav-shrink {
      to {
        width: min(600px, 95vw);
        background: rgba(18, 18, 18, 0.85);
      }
    }

    /* REVEAL SYSTEM */
    .reveal-item {
      opacity: 0;
      transform: translateY(40px);
      animation: reveal ease-out both;
      animation-timeline: view();
      animation-range: entry 10% cover 30%;
    }

    @keyframes reveal {
      to { opacity: 1; transform: translateY(0); }
    }
    
    /* PREFERS REDUCED MOTION */
    @media (prefers-reduced-motion: reduce) {
      .orbital-ring, .nav-container, .nav-pill, .reveal-item {
        animation: none !important;
        transform: none !important;
        opacity: 1 !important;
        transition: none !important;
      }
      .orbital-ring { transform: translate(-50%, -50%) !important; }
      .nav-container { top: 24px !important; bottom: unset !important; }
      .nav-pill { width: min(600px, 95vw) !important; }
    }
    
    /* HOVER STATES */
    .orbital-ring:hover { border-color: var(--color-accent-dim); }
    .interactive:hover { color: var(--color-accent); cursor: pointer; }
  `}</style>
);

// --- COMPONENT: MAGNETIC BUTTON ---
const MagneticButton = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  
  useEffect(() => {
    const btn = btnRef.current;
    if (!btn) return;
    if (window.matchMedia('(pointer: coarse)').matches) return; // Disable on touch

    const handleMouseMove = (e: MouseEvent) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      
      // Magnetic pull strength
      btn.style.transform = `translate(${x * 0.2}px, ${y * 0.2}px)`;
    };

    const handleMouseLeave = () => {
      btn.style.transform = `translate(0px, 0px)`;
    };

    btn.addEventListener('mousemove', handleMouseMove);
    btn.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      btn.removeEventListener('mousemove', handleMouseMove);
      btn.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <button 
      ref={btnRef} 
      style={styles.btnPrimary} 
      className={className}
    >
      {children}
    </button>
  );
};

// --- COMPONENT: ORBITAL BACKGROUND ---
const OrbitalEngine = () => {
  return (
    <div style={styles.orbitalSystem} className="orbital-system">
      <div className="orbital-ring ring-1"></div>
      <div className="orbital-ring ring-2"></div>
      <div className="orbital-ring ring-3"></div>
      {/* Central Axis */}
      <div style={{
        position: 'absolute',
        width: '1px',
        height: '100vh',
        background: 'linear-gradient(to bottom, transparent, var(--color-accent-dim), transparent)',
        left: '50%'
      }}></div>
    </div>
  );
};

// --- COMPONENT: NAVIGATION ---
const Nav = () => {
  return (
    <div style={styles.navContainer} className="nav-container">
      <nav style={styles.navPill} className="nav-pill">
        <span className="mono text-muted" style={{fontSize: '0.8rem'}}>AEON SYSTEM</span>
        <div style={{display: 'flex', gap: '20px'}}>
          <span className="interactive text-muted" style={{fontSize: '0.9rem'}}>METHOD</span>
          <span className="interactive text-muted" style={{fontSize: '0.9rem'}}>DATA</span>
        </div>
        <div style={{
          width: '8px', 
          height: '8px', 
          background: 'var(--color-accent)', 
          borderRadius: '50%',
          boxShadow: '0 0 10px var(--color-accent)'
        }}></div>
      </nav>
    </div>
  );
};

// --- MAIN APP ---
const App = () => {
  return (
    <>
      <AnimationStyles />
      
      {/* LAYER 0-2 */}
      <div style={styles.atmosphere}></div>
      <OrbitalEngine />
      
      {/* LAYER 3 */}
      <Nav />
      
      {/* LAYER 4: CONTENT SCENES */}
      <main style={styles.stage}>
        
        {/* SCENE 0: CALM LOAD */}
        <section style={styles.scene} id="scene-0">
          <div className="reveal-item" style={{textAlign: 'center', maxWidth: '800px'}}>
            <h1 style={{
              fontSize: 'var(--size-fluid-h1)', 
              fontWeight: 300, 
              letterSpacing: '-0.03em',
              marginBottom: 'var(--space-md)'
            }}>
              PROJECT <span style={{color: 'var(--color-accent)'}}>AEON</span>
            </h1>
            <p className="mono text-muted" style={{marginBottom: 'var(--space-lg)'}}>
              [ SYSTEM ONLINE ]<br/>
              INITIALIZING VISUAL ENGINE
            </p>
            <div style={{height: '60px', width: '1px', background: 'var(--color-border)', margin: '0 auto'}}></div>
          </div>
        </section>

        {/* SCENE 1: HERO LOCK-IN */}
        <section style={styles.scene} id="scene-1">
          <div className="reveal-item" style={{
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 'var(--space-md)',
            width: '100%',
            maxWidth: '1200px'
          }}>
            <div>
              <h2 style={{fontSize: 'var(--size-fluid-h2)', marginBottom: '1rem'}}>
                Cinematic<br/>Precision
              </h2>
            </div>
            <div style={{display: 'flex', alignItems: 'flex-end'}}>
              <p style={{
                fontSize: 'var(--size-body)', 
                lineHeight: 1.6, 
                color: 'var(--color-text-muted)',
                maxWidth: '400px'
              }}>
                A scroll-linked interaction model designed for high-density information environments.
                No layout shifts. No distractions.
              </p>
            </div>
          </div>
        </section>

        {/* SCENE 2: METHOD */}
        <section style={styles.scene} id="scene-2">
          <div style={{maxWidth: '1000px', width: '100%'}}>
            <div className="reveal-item" style={{
              borderTop: '1px solid var(--color-border)',
              paddingTop: 'var(--space-md)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: '2rem'
            }}>
              <span className="mono text-accent">01 // THE METHOD</span>
              <p style={{fontSize: '1.5rem', maxWidth: '600px', lineHeight: 1.4}}>
                We utilize orbital mechanics to visualize data hierarchy. 
                The closer to the core, the more critical the metric.
              </p>
            </div>
          </div>
        </section>

        {/* SCENE 3: PROOF (ORBS) */}
        <section style={styles.scene} id="scene-3">
          <div className="reveal-item" style={{
            display: 'flex', 
            gap: 'var(--space-md)', 
            flexWrap: 'wrap',
            justifyContent: 'center'
          }}>
            <div style={styles.orb}>
              <span style={{fontSize: '3rem', fontWeight: 600}}>98<small style={{fontSize: '1rem', color: 'var(--color-text-muted)'}}>%</small></span>
              <span className="mono text-muted" style={{marginTop: '0.5rem', fontSize: '0.8rem'}}>RETENTION</span>
            </div>
            <div style={styles.orb}>
              <span style={{fontSize: '2.5srem', fontWeight: 600}}>0<small style={{fontSize: '1rem', color: 'var(--color-text-muted)'}}>ms</small></span>
              <span className="mono text-muted" style={{marginTop: '0.5rem', fontSize: '0.8rem'}}>LATENCY</span>
            </div>
            <div style={styles.orb}>
              <span style={{fontSize: '3rem', fontWeight: 600}}>4<small style={{fontSize: '1rem', color: 'var(--color-text-muted)'}}>k</small></span>
              <span className="mono text-muted" style={{marginTop: '0.5rem', fontSize: '0.8rem'}}>RESOLUTION</span>
            </div>
          </div>
        </section>

        {/* SCENE 4: LENS */}
        <section style={styles.scene} id="scene-4">
          <div className="reveal-item" style={{
            width: '100%',
            height: '60vh',
            background: 'var(--color-surface)',
            borderRadius: 'var(--radius-panel)',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid var(--color-border)'
          }}>
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'radial-gradient(circle at center, transparent 20%, #000 100%)',
              opacity: 0.5
            }}></div>
            <h3 className="mono" style={{zIndex: 2, letterSpacing: '0.2em'}}>LENS_FOCUSED</h3>
          </div>
        </section>

        {/* SCENE 5: CONVERSION */}
        <section style={{...styles.scene, minHeight: '80vh', justifyContent: 'center'}} id="scene-5">
          <div className="reveal-item" style={{textAlign: 'center'}}>
            <h2 style={{fontSize: 'var(--size-fluid-h2)', marginBottom: 'var(--space-md)'}}>
              Ready to Initialize?
            </h2>
            <p className="text-muted" style={{marginBottom: 'var(--space-md)', maxWidth: '500px', marginInline: 'auto'}}>
              Access the full system documentation and component library.
            </p>
            <MagneticButton className="btn-primary">
              REQUEST ACCESS
            </MagneticButton>
          </div>
        </section>

        <footer style={{
          padding: '2rem', 
          textAlign: 'center', 
          borderTop: '1px solid var(--color-border)',
          opacity: 0.4
        }}>
          <p className="mono" style={{fontSize: '0.8rem'}}>SYSTEM VERSION 2.4.0 // [SECURE]</p>
        </footer>

      </main>
    </>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
