/* Python dans le navigateur grâce à Pyodide (CPython compilé en WebAssembly).
 * - EX280.py.load()           : charge Pyodide une seule fois (≈10 Mo, mis en cache par le navigateur)
 * - EX280.py.runCell(code, el): exécute une cellule de cours (espace de noms partagé, comme un notebook)
 * - EX280.py.runExercise(...) : exécute le code de l'élève puis les vérifications dans un espace isolé
 * - PyConsole                 : console interactive >>> pour le dock "terminal" */
(function () {
  'use strict';
  const VERSION = '0.27.2';
  const qs = new URLSearchParams(location.search);
  const BASE = qs.get('pyodide') || `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  let loading = null;
  let sink = null; // { out(text), err(text) }
  const listeners = new Set();
  const status = (msg) => listeners.forEach((f) => f(msg));

  const PRELUDE = `
import sys, io, os, traceback, code, contextlib
os.environ['MPLBACKEND'] = 'AGG'

def __ex280_figures():
    if 'matplotlib.pyplot' not in sys.modules:
        return []
    import matplotlib.pyplot as plt, base64
    imgs = []
    for n in plt.get_fignums():
        fig = plt.figure(n)
        buf = io.BytesIO()
        fig.savefig(buf, format='png', bbox_inches='tight', dpi=90)
        imgs.append(base64.b64encode(buf.getvalue()).decode())
    plt.close('all')
    return imgs

def __ex280_exercise(user_code, check_code):
    if 'matplotlib.pyplot' in sys.modules:
        sys.modules['matplotlib.pyplot'].close('all')
    ns = {'__name__': '__main__'}
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(user_code, '<ton code>', 'exec'), ns)
    except Exception as e:
        tb = traceback.format_exception(type(e), e, e.__traceback__)
        lines = [l for l in tb if '<ton code>' in l or not l.startswith('  File')]
        return ['error', out.getvalue(), ''.join(lines[-3:]), __ex280_figures()]
    ns['__output__'] = out.getvalue()
    try:
        exec(compile(check_code, '<vérification>', 'exec'), ns)
    except AssertionError as e:
        return ['fail', out.getvalue(), str(e) or 'Le résultat ne correspond pas à ce qui est attendu.', __ex280_figures()]
    except Exception as e:
        return ['fail', out.getvalue(), f"{type(e).__name__}: {e}", __ex280_figures()]
    return ['ok', out.getvalue(), '', __ex280_figures()]


class __Ex280Stop(Exception):
    pass

def __ex280_describe(v, depth=0):
    import types
    t = type(v).__name__
    try:
        if isinstance(v, (bool, int, float, complex, type(None))):
            return {'k': 'val', 't': t, 'r': repr(v)}
        if isinstance(v, str):
            return {'k': 'val', 't': 'str', 'r': repr(v if len(v) <= 60 else v[:57] + '...')}
        if isinstance(v, (types.FunctionType, types.BuiltinFunctionType)):
            return {'k': 'fn', 't': 'fonction', 'r': v.__name__ + '()'}
        if isinstance(v, type):
            return {'k': 'fn', 't': 'classe', 'r': 'class ' + v.__name__}
        if isinstance(v, types.ModuleType):
            return {'k': 'fn', 't': 'module', 'r': v.__name__}
        if t == 'ndarray':
            return {'k': 'val', 't': 'ndarray ' + str(v.shape), 'r': repr(v) if v.size <= 24 else repr(v.ravel()[:8])[:-1] + ' …])'}
        if t in ('DataFrame', 'Series'):
            return {'k': 'val', 't': t + ' ' + str(getattr(v, 'shape', '')), 'r': str(v.head(4)) if hasattr(v, 'head') else repr(v)[:200]}
        if depth < 2 and isinstance(v, (list, tuple, set, frozenset)):
            items = list(v)
            return {'k': 'seq', 't': t, 'n': len(items), 'items': [__ex280_describe(x, depth + 1) for x in items[:12]]}
        if depth < 2 and isinstance(v, dict):
            items = list(v.items())
            return {'k': 'map', 't': 'dict', 'n': len(items), 'items': [[repr(a)[:30], __ex280_describe(b, depth + 1)] for a, b in items[:12]]}
        if depth < 2 and hasattr(v, '__dict__') and not callable(v):
            return {'k': 'obj', 't': t, 'items': [[a, __ex280_describe(b, depth + 1)] for a, b in list(vars(v).items())[:10]]}
        r = repr(v)
        return {'k': 'val', 't': t, 'r': r if len(r) <= 80 else r[:77] + '...'}
    except Exception:
        return {'k': 'val', 't': t, 'r': '?'}

def __ex280_trace(code, max_steps=300):
    import types
    steps = []
    out = io.StringIO()
    def frames_of(frame):
        res = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == '<pas-a-pas>':
                vars_ = []
                for k, v in list(f.f_locals.items()):
                    if k.startswith('__') or isinstance(v, types.ModuleType):
                        continue
                    vars_.append([k, __ex280_describe(v)])
                res.append({'fn': 'programme principal' if f.f_code.co_name == '<module>' else f.f_code.co_name + '()', 'vars': vars_})
            f = f.f_back
        return res[::-1]
    def tracer(frame, event, arg):
        if frame.f_code.co_filename != '<pas-a-pas>':
            return None
        if event in ('line', 'return', 'exception'):
            if len(steps) >= max_steps:
                raise __Ex280Stop()
            st = {'line': frame.f_lineno, 'ev': event, 'frames': frames_of(frame), 'out': out.getvalue()}
            if event == 'return' and frame.f_code.co_name != '<module>':
                st['ret'] = __ex280_describe(arg)
            if event == 'exception':
                st['exc'] = f"{arg[0].__name__}: {arg[1]}"
            steps.append(st)
        return tracer
    ns = {'__name__': '__main__'}
    err = None
    truncated = False
    try:
        comp = compile(code, '<pas-a-pas>', 'exec')
    except SyntaxError as e:
        return {'steps': [], 'error': f"SyntaxError ligne {e.lineno} : {e.msg}", 'truncated': False}
    with contextlib.redirect_stdout(out):
        sys.settrace(tracer)
        try:
            exec(comp, ns)
        except __Ex280Stop:
            truncated = True
        except Exception as e:
            err = f"{type(e).__name__}: {e}"
        finally:
            sys.settrace(None)
    if 'matplotlib.pyplot' in sys.modules:
        sys.modules['matplotlib.pyplot'].close('all')
    steps.append({'line': 0, 'ev': 'end', 'frames': frames_of_end(ns), 'out': out.getvalue()})
    return {'steps': steps, 'error': err, 'truncated': truncated}

def frames_of_end(ns):
    import types
    return [{'fn': 'programme principal', 'vars': [[k, __ex280_describe(v)] for k, v in ns.items() if not k.startswith('__') and not isinstance(v, types.ModuleType)]}]

__ex280_console = code.InteractiveConsole(globals(), filename='<console>')
`;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Impossible de charger ' + src));
      document.head.appendChild(s);
    });
  }

  const py = {
    ready: false,
    pyodide: null,
    onStatus(f) { listeners.add(f); return () => listeners.delete(f); },
    load() {
      if (loading) return loading;
      loading = (async () => {
        status('⏳ Chargement de Python (≈10 Mo la première fois, ensuite c\'est en cache)…');
        if (!window.loadPyodide) await loadScript(BASE + 'pyodide.js');
        const p = await window.loadPyodide({ indexURL: BASE });
        p.setStdout({ batched: (s) => sink && sink.out(s + '\n') });
        p.setStderr({ batched: (s) => sink && sink.err(s + '\n') });
        p.setStdin({ stdin: () => window.prompt('input() demande une valeur :') ?? '' });
        await p.runPythonAsync(PRELUDE);
        this.pyodide = p; this.ready = true;
        status('');
        return p;
      })().catch((e) => { loading = null; status('❌ ' + e.message + ' (vérifie ta connexion Internet)'); throw e; });
      return loading;
    },
    async ensurePackages(src) {
      const p = await this.load();
      const want = /\b(numpy|pandas|matplotlib|sklearn|scipy|seaborn)\b/.test(src);
      if (want) status('📦 Chargement des bibliothèques (numpy / pandas / scikit-learn…), patiente quelques secondes…');
      await p.loadPackagesFromImports(src);
      if (want) status('');
      return p;
    },
    /* Exécute une cellule ; écrit la sortie dans outEl */
    async runCell(src, outEl) {
      outEl.innerHTML = '';
      outEl.classList.add('show');
      const w = (cls) => (t) => { const span = document.createElement('span'); if (cls) span.className = cls; span.textContent = t; outEl.appendChild(span); };
      sink = { out: w(''), err: w('py-err') };
      try {
        const p = await this.ensurePackages(src);
        const res = await p.runPythonAsync(src, { filename: '<cellule>' });
        if (res !== undefined && res !== null) {
          const r = p.globals.get('repr')(res);
          w('py-res')(r + '\n');
          if (res && res.destroy) res.destroy();
        }
        const figs = p.globals.get('__ex280_figures')().toJs();
        for (const b64 of figs) { const img = document.createElement('img'); img.src = 'data:image/png;base64,' + b64; img.className = 'py-fig'; outEl.appendChild(img); }
      } catch (e) {
        let msg = String(e.message || e);
        const lines = msg.split('\n');
        const i = lines.findIndex((l) => l.includes('<cellule>'));
        if (i >= 0) msg = 'Traceback (most recent call last):\n' + lines.slice(i).join('\n');
        w('py-err')(msg.trim() + '\n');
      } finally { sink = null; }
      if (!outEl.textContent && !outEl.querySelector('img')) outEl.innerHTML = '<span class="dim">(aucune sortie)</span>';
    },
    async trace(src) {
      const p = await this.ensurePackages(src);
      const f = p.globals.get('__ex280_trace');
      const r = f(src);
      const js = r.toJs({ dict_converter: Object.fromEntries });
      r.destroy(); f.destroy();
      return js;
    },
    async runExercise(user, check) {
      const p = await this.ensurePackages(user + '\n' + check);
      const f = p.globals.get('__ex280_exercise');
      const r = f(user, check).toJs();
      f.destroy();
      return { status: r[0], output: r[1], message: r[2], figures: r[3] || [] };
    },
  };

  /* ------------------------------------------------------------------ */
  class PyConsole {
    constructor() {
      this.el = document.createElement('div');
      this.el.className = 'term-host';
      this.el.innerHTML = `<div class="terminal py-term" tabindex="0"><div class="out"></div><div class="inline-input"><span class="prompt">&gt;&gt;&gt;&nbsp;</span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Code Python"></div></div><div class="mission-panel"></div>`;
      this.term = this.el.querySelector('.terminal');
      this.out = this.el.querySelector('.out');
      this.input = this.el.querySelector('input');
      this.promptEl = this.el.querySelector('.prompt');
      this.panel = this.el.querySelector('.mission-panel');
      this.hist = JSON.parse(localStorage.getItem('ex280.pyhist') || '[]');
      this.hIdx = this.hist.length;
      this.more = false;
      this.busy = false;
      this.print('<span class="ok">Console Python 3.12 (Pyodide)</span> <span class="dim">— du vrai Python, exécuté dans ton navigateur.</span>', true);
      this.print('<span class="dim">Tape du code et Entrée. Les blocs indentés (if, for, def…) se terminent par une ligne vide. Les variables sont partagées avec les cellules du cours.</span>', true);
      py.onStatus((m) => { if (m) this.print(`<span class="dim">${esc(m)}</span>`, true); });
      this.bind();
      this.renderPanel();
    }
    print(html, raw) { const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = raw ? html : esc(html); this.out.appendChild(d); this.term.scrollTop = this.term.scrollHeight; return d; }
    focus() { this.input.focus({ preventScroll: true }); if (!py.ready) py.load().catch(() => {}); }
    type(code) { this.input.value = code; this.focus(); }
    togglePanel(force) { this.panel.classList.toggle('open', force); }
    startMission() {}
    bind() {
      this.term.addEventListener('click', () => { if (!window.getSelection().toString()) this.focus(); });
      this.input.addEventListener('paste', (e) => {
        const t = (e.clipboardData || window.clipboardData).getData('text');
        if (t.includes('\n')) { e.preventDefault(); this.runBlock(t); }
      });
      this.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.submit(v); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hIdx > 0) { this.hIdx--; this.input.value = this.hist[this.hIdx] || ''; } }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hIdx < this.hist.length) { this.hIdx++; this.input.value = this.hist[this.hIdx] || ''; } }
        else if (e.key === 'Tab') { e.preventDefault(); const s = this.input.selectionStart; this.input.setRangeText('    ', s, this.input.selectionEnd, 'end'); }
        else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ''; }
      });
    }
    async submit(line) {
      this.print(`<span class="pr-user">${this.more ? '...' : '&gt;&gt;&gt;'}</span> ${esc(line)}`, true);
      if (line.trim()) { this.hist.push(line); if (this.hist.length > 300) this.hist.shift(); localStorage.setItem('ex280.pyhist', JSON.stringify(this.hist)); }
      this.hIdx = this.hist.length;
      if (!this.more && ['clear', 'cls'].includes(line.trim())) { this.out.innerHTML = ''; return; }
      if (!this.more && ['exit', 'exit()', 'quit()', 'quit'].includes(line.trim())) { this.print('<span class="dim">(on reste ici 😉 : ferme le terminal avec ✕)</span>', true); return; }
      await this.push(line);
    }
    async push(line) {
      if (this.busy) return;
      this.busy = true;
      try {
        const p = await py.load();
        if (/\bimport\b/.test(line)) await py.ensurePackages(line);
        sink = { out: (t) => this.write(t, ''), err: (t) => this.write(t, 'err') };
        const cons = p.globals.get('__ex280_console');
        this.more = cons.push(line);
        cons.destroy();
        const figs = p.globals.get('__ex280_figures')().toJs();
        for (const b64 of figs) { const d = this.print('', true); const img = document.createElement('img'); img.src = 'data:image/png;base64,' + b64; img.className = 'py-fig'; d.appendChild(img); }
      } catch (e) { this.write(String(e.message || e), 'err'); this.more = false; }
      finally { sink = null; this.busy = false; }
      this.promptEl.innerHTML = this.more ? '...&nbsp;' : '&gt;&gt;&gt;&nbsp;';
      this.term.scrollTop = this.term.scrollHeight;
    }
    async runBlock(code) {
      const lines = code.replace(/\r/g, '').split('\n');
      for (const l of lines) await this.submit(l);
      if (this.more) await this.submit('');
    }
    write(t, cls) {
      const last = this.out.lastElementChild;
      if (last && last.dataset.stream === (cls || 'out')) { last.lastChild.textContent += t; }
      else { const d = this.print('', true); d.dataset.stream = cls || 'out'; const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = t; d.appendChild(s); }
      this.term.scrollTop = this.term.scrollHeight;
    }
    renderPanel() {
      this.panel.innerHTML = `<h4>🐍 Aide-mémoire console</h4><div class="intro">Essaie :</div>
        ${['print("Salam !")', 'x = 21 * 2', 'x', 'help(len)', 'dir(str)', 'import math; math.sqrt(16)', 'type(3.14)', '[n**2 for n in range(10)]'].map((c) => `<div class="mstep"><span class="st">›</span><div><button data-pytype="${esc(c)}">${esc(c)}</button></div></div>`).join('')}
        <div class="mstep"><span class="st">↺</span><div><button data-pyreset="1">Réinitialiser les variables</button></div></div>`;
      this.panel.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-pytype],[data-pyreset]'); if (!b) return;
        if (b.dataset.pytype) this.type(b.dataset.pytype);
        else { const p = await py.load(); p.runPython("for __k in [k for k in globals() if not k.startswith('__')]: del globals()[__k]"); this.print('<span class="dim">(variables effacées)</span>', true); }
      });
    }
  }

  EX280.py = py;
  window.PyConsole = PyConsole;
})();
