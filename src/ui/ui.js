// Interface DOM : HUD, sac, compétences, profil, boutique, garde-robe, forge, PNJ.
const $ = s => document.querySelector(s);
const UI = {
  open: null, tab: 'skin', shopView: 'items', dirty: true, previews: [], busy: false,
  init() {
    this.mm = $('#minimap');
    this.mm.width = WorldMap.W * 2; this.mm.height = WorldMap.H * 2;
    this.acctMode = 'login'; this.acctError = null; this.acctBusy = false;
    Bus.on('change', () => { this.dirty = true; });
    Bus.on('toast', m => this.toast(m));
    Bus.on('open', id => this.show(id));
    Bus.on('levelup', e => {
      const b = $('#levelup');
      b.innerHTML = `<b>Niveau ${e.lvl}</b><span>${SKILLS[e.sk].name}</span>` + (e.unlocked.length ? `<i>Débloqué : ${e.unlocked.join(', ')}</i>` : '');
      b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      b.blur(); this.act(b.dataset.a, b.dataset.id);
    });
    // Etat de session au demarrage (mode connecte uniquement).
    AuthService.me().then(() => { this.dirty = true; });
  },
  toast(m) {
    const d = document.createElement('div'); d.textContent = m; $('#toasts').appendChild(d);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => d.remove(), 2800);
  },
  show(id) { this.open = id; this.confirmId = null; this.dirty = true; $('#panel').hidden = !id; if (id) $('#panel-body').scrollTop = 0; Game.keys = {}; },
  act(a, id) {
    const S = Game.state;
    switch (a) {
      case 'open': return this.show(this.open === id ? null : id);
      case 'close': return this.show(null);
      case 'equip': return Game.equip(id);
      case 'unequip': return Game.unequip(id);
      case 'use': return Game.use(id);
      case 'quickheal': return Game.use(S.inv.potion ? 'potion' : 'elixir');
      case 'craft': return Game.craft(RECIPES.find(r => r.out === id));
      case 'sell': return Game.sell(id);
      case 'potion': return Game.buyPotion();
      case 'tab': this.tab = id; break;
      case 'view': this.shopView = id; this.open = 'shop'; this.confirmId = null; break;
      case 'wear': Shop.equip(id); this.toast(`Équipé : ${COSMETICS[id].name}`); break;
      case 'unwear': Shop.unequip(id); break;
      case 'ask': this.confirmId = id; break;
      case 'cancel': this.confirmId = null; break;
      case 'buy': {
        const p = THEME_PACKS.find(p => p.id === id);
        const ids = p ? p.items : [id], price = p ? Shop.packPrice(p) : COSMETICS[id].price;
        this.confirmId = null;
        if (Shop.buy(ids, price)) {
          this.toast(`${p ? p.name : COSMETICS[id].name} : acheté et équipé`);
          FX.levelUp(Game.player, S.cosmetics.levelfx);
        } else { this.toast(`Il te manque ${price - S.gems} gemmes`); this.shopView = 'gems'; }
        break;
      }
      case 'gems': {
        if (this.busy) return;
        this.busy = id; this.dirty = true;
        return Shop.buyGems(id).then(r => this.toast(r.redirect ? 'Redirection vers le paiement securise…' : `+${r.gems} gemmes (achat simule)`)).catch(e => this.toast(e.message || 'Achat impossible pour le moment')).finally(() => { this.busy = false; this.dirty = true; });
      }
      case 'acct-mode': this.acctMode = id; this.acctError = null; break;
      case 'login':
      case 'register': {
        if (this.acctBusy) return;
        const u = ($('#acct-user') || {}).value || '';
        const p = ($('#acct-pass') || {}).value || '';
        if (!u.trim() || !p) { this.acctError = 'Nom de joueur et mot de passe requis.'; break; }
        this.acctBusy = true; this.acctError = null; this.dirty = true;
        return AuthService[a](u.trim(), p).then(async () => {
          const sync = await SaveService.syncAfterLogin();
          if (sync && sync.serverSave) {
            const clean = Game.sanitize(sync.serverSave);
            Object.assign(Game.state, clean);
            Game.player.x = Game.state.x; Game.player.y = Game.state.y;
            Bus.emit('change');
          }
          this.toast(sync && sync.migrated ? 'Compte cree, progression envoyee sur le serveur.' : `Bienvenue, ${AuthService.user.username}.`);
        }).catch(e => { this.acctError = e.message || 'Erreur de connexion.'; })
          .finally(() => { this.acctBusy = false; this.dirty = true; });
      }
      case 'logout': {
        if (this.acctBusy) return;
        this.acctBusy = true;
        return AuthService.logout().then(() => {
          this.toast('Deconnecte. Ta progression reste sauvegardee dans ce navigateur.');
        }).finally(() => { this.acctBusy = false; this.dirty = true; });
      }
      case 'testfx': {
        const c = COSMETICS[id]; this.show(null);
        setTimeout(() => c.slot === 'critfx' ? FX.crit(Game.player.x + 70, Game.player.y, id) : FX.levelUp(Game.player, id), 350); break;
      }
      case 'reset':
        if (this.confirmId !== 'reset') { this.confirmId = 'reset'; break; }
        Game.resetting = true; return SaveService.clear().then(() => location.reload());
    }
    this.dirty = true;
  },
  icon(id) {
    const it = ITEMS[id], g = { res: '◆', use: '●', weapon: '⚔︎', body: '⛨︎', head: '♜︎' }[it.slot || it.type];
    return `<span class="ico" style="--c:${it.color}">${g}</span>`;
  },
  update() {
    const S = Game.state, mh = Game.maxHp();
    $('#hp i').style.width = Math.max(0, S.hp / mh * 100) + '%';
    $('#hp span').textContent = `${Math.ceil(Math.max(0, S.hp))} / ${mh}`;
    const z = WorldMap.zoneAt(Game.player.x / TILE | 0, Game.player.y / TILE | 0);
    $('#zone').textContent = z ? z.name : 'Terres de Valombre';
    if (!this.dirty) return;
    this.dirty = false;
    $('#gold').textContent = S.gold.toLocaleString('fr-CA');
    $('#gems').textContent = S.gems.toLocaleString('fr-CA');
    $('#potions').textContent = (S.inv.potion || 0) + (S.inv.elixir || 0);
    const q = QUESTS[S.quest];
    $('#quest').innerHTML = q ? `<small>Quête ${S.quest + 1}/${QUESTS.length} · +${q.gold} or</small>${q.text}${q.n > 1 ? ` <b>${Math.min(S.qn, q.n)}/${q.n}</b>` : ''}` : '<small>Quêtes terminées</small>Tu es la légende de Valombre';
    if (this.open) this.render();
  },
  render() {
    // Conserve le contenu tape dans le formulaire de compte entre deux rendus.
    let draft = null;
    if (this.open === 'account') {
      const u = $('#acct-user'), p = $('#acct-pass');
      if (u || p) draft = { user: u ? u.value : '', pass: p ? p.value : '' };
    }
    const titles = { bag: 'Sac', skills: 'Compétences', profile: 'Personnage', shop: 'Boutique', wardrobe: 'Garde-robe', forge: 'Forge', elder: 'Aldric l\'Ancien', merchant: 'Mira la Marchande', ranger: 'Sylvain le Rôdeur', guide: 'Nils le Guide', account: 'Compte' };
    $('#panel-title').textContent = titles[this.open];
    $('#panel-body').innerHTML = this['v_' + this.open]();
    if (draft) {
      const u = $('#acct-user'), p = $('#acct-pass');
      if (u) u.value = draft.user;
      if (p) p.value = draft.pass;
    }
    this.previews = [...document.querySelectorAll('canvas[data-look]')].map(cv => {
      const d = Math.min(devicePixelRatio || 1, 2), w = +cv.dataset.w, h = +cv.dataset.h;
      cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      return { cv, c: cv.getContext('2d'), d, w, h, cos: JSON.parse(cv.dataset.look) };
    });
  },
  drawPreviews(t) {
    if (!this.open) return;
    for (const p of this.previews) {
      const c = p.c; c.setTransform(p.d, 0, 0, p.d, 0, 0); c.clearRect(0, 0, p.w, p.h);
      const s = p.h / 150;
      c.save(); c.translate(p.w / 2 + (p.cos.pet ? 16 * s : 0), p.h * .84); c.scale(s, s);
      const tc = p.cos.trail && COSMETICS[p.cos.trail];
      if (tc) for (let i = 0; i < 9; i++) {
        const k = (t * .6 + i / 9) % 1, col = tc.colors;
        c.globalAlpha = 1 - k; c.fillStyle = col[i % col.length]; c.beginPath(); c.arc(-14 - k * 55, -k * 28 + Math.sin(i * 2) * 7, 5 * (1 - k) + 1.5, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      const fx = p.cos.levelfx || p.cos.critfx;
      const fxc = fx && COSMETICS[fx];
      if (fxc) for (let i = 0; i < 26; i++) {
        const k = (t * .7 + i / 26) % 1, a = i * 2.4, col = fxc.colors;
        c.globalAlpha = 1 - k; c.fillStyle = col[i % col.length]; c.beginPath(); c.arc(Math.cos(a) * k * 65, -48 + Math.sin(a) * k * 65, 3.5, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      if (p.cos.pet) { c.save(); c.translate(-48, 2); drawPet(c, p.cos.pet, t, 1, false); c.restore(); }
      drawCharacter(c, { gear: Game.state.gear, cosmetics: p.cos, t, moving: !!p.cos.trail, walk: t * 9 });
      c.restore();
    }
  },
  look(cos, w, h) { return `<canvas data-look='${JSON.stringify(cos)}' data-w="${w}" data-h="${h}"></canvas>`; },
  v_bag() {
    const inv = Object.entries(Game.state.inv);
    if (!inv.length) return '<p class="empty">Ton sac est vide. Va couper un arbre au nord.</p>';
    return '<div class="list">' + inv.map(([id, n]) => {
      const it = ITEMS[id], info = it.atk ? `+${it.atk} attaque` : it.def ? `+${it.def} défense` : it.heal ? `Soigne ${it.heal} PV` : 'Ressource';
      const btn = it.type === 'equip' ? `<button data-a="equip" data-id="${id}">Équiper</button>` : it.type === 'use' ? `<button data-a="use" data-id="${id}">Boire</button>` : '';
      return `<div class="row">${this.icon(id)}<div><b>${it.name}</b> ×${n}<small>${info}</small></div>${btn}</div>`;
    }).join('') + '</div>';
  },
  v_skills() {
    return '<div class="list">' + Object.entries(SKILLS).map(([k, s]) => {
      const l = Game.level(k), x = Game.state.xp[k], a = xpFor(l), b = xpFor(l + 1);
      const next = k === 'smith' ? RECIPES.filter(r => r.lvl > l).map(r => [r.lvl, ITEMS[r.out].name]) : Object.values(NODES).filter(d => d.skill === k && d.lvl > l).map(d => [d.lvl, d.name]);
      if (k === 'combat' && l < 10) next.push([10, 'Crypte du Dragon']);
      return `<div class="skill"><div class="sk-top"><b>${s.name}</b><em>Niv. ${l}</em></div>
        <div class="meter"><i style="width:${(x - a) / (b - a) * 100}%;background:${s.color}"></i></div>
        <small>${x - a} / ${b - a} XP${next[0] ? ` · Niv. ${next[0][0]} : ${next[0][1]}` : ''}</small></div>`;
    }).join('') + '</div>';
  },
  v_profile() {
    const S = Game.state, slots = { weapon: 'Arme', body: 'Armure', head: 'Casque' };
    return `<div class="stage">${this.look(S.cosmetics, 280, 230)}</div>
      <div class="stats"><span>PV <b>${Game.maxHp()}</b></span><span>Attaque <b>${Game.atk()}</b></span><span>Défense <b>${Game.def()}</b></span></div>
      <h3>Équipement</h3><div class="list">${Object.entries(slots).map(([k, n]) => S.gear[k]
        ? `<div class="row">${this.icon(S.gear[k])}<div><b>${ITEMS[S.gear[k]].name}</b><small>${n}</small></div><button class="ghost" data-a="unequip" data-id="${k}">Retirer</button></div>`
        : `<div class="row"><span class="ico off"></span><div><b>Vide</b><small>${n}</small></div></div>`).join('')}</div>
      <h3>Apparence</h3><div class="list">${Object.entries(COSMETIC_SLOTS).map(([k, n]) => {
        const id = S.cosmetics[k];
        return `<div class="row"><div><b>${id ? COSMETICS[id].name : 'Aucun'}</b><small>${n}</small></div>${id ? `<button class="ghost" data-a="unwear" data-id="${k}">Retirer</button>` : ''}</div>`;
      }).join('')}</div>
      <button class="wide" data-a="open" data-id="wardrobe">Ouvrir la garde-robe</button>
      <button class="wide danger" data-a="reset">${this.confirmId === 'reset' ? 'Confirmer : tout effacer' : 'Recommencer la partie'}</button>`;
  },
  v_account() {
    if (!AuthService.enabled) {
      return `<p class="lead">Tu joues en invité.</p>
        <p class="note">Ta progression est sauvegardee dans ce navigateur uniquement. Pour la retrouver sur un autre appareil et acheter des gemmes pour vrai, il faut jouer sur le serveur Valombre.</p>`;
    }
    if (AuthService.user) {
      return `<p class="lead">Connecté en tant que <b>${AuthService.user.username}</b>.</p>
        <p class="note">Ta progression est sauvegardee sur le serveur : elle te suit sur tous tes appareils. Une copie reste aussi dans ce navigateur.</p>
        <button class="wide" data-a="logout" ${this.acctBusy ? 'disabled' : ''}>Se déconnecter</button>`;
    }
    const m = this.acctMode;
    return `<p class="note">Un compte sauvegarde ta progression sur le serveur et permet d'acheter des gemmes pour vrai (Stripe, mode test). Sans compte, tu joues en invité : tout reste dans ce navigateur.</p>
      <div class="seg">${[['login', 'Connexion'], ['register', 'Créer un compte']].map(([k, n]) => `<button data-a="acct-mode" data-id="${k}" class="${m === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <label class="field">Nom de joueur
        <input id="acct-user" type="text" autocomplete="username" maxlength="20" placeholder="3 à 20 caractères">
      </label>
      <label class="field">Mot de passe
        <input id="acct-pass" type="password" autocomplete="${m === 'login' ? 'current-password' : 'new-password'}" placeholder="8 caractères minimum">
      </label>
      ${this.acctError ? `<p class="error">${this.acctError}</p>` : ''}
      <button class="wide" data-a="${m}" ${this.acctBusy ? 'disabled' : ''}>${this.acctBusy ? 'Patiente…' : m === 'login' ? 'Se connecter' : 'Créer mon compte'}</button>`;
  },
  tabs(ownedOnly) {
    return `<div class="tabs">${Object.entries(COSMETIC_SLOTS).map(([k, n]) => `<button data-a="tab" data-id="${k}" class="${this.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  },
  buyBtn(id, price) {
    return this.confirmId === id
      ? `<div class="confirm"><button data-a="buy" data-id="${id}">Confirmer</button><button class="ghost" data-a="cancel">Annuler</button></div>`
      : `<button class="buy" data-a="ask" data-id="${id}"><span class="gem"></span>${price.toLocaleString('fr-CA')}</button>`;
  },
  v_shop() {
    const S = Game.state, v = this.shopView;
    let h = `<div class="seg">${[['items', 'Cosmétiques'], ['packs', 'Packs'], ['gems', 'Gemmes']].map(([k, n]) => `<button data-a="view" data-id="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (v === 'gems') {
      const note = !AuthService.enabled
        ? 'Mode démo : aucun paiement réel n\'est effectué.'
        : AuthService.user
          ? 'Paiement réel par carte, via Stripe (mode test). Les gemmes sont créditées après confirmation du paiement.'
          : 'Connecte-toi depuis le menu Compte pour payer pour vrai. Sans connexion, l\'achat reste simulé.';
      return h + `<p class="note">${note}</p><div class="list">${GEM_PACKS.map(p => `
      <div class="gempack">${p.tag ? `<i>${p.tag}</i>` : ''}<span class="gem big"></span><div><b>${p.name}</b><small>${p.gems.toLocaleString('fr-CA')} gemmes · ${p.price}</small></div>
      <button data-a="gems" data-id="${p.id}" ${this.busy ? 'disabled' : ''}>${this.busy === p.id ? 'Paiement…' : 'Acheter un pack'}</button></div>`).join('')}</div>`;
    }
    if (v === 'packs') return h + `<div class="list">${THEME_PACKS.map(p => {
      const cos = {}; p.items.forEach(id => { if (!['levelfx', 'critfx'].includes(COSMETICS[id].slot)) cos[COSMETICS[id].slot] = id; });
      const owned = p.items.every(id => Shop.owns(id));
      return `<div class="pack">${this.look(cos, 280, 175)}<b>${p.name}</b><small>${p.items.map(id => COSMETICS[id].name).join(' · ')}</small>
        ${owned ? '<span class="owned">Dans ta garde-robe</span>' : this.buyBtn(p.id, Shop.packPrice(p))}</div>`;
    }).join('')}</div>`;
    return h + this.tabs() + `<div class="grid">${Object.entries(COSMETICS).filter(([, c]) => c.slot === this.tab).map(([id, c]) => this.card(id, c)).join('')}</div>`;
  },
  card(id, c) {
    const on = Game.state.cosmetics[c.slot] === id;
    const btn = !Shop.owns(id) ? this.buyBtn(id, c.price) : on ? `<button class="ghost" data-a="unwear" data-id="${c.slot}">Retirer</button>` : `<button data-a="wear" data-id="${id}">Équiper</button>`;
    const test = ['levelfx', 'critfx'].includes(c.slot) ? `<button class="ghost" data-a="testfx" data-id="${id}">Essayer en jeu</button>` : '';
    return `<div class="card" style="--r:${RARITY[c.rarity]}">${this.look({ ...Game.state.cosmetics, levelfx: null, critfx: null, [c.slot]: id }, 128, 132)}<b>${c.name}</b>${btn}${test}</div>`;
  },
  v_wardrobe() {
    const mine = Object.entries(COSMETICS).filter(([id, c]) => c.slot === this.tab && Shop.owns(id));
    return this.tabs() + (mine.length ? `<div class="grid">${mine.map(([id, c]) => this.card(id, c)).join('')}</div>`
      : `<p class="empty">Rien dans cette catégorie pour l'instant.</p><button class="wide" data-a="view" data-id="items">Voir la boutique</button>`);
  },
  v_forge() {
    const lv = Game.level('smith'), inv = Game.state.inv;
    return `<p class="note">Forge niveau ${lv}</p><div class="list">${RECIPES.map(r => {
      const ok = lv >= r.lvl && Object.entries(r.in).every(([k, n]) => (inv[k] || 0) >= n);
      return `<div class="row ${lv < r.lvl ? 'locked' : ''}">${this.icon(r.out)}<div><b>${ITEMS[r.out].name}</b><small>${lv < r.lvl ? `Forge niveau ${r.lvl} requis` : Object.entries(r.in).map(([k, n]) => `${ITEMS[k].name} ${inv[k] || 0}/${n}`).join(' · ')}</small></div>
        <button data-a="craft" data-id="${r.out}" ${ok ? '' : 'disabled'}>Forger</button></div>`;
    }).join('')}</div>`;
  },
  v_merchant() {
    const inv = Object.entries(Game.state.inv);
    return `<div class="list"><div class="row">${this.icon('potion')}<div><b>Potion</b><small>Soigne 45 PV</small></div><button data-a="potion">Acheter · 30 or</button></div></div>
      <h3>Vendre</h3>${inv.length ? `<div class="list">${inv.map(([id, n]) => `<div class="row">${this.icon(id)}<div><b>${ITEMS[id].name}</b> ×${n}</div><button class="ghost" data-a="sell" data-id="${id}">Vendre 1 · ${ITEMS[id].sell} or</button></div>`).join('')}</div>` : '<p class="empty">Rien à vendre pour l\'instant.</p>'}`;
  },
  v_elder() {
    return `<p class="lead">Valombre dormait en paix, jusqu'à ce qu'Ignarok s'installe dans la Crypte. Fais-toi les bras, forge ton équipement, et reviens-nous en héros.</p>
      <div class="list">${QUESTS.map((q, i) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${q.text}</b><small>${i < Game.state.quest ? 'Terminée' : `Récompense : ${q.gold} or`}</small></div></div>`).join('')}</div>`;
  },
  v_ranger() {
    const qs = QUESTS.map((q, i) => ({ q, i })).filter(o => o.i >= 8);
    return `<p class="lead">La Forêt Sombre s'étend à l'est, au-delà de la mine. Les bois y sont noirs comme la nuit, et les tréants n'aiment pas les visiteurs. Au sud, sous nos pieds, les Mines Profondes : l'obsidienne y brille, mais les golems et le Spectre montent la garde. Reviens me voir quand tu auras fait tes preuves.</p>
      <div class="list">${qs.map(({ q, i }) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${q.text}</b><small>${i < Game.state.quest ? 'Terminée' : `Récompense : ${q.gold} or`}</small></div></div>`).join('')}</div>`;
  },
  v_guide() {
    const qs = QUESTS.map((q, i) => ({ q, i })).filter(o => o.i >= 14);
    return `<p class="lead">Bienvenue au bout du monde, voyageur. Au nord, les Cimes Gelées : le bois givré et la glace éternelle y attendent les bûcherons et les mineurs aguerris, mais les loups de givre, les yétis et le Roi des Glaces lui-même montent la garde. Au sud, le Marais des Brumes : le bois de brume et les cristaux de brume y poussent entre les feux follets et les hydres. Forge la Lame du Roi des Glaces à l'enclume du village, et reviens me raconter ta victoire.</p>
      <div class="list">${qs.map(({ q, i }) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${q.text}</b><small>${i < Game.state.quest ? 'Terminée' : `Récompense : ${q.gold} or`}</small></div></div>`).join('')}</div>`;
  },
};
