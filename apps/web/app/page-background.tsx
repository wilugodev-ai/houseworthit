'use client';

import { useId } from 'react';
import { usePathname } from 'next/navigation';
import { useBackgroundMotion } from './background-motion';
import { useLanguage } from './language';

export default function PageBackground() {
  const path = usePathname();
  const scene = (path === '/' || path.startsWith('/homebuyers')) ? 'home' : path.startsWith('/account') ? 'account' : 'investor';
  const { paused } = useBackgroundMotion();
  const id = useId().replaceAll(':', '');

  return <div className="hwi-background" data-scene={scene} data-paused={paused} aria-hidden="true">
    <div className="hwi-background-glow hwi-background-glow-one"/>
    <div className="hwi-background-glow hwi-background-glow-two"/>
    <svg className="hwi-background-canvas" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" fill="none">
      <defs>
        <pattern id={`${id}-grid`} width="96" height="96" patternUnits="userSpaceOnUse"><path d="M96 0H0V96" stroke="currentColor" strokeWidth=".6"/></pattern>
        <radialGradient id={`${id}-fade`}><stop stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
        <mask id={`${id}-mask`}><rect width="1600" height="1000" fill={`url(#${id}-fade)`}/></mask>
      </defs>
      <rect className="hwi-background-grid" width="1600" height="1000" fill={`url(#${id}-grid)`} mask={`url(#${id}-mask)`}/>
      {scene === 'account' ? <g className="hwi-background-orbits">
        {[0, 1, 2, 3, 4].map(n => <ellipse key={n} cx="1110" cy="440" rx={310 + n * 105} ry={160 + n * 58} transform={`rotate(${-30 + n * 8} 1110 440)`}/>)}
        <circle cx="1110" cy="440" r="245"/>
        <circle className="hwi-background-orbit-dot" cx="710" cy="550" r="6"/>
      </g> : <g className="hwi-background-waves">
        {Array.from({ length: 19 }, (_, n) => <path key={n} d={`M-200 ${440 + n * 25} C280 ${120 + n * 40},660 ${1020 - n * 18},1000 ${600 + n * 16} S1480 ${40 + n * 32},1800 ${330 + n * 28}`}/>)}
      </g>}
      <g className="hwi-background-particles">{Array.from({ length: 14 }, (_, n) => <circle key={n} cx={(n * 317 + 60) % 1600} cy={(n * 193 + 80) % 1000} r={n % 3 + 1}/>)}</g>
    </svg>
    <svg className="hwi-background-homes" viewBox="0 0 800 700" fill="none">
      <g className="hwi-background-home-one">
        <path d="m285 250 175-125 175 125v240H285Z"/><path d="M260 268 460 125l200 143M410 490V360h100v130M322 295h57v70h-57Zm220 0h57v70h-57Z"/>
        <path className="hwi-background-home-detail" d="M460 360v130M350 295v70m220-70v70M285 430h350M575 208v-85h40v113"/>
      </g>
      <g className="hwi-background-home-two"><path d="m65 480 100-72 100 72v150H65Zm-15 12 115-84 115 84M140 630v-85h50v85M90 505h30v35H90Zm120 0h30v35h-30Z"/></g>
      <g className="hwi-background-home-three"><circle cx="580" cy="370" r="235"/><ellipse cx="580" cy="370" rx="300" ry="190" transform="rotate(-28 580 370)"/></g>
    </svg>
    <div className="hwi-background-veil"/>
  </div>;
}

export function BackgroundMotionControl() {
  const { pausedByUser, reduced, toggle } = useBackgroundMotion();
  const { t } = useLanguage();
  const paused = pausedByUser || reduced;
  return <button type="button" className="background-motion-control" aria-pressed={paused} aria-label={t(reduced ? 'Background animation disabled by device settings' : paused ? 'Play background animation' : 'Pause background animation')} disabled={reduced} onClick={toggle}>
    <span>{t(reduced ? 'Motion off' : paused ? 'Play background' : 'Pause background')}</span>
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">{paused ? <path d="m4 2 7 5-7 5Z" fill="currentColor"/> : <path d="M4 2v10M10 2v10" stroke="currentColor" strokeWidth="2"/>}</svg>
  </button>;
}
