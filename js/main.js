/* ============================================
   CASTI YUSTE COACH - Main JS
   ============================================ */

// Clave de https://web3forms.com (gratis, sin contraseña). No es secreta: está
// pensada para ir en la web y sólo permite enviar mensajes al correo de Casti.
const WEB3FORMS_KEY = 'f641f20d-205b-48c8-a1bb-da290b35d29f';
const CONTACT_EMAIL = 'info@castiyuste.com';

document.addEventListener('DOMContentLoaded', function () {

  // Mobile nav toggle
  const hamburger = document.querySelector('.nav-hamburger');
  const navLinks = document.querySelector('.nav-links');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', function () {
      navLinks.classList.toggle('open');
    });
  }

  // FAQ accordion
  document.querySelectorAll('.faq-item').forEach(item => {
    const question = item.querySelector('.faq-question');
    if (question) {
      question.addEventListener('click', function () {
        const isOpen = item.classList.contains('open');
        document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
        if (!isOpen) item.classList.add('open');
      });
    }
  });

  // Testimonial carousel
  const cards = document.querySelectorAll('.testimonial-slide');
  const dots = document.querySelectorAll('.testimonial-dot');
  let current = 0;

  function showTestimonial(index) {
    cards.forEach((c, i) => c.style.display = i === index ? 'block' : 'none');
    dots.forEach((d, i) => d.classList.toggle('active', i === index));
    current = index;
  }

  if (cards.length > 0) {
    showTestimonial(0);
    dots.forEach((dot, i) => dot.addEventListener('click', () => showTestimonial(i)));
    if (cards.length > 1) {
      setInterval(() => showTestimonial((current + 1) % cards.length), 5500);
    }
  }

  // Active nav link — compare file names so ../blog.html matches blog.html,
  // and map section pages back to the menu item that owns them: any article
  // under /posts/ belongs to Blog, and the coaching destinations belong to
  // Coaching (they have no menu entry of their own since the dropdown went).
  const COACHING_PAGES = [
    'coaching.html',
    'coaching-personal.html',
    'coaching-grupal.html',
    'coaching-empresas.html',
    'programa.html',
    'mi-metodo.html'
  ];

  const inPosts = window.location.pathname.includes('/posts/');
  // Cloudflare Pages sirve /blog en lugar de /blog.html
  let currentFile = window.location.pathname.split('/').pop() || 'index.html';
  if (!currentFile.includes('.')) currentFile += '.html';

  let target = currentFile;
  if (inPosts) target = 'blog.html';
  else if (COACHING_PAGES.includes(currentFile)) target = 'coaching.html';

  document.querySelectorAll('.nav-links a').forEach(link => {
    const file = (link.getAttribute('href') || '').split('/').pop();
    link.classList.toggle('active', file === target);
  });

  // Press quote rotator (hero)
  const slides = document.querySelectorAll('#press-rotator .quote-slide');
  const dotWrap = document.getElementById('press-dots');
  if (slides.length && dotWrap) {
    let active = 0;
    let timer = null;

    slides.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.className = 'quote-dot' + (i === 0 ? ' active' : '');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Ver aparición ' + (i + 1));
      dot.addEventListener('click', () => { show(i); restart(); });
      dotWrap.appendChild(dot);
    });

    const dots = dotWrap.querySelectorAll('.quote-dot');

    function show(i) {
      active = i;
      slides.forEach((s, n) => s.classList.toggle('active', n === i));
      dots.forEach((d, n) => d.classList.toggle('active', n === i));
    }

    function restart() {
      clearInterval(timer);
      timer = setInterval(() => show((active + 1) % slides.length), 6000);
    }

    restart();
  }

  // Featured video — click to play, swaps the poster for the real player
  const frame = document.getElementById('tve-video');
  if (frame) {
    frame.addEventListener('click', function () {
      if (frame.classList.contains('is-playing')) return;

      const url = frame.dataset.video || window.TVE_VIDEO_URL || '';
      if (!url) {
        const cap = frame.querySelector('.video-caption');
        if (cap) cap.textContent = 'Añade la URL del vídeo en index.html (TVE_VIDEO_URL)';
        console.warn('[castiyuste] No hay URL de vídeo configurada. ' +
          'Define window.TVE_VIDEO_URL en index.html o data-video en #tve-video.');
        return;
      }

      const isFile = /\.(mp4|webm|ogg)(\?|$)/i.test(url);
      const player = document.createElement(isFile ? 'video' : 'iframe');

      if (isFile) {
        player.src = url;
        player.controls = true;
        player.autoplay = true;
      } else {
        // add autoplay for the common embed providers
        player.src = url + (url.includes('?') ? '&' : '?') + 'autoplay=1';
        player.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture';
        player.allowFullscreen = true;
      }
      player.title = 'Casti Yuste en 24 Horas · TVE';

      frame.classList.add('is-playing');
      frame.appendChild(player);
    });
  }

  // El badge flotante es un «empieza por aquí»: en la página a la que apunta
  // no haría nada, así que se retira en lugar de quedarse como control muerto.
  const badge = document.querySelector('.badge-fab');
  if (badge) {
    const dest = (badge.getAttribute('href') || '').split('/').pop();
    if (dest && dest === currentFile) badge.remove();
  }

  // Reseñas — «Leer más» sólo cuando el texto se está recortando de verdad,
  // así una reseña corta no muestra un botón que no hace nada.
  document.querySelectorAll('.review-card').forEach(card => {
    const text = card.querySelector('.review-text');
    const btn = card.querySelector('.review-more');
    if (!text || !btn) return;

    if (text.scrollHeight <= text.clientHeight + 2) {
      btn.remove();
      text.classList.remove('clamped');
      return;
    }

    btn.addEventListener('click', () => {
      const collapsed = text.classList.toggle('clamped');
      btn.textContent = collapsed ? 'Leer más' : 'Leer menos';
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
  });

  // Formularios: contacto y newsletter
  function setStatus(form, text) {
    let el = form.querySelector('.form-status');
    if (!el) {
      el = document.createElement('p');
      el.className = 'form-status';
      el.setAttribute('role', 'status');
      form.appendChild(el);
    }
    el.hidden = !text;
    el.style.cssText = 'color:#a34a37;font-size:0.92rem;line-height:1.5;flex-basis:100%;';
    el.textContent = text;
  }

  // Envía y sólo llama a onSent cuando el servicio confirma la entrega.
  // Sin clave, abre el programa de correo con el mensaje ya escrito.
  async function sendForm(form, subject, fields, onSent) {
    if (!WEB3FORMS_KEY) {
      const body = Object.entries(fields).map(([k, v]) => k + ': ' + v).join('\n');
      window.location.href = 'mailto:' + CONTACT_EMAIL +
        '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      setStatus(form, 'Se ha abierto tu programa de correo con el mensaje preparado: pulsa «Enviar» allí. ' +
        'Si no se abre, escríbeme a ' + CONTACT_EMAIL + '.');
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    setStatus(form, '');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.assign(
          { access_key: WEB3FORMS_KEY, subject: subject, from_name: 'castiyuste.com' }, fields))
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || res.status);
      onSent();
    } catch (err) {
      console.error('[castiyuste] No se pudo enviar el formulario:', err);
      setStatus(form, 'No se ha podido enviar. Inténtalo de nuevo o escríbeme a ' + CONTACT_EMAIL + '.');
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  const nlForm = document.querySelector('.newsletter-form');
  if (nlForm) {
    nlForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = nlForm.querySelector('input[type="email"]').value.trim();
      sendForm(nlForm, 'Nueva suscripción a la newsletter', { email: email }, () => {
        nlForm.innerHTML = '<p style="color:var(--green-dark);font-weight:600;padding:12px 0;">✓ ¡Gracias! He recibido tu suscripción.</p>';
      });
    });
  }

  const cForm = document.querySelector('#contact-form');
  if (cForm) {
    cForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const f = new FormData(cForm);
      if (f.get('botcheck')) return; // casilla oculta: sólo la marcan los robots
      const asunto = f.get('asunto').trim();
      sendForm(cForm, 'Web: ' + (asunto || 'nuevo mensaje de ' + f.get('name')), {
        name: f.get('name'), email: f.get('email'), message: f.get('message')
      }, () => {
        cForm.style.display = 'none';
        document.querySelector('#contact-success').style.display = 'block';
      });
    });
  }

  // Aviso superior y «Anterior / Siguiente»: salen de data/posts.json, así se
  // actualizan solos al publicar, editar o borrar un artículo.
  const announce = document.querySelector('.announce a');
  const postNav = inPosts && document.querySelector('.post-nav');
  if (announce || postNav) {
    const root = inPosts ? '../' : '';
    fetch(root + 'data/posts.json', { cache: 'no-cache' }).then(r => r.json()).then(posts => {
      if (!posts.length) return;
      const href = p => root + 'posts/' + encodeURIComponent(p.slug) + '.html';
      if (announce) {
        announce.href = href(posts[0]);
        announce.textContent = 'Nuevo en el blog: «' + posts[0].title + '» \u00a0→';
      }
      const i = posts.findIndex(p => p.slug + '.html' === currentFile);
      if (!postNav || i < 0) return;
      postNav.textContent = '';
      [[posts[i + 1], '← Anterior', 'left'], [posts[i - 1], 'Siguiente →', 'right']].forEach(([p, label, align]) => {
        if (!p) return;
        const item = document.createElement('div');
        item.className = 'post-nav-item';
        item.style.textAlign = align;
        if (align === 'right') item.style.marginLeft = 'auto';
        const l = document.createElement('div');
        l.className = 'post-nav-label';
        l.textContent = label;
        const a = document.createElement('a');
        a.className = 'post-nav-title';
        a.href = href(p);
        a.textContent = p.title;
        item.append(l, a);
        postNav.appendChild(item);
      });
    }).catch(err => console.warn('[castiyuste] No se pudo leer posts.json', err));
  }

});
