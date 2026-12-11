/*
 * GitHub-style Mermaid rendering for the Markdown Previewer.
 *
 * What it reproduces from github.com:
 *  - the diagram theme follows the light/dark mode (and switches live)
 *  - the diagram is isolated from the page CSS (GitHub uses a sandboxed iframe,
 *    here a Shadow DOM does the same job without reloading Mermaid)
 *  - it scales down to the column width but is never enlarged
 *  - hover controls (pan, zoom, reset) in the bottom-right corner
 *  - "Unable to render rich display" box with the error + source when invalid
 *
 * Public API: window.GHMermaid.prepare(root) and window.GHMermaid.render(root, isStale)
 */
(() => {
  'use strict';

  const MERMAID_URL = 'js/mermaid/mermaid.min.js';
  const MIN_SCALE = 0.25;
  const MAX_SCALE = 8;
  const ZOOM_STEP = 1.25;
  const PAN_STEP = 60;
  const CACHE_LIMIT = 50;

  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const svgCache = new Map(); // theme + source -> svg (avoids flicker while typing)
  let mermaidPromise;
  let idCounter = 0;

  const themeName = () => (darkQuery.matches ? 'dark' : 'default');
  const cacheKey = source => `${themeName()}\u0000${source}`;

  // ---------- Styles (live inside each diagram's shadow root) ----------

  const STYLE = `
    :host { all: initial; display: block; position: relative; margin: 0 0 16px; }
    .viewport { overflow: hidden; }
    .viewport.pannable { cursor: grab; touch-action: none; }
    .viewport.dragging { cursor: grabbing; }
    .canvas { width: 100%; transform-origin: center center; }
    .canvas > svg { display: block; margin: 0 auto; max-width: 100%; height: auto; }
    .canvas svg * { filter: none !important; }

    .controls {
      position: absolute; right: 8px; bottom: 8px;
      display: flex; gap: 4px; opacity: 0; transition: opacity .15s;
    }
    :host(:hover) .controls, :host(:focus-within) .controls { opacity: 1; }
    @media (hover: none) { .controls { opacity: 1; } }
    .controls button {
      width: 28px; height: 28px; padding: 0; display: grid; place-items: center;
      color: var(--color-fg-muted, #57606a);
      background: var(--color-canvas-default, #fff);
      border: 1px solid var(--color-border-default, #d0d7de);
      border-radius: 6px; cursor: pointer;
    }
    .controls button:hover {
      color: var(--color-fg-default, #24292f);
      background: var(--color-canvas-subtle, #f6f8fa);
    }
    .controls svg {
      width: 14px; height: 14px; fill: none; stroke: currentColor;
      stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round;
    }

    pre {
      margin: 0; padding: 12px; overflow: auto; white-space: pre;
      color: var(--color-fg-default, #24292f);
      background: var(--color-canvas-subtle, #f6f8fa);
      border-radius: 6px;
      font: 12px/1.45 ui-monospace, SFMono-Regular, SFMono, Menlo, Consolas, monospace;
    }
    .error {
      padding: 12px 16px; border-radius: 6px;
      border: 1px solid var(--color-danger-fg, #cf222e);
      color: var(--color-fg-default, #24292f);
      font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    }
    .error strong { display: block; margin-bottom: 8px; color: var(--color-danger-fg, #cf222e); }
    .error pre + pre { margin-top: 8px; }
  `;

  const ICONS = {
    left: 'M13 8H3M7 4L3 8l4 4',
    up: 'M8 13V3M4 7l4-4 4 4',
    down: 'M8 3v10M4 9l4 4 4-4',
    right: 'M3 8h10M9 4l4 4-4 4',
    plus: 'M8 3v10M3 8h10',
    minus: 'M3 8h10',
    reset: 'M3 6V3h3M13 6V3h-3M3 10v3h3M13 10v3h-3'
  };

  const BUTTONS = [
    ['left', 'Pan left'], ['up', 'Pan up'], ['down', 'Pan down'], ['right', 'Pan right'],
    ['plus', 'Zoom in'], ['minus', 'Zoom out'], ['reset', 'Reset view']
  ];

  function controlsHTML() {
    return BUTTONS.map(([action, label]) =>
      `<button type="button" data-action="${action}" aria-label="${label}" title="${label}">` +
      `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[action]}"/></svg></button>`
    ).join('');
  }

  // ---------- Loading and configuring Mermaid ----------

  // The library is large, so it is only fetched when a document has a diagram
  function loadMermaid() {
    if (window.mermaid) return Promise.resolve(window.mermaid);

    if (!mermaidPromise) {
      mermaidPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = MERMAID_URL;
        script.onload = () => resolve(window.mermaid);
        script.onerror = () => {
          mermaidPromise = undefined;
          reject(new Error('Could not load Mermaid'));
        };
        document.head.appendChild(script);
      });
    }
    return mermaidPromise;
  }

  // Called before every render so the current light/dark theme is always used
  function configure(mermaid) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict', // sanitizes diagram text, important for shared links
      theme: themeName(),
      themeVariables: { dropShadow: 'none' }
    });
  }

  // ---------- What a diagram can display ----------

  function showSource(diagram, source) {
    diagram.shadowRoot.innerHTML = `<style>${STYLE}</style><pre></pre>`;
    diagram.shadowRoot.querySelector('pre').textContent = source;
  }

  function showError(diagram, message, source) {
    diagram.shadowRoot.innerHTML =
      `<style>${STYLE}</style><div class="error"><strong>Unable to render rich display</strong><pre></pre><pre></pre></div>`;
    const blocks = diagram.shadowRoot.querySelectorAll('pre');
    blocks[0].textContent = message;
    blocks[1].textContent = source;
  }

  function showSvg(diagram, svg) {
    const shadow = diagram.shadowRoot;
    shadow.innerHTML =
      `<style>${STYLE}</style>` +
      `<div class="viewport"><div class="canvas">${svg}</div></div>` +
      `<div class="controls" role="group" aria-label="Diagram controls">${controlsHTML()}</div>`;
    diagram.dataset.rendered = 'true';
    enablePanZoom(shadow);
  }

  // ---------- Pan and zoom ----------

  function enablePanZoom(shadow) {
    const viewport = shadow.querySelector('.viewport');
    const canvas = shadow.querySelector('.canvas');
    let scale = 1;
    let x = 0;
    let y = 0;

    const apply = () => {
      canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      viewport.classList.toggle('pannable', scale > 1);
    };

    const zoomBy = factor => {
      scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));
      apply();
    };

    const actions = {
      plus: () => zoomBy(ZOOM_STEP),
      minus: () => zoomBy(1 / ZOOM_STEP),
      reset: () => { scale = 1; x = 0; y = 0; apply(); },
      up: () => { y += PAN_STEP; apply(); },
      down: () => { y -= PAN_STEP; apply(); },
      left: () => { x += PAN_STEP; apply(); },
      right: () => { x -= PAN_STEP; apply(); }
    };

    shadow.querySelector('.controls').addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button) actions[button.dataset.action]();
    });

    // Ctrl/Cmd + wheel (or trackpad pinch) zooms, a normal wheel still scrolls the page
    viewport.addEventListener('wheel', event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.1 : 1 / 1.1);
    }, { passive: false });

    // Drag to pan (only once zoomed in)
    let drag = null;
    viewport.addEventListener('pointerdown', event => {
      if (scale <= 1 || event.button !== 0) return;
      drag = { px: event.clientX, py: event.clientY, x, y };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('dragging');
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag) return;
      x = drag.x + event.clientX - drag.px;
      y = drag.y + event.clientY - drag.py;
      apply();
    });
    const endDrag = () => {
      drag = null;
      viewport.classList.remove('dragging');
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
  }

  // ---------- Rendering ----------

  function remember(key, svg) {
    svgCache.set(key, svg);
    if (svgCache.size > CACHE_LIMIT) svgCache.delete(svgCache.keys().next().value);
  }

  // Replace every ```mermaid block by a diagram host (cached SVG is shown instantly)
  function prepare(root) {
    root.querySelectorAll('pre > code.language-mermaid').forEach(code => {
      const source = code.textContent;
      const diagram = document.createElement('div');
      diagram.className = 'mermaid-diagram';
      diagram.dataset.source = source;
      diagram.attachShadow({ mode: 'open' });

      const cached = svgCache.get(cacheKey(source));
      if (cached) showSvg(diagram, cached);
      else showSource(diagram, source);

      code.parentElement.replaceWith(diagram);
    });
  }

  async function renderOne(diagram, mermaid, isStale) {
    const source = diagram.dataset.source;
    const id = `mermaid-gh-${++idCounter}`;

    try {
      configure(mermaid);
      await mermaid.parse(source);
      const { svg } = await mermaid.render(id, source);
      if (isStale()) return;
      remember(cacheKey(source), svg);
      showSvg(diagram, svg);
    } catch (error) {
      // Mermaid can leave its own error element in <body>
      document.getElementById(`d${id}`)?.remove();
      if (isStale()) return;
      showError(diagram, (error && error.message) || String(error), source);
    }
  }

  // Render all diagrams that are not drawn yet
  async function render(root, isStale = () => false) {
    const pending = [...root.querySelectorAll('.mermaid-diagram:not([data-rendered])')];
    if (!pending.length) return;

    let mermaid;
    try {
      mermaid = await loadMermaid();
    } catch (error) {
      console.error(error);
      return;
    }

    for (const diagram of pending) {
      if (isStale()) return;
      await renderOne(diagram, mermaid, isStale);
    }
  }

  // Follow the system light/dark switch like GitHub does
  darkQuery.addEventListener('change', () => {
    document.querySelectorAll('.mermaid-diagram').forEach(diagram => diagram.removeAttribute('data-rendered'));
    render(document);
  });

  window.GHMermaid = { prepare, render };
})();
