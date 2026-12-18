// Point d'entrée : entrées utilisateur + boucle de jeu.
(async () => {
  await Game.init();
  // Retour de Stripe Checkout : recharger la sauvegarde serveur (les gemmes
  // sont creditees par le webhook, avec un court delai possible). Fait AVANT
  // le bonus quotidien et la boucle de sauvegarde, pour ne pas ecraser le
  // credit du webhook avec l'ancienne sauvegarde locale.
  const params = new URLSearchParams(location.search);
  if (params.get('checkout') === 'success') {
    const before = Game.state.gems;
    let serverSave = null;
    for (let i = 0; i < 8; i++) {
      serverSave = await SaveService.reloadFromServer();
      if (serverSave && serverSave.gems > before) break;
      await new Promise(r => setTimeout(r, 1500));
    }
    if (serverSave) {
      Object.assign(Game.state, Game.sanitize(serverSave));
      // v4.7 : resync carte + position apres sanitize. Si la sauvegarde
      // serveur est sur une autre carte, on rouvre cette carte (mobs et
      // minimap de la carte, pas ceux de la surface).
      if (Game.state.map !== Game.player.map) Game.switchMap(Game.state.map, Game.state.x, Game.state.y, { silent: true });
      else { Game.player.x = Game.state.x; Game.player.y = Game.state.y; }
      Bus.emit('change');
      if (Game.state.gems > before) {
        setTimeout(() => Bus.emit('toast', t('pay_confirmed', { n: Game.state.gems - before })), 700);
      }
    }
    history.replaceState(null, '', location.pathname);
  } else if (params.get('checkout') === 'cancelled') {
    setTimeout(() => Bus.emit('toast', t('pay_cancelled')), 700);
    history.replaceState(null, '', location.pathname);
  }
  UI.init();
  Game.dailyBonus();
  if (!Game.hadSave) setTimeout(() => Bus.emit('toast', t('welcome_toast')), 700);
  const cv = $('#game');
  Renderer.init(cv);
  // iOS : aucun texte sélectionnable (sélection bleue + menu Copier/Traduire),
  // pas de menu contextuel au toucher prolongé, pas de zoom double-tap.
  addEventListener('selectstart', e => e.preventDefault());
  addEventListener('contextmenu', e => { if (e.target.closest('#app')) e.preventDefault(); });
  addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('dblclick', e => { if (e.target.closest('#app')) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (UI.open) return UI.show(null);
    const r = cv.getBoundingClientRect();
    Game.interactAt(...Renderer.toW(e.clientX - r.left, e.clientY - r.top));
    $('#hint').hidden = true;
  });
  // e.code = position physique : WASD fonctionne aussi en ZQSD sur clavier AZERTY.
  addEventListener('keydown', e => {
    if (e.code === 'Escape') return UI.show(null);
    if (UI.open) return;
    Game.keys[e.code] = true;
    if (/Arrow/.test(e.code)) e.preventDefault();
    $('#hint').hidden = true;
  });
  addEventListener('keyup', e => { Game.keys[e.code] = false; });
  addEventListener('blur', () => { Game.keys = {}; });
  addEventListener('pagehide', () => Game.persist());
  setInterval(() => Game.persist(), 5000);
  Game.syncQuest();
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    Game.update(dt); FX.update(dt);
    Renderer.frame(dt); UI.update(); UI.drawPreviews(now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
