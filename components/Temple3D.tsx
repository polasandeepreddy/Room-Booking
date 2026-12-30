'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { TempleSceneHandle } from './templeScene';

/**
 * 3D night temple, laid over the drawn banner. It loads after the page is
 * usable; if the phone can't show it, the drawn banner simply stays.
 */
export function Temple3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || !ref.current) return;
    let scene: TempleSceneHandle | null = null;
    let gone = false;
    const timer = setTimeout(async () => {
      try {
        const { startTempleScene } = await import('./templeScene');
        if (gone || !ref.current) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scene = startTempleScene(ref.current, { still, onReady: () => setReady(true) });
      } catch (e) {
        console.warn('3D banner not available:', e);
      }
    }, 300);
    return () => {
      gone = true;
      clearTimeout(timer);
      scene?.dispose();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`} />;
}
