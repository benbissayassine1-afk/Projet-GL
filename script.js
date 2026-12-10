/* StudentHub – front-end logic v2 */
(() => {
'use strict';
const API = 'backend/';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page = document.body.dataset.page;
const state = { user: null, offline: false };
let markReady;

const ICONS = {
 doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
 bag:'<path d="M6 7h12l1 13H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
 home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 logout:'<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 bed:'<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.3a6.5 6.5 0 0 1 3.5 5.7"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 chev:'<path d="M6 9l6 6 6-6"/>',
 check:'<path d="M5 12l5 5 9-10"/>',
 upload:'<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
 cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
 bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
 chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L3 20l1-4.6A8 8 0 1 1 21 12z"/>',
 send:'<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
 spark:'<path d="M12 3l2.2 6.3L21 12l-6.8 2.7L12 21l-2.2-6.3L3 12l6.8-2.7z"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const paintIcons = (root = document) => $$('i[data-i]', root).forEach(el => { el.outerHTML = icon(el.dataset.i); });
const safeNext = () => { const n = new URLSearchParams(location.search).get('next'); return n && /^[a-z]+\.html(\?[\w=%&.\-]*)?$/.test(n) ? n : 'index.html'; };

/* ---------- network ---------- */
async function api(path, opts = {}) {
  let res;
  try { res = await fetch(API + path, { credentials: 'same-origin', ...opts }); }
  catch { state.offline = true; throw new Error('Serveur injoignable. Démarrez Apache (XAMPP) ou le serveur PHP.'); }
  let data = null;
  try { data = await res.json(); } catch { state.offline = true; throw new Error('Le serveur PHP ne répond pas correctement. Ouvrez le site via http://localhost/… et non en double-cliquant sur le fichier.'); }
  if (!res.ok) { const e = new Error(data.error || 'Une erreur est survenue.'); e.status = res.status; throw e; }
  return data;
}
const postJSON = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/* ---------- helpers ---------- */
const toDate = d => new Date(String(d).replace(' ', 'T') + 'Z');
const fmtDate = d => toDate(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = d => {
  const s = (Date.now() - toDate(d)) / 1000;
  if (s < 60) return 'À l’instant';
  if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `Il y a ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `Il y a ${Math.floor(s / 86400)} j`;
  return fmtDate(d);
};
const price = n => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' DT';
function toast(msg, bad = false) {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' err2' : '');
  t.innerHTML = (bad ? '' : icon('check')) + `<span>${esc(msg)}</span>`;
  box.append(t);
  setTimeout(() => t.remove(), 4200);
}

/* ---------- layout (header + footer) ---------- */
function layout() {
  const links = [['index.html','Accueil','home'],['documents.html','Documents','documents'],['marketplace.html','Marketplace','marketplace'],['logement.html','Logement','logement']];
  const hdr = document.createElement('header');
  hdr.className = 'hdr';
  hdr.innerHTML = `<div class="wrap">
    <a class="brand" href="index.html" aria-label="StudentHub – accueil"><img src="images/logo.svg" alt="" width="38" height="38">Student<b>Hub</b></a>
    <nav class="nav" id="nav" aria-label="Navigation principale">${links.map(l => `<a href="${l[0]}" class="${l[2] === page ? 'on' : ''}" ${l[2] === page ? 'aria-current="page"' : ''}>${l[1]}</a>`).join('')}</nav>
    <div class="acct" id="acct"></div>
    <button class="burger" id="burger" aria-label="Ouvrir le menu" aria-expanded="false">${icon('menu')}</button>
  </div>`;
  document.body.prepend(hdr);
  $('#burger').addEventListener('click', e => { const o = $('#nav').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });

  const ftr = document.createElement('footer');
  ftr.className = 'ftr';
  ftr.innerHTML = `<div class="wrap"><div class="g">
    <div><a class="brand" href="index.html"><img src="images/logo.svg" alt="" width="38" height="38">Student<b>Hub</b></a>
      <p style="margin-top:16px;max-width:340px">La plateforme qui rassemble cours, bons plans et logements pour la vie étudiante, du premier cours au prochain déménagement.</p></div>
    <div><h4>Navigation</h4>${links.map(l => `<a href="${l[0]}">${l[1]}</a>`).join('')}</div>
    <div><h4>Compte</h4><a href="login.html">Connexion</a><a href="register.html">Créer un compte</a><a href="messages.html">Messages</a></div></div>
    <div class="cp"><span>© ${new Date().getFullYear()} StudentHub. Tous droits réservés.</span><span>Imaginé pour la vie étudiante.</span></div></div>`;
  document.body.append(ftr);
}

/* ---------- account area, notifications, messages badge ---------- */
let notifs = [];
const NI = { message: ['chat', 'ni-b'], success: ['check', 'ni-g'], welcome: ['cap', 'ni-b'], warning: ['x', 'ni-r'] };
const setBadge = (sel, n) => { const el = $(sel); if (!el) return; el.hidden = !n; el.textContent = n > 99 ? '99+' : n; };

function renderNotifs() {
  const box = $('#nl'); if (!box) return;
  box.innerHTML = notifs.length ? notifs.map(n => {
    const [ic, cl] = NI[n.type] || NI.success;
    const link = n.link && /^[\w][\w./?=&%-]*$/.test(n.link) ? n.link : '#';
    return `<a class="ni ${n.is_read ? '' : 'un'}" href="${esc(link)}" data-id="${n.id}"><span class="nic ${cl}">${icon(ic)}</span>
      <span class="nt"><b>${esc(n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ''}<small>${ago(n.created_at)}</small></span></a>`;
  }).join('') : '<p class="none" style="padding:30px;text-align:center">Aucune notification pour le moment.</p>';
}
async function refreshCounters() {
  if (!state.user) return;
  try {
    const d = await api('notifications.php');
    notifs = d.items; setBadge('#nb', d.unread); setBadge('#mb', d.messages_unread); renderNotifs();
    window.dispatchEvent(new CustomEvent('sh:counters', { detail: d }));
  } catch {}
}

function renderAcct() {
  const el = $('#acct'); if (!el) return;
  const u = state.user;
  if (!u) { el.innerHTML = `<a class="btn btn-o btn-s" href="login.html">Connexion</a><a class="btn btn-d btn-s" href="register.html">Inscription</a>`; return; }
  const ini = u.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  el.innerHTML = `
    <div class="nwrap"><button class="ib" id="bellBtn" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">${icon('bell')}<span class="badge" id="nb" hidden></span></button>
      <div class="pnl" id="np" hidden><div class="pnl-h"><b>Notifications</b><button class="lnk" id="readAll">Tout marquer comme lu</button></div><div class="pnl-b" id="nl"></div></div></div>
    <a class="ib" href="messages.html" aria-label="Messages">${icon('chat')}<span class="badge" id="mb" hidden></span></a>
    <div class="nwrap"><button class="umenu" id="um" aria-haspopup="true" aria-expanded="false"><span class="avatar">${esc(ini)}</span><span class="n">${esc(u.name.split(' ')[0])}</span>${icon('chev')}</button>
      <div class="drop" id="drop"><p><b>${esc(u.name)}</b>${esc(u.email)}</p>
        ${u.role === 'admin' ? `<a href="admin.html" style="display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:8px;font-weight:650;font-size:.92rem;color:var(--blue)">${icon('cap')}Administration</a>` : ''}
        <button id="lo">${icon('logout')}Se déconnecter</button></div></div>`;
  const closeAll = () => { $('#np').hidden = true; $('#bellBtn').setAttribute('aria-expanded', 'false'); $('#drop').classList.remove('open'); $('#um').setAttribute('aria-expanded', 'false'); };
  $('#bellBtn').addEventListener('click', e => { e.stopPropagation(); const open = $('#np').hidden; closeAll(); $('#np').hidden = !open; e.currentTarget.setAttribute('aria-expanded', open); if (open) refreshCounters(); });
  $('#um').addEventListener('click', e => { e.stopPropagation(); const open = !$('#drop').classList.contains('open'); closeAll(); $('#drop').classList.toggle('open', open); e.currentTarget.setAttribute('aria-expanded', open); });
  $('#np').addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', closeAll);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  $('#readAll').addEventListener('click', async () => { try { await postJSON('notifications.php?action=read', {}); } catch {} refreshCounters(); });
  $('#nl').addEventListener('click', async e => {
    const a = e.target.closest('a.ni'); if (!a) return;
    e.preventDefault();
    try { await postJSON('notifications.php?action=read', { id: a.dataset.id }); } catch {}
    const href = a.getAttribute('href');
    if (href && href !== '#') location.href = href; else refreshCounters();
  });
  $('#lo').addEventListener('click', async () => { try { await postJSON('auth.php?action=logout', {}); } catch {} location.href = 'index.html'; });
  renderNotifs();
}
async function loadUser() {
  try { state.user = (await api('auth.php?action=me')).user; } catch { state.user = null; }
  renderAcct();
  if (state.user) { refreshCounters(); setInterval(() => { if (!document.hidden) refreshCounters(); }, 30000); }
}

/* ---------- modals & forms ---------- */
function setupModals(onPublished) {
  $$('[data-open]').forEach(b => b.addEventListener('click', () => {
    if (!state.user) { toast(state.offline ? 'Serveur PHP non démarré : publication indisponible.' : 'Connectez-vous pour publier.', true); if (!state.offline) setTimeout(() => location.href = 'login.html?next=' + page + '.html', 900); return; }
    $('#' + b.dataset.open).showModal();
  }));
  $$('dialog').forEach(d => {
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    $$('[data-close]', d).forEach(b => b.addEventListener('click', () => d.close()));
  });
  $$('.drop-z').forEach(z => {
    const inp = $('input', z), names = $('.names', z);
    const show = () => names.textContent = [...inp.files].map(f => f.name).join(', ');
    inp.addEventListener('change', show);
    ['dragover', 'dragenter'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, () => z.classList.remove('over')));
    z.addEventListener('drop', e => { e.preventDefault(); inp.files = e.dataTransfer.files; show(); });
  });
  $$('form[data-endpoint]').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('.err', f), btn = $('button[type=submit]', f);
    err.classList.remove('show'); btn.disabled = true;
    try {
      await api(f.dataset.endpoint, { method: 'POST', body: new FormData(f) });
      f.reset(); $$('.names', f).forEach(n => n.textContent = '');
      f.closest('dialog').close();
      toast('Publication réussie.');
      onPublished?.(); refreshCounters();
    } catch (x) {
      if (x.status === 401) { toast('Session expirée, reconnectez-vous.', true); setTimeout(() => location.href = 'login.html', 900); }
      err.textContent = x.message; err.classList.add('show');
    } finally { btn.disabled = false; }
  }));
}

/* ---------- listings ---------- */
const PALETTE = { Mobilier:['#4f46e5','#8b84ff'], Cuisine:['#0a8a73','#4fd1b8'], 'Électronique':['#7c3aed','#b794ff'], Livres:['#e29410','#ffcb6b'], Autre:['#334a8a','#6b86cf'], Studio:['#d9412f','#ff8f7e'], Appartement:['#4f46e5','#8b84ff'], Chambre:['#e29410','#ffcb6b'], Maison:['#0a8a73','#4fd1b8'] };
const thumb = (item, key, ic, tag) => {
  const [c1, c2] = PALETTE[item[key]] || PALETTE.Autre;
  const img = item.images?.[0] ? `<img src="${esc(item.images[0])}" alt="${esc(item.title)}" loading="lazy">` : '';
  return `<div class="thumb" style="--c1:${c1};--c2:${c2}">${img ? '' : icon(ic)}${img}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</div>`;
};
const contactBtn = (uid, title, label = true) => state.user && state.user.id == uid
  ? '<span class="chip">Votre annonce</span>'
  : `<a class="btn btn-o btn-s" href="messages.html?to=${uid}&about=${encodeURIComponent(title)}" aria-label="Contacter ${esc(title)}">${icon('chat')}${label ? 'Contacter' : ''}</a>`;
const emptyBox = (t, p) => `<div class="empty">${icon('search')}<h3>${t}</h3><p>${p}</p></div>`;
const skeleton = n => Array.from({ length: n }, () => '<div class="skel"></div>').join('');
const plural = (n, a, b) => `${n} ${n > 1 ? b : a}`;

function bindFilters(form, load) {
  let t;
  form.addEventListener('submit', e => { e.preventDefault(); load(); });
  $$('select', form).forEach(s => s.addEventListener('change', load));
  $$('input[type=search],input[type=number]', form).forEach(i => i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 300); }));
}
const qs = form => new URLSearchParams([...new FormData(form)].filter(([, v]) => v !== '')).toString();

function initDocuments() {
  const form = $('#filters'), list = $('#list'), count = $('#count');
  async function load() {
    list.innerHTML = skeleton(3);
    try {
      const { items } = await api('documents.php?' + qs(form));
      count.textContent = items.length ? `${plural(items.length, 'document trouvé', 'documents trouvés')}` : '';
      list.innerHTML = items.length ? items.map(d => `<article class="row">
        <div class="fi">${icon('doc')}<em>PDF</em></div>
        <div><h3>${esc(d.title)}</h3>${d.description ? `<p>${esc(d.description)}</p>` : ''}
          <div class="meta"><span class="chip b">${esc(d.subject)}</span><span class="chip">${esc(d.doc_type)}</span><span class="chip">${esc(d.level)}</span><span>${esc(d.author_short)} · ${fmtDate(d.created_at)}</span></div></div>
        <div class="acts">${contactBtn(d.user_id, d.title, false)}<a class="btn btn-o btn-s" target="_blank" rel="noopener" href="${API}download.php?id=${d.id}&inline=1">${icon('eye')}Consulter</a><a class="btn btn-d btn-s" href="${API}download.php?id=${d.id}">${icon('download')}Télécharger</a></div>
      </article>`).join('') : emptyBox('Aucun document pour l’instant', 'Modifiez vos filtres ou partagez le premier document.');
    } catch (e) { count.textContent = ''; list.innerHTML = emptyBox('Impossible de charger les documents', esc(e.message)); }
  }
  bindFilters(form, load); setupModals(load); load();
}

function initMarketplace() {
  const form = $('#filters'), list = $('#list'), count = $('#count');
  async function load() {
    list.innerHTML = skeleton(3);
    try {
      const { items } = await api('marketplace.php?' + qs(form));
      count.textContent = items.length ? plural(items.length, 'annonce trouvée', 'annonces trouvées') : '';
      list.innerHTML = items.length ? items.map(a => `<article class="card">${thumb(a, 'category', 'bag', a.category)}
        <div class="cb"><div class="top"><h3>${esc(a.title)}</h3><span class="price">${price(a.price)}</span></div>
          <div class="meta"><span class="chip b">${esc(a.item_state)}</span><span class="chip">${icon('pin')} ${esc(a.city)}</span></div>
          ${a.description ? `<p>${esc(a.description)}</p>` : ''}
          <div class="by"><span>Vendu par<b>${esc(a.author_short)}</b></span>${contactBtn(a.user_id, a.title)}</div></div></article>`).join('')
        : emptyBox('Aucune annonce trouvée', 'Essayez d’élargir votre recherche ou vendez un article.');
    } catch (e) { count.textContent = ''; list.innerHTML = emptyBox('Impossible de charger les annonces', esc(e.message)); }
  }
  bindFilters(form, load); setupModals(load); load();
}

function initLogement() {
  const form = $('#filters'), list = $('#list'), count = $('#count'), kind = $('#kind');
  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('.tabs button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    kind.value = b.dataset.kind; load();
  }));
  async function load() {
    list.innerHTML = skeleton(2);
    try {
      const { items } = await api('logement.php?' + qs(form));
      count.textContent = items.length ? plural(items.length, 'annonce trouvée', 'annonces trouvées') : '';
      list.innerHTML = items.length ? items.map(h => `<article class="card hcard">${thumb(h, 'housing_type', 'home', h.kind === 'colocation' ? 'Colocation' : 'Location')}
        <div class="cb"><h3>${esc(h.title)}</h3><span class="price">${price(h.price)} <small>/ mois</small></span>
          <div class="meta"><span class="chip b">${icon('pin')} ${esc(h.city)}</span><span class="chip">${esc(h.housing_type)}</span><span class="chip">${icon('bed')} ${plural(h.rooms, 'pièce', 'pièces')}</span>${h.kind === 'colocation' ? `<span class="chip">${icon('users')} ${plural(h.places, 'place', 'places')}</span>` : ''}</div>
          ${h.description ? `<p>${esc(h.description)}</p>` : ''}
          <div class="by"><span>Proposé par<b>${esc(h.author_short)}</b>${h.conditions ? `<small>${esc(h.conditions)}</small>` : ''}</span>${contactBtn(h.user_id, h.title)}</div></div></article>`).join('')
        : emptyBox('Aucune annonce de logement', 'Modifiez vos critères ou proposez un logement.');
    } catch (e) { count.textContent = ''; list.innerHTML = emptyBox('Impossible de charger les logements', esc(e.message)); }
  }
  bindFilters(form, load); setupModals(load); load();
}

/* ---------- home: live counters ---------- */
function countUp(el, to) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || to < 2) { el.textContent = to.toLocaleString('fr-FR'); return; }
  const t0 = performance.now();
  const step = t => { const p = Math.min((t - t0) / 1000, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('fr-FR'); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
async function initHome() {
  const box = $('#hstats'); if (!box) return;
  try { const s = await api('stats.php'); $$('[data-count]', box).forEach(el => countUp(el, s[el.dataset.count] || 0)); }
  catch { $$('[data-count]', box).forEach(el => el.textContent = '—'); }
}

/* ---------- auth pages ---------- */
function initAuth() {
  const f = $('#authForm'), err = $('.err', f);
  $$('.pw button').forEach(b => b.addEventListener('click', () => {
    const i = $('input', b.parentElement), show = i.type === 'password';
    i.type = show ? 'text' : 'password'; b.textContent = show ? 'Masquer' : 'Afficher';
  }));
  const meter = $('#meter');
  if (meter) $('#password').addEventListener('input', e => {
    const v = e.target.value;
    const score = (v.length >= 8) + (/[A-Z]/.test(v) && /[a-z]/.test(v)) + /\d/.test(v) + /[^\w\s]/.test(v) + (v.length >= 12);
    const lv = [['0%', '#d63a3a', ''], ['25%', '#d63a3a', 'Faible'], ['45%', '#f5a524', 'Moyen'], ['70%', '#f5a524', 'Correct'], ['90%', '#0a8a73', 'Solide'], ['100%', '#0a8a73', 'Excellent']][v ? Math.max(score, 1) : 0];
    $('i', meter).style.width = lv[0]; $('i', meter).style.background = lv[1]; $('#mtxt').textContent = lv[2];
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); err.classList.remove('show');
    const d = Object.fromEntries(new FormData(f));
    if (page === 'register' && d.password !== d.confirm) { err.textContent = 'Les mots de passe ne correspondent pas.'; err.classList.add('show'); return; }
    const btn = $('button[type=submit]', f); btn.disabled = true;
    try { await postJSON('auth.php?action=' + page, d); location.href = safeNext(); }
    catch (x) { err.textContent = x.message; err.classList.add('show'); btn.disabled = false; }
  });
}

/* ---------- shared API for admin.js / messages.js ---------- */
window.StudentHub = { state, api, postJSON, esc, toast, icon, paintIcons, fmtDate, ago, refreshCounters, ready: new Promise(r => { markReady = r; }) };

/* ---------- boot ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  paintIcons();
  const isAuth = page === 'login' || page === 'register';
  if (!isAuth) layout();
  paintIcons();
  if (isAuth) initAuth();
  await loadUser();
  markReady();
  if (isAuth && state.user) { location.href = safeNext(); return; }
  if (page === 'home') initHome();
  if (page === 'documents') initDocuments();
  if (page === 'marketplace') initMarketplace();
  if (page === 'logement') initLogement();
});
})();
