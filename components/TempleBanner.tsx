import React, { useId } from 'react';
import { Temple3D } from './Temple3D';

/** Original drawings for the guest page banner. Decorative only. */

const TIERS = 7;
const tier = (i: number) => {
  // i = 0 is the lowest storey; each one is narrower and shorter.
  const heights = [40, 37, 34, 31, 28, 25, 22];
  const top = 330 - heights.slice(0, i + 1).reduce((a, b) => a + b, 0);
  return { y: top, h: heights[i], w: 214 - i * 17 };
};

/** South Indian temple gateway tower. */
export function Gopuram({ className = '' }: { className?: string }) {
  // Own ids per tower: a hidden tower's gradients can't be used by a visible one.
  const id = useId().replace(/:/g, '');
  const roofY = tier(TIERS - 1).y;
  return (
    <svg viewBox="0 0 300 440" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-stone`} x1="0" x2="1">
          <stop offset="0" stopColor="#B9742C" />
          <stop offset=".45" stopColor="#F6CD7F" />
          <stop offset="1" stopColor="#9A5A22" />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="0" x2="1">
          <stop offset="0" stopColor="#7C4A26" />
          <stop offset=".45" stopColor="#D9A861" />
          <stop offset="1" stopColor="#6B3C1F" />
        </linearGradient>
        <radialGradient id={`${id}-door`} cx=".5" cy=".8" r=".8">
          <stop offset="0" stopColor="#FFE7A8" />
          <stop offset=".5" stopColor="#E9A23B" />
          <stop offset="1" stopColor="#5A1912" />
        </radialGradient>
      </defs>

      {/* Roof with its row of kalasams */}
      {[-42, -28, -14, 0, 14, 28, 42].map((x) => (
        <g key={x} fill="#FFE3A1">
          <circle cx={150 + x} cy={roofY - 40 + Math.abs(x) * 0.12} r="3.6" />
          <path d={`M${149 + x} ${roofY - 54 + Math.abs(x) * 0.12}h2l1 12h-4z`} />
        </g>
      ))}
      <path d={`M92 ${roofY}C88 ${roofY - 26} 104 ${roofY - 38} 150 ${roofY - 38}S212 ${roofY - 26} 208 ${roofY}z`} fill={`url(#${id}-stone)`} />
      <path d={`M134 ${roofY}a16 20 0 0 1 32 0z`} fill="#7A2018" />
      <path d={`M141 ${roofY}a9 12 0 0 1 18 0z`} fill="#F6CD7F" />

      {/* Storeys */}
      {Array.from({ length: TIERS }, (_, i) => {
        const t = tier(i);
        const x = 150 - t.w / 2;
        const niches = 9 - i;
        const step = (t.w - 16) / niches;
        return (
          <g key={i}>
            <path d={`M${x + 5} ${t.y}h${t.w - 10}l5 ${t.h}h${-t.w}z`} fill={`url(#${id}-stone)`} />
            {Array.from({ length: niches }, (_, n) => {
              const cx = x + 8 + step * (n + 0.5);
              const mid = n === (niches - 1) / 2;
              const w = step * (mid ? 0.7 : 0.46);
              return <path key={n} d={`M${cx - w / 2} ${t.y + t.h - 5}v${-t.h * 0.38}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${t.h * 0.38}z`} fill={mid ? '#FFE7A8' : '#7A2018'} opacity={mid ? 1 : 0.72} />;
            })}
            <rect x={x - 4} y={t.y + t.h - 4} width={t.w + 8} height="4" rx="2" fill="#FFE3A1" />
            <rect x={x - 1} y={t.y + t.h} width={t.w + 2} height="2" fill="#4F1613" opacity=".5" />
          </g>
        );
      })}

      {/* Stone gateway */}
      <rect x="36" y="332" width="228" height="98" fill={`url(#${id}-base)`} />
      {[46, 68, 90, 202, 224, 246].map((x) => (
        <rect key={x} x={x} y="342" width="9" height="82" fill="#4F1613" opacity=".32" />
      ))}
      <rect x="30" y="330" width="240" height="7" rx="2" fill="#F6CD7F" />
      <path d="M122 430v-52a28 30 0 0 1 56 0v52z" fill="#4F1613" />
      <path d="M128 430v-50a22 25 0 0 1 44 0v50z" fill={`url(#${id}-door)`} />
      <rect x="22" y="428" width="256" height="12" fill="#8B5429" />
    </svg>
  );
}

/** Dusk sky, the seven hills and the temple towers. */
export function TempleScene() {
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden bg-gradient-to-b from-brand-950 via-brand-800 to-[#C4692F]" aria-hidden="true">
      <div className="absolute -bottom-24 right-[-30%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,214,130,.75),rgba(242,184,75,.28)_45%,transparent_70%)] lg:right-[6%]" />
      <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[46%] w-full">
        <path d="M0 150Q110 60 230 120T450 90T660 110T860 70T1070 105T1270 75T1440 120V260H0z" fill="#7A2018" opacity=".55" />
        <path d="M0 200Q180 120 360 175T720 160T1080 170T1440 150V260H0z" fill="#4F1613" opacity=".85" />
      </svg>
      <Gopuram className="absolute bottom-16 right-[27%] hidden h-[42%] opacity-80 lg:block" />
      <Gopuram className="absolute -right-16 bottom-24 h-[52%] opacity-40 sm:right-4 sm:opacity-80 lg:bottom-20 lg:right-[9%] lg:h-[80%] lg:opacity-100" />
      <Temple3D />
      {/* Keeps the headline readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-brand-950/80 via-brand-950/40 to-transparent md:bg-gradient-to-r md:from-brand-950/80 md:via-brand-950/20 md:to-transparent" />
    </div>
  );
}

/** Doorway garland of mango leaves and marigolds. */
export function Toran({ className = '' }: { className?: string }) {
  return (
    <svg width="100%" height="26" className={className} aria-hidden="true">
      <defs>
        <pattern id="toran" width="48" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 3Q24 9 48 3" stroke="#F2B84B" strokeWidth="2" fill="none" />
          <path d="M12 5q-5 9 0 17q5-8 0-17zM36 5q-5 9 0 17q5-8 0-17z" fill="#4E8B3A" />
          <circle cx="24" cy="8" r="4.5" fill="#F08A24" />
          <circle cx="24" cy="15" r="3.4" fill="#F2B84B" />
          <circle cx="0" cy="5" r="4.5" fill="#F2B84B" />
          <circle cx="48" cy="5" r="4.5" fill="#F2B84B" />
        </pattern>
      </defs>
      <rect width="100%" height="26" fill="url(#toran)" />
    </svg>
  );
}
