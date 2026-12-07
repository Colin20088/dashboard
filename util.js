// Petits outils partagés : dates (heure de Paris), échappement HTML, hasard vrai.
window.U = (() => {
  const TZ = 'Europe/Paris';

  // Date du jour à Paris, au format AAAA-MM-JJ
  const jourParis = (d = new Date()) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

  const ajouterJours = (iso, n) => {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  // Lundi de la semaine (lundi → dimanche)
  const lundi = iso => {
    const d = new Date(iso + 'T12:00:00Z');
    return ajouterJours(iso, -((d.getUTCDay() + 6) % 7));
  };

  // Tout texte venant de l'extérieur (pseudos, accroches TikTok…) passe par ici
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Tirage vraiment aléatoire et sans biais entre 0 et n-1 (roues)
  const alea = n => {
    const a = new Uint32Array(1);
    const limite = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(a); while (a[0] >= limite);
    return a[0] % n;
  };

  const arrondi2 = x => Math.round(x * 100) / 100;

  return { TZ, jourParis, ajouterJours, lundi, esc, alea, arrondi2 };
})();
