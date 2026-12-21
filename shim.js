/* Firebase backend for ARX Sales Operations (replaces the Claude artifact runtime). */
window.__RES_BG = 'reservation-form.jpg';
window.__PR_BG = 'payment-request.jpg';
window.__RPT_IMG = { header: 'report-header.png', footer: 'report-footer.png', mark: 'report-mark.png' };
(function () {
  let ready; const once = new Promise(r => ready = r);
  window.claude = { use: n => once.then(x => x[n] || null) };
  const $ = s => document.querySelector(s);
  const main = html => { const go = () => { const m = $('#main'); if (m) m.innerHTML = html; }; document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go(); };
  const cfg = window.FIREBASE_CONFIG || {};
  if (!cfg.apiKey || /^PASTE/.test(cfg.apiKey)) { main('<div class="empty">Setup needed: add your Firebase config to <b>firebase-config.js</b> – see README.md.</div>'); return; }
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  const CH = 700000;
  const toB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(b); });
  const assets = {
    async upload(blob, o = {}) {
      if (blob.size > 15 * 1024 * 1024) throw { code: 'too_large' };
      const type = o.type || blob.type || 'application/octet-stream';
      const id = 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const d = await toB64(blob), n = Math.max(1, Math.ceil(d.length / CH));
      for (let i = 0; i < n; i++) await fs.doc(`files/${id}/parts/${i}`).set({ d: d.slice(i * CH, (i + 1) * CH) });
      await fs.doc('files/' + id).set({ type, size: blob.size, parts: n, at: new Date().toISOString() });
      return { id, url: '#', sizeBytes: blob.size, contentType: type };
    },
    async delete(id) {
      const m = await fs.doc('files/' + id).get();
      if (m.exists) { for (let i = 0; i < (m.data().parts || 0); i++) await fs.doc(`files/${id}/parts/${i}`).delete(); await fs.doc('files/' + id).delete(); }
      return { deleted: m.exists };
    }
  };
  window.__readAsset = async id => {
    const m = await fs.doc('files/' + id).get(); if (!m.exists) throw new Error('missing');
    const { type, parts } = m.data(); let d = '';
    for (let i = 0; i < parts; i++) d += (await fs.doc(`files/${id}/parts/${i}`).get()).data().d;
    const bin = atob(d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type });
  };
  window.__openAsset = async (id, name) => {
    const w = window.open('', '_blank');
    try { const url = URL.createObjectURL(await window.__readAsset(id)); if (w) w.location = url; else { const a = document.createElement('a'); a.href = url; a.download = name || id; a.click(); } }
    catch (e) { if (w) w.close(); alert('Could not open this document.'); }
  };
  const downloads = { async save({ filename, data }) { const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); } };

  function signOutButton(email) {
    const go = () => { const top = $('.top'); if (!top || $('#signOut')) return; const b = document.createElement('button'); b.id = 'signOut'; b.className = 'btn'; b.style.cssText = 'background:transparent;color:#fff;border-color:#ffffff55;min-height:34px'; b.textContent = 'Sign out'; b.title = email; b.onclick = () => auth.signOut().then(() => location.reload()); top.appendChild(b); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
  }
  function login(err) {
    main(`<div class="card" style="max-width:420px;margin:40px auto"><h2 style="margin-bottom:6px">Sign in</h2><p class="small mute" style="margin-top:0">ARX Sales Operations</p>
      <form id="lg" style="display:grid;gap:12px"><input id="lgE" type="email" placeholder="Email" required autocomplete="username"><input id="lgP" type="password" placeholder="Password" required autocomplete="current-password">
      <button class="btn pri">Sign in</button><div class="small" id="lgM" style="color:var(--bad)">${err || ''}</div>
      <button type="button" class="btn" id="lgR" style="min-height:34px">Forgot password</button></form></div>`);
    const bind = () => { const f = $('#lg'); if (!f) return setTimeout(bind, 50);
      f.onsubmit = e => { e.preventDefault(); $('#lgM').textContent = 'Signing in…'; auth.signInWithEmailAndPassword($('#lgE').value.trim(), $('#lgP').value).catch(x => $('#lgM').textContent = x.code === 'auth/invalid-credential' || x.code === 'auth/wrong-password' || x.code === 'auth/user-not-found' ? 'Wrong email or password.' : 'Sign-in failed: ' + x.code); };
      $('#lgR').onclick = () => { const e = $('#lgE').value.trim(); if (!e) return $('#lgM').textContent = 'Type your email first.'; auth.sendPasswordResetEmail(e).then(() => $('#lgM').textContent = 'Password reset email sent.').catch(x => $('#lgM').textContent = 'Could not send: ' + x.code); }; };
    bind();
  }
  let started = false;
  auth.onAuthStateChanged(async u => {
    if (!u) return login();
    if (started) return;
    let me;
    try { const a = await fs.doc('admins/' + u.email).get(); if (!a.exists) throw 0; me = { email: u.email, ...a.data() }; }
    catch (e) { await auth.signOut(); return login(`${u.email} is not allowed to use this system. Ask the owner to add you on the Users page.`); }
    started = true; signOutButton(u.email); main('<div class="empty">Loading your data…</div>');
    // live permissions: the owner's ticks apply straight away; removed users are signed out
    fs.doc('admins/' + u.email).onSnapshot(s => {
      if (!s.exists) return auth.signOut().then(() => location.reload());
      me = { email: u.email, ...s.data() }; window.dispatchEvent(new CustomEvent('arx-me', { detail: me }));
    }, () => {});
    const invite = async (email, password) => {
      // a second Firebase instance creates the account so the owner stays signed in
      const sec = firebase.apps.find(x => x.name === 'invite') || firebase.initializeApp(cfg, 'invite');
      const sa = sec.auth(); await sa.setPersistence(firebase.auth.Auth.Persistence.NONE);
      if (password) {   // the owner sets the password and sends it to the person – no email involved
        try { await sa.createUserWithEmailAndPassword(email, password); await sa.signOut(); }
        catch (e) { if (e.code === 'auth/email-already-in-use') { const x = new Error('This email already has an account. Delete it in Firebase → Authentication → Users, then try again.'); x.code = e.code; throw x; } throw e; }
        return { created: true };
      }
      const r = new Uint8Array(24); crypto.getRandomValues(r);
      try { await sa.createUserWithEmailAndPassword(email, btoa(String.fromCharCode(...r)) + 'aA1!'); await sa.signOut(); }
      catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; }
      await auth.sendPasswordResetEmail(email);
    };
    const changePassword = async (current, next) => {
      const cur = auth.currentUser; if (!cur) throw new Error('Not signed in');
      await cur.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cur.email, current));
      await cur.updatePassword(next);
    };
    ready({ db: fs, assets, downloads, user: { id: async () => u.uid, me: () => me, invite, changePassword } });
  });
})();
