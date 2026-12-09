// Silkbound — monetization: the shop (chitin + Telegram Stars), Premium subscription, AdsGram ads.
// Loaded after game.js: adds its methods to SilkboundGame.prototype (mixin) and uses helpers from SilkShared.
(function (global) {
  'use strict';

  const {
    t, escapeHtml, formatSpaceNum, setChitinText, isMapCleared,
    CHITIN_ICON, SPECIES_ORDER, SPIDER_CHITIN_PRICES, SPIDER_SPECIES, WEB_SKINS
  } = global.SilkShared;

  const CHITIN_PACKS = ['chitin_s', 'chitin_m', 'chitin_l'];

  // AdsGram interstitial between rounds (https://partner.adsgram.ai → block of type "Interstitial").
  // Empty block id = ads are off. Shown after every AD_EVERY_ROUNDS finished rounds (win or loss),
  // only once the player has reached map AD_FROM_MAP, never to Premium players.
  const ADSGRAM_BLOCK_ID = 'int-64521';
  // Rewarded block (type "Reward", numeric id): optional ad for x2 chitin after a round and for the offline catch.
  // Voluntary, so it is offered to everyone in Telegram, Premium included. Empty = button hidden.
  const ADSGRAM_REWARD_BLOCK_ID = '64522';
  const ADSGRAM_SDK_URL = 'https://sad.adsgram.ai/js/sad.min.js';
  const AD_EVERY_ROUNDS = 6;
  const AD_FROM_MAP = 3;

  const Monetization = {
    /** opts.returnTo: overlay to show again when the shop closes (default: the start screen); opts.focus: 'premium'. */
    openShopModal(opts = {}) {
      this.shopReturnEl = opts.returnTo || null;
      this.shopFocus = opts.focus || null;
      this.overlayEl.classList.add('hidden');
      if (this.shopReturnEl) this.shopReturnEl.classList.add('hidden');
      this.shopOverlayEl.classList.remove('hidden');
      this.shopListEl.innerHTML = '';

      this.renderShopList();
      this.loadStarCatalog().then(() => {
        if (!this.shopOverlayEl.classList.contains('hidden')) this.renderShopList();
      });
    },

    closeShopModal() {
      this.shopOverlayEl.classList.add('hidden');
      (this.shopReturnEl || this.overlayEl).classList.remove('hidden');
      this.shopReturnEl = null;
      this.shopFocus = null;
    },

    renderShopList() {
      const list = this.shopListEl;
      list.innerHTML = '';
      const stars = this.starsAvailable();
      const section = (title) => {
        const h = document.createElement('div');
        h.className = 'shop-section-title';
        h.textContent = title;
        list.appendChild(h);
      };
      const row = ({ swatchHtml, name, desc, cls = '', actions }) => {
        const el = document.createElement('div');
        el.className = 'skin-card ' + cls;
        el.innerHTML = `
          <div class="skin-left">
            ${swatchHtml}
            <div class="skin-meta">
              <span class="skin-name">${escapeHtml(name)}</span>
              <span class="skin-desc">${escapeHtml(desc)}</span>
            </div>
          </div>
          <div class="shop-actions"></div>`;
        const box = el.querySelector('.shop-actions');
        actions.forEach(({ html, cls: bcls, onClick, disabled }) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'skin-price ' + (bcls || '');
          b.innerHTML = html;
          if (disabled) b.disabled = true;
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            onClick();
          });
          box.appendChild(b);
        });
        list.appendChild(el);
        return el;
      };
      const starsBtn = (productId, onDone) => {
        const prod = this.starCatalog && this.starCatalog[productId];
        if (!stars || !prod) return null;
        const label = prod.subscription ? `${prod.stars} ⭐ / ${t('per_month')}` : `${prod.stars} ⭐`;
        return { html: label, cls: 'stars-price', onClick: () => this.buyWithStars(productId, onDone) };
      };

      // Premium: no ads, a Telegram Stars subscription renewed every 30 days
      if (stars && this.starCatalog && this.starCatalog.premium_sub) {
        section(t('shop_section_premium'));
        const sub = this.activeSubscription();
        const fmt = (ms) => new Date(ms).toLocaleDateString(global.I18n.getLang());
        let desc;
        let action;
        if (sub && !sub.canceled) {
          desc = t('premium_sub_active', { date: fmt(sub.until) });
          action = { html: t('premium_cancel_btn'), cls: 'owned', onClick: () => this.setSubscriptionCanceled(true) };
        } else if (sub) {
          desc = t('premium_sub_canceled', { date: fmt(sub.until) });
          action = { html: t('premium_resume_btn'), cls: 'stars-price', onClick: () => this.setSubscriptionCanceled(false) };
        } else {
          // no subscription: maybe ad-free for a while from the Supporter Pack
          desc = this.isPremium() ? t('premium_active', { date: fmt(this.profile.premiumUntil) }) : t('premium_sub_desc');
          action = starsBtn('premium_sub');
        }
        const el = row({
          swatchHtml: '<span class="skin-swatch supporter-swatch">💎</span>',
          name: t('premium_name'),
          desc,
          cls: 'supporter-card premium-card' + (sub ? ' equipped' : ''),
          actions: [action]
        });
        if (this.shopFocus === 'premium') {
          this.shopFocus = null;
          el.classList.add('pulse');
          setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
        }
      }

      // Supporter Pack
      if (stars && this.starCatalog && this.starCatalog.supporter) {
        section(t('shop_section_supporter'));
        const owned = !!this.profile.supporter;
        row({
          swatchHtml: '<span class="skin-swatch supporter-swatch">🎁</span>',
          name: t('supporter_name'),
          desc: t('supporter_desc', { chitin: this.starCatalog.supporter.amount })
            + (this.starCatalog.supporter.adFreeDays ? ' · ' + t('supporter_adfree', { days: this.starCatalog.supporter.adFreeDays }) : ''),
          cls: 'supporter-card' + (owned ? ' equipped' : ''),
          actions: [owned ? { html: t('shop_owned'), cls: 'owned', disabled: true, onClick: () => {} } : starsBtn('supporter')]
        });
      }

      // Web skins
      section(t('shop_section_skins'));
      WEB_SKINS.forEach((skin) => {
        const owned = (this.profile.ownedSkins || ['silver']).includes(skin.id);
        const equipped = (this.profile.equippedSkin || 'silver') === skin.id;
        if (skin.supporterOnly && !owned) return;
        let actions;
        if (equipped) actions = [{ html: t('skin_equipped'), cls: 'owned', disabled: true, onClick: () => {} }];
        else if (owned) actions = [{ html: t('skin_equip'), onClick: () => this.buyOrEquipSkin(skin) }];
        else {
          // Skins are sold only for chitin + Stars together
          const prod = this.starCatalog && this.starCatalog[`skin_${skin.id}`];
          const chitinPart = prod ? prod.chitin : skin.costChitin;
          const label = `${chitinPart} ${CHITIN_ICON} + ${prod ? prod.stars : skin.stars} ⭐`;
          actions = [{
            html: label,
            cls: 'stars-price',
            disabled: !stars || !prod,
            onClick: () => this.buySkinWithChitinAndStars(skin)
          }];
        }
        const el = row({
          swatchHtml: `<span class="skin-swatch" style="background:${skin.swatch}"></span>`,
          name: skin.name,
          desc: skin.desc,
          cls: equipped ? 'equipped' : '',
          actions
        });
        if (owned && !equipped) el.addEventListener('click', () => this.buyOrEquipSkin(skin));
      });

      // Spiders
      const lockedSpiders = SPECIES_ORDER.filter((id) => !this.isSpeciesUnlocked(id));
      if (lockedSpiders.length) {
        section(t('shop_section_spiders'));
        lockedSpiders.forEach((id) => {
          const spec = SPIDER_SPECIES[id];
          const actions = [{ html: `${SPIDER_CHITIN_PRICES[id]} ${CHITIN_ICON}`, onClick: () => this.buySpiderWithChitin(id) }];
          const sb = starsBtn(`spider_${id}`);
          if (sb) actions.push(sb);
          row({
            swatchHtml: `<span class="sp-dot ${spec.dotClass} shop-sp-dot"></span>`,
            name: spec.name,
            desc: spec.perk,
            actions
          });
        });
      }

      // Chitin packs
      if (stars && this.starCatalog) {
        const packs = CHITIN_PACKS.filter((id) => this.starCatalog[id]);
        if (packs.length) {
          section(t('shop_section_chitin'));
          packs.forEach((id) => {
            const prod = this.starCatalog[id];
            row({
              swatchHtml: `<span class="skin-swatch chitin-swatch">${CHITIN_ICON}</span>`,
              name: t('chitin_pack_name', { amount: prod.amount }),
              desc: t(`chitin_pack_desc_${id.slice(-1)}`),
              actions: [starsBtn(id)]
            });
          });
        }
      } else if (!stars) {
        const note = document.createElement('p');
        note.className = 'shop-note';
        note.textContent = t('shop_stars_tg_only');
        list.appendChild(note);
      }
    },

    /** Skins cost chitin + Stars: check the chitin part here, Telegram charges the Stars part. */
    buySkinWithChitinAndStars(skin) {
      const prod = this.starCatalog && this.starCatalog[`skin_${skin.id}`];
      if (!prod || !this.starsAvailable()) {
        this.showHint(t('shop_stars_tg_only'));
        return;
      }
      const have = this.profile.chitin || 0;
      if (have < prod.chitin) {
        this.sfx.haptic('warning');
        this.showHint(t('skin_need_chitin_hint', { cost: prod.chitin, have }), undefined, true);
        return;
      }
      this.buyWithStars(`skin_${skin.id}`, { chitin: prod.chitin });
    },

    buySpiderWithChitin(id) {
      const cost = SPIDER_CHITIN_PRICES[id];
      if (!cost || this.isSpeciesUnlocked(id)) return;
      if ((this.profile.chitin || 0) < cost) {
        this.sfx.haptic('warning');
        this.showHint(t('skin_need_chitin_hint', { cost, have: this.profile.chitin || 0 }), undefined, true);
        return;
      }
      this.profile.chitin -= cost;
      this.unlockSpecies(id);
      this.speciesId = id;
      this.saveProfile();
      this.afterPurchase();
      this.showAchievementToast(SPIDER_SPECIES[id].name);
    },

    afterPurchase() {
      if (this.spidersOverlayEl && this.isShown(this.spidersOverlayEl)) {
        setTimeout(() => this.renderSpidersScreen(this.speciesId), 0);
      }
      this.updateMetaUI();
      this.renderSpiderPicker();
      if (!this.running) this.resetGame();
      if (this.shopOverlayEl && !this.shopOverlayEl.classList.contains('hidden')) this.renderShopList();
    },

    // ---- Telegram Stars ----
    starsAvailable() {
      const tg = this.sfx.tg;
      return !!(tg && tg.initData && typeof tg.openInvoice === 'function' && this.isHttpOrigin()
        && (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast('6.1')));
    },

    async loadStarCatalog() {
      if (!this.starsAvailable()) return;
      if (this.starCatalog) return;
      try {
        const res = await fetch('/api/stars/catalog');
        const data = await res.json();
        if (data.ok) {
          this.starCatalog = {};
          data.products.forEach((p) => { this.starCatalog[p.id] = p; });
        }
      } catch (_) {}
    },

    starProductTitle(productId) {
      const prod = this.starCatalog && this.starCatalog[productId];
      if (!prod) return 'Silkbound';
      if (prod.kind === 'skin') return (WEB_SKINS.find((s) => s.id === prod.item) || {}).name || 'Web skin';
      if (prod.kind === 'spider') return SPIDER_SPECIES[prod.item] ? SPIDER_SPECIES[prod.item].name : 'Spider';
      if (prod.kind === 'chitin') return t('chitin_pack_name', { amount: prod.amount });
      if (prod.kind === 'premium') return t('premium_name');
      return t('supporter_name');
    },

    async buyWithStars(productId, extra = {}) {
      const tg = this.sfx.tg;
      if (!this.starsAvailable() || this.invoiceInFlight) return;
      this.invoiceInFlight = true;
      this.sfx.haptic('light');
      this.track('purchase_open', productId);
      try {
        const title = global.SilkIcons ? global.SilkIcons.stripEmoji(this.starProductTitle(productId)) : this.starProductTitle(productId);
        const res = await fetch('/api/stars/invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData, product: productId, chitin: extra.chitin || 0, title, description: t('stars_invoice_desc', { item: title }) })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          await this.syncStarPurchases();
          return;
        }
        if (res.status === 403 && data.error === 'map_not_cleared') {
          this.syncCampaignProgress();
          this.showHint(t('boss_sp_not_confirmed', { n: data.map }), 5, true);
          return;
        }
        if (!data.ok || !data.link) {
          this.showHint(t('stars_failed_hint'));
          return;
        }
        tg.openInvoice(data.link, (status) => {
          if (status === 'paid') {
            this.showHint(t('stars_paid_hint'), 3);
            // The bot receives the payment via webhook; poll a few times until it is recorded
            let tries = 0;
            const poll = async () => {
              tries += 1;
              const got = await this.syncStarPurchases();
              if (!got && tries < 6) setTimeout(poll, 1500);
            };
            setTimeout(poll, 800);
          } else if (status === 'failed') {
            this.showHint(t('stars_failed_hint'));
          }
        });
      } catch (_) {
        this.showHint(t('stars_failed_hint'));
      } finally {
        this.invoiceInFlight = false;
      }
    },

    // ---- Premium & AdsGram ----
    /** The player's Premium subscription while it is paid up: { product, until, canceled } or null. */
    activeSubscription() {
      const sub = this.profile.premiumSub;
      return sub && sub.until > Date.now() ? sub : null;
    },

    async setSubscriptionCanceled(cancel) {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || this.subRequestBusy) return;
      this.subRequestBusy = true;
      try {
        const res = await fetch('/api/stars/subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData, product: 'premium_sub', cancel })
        });
        const data = await res.json().catch(() => ({}));
        if (!data.ok) {
          this.showHint(t('stars_failed_hint'));
          return;
        }
        this.profile.premiumSub = data.subscription;
        this.saveProfile();
        this.showHint(t(cancel ? 'premium_canceled_hint' : 'premium_resumed_hint'), 4);
        if (this.isShown(this.shopOverlayEl)) this.renderShopList();
      } catch (_) {
        this.showHint(t('stars_failed_hint'));
      } finally {
        this.subRequestBusy = false;
      }
    },

    /** "💎 No ads — Premium" link on a result screen, for players who get interstitials. */
    offerPremiumUpsell(btnId, where) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const show = this.adsEligible() && this.starsAvailable();
      btn.classList.toggle('hidden', !show);
      btn.classList.remove('pulse');
      btn.onclick = null;
      if (!show) return;
      btn.textContent = t('premium_upsell');
      this.track('premium_offer', where);
      btn.onclick = () => {
        this.track('premium_click', where);
        this.sfx.haptic('light');
        this.openShopModal({ returnTo: btn.closest('.overlay'), focus: 'premium' });
      };
    },

    /**
     * Asks the server for an ad reward (it checks the AdsGram callback and the daily limit). AdsGram may call the
     * server a moment after the ad closes, so 'not_verified' is retried a few times. Returns the chitin granted.
     */
    async claimAdReward(where, amount) {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData) return 0;
      for (let attempt = 0; attempt < 7; attempt += 1) {
        try {
          const res = await fetch('/api/ads/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, where, amount })
          });
          const data = await res.json().catch(() => ({}));
          if (data.ok) return Number(data.chitin) || 0;
          if (res.status === 429) {
            this.showHint(t('ad_daily_limit'), 4);
            return 0;
          }
          if (res.status === 503) return amount; // server without a database (not set up yet): trust the SDK
          if (!(res.status === 409 && data.retry)) break;
        } catch (_) {
          // network hiccup: try again
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      this.showHint(t('ad_claim_failed'), 4);
      return 0;
    },

    isPremium() {
      return (this.profile.premiumUntil || 0) > Date.now();
    },

    /** Ads only inside Telegram, with a block id, for non-Premium players who have reached map AD_FROM_MAP. */
    adsEligible() {
      const tg = this.sfx.tg;
      return !!(ADSGRAM_BLOCK_ID && tg && tg.initData && this.isHttpOrigin()
        && !this.isPremium() && isMapCleared(this.profile, AD_FROM_MAP - 1));
    },

    /** Called when a round ends (campaign win or game over). Every AD_EVERY_ROUNDS-th round shows an interstitial. */
    countRoundForAd() {
      if (!this.adsEligible()) return;
      this.profile.adRounds = (this.profile.adRounds || 0) + 1;
      if (this.profile.adRounds < AD_EVERY_ROUNDS) return;
      this.profile.adRounds = 0;
      // let the result screen appear first; the ad covers it and the player returns to it
      clearTimeout(this.interstitialTimer);
      this.interstitialTimer = setTimeout(() => this.showInterstitialAd(), 900);
    },

    rewardedAvailable() {
      const tg = this.sfx.tg;
      return !!(ADSGRAM_REWARD_BLOCK_ID && tg && tg.initData && this.isHttpOrigin());
    },

    /** Plays a rewarded ad. Resolves true only if it was watched to the end. */
    async showRewardedAd() {
      if (this.adShowing || !this.rewardedAvailable()) return false;
      // the player chose to watch an ad now: skip the interstitial of this break
      clearTimeout(this.interstitialTimer);
      this.adShowing = true;
      let muted = false;
      try {
        const Adsgram = await this.loadAdsgram();
        if (!this.adRewardController) this.adRewardController = Adsgram.init({ blockId: ADSGRAM_REWARD_BLOCK_ID });
        this.sfx.setHidden(true);
        muted = true;
        const result = await this.adRewardController.show();
        return !!(result && result.done);
      } catch (err) {
        // skipped before the end, no fill or network error
        if (err && err.state === 'load') this.showHint(t('ad_unavailable_hint'));
        return false;
      } finally {
        if (muted) this.sfx.setHidden(document.hidden);
        this.adShowing = false;
      }
    },

    /** Shows the "watch an ad: +N chitin" button on a result screen (N = the reward just earned). */
    offerAdDouble(btnId, where, amount, onGranted) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const show = amount > 0 && this.rewardedAvailable();
      btn.classList.toggle('hidden', !show);
      btn.disabled = false;
      btn.onclick = null;
      if (!show) return;
      this.track('ad_rew_offer', where);
      setChitinText(btn, t('ad_double_btn', { chitin: formatSpaceNum(amount) }));
      btn.onclick = async () => {
        btn.disabled = true;
        const watched = await this.showRewardedAd();
        if (!watched) {
          btn.disabled = false;
          return;
        }
        btn.classList.add('hidden');
        this.profile.adRounds = 0;
        const granted = await this.claimAdReward(where, amount);
        if (granted <= 0) return;
        this.profile.chitin = (this.profile.chitin || 0) + granted;
        this.saveProfile();
        this.updateMetaUI();
        this.sfx.playReward();
        this.sfx.haptic('success');
        if (onGranted) onGranted(granted);
      };
    },

    loadAdsgram() {
      if (global.Adsgram) return Promise.resolve(global.Adsgram);
      if (!this.adsgramLoading) {
        this.adsgramLoading = new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = ADSGRAM_SDK_URL;
          s.async = true;
          s.onload = () => (global.Adsgram ? resolve(global.Adsgram) : reject(new Error('Adsgram missing')));
          s.onerror = () => {
            this.adsgramLoading = null; // retry on the next ad break
            reject(new Error('Adsgram SDK load failed'));
          };
          document.head.appendChild(s);
        });
      }
      return this.adsgramLoading;
    },

    async showInterstitialAd() {
      if (this.adShowing || !this.adsEligible()) return;
      this.adShowing = true;
      let muted = false;
      try {
        const Adsgram = await this.loadAdsgram();
        if (!this.adController) this.adController = Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
        this.sfx.setHidden(true); // pause music & sfx while the ad plays
        muted = true;
        await this.adController.show();
        this.track('ad_int');
      } catch (_) {
        // no fill, closed early or network error: just continue the game
        this.track('ad_int_fail');
      } finally {
        // right after an ad: draw attention to the way to turn them off
        ['btnPremiumUpsellVictory', 'btnPremiumUpsellRun'].forEach((id) => {
          const b = document.getElementById(id);
          if (b && !b.classList.contains('hidden')) b.classList.add('pulse');
        });
        if (muted) this.sfx.setHidden(document.hidden);
        this.adShowing = false;
      }
    },

    /** Applies Stars purchases from the server. Returns true if something new was granted. */
    async syncStarPurchases() {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || !this.isHttpOrigin()) return false;
      try {
        const res = await fetch('/api/stars/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData })
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (!data.ok) return false;
        let changed = false;
        const grantedNames = [];
        const owned = new Set(this.profile.ownedSkins || ['silver']);
        for (const pid of data.owned || []) {
          const [kind, item] = pid.split('_');
          if (kind === 'skin' && !owned.has(item)) {
            owned.add(item);
            changed = true;
          } else if (kind === 'spider' && !(this.profile.unlocked || []).includes(item) && SPIDER_SPECIES[item]) {
            this.unlockSpecies(item);
            changed = true;
          } else if (pid === 'supporter' && (!this.profile.supporter || !owned.has('aurora'))) {
            this.profile.supporter = true;
            owned.add('aurora');
            changed = true;
          }
        }
        this.profile.ownedSkins = [...owned];
        // A skin bought just now (or the Supporter Pack's Aurora skin) is equipped right away
        const boughtSkin = [...(data.newItems || [])].reverse()
          .map((pid) => (pid === 'supporter' ? 'aurora' : pid.startsWith('skin_') ? pid.slice(5) : null))
          .find((id) => id && owned.has(id));
        if (boughtSkin && this.profile.equippedSkin !== boughtSkin) {
          this.profile.equippedSkin = boughtSkin;
          changed = true;
        }
        (data.newItems || []).forEach((pid) => {
          if (this.starCatalog && this.starCatalog[pid]) grantedNames.push(this.starProductTitle(pid));
        });
        if (data.subscription !== undefined) {
          const sub = data.subscription;
          const cur = this.profile.premiumSub;
          if (JSON.stringify(sub) !== JSON.stringify(cur || null)) {
            this.profile.premiumSub = sub;
            changed = true;
          }
        }
        // Premium end date: the server ledger is the source of truth
        if (data.premiumUntil !== undefined) {
          const until = Number(data.premiumUntil) || 0;
          if (until !== (this.profile.premiumUntil || 0)) {
            this.profile.premiumUntil = until;
            changed = true;
          }
        }
        const newChitin = Number(data.newChitin) || 0;
        if (newChitin > 0) {
          this.profile.chitin = (this.profile.chitin || 0) + newChitin;
          changed = true;
        }
        // Chitin the player put towards a "chitin + Stars" skin purchase
        const spentChitin = Number(data.spentChitin) || 0;
        if (spentChitin > 0) {
          this.profile.chitin = Math.max(0, (this.profile.chitin || 0) - spentChitin);
          changed = true;
        }
        if (!changed && !(data.newItems || []).length) return false;
        this.saveProfile();
        this.afterPurchase();
        if ((data.newItems || []).length) {
          this.sfx.playReward();
          this.showHint(t('stars_granted_hint', { items: grantedNames.join(', ') || '⭐' }), 4);
        }
        return true;
      } catch (_) {
        return false;
      }
    },

    buyOrEquipSkin(skin) {
      const owned = (this.profile.ownedSkins || ['silver']).includes(skin.id);
      if (owned) {
        this.profile.equippedSkin = skin.id;
        this.saveProfile();
        this.sfx.haptic('light');
        this.openShopModal();
        return;
      }
      this.buySkinWithChitinAndStars(skin);
    },

    async claimOfflineCatchWithAd() {
      if (this.pendingOfflineChitin <= 0) return;
      const btn = document.getElementById('btnClaimOfflineAd');
      if (btn) btn.disabled = true;
      const watched = await this.showRewardedAd();
      if (btn) btn.disabled = false;
      if (!watched) return;
      const bonus = await this.claimAdReward('offline', this.pendingOfflineChitin);
      this.claimOfflineCatch(bonus); // the catch itself is paid even if the bonus was refused
    },
  };

  Object.assign(global.SilkboundGame.prototype, Monetization);
})(window);
