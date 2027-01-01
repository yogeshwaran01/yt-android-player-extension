const SVG_NS = 'http://www.w3.org/2000/svg';

type SvgNodeSpec =
  | { tag: 'path'; attrs: Record<string, string> }
  | { tag: 'circle'; attrs: Record<string, string> }
  | { tag: 'rect'; attrs: Record<string, string> }
  | { tag: 'polygon'; attrs: Record<string, string> };

interface IconDefinition {
  filled?: boolean;
  nodes: SvgNodeSpec[];
}

const ICON_DEFINITIONS = {
  play: {
    filled: true,
    nodes: [{ tag: 'polygon', attrs: { points: '7,4 20,12 7,20' } }]
  },
  pause: {
    filled: true,
    nodes: [
      { tag: 'rect', attrs: { x: '6', y: '4', width: '4', height: '16', rx: '1' } },
      { tag: 'rect', attrs: { x: '14', y: '4', width: '4', height: '16', rx: '1' } }
    ]
  },
  rewind: {
    nodes: [
      { tag: 'path', attrs: { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' } },
      { tag: 'path', attrs: { d: 'M3 3v5h5' } }
    ]
  },
  forward: {
    nodes: [
      { tag: 'path', attrs: { d: 'M21 12a9 9 0 1 1-3-6.7L21 8' } },
      { tag: 'path', attrs: { d: 'M21 3v5h-5' } }
    ]
  },
  fullscreenEnter: {
    nodes: [
      {
        tag: 'path',
        attrs: {
          d: 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3'
        }
      }
    ]
  },
  fullscreenExit: {
    nodes: [
      {
        tag: 'path',
        attrs: {
          d: 'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3'
        }
      }
    ]
  },
  lock: {
    nodes: [
      { tag: 'rect', attrs: { x: '5', y: '11', width: '14', height: '10', rx: '2' } },
      { tag: 'path', attrs: { d: 'M8 11V7a4 4 0 0 1 8 0v4' } }
    ]
  },
  unlock: {
    nodes: [
      { tag: 'rect', attrs: { x: '5', y: '11', width: '14', height: '10', rx: '2' } },
      { tag: 'path', attrs: { d: 'M8 11V7a4 4 0 0 1 7.6-1.7' } }
    ]
  },
  gesture: {
    nodes: [
      { tag: 'path', attrs: { d: 'M18 11V6a2 2 0 0 0-4 0v4' } },
      { tag: 'path', attrs: { d: 'M14 10V4a2 2 0 0 0-4 0v6' } },
      { tag: 'path', attrs: { d: 'M10 10.5V6a2 2 0 0 0-4 0v8' } },
      {
        tag: 'path',
        attrs: {
          d: 'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.7-2.7L3.4 15a2 2 0 0 1 3-2.5L8 14'
        }
      }
    ]
  },
  settings: {
    nodes: [
      { tag: 'circle', attrs: { cx: '12', cy: '12', r: '3' } },
      {
        tag: 'path',
        attrs: {
          d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
        }
      }
    ]
  },
  quality: {
    nodes: [
      { tag: 'rect', attrs: { x: '2', y: '4', width: '20', height: '16', rx: '3' } },
      { tag: 'path', attrs: { d: 'M7 15V9m0 3h3m0-3v6m4-6h2.2a2.3 2.3 0 0 1 0 6H14V9z' } }
    ]
  },
  volume: {
    nodes: [
      { tag: 'polygon', attrs: { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' } },
      { tag: 'path', attrs: { d: 'M15.5 8.5a5 5 0 0 1 0 7' } },
      { tag: 'path', attrs: { d: 'M18.5 5.5a9 9 0 0 1 0 13' } }
    ]
  },
  brightness: {
    nodes: [
      { tag: 'circle', attrs: { cx: '12', cy: '12', r: '4' } },
      {
        tag: 'path',
        attrs: {
          d: 'M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41'
        }
      }
    ]
  },
  close: {
    nodes: [{ tag: 'path', attrs: { d: 'M18 6 6 18M6 6l12 12' } }]
  },
  speed: {
    nodes: [{ tag: 'path', attrs: { d: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z' } }]
  },
  zoom: {
    nodes: [
      { tag: 'circle', attrs: { cx: '11', cy: '11', r: '7' } },
      { tag: 'path', attrs: { d: 'm21 21-4.35-4.35M11 8v6M8 11h6' } }
    ]
  },
  captions: {
    nodes: [
      { tag: 'rect', attrs: { x: '2', y: '5', width: '20', height: '14', rx: '3' } },
      { tag: 'path', attrs: { d: 'M10 9.5a2.5 2.5 0 0 0-4 2v1a2.5 2.5 0 0 0 4 2' } },
      { tag: 'path', attrs: { d: 'M18 9.5a2.5 2.5 0 0 0-4 2v1a2.5 2.5 0 0 0 4 2' } }
    ]
  },
  swapPlayer: {
    nodes: [
      { tag: 'path', attrs: { d: 'M16 3h5v5' } },
      { tag: 'path', attrs: { d: 'M21 3l-6 6' } },
      { tag: 'path', attrs: { d: 'M8 21H3v-5' } },
      { tag: 'path', attrs: { d: 'M3 21l6-6' } },
      { tag: 'rect', attrs: { x: '7', y: '7', width: '10', height: '10', rx: '2' } }
    ]
  }
} as const satisfies Record<string, IconDefinition>;

export type IconName = keyof typeof ICON_DEFINITIONS;

export function createIcon(name: IconName): SVGSVGElement {
  const def: IconDefinition = ICON_DEFINITIONS[name];
  const svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('viewBox', '0 0 24 24');
  svgEl.setAttribute('aria-hidden', 'true');

  if (def.filled) {
    svgEl.setAttribute('fill', 'currentColor');
  } else {
    svgEl.setAttribute('fill', 'none');
    svgEl.setAttribute('stroke', 'currentColor');
    svgEl.setAttribute('stroke-width', '2');
    svgEl.setAttribute('stroke-linecap', 'round');
    svgEl.setAttribute('stroke-linejoin', 'round');
  }

  for (const spec of def.nodes) {
    const child = document.createElementNS(SVG_NS, spec.tag);
    for (const [key, val] of Object.entries(spec.attrs)) {
      child.setAttribute(key, val);
    }
    svgEl.appendChild(child);
  }

  return svgEl;
}

export function setIcon(container: Element, name: IconName): void {
  const firstEl = container.firstElementChild;
  if (firstEl && firstEl.tagName.toLowerCase() === 'svg') {
    firstEl.replaceWith(createIcon(name));
    return;
  }
  container.prepend(createIcon(name));
}
