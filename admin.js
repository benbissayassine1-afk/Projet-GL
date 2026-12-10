/* StudentHub – tableau de bord administrateur */
(() => {
'use strict';
const S = window.StudentHub;
const { api, postJSON, esc, toast, icon, fmtDate } = S;
const $ = (s, r = document) => r.querySelector(s);
const root = $('#adminRoot');

function ask(title, text, label, danger) {
  return new Promise(res => {
    const d = $('#cf'), y = $('#cf-yes');
    $('#cf-t').textContent = title; $('#cf-p').textContent = text;
    y.textContent = label; y.className = 'btn ' + (danger ? 'btn-r' : 'btn-p');
    let ok = false;
    y.onclick = () => { ok = true; d.close(); };
    $('#cf-no').onclick = () => d.close();
    d.addEventListener('close', () => res(ok), { once: true });
    d.showModal();
  });
}

function shell() {
  root.innerHTML = `
  <div class="stats" id="stats"></div>
  <section aria-labelledby="ut">
    <div class="adm-h"><h2 id="ut">Gestion des utilisateurs</h2>
      <input type="search" id="uq" placeholder="Rechercher un utilisateur…" aria-label="Rechercher un utilisateur"></div>
    <div class="tw"><table><thead><tr><th>Utilisateur</th><th>Adresse e-mail</th><th>Université</th><th>Publications</th><th>Statut</th><th style="text-align:right">Actions</th></tr></thead><tbody id="users"></tbody></table></div>
  </section>
  <section aria-labelledby="mt"><div class="adm-h" style="margin-top:48px;margin-bottom:0"><h2 id="mt">Modération des contenus</h2></div><div class="mod" id="mod"></div></section>`;
}

async function loadStats() {
  const s = await api('admin.php?action=stats');
  const cards = [['users', s.students, 'Total d’étudiants'], ['doc', s.documents, 'Documents publiés'], ['bag', s.listings, 'Annonces Marketplace'], ['home', s.housing, 'Annonces de logement']];
  $('#stats').innerHTML = cards.map(c => `<div class="stat"><span class="si">${icon(c[0])}</span><div><b>${Number(c[1]).toLocaleString('fr-FR')}</b><span class="l">${c[2]}</span></div></div>`).join('');
}

async function loadUsers() {
  const q = encodeURIComponent($('#uq').value.trim());
  const { items } = await api('admin.php?action=users&q=' + q);
  $('#users').innerHTML = items.length ? items.map(u => {
    const ini = u.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const adm = u.role === 'admin', bl = u.status === 'blocked';
    return `<tr>
      <td><div class="who"><span class="avatar">${esc(ini)}</span>${esc(u.name)}</div></td>
      <td>${esc(u.email)}</td><td>${esc(u.university || '—')}</td><td>${u.posts}</td>
      <td><span class="st ${adm ? 'ad' : bl ? 'bl' : ''}">${adm ? 'Admin' : bl ? 'Bloqué' : 'Actif'}</span></td>
      <td><div class="ta">${adm ? '' : `<button class="btn btn-w btn-s" data-act="${bl ? 'unblock' : 'block'}" data-id="${u.id}" data-name="${esc(u.name)}">${bl ? 'Débloquer' : 'Bloquer'}</button>
        <button class="btn btn-r btn-s" data-act="del-user" data-id="${u.id}" data-name="${esc(u.name)}">Supprimer</button>`}</div></td></tr>`;
  }).join('') : '<tr><td colspan="6" class="none" style="text-align:center">Aucun utilisateur trouvé.</td></tr>';
}

async function loadContent() {
  const c = await api('admin.php?action=content');
  const defs = [['documents', 'doc', 'Documents pédagogiques'], ['listings', 'bag', 'Annonces Marketplace'], ['housing', 'home', 'Annonces Logement']];
  $('#mod').innerHTML = defs.map(([k, ic, t]) => `<div class="panel"><h3>${icon(ic)}${t}</h3>
    ${c[k].length ? c[k].map(i => `<div class="mi"><div><b title="${esc(i.title)}">${esc(i.title)}</b><small>Par ${esc(i.author)} · ${fmtDate(i.created_at)}</small></div>
      <div class="acts">${k === 'documents' ? `<a class="btn btn-o btn-s" target="_blank" rel="noopener" href="backend/download.php?id=${i.id}&inline=1" style="margin-right:6px">Consulter</a>` : ''}<button class="btn btn-r btn-s" data-act="del-content" data-type="${k}" data-id="${i.id}" data-title="${esc(i.title)}">Supprimer</button></div></div>`).join('') : '<p class="none">Aucun contenu publié.</p>'}</div>`).join('');
}

const refresh = () => Promise.all([loadStats(), loadUsers(), loadContent()]);
async function run(fn, msg) {
  try { await fn(); toast(msg); await refresh(); } catch (e) { toast(e.message, true); }
}

function bind() {
  let t;
  $('#uq').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => loadUsers().catch(e => toast(e.message, true)), 300); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const { act, id, name, type, title } = b.dataset;
    if (act === 'block' && await ask('Bloquer ' + name + ' ?', 'Cet utilisateur ne pourra plus se connecter. Ses publications restent visibles.', 'Bloquer', false))
      run(() => postJSON('admin.php?action=block', { id, blocked: true }), 'Utilisateur bloqué.');
    if (act === 'unblock')
      run(() => postJSON('admin.php?action=block', { id, blocked: false }), 'Utilisateur débloqué.');
    if (act === 'del-user' && await ask('Supprimer ' + name + ' ?', 'Le compte et toutes ses publications seront supprimés définitivement.', 'Supprimer', true))
      run(() => postJSON('admin.php?action=delete_user', { id }), 'Utilisateur supprimé.');
    if (act === 'del-content' && await ask('Supprimer cette publication ?', '« ' + title + ' » sera supprimée définitivement.', 'Supprimer', true))
      run(() => postJSON('admin.php?action=delete_content', { type, id }), 'Publication supprimée.');
  });
}

S.ready.then(async () => {
  const u = S.state.user;
  if (!u) { location.href = 'login.html?next=admin.html'; return; }
  if (u.role !== 'admin') {
    root.innerHTML = `<div class="empty" style="margin:40px 0 96px">${icon('x')}<h3>Accès réservé</h3><p>Cette page est réservée aux administrateurs de StudentHub.</p></div>`;
    return;
  }
  shell(); bind();
  try { await refresh(); } catch (e) { toast(e.message, true); }
});
})();
