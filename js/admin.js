/* ============================================
   Editor del blog (admin.html)
   Guarda los artículos directamente en GitHub: un solo commit con el HTML,
   las fotos y data/posts.json. La web se actualiza sola uno o dos minutos después.
   ============================================ */
(function () {
  const REPO = 'rodrisy/castiyuste';
  const BRANCH = 'main';
  const API = 'https://api.github.com/repos/' + REPO;
  const CATEGORIES = ['Emociones', 'Valores', 'Herramientas', 'Personal', 'Family', 'Conferencias', 'Talleres', 'Publicaciones'];
  const TOKEN_KEY = 'castiyuste-llave';
  const MAX_PHOTO = 1600; // px, lado mayor
  const T = window.PostTemplate;
  const $ = id => document.getElementById(id);

  let posts = [];
  let editing = null;   // entrada de posts.json, o null si es nuevo
  let cover = '';       // ruta 'img/…' o data: si es una foto nueva
  let dirty = false;
  let saveTimer = null;

  /* ---------- GitHub ---------- */

  class ApiError extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }

  async function gh(path, opts = {}) {
    let res;
    try {
      res = await fetch(API + path, {
        method: opts.method || 'GET',
        cache: 'no-store',
        headers: {
          Authorization: 'Bearer ' + (opts.token || localStorage.getItem(TOKEN_KEY)),
          Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json'
        },
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    } catch (e) {
      throw new ApiError(0, 'sin conexión');
    }
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return opts.raw ? res.text() : res.json();
  }

  function explain(err) {
    console.error(err);
    if (err.friendly) return err.friendly;
    if (err.status === 0) return 'No hay conexión a internet. Tu texto está guardado en este ordenador: inténtalo de nuevo en un rato.';
    if (err.status === 401) return 'La llave ha caducado o no es correcta. Avisa a Rodrigo para que cree una nueva. Tu texto está guardado en este ordenador.';
    if (err.status === 403 || err.status === 404) return 'La llave no tiene permiso para esto. Avisa a Rodrigo. Tu texto está guardado en este ordenador.';
    return 'Algo ha fallado. Tu texto está guardado en este ordenador: inténtalo de nuevo y, si sigue igual, avisa a Rodrigo.';
  }

  function friendly(message) {
    const e = new Error(message);
    e.friendly = message;
    return e;
  }

  // build(index, head) devuelve { index, files } a partir de la versión más reciente
  // de posts.json. Si alguien publica a la vez, se vuelve a calcular.
  async function commit(message, build) {
    for (let attempt = 0; ; attempt++) {
      const head = (await gh('/git/ref/heads/' + BRANCH)).object.sha;
      const base = (await gh('/git/commits/' + head)).tree.sha;
      const index = JSON.parse(await gh('/contents/data/posts.json?ref=' + head, { raw: true }));
      const change = build(index);
      const tree = [{
        path: 'data/posts.json', mode: '100644', type: 'blob',
        content: JSON.stringify(change.index, null, 2) + '\n'
      }];
      for (const f of change.files) {
        const entry = { path: f.path, mode: '100644', type: 'blob' };
        if (f.remove) entry.sha = null;
        else if (f.base64) entry.sha = (await gh('/git/blobs', { method: 'POST', body: { content: f.base64, encoding: 'base64' } })).sha;
        else entry.content = f.text;
        tree.push(entry);
      }
      const newTree = await gh('/git/trees', { method: 'POST', body: { base_tree: base, tree } });
      const c = await gh('/git/commits', { method: 'POST', body: { message, tree: newTree.sha, parents: [head] } });
      try {
        await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: c.sha, force: false } });
        return change.index;
      } catch (err) {
        if ((err.status !== 422 && err.status !== 409) || attempt >= 2) throw err;
      }
    }
  }

  /* ---------- Borrador (IndexedDB: caben las fotos) ---------- */

  function db(mode, run) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('castiyuste-editor', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('draft');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('draft', mode);
        const req = run(tx.objectStore('draft'));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
      };
    });
  }
  const readDraft = () => db('readonly', s => s.get('current'));
  const writeDraft = d => db('readwrite', s => s.put(d, 'current'));
  const dropDraft = () => db('readwrite', s => s.delete('current'));

  function formState() {
    return {
      slug: editing ? editing.slug : null,
      title: $('title').value,
      html: $('editor').innerHTML,
      cover,
      date: $('date').value,
      excerpt: $('excerpt').value,
      cats: [...document.querySelectorAll('#cats input:checked')].map(i => i.value)
    };
  }

  async function saveNow() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    try {
      await writeDraft(formState());
      $('saved').textContent = '✓ Borrador guardado en este ordenador';
    } catch (e) {
      console.error(e);
      $('saved').textContent = '⚠ No se puede guardar el borrador en este navegador';
    }
  }

  function changed() {
    dirty = true;
    $('saved').textContent = '';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 800);
  }

  /* ---------- Limpieza del texto ---------- */

  const KEEP = { P: [], H2: [], H3: [], STRONG: [], B: [], EM: [], I: [], U: [], BR: [], HR: [], UL: [], OL: [], LI: [], BLOCKQUOTE: [], A: ['href'], IMG: ['src', 'alt'] };
  const DROP = 'script,style,meta,link,title,iframe,object,embed,form,input,button,svg,template,noscript';

  function parse(html) {
    return new DOMParser().parseFromString(html, 'text/html').body;
  }

  // Lo que se pega desde Word o una web: sólo texto y formato básico.
  function cleanPaste(html) {
    const body = parse(html);
    body.querySelectorAll(DROP).forEach(n => n.remove());
    [...body.querySelectorAll('*')].reverse().forEach(n => {
      let el = n;
      if (n.tagName === 'H1' || n.tagName === 'DIV') {
        const block = n.tagName === 'H1' ? 'h2' : (n.querySelector('p,h2,h3,ul,ol,blockquote,div') ? null : 'p');
        if (!block) return n.replaceWith(...n.childNodes);
        el = document.createElement(block);
        el.append(...n.childNodes);
        n.replaceWith(el);
      }
      // Las fotos pegadas apuntan a otro sitio: se añaden con el botón Foto.
      if (el.tagName === 'IMG') return el.remove();
      if (!(el.tagName in KEEP)) return el.replaceWith(...el.childNodes);
      [...el.attributes].forEach(a => { if (!KEEP[el.tagName].includes(a.name)) el.removeAttribute(a.name); });
    });
    safeUrls(body);
    return body.innerHTML.replace(/<!--[\s\S]*?-->/g, '');
  }

  function safeUrls(root) {
    root.querySelectorAll('a[href]').forEach(a => {
      if (/^\s*(javascript|data|vbscript):/i.test(a.getAttribute('href'))) a.removeAttribute('href');
    });
  }

  // Quita lo que pueda ejecutar código, conserva el diseño de los artículos antiguos.
  function neutralize(root) {
    root.querySelectorAll('script,object,embed,form').forEach(n => n.remove());
    root.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => {
      if (/^on/i.test(a.name)) n.removeAttribute(a.name);
    }));
    safeUrls(root);
  }

  // Los artículos viven en posts/, el editor en la raíz: cambian las rutas relativas.
  function mapPaths(root, fn) {
    root.querySelectorAll('[src]').forEach(n => n.setAttribute('src', fn(n.getAttribute('src'))));
    root.querySelectorAll('img[srcset]').forEach(n => n.setAttribute('srcset',
      n.getAttribute('srcset').split(/,\s+/).map(fn).join(', ')));
  }

  /* ---------- Fotos ---------- */

  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX_PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(friendly('No puedo abrir la foto «' + file.name + '». Guárdala como JPG o PNG e inténtalo otra vez.'));
      };
      img.src = url;
    });
  }

  /* ---------- Pantallas ---------- */

  function show(view) {
    ['setup', 'list', 'edit', 'done'].forEach(v => { $('view-' + v).hidden = v !== view; });
    $('loading').hidden = view !== 'loading';
    window.scrollTo(0, 0);
  }

  function error(id, text) {
    $(id).hidden = !text;
    $(id).textContent = text || '';
    if (text) $(id).scrollIntoView({ block: 'center' });
  }

  async function loadList() {
    show('loading');
    try {
      posts = JSON.parse(await gh('/contents/data/posts.json?ref=' + BRANCH, { raw: true }));
    } catch (err) {
      show('setup');
      error('setup-error', explain(err));
      return;
    }
    renderList();
    const draft = await readDraft().catch(() => null);
    $('draft-banner').hidden = !draft;
    if (draft) $('draft-title').textContent = draft.title || '(sin título)';
    show('list');
  }

  function renderList() {
    const q = $('filter').value.trim().toLowerCase();
    $('post-list').replaceChildren(...posts.filter(p => p.title.toLowerCase().includes(q)).map(p => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      if (p.image) img.src = p.image;
      const text = document.createElement('span');
      text.textContent = p.title;
      const small = document.createElement('small');
      small.textContent = p.date;
      text.append(small);
      b.append(img, text);
      b.onclick = () => openPost(p);
      li.append(b);
      return li;
    }));
  }

  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }

  function fill(state, post) {
    editing = post;
    cover = state.cover || '';
    $('title').value = state.title;
    const body = parse(state.html);
    neutralize(body);
    $('editor').innerHTML = body.innerHTML.trim();
    $('date').value = state.date;
    $('excerpt').value = state.excerpt;
    const all = [...new Set([...CATEGORIES, ...state.cats])];
    $('cats').replaceChildren(...all.map(c => {
      const l = document.createElement('label');
      const i = document.createElement('input');
      i.type = 'checkbox';
      i.value = c;
      i.checked = state.cats.includes(c);
      l.append(i, ' ' + c);
      return l;
    }));
    showCover();
    $('publish').textContent = post ? 'Guardar cambios' : 'Publicar';
    $('delete').hidden = !post;
    $('saved').textContent = '';
    error('edit-error', '');
    dirty = false;
    show('edit');
  }

  function showCover() {
    $('cover-img').hidden = !cover;
    if (cover) $('cover-img').src = cover;
    $('cover-pick').textContent = cover ? '📷 Cambiar foto' : '📷 Elegir foto';
  }

  async function confirmReplaceDraft() {
    const draft = await readDraft().catch(() => null);
    if (!draft) return true;
    if (!confirm('Tienes un artículo sin publicar («' + (draft.title || 'sin título') + '»). Si continúas, se perderá. ¿Continuar?')) return false;
    await dropDraft();
    return true;
  }

  async function newPost() {
    if (!await confirmReplaceDraft()) return;
    fill({ title: '', html: '', cover: '', date: today(), excerpt: '', cats: [] }, null);
    $('title').focus();
  }

  async function openPost(p) {
    if (!await confirmReplaceDraft()) return;
    show('loading');
    try {
      const html = await gh('/contents/posts/' + encodeURIComponent(p.slug) + '.html?ref=' + BRANCH, { raw: true });
      const article = new DOMParser().parseFromString(html, 'text/html').querySelector('.post-body');
      if (!article) throw friendly('No puedo abrir este artículo. Avisa a Rodrigo.');
      // Fuera el pie que añade la plantilla
      const nav = article.querySelector(':scope > .post-nav');
      if (nav) { while (nav.nextSibling) nav.nextSibling.remove(); nav.remove(); }
      mapPaths(article, u => u.replace(/^\.\.\//, ''));
      fill({ title: p.title, html: article.innerHTML, cover: p.image, date: p.date_iso, excerpt: p.excerpt, cats: p.categories || [] }, p);
    } catch (err) {
      show('list');
      alert(explain(err));
    }
  }

  async function openDraft() {
    const d = await readDraft();
    const post = d.slug ? posts.find(p => p.slug === d.slug) || null : null;
    fill(d, post);
    dirty = true;
  }

  /* ---------- Publicar ---------- */

  // La primera línea que se escribe suele quedar sin párrafo
  function wrapLooseText(body) {
    const inline = n => n.nodeType === 3 || (n.nodeType === 1 && /^(A|B|STRONG|I|EM|U|SPAN|BR|IMG)$/.test(n.tagName));
    let run = [];
    const flush = () => {
      if (run.some(n => n.textContent.trim() || n.tagName === 'IMG')) {
        const p = document.createElement('p');
        run[0].before(p);
        p.append(...run);
      }
      run = [];
    };
    [...body.childNodes].forEach(n => { if (inline(n)) run.push(n); else flush(); });
    flush();
  }

  function buildChange(state) {
    const body = parse(state.html);
    neutralize(body);
    const files = [];
    const [year, month] = today().split('-');
    const stamp = Date.now().toString(36);
    const seen = new Map();
    // Las fotos nuevas están incrustadas (data:) hasta que se publican
    const store = src => {
      if (!/^data:image\//.test(src)) return src;
      if (!seen.has(src)) {
        const path = `img/${year}/${month}/foto-${stamp}-${seen.size + 1}.jpg`;
        files.push({ path, base64: src.split(',')[1] });
        seen.set(src, path);
      }
      return seen.get(src);
    };
    const image = state.cover ? store(state.cover) : '';
    mapPaths(body, u => {
      const path = store(u);
      return /^(img|posts)\//.test(path) ? '../' + path : path;
    });
    // El navegador deja párrafos vacíos o <div> sueltos al escribir
    body.querySelectorAll(':scope > div:not([class])').forEach(d => {
      const p = document.createElement('p');
      p.append(...d.childNodes);
      d.replaceWith(p);
    });
    wrapLooseText(body);
    while (body.lastElementChild && body.lastElementChild.tagName === 'P' &&
      !body.lastElementChild.textContent.trim() && !body.lastElementChild.querySelector('img')) body.lastElementChild.remove();
    const text = [...body.children].map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    const excerpt = state.excerpt.trim() || (text.length > 200 ? text.slice(0, 200).replace(/\s\S*$/, '') + '…' : text);
    return { body: body.innerHTML.trim(), files, image, excerpt };
  }

  function validate(s) {
    if (!s.title.trim()) return 'Falta el título.';
    if (!s.date) return 'Falta la fecha.';
    const b = parse(s.html);
    if (!b.textContent.trim() && !b.querySelector('img,iframe')) return 'El artículo está vacío.';
    if (!s.cats.length) return 'Elige al menos una categoría.';
    return '';
  }

  async function busy(btn, label, work) {
    const buttons = [$('publish'), $('delete'), $('back')];
    const old = btn.textContent;
    buttons.forEach(b => { b.disabled = true; });
    btn.textContent = label;
    error('edit-error', '');
    try { await work(); } catch (err) { error('edit-error', explain(err)); }
    finally { buttons.forEach(b => { b.disabled = false; }); btn.textContent = old; }
  }

  function publish() {
    const state = formState();
    const problem = validate(state);
    if (problem) return error('edit-error', problem);
    dirty = true;
    return busy($('publish'), 'Publicando…', async () => {
      await saveNow();
      const wasNew = !editing;
      const change = buildChange(state);
      let slug;
      posts = await commit((wasNew ? 'Blog: nuevo artículo — ' : 'Blog: cambios en — ') + state.title.trim(), index => {
        slug = editing && editing.slug;
        if (!slug) {
          const base = T.slugify(state.title) || 'articulo';
          slug = base;
          for (let n = 2; index.some(p => p.slug === slug); n++) slug = base + '-' + n;
        }
        const entry = {
          title: state.title.trim(), slug, date: T.displayDate(state.date), date_iso: state.date,
          categories: state.cats, excerpt: change.excerpt
        };
        if (change.image) entry.image = change.image;
        const at = index.findIndex(p => p.slug === slug);
        const sameDate = at >= 0 && index[at].date_iso === entry.date_iso;
        if (sameDate) index[at] = entry;
        else {
          if (at >= 0) index.splice(at, 1);
          const pos = index.findIndex(p => p.date_iso <= entry.date_iso);
          index.splice(pos < 0 ? index.length : pos, 0, entry);
        }
        return { index, files: [...change.files, { path: 'posts/' + slug + '.html', text: T.renderPost(entry, change.body) }] };
      });
      dirty = false;
      await dropDraft();
      done(wasNew ? '¡Publicado!' : '¡Cambios guardados!', slug, wasNew);
    });
  }

  function removePost() {
    if (!confirm('¿Borrar «' + editing.title + '»? Dejará de verse en la web.')) return;
    busy($('delete'), 'Borrando…', async () => {
      const slug = editing.slug;
      posts = await commit('Blog: borrar — ' + editing.title, index => ({
        index: index.filter(p => p.slug !== slug),
        files: [{ path: 'posts/' + slug + '.html', remove: true }]
      }));
      dirty = false;
      await dropDraft();
      done('Artículo borrado', null, false);
    });
  }

  function done(title, slug, isNew) {
    $('done-title').textContent = title;
    $('done-link').hidden = !slug || isNew;
    $('done-text').textContent = 'La web se actualiza sola en uno o dos minutos.';
    show('done');
    if (!slug) return;
    const url = 'posts/' + slug + '.html';
    $('done-link').href = url;
    if (!isNew) return;
    let tries = 0;
    const check = async () => {
      if ($('view-done').hidden) return;
      const ok = await fetch(url, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok, () => false);
      if (ok) {
        $('done-text').textContent = 'Tu artículo ya se ve en la web.';
        $('done-link').hidden = false;
      } else if (++tries < 40) setTimeout(check, 8000);
      else $('done-text').textContent = 'Está guardado, pero la web tarda más de lo normal en actualizarse. Míralo más tarde.';
    };
    setTimeout(check, 3000);
  }

  /* ---------- Botones ---------- */

  let range = null; // el cursor se pierde al abrir un diálogo o elegir un archivo
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s.rangeCount && $('editor').contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange();
  });
  function restoreCursor() {
    $('editor').focus();
    if (range && $('editor').contains(range.startContainer)) {
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(range);
    }
  }

  document.execCommand('defaultParagraphSeparator', false, 'p');
  document.querySelector('.toolbar').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  document.querySelectorAll('.toolbar [data-cmd]').forEach(b => {
    b.onclick = () => { restoreCursor(); document.execCommand(b.dataset.cmd); changed(); };
  });
  document.querySelectorAll('.toolbar [data-block]').forEach(b => {
    b.onclick = () => { restoreCursor(); document.execCommand('formatBlock', false, b.dataset.block); changed(); };
  });

  $('add-link').onclick = () => {
    let url = prompt('Pega aquí la dirección del enlace:');
    if (!url || !url.trim()) return;
    url = url.trim();
    if (!/^(https?:|mailto:)/i.test(url)) url = (url.includes('@') && !url.includes('/') ? 'mailto:' : 'https://') + url;
    restoreCursor();
    if (getSelection().isCollapsed) document.execCommand('insertHTML', false, `<a href="${T.esc(url)}">${T.esc(url)}</a>&nbsp;`);
    else document.execCommand('createLink', false, url);
    changed();
  };

  $('add-photo').onclick = () => $('photo-file').click();
  $('photo-file').onchange = async e => {
    const files = [...e.target.files];
    e.target.value = '';
    await insertPhotos(files);
  };
  async function insertPhotos(files) {
    error('edit-error', '');
    try {
      for (const f of files) {
        const src = await shrink(f);
        restoreCursor();
        document.execCommand('insertHTML', false, `<p><img src="${src}" alt=""></p><p><br></p>`);
        changed();
      }
    } catch (err) { error('edit-error', explain(err)); }
  }
  $('cover-pick').onclick = () => $('cover-file').click();
  $('cover-file').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    error('edit-error', '');
    try { cover = await shrink(f); showCover(); changed(); } catch (err) { error('edit-error', explain(err)); }
  };

  $('editor').addEventListener('paste', e => {
    e.preventDefault();
    const images = [...e.clipboardData.files].filter(f => f.type.startsWith('image/'));
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (images.length && !text) return insertPhotos(images);
    if (html) document.execCommand('insertHTML', false, cleanPaste(html));
    else document.execCommand('insertHTML', false, text.split(/\n\s*\n/).map(p => '<p>' + T.esc(p).replace(/\n/g, '<br>') + '</p>').join(''));
    changed();
  });
  $('editor').addEventListener('drop', e => {
    e.preventDefault();
    const images = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    if (images.length) insertPhotos(images);
  });

  $('view-edit').addEventListener('input', changed);
  $('publish').onclick = publish;
  $('delete').onclick = removePost;
  $('new-post').onclick = newPost;
  $('draft-open').onclick = openDraft;
  $('draft-drop').onclick = async () => {
    if (!confirm('¿Descartar el artículo sin publicar?')) return;
    await dropDraft();
    $('draft-banner').hidden = true;
  };
  $('back').onclick = async () => { await saveNow(); dirty = false; loadList(); };
  $('done-back').onclick = loadList;
  $('filter').oninput = renderList;
  $('logout').onclick = () => {
    if (!confirm('Para volver a escribir en este ordenador necesitarás la llave. ¿Desconectar?')) return;
    localStorage.removeItem(TOKEN_KEY);
    show('setup');
  };
  $('setup-form').onsubmit = async e => {
    e.preventDefault();
    const token = $('token').value.trim();
    error('setup-error', '');
    try {
      const repo = await gh('', { token });
      if (!repo.permissions || !repo.permissions.push) throw new ApiError(403, 'sin permiso de escritura');
      localStorage.setItem(TOKEN_KEY, token);
      $('token').value = '';
      loadList();
    } catch (err) { error('setup-error', explain(err)); }
  };
  window.addEventListener('beforeunload', e => { if (dirty) { saveNow(); e.preventDefault(); } });

  if (localStorage.getItem(TOKEN_KEY)) loadList(); else show('setup');
})();
