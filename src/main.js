// Point d'entrée : entrées utilisateur + boucle de jeu.
(async () => {
  await Game.init();
  UI.init();
  Game.dailyBonus();
  if (!Game.hadSave) setTimeout(() => Bus.emit('toast', 'Bienvenue à Valombre ! Ta première quête : coupe 3 bûches dans la forêt, au nord.'), 700);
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
