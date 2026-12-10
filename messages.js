/* StudentHub – messagerie */
(() => {
'use strict';
const S = window.StudentHub;
const { api, postJSON, esc, toast, icon, ago } = S;
const $ = (s, r = document) => r.querySelector(s);
const box = $('#msg'), cvs = $('#cvs'), th = $('#th');
let peer = null, ctx = null, lastKey = '', poll;

const ini = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const hm = d => new Date(String(d).replace(' ', 'T') + 'Z').toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const blank = (t, p) => `<div class="blank">${icon('chat')}<h3>${t}</h3><p>${p}</p></div>`;

async function loadConvs() {
  const { items } = await api('messages.php?action=conversations');
  cvs.innerHTML = items.length ? items.map(c => `<button class="cv ${peer && peer.id == c.peer_id ? 'on' : ''} ${c.unread ? 'un' : ''}" data-id="${c.peer_id}">
      <span class="avatar">${esc(ini(c.peer_name))}</span>
      <span class="tx"><b>${esc(c.peer_name)}<small>${ago(c.last_at)}</small></b><span>${c.mine ? 'Vous : ' : ''}${esc(c.last_body)}</span></span>
      ${c.unread ? `<span class="dot">${c.unread}</span>` : ''}</button>`).join('')
    : `<div class="blank" style="margin-top:60px">${icon('chat')}<h3>Aucune conversation</h3><p>Cliquez sur « Contacter » depuis une annonce ou un document pour écrire à un étudiant.</p></div>`;
  return items;
}

function bubbles(items) {
  return items.length ? items.map(m => {
    const mine = m.sender_id == S.state.user.id;
    return `<div class="bub ${mine ? 'me' : 'them'}">${m.context ? `<div class="ctx">${esc(m.context)}</div>` : ''}${esc(m.body)}<small>${hm(m.created_at)}</small></div>`;
  }).join('') : '<p class="none" style="text-align:center;margin:auto">Écrivez le premier message.</p>';
}
function paint(items, force) {
  const key = items.length ? items[items.length - 1].id + ':' + items.length : '0';
  if (!force && key === lastKey) return;
  lastKey = key;
  const b = $('#tb'), near = b.scrollHeight - b.scrollTop - b.clientHeight < 120;
  b.innerHTML = bubbles(items);
  if (force || near) b.scrollTop = b.scrollHeight;
}

async function openThread(id, about) {
  try {
    const d = await api('messages.php?action=thread&with=' + id);
    peer = d.peer; ctx = about || null; lastKey = '';
    th.innerHTML = `<div class="th-h"><button class="ib th-back" id="back" aria-label="Retour aux conversations">${icon('arrow')}</button>
        <span class="avatar">${esc(ini(peer.name))}</span><div><b>${esc(peer.name)}</b><small>${esc(peer.university || 'Étudiant StudentHub')}</small></div></div>
      <div class="th-b" id="tb" aria-live="polite"></div>
      <form class="comp" id="comp">${ctx ? `<div class="ctxhint" id="ctxh">Au sujet de : ${esc(ctx)}</div>` : ''}
        <textarea id="ta" rows="1" maxlength="2000" placeholder="Écrivez votre message…" aria-label="Votre message"></textarea>
        <button class="btn btn-p" type="submit">${icon('send')}Envoyer</button></form>`;
    $('#back').style.transform = 'rotate(180deg)';
    $('#back').addEventListener('click', () => { box.classList.remove('in-thread'); peer = null; history.replaceState(null, '', 'messages.html'); loadConvs(); });
    $('#comp').addEventListener('submit', send);
    $('#ta').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e); } });
    paint(d.items, true);
    box.classList.add('in-thread');
    history.replaceState(null, '', 'messages.html?to=' + id);
    loadConvs(); S.refreshCounters();
    if (innerWidth > 900) $('#ta').focus();
  } catch (e) { toast(e.message, true); }
}

async function send(e) {
  e.preventDefault();
  const ta = $('#ta'), btn = $('#comp button'), text = ta.value.trim();
  if (!text || !peer) return;
  btn.disabled = true;
  try {
    await postJSON('messages.php?action=send', { to: peer.id, body: text, context: ctx });
    ctx = null; $('#ctxh')?.remove(); ta.value = '';
    const d = await api('messages.php?action=thread&with=' + peer.id);
    paint(d.items, true); loadConvs();
  } catch (x) { toast(x.message, true); }
  finally { btn.disabled = false; ta.focus(); }
}

S.ready.then(async () => {
  if (!S.state.user) { location.href = 'login.html?next=' + encodeURIComponent('messages.html' + location.search); return; }
  th.innerHTML = blank('Vos messages', 'Choisissez une conversation pour commencer.');
  let items = [];
  try { items = await loadConvs(); } catch (e) { cvs.innerHTML = blank('Erreur', esc(e.message)); return; }
  const p = new URLSearchParams(location.search), to = p.get('to');
  if (to) await openThread(to, p.get('about')); else if (items[0] && innerWidth > 900) await openThread(items[0].peer_id);
  poll = setInterval(async () => {
    if (document.hidden) return;
    try {
      await loadConvs(); S.refreshCounters();
      if (peer) { const d = await api('messages.php?action=thread&with=' + peer.id); paint(d.items, false); }
    } catch {}
  }, 6000);
});
})();
