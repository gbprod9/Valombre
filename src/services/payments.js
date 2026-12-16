// Paiement des packs de gemmes (Valombre v4).
// - Mode connecte : cree une Checkout Session Stripe via le serveur et
//   redirige vers Stripe Checkout. Les gemmes ne sont JAMAIS creditees ici :
//   elles arrivent par le webhook serveur, puis par rechargement de la
//   sauvegarde au retour de Checkout (voir main.js).
// - Mode invite : achat simule comme en v3, aucun argent reel ne bouge.
const PaymentService = {
  async purchase(packId) {
    const pack = GEM_PACKS.find(p => p.id === packId);
    if (!pack) throw new Error('Pack inconnu');
    const apiUrl = (window.VALOMBRE_API_URL || '').replace(/\/+$/, '');
    if (apiUrl) {
      const me = await AuthService.me();
      if (me) {
        const r = await fetch(apiUrl + '/api/checkout', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ packId }),
        });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'Paiement impossible pour le moment.');
        window.location = body.url;
        return { ok: true, redirect: true };
      }
    }
    await new Promise(r => setTimeout(r, 900));
    return { ok: true, gems: pack.gems, simulated: true };
  },
};
