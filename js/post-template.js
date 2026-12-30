/* ============================================
   Plantilla de los artículos del blog.
   La usa el editor (admin.html) para generar posts/<slug>.html
   ============================================ */
(function (root) {
  // Mismo formato que las fechas ya existentes en data/posts.json
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function displayDate(iso) {
    const [y, m, d] = iso.split('-');
    return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
  }

  // Fecha que se lee en la cabecera del artículo: «5 de abril de 2026»
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // «Family» es el nombre interno de la categoría; en pantalla va en español.
  const LABELS = { Family: 'Familia' };

  function longDate(iso) {
    const [y, m, d] = iso.split('-');
    return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
  }

  function slugify(str) {
    return str.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim().replace(/[\s-]+/g, '-')
      .substring(0, 70).replace(/^-+|-+$/g, '');
  }

  // post: { title, date_iso, categories, excerpt }, bodyHtml: contenido ya limpio
  function renderPost(post, bodyHtml) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(post.title)} | Casti Yuste Coach</title>
  <meta name="description" content="${esc(post.excerpt)}">
  <link rel="icon" type="image/png" href="../img/brand/favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400..700;1,400..700&family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
  <link rel="stylesheet" href="../css/styles.css">
</head>
<body><!-- ANNOUNCEMENT BAR (main.js pone aquí el último artículo) -->
<div class="announce">
  <a href="../blog.html">Nuevo en el blog &nbsp;→</a>
</div>

<!-- HEADER -->
<header class="site-header">
  <a href="../index.html" class="brand"><img src="../img/brand/wordmark.png" alt="Casti Yuste Coach" class="brand-word" width="520" height="189"><img src="../img/brand/globe-color.png" alt="" class="brand-icon" width="193" height="240"></a>
  <ul class="nav-links" id="menu">
    <li><a href="../index.html">Home</a></li>
    <li><a href="../sobre-mi.html">Sobre mí</a></li>
    <li><a href="../coaching.html">Coaching</a></li>
    <li><a href="../talleres.html">Talleres</a></li>
    <li><a href="../libros.html">Libros</a></li>
    <li><a href="../blog.html" class="active">Blog</a></li>
    <li><a href="../contacto.html">Contacto</a></li>
    <li class="nav-cta"><a href="https://calendly.com/castiyuste/30min" target="_blank" rel="noopener" class="btn btn-primary">Reservar sesión</a></li>
  </ul>
  <a href="https://calendly.com/castiyuste/30min" target="_blank" rel="noopener" class="btn btn-primary header-cta">Reservar sesión</a>
  <button class="nav-hamburger" type="button" aria-label="Menú" aria-expanded="false" aria-controls="menu"><span></span><span></span><span></span></button>
</header>
<section class="post-header">
  <div class="post-meta">
    <span class="post-category">${esc(LABELS[post.categories[0]] || post.categories[0] || 'Blog')}</span>
    <span class="post-date">${esc(longDate(post.date_iso))}</span>
  </div>
  <h1 class="post-title">${esc(post.title)}</h1>
</section>

<article class="post-body">
${bodyHtml}
  <div class="post-nav"></div>
  <div class="post-end" style="text-align:center;padding:40px 0 20px;border-top:1px solid var(--peach-mid);margin-top:2rem;">
    <a href="../blog.html" class="btn btn-outline-salmon">← Volver al blog</a>
  </div>
</article>
<footer>
  <div class="footer-inner">
    <div class="footer-brand">
      <div class="footer-logo">Casti Yuste</div>
      <p>Coach Experta Internacional en Valores y expatriaciones. Te acompaño a disfrutar de una vida plena allá donde residas con mi método «Despegar Consciente».</p>
    </div>
    <div class="footer-nav">
      <h4>Páginas</h4>
      <ul><li><a href="../index.html">Home</a></li><li><a href="../sobre-mi.html">Sobre mí</a></li><li><a href="../coaching.html">Coaching</a></li><li><a href="../talleres.html">Talleres</a></li><li><a href="../libros.html">Libros</a></li><li><a href="../blog.html">Blog</a></li><li><a href="../contacto.html">Contacto</a></li></ul>
    </div>
    <div class="footer-contact">
      <h4>Contacto</h4>
      <a href="mailto:info@castiyuste.com">info@castiyuste.com</a>
      <div class="footer-social">
        <a href="https://www.instagram.com/castiyuste/" aria-label="Instagram" target="_blank" rel="noopener"><i class="fab fa-instagram"></i></a>
        <a href="https://www.linkedin.com/in/castiyuste" aria-label="LinkedIn" target="_blank" rel="noopener"><i class="fab fa-linkedin-in"></i></a>
        <a href="https://www.facebook.com/casti.yuste/" aria-label="Facebook" target="_blank" rel="noopener"><i class="fab fa-facebook-f"></i></a>
        <a href="https://www.youtube.com/@CastiYuste" aria-label="YouTube" target="_blank" rel="noopener"><i class="fab fa-youtube"></i></a>
      </div>
    </div>
  </div>
  <div class="footer-bottom"><p>© ${post.date_iso.slice(0, 4)} Casti Yuste Coach.</p><a href="../politica-privacidad.html">Política de privacidad</a></div>
</footer>
<script src="../js/main.js"></script>
<a href="../coaching.html" class="badge-fab">¿Nueva por aquí?</a>
</body></html>
`;
  }

  const api = { esc, displayDate, slugify, renderPost };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PostTemplate = api;
})(typeof window !== 'undefined' ? window : globalThis);
