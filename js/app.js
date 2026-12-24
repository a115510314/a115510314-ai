/* ==========================================================================
   Alan Turing App Website — Interactive Client Logic (Vanilla ES6)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_CART = 'turing_app_cart_v1';
  const STORAGE_THEME = 'turing_app_theme_v1';
  const FREE_SHIP_THRESHOLD = 1500;

  const PRODUCTS = [
    {
      id: 'enigma-model',
      name: '恩尼格瑪密碼機模型',
      image: 'images/turing_item1.jpg',
      alt: '恩尼格瑪密碼機桌上模型',
      desc: '1:4 精密比例復刻，重現二戰經典轉子加密機制，可手動轉動體驗基礎字母替換加密原理。',
      material: '實木與黃銅合金',
      weight: '1.2 公斤',
      originalPrice: 3600,
      price: 2800
    },
    {
      id: 'turing-tote',
      name: '「機器能思考嗎？」帆布包',
      image: 'images/turing_item2.jpg',
      alt: '圖靈測試經典帆布包',
      desc: '印有 1950 年論文《計算機器與智能》經典提問與圖靈機紙帶圖騰，大容量設計輕鬆裝下 15 吋筆電。',
      material: '16oz 厚磅純棉帆布',
      weight: '0.35 公斤',
      originalPrice: 890,
      price: 650
    },
    {
      id: 'binary-mug',
      name: '圖靈機二進位馬克杯',
      image: 'images/turing_item3.jpg',
      alt: '圖靈機二進位馬克杯',
      desc: '杯身印有圖靈機狀態轉移表與感溫變色塗層，倒入熱水後將浮現隱藏的「HELLO WORLD」密碼。',
      material: '高溫陶瓷（感溫塗層）',
      weight: '0.4 公斤',
      originalPrice: 580,
      price: 420
    }
  ];

  const VALID_VIEWS = ['home', 'bio', 'event', 'shop', 'video'];
  const LEGACY_HASH_MAP = {
    a1: { view: 'bio' },
    a2_title: { view: 'bio', scrollTo: 'tm-section' },
    a3: { view: 'video' },
    contact: { view: 'home', scrollTo: 'contact' }
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const fmtTWD = (n) => `NT$ ${n.toLocaleString('zh-Hant-TW')}`;

  let toastTimer = null;
  function showToast(msg, icon = 'bi-check-circle-fill') {
    const el = $('#toast');
    if (!el) return;
    el.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i><span>${msg}</span>`;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  /* ------------------------------------------------------------------------
     Theme Toggle
     ------------------------------------------------------------------------ */
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_THEME);
    const theme = saved === 'light' ? 'light' : 'dark';
    applyTheme(theme);

    const btn = $('#themeToggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
        applyTheme(next);
        localStorage.setItem(STORAGE_THEME, next);
        showToast(next === 'light' ? '已切換至羊皮紙淺色主題' : '已切換至布萊切利深色主題', next === 'light' ? 'bi-sun-fill' : 'bi-moon-stars-fill');
      });
    }
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f5efe3' : '#09131c';
    const icon = $('#themeToggle i');
    if (icon) icon.className = theme === 'light' ? 'bi bi-moon-stars-fill' : 'bi bi-sun-fill';
  }

  /* ------------------------------------------------------------------------
     SPA Hash Router
     ------------------------------------------------------------------------ */
  function navigate(view, options = {}) {
    const target = VALID_VIEWS.includes(view) ? view : 'home';

    $$('.view').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `view-${target}`);
    });

    $$('[data-nav]').forEach((btn) => {
      const active = btn.dataset.nav === target;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (options.updateHash !== false) {
      const nextHash = `#${target}`;
      if (window.location.hash !== nextHash) {
        history.pushState(null, '', nextHash);
      }
    }

    if (options.scrollTo) {
      requestAnimationFrame(() => {
        const el = document.getElementById(options.scrollTo);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else if (!options.preserveScroll) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function resolveHash() {
    const raw = (window.location.hash || '').replace(/^#/, '').trim();
    if (VALID_VIEWS.includes(raw)) {
      navigate(raw, { updateHash: false });
      return;
    }
    if (LEGACY_HASH_MAP[raw]) {
      const mapped = LEGACY_HASH_MAP[raw];
      navigate(mapped.view, { updateHash: false, scrollTo: mapped.scrollTo });
      return;
    }
    navigate('home', { updateHash: false });
  }

  function initRouter() {
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-nav]');
      if (!trigger) return;
      e.preventDefault();
      navigate(trigger.dataset.nav, { scrollTo: trigger.dataset.scroll });
    });

    window.addEventListener('hashchange', resolveHash);
    resolveHash();
  }

  /* ------------------------------------------------------------------------
     Hero Swipeable Carousel (No jQuery)
     ------------------------------------------------------------------------ */
  function initCarousel() {
    const carousel = $('#heroCarousel');
    const track = $('#carouselTrack');
    const dots = $$('.carousel-dot');
    if (!carousel || !track || dots.length === 0) return;

    let idx = 0;
    const total = dots.length;
    let timer = null;
    let startX = 0;
    let deltaX = 0;
    let dragging = false;

    const go = (next) => {
      idx = (next + total) % total;
      track.style.transform = `translateX(-${idx * 100}%)`;
      dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    };

    const startAuto = () => {
      stopAuto();
      timer = setInterval(() => go(idx + 1), 4200);
    };
    const stopAuto = () => clearInterval(timer);

    $('#carouselPrev')?.addEventListener('click', () => { go(idx - 1); startAuto(); });
    $('#carouselNext')?.addEventListener('click', () => { go(idx + 1); startAuto(); });
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => { go(i); startAuto(); });
    });

    carousel.addEventListener('mouseenter', stopAuto);
    carousel.addEventListener('mouseleave', startAuto);

    carousel.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      deltaX = 0;
      dragging = true;
      stopAuto();
    }, { passive: true });

    carousel.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      deltaX = e.touches[0].clientX - startX;
    }, { passive: true });

    carousel.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      if (Math.abs(deltaX) > 45) {
        go(deltaX < 0 ? idx + 1 : idx - 1);
      }
      startAuto();
    });

    startAuto();
  }

  /* ------------------------------------------------------------------------
     Shopping Cart & Storefront Rendering
     ------------------------------------------------------------------------ */
  let cart = loadCart();

  function loadCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_CART) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
  }

  function renderProducts() {
    const homeStrip = $('#homeProductStrip');
    const shopGrid = $('#shopProductsGrid');

    if (homeStrip) {
      homeStrip.innerHTML = PRODUCTS.map((p) => `
        <article class="card h-product">
          <img src="${p.image}" alt="${p.alt}" loading="lazy">
          <div class="h-product-body">
            <h3 class="h-product-title">${p.name}</h3>
            <div class="h-product-price">
              <span class="price-now">${fmtTWD(p.price)}</span>
              <span class="price-old">${fmtTWD(p.originalPrice)}</span>
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-block" data-add-cart="${p.id}">
              <i class="bi bi-bag-plus" aria-hidden="true"></i> 加入購物車
            </button>
          </div>
        </article>
      `).join('');
    }

    if (shopGrid) {
      shopGrid.innerHTML = PRODUCTS.map((p) => {
        const discount = Math.round((1 - p.price / p.originalPrice) * 100);
        return `
          <article class="card product-card">
            <div class="product-media">
              <span class="discount-badge">-${discount}% OFF</span>
              <img src="${p.image}" alt="${p.alt}" loading="lazy">
            </div>
            <div class="product-body">
              <h3 class="product-title">${p.name}</h3>
              <p class="product-desc">${p.desc}</p>
              <div class="product-specs">
                <span class="chip"><i class="bi bi-layers" aria-hidden="true"></i> ${p.material}</span>
                <span class="chip"><i class="bi bi-box-seam" aria-hidden="true"></i> ${p.weight}</span>
              </div>
              <div class="product-footer">
                <div class="product-price">
                  <span class="price-old">原價 ${fmtTWD(p.originalPrice)}</span>
                  <span class="price-now">${fmtTWD(p.price)}</span>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-add-cart="${p.id}">
                  <i class="bi bi-bag-plus-fill" aria-hidden="true"></i> 加入
                </button>
              </div>
            </div>
          </article>
        `;
      }).join('');
    }
  }

  function updateCartUI(bump = false) {
    const entries = Object.entries(cart)
      .map(([id, qty]) => {
        const product = PRODUCTS.find((p) => p.id === id);
        return product && qty > 0 ? { product, qty } : null;
      })
      .filter(Boolean);

    const totalQty = entries.reduce((sum, e) => sum + e.qty, 0);
    const totalPrice = entries.reduce((sum, e) => sum + e.product.price * e.qty, 0);
    const totalOrig = entries.reduce((sum, e) => sum + e.product.originalPrice * e.qty, 0);
    const savings = Math.max(0, totalOrig - totalPrice);

    const badge = $('#cartBadge');
    if (badge) {
      badge.textContent = totalQty > 99 ? '99+' : String(totalQty);
      badge.classList.toggle('is-empty', totalQty === 0);
      if (bump) {
        badge.classList.remove('is-bump');
        void badge.offsetWidth;
        badge.classList.add('is-bump');
      }
    }

    const body = $('#cartBody');
    const foot = $('#cartFoot');
    if (!body || !foot) return;

    if (entries.length === 0) {
      body.innerHTML = `
        <div class="cart-empty">
          <i class="bi bi-bag" aria-hidden="true"></i>
          <p>購物車目前是空的</p>
          <button type="button" class="btn btn-primary btn-sm" id="cartExploreBtn">前往瀏覽周邊商品</button>
        </div>
      `;
      foot.style.display = 'none';
      $('#cartExploreBtn')?.addEventListener('click', () => {
        closeCart();
        navigate('shop');
      });
      return;
    }

    body.innerHTML = entries.map(({ product, qty }) => `
      <div class="cart-item">
        <img src="${product.image}" alt="${product.alt}">
        <div>
          <div class="cart-item-title">${product.name}</div>
          <div class="cart-item-price">${fmtTWD(product.price)} × ${qty}</div>
        </div>
        <div class="qty-control" aria-label="${product.name} 數量調整">
          <button type="button" data-qty-delta="-1" data-id="${product.id}" aria-label="減少數量">−</button>
          <span>${qty}</span>
          <button type="button" data-qty-delta="1" data-id="${product.id}" aria-label="增加數量">+</button>
        </div>
      </div>
    `).join('');

    foot.style.display = 'block';
    const remain = Math.max(0, FREE_SHIP_THRESHOLD - totalPrice);
    const pct = Math.min(100, Math.round((totalPrice / FREE_SHIP_THRESHOLD) * 100));
    $('#shipText').textContent = remain === 0
      ? '已達 NT$ 1,500 免運門檻！'
      : `再消費 ${fmtTWD(remain)} 即可享免運優惠`;
    $('#shipFill').style.width = `${pct}%`;
    $('#cartSavings').textContent = `- ${fmtTWD(savings)}`;
    $('#cartTotal').textContent = fmtTWD(totalPrice);
  }

  function addToCart(id) {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return;
    cart[id] = (cart[id] || 0) + 1;
    saveCart();
    updateCartUI(true);
    showToast(`已加入「${product.name}」`);
  }

  function changeQty(id, delta) {
    const next = (cart[id] || 0) + delta;
    if (next <= 0) delete cart[id];
    else cart[id] = next;
    saveCart();
    updateCartUI(false);
  }

  function openCart() {
    $('#cartBackdrop')?.classList.add('is-open');
    $('#cartSheet')?.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    $('#cartBackdrop')?.classList.remove('is-open');
    $('#cartSheet')?.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function initCart() {
    renderProducts();
    updateCartUI(false);

    document.addEventListener('click', (e) => {
      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        addToCart(addBtn.dataset.addCart);
        return;
      }
      const qtyBtn = e.target.closest('[data-qty-delta]');
      if (qtyBtn) {
        changeQty(qtyBtn.dataset.id, Number(qtyBtn.dataset.qtyDelta));
      }
    });

    $('#openCartBtn')?.addEventListener('click', openCart);
    $('#closeCartBtn')?.addEventListener('click', closeCart);
    $('#cartBackdrop')?.addEventListener('click', closeCart);

    $('#checkoutBtn')?.addEventListener('click', () => {
      const orderNo = `TM-${String(Math.floor(100000 + Math.random() * 900000))}`;
      cart = {};
      saveCart();
      updateCartUI(false);
      closeCart();
      showToast(`展示訂單 ${orderNo} 已成立！感謝支持`, 'bi-patch-check-fill');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeCart();
    });
  }

  /* ------------------------------------------------------------------------
     Event Countdown + Copy Address + .ics Calendar Export
     ------------------------------------------------------------------------ */
  function initEvent() {
    const targetTime = new Date('2030-01-01T12:00:00+08:00').getTime();
    const dEl = $('#cdDays');
    const hEl = $('#cdHours');
    const mEl = $('#cdMins');
    const sEl = $('#cdSecs');

    const tick = () => {
      if (!dEl) return;
      const diff = Math.max(0, targetTime - Date.now());
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      dEl.textContent = String(days);
      hEl.textContent = String(hours).padStart(2, '0');
      mEl.textContent = String(mins).padStart(2, '0');
      sEl.textContent = String(secs).padStart(2, '0');
    };
    tick();
    setInterval(tick, 1000);

    $('#copyEventBtn')?.addEventListener('click', async () => {
      const text = '艾倫·圖靈專題活動｜2030/01/01 12:00 (GMT+8)｜地點：台北101｜交通：直升機 https://maps.app.goo.gl/jPSoi2mzEjdNodiZ8';
      try {
        await navigator.clipboard.writeText(text);
        showToast('已複製活動資訊到剪貼簿', 'bi-clipboard-check-fill');
      } catch {
        showToast('無法自動複製，請手動選取文字', 'bi-info-circle');
      }
    });

    $('#icsBtn')?.addEventListener('click', () => {
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//A115510314//Alan Turing App//ZH-TW',
        'BEGIN:VEVENT',
        'UID:turing-2030-taipei101@a115510314',
        'DTSTAMP:20261224T015200Z',
        'DTSTART:20300101T040000Z',
        'DTEND:20300101T060000Z',
        'SUMMARY:艾倫·圖靈 計算理論與人工智慧專題活動',
        'LOCATION:台北101 (110台北市信義區信義路五段7號)',
        'DESCRIPTION:交通方式：直升機 | 地圖：https://maps.app.goo.gl/jPSoi2mzEjdNodiZ8',
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'alan-turing-event-2030.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('已下載行事曆檔案 (.ics)', 'bi-calendar-check-fill');
    });
  }

  /* ------------------------------------------------------------------------
     Interactive Turing Machine Tape Simulator (Binary +1 Incrementer)
     ------------------------------------------------------------------------ */
  function initTuringMachine() {
    const tapeEl = $('#tmTape');
    if (!tapeEl) return;

    const INITIAL = ['_', '0', '1', '0', '1', '1', '_'];
    let tape = [...INITIAL];
    let head = 1;
    let state = 'RIGHT'; // RIGHT -> ADD -> HALT
    let steps = 0;
    let timer = null;

    const stateLabels = {
      RIGHT: 'q0 · 向右尋尾',
      ADD: 'q1 · 二進位加 1（進位）',
      HALT: 'HALT · 運算完成'
    };

    const getBinaryDecimal = () => {
      const bits = tape.filter((c) => c === '0' || c === '1').join('') || '0';
      return { bits, dec: parseInt(bits, 2) };
    };

    const render = () => {
      tapeEl.innerHTML = tape.map((sym, i) => `
        <button type="button" class="tm-cell ${i === head ? 'is-head' : ''}" data-cell="${i}" aria-label="紙帶位置 ${i}，數值 ${sym === '_' ? '空白' : sym}">
          ${sym === '_' ? '·' : sym}
        </button>
      `).join('');
      const { bits, dec } = getBinaryDecimal();
      $('#tmState').textContent = stateLabels[state];
      $('#tmSteps').textContent = String(steps);
      $('#tmDecimal').textContent = `${bits}₂ = ${dec}`;
    };

    const stopRun = () => {
      clearInterval(timer);
      timer = null;
      const runBtn = $('#tmRunBtn');
      if (runBtn) runBtn.innerHTML = '<i class="bi bi-play-fill" aria-hidden="true"></i> 自動執行';
    };

    const step = () => {
      if (state === 'HALT') {
        stopRun();
        return;
      }
      steps += 1;
      const sym = tape[head];

      if (state === 'RIGHT') {
        if (sym === '0' || sym === '1') {
          head = Math.min(tape.length - 1, head + 1);
        } else {
          state = 'ADD';
          head = Math.max(0, head - 1);
        }
      } else if (state === 'ADD') {
        if (sym === '1') {
          tape[head] = '0';
          if (head === 0) {
            tape.unshift('_');
          } else {
            head -= 1;
          }
        } else if (sym === '0' || sym === '_') {
          tape[head] = '1';
          state = 'HALT';
          stopRun();
        }
      }
      render();
    };

    const firstBitIndex = () => {
      const i = tape.findIndex((c) => c === '0' || c === '1');
      return i >= 0 ? i : 1;
    };

    tapeEl.addEventListener('click', (e) => {
      const cell = e.target.closest('[data-cell]');
      if (!cell) return;
      stopRun();
      const i = Number(cell.dataset.cell);
      tape[i] = tape[i] === '1' ? '0' : '1';
      if (tape[0] !== '_') tape.unshift('_');
      if (tape[tape.length - 1] !== '_') tape.push('_');
      state = 'RIGHT';
      head = firstBitIndex();
      steps = 0;
      render();
    });

    $('#tmStepBtn')?.addEventListener('click', () => {
      stopRun();
      if (state === 'HALT') {
        state = 'RIGHT';
        head = firstBitIndex();
        steps = 0;
      }
      step();
    });

    $('#tmRunBtn')?.addEventListener('click', () => {
      if (timer) {
        stopRun();
        return;
      }
      if (state === 'HALT') {
        state = 'RIGHT';
        head = firstBitIndex();
        steps = 0;
        render();
      }
      $('#tmRunBtn').innerHTML = '<i class="bi bi-pause-fill" aria-hidden="true"></i> 暫停';
      timer = setInterval(step, 460);
    });

    $('#tmResetBtn')?.addEventListener('click', () => {
      stopRun();
      tape = [...INITIAL];
      head = 1;
      state = 'RIGHT';
      steps = 0;
      render();
    });

    render();
  }

  /* ------------------------------------------------------------------------
     PWA Service Worker & Install Prompt
     ------------------------------------------------------------------------ */
  function initPWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    let deferredPrompt = null;
    const installBtn = $('#installBtn');

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBtn?.classList.add('is-visible');
    });

    installBtn?.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        showToast('正在安裝「艾倫圖靈」App 到主畫面', 'bi-download');
      }
      deferredPrompt = null;
      installBtn.classList.remove('is-visible');
    });

    window.addEventListener('appinstalled', () => {
      installBtn?.classList.remove('is-visible');
      showToast('已成功安裝為桌面 / 手機 App！', 'bi-phone-fill');
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  initTheme();
  initRouter();
  initCarousel();
  initCart();
  initEvent();
  initTuringMachine();
  initPWA();
})();
