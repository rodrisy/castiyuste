/* ============================================
   CASTI YUSTE COACH - Blog JS
   Loads posts from data/posts.json and renders them
   ============================================ */

const IN_POSTS_DIR = typeof window !== 'undefined'
  && window.location.pathname.includes('/posts/');

const POSTS_URL = IN_POSTS_DIR ? '../data/posts.json' : 'data/posts.json';
const POST_PATH = IN_POSTS_DIR ? '' : 'posts/';
// posts.json stores image paths relative to the site root.
const ASSET_PREFIX = IN_POSTS_DIR ? '../' : '';

let allPosts = [];

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// «Family» es el nombre interno de la categoría; en pantalla va en español.
const CATEGORY_LABELS = { Family: 'Familia' };

function categoryLabel(post) {
  const cat = (post.categories || [])[0] || 'Blog';
  return CATEGORY_LABELS[cat] || cat;
}

function displayDate(post) {
  if (!post.date_iso) return post.date || '';
  return new Date(post.date_iso + 'T12:00:00')
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

// La misma tarjeta para la portada y el blog; `variant` cambia la composición:
// 'lead' (grande), 'row' (foto pequeña a la izquierda) o '' (rejilla del blog).
function createCard(post, variant) {
  const img = post.image
    ? `<img src="${ASSET_PREFIX}${escapeHtml(post.image)}" alt="" loading="lazy">` : '';
  return `
    <a href="${POST_PATH}${encodeURIComponent(post.slug)}.html" class="post-card ${variant}">
      <div class="thumb">${img}</div>
      <div>
        <div class="meta"><b>${escapeHtml(categoryLabel(post))}</b> · ${escapeHtml(displayDate(post))}</div>
        <h3>${escapeHtml(post.title)}</h3>
      </div>
    </a>`;
}

async function loadPosts() {
  try {
    const res = await fetch(POSTS_URL);
    allPosts = await res.json();
    renderHomeRail();
    renderBlogPage(new URLSearchParams(window.location.search).get('cat'));
  } catch (e) {
    console.warn('Could not load posts.json — are you running from a web server?', e);
  }
}

function renderHomeRail() {
  const rail = document.getElementById('home-rail');
  if (!rail) return;
  const [lead, ...rest] = allPosts.slice(0, 5);
  if (!lead) return;
  rail.innerHTML = createCard(lead, 'lead')
    + `<div class="latest-list">${rest.map(p => createCard(p, 'row')).join('')}</div>`;
}

function renderBlogPage(filter) {
  const grid = document.getElementById('blog-grid');
  if (!grid) return;

  const posts = filter && filter !== 'Todos'
    ? allPosts.filter(p => p.categories && p.categories.includes(filter))
    : allPosts;

  grid.innerHTML = posts.length
    ? posts.map(p => createCard(p, '')).join('')
    : '<p class="blog-empty">No hay artículos en esta categoría.</p>';

  // Marca el filtro activo y esconde los que aún no tienen artículos
  document.querySelectorAll('.filter-btn').forEach(b => {
    const cat = b.dataset.filter || 'Todos';
    b.hidden = cat !== 'Todos' && !allPosts.some(p => (p.categories || []).includes(cat));
    const on = (b.dataset.filter || '') === (filter || 'Todos');
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

document.addEventListener('DOMContentLoaded', function () {
  loadPosts();

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      renderBlogPage(this.dataset.filter);
    });
  });
});
