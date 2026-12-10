/* laSave — test13 : site complet (accueil, fiches, organisateurs, partager, pages d'information) */
(() => {
  'use strict';
  const API = 'https://go.la-save.fr', PART = 'https://partage.la-save.fr'; // go = échanges du site avec l'API · partage = liens vus par le public
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Un seul interrupteur pour toutes les animations (pied de page), mémorisé comme sur le site actuel
  const motion = { still: reduce || (() => { try { return localStorage.getItem('lasave_motion') === 'off'; } catch (_) { return false; } })(), subs: [] };
  const onMotion = fn => { motion.subs.push(fn); fn(motion.still); };
  // l'espace édition fige les animations (carrousels, bulles) sans toucher au réglage du visiteur
  window.__lasaveMotion = { get still() { return motion.still; }, set(s) { motion.still = !!s; motion.subs.forEach(f => f(motion.still)); } };
  // Pause uniquement quand on navigue au clavier dans un bloc (pas au survol de la souris)
  const keyFocus = n => { try { return n && n.matches(':focus-visible'); } catch (_) { return false; } };

  const COMMUNES = ['Aussonne', 'Beaupuy', 'Bellegarde-Sainte-Marie', 'Bouconne', 'Brignemont', 'Cabanac-Séguenville', 'Caubiac', 'Cox', 'Daux', 'Drudas', 'Garac', 'Le Grès', 'Lévignac', 'Lagraulet-Saint-Nicolas', 'Larra', 'Launac', 'Laréole', 'Le Burgaud', 'Mérenvielle', 'Menville', 'Merville', 'Mondonville', 'Montaigut-sur-Save', 'Pelleport', 'Pradère-les-Bourguets', 'Puysségur', 'Saint-Cézert', 'Saint-Paul-sur-Save', 'Seilh', 'Thil', 'Vignaux'].sort((a, b) => a.localeCompare(b, 'fr'));

  /* ── Catégories ── */
  const CATS = {
    'Concert': ['#FFA823', '/images/cat-concert.webp'], 'Festival': ['#FFA823', '/images/cat-festival.webp'], 'Spectacle': ['#FFA823', '/images/cat-festival.webp'],
    'Guinguette': ['#C8A96E', '/images/cat-guinguette.webp'], 'Fête & Célébration': ['#E4572E', '/images/cat-fete.webp'], 'Marché': ['#C8A96E', '/images/cat-marche.webp'],
    'Exposition': ['#C955E0', null], 'Sondage': ['#5C96AB', null], 'Conférence / Atelier': ['#C955E0', null], 'Sport / Loisir': ['#5C96AB', '/images/cat-sport.webp'],
  };
  const catOf = e => CATS[e['Catégorie']] || ['#9C988F', null];
  const RUBRIQUES = [
    { title: "Envie d'une belle soirée ?", kicker: 'Concerts, spectacles & festivals', stamp: ['Concerts, spectacles', '& festivals'], cats: ['Concert', 'Spectacle', 'Festival'], color: '#FFA823' },
    { title: 'Et si vous vous lanciez ?', kicker: 'Ateliers & conférences', stamp: ['Ateliers', '& conférences'], cats: ['Conférence / Atelier'], color: '#C955E0' },
    { title: 'Transformez vos envies en énergie', kicker: 'Sport & loisirs', stamp: ['Sport', '& loisirs'], cats: ['Sport / Loisir'], color: '#5C96AB' },
    { title: "Grandir et s'épanouir : l'espace jeunesse", kicker: 'Espace jeunesse', stamp: ['Espace', 'jeunesse'], cats: [], pub: ['Jeunesse'], color: '#4CC38A' },
    { title: 'À découvrir dans la vallée', kicker: 'Marchés, fêtes, guinguettes & expositions', stamp: ['Marchés, fêtes,', 'guinguettes & expositions'], cats: ['Guinguette', 'Marché', 'Fête & Célébration', 'Exposition', 'Autre'], color: '#C8A96E' },
  ];

  /* ── Outils ── */
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = () => day0(new Date());
  const isRec = e => e['Récurrence'] && e['Récurrence'] !== 'Aucune';
  // Événement qui se répète mais dont la date de départ est passée : on n'affiche plus la vieille date, seulement le rythme (« chaque samedi… »)
  const stale = e => isRec(e) && e.Date && new Date(e.Date + 'T12:00:00') < today();
  const isActive = e => isRec(e) || (e['Date de fin'] ? new Date(e['Date de fin']) >= today() : (e.Date ? new Date(e.Date) >= today() : true));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const orgName = v => Array.isArray(v) ? v.join(', ') : String(v || '');
  // repère de chaque photo (id Airtable de la pièce jointe, ou nom du fichier) : sert au recadrage photo par photo dans l'éditeur
  const ATT = {};
  const attUrl = a => { if (!a) return null; const u = (a.thumbnails && a.thumbnails.large) ? a.thumbnails.large.url : a.url; if (a.id) { ATT[u] = a.id; if (a.url) ATT[a.url] = a.id; } return u; };
  const imgKey = s => { s = String(s || ''); if (ATT[s]) return ATT[s]; const f = s.split('?')[0].split('/').pop(); return f ? 'f-' + f.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60) : ''; };
  const markImg = (node, src) => { const k = src ? imgKey(src) : ''; if (k) node.setAttribute('data-img', k); else node.removeAttribute('data-img'); };
  const photoOf = e => attUrl(e.Photo && e.Photo[0]) || catOf(e)[1];
  const fullPhoto = e => (e.Photo && e.Photo[0] && e.Photo[0].url) || photoOf(e);
  const hour = e => e.Heure ? String(e.Heure).replace(':', 'h') : '';
  const fmt = (d, o) => new Date(d).toLocaleDateString('fr-FR', o).replace(/\./g, '');
  /* ── Rendez-vous réguliers : rythme lisible (jour + fréquence + horaires) ──
     Régulier = récurrence renseignée, OU durée d'au moins 4 mois entre début et fin (cours et activités de la saison). */
  const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const LONG_DAYS = 120;
  const spanDays = e => (e.Date && e['Date de fin']) ? Math.round((new Date(e['Date de fin'] + 'T12:00:00') - new Date(e.Date + 'T12:00:00')) / 864e5) : 0;
  const isLong = e => !isRec(e) && spanDays(e) >= LONG_DAYS;
  const hoursOf = e => e.Heure ? String(e.Heure).replace(/(\d):(\d\d)/g, '$1h$2').replace(/(\d{1,2}):(\d\d)/g, '$1h$2').replace(/\b0(\d)h/g, '$1h').replace(/\s*-\s*/g, ' – ') : '';
  const rhDay = e => e.Jour || (isLong(e) ? JOURS[new Date(e.Date + 'T12:00:00').getDay()] : '');
  const rhFreq = e => {
    const per = String(e['Période'] || '').trim(), rc = e['Récurrence'];
    if (per) return per.charAt(0).toUpperCase() + per.slice(1);
    if (rc === 'Hebdomadaire') return 'Chaque semaine';
    if (rc === 'Mensuelle') return 'Chaque mois';
    if (rc === 'Annuelle') return 'Chaque année';
    if (isLong(e)) return 'De ' + fmt(e.Date, { month: 'long' }) + ' à ' + fmt(e['Date de fin'], { month: 'long' });
    return '';
  };
  // Phrase complète : « Chaque lundi », « 1er lundi du mois · Lundi », « Lundi · De septembre à juin »
  const rhythm = e => {
    const d = rhDay(e), f = rhFreq(e);
    if (e['Récurrence'] === 'Hebdomadaire' && d && !e['Période']) return 'Chaque ' + d.toLowerCase();
    if (!d) return f;
    return f.toLowerCase().includes(d.toLowerCase()) ? f : d + (f ? ' · ' + f : '');
  };
  const whenOf = e => {
    if (!e.Date || stale(e) || isLong(e)) return isRec(e) || isLong(e) ? rhythm(e) : '';   // atelier de l'année : le rythme, pas la seule date de la première séance
    let s = fmt(e.Date, { weekday: 'short', day: 'numeric', month: 'short' });
    if (e.Heure) s += ' · ' + hour(e);
    return s;
  };
  const sortKey = e => e.Date && !stale(e) && !isLong(e) ? Math.max(new Date(e.Date).getTime(), Date.now()) : 9e15;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const img = (src, alt = '') => { const i = new Image(); i.src = src; i.alt = alt; i.loading = 'lazy'; i.decoding = 'async'; markImg(i, src); return i; };
  const bg = (node, src) => { node.style.backgroundImage = src ? `url("${String(src).replace(/["\\\n]/g, '')}")` : ''; markImg(node, src); };
  // Titre sans coupure : les mots composés (Saint-Jean) restent entiers
  const title = (node, text) => {
    node.replaceChildren();
    String(text || '').replace(/ ([?!:;»])/g, '\u00a0$1').replace(/(«) /g, '$1\u00a0').split(/(\s+)/).forEach(w => { if (/\S-\S/.test(w)) node.appendChild(el('span', 'nw', w)); else node.appendChild(document.createTextNode(w)); });
    return node;
  };
  const tel = (tag, cls, text) => title(el(tag, cls), text);
  const initials = n => (String(n).split(/[\s'’-]+/).filter(w => w.length > 2).map(w => w[0]).join('').slice(0, 2) || String(n).slice(0, 2)).toUpperCase();
  const TINTS = ['#E4572E', '#C8A96E', '#5C96AB', '#8A4FB0'];
  const tintOf = n => TINTS[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  async function api(path, opt = {}) {
    const h = opt.body && !(opt.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {};
    let r; try { r = await fetch(API + path, { ...opt, headers: { Accept: 'application/json', ...h } }); } catch (_) { throw Object.assign(new Error('Connexion impossible : vérifiez votre réseau.'), { status: 0 }); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || ('Erreur ' + r.status)), { status: r.status });
    return d;
  }
  const ICON = {
    cal: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    rep: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>',
    fb: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
  };
  const icon = (k, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

  /* ── Mots entiers : on réduit la taille du titre plutôt que de couper un mot ── */
  function fit(node, min = 14) {
    if (!node) return;
    node.style.fontSize = '';
    if (!node.clientWidth) return;
    let s = parseFloat(getComputedStyle(node).fontSize), guard = 40;
    while (node.scrollWidth > node.clientWidth + 1 && s > min && guard--) { s = Math.max(min, s * 0.94); node.style.fontSize = s.toFixed(1) + 'px'; }
  }
  const fitAll = () => $$('.fit, .fcard-cap strong, .poster-t, .row-title, .propose-title, .page-title').forEach(n => fit(n, 12));
  let fitT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);

  /* ── J'y vais (cœur) : même mémoire que le site actuel ── */
  const liked = () => { try { return JSON.parse(localStorage.getItem('jyvais') || '[]'); } catch (_) { return []; } };
  const isLiked = id => liked().includes(id);
  let heartBinds = [];
  function syncHearts(e) {
    heartBinds.filter(b => b.e === e).forEach(({ btn }) => {
      btn.setAttribute('aria-pressed', String(isLiked(e.id)));
      const n = btn.querySelector('.heart-n'); if (n) { n.textContent = e.Likes || 0; n.hidden = (e.Likes || 0) < 3; } // un « 0 » décourage : le nombre n'apparaît qu'à partir de 3
      btn.setAttribute('aria-label', `J'y vais, ${e.Likes || 0} personne${(e.Likes || 0) > 1 ? 's' : ''}`);
    });
  }
  async function toggleLike(e) {
    const on = !isLiked(e.id);
    const arr = liked().filter(x => x !== e.id); if (on) arr.push(e.id);
    try { localStorage.setItem('jyvais', JSON.stringify(arr)); } catch (_) {}
    e.Likes = Math.max(0, (e.Likes || 0) + (on ? 1 : -1));
    syncHearts(e);
    try { const d = await api(`/events/${e.id}/like`, { method: 'POST', body: JSON.stringify({ delta: on ? 1 : -1 }) }); if (typeof d.Likes === 'number') { e.Likes = d.Likes; syncHearts(e); } } catch (_) {}
  }
  function bindHeart(sel, e) { // bouton fixe de la page, réattribué à un événement
    const old = $(sel), nb = old.cloneNode(true); old.replaceWith(nb);
    heartBinds = heartBinds.filter(b => b.btn.isConnected);
    heartBinds.push({ btn: nb, e });
    nb.addEventListener('click', () => toggleLike(e));
    syncHearts(e);
  }

  /* ── Fenêtres (fiche, profil, avis) ── */
  let openDlg = null, returnFocus = null;
  function openDialog(d) {
    if (openDlg && openDlg !== d) { openDlg.hidden = true; openDlg.classList.remove('in'); }
    else returnFocus = document.activeElement;
    openDlg = d;
    d.hidden = false;
    d.querySelector('[role="dialog"]').scrollTop = 0;
    requestAnimationFrame(() => d.classList.add('in'));
    document.body.classList.add('locked');
    d.querySelector('.x').focus({ preventScroll: true });
  }
  function closeDialog() {
    if (!openDlg) return;
    const d = openDlg; openDlg = null;
    d.classList.remove('in'); d.hidden = true;
    document.body.classList.remove('locked');
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  }
  $$('.sheet').forEach(d => d.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) closeDialog(); }));
  document.addEventListener('keydown', ev => {
    if (!openDlg) return;
    if (ev.key === 'Escape') { ev.preventDefault(); closeDialog(); return; }
    if (ev.key !== 'Tab') return;
    const f = [...openDlg.querySelectorAll('button, a[href], input, textarea, [tabindex="0"]')].filter(n => !n.closest('[hidden]') && n.offsetParent !== null);
    if (!f.length) return;
    if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
  });

  /* ── Données partagées ── */
  let ALL = [], UP = [], ORGAS = [];
  const findOrga = name => { const n = norm(orgName(name)); if (!n) return null; return ORGAS.find(o => norm(o.Nom) === n) || ORGAS.find(o => n.includes(norm(o.Nom)) || norm(o.Nom).includes(n)) || null; };
  /* noms de structures « presque identiques » : accents, majuscules, mots creux et petites fautes ne comptent pas */
  const STRUC_VIDE = new Set(['association', 'asso', 'assoc', 'le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'et', 'au', 'aux', 'club', 'comite', 'cie', 'compagnie', 'amicale', 'foyer', 'collectif']);
  const strucCle = s => norm(s).split(' ').filter(w => w && !STRUC_VIDE.has(w)).join('');
  const lev = (a, b) => { const m = a.length, n = b.length; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; };
  const orgaProche = name => { const k = strucCle(orgName(name)); if (k.length < 3) return null; return ORGAS.find(o => { const c = strucCle(o.Nom); if (c.length < 3) return false; return c === k || c.includes(k) || k.includes(c) || lev(c, k) <= Math.max(1, Math.floor(Math.min(c.length, k.length) * 0.2)); }) || null; };
  const eventsOf = o => UP.filter(e => { const n = norm(orgName(e.Organisation)); return n && (n === norm(o.Nom) || n.includes(norm(o.Nom))); });

  /* ── Agenda : Google et fichier .ics ── */
  const pad = n => String(n).padStart(2, '0');
  function range(e) {
    if (!e.Date) return null;
    const d = new Date(e.Date);
    if (e.Heure) {
      const [h, m] = String(e.Heure).split(':').map(Number);
      const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h || 0, m || 0);
      const f = new Date(s.getTime() + 2 * 3600e3);
      const loc = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
      return { s: loc(s), f: loc(f), allDay: false };
    }
    const end = new Date(e['Date de fin'] || e.Date); end.setDate(end.getDate() + 1);
    const ymd = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}`;
    return { s: ymd(d), f: ymd(end), allDay: true };
  }
  const shareUrl = e => `${PART}/${e.Lien ? encodeURIComponent(e.Lien) : "e/" + encodeURIComponent(e.id)}`;
  const gcalUrl = (e, r = range(e)) => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.Titre || 'Événement') + '&dates=' + r.s + '/' + r.f + '&details=' + encodeURIComponent((e.Description || '').slice(0, 800) + '\n\n' + shareUrl(e)) + '&location=' + encodeURIComponent([e.Lieu, e.Commune].filter(Boolean).join(', ')) + (r.allDay ? '' : '&ctz=Europe/Paris');
  // Ajout direct à l'agenda du téléphone : Calendrier sur iPhone (fichier .ics), Google Agenda sur Android
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function addToPhone(e) {
    if (!range(e)) return;
    if (!isApple && /Android/i.test(navigator.userAgent)) {
      try { navigator.sendBeacon(API + '/stat', new Blob([JSON.stringify({ t: 'agenda', id: e.id, c: 'google' })], { type: 'text/plain' })); } catch (_) {}
      window.open(gcalUrl(e), '_blank', 'noopener');
    } else location.href = `${PART}/ics/${encodeURIComponent(e.Lien || e.id)}`;
  }
  let curEvent = null;
  function calendar(e) {
    const r = range(e), where = [e.Lieu, e.Commune].filter(Boolean).join(', ');
    const g = $('#cal-google'), menu = $('#ev-cal').closest('.menu');
    menu.hidden = !r;
    if (!r) return;
    g.href = gcalUrl(e, r);
    $('#cal-ics').onclick = () => {
      const esc = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
      const dt = r.allDay ? `DTSTART;VALUE=DATE:${r.s}\r\nDTEND;VALUE=DATE:${r.f}` : `DTSTART;TZID=Europe/Paris:${r.s}\r\nDTEND;TZID=Europe/Paris:${r.f}`;
      const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//laSave//FR\r\nBEGIN:VEVENT\r\nUID:${e.id}@la-save.fr\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\n${dt}\r\nSUMMARY:${esc(e.Titre)}\r\nLOCATION:${esc(where)}\r\nDESCRIPTION:${esc((e.Description || '').slice(0, 800))}\r\nURL:${shareUrl(e)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
      a.download = (norm(e.Titre).replace(/ /g, '-') || 'evenement') + '.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      closeCalMenu();
    };
  }
  const closeCalMenu = () => { $('#ev-cal-menu').hidden = true; $('#ev-cal').setAttribute('aria-expanded', 'false'); };
  const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  $('#ev-cal').addEventListener('click', ev => { ev.stopPropagation(); if (touch && curEvent) { addToPhone(curEvent); return; } const m = $('#ev-cal-menu'); m.hidden = !m.hidden; $('#ev-cal').setAttribute('aria-expanded', String(!m.hidden)); });
  document.addEventListener('click', ev => { if (!ev.target.closest('.menu')) closeCalMenu(); });
  $('#cal-google').addEventListener('click', closeCalMenu);

  /* ── Lieu : proposition d'ouvrir l'itinéraire dans l'appli de plans de l'appareil ── */
  // Adresse la plus précise qu'on possède. « Salle du foyer rural, place de la mairie, Montaigut » : la salle n'existe pas sur les cartes,
  // alors on garde « place de la mairie, Montaigut » ; sans adresse dans le texte (« Espace René Fontanilles »), on garde le nom du lieu.
  const ADDR = /(?:\b\d{1,4}\s*(?:bis|ter)?[\s,]+)?\b(?:rue|place|avenue|av\.|chemin|route|rte|impasse|all[ée]e|boulevard|bd|cours|esplanade|parvis|quai|square|lotissement|lieu-dit|passage|promenade|ruelle|r[ée]sidence|zac|hameau)\b/i;
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // Centre de chaque commune (latitude, longitude). La recherche est centrée dessus : « place de la mairie » existe dans tous les villages,
  // sans cela Google tombe sur celui d'à côté (Daux au lieu de Montaigut). Un même code postal couvre plusieurs villages, on ne s'en sert donc pas.
  const GEO = { 'Aussonne': [43.6841, 1.3278], 'Beaupuy': [43.6517, 1.556], 'Bellegarde-Sainte-Marie': [43.6779, 1.0911], 'Brignemont': [43.7664, 0.9993], 'Cabanac-Séguenville': [43.7898, 1.0209], 'Caubiac': [43.7155, 1.0756], 'Cox': [43.7606, 1.0419], 'Daux': [43.6849, 1.2685], 'Drudas': [43.7638, 1.1006], 'Garac': [43.6869, 1.097], 'Le Grès': [43.719, 1.0981], 'Lévignac': [43.6646, 1.2036], 'Lagraulet-Saint-Nicolas': [43.7901, 1.0756], 'Larra': [43.7355, 1.2223], 'Launac': [43.7526, 1.1657], 'Laréole': [43.741, 1.0206], 'Le Burgaud': [43.7919, 1.1484], 'Lasserre-Pradère': [43.637, 1.176], 'Pradère-les-Bourguets': [43.637, 1.176], 'Mérenvielle': [43.6211, 1.171], 'Menville': [43.6789, 1.1888], 'Merville': [43.7227, 1.2916], 'Mondonville': [43.6691, 1.2735], 'Montaigut-sur-Save': [43.6855, 1.2329], 'Pelleport': [43.742, 1.1141], 'Puysségur': [43.7531, 1.067], 'Saint-Cézert': [43.7806, 1.1921], 'Saint-Paul-sur-Save': [43.699, 1.2197], 'Seilh': [43.692, 1.3574], 'Thil': [43.7059, 1.1503], 'Vignaux': [43.6897, 1.0654] };
  const GEOK = Object.fromEntries(Object.keys(GEO).map(n => [plain(n), n]));
  const communeNom = c => { const k = plain(c).replace(/^st /, 'saint ').replace(/^ste /, 'sainte '); return GEOK[k] || ''; };
  // Lieux connus sous un autre nom que sur les cartes : { nom écrit dans le lieu, commune, ce qu'il faut chercher sur la carte }
  const LIEUX = [
    { cle: 'espace la gare', commune: 'Montaigut-sur-Save', carte: 'Salle des fêtes' },
    { cle: 'foyer rural', commune: 'Montaigut-sur-Save', coord: '43.69176,1.23066' },           // sans adresse sur les cartes : position exacte
    { cle: 'maison des associations', commune: 'Montaigut-sur-Save', coord: '43.69176,1.23066' },
    { cle: 'petit montaigut', commune: 'Montaigut-sur-Save', coord: '43.69176,1.23066' },
    { cle: 'halle', commune: 'Lévignac', carte: 'Place de la Halle' },
  ];
  // Lieux « génériques » qui existent dans presque tous les villages : on cherche l'équipement officiel de la commune, jamais celui du voisin
  const GENERIQUES = [
    [/^(place|parvis|esplanade)\s+(de\s+la\s+|de\s+l['’]\s*|du\s+)?(mairie|maire)\b/, c => 'Mairie de ' + c],
    [/^(place|parvis|esplanade)\s+(de\s+l['’]\s*|de\s+la\s+|du\s+)?(eglise)\b/, c => 'Église de ' + c],
  ];
  function placeQuery(e) {
    const brut = String(e.Commune || '').trim(), nom = communeNom(brut), commune = nom || brut, cn = plain(brut);
    const parts = String(e.Lieu || '').replace(/\([^)]*\)/g, ' ').split(/[,;\n]|\s[-–—/]\s/).map(s => s.trim()).filter(Boolean).filter(p => plain(p) !== cn);
    const adr = parts.filter(p => ADDR.test(p)).map(p => p.slice(ADDR.exec(p).index).trim());
    const connu = LIEUX.find(l => l.commune === nom && plain(e.Lieu).includes(plain(l.cle)));
    if (connu && connu.coord) return connu.coord;
    let keep = connu ? [connu.carte] : adr.length ? adr : parts;
    if (!connu) keep = keep.map(p => { const g = GENERIQUES.find(([re]) => re.test(plain(p))); return g ? g[1](commune) : p; });
    const seen = new Set(), out = [];
    [...keep, commune].filter(Boolean).forEach(p => { const k = plain(p); if (k && !seen.has(k)) { seen.add(k); out.push(p); } });
    return out.join(', ');
  }
  const mapLinks = e => {
    const nom = communeNom(e.Commune), c = nom ? GEO[nom] : null, base = placeQuery(e) + (nom ? '' : ', Haute-Garonne');
    const q = encodeURIComponent(base);
    const g = ['Google Maps', 'https://www.google.com/maps/dir/?api=1&destination=' + q]; // « itinéraire vers » : Google choisit une seule adresse au lieu d'afficher une liste de commerces
    const a = ['Plans (Apple)', 'https://maps.apple.com/?q=' + q + (c ? `&sll=${c[0]},${c[1]}&sspn=0.02,0.02` : '')];
    const w = ['Waze', 'https://waze.com/ul?q=' + q + (c ? `&ll=${c[0]},${c[1]}` : '') + '&navigate=yes'];
    if (isApple) return [a, g, w];                                       // iPhone, iPad : Plans en premier
    return /Mac/.test(navigator.platform || '') && !touch ? [g, a, w] : [g, w]; // Mac : Plans possible ; Android et PC : Google Maps et Waze
  };
  const closePinMenus = () => document.querySelectorAll('.pin-menu .menu-list').forEach(m => { m.hidden = true; const b = m.parentNode.querySelector('.pin-btn'); if (b) b.setAttribute('aria-expanded', 'false'); });
  document.addEventListener('click', ev => { if (!ev.target.closest('.pin-menu')) closePinMenus(); });
  function placeFact(list, e) {
    const main = e.Lieu || e.Commune; if (!main) return;
    const li = el('li'); li.innerHTML = icon('pin', 18);
    const box = el('div', 'menu pin-menu');
    const btn = el('button', 'pin-btn'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    btn.append(el('b', null, main)); if (e.Lieu && e.Commune) btn.append(el('small', null, e.Commune));
    btn.append(el('span', 'pin-go', 'Itinéraire'));
    const menu = el('div', 'menu-list'); menu.hidden = true;
    const usedQ = placeQuery(e); if (usedQ) menu.appendChild(el('p', 'pin-q', 'Recherche : ' + usedQ));
    mapLinks(e).forEach(([nom, href]) => { const a = el('a', null, nom); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', () => closePinMenus()); menu.appendChild(a); });
    btn.addEventListener('click', ev => { ev.stopPropagation(); const ouvert = menu.hidden; closePinMenus(); menu.hidden = !ouvert; btn.setAttribute('aria-expanded', String(ouvert)); });
    box.append(btn, menu); li.appendChild(box); list.appendChild(li);
  }

  /* ── Fiche événement ── */
  function openEvent(e) {
    const p = fullPhoto(e);
    bg($('#ev-blur'), p);
    const im = $('#ev-img'); im.hidden = !p; if (p) { im.src = p; markImg(im, p); im.alt = `Affiche : ${e.Titre || 'événement'}`; }
    $('#ev-media').classList.toggle('none', !p);
    const cat = $('#ev-cat'); cat.textContent = e['Catégorie'] || 'Événement'; cat.style.setProperty('--c', catOf(e)[0]);
    title($('#ev-title'), e.Titre || 'Événement');
    const facts = $('#ev-facts'); facts.replaceChildren();
    const fact = (k, main, sub) => { if (!main) return; const li = el('li'); li.innerHTML = icon(k, 18); const t = el('span'); t.appendChild(el('b', null, main)); if (sub) t.appendChild(el('small', null, sub)); li.appendChild(t); facts.appendChild(li); };
    if (e.Date) {
      const a = fmt(e.Date, { weekday: 'long', day: 'numeric', month: 'long' });
      const fin = e['Date de fin'] && e['Date de fin'] !== e.Date ? fmt(e['Date de fin'], { weekday: 'long', day: 'numeric', month: 'long' }) : '';
      fact('cal', fin ? `Du ${a} au ${fin}` : a.charAt(0).toUpperCase() + a.slice(1), e.Heure ? 'À ' + hour(e) : '');
    }
    if (isRec(e) || isLong(e)) fact('rep', rhythm(e), (e.Date && !isLong(e)) ? '' : (e.Heure ? 'À ' + hoursOf(e) : ''));
    placeFact(facts, e);
    fact('tag', e.Tarif);
    const ob = $('#ev-org'), o = findOrga(e.Organisation), on = orgName(e.Organisation);
    ob.hidden = !on; ob.replaceChildren(); ob.disabled = !o; ob.onclick = null;
    if (on) {
      ob.appendChild(avatar(o || { Nom: on }, 'ev-org-av'));
      const t = el('span'); t.appendChild(el('small', null, 'Organisé par')); t.appendChild(el('b', null, o ? o.Nom : on)); ob.appendChild(t);
      if (o) { ob.insertAdjacentHTML('beforeend', icon('arrow', 16)); ob.onclick = () => openProfile(o); ob.setAttribute('aria-label', `Organisé par ${o.Nom}, voir le profil`); }
    }
    $('#ev-desc').textContent = e.Description || '';
    $('#ev-desc').hidden = !e.Description;
    bindHeart('#ev-heart', e);
    curEvent = e; calendar(e); closeCalMenu();
    $('#ev-msg').textContent = '';
    // Billetterie (Festik ou autre) : bouton « Prendre ma place » si l'événement a un lien
    const tk = $('#ev-ticket'), link = String(e.Billetterie || '').trim();
    tk.hidden = !/^https:\/\//.test(link);
    if (!tk.hidden) { tk.href = link; tk.setAttribute('aria-label', `Prendre ma place pour ${e.Titre || 'cet événement'} (ouvre la billetterie)`); }
    $('#ev-share').onclick = async () => {
      const url = shareUrl(e);
      if (navigator.share) { try { await navigator.share({ title: e.Titre, text: `${e.Titre} — ${whenOf(e)}`, url }); return; } catch (err) { if (err.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); $('#ev-msg').textContent = 'Lien copié. Collez-le où vous voulez.'; }
      catch (_) { $('#ev-msg').textContent = url; }
    };
    openDialog($('#sheet'));
    fit($('#ev-title'), 20);
    try { if (!localStorage.getItem('lasave_moi') && !sessionStorage.getItem('lasave_admin')) fetch(`${API}/events/${e.id}/view`, { method: 'POST' }).catch(() => {}); } catch (_) {}
  }

  /* ── Profil organisateur ── */
  function avatar(o, cls) {
    const a = el('span', cls);
    const ph = attUrl(o.Photo && o.Photo[0]);
    if (ph) a.appendChild(img(ph)); else { a.textContent = initials(o.Nom); a.style.background = tintOf(o.Nom); }
    a.setAttribute('aria-hidden', 'true');
    return a;
  }
  function links(contact) {
    return String(contact || '').split('|').map(s => s.trim()).filter(Boolean).map(p => {
      let m;
      if ((m = p.match(/^IG:\s*(.+)$/i))) { const v = m[1].replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, ''); return { k: 'ig', label: 'Instagram', sub: '@' + v, href: `https://www.instagram.com/${encodeURIComponent(v)}/` }; }
      if ((m = p.match(/^FB:\s*(.+)$/i))) { const v = m[1]; const href = /^https?:/.test(v) ? v : `https://www.facebook.com/${encodeURIComponent(v.replace(/^@/, ''))}`; return { k: 'fb', label: 'Facebook', sub: href.replace(/^https?:\/\/(www\.)?facebook\.com\//, '').replace(/\/$/, ''), href }; }
      if (/instagram\.com/i.test(p)) { const href = /^https?:/.test(p) ? p : 'https://' + p; return { k: 'ig', label: 'Instagram', sub: '@' + href.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, ''), href }; }
      if (/facebook\.com|fb\.com/i.test(p)) { const href = /^https?:/.test(p) ? p : 'https://' + p; return { k: 'fb', label: 'Facebook', sub: href.replace(/^https?:\/\/(www\.)?(facebook|fb)\.com\//, '').replace(/\/$/, ''), href }; }
      if ((m = p.match(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i))) return { k: 'mail', label: 'E-mail', sub: p, href: 'mailto:' + p };
      if (/^\+?[\d .-]{9,}$/.test(p)) return { k: 'tel', label: 'Téléphone', sub: p, href: 'tel:' + p.replace(/[^\d+]/g, '') };
      const v = p.replace(/^Site:\s*/i, ''); if (!/\./.test(v)) return null;
      const href = /^https?:/.test(v) ? v : 'https://' + v;
      return { k: 'web', label: 'Site web', sub: href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href };
    }).filter(l => l && /^(https:|mailto:|tel:)/.test(l.href));
  }
  function openProfile(o, from) {
    const av = $('#pro-avatar'); av.replaceChildren(avatar(o, 'pro-av'));
    title($('#pro-name'), o.Nom);
    const short = o['Description courte'] || '', long = o.Description || '';
    $('#pro-short').textContent = short; $('#pro-short').hidden = !short;
    $('#pro-desc').textContent = long; $('#pro-desc').hidden = !long;
    const ul = $('#pro-links'); ul.replaceChildren();
    links(o.Contact).forEach(l => {
      const li = el('li'), a = el('a');
      a.href = l.href; if (!/^(mailto|tel):/.test(l.href)) { a.target = '_blank'; a.rel = 'noopener'; }
      a.innerHTML = icon(l.k, 18);
      const t = el('span'); t.appendChild(el('b', null, l.label)); t.appendChild(el('small', null, l.sub)); a.appendChild(t);
      li.appendChild(a); ul.appendChild(li);
    });
    ul.hidden = !ul.children.length;
    const box = $('#pro-events'); box.replaceChildren();
    const mine = eventsOf(o);
    // couverture : la photo du prochain événement, sinon le logo, sinon une teinte
    const hero = $('#pf-hero'); hero.replaceChildren(); hero.className = 'pf-hero';
    const hp = mine[0] && photoOf(mine[0]), lg = attUrl(o.Photo && o.Photo[0]);
    if (hp) { const i = img(hp); i.draggable = false; hero.appendChild(i); }
    else if (lg) { hero.classList.add('logo'); const i = img(lg); i.draggable = false; hero.appendChild(i); }
    else hero.style.setProperty('--tint', tintOf(o.Nom));
    // chiffre clé façon réseau social : combien de rendez-vous à venir
    const st = $('#pf-stat'); st.hidden = !mine.length; $('#pf-n').textContent = String(mine.length); $('#pf-nl').textContent = mine.length > 1 ? 'événements à venir' : 'événement à venir';
    // rangée de vignettes arrondies (les affiches des prochains rendez-vous)
    const strip = $('#pf-strip'); strip.replaceChildren(); strip.hidden = !mine.length;
    mine.slice(0, 10).forEach(e => {
      const b = el('button', 'pf-th'); b.type = 'button'; b.setAttribute('aria-label', `${e.Titre || 'Événement'}, ${whenOf(e)}`);
      const p = photoOf(e); if (p) { const i = img(p); i.draggable = false; b.appendChild(i); }
      if (e.Date && !stale(e) && !isLong(e)) b.appendChild(el('span', 'pf-th-d', fmt(e.Date, { day: 'numeric', month: 'short' })));
      b.addEventListener('click', () => openEvent(e)); strip.appendChild(b);
    });
    $('#pro-sub').textContent = mine.length ? 'Prochains rendez-vous' : 'Pas de rendez-vous annoncé pour le moment';
    mine.slice(0, 8).forEach(e => {
      const b = el('button', 'pro-ev'); b.type = 'button';
      const p = photoOf(e); const th = el('span', 'pro-ev-img'); if (p) th.appendChild(img(p)); b.appendChild(th);
      const t = el('span', 'pro-ev-t'); t.appendChild(tel('b', null, e.Titre || 'Événement')); t.appendChild(el('small', null, [whenOf(e), e.Commune].filter(Boolean).join(' · '))); b.appendChild(t);
      b.addEventListener('click', () => openEvent(e));
      box.appendChild(b);
    });
    const pb = $('#pro-polls'); pb.replaceChildren();
    const pm = pollsOf(o); $('#pro-psub').hidden = !pm.length;
    pm.slice(0, 5).forEach(e => {
      const b = el('button', 'pro-ev pro-poll'); b.type = 'button';
      const th = el('span', 'pro-ev-img poll-ico'); th.setAttribute('aria-hidden', 'true'); th.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>'; b.appendChild(th);
      const t = el('span', 'pro-ev-t'); t.appendChild(tel('b', null, e.Titre || 'Sondage')); t.appendChild(el('small', null, pollWhen(e) || 'Sondage')); b.appendChild(t);
      b.addEventListener('click', () => openPoll(e, b));
      pb.appendChild(b);
    });
    const d = $('#profile'), card = d.querySelector('.pro');
    const game = !motion.still && !reduce;
    d.classList.toggle('game', game);
    [...card.children].filter(n => !n.classList.contains('x')).forEach((n, i) => n.style.setProperty('--d', (0.42 + i * 0.07).toFixed(2) + 's'));
    [...ul.children, ...box.children, ...pb.children].forEach((n, i) => n.style.setProperty('--d', (0.62 + i * 0.05).toFixed(2) + 's'));
    openDialog(d);
    if (game) {
      const r = card.getBoundingClientRect();
      const f = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
      card.style.setProperty('--ox', (f ? f.left + f.width / 2 - (r.left + r.width / 2) : 0).toFixed(0) + 'px');
      card.style.setProperty('--oy', (f ? f.top + f.height / 2 - (r.top + r.height / 2) : 0).toFixed(0) + 'px');
      card.style.setProperty('--os', (f ? Math.max(.08, f.width / r.width) : .2).toFixed(3));
    }
    fit($('#pro-name'), 22);
  }

  /* ── En-tête qui se remplit au défilement ── */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('solid', window.scrollY > 40 || top.classList.contains('on-page'));
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ── 1. À la une ── */
  function buildHero(events) {
    // Seuls les événements cochés « À la une » passent ici ; si aucun n'est coché, on montre les 3 prochains pour ne pas laisser la une vide
    let feats = events.filter(e => e['À la une'] && photoOf(e));
    if (!feats.length) feats = events.filter(e => photoOf(e)).slice(0, 3);
    const hero = $('.hero');
    if (!feats.length) { $$('.hero-arr, .hero-foot, #hero-open, #hero-heart').forEach(n => { n.hidden = true; }); return; }
    if (feats.length < 2) $$('.hero-arr, .hero-foot').forEach(n => { n.hidden = true; });
    $('#hero-total').textContent = String(feats.length).padStart(2, '0');
    let cur = 0, paused = motion.still, t0 = 0, raf = 0, hold = false;
    const HERO_MS = 4500; // temps entre deux événements
    // Un point par événement : le point doré est celui qu'on voit ; on peut cliquer pour y aller
    const dots = $('#hero-dots'), dotEls = feats.map((e, i) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `Événement ${i + 1} sur ${feats.length} : ${e.Titre || 'Événement'}`);
      b.appendChild(el('i')); b.addEventListener('click', () => { show(i); restart(); }); dots.appendChild(b); return b;
    });
    function show(i) {
      cur = (i + feats.length) % feats.length;
      const e = feats[cur], b = $('#hero-bg'), r = $('#hero-ref'), tx = $('.hero-text');
      b.classList.add('fade'); r.classList.add('fade'); tx.classList.add('fade');
      setTimeout(() => {
        bg(b, photoOf(e)); bg(r, photoOf(e));
        $('#hero-when').textContent = [whenOf(e), e.Commune].filter(Boolean).join(' · ');
        title($('#hero-title'), e.Titre || 'Événement');
        fit($('#hero-title'), 30);
        b.classList.remove('fade'); r.classList.remove('fade'); tx.classList.remove('fade');
      }, reduce ? 0 : 280);
      $('#hero-num').textContent = String(cur + 1).padStart(2, '0');
      dotEls.forEach((d, k) => { d.classList.toggle('on', k === cur); if (k === cur) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      bindHeart('#hero-heart', e);
    }
    function progress(ts) {
      if (!hero.offsetParent || document.hidden) { t0 = 0; raf = requestAnimationFrame(progress); return; } // une masquée (mobile) ou onglet caché : on attend
      if (!t0) t0 = ts;
      if (ts - t0 >= HERO_MS) { t0 = 0; show(cur + 1); }
      raf = requestAnimationFrame(progress);
    }
    function restart() { cancelAnimationFrame(raf); t0 = 0; if (!paused && !hold && feats.length > 1) raf = requestAnimationFrame(progress); }
    $('#hero-open').addEventListener('click', () => openEvent(feats[cur]));
    $('#hero-prev').addEventListener('click', () => { show(cur - 1); restart(); });
    $('#hero-down').addEventListener('click', () => { const t = $('#rendez-vous'); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
    $('#hero-next').addEventListener('click', () => { show(cur + 1); restart(); });
    onMotion(p => { paused = p; restart(); });
    hero.addEventListener('focusin', ev => { if (keyFocus(ev.target)) { hold = true; restart(); } });
    hero.addEventListener('focusout', ev => { if (!hero.contains(ev.relatedTarget)) { hold = false; restart(); } });
    let sx = null;
    hero.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'mouse') sx = ev.clientX; });
    hero.addEventListener('pointerup', ev => { if (sx == null) return; const d = ev.clientX - sx; sx = null; if (Math.abs(d) > 50) { show(cur + (d < 0 ? 1 : -1)); restart(); } });
    show(0);
  }

  /* ── 2. Les rendez-vous des 30 prochains jours (carrousel) ── */
  let flowRender = () => {};
  /* ── Mobile : accueil façon appli (organisateurs actifs, grandes cartes « à la une », cartes moyennes « 30 prochains jours »), masqué sur ordinateur par le CSS ── */
  const MQ_MOB = window.matchMedia('(max-width: 720px)');
  function buildMobileFeed(events) {
    const wrap = $('#mfeed'); if (!wrap) return;
    const t0 = today(), dayN = e => Math.round((new Date(e.Date + 'T12:00:00') - t0) / 864e5);
    const open = (node, e) => { node.addEventListener('click', () => openEvent(e)); node.addEventListener('keydown', ev => { if (ev.target === node && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openEvent(e); } }); };
    const hide = (...n) => n.forEach(x => { if (x) x.hidden = true; });
    const fondu = i => { i.classList.add('mf-img'); const ok = () => i.classList.add('ld'); if (i.complete && i.naturalWidth) ok(); else { i.addEventListener('load', ok, { once: true }); i.addEventListener('error', ok, { once: true }); } return i; };
    // 1. Structures les plus présentes : logo entier, centré, sur fond clair (jamais rogné)
    const row = $('#mf-orgs');
    const actifs = ORGAS.filter(o => o.Nom).map(o => ({ o, n: eventsOf(o).length })).filter(x => x.n > 0)
      .sort((x, y) => (y.n - x.n) || ((y.o.Photo && y.o.Photo[0] ? 1 : 0) - (x.o.Photo && x.o.Photo[0] ? 1 : 0)) || x.o.Nom.localeCompare(y.o.Nom, 'fr')).slice(0, 12);
    if (!actifs.length) hide(row, row.previousElementSibling);
    actifs.forEach(({ o, n }) => {
      const b = el('button', 'mf-org'); b.type = 'button'; b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', `${o.Nom}, ${n} événement${n > 1 ? 's' : ''} à venir, voir le profil`);
      const ph = attUrl(o.Photo && o.Photo[0]);
      if (ph) { const i = img(ph, ''); i.draggable = false; b.appendChild(i); } else b.appendChild(el('span', 'mf-ini', initials(o.Nom)));
      b.addEventListener('click', () => openProfile(o, b));
      row.appendChild(b);
    });
    // 2. À la une : mêmes événements que la une de l'ordinateur
    let feats = events.filter(e => e['À la une'] && photoOf(e));
    if (!feats.length) feats = events.filter(e => photoOf(e)).slice(0, 3);
    feats = feats.slice(0, 8);
    const box = $('#mf-big');
    if (!feats.length) hide(box, box.previousElementSibling);
    feats.forEach(e => {
      const c = el('div', 'mf-card'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      c.style.setProperty('--k', catOf(e)[0]);
      c.setAttribute('aria-label', `${e.Titre || 'Événement'}, ${whenOf(e)}, ${e.Commune || ''}`);
      const p = photoOf(e); if (p) { const i = fondu(img(p)); i.draggable = false; c.appendChild(i); }
      c.appendChild(el('span', 'mf-shade'));
      const o = findOrga(e.Organisation), nm = o ? o.Nom : orgName(e.Organisation);
      if (nm) {
        const who = el('div', 'mf-who');
        const av = el('span', 'mf-wav'); const ph = o && attUrl(o.Photo && o.Photo[0]);
        if (ph) { const i = img(ph, ''); i.draggable = false; av.appendChild(i); } else av.appendChild(el('span', 'mf-ini', initials(nm)));
        who.appendChild(av);
        const wt = el('span', 'mf-wt'); wt.appendChild(el('b', null, nm));
        if (e.Commune) wt.appendChild(el('small', null, e.Commune));
        who.appendChild(wt);
        if (o) { const g = el('button', 'mf-go', 'Voir'); g.type = 'button'; g.setAttribute('aria-label', `Voir le profil de ${o.Nom}`); g.addEventListener('click', ev => { ev.stopPropagation(); openProfile(o, g); }); who.appendChild(g); }
        c.appendChild(who);
      }
      const tx = el('div', 'mf-tx');
      tx.appendChild(tel('strong', 'mf-t', e.Titre || 'Événement'));
      const meta = el('div', 'mf-meta');
      const when = e.Date && !stale(e) && !isLong(e) ? (dayN(e) <= 0 ? 'Aujourd’hui' : dayN(e) === 1 ? 'Demain' : fmt(e.Date, { day: 'numeric', month: 'short' })) : whenOf(e);
      const pill = el('span', 'mf-pill', when || 'À l’année'); pill.style.setProperty('--k', catOf(e)[0]); meta.appendChild(pill);
      if (e.Date && e.Heure && !stale(e) && !isLong(e)) meta.appendChild(el('span', 'mf-mi', hour(e)));
      tx.appendChild(meta); c.appendChild(tx);
      open(c, e); box.appendChild(c);
    });
    // 3. Cartes moyennes : les événements datés des 30 prochains jours (sans ceux déjà à la une)
    const limit = new Date(t0); limit.setDate(limit.getDate() + 30);
    const seen = new Set(feats.map(e => e.id));
    const mid = events.filter(e => e.Date && !isRec(e) && !isLong(e) && !seen.has(e.id) && dayN(e) >= 0 && new Date(e.Date + 'T12:00:00') <= limit).slice(0, 24);
    const midBox = $('#mf-mid');
    if (!mid.length) hide($('#mf-midsec'));
    mid.forEach(e => {
      const c = el('div', 'mf-mc'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      c.style.setProperty('--k', catOf(e)[0]);
      c.setAttribute('aria-label', `${e.Titre || 'Événement'}, ${whenOf(e)}, ${e.Commune || ''}`);
      const p = photoOf(e); if (p) { const i = fondu(img(p)); i.draggable = false; c.appendChild(i); }
      c.appendChild(el('span', 'mf-shade'));
      c.appendChild(el('span', 'mf-dp', fmt(e.Date, { day: 'numeric', month: 'short' })));
      const tx = el('div', 'mf-mtx'); tx.appendChild(tel('strong', null, e.Titre || 'Événement')); if (e.Commune) tx.appendChild(el('small', null, e.Commune));
      c.appendChild(tx);
      open(c, e); midBox.appendChild(c);
    });
    // Sur mobile, ce fil remplace la une et le carrousel « rendez-vous » : le lien « Agenda » du menu y mène
    if (MQ_MOB.matches && (feats.length || mid.length)) { const old = $('#rendez-vous'); if (old) old.removeAttribute('id'); wrap.id = 'rendez-vous'; wrap.classList.add('on'); }
  }

  function buildFlow(events) {
    const stage = $('#flow-stage');
    const limit = new Date(today()); limit.setDate(limit.getDate() + 30);
    const list = events.filter(e => e.Date && new Date(e.Date + 'T12:00:00') <= limit && !isRec(e) && new Date(e.Date + 'T12:00:00') >= today()).slice(0, 16);
    if (!list.length) { stage.appendChild(el('p', 'empty', 'Aucun événement daté dans les 30 prochains jours.')); $('.flow-ctrl').hidden = true; return; }
    let cur = Math.min(2, list.length - 1), chipSync = null;
    const cards = list.map((e, i) => {
      const c = el('div', 'fcard');
      c.setAttribute('role', 'button'); c.tabIndex = -1;
      c.setAttribute('aria-label', `${e.Titre || 'Événement'}, ${whenOf(e)}`);
      const inner = el('div', 'fcard-in');
      const p = photoOf(e); if (p) inner.appendChild(img(p));
      const cap = el('div', 'fcard-cap');
      cap.appendChild(tel('strong', null, e.Titre || 'Événement'));
      inner.appendChild(cap);
      c.appendChild(inner);
      const ref = el('div', 'fcard-ref'); ref.setAttribute('aria-hidden', 'true'); bg(ref, p); c.appendChild(ref);
      c.addEventListener('click', () => { if (i === cur) openEvent(e); else { go(i); tick(); } });
      c.addEventListener('keydown', ev => { if (ev.target === c && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openEvent(e); } });
      stage.appendChild(c);
      return c;
    });
    function render() {
      const W = stage.clientWidth, cw = cards[0].offsetWidth;
      if (!W) return;
      const gap = Math.min(cw * 1.02, W / 4.2);
      cards.forEach((c, i) => {
        let o = i - cur; const n = cards.length; if (n > 5) { o = ((o % n) + n) % n; if (o > n / 2) o -= n; } /* boucle sans fin dès 6 événements */ const a = Math.abs(o);
        c.style.transform = `translateX(${(o * gap).toFixed(1)}px) translateZ(${(-a * 110).toFixed(0)}px) rotateY(${(Math.max(-1, Math.min(1, o)) * -38).toFixed(1)}deg) scale(${a ? 0.9 : 1})`;
        c.style.zIndex = String(100 - a);
        c.style.opacity = a > 2 ? '0' : (a === 2 ? '.5' : '1');
        c.style.filter = a ? 'brightness(.55)' : 'none';
        c.style.pointerEvents = a > 2 ? 'none' : 'auto';
        c.tabIndex = a === 0 ? 0 : -1;
        c.setAttribute('aria-hidden', a > 2 ? 'true' : 'false');
      });
      $('#flow-count').textContent = `${cur + 1} / ${cards.length}`;
      showDate(list[cur]);
      if (chipSync) chipSync();
    }
    // Date de l'événement du milieu, sous la carte : les lettres remontent une à une
    let lastDate = '';
    function showDate(e) {
      const box = $('#flow-date'); if (!box || !e || !e.Date) return;
      const d = new Date(e.Date + 'T12:00:00'), t0 = today(); t0.setHours(12);
      const n = Math.round((d - t0) / 864e5), fin = e['Date de fin'] ? new Date(e['Date de fin'] + 'T12:00:00') : null;
      const rel = n < 0 ? (fin && fin >= t0 ? 'En ce moment' : '') : n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`;
      const jour = d.toLocaleDateString('fr-FR', { weekday: 'long' });
      const mois = d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
      const key = [e.id, rel, jour, d.getDate(), mois, e.Heure || '', e.Commune || ''].join('|');
      if (key === lastDate) return; lastDate = key;
      // Petite page de calendrier (mois + jour) qui se tourne, et le jour de la semaine à côté
      const cal = el('span', 'fd-cal'); cal.setAttribute('aria-hidden', 'true');
      cal.append(el('span', 'fd-m', mois), el('span', 'fd-d', String(d.getDate())));
      const txt = el('span', 'fd-txt');
      txt.append(el('b', null, jour), el('small', null, [e.Heure ? hour(e) : '', rel].filter(Boolean).join(' · ')));
      if (e.Commune) txt.appendChild(el('small', 'fd-lieu', e.Commune));
      const sr = el('span', 'sr', `${d.getDate()} ${d.toLocaleDateString('fr-FR', { month: 'long' })}`);
      // Sur téléphone, toute la date est un bouton qui ouvre directement l'agenda : Calendrier (Apple) ou Google Agenda, avec leurs couleurs
      const os = !touch ? '' : isApple ? 'apple' : /Android/i.test(navigator.userAgent) ? 'google' : 'other';
      box.dataset.os = os;
      if (os) {
        const app = { apple: 'Calendrier', google: 'Google Agenda', other: 'mon agenda' }[os];
        const act = el('span', 'fd-act', `Ajouter à ${app}`);
        txt.appendChild(act);
        const tap = el('button', 'fd-tap'); tap.type = 'button';
        tap.setAttribute('aria-label', `Ajouter « ${e.Titre || 'cet événement'} » à ${app}`);
        tap.append(cal, txt);
        tap.addEventListener('click', ev => { ev.stopPropagation(); act.textContent = 'Ouverture…'; tap.classList.add('ok'); addToPhone(e); setTimeout(() => { act.textContent = `Ajouter à ${app}`; tap.classList.remove('ok'); }, 1800); });
        box.replaceChildren(tap, sr);
      } else box.replaceChildren(cal, txt, sr);
      play();
    }
    // Rejoue l'effet quand la date arrive à l'écran (sinon il se joue hors de vue)
    function play() { const box = $('#flow-date'); if (!box) return; box.classList.remove('go'); void box.offsetWidth; box.classList.add('go'); }
    if ('IntersectionObserver' in window && $('#flow-date')) {
      let vu = false;
      new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting && !vu) { vu = true; play(); } else if (!x.isIntersecting) vu = false; }), { threshold: .6 }).observe($('#flow-date'));
    }
    flowRender = render;
    function go(i) { cur = (i + cards.length) % cards.length; render(); }
    $('#flow-prev').addEventListener('click', () => { go(cur - 1); tick(); });
    $('#flow-next').addEventListener('click', () => { go(cur + 1); tick(); });
    stage.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(cur - 1); }
      if (ev.key === 'ArrowRight') { ev.preventDefault(); go(cur + 1); }
    });
    let sx = null;
    stage.addEventListener('pointerdown', ev => { sx = ev.clientX; });
    stage.addEventListener('pointerup', ev => { if (sx == null) return; const d = ev.clientX - sx; sx = null; if (Math.abs(d) > 40) { go(cur + (d < 0 ? 1 : -1)); tick(); } });
    window.addEventListener('resize', render);
    // Raccourcis « Ce week-end » / « Gratuit » : le carrousel saute au prochain événement concerné (un clic de plus passe au suivant)
    {
      const t0 = today(), dow = t0.getDay(), fin = new Date(t0); fin.setDate(fin.getDate() + ((7 - dow) % 7));
      const weekend = e => {
        const d = new Date(e.Date + 'T12:00:00'); if (d < t0 || d > fin) return false;
        const w = d.getDay(); return w === 6 || w === 0 || (w === 5 && parseInt(String(e.Heure || '0'), 10) >= 17);
      };
      const free = e => /^\s*(gratuit|entr[ée]e libre|libre)\b/i.test(String(e.Tarif || ''));
      const sets = { weekend: list.map((e, i) => weekend(e) ? i : -1).filter(i => i >= 0), free: list.map((e, i) => free(e) ? i : -1).filter(i => i >= 0) };
      const bar = $('#qpick'), btns = $$('#qpick .qchip');
      if (bar && btns.length) {
        let any = false;
        btns.forEach(b => {
          const s = sets[b.dataset.q] || [];
          if (!s.length) { b.hidden = true; return; }
          any = true; b.querySelector('b').textContent = s.length;
          b.addEventListener('click', () => { const nxt = s.find(i => i > cur) ?? s[0]; go(nxt); tick(); });
        });
        bar.hidden = !any;
        chipSync = () => btns.forEach(b => { const s = sets[b.dataset.q] || []; b.setAttribute('aria-pressed', String(s.includes(cur))); });
      }
    }
    render();
    // Défilement automatique : continue même sous la souris ; s'arrête seulement au clavier ou avec l'interrupteur
    let paused = motion.still, hold = false, timer = null;
    function tick() { clearTimeout(timer); if (paused || hold || cards.length < 2) return; timer = setTimeout(() => { go(cur + 1); tick(); }, 4500); }
    const sec = stage.closest('section');
    sec.addEventListener('focusin', ev => { if (keyFocus(ev.target)) { hold = true; tick(); } });
    sec.addEventListener('focusout', ev => { if (!sec.contains(ev.relatedTarget)) { hold = false; tick(); } });
    onMotion(p => { paused = p; tick(); });
  }

  /* ── 3. Les rubriques ── */
  function poster(e) {
    const b = el('div', 'poster'); b.setAttribute('role', 'button'); b.tabIndex = 0;
    b.setAttribute('aria-label', `${e.Titre || 'Événement'}, ${whenOf(e)}, ${e.Commune || ''}`);
    const pi = el('div', 'poster-img'); const p = photoOf(e); if (p) pi.appendChild(img(p));
    b.appendChild(pi);
    const tx = el('div', 'poster-tx');
    tx.appendChild(el('span', 'poster-date', whenOf(e)));
    if (/^https:\/\//.test(String(e.Billetterie || ''))) pi.appendChild(el('span', 'tix', 'Billets'));
    else if (isLong(e) || (isRec(e) && stale(e))) pi.appendChild(el('span', 'tix reg', isLong(e) ? 'Toute l’année' : 'Régulier'));
    tx.appendChild(tel('span', 'poster-t', e.Titre || 'Événement'));
    tx.appendChild(el('span', 'poster-c', e.Commune || e['Catégorie'] || ''));
    b.appendChild(tx);
    b.addEventListener('click', () => openEvent(e));
    b.addEventListener('keydown', ev => { if (ev.target === b && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openEvent(e); } });
    return b;
  }
  function buildRows(events) {
    const box = $('#rows');
    const known = RUBRIQUES.flatMap(r => r.cats);
    RUBRIQUES.map(r => ({ ...r, evs: events.filter(e => r.pub ? (Array.isArray(e.Public) && e.Public.some(p => r.pub.includes(p))) : r.cats.includes(e['Catégorie']) || (r.cats.includes('Autre') && !known.includes(e['Catégorie']))) })).forEach((r, k) => {
      if (!r.evs.length) return;
      const sec = el('section', 'row-sec'); sec.setAttribute('aria-labelledby', 'rub-' + k);
      if (r.evs.length <= 3) sec.classList.add('few');
      sec.style.setProperty('--c', r.color);
      const head = el('div', 'row-block');
      const t = el('div', 'row-block-text');
      // Tampon façon « Cinéma Cinéma » : pavés noirs penchés, qui peuvent déborder du rectangle
      const st = el('p', 'stamp'); st.setAttribute('aria-label', r.kicker); const sp = el('span', null, r.kicker); sp.setAttribute('aria-hidden', 'true'); st.appendChild(sp); t.appendChild(st);
      const h = tel('h2', 'row-title', r.title); h.id = 'rub-' + k; t.appendChild(h); head.appendChild(t);
      const side = el('div', 'row-side');
      const all = el('button', 'see-all', `Voir tout (${r.evs.length})`); all.type = 'button'; all.setAttribute('aria-expanded', 'false');
      side.appendChild(all);
      const nav = el('div', 'row-nav');
      const mk = (lbl, d, dir) => { const b = el('button', 'circle sm'); b.type = 'button'; b.setAttribute('aria-label', lbl); b.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`; b.addEventListener('click', () => track.scrollBy({ left: dir * track.clientWidth * .8, behavior: reduce ? 'auto' : 'smooth' })); return b; };
      nav.appendChild(mk(`Précédent : ${r.title}`, 'm15 5-7 7 7 7', -1)); nav.appendChild(mk(`Suivant : ${r.title}`, 'm9 5 7 7-7 7', 1));
      side.appendChild(nav); head.appendChild(side);
      const track = el('div', 'track'); r.evs.forEach(e => track.appendChild(poster(e)));
      all.addEventListener('click', () => { const o = sec.classList.toggle('open'); all.setAttribute('aria-expanded', String(o)); all.textContent = o ? 'Réduire' : `Voir tout (${r.evs.length})`; fitAll(); });
      sec.appendChild(head); sec.appendChild(track); box.appendChild(sec);
      // Quand tout tient déjà à l'écran, « Voir tout » et les flèches ne servent à rien : on les cache
      const fits = () => sec.classList.toggle('fits', !sec.classList.contains('open') && track.scrollWidth <= track.clientWidth + 4);
      if ('ResizeObserver' in window) new ResizeObserver(fits).observe(track); else fits();
    });
  }

  /* ── 4. Organisateurs : défilement continu, grand au centre ── */
  function buildOrgs(orgas) {
    const row = $('#orgs-row'), sec = $('#organisateurs');
    let list = orgas.filter(o => o.Nom).slice(0, 30);
    if (!list.length) { sec.hidden = true; return; }
    while (list.length < 14) list = list.concat(list.map(o => ({ ...o, _dup: true })));
    const slots = []; let k = 0;
    const bubble = o => {
      const b = el('button', 'org'); b.type = 'button';
      if (o._dup) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } else b.setAttribute('aria-label', `${o.Nom}, voir le profil`);
      const ph = attUrl(o.Photo && o.Photo[0]);
      if (ph) { const i = img(ph); i.draggable = false; b.appendChild(i); } else { b.appendChild(el('span', 'org-ini', initials(o.Nom))); b.style.background = tintOf(o.Nom); }
      b.appendChild(el('span', 'org-name', o.Nom));
      b.addEventListener('click', () => openProfile(o._dup ? ORGAS.find(x => x.id === o.id) || o : o, b));
      row.appendChild(b); return b;
    };
    while (k < list.length) {
      if (slots.length % 3 === 1 && k + 1 < list.length) { slots.push([bubble(list[k]), bubble(list[k + 1])]); k += 2; }
      else { slots.push([bubble(list[k])]); k++; }
    }
    const N = slots.length;
    const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
    let off = 0, last = 0, hold = false, paused = motion.still, vel = 0, goal = null, drag = null, moved = false;
    const unit = () => row.clientWidth < 720 ? 100 : 150; // pixels pour passer d'une bulle à la suivante
    const hover = window.matchMedia('(hover: hover)').matches;
    // Effet « balles » : chaque bulle suit sa place avec un ressort (elle dépasse un peu puis se cale),
    // rebondit doucement sur place, et s'écrase légèrement quand elle change de taille
    let clock = 0;
    function place(b, tx, ty, ts, dt, i) {
      const k = Math.min(2, dt / 16);
      if (b._x == null || Math.abs(tx - b._x) > row.clientWidth * .5) { b._x = tx; b._s = ts; b._vx = 0; b._vs = 0; } // passage d'un bord à l'autre : pas de ressort
      b._x += (tx - b._x) * (1 - Math.pow(.84, k)); if (Math.abs(tx - b._x) < .05) b._x = tx; b._vx = 0; // glisse doucement vers sa place, sans rebond
      b._s += (ts - b._s) * (1 - Math.pow(.86, k)); if (Math.abs(ts - b._s) < .05) b._s = ts; b._vs = 0;
      const sz = Math.max(8, b._s);
      const hop = still() ? 0 : Math.sin(clock * .0011 + i * 1.9) * sz * .03; // flottement lent, comme en apesanteur
      const squash = 0;
      b.style.setProperty('--sz', sz.toFixed(1) + 'px');
      b.style.transform = `translate(${(b._x - sz / 2).toFixed(1)}px, ${(ty - sz / 2 - hop).toFixed(1)}px) scale(var(--hs, 1))`; // --hs : léger grossissement au survol (voir style.css)
    }
    const still = () => motion.still || reduce;
    function layout(dt) {
      const W = row.clientWidth, H = row.clientHeight;
      if (!W) return;
      const mob = W < 720;
      // Bulles presque collées les unes aux autres
      const Smax = mob ? 176 : 262, Smin = mob ? 70 : 104, sig = mob ? 1.3 : 1.8, gap = mob ? 2 : 3;
      const X = u => (Smin + gap) * u + (Smax - Smin) * sig * Math.sqrt(Math.PI) / 2 * erf(u / sig);
      slots.forEach((sl, i) => {
        let u = ((i - off) % N + N) % N; if (u > N / 2) u -= N;
        const s = Smin + (Smax - Smin) * Math.exp(-((u / sig) ** 2));
        const x = W / 2 + X(u);
        if (sl.length === 1) {
          place(sl[0], x, H / 2, s, dt, i);
          sl[0].classList.toggle('big', Math.abs(u) < .5);
        } else {
          const t = s * .56; // deux bulles en quinconce, serrées l'une contre l'autre
          sl.forEach((b, j) => { const d = j ? 1 : -1; place(b, x + d * t * .4, H / 2 + d * (t * .47 + gap / 2), t, dt, i * 2 + j); b.classList.remove('big'); });
        }
      });
    }
    let vis = true; if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; }, { rootMargin: '120px' }).observe(row);
    function frame(ts) {
      if (!vis || document.hidden) { last = 0; requestAnimationFrame(frame); return; } // hors écran : aucun calcul, donc rien qui tire sur le défilement de la page
      const dt = last ? Math.min(50, ts - last) : 16; last = ts; const over = hover && row.matches(':hover'); if (!hold && !over && !paused && !drag) clock += dt; // le flottement s'arrête sous la souris
      if (goal != null) { off += (goal - off) * Math.min(1, dt * .012); if (Math.abs(goal - off) < .002) { off = goal; goal = null; } }
      else if (!drag && Math.abs(vel) > 1e-5) { off += vel * dt; vel *= Math.pow(.93, dt / 16); }
      else if (!paused && !hold && !over && !drag && !openDlg) off += dt * 0.00028;
      layout(dt);
      requestAnimationFrame(frame);
    }
    // Souris sur la ronde : elle s'arrête, pour viser tranquillement même les petites photos
    row.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') hold = true; });
    row.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') hold = false; });
    // Glisser (souris ou doigt) pour faire défiler, avec un peu d'élan au lâcher
    row.addEventListener('pointerdown', ev => { if (ev.button) return; drag = { x: ev.clientX, off, lx: ev.clientX, t: performance.now() }; moved = false; vel = 0; goal = null; });
    window.addEventListener('pointermove', ev => {
      if (!drag) return;
      const dx = ev.clientX - drag.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; row.classList.add('dragging'); }
      if (!moved) return;
      const now = performance.now();
      off = drag.off - dx / unit();
      vel = -(ev.clientX - drag.lx) / unit() / Math.max(8, now - drag.t);
      drag.lx = ev.clientX; drag.t = now;
    });
    const endDrag = () => { if (!drag) return; drag = null; row.classList.remove('dragging'); if (Math.abs(vel) > .004) vel = Math.sign(vel) * .004; };
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    row.addEventListener('click', ev => { if (moved) { ev.stopPropagation(); ev.preventDefault(); moved = false; } }, true);
    // Molette : horizontale (pavé tactile) ou Maj + molette
    row.addEventListener('wheel', ev => {
      const d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : (ev.shiftKey ? ev.deltaY : 0);
      if (!d) return;
      ev.preventDefault(); goal = null; vel = 0; off += d / unit();
    }, { passive: false });
    // Flèches discrètes
    $('#orgs-prev').addEventListener('click', () => { vel = 0; goal = Math.round(goal ?? off) - 1; });
    $('#orgs-next').addEventListener('click', () => { vel = 0; goal = Math.round(goal ?? off) + 1; });
    row.addEventListener('focusin', ev => { if (!keyFocus(ev.target)) return; hold = true; const i = slots.findIndex(sl => sl.includes(ev.target)); if (i >= 0) goal = i; });
    row.addEventListener('focusout', ev => { if (!row.contains(ev.relatedTarget)) hold = false; });
    onMotion(p => { paused = p; });
    requestAnimationFrame(frame);
  }

  /* ── Page « Partager » ── */
  function setupForm() {
    // Choix de la commune : recherche tolérante (tirets, accents, « st » pour « saint »), la commune de la mairie en premier
    {
      const inp = $('#f-commune'), ul = $('#communes-list'); let act = -1, shown = [];
      const key = s => norm(s).replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte');
      const HOME = 'Saint-Paul-sur-Save';
      const close = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); act = -1; };
      const pick = c => { inp.value = c; close(); inp.dispatchEvent(new Event('input', { bubbles: true })); };
      const paint = () => { [...ul.children].forEach((li, i) => { li.classList.toggle('on', i === act); li.setAttribute('aria-selected', String(i === act)); }); };
      const open = () => {
        const q = key(inp.value), ws = q.split(' ').filter(Boolean);
        shown = COMMUNES.filter(c => { const k = key(c); return ws.every(w => k.includes(w)); })
          .sort((a, b) => (key(b).startsWith(q) - key(a).startsWith(q)) || (b === HOME) - (a === HOME) || a.localeCompare(b, 'fr'));
        if (!q) shown.sort((a, b) => (b === HOME) - (a === HOME) || a.localeCompare(b, 'fr'));
        ul.replaceChildren(...shown.map((c, i) => { const li = el('li', '', c); li.setAttribute('role', 'option'); li.addEventListener('mousedown', ev => { ev.preventDefault(); pick(c); }); return li; }));
        ul.hidden = !shown.length; inp.setAttribute('aria-expanded', String(!!shown.length)); act = -1;
      };
      inp.addEventListener('input', open); inp.addEventListener('focus', open);
      inp.addEventListener('blur', () => { close(); const k = key(inp.value); const m = COMMUNES.find(c => key(c) === k); if (m) inp.value = m; });
      inp.addEventListener('keydown', ev => {
        if (ul.hidden && ev.key === 'ArrowDown') { open(); return; }
        if (ul.hidden) return;
        if (ev.key === 'ArrowDown') { ev.preventDefault(); act = (act + 1) % shown.length; paint(); }
        else if (ev.key === 'ArrowUp') { ev.preventDefault(); act = (act - 1 + shown.length) % shown.length; paint(); }
        else if (ev.key === 'Enter' && act >= 0) { ev.preventDefault(); pick(shown[act]); }
        else if (ev.key === 'Escape') { close(); }
      });
    }
    // Code organisateur
    const say = (node, txt, kind) => { node.textContent = txt || ''; node.className = 'form-msg' + (kind ? ' ' + kind : ''); };
    let memberCode = '';
    async function checkCode() {
      const code = $('#f-code').value.trim();
      if (!code) { say($('#code-msg'), 'Entrez votre code organisateur.', 'err'); $('#f-code').focus(); return; }
      say($('#code-msg'), 'Vérification…');
      try {
        const o = await api('/code', { method: 'POST', body: JSON.stringify({ code }) });
        $('#f-org').value = o.Nom || '';
        String(o.Contact || '').split('|').map(s => s.trim()).filter(Boolean).forEach(p => {
          if (/^IG:/i.test(p)) $('#f-ig').value = p.replace(/^IG:/i, '').trim();
          else if (/^FB:/i.test(p)) $('#f-fb').value = p.replace(/^FB:/i, '').trim();
          else if (/^Site:/i.test(p)) $('#f-site').value = p.replace(/^Site:/i, '').trim();
          else if (/instagram\.com/i.test(p)) $('#f-ig').value = p.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
          else if (/facebook\.com/i.test(p)) $('#f-fb').value = p;
          else if (/\./.test(p) && !/@/.test(p)) $('#f-site').value = p;
        });
        say($('#code-msg'), `Bonjour ${o.Nom} ! Vos informations sont remplies.`, 'ok');
        $('#code-box').classList.add('done');
        memberCode = code;
      } catch (err) {
        say($('#code-msg'), err.status === 404 ? "Ce code n'est pas reconnu. Vérifiez-le, ou demandez-le à nouveau ci-dessous." : (err.status === 429 ? 'Trop d’essais. Réessayez dans quelques minutes.' : 'Vérification impossible pour le moment. Vous pouvez continuer sans code.'), 'err');
      }
    }
    $('#code-ok').addEventListener('click', checkCode);
    $('#code-req').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName !== 'TEXTAREA') ev.preventDefault(); }); // Entrée ne doit pas faire avancer le formulaire
    $('#f-code').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); checkCode(); } });
    let crMode = null;
    $$('[data-cr]').forEach(b => b.addEventListener('click', () => {
      const m = b.dataset.cr, box = $('#code-req');
      if (crMode === m && !box.hidden) { box.hidden = true; crMode = null; return; }
      crMode = m; box.hidden = false;
      $('#cr-nom-f').hidden = m === 'forgot'; $('#cr-msg-f').hidden = m === 'forgot';
      $('#cr-intro').textContent = m === 'forgot' ? "Indiquez l'adresse e-mail de votre structure : nous vous renvoyons votre code." : 'Votre structure organise régulièrement des événements ? Demandez un code : la mairie vous l’envoie après validation.';
      say($('#cr-out'), '');
      $('#cr-send').disabled = false;
      $('#cr-email').focus();
    }));
    $('#cr-send').addEventListener('click', async () => {
      const email = $('#cr-email').value.trim(), nom = $('#cr-nom').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { say($('#cr-out'), 'Indiquez une adresse e-mail valide.', 'err'); $('#cr-email').focus(); return; }
      if (crMode === 'new' && !nom) { say($('#cr-out'), 'Indiquez le nom de votre structure.', 'err'); $('#cr-nom').focus(); return; }
      const btn = $('#cr-send'); btn.disabled = true; say($('#cr-out'), 'Envoi…');
      const ok = "C'est noté ! Si votre adresse correspond à un organisateur inscrit, votre code arrive dans quelques minutes.";
      try {
        const d = await api('/code/request', { method: 'POST', body: JSON.stringify({ email, nom: crMode === 'new' ? nom : '', message: crMode === 'new' ? $('#cr-message').value.trim() : '', website: $('#cr-website').value }) });
        say($('#cr-out'), crMode === 'forgot' ? ok : (d.message || ok), 'ok');
      } catch (err) {
        if (crMode === 'forgot' && err.status === 400 && /nom/i.test(err.message)) say($('#cr-out'), ok, 'ok'); // même réponse : on ne révèle pas les adresses connues
        else { say($('#cr-out'), err.status === 429 ? 'Trop de demandes. Réessayez plus tard.' : err.message, 'err'); btn.disabled = false; }
      }
    });

    // Affiche
    /* glisser-déposer une image sur une zone d'envoi (en plus du clic) */
    const glisser = (zone, input) => {
      if (!zone || !input) return;
      const stop = ev => { ev.preventDefault(); ev.stopPropagation(); };
      ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, ev => { stop(ev); zone.classList.add('over'); }));
      ['dragleave', 'dragend'].forEach(t => zone.addEventListener(t, ev => { stop(ev); zone.classList.remove('over'); }));
      zone.addEventListener('drop', ev => {
        stop(ev); zone.classList.remove('over');
        const f = ev.dataTransfer && [...ev.dataTransfer.files].find(x => x.type.startsWith('image/')); if (!f) return;
        try { const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; } catch (_) { return; }
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    let photoUrl = '', uploading = false;
    $('#f-photo').addEventListener('change', async () => {
      const f = $('#f-photo').files[0]; if (!f) return;
      const out = $('#photo-msg');
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { say(out, 'Format non pris en charge : choisissez un JPG, un PNG ou un WebP.', 'err'); return; }
      if (f.size > 5 * 1024 * 1024) { say(out, 'Image trop lourde : 5 Mo maximum.', 'err'); return; }
      const im = $('#drop-img'); im.src = URL.createObjectURL(f); im.alt = 'Aperçu de l’affiche'; im.hidden = false; $('#drop-empty').hidden = true; $('#drop').classList.add('filled');
      uploading = true; photoUrl = ''; say(out, 'Envoi de l’affiche…');
      try {
        const fd = new FormData(); fd.append('image', f);
        const d = await api('/upload', { method: 'POST', body: fd });
        if (!d.url) throw new Error();
        photoUrl = d.url; say(out, 'Affiche ajoutée. Cliquez dessus pour la changer.', 'ok');
      } catch (_) { say(out, "L'affiche n'a pas pu être envoyée. Réessayez, ou envoyez l'événement sans affiche.", 'err'); }
      uploading = false;
    });

    glisser($('#drop'), $('#f-photo')); glisser($('#pb-drop'), $('#pb-logo'));

    // Tarifs rapides et récurrence
    $$('[data-tarif]').forEach(b => b.addEventListener('click', () => { $('#f-tarif').value = b.dataset.tarif; $$('[data-tarif]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    $$('[data-tarif]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    $('#f-tarif').addEventListener('input', () => $$('[data-tarif]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tarif === $('#f-tarif').value))));
    $('#f-rec').addEventListener('change', () => { $('#f-periode-f').hidden = $('#f-rec').value === 'Aucune'; });

    // Envoi
    const form = $('#ev-form');

    /* Formulaire en trois temps : une partie à la fois (sans JavaScript, tout reste affiché) */
    const parts = [...form.querySelectorAll(':scope > fieldset')];
    let stepNow = 0;
    const nav = el('div', 'wiz-nav'), bPrev = el('button', 'wiz-prev', 'Retour'), bNext = el('button', 'glow glass wiz-next');
    bPrev.type = 'button'; bNext.type = 'button';
    bNext.innerHTML = '<span class="glow-t">Continuer</span><svg class="glow-i" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    nav.append(bPrev, bNext);
    const bar = el('nav', 'wiz-bar'); bar.setAttribute('aria-label', 'Étapes du formulaire');
    const barBtns = parts.map((fs, i) => {
      const b = el('button', 'wiz-dot'); b.type = 'button';
      const lg = fs.querySelector('legend'), name = lg ? lg.textContent.replace(/^\d+/, '').trim() : 'Étape ' + (i + 1);
      b.appendChild(el('i', null, String(i + 1)));
      b.appendChild(el('span', null, name));
      b.setAttribute('aria-label', `Étape ${i + 1} sur ${parts.length} : ${name}`);
      b.addEventListener('click', () => { if (i < stepNow) wizGo(i); else if (i > stepNow) { for (let k = stepNow; k < i; k++) if (!wizCheck(k)) return wizGo(k, false); wizGo(i); } });
      bar.appendChild(b); return b;
    });
    form.insertBefore(bar, form.firstChild);
    form.insertBefore(nav, form.querySelector('.submit-row'));
    function wizGo(i, focus = true) {
      stepNow = Math.max(0, Math.min(parts.length - 1, i));
      form.classList.add('wiz');
      form.classList.toggle('at-last', stepNow === parts.length - 1);
      parts.forEach((fs, k) => { fs.classList.toggle('cur', k === stepNow); });
      barBtns.forEach((b, k) => { b.classList.toggle('on', k === stepNow); b.classList.toggle('done', k < stepNow); if (k === stepNow) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      bPrev.hidden = stepNow === 0; bNext.hidden = stepNow === parts.length - 1;
      $('#form-err').textContent = '';
      if (focus) {
        const lg = parts[stepNow].querySelector('legend'); if (lg) { lg.tabIndex = -1; lg.focus({ preventScroll: true }); }
        bar.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    // Vérifie la partie affichée avant de passer à la suivante
    function wizCheck(k) {
      if (k === 0) {
        const titre = $('#f-titre').value.trim(), cat = $('#f-cat').value, commune = $('#f-commune').value.trim();
        const miss = [!titre && '#f-titre', !cat && '#f-cat', !commune && '#f-commune'].filter(Boolean);
        if (miss.length) { err('Il manque ' + miss.map(i => ({ '#f-titre': 'le nom de l’événement', '#f-cat': 'la catégorie', '#f-commune': 'la commune' })[i]).join(', ') + '.', miss); return false; }
        const d1 = $('#f-date').value, d2 = $('#f-date-fin').value;
        if (d1 && d2 && d2 < d1) { err('La date de fin est avant la date de début.', ['#f-date-fin']); return false; }
        if (uploading) { err('L’affiche est encore en cours d’envoi, patientez une seconde.'); return false; }
      }
      if (k === 1) {
        const bil = $('#f-billet').value.trim();
        if ($('#f-cat').value === 'Sondage' && !bil) { err('Ajoutez le lien du questionnaire Google Forms.', ['#f-billet']); return false; }
        if (bil && !/^https:\/\/[^\s]+\.[^\s]+/.test(bil)) { err('Le lien de billetterie doit commencer par https://', ['#f-billet']); return false; }
      }
      err(''); return true;
    }
    const wizNext = () => { if (wizCheck(stepNow)) wizGo(stepNow + 1); };
    bNext.addEventListener('click', wizNext);
    bPrev.addEventListener('click', () => wizGo(stepNow - 1));

    const err = (txt, ids = []) => {
      if (ids[0]) { const k = parts.findIndex(fs => fs.contains($(ids[0]))); if (k >= 0 && k !== stepNow) wizGo(k, false); }
      $$('[aria-invalid]').forEach(n => n.removeAttribute('aria-invalid'));
      ids.forEach(i => $(i).setAttribute('aria-invalid', 'true'));
      $('#form-err').textContent = txt || '';
      if (ids[0]) $(ids[0]).focus();
    };
    // Catégorie « Sondage » : le formulaire se simplifie (titre, lien du questionnaire, date limite)
    {
      const catSel = $('#f-cat'), lab = id => form.querySelector(`label[for="${id}"]`);
      const base = { t: lab('f-titre').textContent, b: lab('f-billet').innerHTML, f: lab('f-date-fin').textContent, tp: $('#f-titre').placeholder, bp: $('#f-billet').placeholder, dp: $('#f-desc').placeholder };
      const pollMode = () => {
        const on = catSel.value === 'Sondage';
        form.classList.toggle('is-poll', on);
        lab('f-titre').textContent = on ? 'Titre du sondage *' : base.t; $('#f-titre').placeholder = on ? 'Quelles dates pour le stage de dessin ?' : base.tp;
        lab('f-billet').innerHTML = on ? 'Lien du questionnaire Google Forms *' : base.b; $('#f-billet').placeholder = on ? 'https://forms.gle/…' : base.bp;
        lab('f-date-fin').textContent = on ? 'Répondre avant le' : base.f;
        $('#f-desc').placeholder = on ? 'Dites en deux lignes pourquoi vous posez ces questions…' : base.dp;
      };
      catSel.addEventListener('change', pollMode);
    }
    wizGo(0, false);

    /* case « lettre » : on réutilise le mail de contact privé, sans le redemander */
    const MAIL_OK = v => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v);
    let nlAutre = false;
    const nlSync = () => {
      const box = $('#f-nl-box'), info = $('#f-nl-info'), inp = $('#f-nl-mail'), c = $('#f-cprive').value.trim();
      box.hidden = !$('#f-nl').checked; if (box.hidden) return;
      info.textContent = '';
      if (nlAutre || !MAIL_OK(c)) {
        inp.hidden = false;
        info.textContent = MAIL_OK(c) ? 'À quelle adresse envoyer la lettre ?' : 'À quelle adresse envoyer la lettre ? (Vous n’avez pas indiqué de contact privé valide.)';
      } else {
        inp.hidden = true;
        const b = el('button', 'link-btn', 'Utiliser une autre adresse'); b.type = 'button';
        b.addEventListener('click', () => { nlAutre = true; nlSync(); inp.focus(); });
        info.append('La lettre sera envoyée à ', el('b', '', c), '. ', b);
      }
    };
    $('#f-nl').addEventListener('change', nlSync);
    $('#f-cprive').addEventListener('input', nlSync);
    form.addEventListener('reset', () => { nlAutre = false; setTimeout(nlSync); });
    form.addEventListener('input', ev => { if (ev.target.hasAttribute('aria-invalid')) ev.target.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (stepNow < parts.length - 1) return wizNext(); // touche Entrée : on passe à la partie suivante
      const titre = $('#f-titre').value.trim(), cat = $('#f-cat').value, commune = $('#f-commune').value.trim();
      const miss = [!titre && '#f-titre', !cat && '#f-cat', !commune && '#f-commune'].filter(Boolean);
      if (miss.length) return err('Il manque ' + miss.map(i => ({ '#f-titre': 'le nom de l’événement', '#f-cat': 'la catégorie', '#f-commune': 'la commune' })[i]).join(', ') + '.', miss);
      const poll = cat === 'Sondage';
      const d1 = poll ? '' : $('#f-date').value, d2 = $('#f-date-fin').value;
      if (d1 && d2 && d2 < d1) return err('La date de fin est avant la date de début.', ['#f-date-fin']);
      if (!$('#f-consent').checked) return err('Cochez la case d’accord pour que la mairie puisse publier votre événement.', ['#f-consent']);
      if (uploading) return err('L’affiche est encore en cours d’envoi, patientez une seconde.');
      const nlOn = $('#f-nl').checked, nlSaisi = $('#f-nl-mail').value.trim();
      const cp = $('#f-cprive').value.trim(), nlMail = nlSaisi || (MAIL_OK(cp) ? cp : '');
      if (nlOn && !MAIL_OK(nlMail)) { nlAutre = true; nlSync(); return err('Pour recevoir la lettre, indiquez une adresse e-mail valide (ou décochez la case).', ['#f-nl-mail']); }
      err('');
      const fields = { 'Titre': titre, 'Catégorie': cat, 'Commune': commune };
      const put = (k, id) => { const v = $(id).value.trim(); if (v) fields[k] = v; };
      if (!poll) { put('Date', '#f-date'); put('Heure', '#f-heure'); put('Lieu', '#f-lieu'); } put('Date de fin', '#f-date-fin');
      put('Description', '#f-desc'); if (!poll) put('Tarif', '#f-tarif'); put('Organisation', '#f-org');
      { const pub = $$('#f-public input:checked').map(i => i.value); if (pub.length) fields['Public'] = pub; }
      const bil = $('#f-billet').value.trim();
      if (poll && !bil) return err('Ajoutez le lien du questionnaire Google Forms.', ['#f-billet']);
      if (bil) { if (!/^https:\/\/[^\s]+\.[^\s]+/.test(bil)) return err('Le lien de billetterie doit commencer par https://', ['#f-billet']); fields['Billetterie'] = bil; }
      if (!poll && $('#f-rec').value !== 'Aucune') { fields['Récurrence'] = $('#f-rec').value; put('Jour/Période', '#f-periode'); }
      const ig = $('#f-ig').value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/?$/, '').replace(/^@/, '');
      const fb = $('#f-fb').value.trim().replace(/^https?:\/\/(www\.)?(facebook|fb)\.com\//, '').replace(/\/?(\?.*)?$/, '').replace(/^@/, '');
      let site = $('#f-site').value.trim(); if (site && !/^https?:/.test(site)) site = 'https://' + site;
      const soc = [ig && 'IG:' + ig, fb && 'FB:' + fb, site && 'Site:' + site].filter(Boolean).join(' | ');
      if (soc) fields['Contact'] = soc;
      put('Contact privé', '#f-cprive'); put('Message privé', '#f-mprive');
      if (memberCode) fields.code = memberCode; // la mairie retrouve l'e-mail de la structure pour la prévenir à la publication
      if (photoUrl) fields.photoUrl = photoUrl;
      if ($('#f-website').value) fields.website = $('#f-website').value;
      const btn = $('#f-send'), bt = btn.querySelector('.glow-t'); btn.disabled = true; bt.textContent = 'Envoi…';
      try {
        await api('/events', { method: 'POST', body: JSON.stringify(fields) });
        if (nlOn) api('/newsletter', { method: 'POST', body: JSON.stringify({ email: nlMail, website: '', src: 'formulaire' }) }).catch(() => {}); // l'abonnement ne doit jamais bloquer l'envoi de l'événement
        form.hidden = true; $('#code-box').hidden = true;
        profilMontre({ nom: $('#f-org').value.trim(), email: MAIL_OK($('#f-cprive').value.trim()) ? $('#f-cprive').value.trim() : '', ig, fb, site });
        const done = $('#form-done'); done.hidden = false; done.focus();
        done.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      } catch (e2) {
        err(e2.status === 429 ? 'Trop d’envois en peu de temps. Réessayez dans quelques minutes.' : `L'envoi n'a pas abouti (${e2.message}). Réessayez dans un instant.`);
      }
      btn.disabled = false; bt.textContent = 'Envoyer l’événement';
    });
    /* profil de structure : proposé après l'envoi si la structure n'est pas déjà connue du site */
    let logoUrl = '', logoUp = false;
    const profilReset = () => { const b = $('#profil-box'); if (!b) return; b.hidden = true; $('#pb-form').hidden = true; $('#pb-ok').hidden = true; $('#pb-open').hidden = false; $('#pb-open').setAttribute('aria-expanded', 'false'); $('#pb-form').reset(); logoUrl = ''; $('#pb-img').hidden = true; $('#pb-drop-t').hidden = false; say($('#pb-logo-msg'), ''); $('#pb-err').textContent = ''; };
    function profilMontre(v) {
      const box = $('#profil-box'); if (!box) return;
      if (memberCode || (v.nom && findOrga(v.nom))) return; // structure déjà connue : rien à proposer
      const proche = v.nom && orgaProche(v.nom); // nom un peu différent : on demande plutôt que d'affirmer
      $('#pb-title').textContent = proche ? 'Votre profil existe peut-être déjà' : 'Complétez votre profil';
      $('#pb-lede').textContent = proche ? `Votre structure est-elle « ${proche.Nom} » ? Dans ce cas elle a déjà un profil sur laSave, rien à faire. Sinon, vous pouvez en créer un.` : 'Votre structure n’a pas encore de profil sur laSave : logo, présentation, réseaux, affichés sur la page d’accueil.';
      $('#pb-open').textContent = proche ? 'Ce n’est pas ma structure, créer un profil' : 'Créer mon profil';
      $('#pb-nom').value = v.nom || ''; $('#pb-email').value = v.email || ''; $('#pb-ig').value = v.ig || ''; $('#pb-fb').value = v.fb || ''; $('#pb-site').value = v.site || '';
      box.hidden = false;
    }
    $('#pb-open').addEventListener('click', () => { $('#pb-form').hidden = false; $('#pb-open').hidden = true; $('#pb-nom').focus(); });
    $('#pb-courte').addEventListener('input', () => { $('#pb-courte-n').textContent = $('#pb-courte').value.length + ' / 160'; });
    $('#pb-logo').addEventListener('change', async () => {
      const f = $('#pb-logo').files[0]; if (!f) return; const out = $('#pb-logo-msg');
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return say(out, 'Format non pris en charge : choisissez un JPG, un PNG ou un WebP.', 'err');
      if (f.size > 5 * 1024 * 1024) return say(out, 'Image trop lourde : 5 Mo maximum.', 'err');
      const im = $('#pb-img'); im.src = URL.createObjectURL(f); im.alt = 'Aperçu du logo'; im.hidden = false; $('#pb-drop-t').hidden = true;
      logoUp = true; logoUrl = ''; say(out, 'Envoi du logo…');
      try { const fd = new FormData(); fd.append('image', f); const d = await api('/upload', { method: 'POST', body: fd }); if (!d.url) throw new Error(); logoUrl = d.url; say(out, 'Logo ajouté. Cliquez dessus pour le changer.', 'ok'); }
      catch (_) { say(out, 'Le logo n’a pas pu être envoyé. Réessayez, ou envoyez la demande sans logo.', 'err'); }
      logoUp = false;
    });
    $('#pb-send').addEventListener('click', async () => {
      const pe = $('#pb-err'), nom = $('#pb-nom').value.trim(), email = $('#pb-email').value.trim();
      pe.textContent = '';
      if (!nom) { pe.textContent = 'Indiquez le nom de votre structure.'; return $('#pb-nom').focus(); }
      if (!MAIL_OK(email)) { pe.textContent = 'Indiquez une adresse e-mail valide pour qu’on puisse vous répondre.'; return $('#pb-email').focus(); }
      if (!$('#pb-consent').checked) { pe.textContent = 'Cochez la case d’accord pour que la mairie puisse publier votre profil.'; return; }
      if (logoUp) { pe.textContent = 'Le logo est encore en cours d’envoi, patientez une seconde.'; return; }
      const btn = $('#pb-send'); btn.disabled = true;
      try {
        await api('/profil/request', { method: 'POST', body: JSON.stringify({ nom, email, courte: $('#pb-courte').value.trim(), desc: $('#pb-desc').value.trim(), ig: $('#pb-ig').value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/?$/, ''), fb: $('#pb-fb').value.trim(), site: $('#pb-site').value.trim(), logoUrl, website: $('#pb-website').value }) });
        $('#pb-form').hidden = true; $('#pb-ok').hidden = false;
      } catch (e) { pe.textContent = e.status === 429 ? 'Trop d’envois en peu de temps. Réessayez dans quelques minutes.' : `L’envoi n’a pas abouti (${e.message}). Réessayez dans un instant.`; }
      btn.disabled = false;
    });
    $('#form-again').addEventListener('click', () => {
      form.reset(); photoUrl = ''; $('#drop-img').hidden = true; $('#drop-empty').hidden = false; $('#drop').classList.remove('filled'); say($('#photo-msg'), '');
      $('#f-periode-f').hidden = true; $$('[data-tarif]').forEach(x => x.setAttribute('aria-pressed', 'false'));
      nlAutre = false; nlSync(); profilReset(); form.hidden = false; $('#code-box').hidden = false; $('#form-done').hidden = true; wizGo(0, false); memberCode = ''; $('#f-code').value = ''; say($('#code-msg'), ''); $('#code-box').classList.remove('done'); { const cr = $('#code-req'); if (cr) cr.hidden = true; } $('#f-titre').focus();
    });
  }

  /* ── Lettre du mois : inscription à la newsletter ── */
  function setupLettre() {
    const form = $('#nl-form'); if (!form) return;
    const input = $('#nl-email'), msg = $('#nl-msg'), btn = $('#nl-send'), bt = btn.querySelector('.glow-t');
    const say = (t, cls) => { msg.textContent = t; msg.className = 'lettre-msg' + (cls ? ' ' + cls : ''); };
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); if (msg.classList.contains('err')) say(''); });
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { input.setAttribute('aria-invalid', 'true'); input.focus(); return say('Vérifiez votre adresse e-mail, elle semble incomplète.', 'err'); }
      btn.disabled = true; bt.textContent = 'Inscription…'; say('');
      try {
        const d = await api('/newsletter', { method: 'POST', body: JSON.stringify({ email, website: $('#nl-website').value, src: location.pathname.includes('/test') ? 'test' : 'site' }) });
        $('#lettre').classList.add('inscrit');
        say(d.nouveau === false ? 'Vous êtes déjà inscrit, à bientôt dans votre boîte mail !' : 'C’est noté ! Un mail de bienvenue vient de partir (pensez à regarder dans les spams).', 'ok');
      } catch (e) {
        say(e.status === 429 ? 'Trop d’essais en peu de temps, réessayez dans quelques minutes.' : e.message, 'err');
      }
      btn.disabled = false; bt.textContent = 'Je m’inscris';
    });
  }

  /* ── Votre avis ── */
  function setupAvis() {
    const stars = $('#stars'); if (!stars) return;
    let note = 0;
    const MOTS = ['Touchez une étoile', 'Pas terrible', 'Bof', 'Pas mal', 'Bien !', 'Génial !'];
    const btns = [1, 2, 3, 4, 5].map(n => {
      const b = el('button', 'star'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.setAttribute('aria-label', `${n} sur 5`); b.tabIndex = n === 1 ? 0 : -1;
      b.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
      b.addEventListener('click', () => set(n));
      b.addEventListener('mouseenter', () => paint(n)); b.addEventListener('mouseleave', () => paint(note));
      b.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') { ev.preventDefault(); set(Math.min(5, n + 1), true); } if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') { ev.preventDefault(); set(Math.max(1, n - 1), true); } });
      stars.appendChild(b); return b;
    });
    const paint = n => { btns.forEach((b, i) => b.classList.toggle('on', i < n)); $('#av-word').textContent = MOTS[n]; };
    function set(n, focus) {
      note = n; paint(n);
      btns.forEach((b, i) => { b.setAttribute('aria-checked', String(i + 1 === n)); b.tabIndex = i + 1 === n ? 0 : -1; });
      if (focus) btns[n - 1].focus();
      $('#av-more').hidden = !n; $('#avis-out').textContent = '';
    }
    $('#avis-send').addEventListener('click', async () => {
      const out = $('#avis-out'), btn = $('#avis-send');
      if (!note) return;
      btn.disabled = true; out.className = 'av-out'; out.textContent = 'Envoi…';
      try {
        await api('/avis', { method: 'POST', body: JSON.stringify({ note, commentaire: $('#avis-txt').value.trim(), page: location.pathname + location.hash }) });
        $('#avis-card').classList.add('merci'); out.className = 'av-out ok'; out.textContent = 'Merci ! Votre avis a bien été transmis à la mairie.';
        $('#avis-txt').value = ''; $('#av-more').hidden = true;
      } catch (err) { out.className = 'av-out err'; out.textContent = err.status === 429 ? 'Vous avez déjà donné votre avis récemment. Merci !' : 'Envoi impossible pour le moment. Réessayez plus tard.'; }
      btn.disabled = false;
    });
  }

  /* ── Avis directement dans la carte de l'accueil : on touche une étoile, un mot si on veut, on envoie ── */
  function setupAvisCard() {
    const form = $('#ac-form'); if (!form) return;
    const box = $('#ac-stars'), more = $('#ac-more'), msg = $('#ac-msg'), btn = $('#ac-send'), q = $('#ac-q');
    const MOTS = ['Comment trouvez-vous laSave ?', 'Pas terrible', 'Peut mieux faire', 'Pas mal', 'Très bien', 'Génial !'];
    let note = 0;
    const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>';
    // Au survol, seules les étoiles changent (changer le texte ferait bouger les étoiles sous le doigt)
    const paint = n => btns.forEach((b, i) => b.classList.toggle('on', i < n));
    const btns = [1, 2, 3, 4, 5].map(n => {
      const b = el('button', 'ac-star'); b.type = 'button'; b.innerHTML = star;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.setAttribute('aria-label', `${n} sur 5`); b.tabIndex = n === 1 ? 0 : -1;
      b.addEventListener('click', () => pick(n));
      b.addEventListener('mouseenter', () => paint(n)); b.addEventListener('mouseleave', () => paint(note));
      b.addEventListener('keydown', ev => { if (/Right|Up/.test(ev.key)) { ev.preventDefault(); pick(Math.min(5, n + 1), true); } if (/Left|Down/.test(ev.key)) { ev.preventDefault(); pick(Math.max(1, n - 1), true); } });
      box.appendChild(b); return b;
    });
    function pick(n, focus) {
      note = n; paint(n); q.textContent = MOTS[n];
      btns.forEach((b, i) => { b.setAttribute('aria-checked', String(i + 1 === n)); b.tabIndex = i + 1 === n ? 0 : -1; });
      more.hidden = false; msg.textContent = ''; msg.className = 'ac-msg';
      if (focus) btns[n - 1].focus();
    }
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); if (!note) return;
      btn.disabled = true; msg.className = 'ac-msg'; msg.textContent = 'Envoi…';
      try {
        await api('/avis', { method: 'POST', body: JSON.stringify({ note, commentaire: $('#ac-txt').value.trim(), page: location.pathname + '#accueil' }) });
        form.classList.add('ac-ok'); more.hidden = true; q.textContent = 'Merci !';
        msg.textContent = 'Votre avis est bien arrivé à la mairie.';
        btns.forEach(b => { b.disabled = true; b.onmouseenter = null; });
        box.replaceWith(box.cloneNode(true)); // étoiles figées sur la note donnée
      } catch (e) {
        msg.className = 'ac-msg err';
        msg.textContent = e.status === 429 ? 'Vous avez déjà donné votre avis récemment. Merci !' : 'Envoi impossible pour le moment, réessayez plus tard.';
      }
      btn.disabled = false;
    });
  }

  /* ── Page « Tout l'agenda » : liste par jour avec filtres ── */
  const AG = { when: 'all', commune: '', cat: '', free: false };
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  const isFree = e => /^\s*(gratuit|entr[ée]e libre|libre)\b/i.test(String(e.Tarif || ''));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const evStart = e => stale(e) ? '' : String(e.Date || '').slice(0, 10);
  const evEnd = e => { const s = evStart(e), f = String(e['Date de fin'] || '').slice(0, 10); return f && f > s ? f : s; };
  function agRange(w) {
    const t = ymd(new Date()), dow = new Date(t + 'T12:00:00').getDay(); // 0 = dimanche
    if (w === 'today') return [t, t];
    if (w === 'week') return [t, addDays(t, 6)];
    if (w === 'month') { const d = new Date(); return [t, ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
    if (w === 'weekend') { const sun = addDays(t, (7 - dow) % 7), fri = addDays(sun, -2); return [fri > t ? fri : t, sun]; }
    return null;
  }
  function agMatch(e, rng) {
    if (AG.commune && e.Commune !== AG.commune) return false;
    if (AG.cat && e['Catégorie'] !== AG.cat) return false;
    if (AG.free && !isFree(e)) return false;
    if (!rng) return true;
    const s = evStart(e); if (!s) return false; // les rendez-vous réguliers sans date n'apparaissent que dans « Tout »
    if (!(s <= rng[1] && evEnd(e) >= rng[0])) return false;
    if (AG.when === 'weekend' && s === evEnd(e) && new Date(s + 'T12:00:00').getDay() === 5 && (parseInt(e.Heure, 10) || 0) < 17) return false; // le vendredi compte à partir de 17 h
    return true;
  }
  function miniLogo(nom, ph) {
    const s = el('span', 'mini-logo'); s.setAttribute('aria-hidden', 'true');
    if (ph) { const i = img(ph); i.draggable = false; s.appendChild(i); } else { s.textContent = initials(nom); s.style.background = tintOf(nom); }
    return s;
  }
  function agItem(e) {
    const li = el('li'), b = el('button', 'ag-item'); b.type = 'button';
    const th = el('span', 'ag-thumb'); th.setAttribute('aria-hidden', 'true'); bg(th, photoOf(e)); b.appendChild(th);
    const m = el('span', 'ag-main');
    const s = evStart(e), en = evEnd(e);
    const regular = isRec(e) || isLong(e) || !s;
    let when;
    if (regular) when = [isRec(e) || isLong(e) ? rhFreq(e) : '', hoursOf(e)].filter(Boolean).join(' · ') || (e['Date de fin'] ? 'Jusqu’au ' + fmt(e['Date de fin'], { day: 'numeric', month: 'long' }) : '');
    else { when = hour(e); if (s && en > s) when += (when ? ' · ' : '') + 'jusqu’au ' + fmt(en, { day: 'numeric', month: 'short' }); }
    if (when) m.appendChild(el('span', 'ag-time', when));
    m.appendChild(tel('b', 'ag-name', e.Titre || 'Événement'));
    const orgN = orgName(e.Organisation);
    if (orgN) { const og = findOrga(orgN), ph = og && attUrl(og.Photo && og.Photo[0]), r = el('span', 'ag-org'); r.appendChild(miniLogo(orgN, ph)); r.appendChild(el('span', 'ag-org-n', orgN)); m.appendChild(r); }
    const meta = [e.Commune, e.Tarif].filter(Boolean).join(' · ');
    if (meta) m.appendChild(el('span', 'ag-meta', meta));
    b.appendChild(m);
    const c = el('span', 'ag-cat', e['Catégorie'] || ''); c.style.setProperty('--c', catOf(e)[0]); if (e['Catégorie']) b.appendChild(c);
    b.addEventListener('click', () => openEvent(e));
    li.appendChild(b); return li;
  }
  function agFill(sel, items, label) {
    sel.replaceChildren(new Option(label, ''));
    items.forEach(([v, n]) => sel.appendChild(new Option(`${v} (${n})`, v)));
  }
  function agSetup() {
    const count = key => { const m = new Map(); UP.forEach(e => { const v = e[key]; if (v) m.set(v, (m.get(v) || 0) + 1); }); return m; };
    agFill($('#ag-commune'), [...count('Commune')].sort((a, b) => a[0].localeCompare(b[0], 'fr')), 'Toutes les communes');
    const cats = count('Catégorie'), order = Object.keys(CATS);
    agFill($('#ag-cat'), [...cats].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99)), 'Toutes les catégories');
    $$('#view-agenda [data-w]').forEach(b => b.addEventListener('click', () => { AG.when = b.dataset.w; renderAgenda(); }));
    $('#ag-commune').addEventListener('change', ev => { AG.commune = ev.target.value; renderAgenda(); });
    $('#ag-cat').addEventListener('change', ev => { AG.cat = ev.target.value; renderAgenda(); });
    $('#ag-free').addEventListener('click', () => { AG.free = !AG.free; renderAgenda(); });
    $('#ag-reset').addEventListener('click', () => { Object.assign(AG, { when: 'all', commune: '', cat: '', free: false }); $('#ag-commune').value = ''; $('#ag-cat').value = ''; renderAgenda(); });
  }
  function renderAgenda() {
    const root = $('#ag-list'); if (!root || !Array.isArray(UP)) return;
    const rng = agRange(AG.when), t = ymd(new Date());
    // Trois familles : les sorties ponctuelles (jour par jour), puis ce qui dure (expos, festivals de plusieurs jours), puis les rendez-vous qui reviennent
    const dated = [], multi = [], reg = [];
    UP.forEach(e => { if (!agMatch(e, rng)) return; (isRec(e) || isLong(e) || !evStart(e) ? reg : evEnd(e) > evStart(e) ? multi : dated).push(e); });
    const k = e => { const s = evStart(e); return s < t ? t : s; };
    dated.sort((a, b) => k(a).localeCompare(k(b)) || (parseInt(a.Heure, 10) || 0) - (parseInt(b.Heure, 10) || 0) || String(a.Titre).localeCompare(String(b.Titre), 'fr'));
    multi.sort((a, b) => evEnd(a).localeCompare(evEnd(b)) || String(a.Titre).localeCompare(String(b.Titre), 'fr'));
    const wd = e => { const i = JOURS.indexOf(rhDay(e)); return i < 0 ? 9 : (i + 6) % 7; }; // lundi d'abord, dimanche en dernier
    const hr = e => { const m = String(e.Heure || '').match(/(\d{1,2})[h:](\d{2})?/); return m ? +m[1] * 60 + (+m[2] || 0) : 9999; };
    reg.sort((a, b) => wd(a) - wd(b) || hr(a) - hr(b) || String(a.Titre).localeCompare(String(b.Titre), 'fr'));
    root.replaceChildren();
    // « big » : les sorties (concerts, spectacles, fêtes…) en grand ; les rendez-vous réguliers (cours, sport, ateliers) restent en lignes compactes
    const section = (heading, list, big, sub, byDay) => {
      const s = el('section', 'ag-day' + (big ? ' ag-big' : ' ag-reg')); s.appendChild(el('h2', 'ag-day-t', heading));
      if (sub) s.appendChild(el('p', 'ag-day-sub', sub));
      if (byDay) { // rendez-vous réguliers : un petit titre par jour de la semaine
        const m = new Map(); list.forEach(e => { const k = rhDay(e) || 'Autres rendez-vous'; (m.get(k) || m.set(k, []).get(k)).push(e); });
        m.forEach((l, k) => { s.appendChild(el('h3', 'ag-wd', k)); const ul = el('ul', 'ag-items'); l.forEach(e => ul.appendChild(agItem(e))); s.appendChild(ul); });
      } else { const ul = el('ul', 'ag-items'); list.forEach(e => ul.appendChild(agItem(e))); s.appendChild(ul); }
      root.appendChild(s);
    };
    const groups = new Map(); dated.forEach(e => { const g = k(e); (groups.get(g) || groups.set(g, []).get(g)).push(e); });
    groups.forEach((list, g) => {
      let hd = cap(fmt(g + 'T12:00:00', { weekday: 'long', day: 'numeric', month: 'long' }));
      if (g === t) hd = 'Aujourd’hui · ' + hd; else if (g === addDays(t, 1)) hd = 'Demain · ' + hd;
      section(hd, list, true);
    });
    if (multi.length) section('Sur plusieurs jours', multi, true);
    if (reg.length) section('Rendez-vous réguliers', reg, false, 'Cours, ateliers et activités à pratiquer toute l’année, classés par jour.', true);
    const n = dated.length + multi.length + reg.length;
    if (!n) {
      const p = el('p', 'ag-empty', 'Rien ne correspond à ces filtres pour le moment. '); const r = el('button', 'ag-reset', 'Tout effacer'); r.type = 'button';
      r.addEventListener('click', () => $('#ag-reset').click()); p.appendChild(r); root.appendChild(p);
    }
    $('#ag-count').textContent = `${n} événement${n > 1 ? 's' : ''}`;
    $$('#view-agenda [data-w]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.w === AG.when)));
    $('#ag-free').setAttribute('aria-pressed', String(AG.free));
    $('#ag-reset').hidden = AG.when === 'all' && !AG.commune && !AG.cat && !AG.free;
    const l = $('#ag-lede'); if (l) l.textContent = `${UP.length} événement${UP.length > 1 ? 's' : ''} à venir dans la vallée de la Save, jour après jour.`;
  }

  /* ── Sondages : questionnaires Google Forms affichés dans le site ── */
  let POLLS = [];
  const isPoll = e => e['Catégorie'] === 'Sondage';
  const pollEnd = e => String(e['Date de fin'] || e.Date || '').slice(0, 10);
  const pollActive = e => { const d = pollEnd(e); return !d || new Date(d + 'T23:59:59') >= new Date(); };
  const pollsOf = o => POLLS.filter(e => { const n = norm(orgName(e.Organisation)); return n && (n === norm(o.Nom) || n.includes(norm(o.Nom))); });
  const pollWhen = e => { const d = pollEnd(e); return d ? 'Jusqu’au ' + fmt(d + 'T12:00:00', { day: 'numeric', month: 'long' }) : ''; };
  const pollLink = e => String(e.Billetterie || '').trim() || ((String(e.Description || '').match(/https:\/\/(?:forms\.gle|docs\.google\.com\/forms)\/[^\s)]+/) || [''])[0]);
  const pollText = e => String(e.Description || '').split('\n').map(l => { if (!/https?:\/\//.test(l)) return l; const r = l.replace(/https?:\/\/\S+/g, '').trim(); return /[:：]$/.test(r) ? null : r; }).filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const embedOf = u => { try { const t = new URL(u); if (t.protocol !== 'https:' || t.hostname !== 'docs.google.com' || !/^\/forms\/d\/e\/[^/]+\/viewform\/?$/.test(t.pathname)) return ''; t.searchParams.set('embedded', 'true'); return t.href; } catch (_) { return ''; } };
  function buildPolls() {
    const root = $('#poll-list'); if (!root) return;
    const list = POLLS.slice().sort((a, b) => (pollEnd(a) || '9999').localeCompare(pollEnd(b) || '9999'));
    root.replaceChildren();
    list.forEach(e => {
      const b = el('button', 'poll-item'); b.type = 'button';
      const m = el('span', 'poll-item-main');
      const when = pollWhen(e); if (when) m.appendChild(el('span', 'poll-item-when', when));
      m.appendChild(tel('b', 'poll-item-t', e.Titre || 'Sondage'));
      const meta = [orgName(e.Organisation), e.Commune].filter(Boolean).join(' · '); if (meta) m.appendChild(el('span', 'poll-item-meta', meta));
      const ex = pollText(e).replace(/\s+/g, ' ').slice(0, 170); if (ex) m.appendChild(el('span', 'poll-item-desc', ex + (pollText(e).length > 170 ? '…' : '')));
      b.appendChild(m);
      b.appendChild(el('span', 'poll-item-go', 'Répondre'));
      b.addEventListener('click', () => openPoll(e, b));
      root.appendChild(b);
    });
    $('#poll-empty').hidden = !!list.length;
    const hs = $('#home-polls'), hl = $('#hpolls-list');
    if (hs && hl) {
      hl.replaceChildren();
      list.forEach(e => {
        const c = el('button', 'hpoll'); c.type = 'button';
        const t = el('span', 'hpoll-main');
        t.appendChild(tel('b', 'hpoll-t', e.Titre || 'Sondage'));
        const meta = [orgName(e.Organisation), pollWhen(e)].filter(Boolean).join(' · '); if (meta) t.appendChild(el('span', 'hpoll-m', meta));
        c.appendChild(t); c.appendChild(el('span', 'hpoll-go', 'Répondre →'));
        c.addEventListener('click', () => openPoll(e, c));
        hl.appendChild(c);
      });
      hs.hidden = !list.length;
    }
  }
  let pollTok = 0;
  function openPoll(e, from) {
    pollTok++; // un chargement encore en cours pour un autre sondage ne doit pas s'afficher ici
    const d = $('#pollsheet'), link = pollLink(e), google = /^https:\/\/(forms\.gle\/|docs\.google\.com\/forms\/)/.test(link);
    $('#poll-org').textContent = orgName(e.Organisation) || e.Commune || 'Sondage';
    title($('#poll-title'), e.Titre || 'Sondage');
    $('#poll-when').textContent = pollWhen(e); $('#poll-when').hidden = !pollWhen(e);
    const desc = pollText(e); $('#poll-desc').textContent = desc; $('#poll-desc').hidden = !desc;
    const ext = $('#poll-ext'), frame = $('#poll-frame'), note = $('#poll-note'), help = $('#poll-help');
    frame.replaceChildren(); note.hidden = !google; help.hidden = !google;
    note.textContent = 'Le questionnaire s’affiche depuis Google Forms. Vos réponses vont directement à l’organisateur : laSave ne les voit pas.';
    const hasLink = /^https:\/\//.test(link);
    if (hasLink) ext.href = link; else ext.removeAttribute('href');
    ext.hidden = !hasLink; ext.classList.toggle('big', !google);
    $('#poll-ext-t').textContent = google ? 'Ouvrir sur Google Forms' : 'Répondre sur le site de l’organisateur';
    $('#poll-acts').hidden = !hasLink;
    if (google) {
      frame.appendChild(el('p', 'poll-loading', 'Chargement du questionnaire…'));
      const tok = ++pollTok;
      (async () => {
        let embed = embedOf(link);
        if (!embed && /^https:\/\/forms\.gle\//.test(link)) { try { embed = (await api('/forms/resolve?u=' + encodeURIComponent(link))).embed || ''; } catch (_) { embed = ''; } }
        if (pollTok === tok) {
          if (!embed) { frame.replaceChildren(); help.textContent = 'Ce questionnaire ne peut pas s’afficher ici.'; note.textContent = 'Utilisez le lien : vos réponses arriveront quand même à l’organisateur.'; return; }
          const f = el('iframe'); f.src = embed; f.title = 'Questionnaire : ' + (e.Titre || 'sondage'); f.referrerPolicy = 'strict-origin-when-cross-origin';
          f.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox');
          frame.replaceChildren(f);
        }
      })();
    }
    openDialog(d);
  }

  /* ── Navigation entre les pages ── */
  const LEGAL = { mentions: 'Mentions légales', confidentialite: 'Confidentialité', cookies: 'Cookies', accessibilite: 'Accessibilité' };
  const HOME_ANCHORS = ['rendez-vous', 'envies', 'organisateurs', 'lettre', 'top', 'contenu'];
  let pendingEvent = null;
  /* ── Page « Les organisateurs par village » ── */
  function communeOf(o) {
    if (o.Commune) return String(o.Commune);
    const n = norm(o.Nom), m = new Map();
    (ALL || []).forEach(e => { const x = norm(orgName(e.Organisation)); if (x && e.Commune && (x === n || x.includes(n))) m.set(e.Commune, (m.get(e.Commune) || 0) + 1); });
    return [...m].sort((p, q) => q[1] - p[1])[0]?.[0] || '';
  }
  /* Mosaïque sans trous : 3 colonnes, les grandes cartes couvrent 2 colonnes et les petites comblent les vides à côté */
  function packSt(ul) {
    const lis = [...ul.children], W = ul.clientWidth, cp = W < 600, g = cp ? 10 : 14, cols = W >= 760 ? 3 : 2; // deux colonnes au minimum, cartes compactes sur mobile
    if (!W) return;
    ul.classList.toggle('w3', cols === 3); ul.classList.toggle('cp', cp);
    ul.classList.add('packed');
    const cw = (W - g * (cols - 1)) / cols, span = l => l.classList.contains('st-wide') ? 2 : 1;
    lis.forEach(l => { l.style.width = (span(l) === 2 ? cw * 2 + g : cw) + 'px'; l.firstElementChild.style.minHeight = ''; });
    const h = lis.map(l => l.offsetHeight), H = Array(cols).fill(0), last = Array(cols).fill(-1), todo = lis.map((_, i) => i);
    const put = (i, c) => { const n = span(lis[i]), top = Math.max(...H.slice(c, c + n)); lis[i].style.left = c * (cw + g) + 'px'; lis[i].style.top = top + 'px'; for (let k = 0; k < n; k++) { H[c + k] = top + h[i] + g; last[c + k] = n === 1 ? i : -1; } };
    while (todo.length) {
      const i = todo.shift();
      if (span(lis[i]) === 1) { put(i, H.indexOf(Math.min(...H))); continue; }
      let best = 0, bs = Infinity; for (let c = 0; c <= cols - 2; c++) { const sc = Math.max(H[c], H[c + 1]) * 10 + Math.abs(H[c] - H[c + 1]); if (sc < bs) { bs = sc; best = c; } }
      { // tant que les deux colonnes ne sont pas presque à niveau, on pose d'abord des petites cartes
        const gp = Math.abs(H[best] - H[best + 1]), j = todo.findIndex(k => span(lis[k]) === 1);
        if (gp > 40 && j >= 0) { const k = todo.splice(j, 1)[0]; put(k, H.indexOf(Math.min(...H))); todo.unshift(i); continue; }
      }
      const s = H[best] < H[best + 1] ? best : best + 1; // colonne la plus basse : on y glisse des petites cartes avant la grande
      for (let j = 0; j < todo.length; j++) { const k = todo[j]; if (span(lis[k]) === 1 && H[s] + h[k] <= Math.max(H[best], H[best + 1]) + 40) { put(k, s); todo.splice(j, 1); j = -1; } }
      const gap = Math.max(H[best], H[best + 1]) - H[s]; // vide restant : on étire la carte du dessus plutôt que de le laisser
      if (gap > 0 && last[s] >= 0) { const q = last[s]; h[q] += gap; lis[q].firstElementChild.style.minHeight = h[q] - 0 + 'px'; H[s] += gap; }
      put(i, best);
    }
    ul.style.height = Math.max(...H) - g + 'px';
  }
  const rzSt = 'ResizeObserver' in window ? new ResizeObserver(es => { cancelAnimationFrame(rzSt._f); rzSt._f = requestAnimationFrame(() => $$('.st-grid').forEach(packSt)); }) : null;
  function renderStructures() {
    const root = $('#st-list'); if (!root) return;
    let smallN = 0, bigN = 0;
    const by = new Map();
    const lbl = new Map(); // un village écrit de plusieurs façons (tirets, majuscules) ne forme qu'un groupe
    ORGAS.filter(o => o.Nom).forEach(o => { const c = communeOf(o) || 'Autres communes', k = norm(c); if (!lbl.has(k) || (c.includes('-') && !lbl.get(k).includes('-'))) lbl.set(k, c); (by.get(k) || by.set(k, []).get(k)).push(o); });
    [...by.keys()].forEach(k => { by.set(lbl.get(k), by.get(k)); by.delete(k); });
    const keys = [...by.keys()].sort((p, q) => (p === 'Autres communes') - (q === 'Autres communes') || by.get(q).length - by.get(p).length || p.localeCompare(q, 'fr')); // les villages les plus fournis d'abord
    root.replaceChildren();
    keys.forEach(c => {
      const s = el('section', 'st-vil'), list = by.get(c).sort((p, q) => p.Nom.localeCompare(q.Nom, 'fr'));
      s.appendChild(el('h2', 'st-vil-t', c)); s.appendChild(el('span', 'st-vil-n', `${list.length} structure${list.length > 1 ? 's' : ''}`));
      const ul = el('ul', 'st-grid');
      const PAL = ['#6b9bf5', '#e9573a', '#c48ac9', '#f4b32a', '#9aa63f', '#d98c80', '#efe3cd'];
      { // alterne grandes cartes (avec événements) et petites pour varier la mosaïque
        const big = list.filter(o => eventsOf(o).length).sort((p, q) => eventsOf(q).length - eventsOf(p).length), small = list.filter(o => !eventsOf(o).length), mix = [];
        while (big.length || small.length) { if (big.length) mix.push(big.shift()); for (let i = 0; i < 2 && small.length; i++) mix.push(small.shift()); }
        list.splice(0, list.length, ...mix);
      }
      list.forEach(o => {
        const reg = e => isRec(e) || isLong(e) || !evStart(e), evs = eventsOf(o).sort((p, q) => reg(p) - reg(q) || (evStart(p) || '9').localeCompare(evStart(q) || '9')), n = evs.length;
        const li = el('li', n ? 'st-wide ' + (bigN++ % 2 ? 'st-wR' : 'st-wL') : ''), card = el('div', 'st-card');
        card.style.setProperty('--c', PAL[[...o.Nom].reduce((x, ch) => x + ch.charCodeAt(0), 0) % PAL.length]);
        const ph = attUrl(o.Photo && o.Photo[0]), fig = el('button', 'st-fig'); fig.type = 'button'; fig.setAttribute('aria-label', `${o.Nom}, voir le profil`);
        if (ph) { fig.style.setProperty('--img', `url("${ph}")`); const im = img(ph); im.draggable = false; fig.appendChild(im); const fit = () => { if (im.naturalWidth && im.naturalHeight) fig.style.aspectRatio = String(Math.min(2, Math.max(0.7, im.naturalWidth / im.naturalHeight)).toFixed(3)); }; im.complete ? fit() : im.addEventListener('load', fit); } // la zone prend la forme du logo else fig.appendChild(el('span', 'st-ini', initials(o.Nom)));
        fig.addEventListener('click', () => openProfile(o, fig)); card.appendChild(fig);
        const t = el('div', 'st-txt'), nm = el('button', 'st-nom'); nm.type = 'button'; nm.textContent = o.Nom; nm.addEventListener('click', () => openProfile(o, nm)); t.appendChild(nm);
        const d = o['Description courte']; if (d) t.appendChild(el('span', 'st-desc', d));
        if (n) {
          const ue = el('ul', 'st-evs');
          evs.slice(0, 3).forEach(e => {
            const w = !reg(e) ? cap(fmt(evStart(e) + 'T12:00:00', { weekday: 'short', day: 'numeric', month: 'short' })) : (rhFreq(e) || 'Régulier');
            const x = el('li'), bt = el('button', 'st-ev-b'); bt.type = 'button'; bt.appendChild(el('span', 'st-ev-d', w)); bt.appendChild(tel('b', 'st-ev-t', e.Titre || 'Événement'));
            bt.addEventListener('click', () => openEvent(e)); x.appendChild(bt); ue.appendChild(x);
          });
          t.appendChild(ue);
        }
        const foot = el('span', 'st-foot'), pill = el('span', 'st-pill', n ? (n > 3 ? `+ ${n - 3} autre${n - 3 > 1 ? 's' : ''} · ${n} à venir` : `${n} à venir`) : String(o['Thème'] || '').trim().slice(0, 28) || 'Profil'), pl = el('button', 'st-plus', '+');
        pl.type = 'button'; pl.setAttribute('aria-label', `Profil de ${o.Nom}`); pl.addEventListener('click', () => openProfile(o, pl));
        const th = String(o['Thème'] || '').trim().slice(0, 28), pills = el('span', 'st-pills');
        if (n && th) pills.appendChild(el('span', 'st-pill st-theme', th)); // avec des événements : le thème s'ajoute à la pastille « à venir »
        pills.appendChild(pill); foot.appendChild(pills); foot.appendChild(pl); t.appendChild(foot); card.appendChild(t); li.appendChild(card); ul.appendChild(li);
        if (!n) card.classList.add('r' + (smallN++ % 3)); // formats variés : portrait, carré, paysage
        if ('ResizeObserver' in window) rzSt.observe(card);
      });
      s.appendChild(ul); root.appendChild(s); if ('ResizeObserver' in window) rzSt.observe(ul);
    });
    if (!keys.length) root.appendChild(el('p', 'ag-empty', 'Aucune structure pour le moment.'));
  }
  function route() {
    let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (_) {} // une adresse tronquée (…%) ne doit pas bloquer tout le site
    let view = 'home';
    if (h === 'partager' || h === 'proposer') view = 'partager';
    else if (h === 'agenda') view = 'agenda';
    else if (h === 'structures') view = 'structures';
    else if (h === 'sondages') view = 'sondages';
    else if (LEGAL[h]) view = 'legal';
    const was = $$('.view').find(v => !v.hidden);
    $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + view; });
    $$('[data-nav]').forEach(a => { if (a.dataset.nav === view && view !== 'home') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    top.classList.toggle('on-page', view !== 'home' || MQ_MOB.matches);
    if (openDlg) closeDialog();
    if (view === 'legal') {
      Object.keys(LEGAL).forEach(k => { $('#tab-' + k).hidden = k !== h; const a = $(`[data-tab="${k}"]`); if (k === h) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      $('#legal-title').textContent = LEGAL[h];
      document.title = `${LEGAL[h]} · laSave`;
    } else if (view === 'agenda') document.title = 'Tout l’agenda · laSave';
    else if (view === 'structures') document.title = 'Les organisateurs par village · laSave';
    else if (view === 'sondages') document.title = 'Les sondages · laSave';
    else if (view === 'partager') document.title = 'Proposer un événement · laSave';
    else document.title = 'laSave · Agenda de la Save';
    const changed = was && was.id !== 'view-' + view;
    if (view === 'agenda') renderAgenda();
    if (view === 'structures') renderStructures();
    if (view === 'home') {
      flowRender(); fitAll();
      const m = h.match(/^event-(rec\w+)$/);
      const pl = m && POLLS.find(x => x.id === m[1]);
      if (pl) { location.replace('#sondages'); setTimeout(() => openPoll(pl), 80); }
      else if (m) { const e = ALL.find(x => x.id === m[1]); if (e) openEvent(e); else pendingEvent = m[1]; }
      else if (h && HOME_ANCHORS.includes(h)) { const t = document.getElementById(h); if (t) requestAnimationFrame(() => t.scrollIntoView({ behavior: changed || reduce ? 'auto' : 'smooth' })); }
      else if (changed || !h) window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (changed) $('#contenu').focus({ preventScroll: true });
      fitAll();
    }
    onScroll();
  }
  window.addEventListener('hashchange', route);
  $('.top-logo').addEventListener('click', ev => { if (!location.hash || location.hash === '#') { ev.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } });

  /* ── Interrupteur des animations (pied de page) ── */
  function bindMotion() {
    const b = $('#motion');
    const paint = () => { b.textContent = motion.still ? 'Animations : désactivées' : 'Animations : activées'; b.setAttribute('aria-pressed', String(motion.still)); document.documentElement.classList.toggle('still', motion.still); };
    b.addEventListener('click', () => {
      motion.still = !motion.still;
      try { localStorage.setItem('lasave_motion', motion.still ? 'off' : 'on'); } catch (_) {}
      motion.subs.forEach(fn => fn(motion.still)); paint();
    });
    paint();
  }

  /* ── Ouverture du site pendant le chargement ── */
  const intro = $('#intro'), introT0 = performance.now();
  let introDone = false;
  function endIntro() {
    if (introDone || !intro) return; introDone = true;
    const quick = motion.still || reduce;
    const wait = quick ? 0 : Math.max(0, 1300 - (performance.now() - introT0));
    setTimeout(() => {
      intro.classList.add('done');
      setTimeout(() => {
        if (goLettre && $('#view-home').hidden === false) $('#lettre').scrollIntoView({ behavior: 'instant' });
        else if ($('#view-home').hidden === false && !/^#event-/.test(location.hash) && !HOME_ANCHORS.includes(location.hash.slice(1))) window.scrollTo({ top: 0, behavior: 'instant' });
        intro.classList.add('out'); document.body.classList.remove('intro-on');
        setTimeout(() => intro.remove(), quick ? 350 : 1300);
      }, quick ? 0 : 380);
    }, wait);
  }
  setTimeout(endIntro, 4500); // au pire, on n'attend pas plus

  /* ── Menu : trois traits en haut à droite, la liste complète s'ouvre en grand ── */
  (function menu() {
    const btn = $('#burger'), box = $('#menu'); if (!btn || !box) return;
    const links = [...box.querySelectorAll('.menu-nav a')];
    const setOpen = on => {
      if (on === !box.hidden) return;
      if (on && openDlg) closeDialog();
      box.hidden = !on; document.body.classList.toggle('locked', on); document.body.classList.toggle('menu-open', on);
      btn.setAttribute('aria-expanded', String(on)); btn.setAttribute('aria-label', on ? 'Fermer le menu' : 'Ouvrir le menu');
      requestAnimationFrame(() => box.classList.toggle('in', on));
      if (on) links[0].focus({ preventScroll: true }); else btn.focus({ preventScroll: true });
    };
    btn.addEventListener('click', () => setOpen(box.hidden));
    box.addEventListener('click', ev => {
      if (ev.target.closest('[data-menu-close]')) return setOpen(false);
      const a = ev.target.closest('a'); if (!a) return;
      const same = a.getAttribute('href') === location.hash; setOpen(false);
      if (same) { const t = document.getElementById(a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !box.hidden) { ev.stopPropagation(); setOpen(false); } }, true);
    window.addEventListener('hashchange', () => { if (!box.hidden) setOpen(false); });
    // (re)ouverture d'une fiche : on referme le menu
    window.addEventListener('resize', () => { if (!box.hidden && window.innerHeight < 300) setOpen(false); });
  })();

  /* ── Barre du haut : la section visible est soulignée ── */
  (function spy() {
    const links = $$('[data-spy]'); if (!links.length || !('IntersectionObserver' in window)) return;
    const seen = new Map();
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => seen.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0));
      let best = null, max = 0; seen.forEach((r, id) => { if (r > max) { max = r; best = id; } });
      links.forEach(a => { if (a.dataset.spy === best && max > 0) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }, { threshold: [0, .15, .3, .5], rootMargin: '-30% 0px -40% 0px' });
    links.forEach(a => { const t = document.getElementById(a.dataset.spy); if (t) io.observe(t); });
  })();


  /* ── Apparition douce des sections au défilement (ordinateur) ──
     Les éléments ne sont masqués que par la feuille de style, sur grand écran et si les animations sont permises ;
     chaque groupe se révèle quand il entre dans l'écran, puis les classes sont retirées (le style normal reprend). */
  function setupReveal() {
    if (reduce || !('IntersectionObserver' in window)) return;
    // kind : '' (monte en fondu), fade (fondu seul), wipe (balayage de gauche à droite), pop (petit grossissement), zoom (monte en grossissant)
    const mark = (n, delay, kind) => { if (!n) return null; n.classList.add('rv'); if (kind) n.classList.add('rv-' + kind); n.style.setProperty('--d', delay + 's'); return n; };
    const groups = [];
    const add = (trigger, items) => { items = items.filter(Boolean); if (trigger && items.length) groups.push({ trigger, items }); };
    add($('#rendez-vous'), [mark($('#flow-title'), 0), mark($('#qpick'), .18, 'fade'), mark($('#flow-stage'), .3, 'fade'), mark($('.flow-ctrl'), .5, 'fade'), mark($('.epi'), .9, 'wipe')]);
    $$('#rows .row-sec').forEach(sec => add(sec, [
      mark(sec.querySelector('.row-block'), 0, 'wipe'), mark(sec.querySelector('.row-title'), .28), mark(sec.querySelector('.stamp'), .6, 'pop'),
      ...[...sec.querySelectorAll('.track > *')].slice(0, 6).map((c, i) => mark(c, .4 + i * .09, 'zoom'))]));
    add($('#organisateurs'), [mark($('#orgs-title'), 0), mark($('#orgs-row'), .2, 'zoom'), mark($('.orgs-ctrl'), .5, 'fade')]);
    // la section lettre / avis / proposer (bento) apparaît sans animation
    add($('#avis-line'), [mark($('#avis-line'), 0, 'fade')]);
    add($('.foot'), [mark($('.foot'), 0, 'fade')]);
    groups.forEach(g => { g.wait = Math.max(...g.items.map(n => parseFloat(n.style.getPropertyValue('--d')) || 0)); });
    const clean = g => g.items.forEach(n => { [...n.classList].filter(c => c === 'in' || c.startsWith('rv')).forEach(c => n.classList.remove(c)); });
    const reveal = (g, anim) => {
      io.unobserve(g.trigger);
      if (anim) { g.items.forEach(n => n.classList.add('in')); setTimeout(() => clean(g), g.wait * 1000 + 2000); } else clean(g);
    };
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      const g = groups.find(x => x.trigger === en.target); if (!g) return;
      if (en.isIntersecting) reveal(g, true);
      else if (en.boundingClientRect.top < 0) reveal(g, false); // déjà dépassé (lien direct plus bas) : on l'affiche sans effet
    }), { rootMargin: '0px 0px -20% 0px' });
    groups.forEach(g => io.observe(g.trigger));
    // un saut de page (lien direct, « Newsletter » dans le menu) peut dépasser des sections sans qu'elles aient été vues : on les affiche sans effet
    let raf = 0;
    const sweep = () => { raf = 0; groups.filter(g => g.items.some(n => n.classList.contains('rv') && !n.classList.contains('in'))).forEach(g => { if (g.trigger.getBoundingClientRect().bottom < 0) reveal(g, false); }); };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(sweep); }, { passive: true });
    document.documentElement.classList.add('rv-on');
  }

  /* ── Démarrage : toujours ouvrir sur « À la une » ── */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (_) {}
  const goLettre = location.hash === '#lettre'; // lien direct vers l'inscription à la lettre (depuis un mail, une affiche…)
  { const h0 = location.hash.slice(1); if (HOME_ANCHORS.includes(h0)) history.replaceState(null, '', location.pathname + location.search); }
  window.scrollTo({ top: 0, behavior: 'instant' });
  setupForm();
  setupAvis();
  setupAvisCard();
  setupLettre();
  bindMotion();
  { const sk = $('.skip'); if (sk) sk.addEventListener('click', ev => { ev.preventDefault(); $('#contenu').focus(); }); } // « Aller au contenu » ne doit pas changer de page
  route();
  (async () => {
    let loadErr = false;
    try { ALL = await api('/events'); } catch (e) { console.warn('events', e); loadErr = true; }
    if (!Array.isArray(ALL)) { ALL = []; loadErr = true; }
    POLLS = ALL.filter(e => isPoll(e) && pollActive(e)); ALL = ALL.filter(e => !isPoll(e)); // les sondages ont leur page : ils n'apparaissent pas dans l'agenda
    // « Agenda mis à jour le … » : signe de fraîcheur dans le pied de page
    api('/health').then(d => {
      const t = d && d.copie && new Date(d.copie), n = $('#foot-maj');
      if (!n || !t || isNaN(t)) return;
      n.textContent = ' · Agenda mis à jour le ' + t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
      n.hidden = false;
    }).catch(() => {});
    try { ORGAS = await api('/orgas'); } catch (e) { console.warn('orgas', e); }
    if (!Array.isArray(ORGAS)) ORGAS = [];
    UP = ALL.filter(isActive).sort((a, b) => sortKey(a) - sortKey(b));
    buildHero(UP);
    try { buildMobileFeed(UP); } catch (err) { console.warn('accueil mobile', err); const w = $('#mfeed') || $('#rendez-vous.mfeed'); if (w) { w.hidden = true; w.classList.remove('on'); } } // si le fil mobile plante, le reste du site se charge quand même
    buildFlow(UP);
    if (loadErr) { const st = $('#flow-stage'); st.textContent = ''; st.appendChild(el('p', 'empty', 'Impossible de charger l’agenda pour le moment. Vérifiez votre connexion puis rechargez la page.')); const fc = $('.flow-ctrl'); if (fc) fc.hidden = true; }
    buildRows(UP);
    buildOrgs(ORGAS);
    agSetup(); renderAgenda(); renderStructures(); buildPolls();
    // vrais chiffres dans les titres de section
    { const n = UP.length, o = (ORGAS || []).length, ka = $('#kick-agenda'), ko = $('#kick-orgs');
      if (ka && n >= 3) ka.textContent = `${n} événements à venir dans la vallée`;
      if (ko && o >= 3) ko.textContent = `${o} associations et organisateurs`; }
    fitAll();
    setupReveal();
    endIntro();
    if (pendingEvent && POLLS.some(x => x.id === pendingEvent)) { const pl = POLLS.find(x => x.id === pendingEvent); pendingEvent = null; location.replace('#sondages'); setTimeout(() => openPoll(pl), 80); }
    if (pendingEvent) { const e = ALL.find(x => x.id === pendingEvent); pendingEvent = null; if (e && !$('#view-home').hidden) openEvent(e); }
  })();
})();
