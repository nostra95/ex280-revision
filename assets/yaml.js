/* Mini parseur / générateur YAML (sous-ensemble suffisant pour des manifestes Kubernetes).
 * Supporte : maps, listes, scalaires, chaînes entre guillemets, blocs | et |-, flux simple {} [] JSON,
 * commentaires, documents multiples séparés par ---. */
(function () {
  function stripComment(line) {
    let inS = false, inD = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === "'" && !inD) inS = !inS;
      else if (c === '"' && !inS) inD = !inD;
      else if (c === '#' && !inS && !inD && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).replace(/\s+$/, '');
    }
    return line.replace(/\s+$/, '');
  }

  function scalar(v) {
    v = v.trim();
    if (v === '' || v === '~' || v === 'null') return null;
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+$/.test(v)) return parseInt(v, 10);
    if (/^-?\d+\.\d+$/.test(v)) return parseFloat(v);
    if (v[0] === '"') { try { return JSON.parse(v); } catch (e) { return v.slice(1, -1); } }
    if (v[0] === "'") return v.slice(1, -1).replace(/''/g, "'");
    if (v[0] === '{' || v[0] === '[') {
      if (v === '{}') return {};
      if (v === '[]') return [];
      try { return JSON.parse(v); } catch (e) { /* flux non JSON : liste simple */ }
      if (v[0] === '[') return v.slice(1, -1).split(',').map((s) => scalar(s));
    }
    return v;
  }

  const indentOf = (l) => l.match(/^ */)[0].length;
  const keyRe = /^([^\s'"#][^:]*?|"[^"]*"|'[^']*'):(\s+(.*)|)$/;

  function parseDoc(text) {
    const raw = text.split('\n');
    const lines = [];
    for (let i = 0; i < raw.length; i++) lines.push({ raw: raw[i], text: stripComment(raw[i]) });
    let pos = 0;

    const skipEmpty = () => { while (pos < lines.length && lines[pos].text.trim() === '') pos++; };

    function blockScalar(parentIndent, style) {
      const out = [];
      let ind = null;
      while (pos < lines.length) {
        const r = lines[pos].raw;
        if (r.trim() === '') { out.push(''); pos++; continue; }
        const i = indentOf(r);
        if (i <= parentIndent) break;
        if (ind === null) ind = i;
        out.push(r.slice(Math.min(ind, i)));
        pos++;
      }
      while (out.length && out[out.length - 1] === '') out.pop();
      let s = style.startsWith('>') ? out.join(' ') : out.join('\n');
      if (!style.endsWith('-')) s += '\n';
      return s;
    }

    function parseValue(rest, ownIndent) {
      // rest = texte après "clé:" ou après "- "
      if (rest === '' ) {
        skipEmpty();
        if (pos >= lines.length) return null;
        const ni = indentOf(lines[pos].text);
        const isList = lines[pos].text.trim().startsWith('- ') || lines[pos].text.trim() === '-';
        if (ni > ownIndent || (ni === ownIndent && isList)) return parseBlock(ni);
        return null;
      }
      if (/^[|>][-+]?$/.test(rest)) return blockScalar(ownIndent, rest);
      return scalar(rest);
    }

    function parseBlock(indent) {
      skipEmpty();
      if (pos >= lines.length) return null;
      const first = lines[pos].text.trim();
      if (first.startsWith('- ') || first === '-') return parseList(indent);
      return parseMap(indent);
    }

    function parseMap(indent, initial) {
      const obj = initial || {};
      while (true) {
        skipEmpty();
        if (pos >= lines.length) break;
        const t = lines[pos].text;
        const i = indentOf(t);
        if (i !== indent) break;
        const s = t.trim();
        if (s.startsWith('- ')) break;
        const m = s.match(keyRe);
        if (!m) { pos++; continue; }
        let key = m[1];
        if (key[0] === '"' || key[0] === "'") key = key.slice(1, -1);
        pos++;
        obj[key] = parseValue((m[3] || '').trim(), indent);
      }
      return obj;
    }

    function parseList(indent) {
      const arr = [];
      while (true) {
        skipEmpty();
        if (pos >= lines.length) break;
        const t = lines[pos].text;
        const i = indentOf(t);
        const s = t.trim();
        if (i !== indent || !(s.startsWith('- ') || s === '-')) break;
        const rest = s === '-' ? '' : s.slice(2).trim();
        const itemIndent = indent + 2;
        pos++;
        if (rest === '') { arr.push(parseValue('', indent)); continue; }
        const m = rest.match(keyRe);
        if (m && !(rest[0] === '{' || rest[0] === '[' || rest[0] === '"' || rest[0] === "'")) {
          // élément map dont la première clé est en ligne
          let key = m[1];
          const obj = {};
          const v = (m[3] || '').trim();
          // les sous-éléments de la 1re clé sont indentés plus que itemIndent
          obj[key] = parseValue(v, itemIndent);
          parseMap(itemIndent, obj);
          arr.push(obj);
        } else {
          arr.push(scalar(rest));
        }
      }
      return arr;
    }

    skipEmpty();
    if (pos >= lines.length) return null;
    return parseBlock(indentOf(lines[pos].text));
  }

  function parseAll(text) {
    const docs = [];
    let cur = [];
    for (const l of String(text).split('\n')) {
      if (/^---\s*$/.test(l) || /^\.\.\.\s*$/.test(l)) { docs.push(cur.join('\n')); cur = []; }
      else cur.push(l);
    }
    docs.push(cur.join('\n'));
    const out = [];
    for (const d of docs) {
      const t = d.trim();
      if (!t) continue;
      if (t[0] === '{' || t[0] === '[') { try { const j = JSON.parse(t); out.push(j); continue; } catch (e) { /* yaml */ } }
      const v = parseDoc(d);
      if (v !== null && v !== undefined) out.push(v);
    }
    // une "List" Kubernetes se déplie
    const flat = [];
    for (const o of out) {
      if (o && o.kind === 'List' && Array.isArray(o.items)) flat.push(...o.items);
      else flat.push(o);
    }
    return flat;
  }

  /* ---------------- dump ---------------- */
  function needsQuote(s) {
    if (s === '') return true;
    if (/^(true|false|null|yes|no|on|off|~)$/i.test(s)) return true;
    if (/^-?\d+(\.\d+)?$/.test(s)) return true;
    if (/^[\s\-?:,\[\]{}#&*!|>'"%@`]/.test(s)) return true;
    if (/: |\s#/.test(s) || /:$/.test(s) || /\s$/.test(s)) return true;
    return false;
  }
  function fmtScalar(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean' || typeof v === 'number') return String(v);
    const s = String(v);
    return needsQuote(s) ? JSON.stringify(s) : s;
  }
  function isEmptyObj(o) { return o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === 0; }

  function dump(v, indent = 0) {
    const pad = ' '.repeat(indent);
    let out = '';
    if (Array.isArray(v)) {
      if (!v.length) return pad + '[]\n';
      for (const item of v) {
        if (item && typeof item === 'object' && !Array.isArray(item) && !isEmptyObj(item)) {
          const inner = dump(item, indent + 2);
          out += pad + '- ' + inner.slice(indent + 2);
        } else if (Array.isArray(item) && item.length) {
          out += pad + '-\n' + dump(item, indent + 2);
        } else {
          out += pad + '- ' + (isEmptyObj(item) ? '{}' : Array.isArray(item) ? '[]' : fmtScalar(item)) + '\n';
        }
      }
      return out;
    }
    if (v && typeof v === 'object') {
      for (const k of Object.keys(v)) {
        const val = v[k];
        const key = needsQuote(k) ? JSON.stringify(k) : k;
        if (Array.isArray(val)) {
          if (!val.length) out += `${pad}${key}: []\n`;
          else out += `${pad}${key}:\n` + dump(val, indent);
        } else if (val && typeof val === 'object') {
          if (isEmptyObj(val)) out += `${pad}${key}: {}\n`;
          else out += `${pad}${key}:\n` + dump(val, indent + 2);
        } else if (typeof val === 'string' && val.includes('\n')) {
          const strip = !val.endsWith('\n');
          const body = (strip ? val : val.slice(0, -1)).split('\n').map((l) => (l ? pad + '  ' + l : '')).join('\n');
          out += `${pad}${key}: |${strip ? '-' : ''}\n${body}\n`;
        } else {
          out += `${pad}${key}: ${fmtScalar(val)}\n`;
        }
      }
      return out;
    }
    return pad + fmtScalar(v) + '\n';
  }

  function dumpAll(objs) {
    return objs.map((o) => dump(o)).join('---\n');
  }

  window.YAML = { parseAll, parse: (t) => parseAll(t)[0], dump, dumpAll };
})();
