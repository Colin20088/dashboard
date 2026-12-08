// =====================================================================
// DONNÉES D'EXEMPLE : aucun vrai chiffre. Pseudos « ex_… », tarifs et bonus [À REMPLIR].
// Elles servent seulement à voir le site tant que les relevés ne sont pas branchés.
// =====================================================================
window.SCALPYX_DEMO = (() => {
  const { jourParis, ajouterJours, lundi, arrondi2 } = window.U;

  // Hasard reproductible (toujours les mêmes exemples)
  const hasard = graine => () => {
    graine |= 0; graine = (graine + 0x6D2B79F5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const AUJ = jourParis();
  const HIER = ajouterJours(AUJ, -1);
  const LUNDI = lundi(AUJ);
  const FENETRE = 35; // jours d'historique d'exemple

  // VRAI tarif (08/12/2026) : 1 € les 1 000 vues TikTok et Instagram. Rien d'autre n'est payé.
  const TARIFS = { tiktok: 1, instagram: 1 };

  const equipes = [
    { nom: 'Équipe Bleue', couleur: '#338ced', manager: 'ex_manager_1' },
    { nom: 'Équipe Orange', couleur: '#e76624', manager: 'ex_manager_2' },
    { nom: 'Équipe Verte', couleur: '#00a888', manager: 'ex_manager_3' },
  ];

  const HOOKS = [
    'Personne ne parle de ça…', 'J\'ai testé pendant 7 jours', 'Arrête de faire cette erreur',
    'Le secret que personne ne te dit', 'POV : tu découvres ça à 2h du matin', 'Regarde jusqu\'à la fin',
    '3 choses que j\'aurais aimé savoir avant', 'Tu fais ça aussi ?', 'Ça a tout changé pour moi',
    'Le détail que 99 % des gens ratent', 'On m\'a dit que c\'était impossible', 'Avant / après : regarde bien',
  ];

  const NOMS = ['nova', 'kenzo', 'lina', 'milo', 'sasha', 'yanis', 'ines', 'theo', 'jade', 'noah', 'lou', 'rayan', 'adam', 'zoe'];

  // ---- Génération des clippeurs ----
  const clippeurs = NOMS.map((nom, i) => {
    const r = hasard(1000 + i);
    const pseudo = 'ex_' + nom;
    const inactif = nom === 'adam';
    const nouveau = nom === 'zoe';
    const niveau = (inactif || nouveau) ? 0 : Math.round((2 + r() * 25) * 1000);
    const comptes = nouveau ? [] : [
      { plateforme: 'tiktok', identifiant: pseudo + '.clips' },
      { plateforme: 'instagram', identifiant: pseudo + '_reels' },
      ...(r() > 0.45 ? [{ plateforme: 'tiktok', identifiant: pseudo + '.2' }] : []),
    ];
    const jours = {};   // date → { tiktok, instagram, anciennes, posts:[par compte] }
    const videos = [];
    for (let k = FENETRE - 1; k >= 0; k--) {
      const date = ajouterJours(AUJ, -k);
      const posts = comptes.map(() => (niveau === 0 ? 0 : (r() < 0.12 ? (r() < 0.5 ? 0 : 1) : 2 + Math.floor(r() * 2))));
      let neuves = { tiktok: 0, instagram: 0 };
      comptes.forEach((c, a) => {
        for (let p = 0; p < posts[a]; p++) {
          let vues = Math.round(niveau * (0.15 + r() * r() * 1.2) / 2);
          if (r() < 0.03) vues *= 9; // vidéo qui perce
          const rejetee = r() < 0.03;
          const aTraiter = !rejetee && k <= 1 && r() < 0.5;
          videos.push({
            id: `${pseudo}-${date}-${a}-${p}`, pseudo, date, plateforme: c.plateforme, compte: c.identifiant,
            vues, accroche: HOOKS[Math.floor(r() * HOOKS.length)],
            review: rejetee ? 'rejetee' : (aTraiter ? 'a_traiter' : 'approuvee'),
          });
          if (!rejetee) neuves[c.plateforme] += vues;
        }
      });
      const anciennesTT = Math.round(neuves.tiktok * (0.15 + r() * 0.3));
      const anciennesIG = Math.round(neuves.instagram * (0.15 + r() * 0.3));
      jours[date] = {
        tiktok: neuves.tiktok + anciennesTT,
        instagram: neuves.instagram + anciennesIG,
        anciennes: anciennesTT + anciennesIG,
        posts,
      };
    }
    return {
      pseudo, equipe: equipes[i % 3].nom, inactif, nouveau, comptes, jours, videos,
      arrivee: nouveau ? ajouterJours(AUJ, -1) : ajouterJours(AUJ, -(40 + i * 9)),
      contact: {
        telephone: nouveau ? '' : '+33 6 00 00 00 ' + String(10 + i).padStart(2, '0'),
        snapchat: pseudo + '.snap', instagram: pseudo + '_perso',
      },
    };
  });
  const parPseudo = Object.fromEntries(clippeurs.map(c => [c.pseudo, c]));

  // Un jour est validé si au moins 2 comptes ont chacun au moins 2 vidéos (règle d'EXEMPLE)
  const jourValide = j => !!j && j.posts.filter(p => p >= 2).length >= 2;

  const joursSemaine = l => Array.from({ length: 7 }, (_, i) => ajouterJours(l, i));

  const vuesSemaine = (c, l) => joursSemaine(l).reduce((s, d) => {
    const j = c.jours[d];
    return j ? { tiktok: s.tiktok + j.tiktok, instagram: s.instagram + j.instagram, anciennes: s.anciennes + j.anciennes } : s;
  }, { tiktok: 0, instagram: 0, anciennes: 0 });

  const classementSemaine = l => clippeurs
    .map(c => { const v = vuesSemaine(c, l); return { pseudo: c.pseudo, equipe: c.equipe, vues: v.tiktok + v.instagram, tiktok: v.tiktok, instagram: v.instagram }; })
    .filter(x => x.vues > 0)
    .sort((a, b) => b.vues - a.vues);


  const manuels = [
    { pseudo: 'ex_nova', semaine: LUNDI, montant: 15, explication: 'super hook repris par la marque (exemple)' },
    { pseudo: 'ex_theo', semaine: ajouterJours(LUNDI, -7), montant: 10, explication: 'aide aux nouveaux sur Discord (exemple)' },
  ];
  const parrainages = [
    { parrain: 'ex_lina', filleul: 'ex_zoe', jours: 0, cible: 7, statut: 'en_attente' },
    { parrain: 'ex_kenzo', filleul: 'ex_lou', jours: 7, cible: 7, statut: 'en_attente' },
    { parrain: 'ex_nova', filleul: 'ex_rayan', jours: 7, cible: 7, statut: 'valide', semaine: LUNDI },
  ];

  // ---- Gains d'une semaine, décortiqués ; le détail tombe pile sur le total ----
  function gains(c, l) {
    const v = vuesSemaine(c, l);
    const lignes = [];
    const montantVues = arrondi2(v.tiktok / 1000 * TARIFS.tiktok + v.instagram / 1000 * TARIFS.instagram);
    // Règle du 08/12/2026 : seules les vues TikTok + Instagram sont payées.
    // Aucun bonus automatique (régularité, podium, roue, live, parrainage, grade, Snapchat). Bonus à la main possible.
    manuels.filter(m => m.pseudo === c.pseudo && m.semaine === l)
      .forEach(m => lignes.push({ type: 'manuel', montant: m.montant, explication: m.explication }));
    const total = arrondi2(montantVues + lignes.reduce((s, x) => s + x.montant, 0));
    return {
      vues: v.tiktok + v.instagram, tiktok: v.tiktok, instagram: v.instagram, anciennes: v.anciennes,
      montant_vues: montantVues, lignes, total,
    };
  }

  // ---- Fiche complète d'un clippeur (même forme que les futurs calculs réels) ----
  function fiche(pseudo) {
    const c = parPseudo[pseudo] || clippeurs[0];
    const j = d => c.jours[d] || { tiktok: 0, instagram: 0, anciennes: 0, posts: [] };
    const sem = vuesSemaine(c, LUNDI);
    const vids = c.videos.filter(v => v.review !== 'rejetee');
    return {
      exemple: true,
      pseudo: c.pseudo, equipe: c.equipe,
      aujourdhui: { tiktok: j(AUJ).tiktok, instagram: j(AUJ).instagram, anciennes: j(AUJ).anciennes },
      // « Hier » n'est compté dans la semaine que s'il est dans la même semaine (lundi → dimanche)
      hier: { tiktok: j(HIER).tiktok, instagram: j(HIER).instagram, anciennes: j(HIER).anciennes, semaine_precedente: HIER < LUNDI },
      semaine: { tiktok: sem.tiktok, instagram: sem.instagram, anciennes: sem.anciennes },
      jours: joursSemaine(LUNDI).map(d => ({
        date: d, futur: d > AUJ, tiktok: j(d).tiktok, instagram: j(d).instagram,
        valide: jourValide(c.jours[d]), en_cours: d === AUJ,
      })),
      gains: gains(c, LUNDI),
      objectifs: [], // aucun objectif récompensé pour l'instant
      top_videos: [...vids].filter(v => v.date >= LUNDI || v.date >= ajouterJours(AUJ, -6)).sort((a, b) => b.vues - a.vues).slice(0, 5),
      comptes: c.comptes,
    };
  }

  // ---- Chiffres du site (exemple) ----
  const business = (() => {
    const r = hasard(77);
    return Array.from({ length: 30 }, (_, k) => {
      const date = ajouterJours(AUJ, -(29 - k));
      const visiteurs = Math.round(1800 + r() * 2200 + k * 25);
      const ventes = Math.round(visiteurs * (0.012 + r() * 0.012));
      return {
        date, visiteurs, ventes,
        ca: arrondi2(ventes * (39 + r() * 20)),
        inscrits: Math.round(ventes * (1.4 + r())),
        remboursements: r() < 0.25 ? arrondi2(39 + r() * 40) : 0,
      };
    });
  })();

  const toutesVideos = clippeurs.flatMap(c => c.videos);

  const support = [
    { id: 's1', pseudo: 'ex_kenzo', type: 'video_bloquee', message: 'Exemple : ma vidéo d\'hier est bloquée sur TikTok', capture: true, statut: 'nouveau', date: ajouterJours(AUJ, 0) },
    { id: 's2', pseudo: 'ex_lou', type: 'ajout_compte', message: 'Exemple : ajoutez mon nouveau compte @ex_lou.3', capture: false, statut: 'en_cours', date: ajouterJours(AUJ, -1) },
    { id: 's3', pseudo: 'ex_jade', type: 'question', message: 'Exemple : le live c\'est à quelle heure ?', capture: false, statut: 'resolu', date: ajouterJours(AUJ, -3) },
  ];

  const journal = [
    { quand: ajouterJours(AUJ, -1) + 'T18:12:00', qui: 'ex_manager_1', action: 'ajouter_bonus', cible: 'ex_theo', raison: 'Exemple : aide aux nouveaux sur Discord' },
    { quand: ajouterJours(AUJ, -2) + 'T10:40:00', qui: 'ex_manager_2', action: 'accorder_jour', cible: 'ex_sasha', raison: 'Exemple : panne TikTok confirmée' },
    { quand: ajouterJours(AUJ, -3) + 'T21:05:00', qui: 'ex_manager_1', action: 'review_video', cible: 'ex_yanis', raison: 'Exemple : contenu hors règles' },
    { quand: ajouterJours(AUJ, -6) + 'T09:00:00', qui: 'ex_manager_3', action: 'marquer_payee', cible: ajouterJours(LUNDI, -14), raison: '' },
  ];

  return {
    AUJ, HIER, LUNDI, TARIFS,
    equipes, clippeurs, parPseudo, toutesVideos, business, support, journal, parrainages, manuels,
    fiche, gains, vuesSemaine, classementSemaine, jourValide, joursSemaine,
    estPayee: l => l <= ajouterJours(LUNDI, -14),
  };
})();
