import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';

// Smooth, contained scrolling for panels inside the one-screen room (banner bodies, the shelf list).
// The page itself never scrolls; Lenis runs on the panel's own wrapper and is driven by GSAP's ticker.
export function useLenis(ref, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const lenis = new Lenis({ wrapper: el, content: el.firstElementChild || el, smoothWheel: true, syncTouch: false, lerp: 0.14 });
    const raf = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); };
  }, [ref, enabled]);
}
