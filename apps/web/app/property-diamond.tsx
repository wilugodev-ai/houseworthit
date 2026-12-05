'use client';

import type { CSSProperties } from 'react';
import { useBackgroundMotion } from './background-motion';
import { useLanguage } from './language';
import { diamondFacets } from './diamond-geometry';
import './property-diamond.css';

const facets = diamondFacets();

export default function PropertyDiamond() {
  const { paused } = useBackgroundMotion();
  const { t } = useLanguage();
  return <div className="property-diamond" data-paused={paused} role="img" aria-label={t('A three-dimensional emerald diamond with gently turning glass facets')}>
    <div className="diamond-glow" aria-hidden="true"/>
    <div className="diamond-stage" aria-hidden="true"><div className="diamond-object">{facets.map((facet, i) => <span className="diamond-facet" key={i} style={{ width: facet.width, height: facet.height, transform: facet.transform, clipPath: facet.clipPath, '--facet-light': facet.light } as CSSProperties}/>)}</div></div>
    <div className="diamond-shadow" aria-hidden="true"/>
  </div>;
}
