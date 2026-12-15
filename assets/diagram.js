/* Petit moteur de schémas SVG.
 * Utilisé par les fichiers de contenu : D.svg(w, h, [D.box(...), D.arrow(...)]) */
(function () {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const D = {
    svg(w, h, parts, title) {
      return `<svg class="diagram" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title || 'schéma')}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" class="d-arrowhead"/>
          </marker>
        </defs>
        ${parts.join('\n')}
      </svg>`;
    },
    /* kind : '' | 'accent' | 'ok' | 'warn' | 'muted' | 'code' */
    box(x, y, w, h, label, kind = '', sub = '') {
      const lines = String(label).split('\n');
      const lh = 17;
      const total = lines.length * lh + (sub ? 15 : 0);
      let ty = y + h / 2 - total / 2 + 13;
      const t = lines
        .map((l, i) => `<text x="${x + w / 2}" y="${ty + i * lh}" class="d-label ${kind === 'code' ? 'd-mono' : ''}">${esc(l)}</text>`)
        .join('');
      const s = sub ? `<text x="${x + w / 2}" y="${ty + lines.length * lh}" class="d-sub">${esc(sub)}</text>` : '';
      return `<g class="d-box d-${kind || 'default'}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>${t}${s}</g>`;
    },
    arrow(x1, y1, x2, y2, label = '', opts = {}) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const dash = opts.dashed ? 'stroke-dasharray="6 5"' : '';
      const lbl = label
        ? `<text x="${mx + (opts.dx || 0)}" y="${my + (opts.dy !== undefined ? opts.dy : -7)}" class="d-alabel">${esc(label)}</text>`
        : '';
      return `<g class="d-arrow"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${dash} marker-end="url(#arr)"/>${lbl}</g>`;
    },
    path(d, label = '', lx = 0, ly = 0, dashed) {
      return `<g class="d-arrow"><path d="${d}" fill="none" ${dashed ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#arr)"/>${label ? `<text x="${lx}" y="${ly}" class="d-alabel">${esc(label)}</text>` : ''}</g>`;
    },
    text(x, y, s, cls = 'd-note', anchor = 'middle') {
      return `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${esc(s)}</text>`;
    },
    group(x, y, w, h, label, kind = '') {
      return `<g class="d-group d-${kind || 'default'}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/><text x="${x + 12}" y="${y + 20}" class="d-glabel">${esc(label)}</text></g>`;
    },
  };
  window.D = D;
})();
