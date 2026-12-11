'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import layout from '@/lib/one/relief-layout.json';
import type { Region } from '@/lib/one/catalog';

const project = ([x, y]: number[]) => [layout.detailMatrix[0] * x + layout.detailMatrix[2] * y + layout.detailMatrix[4], layout.detailMatrix[1] * x + layout.detailMatrix[3] * y + layout.detailMatrix[5]];

export default function DetailMap({ region, selected, onSelect }: { region: Region; selected: string; onSelect: (area: string) => void }) {
  const prefix = useId().replace(/:/g, '');
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 500, height: 420 });
  const [hovered, setHovered] = useState('');
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    if (canvas.current) observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(size.width / 500, size.height / 420) || 1;
  const offsetX = (size.width - 500 * scale) / 2, offsetY = (size.height - 420 * scale) / 2;
  const areaFor = (name: string) => region.areas.find(area => area.shapes.includes(name) || (!area.shapes.length && area.name === region.name));
  const activeArea = hovered ? (hovered.startsWith('area:') ? hovered.slice(5) : '') : selected;
  const isHighlighted = (name: string) => hovered === `feature:${name}` || (!!activeArea && areaFor(name)?.name === activeArea);
  const raised = region.features.flatMap((feature, index) => isHighlighted(feature.name) ? [index] : []);
  const shape = (index: number) => `#${prefix}-detail-${index}`;
  const choose = (name: string) => { setHovered(''); onSelect(name); };
  return <div className="one-detail-map-canvas one-detail-relief-canvas" ref={canvas}>
    <svg className="one-detail-map one-detail-relief-map" style={{ '--relief-top': `url(#${prefix}-detail-top)` } as CSSProperties} viewBox="0 0 500 420" role="img" aria-label={`${region.name} 입체 상세 지도, 마우스를 올리거나 선택한 권역만 빨간색으로 표시`}>
      <title>{region.name} 행정구역과 BNI 권역</title>
      <defs>
        <linearGradient id={`${prefix}-detail-top`} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e5e7e9" /></linearGradient>
        <filter id={`${prefix}-detail-shadow`} x="-35%" y="-25%" width="170%" height="165%"><feGaussianBlur stdDeviation="5" /></filter>
        {region.features.map((feature, index) => <path key={feature.name} id={`${prefix}-detail-${index}`} d={feature.path} />)}
      </defs>
      <g className="one-relief-plane" transform={`matrix(${layout.detailMatrix.join(' ')})`}>
        <g className="one-relief-shadow" transform="translate(3 23)" filter={`url(#${prefix}-detail-shadow)`} aria-hidden="true">{region.features.map((feature, index) => <use key={feature.name} href={shape(index)} />)}</g>
        <g className="one-relief-sides" aria-hidden="true">{Array.from({ length: layout.depth }, (_, step) => layout.depth - step).map(depth => <g key={depth} transform={`translate(0 ${depth})`} fill={`rgb(${192 - depth * 2},${196 - depth * 2},${202 - depth * 2})`}>{region.features.map((feature, index) => <use key={feature.name} href={shape(index)} />)}</g>)}</g>
        <g className="one-relief-grooves" transform="translate(0 2.5)" aria-hidden="true">{region.features.map((feature, index) => <use key={feature.name} href={shape(index)} />)}</g>
        <g>{region.features.map((feature, index) => { const area = areaFor(feature.name); return <use key={feature.name} href={shape(index)} className={`one-detail-shape${area?.chapters.length ? ' one-has-chapter' : ''}${area?.name === selected ? ' is-selected' : ''}${isHighlighted(feature.name) ? ' is-highlighted' : ''}`} data-feature={feature.name} data-map-area={area?.name} onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(area ? `area:${area.name}` : `feature:${feature.name}`); }} onPointerLeave={() => setHovered('')} onClick={area ? () => choose(area.name) : undefined} />; })}</g>
        <g className="one-relief-bevels" transform="translate(0 -.8)" aria-hidden="true">{region.features.map((feature, index) => <use key={feature.name} href={shape(index)} />)}</g>
        <g className="one-relief-selected" data-has-chapter={region.areas.some(area => area.name === activeArea && area.chapters.length > 0)} aria-hidden="true">{Array.from({ length: layout.lift }, (_, lift) => <g key={lift} transform={`translate(0 ${-lift})`}>{raised.map(index => <use key={index} href={shape(index)} className="one-relief-selected-side" />)}</g>)}<g transform={`translate(0 ${-layout.lift})`}>{raised.map(index => <use key={index} href={shape(index)} className="one-relief-selected-top" />)}</g></g>
      </g>
      <g className="one-relief-leaders" aria-hidden="true">{region.areas.map(area => { const from = project([area.point[0], area.point[1] - (area.name === activeArea ? layout.lift : 0)]); const labelWidth = Math.min(115, Math.max(66, size.width * .24)); const edge = area.label.side === 'left' ? size.width * .01 + labelWidth : size.width * .99 - labelWidth; return <path key={area.name} className={activeArea === area.name ? 'is-active' : ''} d={`M${from.join(',')} L${(edge - offsetX) / scale},${(area.label.y / 100 * size.height - offsetY) / scale}`} />; })}</g>
    </svg>
    {region.areas.map(area => <button key={area.name} type="button" className={`one-detail-map-label${activeArea === area.name ? ' is-highlighted' : ''}`} style={{ [area.label.side]: '1%', top: `${area.label.y}%` }} aria-label={`${area.name}, ${area.chapters.length}개 챕터`} data-has-chapter={area.chapters.length > 0} aria-pressed={selected === area.name} onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(`area:${area.name}`); }} onPointerLeave={() => setHovered('')} onClick={() => choose(area.name)}><strong>{area.name}</strong><small>{area.chapters.length}개 챕터</small></button>)}
  </div>;
}
