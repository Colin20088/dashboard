// =====================================================================
// Scalpyx Agency : dashboard clippeurs (une seule page)
// Connexion : clippeur (pseudo Discord + code) ou équipe (mot de passe).
// Toutes les écritures passent par les fonctions protégées de Supabase.
// =====================================================================
(() => {
  'use strict';
  const C = window.SCALPYX_CONFIG, D = window.SCALPYX_DEMO, DICO = window.SCALPYX_I18N;
  const { esc, ajouterJours, alea, arrondi2 } = window.U;
  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);

  const S = {
    lang: localStorage.getItem('sx_lang') === 'en' ? 'en' : 'fr',
    mode: null, demo: false, auth: null, espace: null,
    vue: null, sous: 'business', ongletConnexion: 'clippeur', erreurConnexion: '',
    semaineBonus: D.LUNDI, semaineReg: D.LUNDI, recherche: '', fiche: null, voirEspace: null,
    metrique: 'ca', filtreReview: 'a_traiter', contact: { q: '', equipe: '', plateforme: '' },
    presence: null, roues: {}, gagnants: [],
    local: { review: {}, support: {}, parrainage: {}, contacts: {} },
  };

  // ---------- Langue et formats ----------
  const t = (k, v = {}) => {
    const s = (DICO[S.lang] && DICO[S.lang][k]) ?? DICO.fr[k] ?? k;
    return s.replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
  };
  const loc = () => (S.lang === 'fr' ? 'fr-FR' : 'en-GB');
  const n = x => new Intl.NumberFormat(loc()).format(Math.round(x || 0));
  const compact = x => new Intl.NumberFormat(loc(), { notation: 'compact', maximumFractionDigits: 1 }).format(x || 0);
  const eur = x => new Intl.NumberFormat(loc(), { style: 'currency', currency: 'EUR' }).format(x || 0);
  const pct = x => new Intl.NumberFormat(loc(), { style: 'percent', maximumFractionDigits: 2 }).format(x || 0);
  const jourCourt = iso => new Intl.DateTimeFormat(loc(), { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
  const dateMoy = iso => new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
  const heure = ts => new Intl.DateTimeFormat(loc(), { dateStyle: 'medium', timeStyle: 'short', timeZone: C.fuseau }).format(new Date(ts));
  const sommeTI = x => (x.tiktok || 0) + (x.instagram || 0);
  const PL = { tiktok: 'TikTok', instagram: 'Instagram', snapchat: 'Snapchat', youtube: 'YouTube' };
  const plat = p => `<span class="plat plat-${esc(p)}"><i></i>${esc(PL[p] || p)}</span>`;
  const pastille = nomEquipe => {
    const e = D.equipes.find(x => x.nom === nomEquipe);
    return e ? `<i class="pastille" style="background:${esc(e.couleur)}"></i>` : '';
  };

  // ---------- Supabase (clé publique, fonctions protégées uniquement) ----------
  async function rpc(fn, args) {
    try {
      const r = await fetch(`${C.supabaseUrl}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { apikey: C.supabaseCle, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) return { ok: false, erreur: (j && j.message) || t('err_reseau') };
      return j || { ok: false, erreur: t('err_reseau') };
    } catch {
      return { ok: false, erreur: t('err_reseau') };
    }
  }

  // ---------- Petits messages ----------
  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  // =====================================================================
  // Démarrage et connexion
  // =====================================================================
  async function demarrer() {
    if (params.has('demo')) {
      S.demo = true;
      S.mode = params.get('demo') === 'equipe' ? 'equipe' : 'clippeur';
      S.auth = { pseudo: 'ex_nova', qui: 'demo' };
      return afficher();
    }
    const e = lireJSON(sessionStorage, 'sx_equipe');
    if (e) { S.mode = 'equipe'; S.auth = e; return afficher(); }
    const c = lireJSON(localStorage, 'sx_clippeur');
    if (c) { S.mode = 'clippeur'; S.auth = c; return chargerClippeur(); }
    ecranConnexion();
  }

  function lireJSON(store, cle) {
    try { return JSON.parse(store.getItem(cle) || 'null'); } catch { return null; }
  }

  async function chargerClippeur() {
    app.innerHTML = `<div class="chargement">${t('chargement')}</div>`;
    const r = await rpc('clippeur_espace', { p_pseudo: S.auth.pseudo, p_code: S.auth.code });
    if (!r.ok) {
      localStorage.removeItem('sx_clippeur');
      S.mode = null; S.auth = null;
      S.erreurConnexion = r.erreur;
      return ecranConnexion();
    }
    S.espace = r;
    afficher();
  }

  function ecranConnexion() {
    document.documentElement.lang = S.lang;
    const c = S.ongletConnexion === 'clippeur';
    app.innerHTML = `
      <div class="connexion">
        <div class="connexion-haut">
          <div class="marque grand"><span class="logo">S</span><span>${esc(C.nom)}</span></div>
          <button class="btn-lang" data-action="langue">${S.lang === 'fr' ? 'EN' : 'FR'}</button>
        </div>
        <h1>${t('connexion_titre')}</h1>
        <div class="segment" role="tablist">
          <button role="tab" aria-selected="${c}" class="${c ? 'actif' : ''}" data-action="onglet" data-onglet="clippeur">👤 ${t('clippeur')}</button>
          <button role="tab" aria-selected="${!c}" class="${!c ? 'actif' : ''}" data-action="onglet" data-onglet="equipe">🛠️ ${t('equipe_gestion')}</button>
        </div>
        ${c ? `
        <form class="form" data-form="connexion-clippeur">
          <label>${t('pseudo_discord')}<input name="pseudo" autocomplete="username" required autocapitalize="off" spellcheck="false"></label>
          <label>${t('code_perso')}<input name="code" type="password" autocomplete="current-password" required minlength="6"></label>
          <button class="btn btn-plein">${t('se_connecter')}</button>
          <p class="aide">${t('aide_code')}</p>
        </form>` : `
        <form class="form" data-form="connexion-equipe">
          <label>${t('ton_prenom')}<input name="qui" required maxlength="40" autocomplete="nickname"></label>
          <label>${t('mdp_equipe')}<input name="mdp" type="password" autocomplete="current-password" required></label>
          <button class="btn btn-plein">${t('se_connecter')}</button>
          <p class="aide">${t('aide_equipe')}</p>
        </form>`}
        ${S.erreurConnexion ? `<p class="erreur" role="alert">${esc(S.erreurConnexion)}</p>` : ''}
      </div>`;
  }

  async function connexionClippeur(f) {
    const pseudo = f.pseudo.value.trim(), code = f.code.value;
    f.querySelector('button').disabled = true;
    const r = await rpc('clippeur_espace', { p_pseudo: pseudo, p_code: code });
    if (!r.ok) { S.erreurConnexion = r.erreur; return ecranConnexion(); }
    S.erreurConnexion = '';
    S.mode = 'clippeur'; S.auth = { pseudo, code }; S.espace = r;
    localStorage.setItem('sx_clippeur', JSON.stringify(S.auth));
    afficher();
  }

  async function connexionEquipe(f) {
    const qui = f.qui.value.trim(), mdp = f.mdp.value;
    f.querySelector('button').disabled = true;
    const r = await rpc('equipe_connexion', { p_mdp: mdp });
    if (!r.ok) { S.erreurConnexion = r.erreur; return ecranConnexion(); }
    S.erreurConnexion = '';
    S.mode = 'equipe'; S.auth = { qui, mdp };
    sessionStorage.setItem('sx_equipe', JSON.stringify(S.auth)); // effacé à la fermeture de l'onglet
    afficher();
  }

  function deconnexion() {
    localStorage.removeItem('sx_clippeur');
    sessionStorage.removeItem('sx_equipe');
    if (S.demo) { location.href = location.pathname; return; }
    Object.assign(S, { mode: null, auth: null, espace: null, vue: null, voirEspace: null, fiche: null });
    ecranConnexion();
  }

  // =====================================================================
  // Coquille : en-tête, navigation, pied
  // =====================================================================
  const VUES = {
    clippeur: ['moi', 'equipe', 'parrainage'],
    equipe: ['equipe', 'gestion', 'bonus', 'parrainage', 'contact'],
  };
  const ICONES = { moi: '👤', equipe: '👥', gestion: '🛠️', bonus: '💰', parrainage: '🤝', contact: '☎️' };

  function derniereMaj() {
    if (S.demo) return t('exemple');
    const ts = S.espace?.derniere_actualisation;
    return ts ? heure(ts) : t('aucune_publication');
  }

  function bandeau() {
    if (S.demo) return `<div class="bandeau" role="note">🧪 ${t('bandeau_demo')}</div>`;
    if (S.mode === 'equipe') return `<div class="bandeau" role="note">🧪 ${t('bandeau_equipe')}</div>`;
    if (!S.espace?.chiffres) return `<div class="bandeau" role="note">🧪 ${t('bandeau_clippeur')}</div>`;
    return '';
  }

  function afficher() {
    const vues = VUES[S.mode];
    if (!vues.includes(S.vue)) S.vue = vues[0];
    document.documentElement.lang = S.lang;
    app.innerHTML = `
      <header class="haut">
        <div class="marque"><span class="logo">S</span><span>${esc(C.nom)}</span></div>
        <div class="haut-actions">
          <button class="btn-lang" data-action="langue" aria-label="Language">${S.lang === 'fr' ? 'EN' : 'FR'}</button>
          <button class="btn-lien" data-action="deconnexion">${t('deconnexion')}</button>
        </div>
      </header>
      ${bandeau()}
      <nav class="nav" aria-label="Menu">
        ${vues.map(v => `<button class="nav-btn ${v === S.vue ? 'actif' : ''}" data-vue="${v}" ${v === S.vue ? 'aria-current="page"' : ''}>
          <span class="nav-ico" aria-hidden="true">${ICONES[v]}</span><span>${t('nav_' + v)}</span></button>`).join('')}
      </nav>
      <main class="contenu" id="contenu">${rendreVue()}</main>
      <footer class="pied">🕒 ${t('maj')} : <strong>${derniereMaj()}</strong></footer>`;
  }

  function rendreVue() {
    switch (S.vue) {
      case 'moi': return vueMoi(donneesMoi());
      case 'equipe': return vueEquipe();
      case 'gestion': return vueGestion();
      case 'bonus': return vueBonus();
      case 'parrainage': return vueParrainage();
      case 'contact': return vueContact();
      default: return '';
    }
  }

  const titre = (ico, txt, extra = '') => `<h2 class="titre"><span aria-hidden="true">${ico}</span> ${txt}${extra}</h2>`;
  const vide = txt => `<p class="vide">${txt}</p>`;

  // =====================================================================
  // 👤 MOI
  // =====================================================================
  function donneesMoi() {
    if (S.voirEspace) return D.fiche(S.voirEspace);
    if (!S.demo && S.espace?.chiffres) return S.espace.chiffres;
    const f = D.fiche('ex_nova');
    if (!S.demo && S.espace) {
      f.pseudo = S.espace.pseudo;
      f.comptes = (S.espace.comptes || []).filter(c => !c.retire_le);
    }
    return f;
  }

  function vueMoi(m) {
    return `
      ${S.voirEspace ? `<button class="btn-lien retour" data-action="fermer-espace">← ${t('retour_gestion')}</button>` : ''}
      <section class="salut">
        <h1>${t('salut', { pseudo: esc(m.pseudo) })}</h1>
        <div class="badges">
          <span class="badge badge-grade">🏅 ${esc(m.grade?.nom || '—')}${m.grade?.pct ? ` · +${m.grade.pct} %` : ''}</span>
          ${m.equipe ? `<span class="badge">${pastille(m.equipe)}${esc(m.equipe)}</span>` : ''}
        </div>
        <p class="maj-gros">🕒 ${t('maj')} : <strong>${derniereMaj()}</strong></p>
      </section>
      <section class="tuiles">
        ${tuile(t('aujourdhui'), m.aujourdhui)}
        ${tuile(t('hier'), m.hier, m.hier?.semaine_precedente ? t('hier_sem_prec') : '')}
        ${tuile(t('cette_semaine'), m.semaine, t('lundi_dimanche'), true)}
      </section>
      <section class="carte">${titre('💶', t('gains_semaine'))}${blocGains(m.gains)}</section>
      <section class="carte">${titre('📅', t('regularite'))}${blocRegularite(m.jours)}</section>
      <section class="carte">${titre('📊', t('vues_par_jour'))}${graphBarres(m.jours)}</section>
      <section class="carte">${titre('🎯', t('objectifs'))}${(m.objectifs || []).map(objectif).join('') || vide('—')}</section>
      <section class="carte">${titre('🔥', t('meilleures_videos'))}${listeVideos(m.top_videos || [])}</section>
      ${S.voirEspace ? '' : blocBonusEquipe()}
      <section class="carte">${titre('🔗', t('mes_comptes'))}${listeComptes(m.comptes || [])}</section>
      ${S.voirEspace ? '' : formDemande() + mesDemandes()}`;
  }

  function tuile(label, v = {}, note = '', principale = false) {
    return `<div class="tuile ${principale ? 'tuile-principale' : ''}">
      <div class="tuile-label">${label}</div>
      <div class="tuile-chiffre">${compact(sommeTI(v))}</div>
      <div class="tuile-detail">${plat('tiktok')} <b>${compact(v.tiktok)}</b> ${plat('instagram')} <b>${compact(v.instagram)}</b></div>
      ${v.anciennes ? `<div class="tuile-note">${t('dont_anciennes', { n: compact(v.anciennes) })}</div>` : ''}
      ${note ? `<div class="tuile-note">${note}</div>` : ''}
    </div>`;
  }

  function libelleBonus(l) {
    if (l.type === 'manuel') return `${t('bonus_manuel')} : <em>${esc(l.explication)}</em>`;
    return `${t('bonus_' + l.type)}${l.detail ? ` <span class="gris">(${esc(l.detail)})</span>` : ''}${l.provisoire ? ` <span class="badge badge-petit">${t('provisoire')}</span>` : ''}`;
  }

  // Tout montant est décortiqué ; si le détail ne tombe pas pile sur le total → « à vérifier »
  function blocGains(g) {
    if (!g) return vide('—');
    const somme = arrondi2((g.montant_vues || 0) + (g.lignes || []).reduce((s, l) => s + l.montant, 0));
    const ok = Math.abs(somme - g.total) < 0.005;
    return `<div class="gains">
      <div class="gl"><span>${t('vues_tt_ig')}</span><b>${n(g.vues)}</b></div>
      <div class="gl gl-sous"><span>${t('dont_videos_periode', { n: n(g.vues - g.anciennes) })}</span></div>
      <div class="gl gl-sous"><span>${t('dont_anciennes', { n: n(g.anciennes) })}</span></div>
      <div class="gl"><span>${t('montant_vues')}</span><b>${eur(g.montant_vues)}</b></div>
      ${(g.lignes || []).map(l => `<div class="gl"><span>${libelleBonus(l)}</span><b>${eur(l.montant)}</b></div>`).join('')}
      <div class="gl gl-total"><span>${t('total')}</span><b>${eur(g.total)}</b></div>
      ${ok ? '' : `<p class="erreur">⚠️ ${t('a_verifier')}</p>`}
      <p class="aide">📸 Snapchat : ${g.snapchat != null ? `${n(g.snapchat)} ${t('vues')} · ` : ''}${t('snap_a_part')}</p>
    </div>`;
  }

  function blocRegularite(jours = []) {
    const passes = jours.filter(j => !j.futur);
    const valides = passes.filter(j => j.valide).length;
    return `<p class="gros-sous">${t('jours_valides', { n: valides, total: 7 })}</p>
      <div class="jours">${jours.map(j => {
        const ico = j.futur ? '·' : j.valide ? '✅' : j.en_cours ? '⏳' : '❌';
        const etat = j.futur ? t('a_venir') : j.valide ? t('valide') : j.en_cours ? t('en_cours') : t('non_valide');
        return `<div class="jour ${j.futur ? 'futur' : ''}" title="${esc(etat)}"><span>${esc(jourCourt(j.date))}</span><b>${ico}</b><small>${esc(etat)}</small></div>`;
      }).join('')}</div>
      <p class="aide">${t('regle_regularite')}</p>`;
  }

  function objectif(o) {
    const p = Math.min(100, (o.actuel / Math.max(1, o.cible)) * 100);
    return `<div class="objectif">
      <div class="objectif-haut"><span>${t(o.cle, Object.fromEntries(Object.entries(o.vars || {}).map(([k, v]) => [k, esc(v)])))}</span><b>${compact(o.actuel)} / ${compact(o.cible)}</b></div>
      <div class="barre" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.toFixed(1)}%"></i></div>
    </div>`;
  }

  function listeVideos(vs, avecPseudo = false) {
    if (!vs.length) return vide(t('aucune_video'));
    return `<ol class="videos">${vs.map(v => `<li>
      <div class="v-haut">${plat(v.plateforme)}${avecPseudo ? ` <b>${esc(v.pseudo)}</b>` : ''} <span class="gris">${esc(dateMoy(v.date))}</span></div>
      <div class="v-hook">« ${esc(v.accroche || '—')} »</div>
      <div class="v-vues">${compact(v.vues)} <small>${t('vues')}</small></div>
    </li>`).join('')}</ol>`;
  }

  function blocBonusEquipe() {
    const b = S.espace?.bonus_manuels || [];
    if (S.demo || !b.length) return '';
    return `<section class="carte">${titre('🎁', t('bonus_ajoutes'))}
      ${b.map(x => `<div class="gl"><span><em>${esc(x.explication)}</em></span><b>${eur(x.montant)}</b></div>`).join('')}</section>`;
  }

  function listeComptes(cs) {
    if (!cs.length) return vide(t('aucun_compte'));
    return `<ul class="comptes">${cs.map(c => `<li>${plat(c.plateforme)} <b>@${esc(c.identifiant)}</b></li>`).join('')}</ul>`;
  }

  function formDemande() {
    return `<section class="carte">${titre('✉️', t('faire_demande'))}
      <form class="form" data-form="demande">
        <label>${t('type')}<select name="type">
          <option value="ajout_compte">${t('dem_ajout_compte')}</option>
          <option value="retrait_compte">${t('dem_retrait_compte')}</option>
          <option value="video_bloquee">${t('dem_video_bloquee')}</option>
          <option value="question">${t('dem_question')}</option>
        </select></label>
        <label>${t('message')}<textarea name="message" required maxlength="2000" rows="3"></textarea></label>
        <label>${t('lien_capture')}<input name="capture" type="url" inputmode="url" placeholder="https://…"></label>
        <p class="aide">${t('aide_capture')}</p>
        <button class="btn btn-plein">${t('envoyer')}</button>
      </form></section>`;
  }

  function mesDemandes() {
    const d = S.demo ? [] : (S.espace?.demandes || []);
    if (!d.length) return '';
    return `<section class="carte">${titre('📨', t('mes_demandes'))}
      <ul class="liste">${d.map(x => `<li><div><b>${t('dem_' + x.type)}</b> <span class="badge badge-${esc(x.statut)}">${t('st_' + x.statut)}</span></div>
        <div class="gris">${esc(x.message)}</div>${x.reponse ? `<div>↳ ${esc(x.reponse)}</div>` : ''}</li>`).join('')}</ul></section>`;
  }

  async function envoyerDemande(f) {
    const type = f.type.value, message = f.message.value.trim(), capture = f.capture.value.trim();
    if (type === 'video_bloquee' && !capture) return toast(t('capture_obligatoire'), 'err');
    if (S.demo) return toast(t('demo_non_enregistre'), 'info');
    const r = await rpc('clippeur_demande', { p_pseudo: S.auth.pseudo, p_code: S.auth.code, p_type: type, p_message: message, p_capture_url: capture || null });
    if (!r.ok) return toast(r.erreur, 'err');
    toast(t('demande_envoyee'));
    chargerClippeur();
  }

  // =====================================================================
  // Graphiques (SVG, survol / toucher = info-bulle, + vue tableau)
  // =====================================================================
  const niceMax = v => {
    const p = 10 ** Math.floor(Math.log10(v));
    return [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= v);
  };

  // Le graphique est dessiné à la vraie largeur de l'écran : textes lisibles sur téléphone comme sur ordinateur
  const largeurGraph = () => Math.max(280, Math.min(window.innerWidth, 860) - 66);

  function graphBarres(jours = []) {
    const W = largeurGraph(), H = 230, m = { g: 44, d: 6, h: 14, b: 40 };
    const max = niceMax(Math.max(1, ...jours.map(sommeTI)));
    const pas = (W - m.g - m.d) / 7, larg = Math.min(54, pas * 0.62);
    const y = v => H - m.b - (v / max) * (H - m.b - m.h);
    const grille = [0, max / 2, max].map(v =>
      `<line class="grille" x1="${m.g}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}"/><text class="axe" x="${m.g - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join('');
    const xs = [], tips = [];
    const barres = jours.map((j, i) => {
      const x = m.g + i * pas + (pas - larg) / 2;
      xs.push(x + larg / 2);
      tips.push([jourCourt(j.date), `TikTok : ${n(j.tiktok)}`, `Instagram : ${n(j.instagram)}`, `${t('total')} : ${n(sommeTI(j))}`]);
      const yTT = y(j.tiktok), yTot = y(sommeTI(j)), base = y(0);
      const hTT = base - yTT, hIG = yTT - yTot;
      const gap = hIG > 0 && hTT > 0 ? 2 : 0;
      let s = '';
      // segment du bas (TikTok) : coins arrondis seulement s'il est seul
      if (hTT > 0) s += hIG > 0 ? `<rect class="s-tt" x="${x}" y="${yTT}" width="${larg}" height="${hTT}"/>` : haut(x, yTT, larg, hTT, 'tt');
      if (hIG > 0) s += haut(x, yTot, larg, Math.max(0, hIG - gap), 'ig');
      return `<g class="barre-g" data-i="${i}">${s}</g>`;
    }).join('');
    const jourSemaine = iso => new Intl.DateTimeFormat(loc(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
    const etiquettes = jours.map((j, i) => `<text class="axe" text-anchor="middle"><tspan x="${xs[i]}" y="${H - 22}">${esc(jourSemaine(j.date))}</tspan><tspan x="${xs[i]}" y="${H - 7}">${+j.date.slice(8)}</tspan></text>`).join('');
    return `${legende()}
      <div class="graph" data-xs="${esc(JSON.stringify(xs))}" data-tips="${esc(JSON.stringify(tips))}" data-w="${W}">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('vues_par_jour'))}">${grille}<line class="base" x1="${m.g}" x2="${W - m.d}" y1="${y(0)}" y2="${y(0)}"/>${barres}${etiquettes}</svg>
        <div class="bulle" hidden></div>
      </div>
      <details class="tableau"><summary>${t('voir_tableau')}</summary>
        <table><thead><tr><th>${t('jour')}</th><th>TikTok</th><th>Instagram</th><th>${t('total')}</th></tr></thead>
        <tbody>${jours.map(j => `<tr><td>${esc(jourCourt(j.date))}</td><td>${n(j.tiktok)}</td><td>${n(j.instagram)}</td><td>${n(sommeTI(j))}</td></tr>`).join('')}</tbody></table>
      </details>`;
  }

  // Rectangle aux coins du haut arrondis (4 px)
  function haut(x, y, w, h, cls) {
    if (h <= 0) return '';
    const r = Math.min(4, h, w / 2);
    return `<path class="s-${cls}" d="M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z"/>`;
  }

  const legende = () => `<div class="legende">${plat('tiktok')}${plat('instagram')}</div>`;

  function graphLigne(points, fmt, nom) {
    const W = largeurGraph(), H = 220, m = { g: 64, d: 20, h: 14, b: 28 };
    const max = niceMax(Math.max(1, ...points.map(p => p.v)));
    const x = i => m.g + i * (W - m.g - m.d) / Math.max(1, points.length - 1);
    const y = v => H - m.b - (v / max) * (H - m.b - m.h);
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    const grille = [0, max / 2, max].map(v =>
      `<line class="grille" x1="${m.g}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}"/><text class="axe" x="${m.g - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('');
    const ix = [0, Math.floor((points.length - 1) / 2), points.length - 1];
    const etiquettes = ix.map(i => `<text class="axe" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(dateMoy(points[i].date))}</text>`).join('');
    const xs = points.map((_, i) => x(i)), ys = points.map(p => y(p.v));
    const tips = points.map(p => [dateMoy(p.date), `${nom} : ${fmt(p.v)}`]);
    const dernier = points[points.length - 1];
    return `<div class="graph" data-xs="${esc(JSON.stringify(xs))}" data-ys="${esc(JSON.stringify(ys))}" data-tips="${esc(JSON.stringify(tips))}" data-w="${W}">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(nom)}">${grille}<line class="base" x1="${m.g}" x2="${W - m.d}" y1="${y(0)}" y2="${y(0)}"/>
          <path class="ligne" d="${d}"/>
          <circle class="point-fin" cx="${x(points.length - 1)}" cy="${y(dernier.v)}" r="4"/>
          <line class="croix" y1="${m.h}" y2="${H - m.b}" x1="-10" x2="-10"/>
          <circle class="point" r="5" cx="-10" cy="-10"/>
        </svg>
        <div class="bulle" hidden></div>
      </div>
      <details class="tableau"><summary>${t('voir_tableau')}</summary>
        <table><thead><tr><th>${t('jour')}</th><th>${esc(nom)}</th></tr></thead>
        <tbody>${points.map(p => `<tr><td>${esc(dateMoy(p.date))}</td><td>${fmt(p.v)}</td></tr>`).join('')}</tbody></table>
      </details>`;
  }

  // Info-bulle commune : point le plus proche du doigt / de la souris
  function survol(e) {
    const g = e.target.closest('.graph');
    if (!g) return;
    const svg = g.querySelector('svg'), rect = svg.getBoundingClientRect();
    const W = +g.dataset.w, xs = JSON.parse(g.dataset.xs), tips = JSON.parse(g.dataset.tips);
    const vx = (e.clientX - rect.left) / rect.width * W;
    let i = 0;
    xs.forEach((x, k) => { if (Math.abs(x - vx) < Math.abs(xs[i] - vx)) i = k; });
    const bulle = g.querySelector('.bulle');
    bulle.innerHTML = tips[i].map((l, k) => `<div class="${k ? '' : 'bulle-titre'}">${esc(l)}</div>`).join('');
    bulle.hidden = false;
    const px = xs[i] / W * rect.width;
    bulle.style.left = Math.max(4, Math.min(rect.width - bulle.offsetWidth - 4, px - bulle.offsetWidth / 2)) + 'px';
    g.querySelectorAll('.barre-g').forEach(b => b.classList.toggle('actif', +b.dataset.i === i));
    if (g.dataset.ys) {
      const ys = JSON.parse(g.dataset.ys);
      const cr = svg.querySelector('.croix'), pt = svg.querySelector('.point');
      cr.setAttribute('x1', xs[i]); cr.setAttribute('x2', xs[i]);
      pt.setAttribute('cx', xs[i]); pt.setAttribute('cy', ys[i]);
    }
  }
  function finSurvol(e) {
    const g = e.target.closest('.graph');
    if (!g || g.contains(e.relatedTarget)) return;
    g.querySelector('.bulle').hidden = true;
    g.querySelectorAll('.barre-g').forEach(b => b.classList.remove('actif'));
    const cr = g.querySelector('.croix'), pt = g.querySelector('.point');
    if (cr) { cr.setAttribute('x1', -10); cr.setAttribute('x2', -10); pt.setAttribute('cx', -10); }
  }

  // =====================================================================
  // 👥 ÉQUIPE (visible par tous, sans infos privées)
  // =====================================================================
  function vueEquipe() {
    const cl = D.classementSemaine(D.LUNDI);
    const moiPseudo = S.mode === 'clippeur' ? (S.demo ? 'ex_nova' : S.espace?.pseudo) : null;
    const vids = D.toutesVideos.filter(v => v.date >= D.LUNDI && v.review !== 'rejetee').sort((a, b) => b.vues - a.vues).slice(0, 8);
    const hooks = Object.values(D.toutesVideos.filter(v => v.date >= ajouterJours(D.AUJ, -6) && v.review !== 'rejetee')
      .reduce((acc, v) => { (acc[v.accroche] ||= { accroche: v.accroche, vues: 0, nb: 0 }); acc[v.accroche].vues += v.vues; acc[v.accroche].nb++; return acc; }, {}))
      .sort((a, b) => b.vues - a.vues).slice(0, 6);
    const eq = D.equipes.map(e => ({ ...e, vues: cl.filter(c => c.equipe === e.nom).reduce((s, c) => s + c.vues, 0) })).sort((a, b) => b.vues - a.vues);
    const maxEq = Math.max(1, ...eq.map(e => e.vues));
    const medaille = i => ['🥇', '🥈', '🥉'][i] || `#${i + 1}`;
    return `
      <section class="carte">${titre('🏆', t('classement_semaine'), ` <span class="gris petit">${t('tt_ig')}</span>`)}
        ${cl.length ? `<ol class="classement">${cl.map((c, i) => `<li class="${c.pseudo === moiPseudo ? 'moi' : ''}">
          <span class="rang">${medaille(i)}</span><span class="nom">${pastille(c.equipe)}${esc(c.pseudo)}</span><b>${compact(c.vues)}</b></li>`).join('')}</ol>` : vide(t('rien_semaine'))}
      </section>
      <section class="carte">${titre('🎨', t('classement_equipes'))}
        ${eq.map(e => `<div class="eq-ligne"><span class="eq-nom"><i class="pastille" style="background:${esc(e.couleur)}"></i>${esc(e.nom)}</span>
          <div class="eq-barre"><i style="width:${(e.vues / maxEq * 100).toFixed(1)}%;background:${esc(e.couleur)}"></i></div><b>${compact(e.vues)}</b></div>`).join('')}
      </section>
      <section class="carte">${titre('🎬', t('top_videos_semaine'))}${listeVideos(vids, true)}</section>
      <section class="carte">${titre('🪝', t('top_hooks'))}
        <ul class="hooks">${hooks.map(h => `<li><div><div class="v-hook">« ${esc(h.accroche)} »</div><div class="gris petit">${t('hook_stats', { n: h.nb, vues: compact(h.vues) })}</div></div>
          <button class="btn btn-petit" data-action="copier" data-texte="${esc(h.accroche)}">📋 ${t('copier')}</button></li>`).join('')}</ul>
      </section>`;
  }

  // =====================================================================
  // 🛠️ GESTION (équipe uniquement)
  // =====================================================================
  const SOUS = ['business', 'chercher', 'review', 'percees', 'regularite', 'inactifs', 'support', 'live', 'historique'];

  function vueGestion() {
    if (S.voirEspace) return vueMoi(D.fiche(S.voirEspace));
    return `<div class="puces" role="tablist">${SOUS.map(s => `<button class="puce ${s === S.sous ? 'actif' : ''}" data-sous="${s}">${t('g_' + s)}</button>`).join('')}</div>
      ${({ business: gBusiness, chercher: gChercher, review: gReview, percees: gPercees, regularite: gRegularite,
           inactifs: gInactifs, support: gSupport, live: gLive, historique: gHistorique })[S.sous]()}`;
  }

  function gBusiness() {
    const b = D.business, dern = b[b.length - 1];
    const sem = b.filter(x => x.date >= D.LUNDI), mois = b.filter(x => x.date.slice(0, 7) === D.AUJ.slice(0, 7));
    const somme = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
    const kpi = (label, val, sous = '') => `<div class="kpi"><div class="tuile-label">${label}</div><div class="kpi-chiffre">${val}</div>${sous ? `<div class="gris petit">${sous}</div>` : ''}</div>`;
    const METRIQUES = { ca: [t('ca'), eur], ventes: [t('ventes'), n], inscrits: [t('inscrits'), n], visiteurs: [t('visiteurs'), n] };
    const [nom, fmt] = METRIQUES[S.metrique];
    return `<section class="carte">${titre('📈', t('g_business'))}
        <p class="aide">${t('business_aide')}</p>
        <div class="kpis">
          ${kpi(t('ca_jour'), eur(dern.ca))}${kpi(t('ca_semaine'), eur(somme(sem, 'ca')))}${kpi(t('ca_mois'), eur(somme(mois, 'ca')))}
          ${kpi(t('ventes'), n(dern.ventes), t('aujourdhui'))}${kpi(t('inscrits'), n(dern.inscrits), t('aujourdhui'))}
          ${kpi(t('visiteurs'), n(dern.visiteurs), t('aujourdhui'))}${kpi(t('conversion'), pct(dern.ventes / dern.visiteurs), t('aujourdhui'))}
          ${kpi(t('remboursements'), eur(somme(mois, 'remboursements')), t('ce_mois'))}
        </div>
      </section>
      <section class="carte">${titre('📉', t('jour_par_jour'), ` <span class="gris petit">· ${esc(nom)} · 30 ${t('jours')}</span>`)}
        <div class="puces">${Object.entries(METRIQUES).map(([k, [lib]]) => `<button class="puce ${k === S.metrique ? 'actif' : ''}" data-action="metrique" data-m="${k}">${esc(lib)}</button>`).join('')}</div>
        ${graphLigne(b.map(x => ({ date: x.date, v: x[S.metrique] })), fmt, nom)}
      </section>`;
  }

  function gChercher() {
    if (S.fiche) return ficheClippeur(S.fiche);
    return `<section class="carte">${titre('🔎', t('g_chercher'))}
        <input class="recherche" data-input="recherche" type="search" placeholder="${t('chercher_pseudo')}" value="${esc(S.recherche)}" autocomplete="off">
        <div id="resultats">${resultatsRecherche()}</div>
      </section>
      <section class="carte">${titre('➕', t('nouveau_clippeur'))}
        <form class="form" data-form="clippeur">
          <label>${t('pseudo_discord')}<input name="pseudo" required maxlength="60" autocapitalize="off"></label>
          <label>${t('code_perso')}<input name="code" required minlength="6" autocomplete="new-password"></label>
          <label>${t('pays')}<input name="pays" value="FR" maxlength="2"></label>
          <p class="aide">${t('aide_nouveau_clippeur')}</p>
          <button class="btn btn-plein">${t('enregistrer')}</button>
        </form>
      </section>`;
  }

  function resultatsRecherche() {
    const q = S.recherche.trim().toLowerCase();
    const liste = D.clippeurs.filter(c => !q || c.pseudo.toLowerCase().includes(q));
    if (!liste.length) return vide(t('aucun_resultat'));
    return `<ul class="liste cliquable">${liste.map(c => {
      const v = D.vuesSemaine(c, D.LUNDI);
      return `<li data-action="ouvrir-fiche" data-pseudo="${esc(c.pseudo)}" tabindex="0" role="button">
        <span>${pastille(c.equipe)}<b>${esc(c.pseudo)}</b> <span class="gris petit">${c.comptes.length} ${t('comptes')}</span></span><b>${compact(sommeTI(v))}</b></li>`;
    }).join('')}</ul>`;
  }

  function ficheClippeur(pseudo) {
    const c = D.parPseudo[pseudo];
    if (!c) return vide('—');
    const semaines = [0, 1, 2, 3].map(k => ajouterJours(D.LUNDI, -7 * k));
    return `<button class="btn-lien retour" data-action="fermer-fiche">← ${t('retour')}</button>
      <section class="carte">
        <h1>${pastille(c.equipe)}${esc(c.pseudo)}</h1>
        <p class="gris">${esc(c.equipe)} · ${t('arrive_le', { d: esc(dateMoy(c.arrivee)) })}</p>
        <button class="btn" data-action="voir-espace" data-pseudo="${esc(c.pseudo)}">👤 ${t('voir_espace')}</button>
      </section>
      <section class="carte">${titre('🔗', t('comptes'))}${listeComptes(c.comptes)}</section>
      <section class="carte">${titre('💶', t('gains_semaine'))}${blocGains(D.gains(c, D.LUNDI))}</section>
      <section class="carte">${titre('🗂️', t('historique'))}
        <table class="table"><thead><tr><th>${t('semaine')}</th><th>${t('vues')}</th><th>${t('total')}</th><th></th></tr></thead>
        <tbody>${semaines.map(l => { const g = D.gains(c, l); return `<tr><td>${esc(dateMoy(l))}</td><td>${compact(g.vues)}</td><td>${eur(g.total)}</td><td>${statutSemaine(l)}</td></tr>`; }).join('')}</tbody></table>
      </section>`;
  }

  function statutSemaine(l) {
    if (l === D.LUNDI) return `<span class="badge">${t('en_cours')}</span>`;
    return D.estPayee(l) ? `<span class="badge badge-resolu">✓ ${t('payee')}</span>` : `<span class="badge badge-nouveau">${t('a_payer')}</span>`;
  }

  function statutReview(v) { return S.local.review[v.id] || v.review; }

  function gReview() {
    const recentes = D.toutesVideos.filter(v => v.date >= ajouterJours(D.AUJ, -6));
    const compte = s => recentes.filter(v => statutReview(v) === s).length;
    const liste = recentes.filter(v => statutReview(v) === S.filtreReview).sort((a, b) => b.vues - a.vues).slice(0, 40);
    return `<section class="carte">${titre('🎞️', t('g_review'))}
      <p class="aide">${t('review_aide')}</p>
      <div class="puces">${['a_traiter', 'approuvee', 'rejetee'].map(s => `<button class="puce ${s === S.filtreReview ? 'actif' : ''}" data-action="filtre-review" data-s="${s}">${t('rv_' + s)} (${compte(s)})</button>`).join('')}</div>
      ${liste.length ? `<ul class="liste">${liste.map(v => `<li class="col">
        <div class="v-haut">${plat(v.plateforme)} <b>${esc(v.pseudo)}</b> <span class="gris">@${esc(v.compte)} · ${esc(dateMoy(v.date))}</span></div>
        <div class="v-hook">« ${esc(v.accroche)} » · <b>${compact(v.vues)}</b> ${t('vues')}</div>
        <div class="actions">
          ${statutReview(v) !== 'approuvee' ? `<button class="btn btn-petit" data-action="review" data-id="${esc(v.id)}" data-s="approuvee">✅ ${t('approuver')}</button>` : ''}
          ${statutReview(v) !== 'rejetee' ? `<button class="btn btn-petit btn-danger" data-action="review" data-id="${esc(v.id)}" data-s="rejetee">⛔ ${t('rejeter')}</button>` : ''}
        </div></li>`).join('')}</ul>` : vide(t('rien_ici'))}
    </section>`;
  }

  function gPercees() {
    const res = [];
    D.clippeurs.forEach(c => {
      const vs = c.videos.filter(v => v.review !== 'rejetee').map(v => v.vues).sort((a, b) => a - b);
      if (vs.length < 5) return;
      const med = vs[Math.floor(vs.length / 2)] || 1;
      c.videos.filter(v => v.date >= D.HIER && v.review !== 'rejetee' && v.vues > 3 * med)
        .forEach(v => res.push({ ...v, facteur: v.vues / med }));
    });
    res.sort((a, b) => b.facteur - a.facteur);
    return `<section class="carte">${titre('🚀', t('g_percees'))}
      <p class="aide">${t('percees_aide')}</p>
      ${res.length ? `<ul class="liste">${res.map(v => `<li class="col">
        <div class="v-haut">${plat(v.plateforme)} <b>${esc(v.pseudo)}</b> <span class="badge badge-grade">×${v.facteur.toFixed(1)}</span> <span class="gris">${esc(dateMoy(v.date))}</span></div>
        <div class="v-hook">« ${esc(v.accroche)} » · <b>${compact(v.vues)}</b> ${t('vues')}</div>
        <div class="gris petit">🎉 ${t('a_feliciter')}</div></li>`).join('')}</ul>` : vide(t('rien_ici'))}
    </section>`;
  }

  function gRegularite() {
    const l = S.semaineReg, jours = D.joursSemaine(l);
    const actifs = D.clippeurs.filter(c => !c.nouveau || c.comptes.length);
    return `<section class="carte">${titre('📅', t('g_regularite'))}
      <div class="puces">${[D.LUNDI, ajouterJours(D.LUNDI, -7)].map(s => `<button class="puce ${s === l ? 'actif' : ''}" data-action="semaine-reg" data-l="${s}">${s === D.LUNDI ? t('cette_semaine') : t('semaine_derniere')}</button>`).join('')}</div>
      <div class="defile"><table class="table reg"><thead><tr><th>${t('clippeur')}</th>${jours.map(d => `<th>${esc(jourCourt(d))}</th>`).join('')}<th>✅</th></tr></thead>
      <tbody>${actifs.map(c => {
        let nb = 0;
        const cells = jours.map(d => {
          if (d > D.AUJ) return '<td class="gris">·</td>';
          const ok = D.jourValide(c.jours[d]); if (ok) nb++;
          return `<td>${ok ? '✅' : d === D.AUJ ? '⏳' : '❌'}</td>`;
        }).join('');
        return `<tr><td>${pastille(c.equipe)}${esc(c.pseudo)}</td>${cells}<td><b>${nb}</b></td></tr>`;
      }).join('')}</tbody></table></div>
      <p class="aide">${t('regle_regularite')}</p>
    </section>
    <section class="carte">${titre('✍️', t('accorder_jour'))}
      <form class="form" data-form="accorder">
        <label>${t('pseudo_discord')}<input name="pseudo" required></label>
        <label>${t('jour')}<input name="jour" type="date" required max="${D.AUJ}"></label>
        <label>${t('raison_obligatoire_champ')}<input name="raison" required minlength="5" maxlength="300"></label>
        <button class="btn btn-plein">${t('accorder')}</button>
      </form>
    </section>`;
  }

  function postsSemaine(c) {
    return D.joursSemaine(D.LUNDI).filter(d => d <= D.AUJ).reduce((s, d) => s + (c.jours[d]?.posts || []).reduce((a, b) => a + b, 0), 0);
  }

  function gInactifs() {
    const sansPost = D.clippeurs.filter(c => c.comptes.length && postsSemaine(c) === 0);
    const sansCompte = D.clippeurs.filter(c => !c.comptes.length);
    return `<section class="carte">${titre('😴', t('inactifs_semaine'), ` <span class="badge">${sansPost.length}</span>`)}
        ${sansPost.length ? `<ul class="liste">${sansPost.map(c => `<li><span>${pastille(c.equipe)}<b>${esc(c.pseudo)}</b></span><span class="gris petit">${t('arrive_le', { d: esc(dateMoy(c.arrivee)) })}</span></li>`).join('')}</ul>` : vide(t('personne'))}
        <p class="aide">${t('inactifs_aide')}</p>
      </section>
      <section class="carte">${titre('🆕', t('nouveaux_sans_compte'), ` <span class="badge">${sansCompte.length}</span>`)}
        ${sansCompte.length ? `<ul class="liste">${sansCompte.map(c => `<li><b>${esc(c.pseudo)}</b><span class="gris petit">${t('arrive_le', { d: esc(dateMoy(c.arrivee)) })}</span></li>`).join('')}</ul>` : vide(t('personne'))}
      </section>`;
  }

  function gSupport() {
    const st = s => S.local.support[s.id] || s.statut;
    return `<section class="carte">${titre('🧰', t('g_support'))}
      <ul class="liste">${D.support.map(s => `<li class="col">
        <div class="v-haut"><b>${esc(s.pseudo)}</b> · ${t('dem_' + s.type)} <span class="badge badge-${st(s)}">${t('st_' + st(s))}</span> <span class="gris">${esc(dateMoy(s.date))}</span></div>
        <div>${esc(s.message)}</div>
        ${s.capture ? `<div class="gris petit">📎 ${t('capture_jointe')}</div>` : ''}
        <label class="ligne-form">${t('statut')} <select data-action="statut-support" data-id="${esc(s.id)}">
          ${['nouveau', 'en_cours', 'resolu', 'refuse'].map(x => `<option value="${x}" ${x === st(s) ? 'selected' : ''}>${t('st_' + x)}</option>`).join('')}
        </select></label></li>`).join('')}</ul>
    </section>`;
  }

  // ---------- Live : présence, roues, meilleures vidéos ----------
  function gLive() {
    const postesAujourdhui = D.clippeurs.filter(c => (c.jours[D.AUJ]?.posts || []).some(p => p > 0)).map(c => c.pseudo);
    const presents = S.presence?.presents || [];
    const meilleure = d => D.toutesVideos.filter(v => v.date === d && v.review !== 'rejetee').sort((a, b) => b.vues - a.vues).slice(0, 1);
    return `<section class="carte">${titre('📋', t('presence'))}
        <form class="form" data-form="presence">
          <label>${t('colle_liste')}<textarea name="liste" rows="5" placeholder="- ex_nova&#10;- ex_lina&#10;ex_theo">${esc(S.presence?.brut || '')}</textarea></label>
          <button class="btn btn-plein">${t('analyser')}</button>
        </form>
        ${S.presence ? `
          <p><b>✅ ${t('presents')} (${presents.length})</b> : ${presents.map(esc).join(', ') || '—'}</p>
          ${S.presence.inconnus.length ? `<p class="erreur">❓ ${t('inconnus')} : ${S.presence.inconnus.map(esc).join(', ')}</p>` : ''}
          <p class="gris">😶 ${t('absents')} (${S.presence.absents.length}) : ${S.presence.absents.map(esc).join(', ') || '—'}</p>
          <p class="aide">${t('presence_aide')}</p>` : ''}
      </section>
      <section class="carte">${titre('🎡', t('roue_live'))}
        ${presents.length ? roue('live', presents) : vide(t('roue_live_vide'))}
      </section>
      <section class="carte">${titre('🎰', t('roue_jour'))}
        <p class="aide">${t('roue_jour_aide', { n: postesAujourdhui.length })}</p>
        ${postesAujourdhui.length ? roue('jour', postesAujourdhui) : vide(t('personne'))}
      </section>
      ${S.gagnants.length ? `<section class="carte">${titre('🏅', t('gagnants_session'))}<ul class="liste">${S.gagnants.map(g => `<li><span>${g.type === 'live' ? '🎡' : '🎰'} <b>${esc(g.pseudo)}</b></span><span class="gris petit">${esc(g.heure)}</span></li>`).join('')}</ul></section>` : ''}
      <section class="carte">${titre('⭐', t('meilleure_hier'))}${listeVideos(meilleure(D.HIER), true)}</section>
      <section class="carte">${titre('⭐', t('meilleure_avant_hier'))}${listeVideos(meilleure(ajouterJours(D.AUJ, -2)), true)}</section>`;
  }

  function analyserPresence(brut) {
    const connus = Object.fromEntries(D.clippeurs.map(c => [c.pseudo.toLowerCase(), c.pseudo]));
    const noms = brut.split(/[\n,;]+/).map(x => x.replace(/^[\s\-–—•*·@>]+/, '').trim()).filter(Boolean);
    const presents = [], inconnus = [];
    noms.forEach(x => {
      const p = connus[x.toLowerCase()];
      if (p) { if (!presents.includes(p)) presents.push(p); } else if (!inconnus.includes(x)) inconnus.push(x);
    });
    const absents = D.clippeurs.filter(c => c.comptes.length && !presents.includes(c.pseudo)).map(c => c.pseudo);
    S.presence = { brut, presents, inconnus, absents };
  }

  // Roue : tirage vraiment aléatoire (crypto), un gagnant peut regagner, admins exclus
  function roue(id, participants) {
    const R = 140, cx = 150, cy = 150, nb = participants.length, a = 360 / nb;
    const pt = deg => { const r = (deg - 90) * Math.PI / 180; return [cx + R * Math.cos(r), cy + R * Math.sin(r)]; };
    const parts = participants.map((p, i) => {
      const [x1, y1] = pt(i * a), [x2, y2] = pt((i + 1) * a);
      const chemin = nb === 1 ? `<circle cx="${cx}" cy="${cy}" r="${R}" class="seg seg-${i % 2}"/>`
        : `<path class="seg seg-${i % 2}" d="M${cx},${cy}L${x1},${y1}A${R},${R} 0 ${a > 180 ? 1 : 0} 1 ${x2},${y2}Z"/>`;
      const lab = p.length > 12 ? p.slice(0, 11) + '…' : p;
      return `${chemin}<text class="seg-txt" font-size="${nb > 20 ? 8 : 11}" transform="rotate(${i * a + a / 2} ${cx} ${cy})" x="${cx}" y="${cy - R + 18}" text-anchor="middle">${esc(lab)}</text>`;
    }).join('');
    const etat = S.roues[id] || { rot: 0 };
    return `<div class="roue-bloc" data-roue="${id}" data-participants="${esc(JSON.stringify(participants))}">
      <div class="roue-cadre"><div class="roue-fleche" aria-hidden="true">▼</div>
        <svg viewBox="0 0 300 300" class="roue" style="transform:rotate(${etat.rot}deg)" role="img" aria-label="${esc(t('roue_jour'))}">${parts}<circle cx="${cx}" cy="${cy}" r="16" class="roue-centre"/></svg>
      </div>
      <p class="roue-resultat" aria-live="polite">${etat.gagnant ? `🎉 <b>${esc(etat.gagnant)}</b>` : t('participants', { n: nb })}</p>
      <button class="btn btn-plein" data-action="tourner" data-roue="${id}">🎲 ${t('tourner')}</button>
    </div>`;
  }

  function tourner(id) {
    const bloc = app.querySelector(`.roue-bloc[data-roue="${id}"]`);
    const participants = JSON.parse(bloc.dataset.participants);
    const i = alea(participants.length);
    const a = 360 / participants.length;
    const etat = S.roues[id] || { rot: 0 };
    const cible = 360 - (i * a + a / 2);
    const base = etat.rot - (etat.rot % 360);
    etat.rot = base + 360 * 6 + cible;
    etat.gagnant = null;
    S.roues[id] = etat;
    const svg = bloc.querySelector('svg'), btn = bloc.querySelector('button'), res = bloc.querySelector('.roue-resultat');
    btn.disabled = true;
    res.textContent = '…';
    svg.style.transition = 'transform 5s cubic-bezier(.17,.67,.2,1)';
    svg.style.transform = `rotate(${etat.rot}deg)`;
    setTimeout(() => {
      etat.gagnant = participants[i];
      res.innerHTML = `🎉 <b>${esc(participants[i])}</b>`;
      btn.disabled = false;
      S.gagnants.unshift({ type: id, pseudo: participants[i], heure: new Date().toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) });
      toast(t('gagnant_est', { p: participants[i] }));
    }, 5100);
  }

  function gHistorique() {
    return `<section class="carte">${titre('🗂️', t('g_historique'))}
      <p class="aide">${t('historique_aide')}</p>
      <ul class="liste">${D.journal.map(j => `<li class="col">
        <div><b>${esc(j.qui)}</b> · ${t('act_' + j.action)} · <b>${esc(j.cible)}</b> <span class="gris">${esc(heure(j.quand))}</span></div>
        ${j.raison ? `<div class="gris">${esc(j.raison)}</div>` : ''}</li>`).join('')}</ul>
    </section>`;
  }

  // =====================================================================
  // 💰 BONUS (équipe uniquement)
  // =====================================================================
  function vueBonus() {
    const l = S.semaineBonus;
    const semaines = [0, 1, 2, 3].map(k => ajouterJours(D.LUNDI, -7 * k));
    const lignes = D.clippeurs.map(c => ({ c, g: D.gains(c, l) })).filter(x => x.g.total > 0).sort((a, b) => b.g.total - a.g.total);
    const totalSemaine = arrondi2(lignes.reduce((s, x) => s + x.g.total, 0));
    const peutPayer = l < D.LUNDI && !D.estPayee(l);
    return `<section class="carte">${titre('🗓️', t('periode'))}
        <div class="puces">${semaines.map(s => `<button class="puce ${s === l ? 'actif' : ''}" data-action="semaine-bonus" data-l="${s}">${esc(dateMoy(s))} → ${esc(dateMoy(ajouterJours(s, 6)))}</button>`).join('')}</div>
        <p>${statutSemaine(l)} · ${t('total_a_verser')} : <b>${eur(totalSemaine)}</b></p>
        <p class="aide">${t('tarif_exemple')}</p>
        ${peutPayer ? `<button class="btn btn-plein" data-action="payer" data-l="${l}">💸 ${t('marquer_payee')}</button>` : ''}
        ${D.estPayee(l) ? `<p class="aide">🔒 ${t('periode_close')}</p>` : ''}
      </section>
      <section class="carte">${titre('👥', t('par_clippeur'))}
        ${lignes.length ? lignes.map(({ c, g }) => `<details class="det">
          <summary><span>${pastille(c.equipe)}<b>${esc(c.pseudo)}</b> <span class="gris petit">${compact(g.vues)} ${t('vues')} · ${g.lignes.length} ${t('bonus_min')}</span></span><b>${eur(g.total)}</b></summary>
          ${blocGains(g)}</details>`).join('') : vide(t('rien_ici'))}
      </section>
      ${D.estPayee(l) ? '' : `<section class="carte">${titre('➕', t('ajouter_bonus'))}
        <form class="form" data-form="bonus">
          <label>${t('pseudo_discord')}<input name="pseudo" required></label>
          <label>${t('montant')} (€)<input name="montant" type="number" step="0.01" required inputmode="decimal"></label>
          <label>${t('explication_obligatoire')}<input name="explication" required minlength="5" maxlength="300"></label>
          <p class="aide">${t('aide_bonus')}</p>
          <button class="btn btn-plein">${t('ajouter')}</button>
        </form></section>`}`;
  }

  // =====================================================================
  // 🤝 PARRAINAGE
  // =====================================================================
  function vueParrainage() {
    const statut = p => S.local.parrainage[p.filleul] || p.statut;
    if (S.mode === 'clippeur') {
      const vrais = !S.demo && S.espace ? (S.espace.filleuls || []) : null;
      const liste = vrais ? vrais.map(f => ({ filleul: f.pseudo, statut: f.statut, jours: null, cible: 7 }))
        : D.parrainages.filter(p => p.parrain === 'ex_nova');
      return `<section class="carte">${titre('🤝', t('mes_filleuls'))}
        <p class="aide">${t('parrainage_regle', { montant: eur(D.BONUS.parrainage) })}</p>
        ${liste.length ? `<ul class="liste">${liste.map(p => `<li class="col">
          <div><b>${esc(p.filleul)}</b> <span class="badge badge-${statut(p) === 'valide' ? 'resolu' : 'nouveau'}">${t('par_' + statut(p))}</span></div>
          ${p.jours != null ? objectif({ cle: 'jours_regularite', actuel: p.jours, cible: p.cible }) : ''}</li>`).join('')}</ul>` : vide(t('aucun_filleul'))}
      </section>`;
    }
    return `<section class="carte">${titre('🤝', t('nav_parrainage'))}
      <p class="aide">${t('parrainage_regle', { montant: eur(D.BONUS.parrainage) })}</p>
      <ul class="liste">${D.parrainages.map(p => `<li class="col">
        <div><b>${esc(p.parrain)}</b> → <b>${esc(p.filleul)}</b> <span class="badge badge-${statut(p) === 'valide' ? 'resolu' : 'nouveau'}">${t('par_' + statut(p))}</span></div>
        ${objectif({ cle: 'jours_regularite', actuel: p.jours, cible: p.cible })}
        ${statut(p) === 'en_attente' && p.jours >= p.cible ? `<button class="btn btn-petit" data-action="valider-parrainage" data-f="${esc(p.filleul)}">✅ ${t('valider')}</button>` : ''}
      </li>`).join('')}</ul>
    </section>`;
  }

  // =====================================================================
  // ☎️ CONTACT (équipe uniquement)
  // =====================================================================
  function vueContact() {
    const f = S.contact;
    return `<section class="carte">${titre('☎️', t('nav_contact'))}
      <div class="filtres">
        <input class="recherche" data-input="contact-q" type="search" placeholder="${t('chercher_pseudo')}" value="${esc(f.q)}" autocomplete="off">
        <select data-action="contact-equipe"><option value="">${t('toutes_equipes')}</option>${D.equipes.map(e => `<option ${e.nom === f.equipe ? 'selected' : ''}>${esc(e.nom)}</option>`).join('')}</select>
        <select data-action="contact-plateforme"><option value="">${t('toutes_plateformes')}</option>${['tiktok', 'instagram'].map(p => `<option value="${p}" ${p === f.plateforme ? 'selected' : ''}>${PL[p]}</option>`).join('')}</select>
      </div>
      <div id="contacts">${listeContacts()}</div>
      <p class="aide">${t('contact_aide')}</p>
    </section>`;
  }

  function listeContacts() {
    const f = S.contact, q = f.q.trim().toLowerCase();
    const liste = D.clippeurs.filter(c => (!q || c.pseudo.toLowerCase().includes(q)) && (!f.equipe || c.equipe === f.equipe)
      && (!f.plateforme || c.comptes.some(x => x.plateforme === f.plateforme)));
    if (!liste.length) return vide(t('aucun_resultat'));
    return liste.map(c => {
      const k = { ...c.contact, ...(S.local.contacts[c.pseudo] || {}) };
      const v = D.vuesSemaine(c, D.LUNDI);
      return `<details class="det"><summary><span>${pastille(c.equipe)}<b>${esc(c.pseudo)}</b></span><b>${compact(sommeTI(v))}</b></summary>
        <dl class="fiche">
          <dt>${t('telephone')}</dt><dd>${esc(k.telephone) || '—'}</dd>
          <dt>Snapchat</dt><dd>${esc(k.snapchat) || '—'}</dd>
          <dt>Instagram</dt><dd>${esc(k.instagram) || '—'}</dd>
          <dt>${t('comptes_suivis')}</dt><dd>${c.comptes.map(x => `${plat(x.plateforme)} @${esc(x.identifiant)}`).join('<br>') || '—'}</dd>
          <dt>${t('equipe')}</dt><dd>${esc(c.equipe)}</dd>
          <dt>${t('arrivee')}</dt><dd>${esc(dateMoy(c.arrivee))}</dd>
        </dl>
        <form class="form" data-form="contact" data-pseudo="${esc(c.pseudo)}">
          <label>${t('telephone')}<input name="telephone" value="${esc(k.telephone)}" inputmode="tel"></label>
          <label>Snapchat<input name="snapchat" value="${esc(k.snapchat)}"></label>
          <label>Instagram<input name="instagram" value="${esc(k.instagram)}"></label>
          <button class="btn btn-petit">${t('enregistrer')}</button>
        </form></details>`;
    }).join('');
  }

  // =====================================================================
  // Actions de l'équipe (vraies écritures Supabase, sauf en démo)
  // =====================================================================
  async function actionEquipe(fn, args, okMsg) {
    if (S.demo) { toast(t('demo_non_enregistre'), 'info'); return false; }
    const r = await rpc(fn, { p_mdp: S.auth.mdp, p_qui: S.auth.qui, ...args });
    if (!r.ok) { toast(r.erreur, 'err'); return false; }
    toast(okMsg);
    return true;
  }

  // =====================================================================
  // Événements (un seul écouteur par type)
  // =====================================================================
  app.addEventListener('click', async e => {
    const el = e.target.closest('[data-action],[data-vue],[data-sous]');
    if (!el || el.tagName === 'SELECT') return;
    if (el.dataset.vue) { S.vue = el.dataset.vue; S.voirEspace = null; afficher(); scrollTo(0, 0); return; }
    if (el.dataset.sous) { S.sous = el.dataset.sous; S.fiche = null; afficher(); return; }
    const d = el.dataset;
    switch (d.action) {
      case 'langue':
        S.lang = S.lang === 'fr' ? 'en' : 'fr';
        localStorage.setItem('sx_lang', S.lang);
        return S.mode ? afficher() : ecranConnexion();
      case 'onglet': S.ongletConnexion = d.onglet; S.erreurConnexion = ''; return ecranConnexion();
      case 'deconnexion': return deconnexion();
      case 'copier':
        try { await navigator.clipboard.writeText(d.texte); toast(t('copie_ok')); } catch { toast(t('copie_ko'), 'err'); }
        return;
      case 'metrique': S.metrique = d.m; return afficher();
      case 'ouvrir-fiche': S.fiche = d.pseudo; afficher(); return scrollTo(0, 0);
      case 'fermer-fiche': S.fiche = null; return afficher();
      case 'voir-espace': S.voirEspace = d.pseudo; afficher(); return scrollTo(0, 0);
      case 'fermer-espace': S.voirEspace = null; return afficher();
      case 'filtre-review': S.filtreReview = d.s; return afficher();
      case 'review': {
        let raison = null;
        if (d.s === 'rejetee') {
          raison = prompt(t('raison_rejet'));
          if (!raison || raison.trim().length < 5) return toast(t('raison_obligatoire'), 'err');
        }
        // Les vidéos affichées sont des exemples : la vraie review sera branchée avec le relevé
        S.local.review[d.id] = d.s;
        toast(t('exemple_local'), 'info');
        return afficher();
      }
      case 'semaine-reg': S.semaineReg = d.l; return afficher();
      case 'semaine-bonus': S.semaineBonus = d.l; return afficher();
      case 'payer':
        if (!confirm(t('confirmer_payee', { d: dateMoy(d.l) }))) return;
        if (await actionEquipe('equipe_marquer_payee', { p_semaine: d.l }, t('payee_ok'))) afficher();
        return;
      case 'valider-parrainage':
        S.local.parrainage[d.f] = 'valide';
        toast(t('exemple_local'), 'info');
        return afficher();
      case 'tourner': return tourner(d.roue);
    }
  });

  app.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-action]')) { e.preventDefault(); e.target.click(); }
  });

  app.addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.action === 'statut-support') { S.local.support[d.id] = e.target.value; toast(t('exemple_local'), 'info'); return afficher(); }
    if (d.action === 'contact-equipe') { S.contact.equipe = e.target.value; app.querySelector('#contacts').innerHTML = listeContacts(); }
    if (d.action === 'contact-plateforme') { S.contact.plateforme = e.target.value; app.querySelector('#contacts').innerHTML = listeContacts(); }
  });

  app.addEventListener('input', e => {
    const k = e.target.dataset.input;
    if (k === 'recherche') { S.recherche = e.target.value; app.querySelector('#resultats').innerHTML = resultatsRecherche(); }
    if (k === 'contact-q') { S.contact.q = e.target.value; app.querySelector('#contacts').innerHTML = listeContacts(); }
  });

  app.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    switch (f.dataset.form) {
      case 'connexion-clippeur': return connexionClippeur(f);
      case 'connexion-equipe': return connexionEquipe(f);
      case 'demande': return envoyerDemande(f);
      case 'presence': analyserPresence(f.liste.value); return afficher();
      case 'clippeur':
        if (await actionEquipe('equipe_definir_clippeur', { p_pseudo: f.pseudo.value.trim(), p_code: f.code.value, p_pays: f.pays.value.trim().toUpperCase() || 'FR' }, t('clippeur_ok'))) f.reset();
        return;
      case 'accorder':
        if (await actionEquipe('equipe_accorder_jour', { p_pseudo: f.pseudo.value.trim(), p_jour: f.jour.value, p_raison: f.raison.value.trim() }, t('jour_ok'))) f.reset();
        return;
      case 'bonus':
        if (await actionEquipe('equipe_ajouter_bonus', { p_pseudo: f.pseudo.value.trim(), p_semaine: S.semaineBonus, p_montant: +f.montant.value, p_explication: f.explication.value.trim() }, t('bonus_ok'))) f.reset();
        return;
      case 'contact':
        S.local.contacts[f.dataset.pseudo] = { telephone: f.telephone.value.trim(), snapchat: f.snapchat.value.trim(), instagram: f.instagram.value.trim() };
        toast(t('exemple_local'), 'info');
        app.querySelector('#contacts').innerHTML = listeContacts();
        return;
    }
  });

  // Redessine si la largeur change beaucoup (rotation du téléphone…), sauf pendant une saisie
  let derniereLargeur = largeurGraph();
  addEventListener('resize', () => {
    const l = largeurGraph();
    if (Math.abs(l - derniereLargeur) < 40 || !S.mode || document.activeElement?.matches('input,textarea,select')) return;
    derniereLargeur = l;
    afficher();
  });

  app.addEventListener('pointermove', survol);
  app.addEventListener('pointerdown', survol);
  app.addEventListener('pointerout', finSurvol);

  demarrer();
})();
