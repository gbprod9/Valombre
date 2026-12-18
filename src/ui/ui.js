// Interface DOM : HUD, sac, compétences, profil, boutique, garde-robe, forge, PNJ.
const $ = s => document.querySelector(s);
const UI = {
  open: null, tab: 'skin', shopView: 'items', dirty: true, previews: [], busy: false, botView: 'menu',
  init() {
    this.mm = $('#minimap');
    this.mm.width = 320; this.mm.height = 232;
    // Minimap : petite par défaut, tap/clic pour l'agrandir (et inversement).
    const mapEl = document.getElementById('map');
    if (mapEl) mapEl.addEventListener('click', () => mapEl.classList.toggle('big'));
    this.acctMode = 'login'; this.acctError = null; this.acctBusy = false;
    Bus.on('change', () => { this.dirty = true; });
    Bus.on('toast', m => this.toast(m));
    Bus.on('open', id => this.show(id));
    Bus.on('levelup', e => {
      const b = $('#levelup');
      b.innerHTML = `<b>${t('levelup_level', { lvl: e.lvl })}</b><span>${skillName(e.sk)}</span>` + (e.unlocked.length ? `<i>${t('levelup_unlocked', { list: e.unlocked.join(', ') })}</i>` : '');
      b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      b.blur(); this.act(b.dataset.a, b.dataset.id);
    });
    // Etat de session au demarrage (mode connecte uniquement).
    AuthService.me().then(() => { this.dirty = true; });
    this.applyStaticI18n();
  },
  // Textes statiques du HTML (hint, dock, bouton Fermer, bascule de langue) :
  // ils vivent dans index.html avec data-i18n, on les traduit ici et a chaque bascule.
  applyStaticI18n() {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    const fs = document.getElementById('fs-btn');
    if (fs) fs.title = t('fs_title');
  },
  toast(m) {
    const d = document.createElement('div'); d.textContent = m; $('#toasts').appendChild(d);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => d.remove(), 2800);
  },
  show(id) { this.open = id; this.confirmId = null; this.dirty = true; if (id === 'bot') this.botView = 'menu'; $('#panel').hidden = !id; if (id) $('#panel-body').scrollTop = 0;
    // Le panneau « Zone dangereuse » est un avertissement informatif :
    // il ne coupe pas les touches enfoncées (le joueur garde le contrôle
    // et peut rebrousser chemin pendant qu'il le lit).
    if (id !== 'danger') Game.keys = {};
    // Panneau ouvert : le HUD du haut (portrait, quête, minimap) se cache
    // pour laisser toute la place au panneau ; il revient à la fermeture.
    const app = document.getElementById('app'); if (app) app.classList.toggle('panel-open', !!id); },
  act(a, id) {
    if (typeof sfxSafe === 'function') sfxSafe('click');
    const S = Game.state;
    switch (a) {
      case 'open': return this.show(this.open === id ? null : id);
      case 'close': return this.show(null);
      case 'equip': return Game.equip(id);
      case 'unequip': return Game.unequip(id);
      case 'use': return Game.use(id);
      case 'quickheal': return Game.use(S.inv.potion ? 'potion' : 'elixir');
      case 'craft': return Game.craft(RECIPES.find(r => r.out === id));
      case 'cook': return Game.cook(id);
      case 'sell': return Game.sell(id);
      case 'potion': return Game.buyPotion();
      case 'buytool': return Game.buyTool(id);
      case 'fullscreen': {
        const doc = document, app = document.getElementById('app');
        if (doc.fullscreenElement) { if (doc.exitFullscreen) doc.exitFullscreen(); break; }
        // iOS Safari n'a pas de plein écran pour les éléments (seulement la
        // vidéo) et itch.io peut bloquer la demande dans son iframe : on
        // l'essaie, et on explique en toast si ça ne passe pas.
        const req = app && (app.requestFullscreen || app.webkitRequestFullscreen);
        if (req) { try { const r = req.call(app); if (r && r.catch) r.catch(() => this.toast(t('fs_blocked'))); } catch (e) { this.toast(t('fs_blocked')); } }
        else this.toast(t('fs_unsupported'));
        break;
      }
      case 'bot-talk': {
        const b = Game.botTarget; if (!b) return this.show(null);
        b.say = pick(I18N.lang === 'en' ? BotManager.lines_en : BotManager.lines); b.sayT = 4;
        return this.show(null);
      }
      case 'bot-trade': this.botView = 'trade'; break;
      case 'bot-menu': this.botView = 'menu'; break;
      case 'bot-duel': {
        const b = Game.botTarget; this.show(null); Game.startDuel(b); break;
      }
      case 'bot-buy': {
        const b = Game.botTarget; if (!b) break;
        const price = Game.botBuyPrice(id);
        if (S.gold < price) { this.toast(t('bot_no_gold', { n: price })); break; }
        S.gold -= price; Game.give(id); Game.persist();
        break;
      }
      case 'tab': this.tab = id; break;
      case 'view': this.shopView = id; this.open = 'shop'; this.confirmId = null; break;
      case 'lang': setLang(I18N.lang === 'fr' ? 'en' : 'fr'); this.applyStaticI18n(); break;
      case 'wear': Shop.equip(id); this.toast(t('toast_equipped', { name: cosmeticName(id) })); break;
      case 'unwear': Shop.unequip(id); break;
      case 'ask': this.confirmId = id; break;
      case 'cancel': this.confirmId = null; break;
      case 'buy': {
        const p = THEME_PACKS.find(p => p.id === id);
        const ids = p ? p.items : [id], price = p ? Shop.packPrice(p) : COSMETICS[id].price;
        this.confirmId = null;
        if (Shop.buy(ids, price)) {
          this.toast(t('toast_bought_equipped', { name: p ? packName(p.id) : cosmeticName(id) }));
          FX.levelUp(Game.player, S.cosmetics.levelfx);
        } else { this.toast(t('toast_missing_gems', { n: price - S.gems })); this.shopView = 'gems'; }
        break;
      }
      case 'gems': {
        if (this.busy) return;
        this.busy = id; this.dirty = true;
        return Shop.buyGems(id).then(r => this.toast(r.redirect ? t('toast_redirect') : t('toast_gems_sim', { n: r.gems }))).catch(e => this.toast(e.message || t('toast_purchase_fail'))).finally(() => { this.busy = false; this.dirty = true; });
      }
      case 'acct-mode': this.acctMode = id; this.acctError = null; break;
      case 'login':
      case 'register': {
        if (this.acctBusy) return;
        const u = ($('#acct-user') || {}).value || '';
        const p = ($('#acct-pass') || {}).value || '';
        if (!u.trim() || !p) { this.acctError = t('acct_required'); break; }
        this.acctBusy = true; this.acctError = null; this.dirty = true;
        return AuthService[a](u.trim(), p).then(async () => {
          const sync = await SaveService.syncAfterLogin();
          if (sync && sync.serverSave) {
            const clean = Game.sanitize(sync.serverSave);
            Object.assign(Game.state, clean);
            Game.player.x = Game.state.x; Game.player.y = Game.state.y;
            Bus.emit('change');
          }
          this.toast(sync && sync.migrated ? t('toast_account_created') : t('toast_welcome_user', { name: AuthService.user.username }));
        }).catch(e => { this.acctError = e.message || t('acct_error'); })
          .finally(() => { this.acctBusy = false; this.dirty = true; });
      }
      case 'logout': {
        if (this.acctBusy) return;
        this.acctBusy = true;
        return AuthService.logout().then(() => {
          this.toast(t('toast_logout'));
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
    const it = ITEMS[id];
    // Hache / pioche / canne : icône SVG en fond (voir .ico-axe / .ico-pick /
    // .ico-rod dans style.css), pas d'emoji. Les autres gardent leurs glyphes
    // texte v3. Le repli '◆' évite d'afficher « undefined » si un futur slot
    // n'a pas de glyphe (le harnais, section T, balaye tous les ITEMS).
    if (it.slot === 'axe' || it.slot === 'pick' || it.slot === 'rod') return `<span class="ico ico-${it.slot}" style="--c:${it.color}"></span>`;
    const g = { res: '◆', use: '●', weapon: '⚔︎', body: '⛨︎', head: '♜︎' }[it.slot || it.type] || '◆';
    return `<span class="ico" style="--c:${it.color}">${g}</span>`;
  },
  itemInfo(id) {
    const it = ITEMS[id];
    return it.atk ? t('stat_atk', { n: it.atk }) : it.def ? t('stat_def', { n: it.def }) : it.speed ? t('stat_speed', { n: Math.round(it.speed * 100) }) : it.heal ? t('stat_heal', { n: it.heal }) : t('stat_res');
  },
  // Panneau d'avertissement de zone dangereuse (v4.5) : affiché une fois
  // par entrée dans la zone, avec le niveau recommandé.
  v_danger() {
    const z = Game.dangerZone;
    if (!z) return `<p class="empty"></p>`;
    return `<p class="lead">${t('danger_zone_body', { zone: zoneName(z), n: z.danger })}</p>
      <button class="wide" data-a="close">${t('close_btn')}</button>`;
  },
  v_bot() {
    const b = Game.botTarget;
    if (!b) return `<p class="empty">${t('bot_gone')}</p>`;
    if (this.botView === 'trade') return this.v_botTrade(b);
    return `<p class="lead">${t('bot_menu_lead', { name: b.name })}</p>
      <div class="list">
        <button class="wide" data-a="bot-talk">${t('bot_talk')}</button>
        <button class="wide" data-a="bot-trade">${t('bot_trade')}</button>
        <button class="wide" data-a="bot-duel">${t('bot_duel')}</button>
      </div>`;
  },
  v_botTrade(b) {
    const stock = Game.botStock(b);
    const inv = Object.entries(Game.state.inv);
    return `<button class="ghost wide" data-a="bot-menu">${t('bot_back')}</button>
      <h3>${t('bot_sells', { name: b.name })}</h3>
      <div class="list">${stock.map(id => `<div class="row">${this.icon(id)}<div><b>${itemName(id)}</b><small>${this.itemInfo(id)}</small></div><button data-a="bot-buy" data-id="${id}">${t('bot_buy', { n: Game.botBuyPrice(id) })}</button></div>`).join('')}</div>
      <h3>${t('sell_title')}</h3>${inv.length ? `<div class="list">${inv.map(([id, n]) => `<div class="row">${this.icon(id)}<div><b>${itemName(id)}</b> ×${n}</div><button class="ghost" data-a="sell" data-id="${id}">${t('sell_one', { n: ITEMS[id].sell })}</button></div>`).join('')}</div>` : `<p class="empty">${t('merchant_empty')}</p>`}`;
  },
  update() {
    const S = Game.state, mh = Game.maxHp();
    $('#hp i').style.width = Math.max(0, S.hp / mh * 100) + '%';
    $('#hp span').textContent = `${Math.ceil(Math.max(0, S.hp))} / ${mh}`;
    const z = curMap().zoneAt(Game.player.x / TILE | 0, Game.player.y / TILE | 0);
    $('#zone').textContent = z ? zoneName(z) : t('zone_fallback');
    if (!this.dirty) return;
    this.dirty = false;
    $('#gold').textContent = fmtNum(S.gold);
    $('#gems').textContent = fmtNum(S.gems);
    $('#potions').textContent = (S.inv.potion || 0) + (S.inv.elixir || 0);
    const q = QUESTS[S.quest];
    $('#quest').innerHTML = q ? `<small>${t('quest_line', { i: S.quest + 1, total: QUESTS.length, gold: q.gold })}</small>${questText(S.quest)}${q.n > 1 ? ` <b>${Math.min(S.qn, q.n)}/${q.n}</b>` : ''}` : `<small>${t('quests_done_title')}</small>${t('quests_done_text')}`;
    if (this.open) this.render();
  },
  render() {
    // Conserve le contenu tape dans le formulaire de compte entre deux rendus.
    let draft = null;
    if (this.open === 'account') {
      const u = $('#acct-user'), p = $('#acct-pass');
      if (u || p) draft = { user: u ? u.value : '', pass: p ? p.value : '' };
    }
    const titles = { bag: t('title_bag'), skills: t('title_skills'), profile: t('title_profile'), shop: t('title_shop'), wardrobe: t('title_wardrobe'), forge: t('title_forge'), cooking: t('title_cooking'), elder: npcNameById('elder'), merchant: npcNameById('merchant'), ranger: npcNameById('ranger'), guide: npcNameById('guide'), account: t('title_account'), danger: t('danger_zone_title'), bot: Game.botTarget ? Game.botTarget.name : '', achievements: t('title_achievements') };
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
      drawCharacter(c, { gear: Game.state.gear, cosmetics: p.cos, t, moving: !!p.cos.trail, walk: t * 9, tool: Game.lastTool });
      c.restore();
    }
  },
  look(cos, w, h) { return `<canvas data-look='${JSON.stringify(cos)}' data-w="${w}" data-h="${h}"></canvas>`; },
  v_bag() {
    const inv = Object.entries(Game.state.inv);
    if (!inv.length) return `<p class="empty">${t('bag_empty')}</p>`;
    return '<div class="list">' + inv.map(([id, n]) => {
      const it = ITEMS[id], info = it.atk ? t('stat_atk', { n: it.atk }) : it.def ? t('stat_def', { n: it.def }) : it.speed ? t('stat_speed', { n: Math.round(it.speed * 100) }) : it.hunger !== undefined ? t('stat_hunger', { n: it.hunger }) + (it.heal ? ' · ' + t('stat_heal', { n: it.heal }) : '') : it.heal ? t('stat_heal', { n: it.heal }) : t('stat_res');
      const btn = it.type === 'equip' ? `<button data-a="equip" data-id="${id}">${t('equip_btn')}</button>` : it.type === 'use' ? `<button data-a="use" data-id="${id}">${it.hunger !== undefined ? t('eat_btn') : t('use_btn')}</button>` : '';
      return `<div class="row">${this.icon(id)}<div><b>${itemName(id)}</b> ×${n}<small>${info}</small></div>${btn}</div>`;
    }).join('') + '</div>';
  },
  v_achievements() {
    const done = Game.state.achievements || [];
    return `<p class="note">${t('achievement_progress', { n: done.length, total: ACHIEVEMENTS.length })}</p>
      <div class="list">${ACHIEVEMENTS.map(a => {
        const has = done.includes(a.id);
        return `<div class="row ${has ? 'done' : 'locked'}"><div><b>${achievementName(a.id)}</b><small>${achievementDesc(a.id)}</small></div><span>${has ? t('achievement_unlocked') + ' · ' + t('achievement_reward', { n: a.gems }) : t('achievement_reward', { n: a.gems })}</span></div>`;
      }).join('')}</div>`;
  },
  v_skills() {
    return '<div class="list">' + Object.entries(SKILLS).map(([k, s]) => {
      const l = Game.level(k), x = Game.state.xp[k], a = xpFor(l), b = xpFor(l + 1);
      const next = k === 'smith' ? RECIPES.filter(r => r.lvl > l).map(r => [r.lvl, itemName(r.out)]) : Object.entries(NODES).filter(([, d]) => d.skill === k && d.lvl > l).map(([type, d]) => [d.lvl, nodeName(type)]);
      if (k === 'combat' && l < 10) next.push([10, t('crypt_unlock')]);
      return `<div class="skill"><div class="sk-top"><b>${skillName(k)}</b><em>${t('level_short', { n: l })}</em></div>
        <div class="meter"><i style="width:${(x - a) / (b - a) * 100}%;background:${s.color}"></i></div>
        <small>${x - a} / ${b - a} XP${next[0] ? t('skill_next', { lvl: next[0][0], name: next[0][1] }) : ''}</small></div>`;
    }).join('') + '</div>';
  },
  v_profile() {
    const S = Game.state, slots = { weapon: t('slot_weapon'), body: t('slot_body'), head: t('slot_head'), axe: t('slot_axe'), pick: t('slot_pick'), rod: t('slot_rod') };
    const pd = Game.packDmg();
    return `<div class="stage">${this.look(S.cosmetics, 280, 230)}</div>
      <div class="stats"><span>${t('stat_hp')} <b>${Game.maxHp()}</b></span><span>${t('stat_atk_label')} <b>${Game.atk()}</b></span><span>${t('stat_def_label')} <b>${Game.def()}</b></span>${pd.pct ? `<span>${t('stat_pack_dmg', { pct: pd.pct, pack: packName(pd.packId) })}</span>` : ''}</div>
      <h3>${t('equip_title')}</h3><div class="list">${Object.entries(slots).map(([k, n]) => S.gear[k]
        ? `<div class="row">${this.icon(S.gear[k])}<div><b>${itemName(S.gear[k])}</b><small>${n}</small></div><button class="ghost" data-a="unequip" data-id="${k}">${t('remove_btn')}</button></div>`
        : `<div class="row"><span class="ico off"></span><div><b>${t('empty_slot')}</b><small>${n}</small></div></div>`).join('')}</div>
      <h3>${t('appearance_title')}</h3><div class="list">${Object.entries(COSMETIC_SLOTS).map(([k, n]) => {
        const id = S.cosmetics[k];
        return `<div class="row"><div><b>${id ? cosmeticName(id) : t('none_word')}</b><small>${slotName(k)}</small></div>${id ? `<button class="ghost" data-a="unwear" data-id="${k}">${t('remove_btn')}</button>` : ''}</div>`;
      }).join('')}</div>
      <h3>${t('collection_title')}</h3><div class="list">${RARE_DROPS.map(r => {
        const owned = S.rareDrops.includes(r.item);
        const c = COSMETICS[r.item];
        const dot = c ? `<span class="ico" style="--c:${(c.look && c.look.body) || '#b36bff'}">◆</span>` : this.icon(r.item);
        return `<div class="row">${dot}<div><b>${rareDropName(r.item)}</b><small>${t('collection_from', { boss: mobName(r.boss) })} · ${owned ? t('collection_owned') : t('collection_missing')}</small></div></div>`;
      }).join('')}</div>
      <button class="wide" data-a="open" data-id="wardrobe">${t('open_wardrobe')}</button>
      <button class="wide danger" data-a="reset">${this.confirmId === 'reset' ? t('reset_confirm') : t('reset_game')}</button>`;
  },
  v_account() {
    if (!AuthService.enabled) {
      return `<p class="lead">${t('acct_guest_lead')}</p>
        <p class="note">${t('acct_guest_note')}</p>`;
    }
    if (AuthService.user) {
      return `<p class="lead">${t('acct_connected_lead', { name: `<b>${AuthService.user.username}</b>` })}</p>
        <p class="note">${t('acct_connected_note')}</p>
        <button class="wide" data-a="logout" ${this.acctBusy ? 'disabled' : ''}>${t('logout_btn')}</button>`;
    }
    const m = this.acctMode;
    return `<p class="note">${t('acct_intro')}</p>
      <div class="seg">${[['login', t('acct_login_tab')], ['register', t('acct_register_tab')]].map(([k, n]) => `<button data-a="acct-mode" data-id="${k}" class="${m === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <label class="field">${t('acct_user_label')}
        <input id="acct-user" type="text" autocomplete="username" maxlength="20" placeholder="${t('acct_user_ph')}">
      </label>
      <label class="field">${t('acct_pass_label')}
        <input id="acct-pass" type="password" autocomplete="${m === 'login' ? 'current-password' : 'new-password'}" placeholder="${t('acct_pass_ph')}">
      </label>
      ${this.acctError ? `<p class="error">${this.acctError}</p>` : ''}
      <button class="wide" data-a="${m}" ${this.acctBusy ? 'disabled' : ''}>${this.acctBusy ? t('acct_wait') : m === 'login' ? t('acct_login_btn') : t('acct_register_btn')}</button>`;
  },
  tabs(ownedOnly) {
    return `<div class="tabs">${Object.entries(COSMETIC_SLOTS).map(([k, n]) => `<button data-a="tab" data-id="${k}" class="${this.tab === k ? 'on' : ''}">${slotName(k)}</button>`).join('')}</div>`;
  },
  buyBtn(id, price) {
    return this.confirmId === id
      ? `<div class="confirm"><button data-a="buy" data-id="${id}">${t('confirm_btn')}</button><button class="ghost" data-a="cancel">${t('cancel_btn')}</button></div>`
      : `<button class="buy" data-a="ask" data-id="${id}"><span class="gem"></span>${fmtNum(price)}</button>`;
  },
  v_shop() {
    const S = Game.state, v = this.shopView;
    let h = `<div class="seg">${[['items', t('shop_tab_items')], ['packs', t('shop_tab_packs')], ['gems', t('shop_tab_gems')]].map(([k, n]) => `<button data-a="view" data-id="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (v === 'gems') {
      const note = !AuthService.enabled
        ? t('shop_gems_demo')
        : AuthService.user
          ? t('shop_gems_real')
          : t('shop_gems_login');
      return h + `<p class="note">${note}</p><div class="list">${GEM_PACKS.map(p => `
      <div class="gempack">${p.tag ? `<i>${gemPackTag(p.tag)}</i>` : ''}<span class="gem big"></span><div><b>${gemPackName(p.id)}</b><small>${fmtNum(p.gems)} ${t('gems_word')} · ${gemPackPrice(p.price)}</small></div>
      <button data-a="gems" data-id="${p.id}" ${this.busy ? 'disabled' : ''}>${this.busy === p.id ? t('paying') : t('buy_pack_btn')}</button></div>`).join('')}</div>`;
    }
    if (v === 'packs') return h + `<div class="list">${THEME_PACKS.map(p => {
      const cos = {}; p.items.forEach(id => { if (!['levelfx', 'critfx'].includes(COSMETICS[id].slot)) cos[COSMETICS[id].slot] = id; });
      const owned = p.items.every(id => Shop.owns(id));
      return `<div class="pack">${this.look(cos, 280, 175)}<b>${packName(p.id)}</b><small>${p.items.map(id => cosmeticName(id)).join(' · ')}</small>
        ${owned ? `<span class="owned">${t('owned_pack')}</span>` : this.buyBtn(p.id, Shop.packPrice(p))}</div>`;
    }).join('')}</div>`;
    return h + this.tabs() + `<div class="grid">${Object.entries(COSMETICS).filter(([, c]) => c.slot === this.tab && !c.dropOnly).map(([id, c]) => this.card(id, c)).join('')}</div>`;
  },
  card(id, c) {
    const on = Game.state.cosmetics[c.slot] === id;
    const btn = !Shop.owns(id) ? this.buyBtn(id, c.price) : on ? `<button class="ghost" data-a="unwear" data-id="${c.slot}">${t('remove_btn')}</button>` : `<button data-a="wear" data-id="${id}">${t('equip_btn')}</button>`;
    const test = ['levelfx', 'critfx'].includes(c.slot) ? `<button class="ghost" data-a="testfx" data-id="${id}">${t('try_fx')}</button>` : '';
    return `<div class="card" style="--r:${RARITY[c.rarity]}">${this.look({ ...Game.state.cosmetics, levelfx: null, critfx: null, [c.slot]: id }, 128, 132)}<b>${cosmeticName(id)}</b>${btn}${test}</div>`;
  },
  v_wardrobe() {
    const mine = Object.entries(COSMETICS).filter(([id, c]) => c.slot === this.tab && Shop.owns(id));
    return this.tabs() + (mine.length ? `<div class="grid">${mine.map(([id, c]) => this.card(id, c)).join('')}</div>`
      : `<p class="empty">${t('wardrobe_empty')}</p><button class="wide" data-a="view" data-id="items">${t('wardrobe_see_shop')}</button>`);
  },
  v_forge() {
    const lv = Game.level('smith'), inv = Game.state.inv;
    return `<p class="note">${t('forge_level', { n: lv })}</p><div class="list">${RECIPES.map(r => {
      const ok = lv >= r.lvl && Object.entries(r.in).every(([k, n]) => (inv[k] || 0) >= n);
      return `<div class="row ${lv < r.lvl ? 'locked' : ''}">${this.icon(r.out)}<div><b>${itemName(r.out)}</b><small>${lv < r.lvl ? t('forge_level_req', { n: r.lvl }) : Object.entries(r.in).map(([k, n]) => `${itemName(k)} ${inv[k] || 0}/${n}`).join(' · ')}</small></div>
        <button data-a="craft" data-id="${r.out}" ${ok ? '' : 'disabled'}>${t('forge_btn')}</button></div>`;
    }).join('')}</div>`;
  },
  v_cooking() {
    const lv = Game.level('cooking'), inv = Game.state.inv;
    const fail = Math.round(Game.cookFailChance() * 100);
    const rows = COOK_RECIPES.map(r => {
      const n = inv[r.in] || 0;
      return `<div class="row">${this.icon(r.out)}<div><b>${itemName(r.out)}</b><small>${itemName(r.in)} ${n}/1 · +${r.xp} XP</small></div>
        <button data-a="cook" data-id="${r.out}" ${n ? '' : 'disabled'}>${t('cook_btn')}</button></div>`;
    }).join('');
    return `<p class="note">${t('cook_level', { n: lv })}${fail ? ' · ' + t('cook_fail', { n: fail }) : ''}</p><div class="list">${rows}</div>`;
  },
  v_merchant() {
    const inv = Object.entries(Game.state.inv);
    const smith = Game.level('smith');
    // Une rangée d'équipement à vendre : verrouillée (Forge niveau requis)
    // tant que le niveau de Forge du joueur est sous celui de la recette.
    const gearRow = id => {
      const req = Game.reqLvl(id), locked = smith < req;
      return `<div class="row ${locked ? 'locked' : ''}">${this.icon(id)}<div><b>${itemName(id)}</b><small>${locked ? t('forge_level_req', { n: req }) : this.itemInfo(id)}</small></div><button data-a="buytool" data-id="${id}" ${locked ? 'disabled' : ''}>${t('merchant_buy', { n: ITEMS[id].sell * 2 })}</button></div>`;
    };
    const tools = ['axe1', 'axe2', 'axe3', 'axe4', 'axe5', 'pick1', 'pick2', 'pick3', 'pick4', 'pick5'];
    const gear = ['sword1', 'sword2', 'sword3', 'sword4', 'sword5', 'helm1', 'helm2', 'helm3', 'helm4', 'helm5', 'armor1', 'armor2', 'armor3', 'armor4', 'armor5'];
    return `<div class="list"><div class="row">${this.icon('potion')}<div><b>${itemName('potion')}</b><small>${t('stat_heal', { n: ITEMS.potion.heal })}</small></div><button data-a="potion">${t('merchant_buy_potion')}</button></div></div>
      <h3>${t('merchant_tools')}</h3><div class="list">${tools.map(gearRow).join('')}</div>
      <h3>${t('merchant_gear')}</h3><div class="list">${gear.map(gearRow).join('')}</div>
      <h3>${t('sell_title')}</h3>${inv.length ? `<div class="list">${inv.map(([id, n]) => `<div class="row">${this.icon(id)}<div><b>${itemName(id)}</b> ×${n}</div><button class="ghost" data-a="sell" data-id="${id}">${t('sell_one', { n: ITEMS[id].sell })}</button></div>`).join('')}</div>` : `<p class="empty">${t('merchant_empty')}</p>`}`;
  },
  v_elder() {
    return `<p class="lead">${t('elder_lead')}</p>
      <div class="list">${QUESTS.map((q, i) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${questText(i)}</b><small>${i < Game.state.quest ? t('quest_done') : t('quest_reward', { n: q.gold })}</small></div></div>`).join('')}</div>`;
  },
  v_ranger() {
    const qs = QUESTS.map((q, i) => ({ q, i })).filter(o => o.i >= 8);
    return `<p class="lead">${t('ranger_lead')}</p>
      <div class="list">${qs.map(({ q, i }) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${questText(i)}</b><small>${i < Game.state.quest ? t('quest_done') : t('quest_reward', { n: q.gold })}</small></div></div>`).join('')}</div>`;
  },
  v_guide() {
    const qs = QUESTS.map((q, i) => ({ q, i })).filter(o => o.i >= 14);
    return `<p class="lead">${t('guide_lead')}</p>
      <div class="list">${qs.map(({ q, i }) => `<div class="row quest ${i < Game.state.quest ? 'done' : i > Game.state.quest ? 'locked' : ''}"><div><b>${i + 1}. ${questText(i)}</b><small>${i < Game.state.quest ? t('quest_done') : t('quest_reward', { n: q.gold })}</small></div></div>`).join('')}</div>`;
  },
};
