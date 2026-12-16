// Portefeuille + possession des cosmétiques. Deviendra côté serveur (autoritaire) en prod.
const Shop = {
  owns: id => Game.state.owned.includes(id),
  packPrice(p) {
    const missing = p.items.filter(id => !this.owns(id));
    const full = p.items.reduce((s, id) => s + COSMETICS[id].price, 0);
    const miss = missing.reduce((s, id) => s + COSMETICS[id].price, 0);
    return Math.round(p.price * miss / full);
  },
  buy(ids, price) {
    const s = Game.state;
    ids = ids.filter(id => COSMETICS[id]);
    if (!ids.length || ids.every(id => this.owns(id))) return false;
    if (s.gems < price) return false;
    s.gems -= price;
    ids.forEach(id => { if (!this.owns(id)) s.owned.push(id); this.equip(id); });
    Game.persist(); Bus.emit('change');
    return true;
  },
  equip(id) { const c = COSMETICS[id]; if (!c) return; Game.state.cosmetics[c.slot] = id; Game.persist(); Bus.emit('change'); },
  unequip(slot) { delete Game.state.cosmetics[slot]; Game.persist(); Bus.emit('change'); },
  async buyGems(packId) {
    const r = await PaymentService.purchase(packId);
    // En mode Stripe, purchase() redirige vers Checkout : les gemmes ne sont
    // creditees que par le webhook serveur, jamais ici (pas de double credit).
    if (r.ok && !r.redirect) { Game.state.gems += r.gems; Game.persist(); Bus.emit('change'); }
    return r;
  },
};
