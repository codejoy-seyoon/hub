'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import national from '@/lib/one/national-map.json';
import layout from '@/lib/one/relief-layout.json';
import { chaptersIn, type Catalog } from '@/lib/one/catalog';

const points: Record<string, number[]> = national.points;
const labels: Record<string, number[]> = layout.labels;
const project = ([x, y]: number[]) => [layout.matrix[0] * x + layout.matrix[2] * y + layout.matrix[4], layout.matrix[1] * x + layout.matrix[3] * y + layout.matrix[5]];

export default function NationalMap({ catalog, selected, onSelect }: { catalog: Catalog; selected: string; onSelect: (name: string) => void }) {
  const prefix = useId().replace(/:/g, '');
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 430, height: 470 });
  const [hovered, setHovered] = useState('');
  const highlighted = hovered || selected;
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    if (canvas.current) observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(size.width / 430, size.height / 470) || 1;
  const offsetX = (size.width - 430 * scale) / 2, offsetY = (size.height - 470 * scale) / 2;
  const selectedIndex = national.paths.findIndex(province => province.name === highlighted);
  const total = Object.values(catalog.regions).reduce((sum, region) => sum + chaptersIn(region).length, 0);
  const shape = (index: number) => `#${prefix}-region-${index}`;
  return <figure className="one-map-wrap" data-selected={selected} aria-label="지역을 선택하는 대한민국 입체 지도">
    <div className="one-map-heading">지역을 눌러 챕터를 만나보세요</div>
    <div className="one-national-canvas" ref={canvas}>
      <svg className="one-korea-map one-relief-map" style={{ '--relief-top': `url(#${prefix}-top)` } as CSSProperties} viewBox="0 0 430 470" role="img" aria-label="대한민국 입체 지도, 마우스를 올리거나 선택한 지역만 빨간색으로 표시">
        <defs>
          <linearGradient id={`${prefix}-top`} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e5e7e9" /></linearGradient>
          <filter id={`${prefix}-shadow`} x="-35%" y="-25%" width="170%" height="165%"><feGaussianBlur stdDeviation="5" /></filter>
          {national.paths.map((province, index) => <path key={province.name} id={`${prefix}-region-${index}`} d={province.path} />)}
        </defs>
        <g className="one-relief-plane" transform={`matrix(${layout.matrix.join(' ')})`}>
          <g className="one-relief-shadow" transform="translate(3 23)" filter={`url(#${prefix}-shadow)`} aria-hidden="true">{national.paths.map((province, index) => <use key={province.name} href={shape(index)} />)}</g>
          <g className="one-relief-sides" aria-hidden="true">{Array.from({ length: layout.depth }, (_, step) => layout.depth - step).map(depth => <g key={depth} transform={`translate(0 ${depth})`} fill={`rgb(${192 - depth * 2},${196 - depth * 2},${202 - depth * 2})`}>{national.paths.map((province, index) => <use key={province.name} href={shape(index)} />)}</g>)}</g>
          <g className="one-relief-grooves" transform="translate(0 2.5)" aria-hidden="true">{national.paths.map((province, index) => <use key={province.name} href={shape(index)} />)}</g>
          <g>{national.paths.map((province, index) => <use key={province.name} href={shape(index)} className={`one-province${chaptersIn(catalog.regions[province.name]).length ? ' one-has-chapter' : ''}${selected === province.name ? ' is-active' : ''}${highlighted === province.name ? ' is-highlighted' : ''}`} fill={`url(#${prefix}-top)`} data-area={province.name} onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(province.name); }} onPointerLeave={() => setHovered('')} onClick={catalog.regions[province.name] ? () => { setHovered(''); onSelect(province.name); } : undefined} />)}</g>
          <g className="one-relief-bevels" transform="translate(0 -.8)" aria-hidden="true">{national.paths.map((province, index) => <use key={province.name} href={shape(index)} />)}</g>
          {selectedIndex >= 0 && <g className="one-relief-selected" data-has-chapter={chaptersIn(catalog.regions[highlighted]).length > 0} aria-hidden="true">{Array.from({ length: layout.lift }, (_, lift) => <use key={lift} href={shape(selectedIndex)} transform={`translate(0 ${-lift})`} className="one-relief-selected-side" />)}<use href={shape(selectedIndex)} transform={`translate(0 ${-layout.lift})`} className="one-relief-selected-top" /></g>}
        </g>
        <g className="one-relief-leaders" aria-hidden="true">{Object.keys(catalog.regions).filter(name => points[name] && labels[name]).map(name => { const point = project([points[name][0], points[name][1] - (highlighted === name ? layout.lift : 0)]); const label = labels[name]; return <path key={name} className={highlighted === name ? 'is-active' : ''} d={`M${point.join(',')} L${(label[0] / 430 * size.width - offsetX) / scale},${(label[1] / 470 * size.height - offsetY) / scale}`} />; })}</g>
      </svg>
      {Object.entries(catalog.regions).filter(([name]) => labels[name]).map(([name, region]) => <button key={name} type="button" className={`one-national-label${highlighted === name ? ' is-highlighted' : ''}`} style={{ left: `${labels[name][0] / 430 * 100}%`, top: `${labels[name][1] / 470 * 100}%` }} aria-label={`${name} 상세 지도, ${chaptersIn(region).length}개 챕터`} data-has-chapter={chaptersIn(region).length > 0} aria-pressed={selected === name} onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(name); }} onPointerLeave={() => setHovered('')} onClick={() => { setHovered(''); onSelect(name); }}><strong>{name}</strong><small>{chaptersIn(region).length}개 챕터</small></button>)}
    </div>
    <figcaption className="one-map-caption">공개 목록 · {Object.keys(catalog.regions).length}개 지역 · {total}개 챕터</figcaption>
  </figure>;
}
