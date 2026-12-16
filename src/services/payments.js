// Paiement simulé. Pour Stripe : remplacer purchase() par un appel à ton serveur qui crée
// une Checkout Session, puis créditer les gemmes UNIQUEMENT depuis le webhook côté serveur.
const PaymentService = {
  async purchase(packId) {
    const pack = GEM_PACKS.find(p => p.id === packId);
    if (!pack) throw new Error('Pack inconnu');
    await new Promise(r => setTimeout(r, 900));
    return { ok: true, gems: pack.gems, simulated: true };
  },
};
