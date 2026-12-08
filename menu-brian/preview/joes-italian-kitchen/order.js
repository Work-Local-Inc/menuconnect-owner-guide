/* Joe's Italian Kitchen pickup preview. Plain JS, no network calls: the menu is in order.html. */
(function () {
  'use strict';

  var LOCS = {
    almonte: { name: 'Almonte', full: 'Joe’s Almonte', addr: '7 Mill Street, Almonte' },
    wellington: { name: 'Wellington West', full: 'Joe’s Wellington West', addr: '1323 Wellington Street West, Ottawa' },
    preston: { name: 'Preston Street', full: 'Joe’s Preston Street', addr: '330 Preston Street, Ottawa' }
  };
  var MENU_LOC = 'wellington';
  var HST_RATE = 0.13;
  var STORE_KEY = 'joes-pickup-preview-v1';
  // Pairings, all from the menu itself (the menu has no drinks).
  var PAIRINGS = {
    pinsa: ['dessert--tiramisu', 'dessert--cannoli', 'add-ons--garlic-aioli-side'],
    pasta: ['add-ons--pasta-side-caesar-salad', 'add-ons--pasta-side-house-salad', 'dessert--tiramisu'],
    'kids-menu': ['dessert--cannoli', 'dessert--cheesecake'],
    lunch: ['dessert--cannoli', 'dessert--tiramisu']
  };
  var DESSERTS = ['dessert--tiramisu', 'dessert--cannoli', 'dessert--cheesecake'];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var fmt = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
  var money = function (cents) { return fmt.format(cents / 100); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var ICON_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var ICON_MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';

  // Menu items come from the page itself.
  var ITEMS = {};
  var ORDER = [];
  $$('.item[data-id]').forEach(function (el) {
    var id = el.getAttribute('data-id');
    ITEMS[id] = {
      id: id,
      name: el.getAttribute('data-name'),
      price: parseInt(el.getAttribute('data-price'), 10),
      cat: el.getAttribute('data-cat'),
      from: el.hasAttribute('data-from'),
      el: el,
      qtyBox: $('[data-qty]', el)
    };
    ORDER.push(id);
  });

  var state = { loc: MENU_LOC, cart: {}, when: 'asap', slot: '' };

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (LOCS[saved.loc]) state.loc = saved.loc;
        if (saved.cart && typeof saved.cart === 'object') {
          Object.keys(saved.cart).forEach(function (id) {
            var q = parseInt(saved.cart[id], 10);
            if (ITEMS[id] && q > 0) state.cart[id] = Math.min(q, 99);
          });
        }
      }
    } catch (e) { /* storage can be unavailable; the page still works */ }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ loc: state.loc, cart: state.cart })); } catch (e) { /* ignore */ }
  }

  function cartIds() { return ORDER.filter(function (id) { return state.cart[id] > 0; }); }
  function totals() {
    var count = 0, sub = 0;
    cartIds().forEach(function (id) { count += state.cart[id]; sub += state.cart[id] * ITEMS[id].price; });
    var hst = Math.round(sub * HST_RATE);
    return { count: count, sub: sub, hst: hst, total: sub + hst };
  }
  function plural(n) { return n + (n === 1 ? ' item' : ' items'); }

  /* ---------- Rendering ---------- */
  function stepperHTML(it, q, small) {
    return '<div class="stepper' + (small ? ' small' : '') + '">' +
      '<button type="button" data-act="dec" data-id="' + it.id + '" aria-label="Remove one ' + esc(it.name) + '">' + ICON_MINUS + '</button>' +
      '<span class="stepper-n">' + q + '</span>' +
      '<button type="button" data-act="inc" data-id="' + it.id + '" aria-label="Add one more ' + esc(it.name) + '">' + ICON_PLUS + '</button>' +
      '</div>';
  }
  function addBtnHTML(it) {
    var label = (it.from ? 'From ' : '') + money(it.price);
    return '<button class="add-btn" type="button" data-act="add" data-id="' + it.id + '" aria-label="Add ' + esc(it.name) + ', ' + label + '">' + ICON_PLUS + 'Add</button>';
  }
  function chipHTML(id) {
    var it = ITEMS[id];
    return '<button class="chip" type="button" data-act="add" data-pair="1" data-id="' + id + '" aria-label="Add ' + esc(it.name) + ', ' + money(it.price) + '">' +
      ICON_PLUS + esc(it.name) + ' <span class="chip-price">' + money(it.price) + '</span></button>';
  }

  function renderItem(id) {
    var it = ITEMS[id], q = state.cart[id] || 0;
    var want = q > 0 ? 'q' + q : 'add';
    if (it.qtyBox.getAttribute('data-shown') === want) return;
    it.qtyBox.innerHTML = q > 0 ? stepperHTML(it, q) : addBtnHTML(it);
    it.qtyBox.setAttribute('data-shown', want);
    it.el.classList.toggle('in-cart', q > 0);
  }

  function renderLocation() {
    var loc = LOCS[state.loc];
    $$('[data-loc-name]').forEach(function (el) { el.textContent = loc.name; });
    $$('[data-loc-full]').forEach(function (el) { el.textContent = loc.full; });
    $$('[data-loc-addr]').forEach(function (el) { el.textContent = loc.addr; });
    $('[data-loc-note]').hidden = state.loc === MENU_LOC;
    $$('input[name="loc"]').forEach(function (r) { r.checked = r.value === state.loc; });
  }

  function renderCart() {
    var t = totals();
    var ids = cartIds();
    var lines = $('[data-cart-lines]');
    lines.innerHTML = ids.map(function (id) {
      var it = ITEMS[id], q = state.cart[id];
      return '<li class="line"><div><span class="line-name">' + esc(it.name) + '</span>' +
        '<span class="line-unit">' + money(it.price) + (it.from ? ' starting price' : ' each') + '</span></div>' +
        stepperHTML(it, q, true) + '<span class="line-total">' + money(q * it.price) + '</span></li>';
    }).join('');
    $('[data-cart-empty]').hidden = ids.length > 0;

    // "Something sweet" only when there is food in the cart and no dessert yet.
    var hasDessert = DESSERTS.some(function (id) { return state.cart[id] > 0; });
    var sweet = $('[data-cart-suggest]');
    sweet.hidden = !(ids.length > 0 && !hasDessert);
    if (!sweet.hidden) $('[data-cart-chips]').innerHTML = DESSERTS.map(chipHTML).join('');

    $('[data-subtotal]').textContent = money(t.sub);
    $('[data-hst]').textContent = money(t.hst);
    $('[data-total]').textContent = money(t.total);
    $('[data-place]').disabled = t.count === 0;

    var count = $('[data-count]');
    count.textContent = t.count;
    if (t.count) count.removeAttribute('data-zero'); else count.setAttribute('data-zero', '');
    $('[data-count-label]').textContent = t.count ? 'View your order, ' + plural(t.count) + ', ' + money(t.total) : 'View your order, empty';
    $('[data-bar-count]').textContent = t.count;
    $('[data-bar-total]').textContent = money(t.total);
    var bar = $('[data-cart-bar]');
    bar.hidden = t.count === 0 || document.body.classList.contains('is-confirmed');
    document.body.classList.toggle('has-bar', !bar.hidden);
    if (t.count === 0 && isDrawer() && cartEl.classList.contains('open')) closeCart();
  }

  function render() {
    // Keep keyboard focus on the same control when buttons are redrawn.
    var a = document.activeElement, keep = null;
    if (a && a.getAttribute && a.getAttribute('data-id')) {
      keep = { id: a.getAttribute('data-id'), act: a.getAttribute('data-act'), inCart: !!a.closest('[data-cart]'), inItem: !!a.closest('.item') };
    }
    ORDER.forEach(renderItem);
    renderCart();
    save();
    if (keep && document.activeElement !== a) {
      var cartVisible = !isDrawer() || cartEl.classList.contains('open');
      var scope = keep.inCart ? (cartVisible ? cartEl : null) : keep.inItem ? ITEMS[keep.id].el : null;
      var next = scope && (scope.querySelector('[data-id="' + keep.id + '"][data-act="' + (keep.act === 'add' ? 'inc' : keep.act) + '"]') ||
        scope.querySelector('[data-id="' + keep.id + '"]'));
      if (!next && keep.inCart && cartVisible) next = $('#cart-title');
      if (next) next.focus();
    }
  }

  /* ---------- Cart actions ---------- */
  var live = $('[data-live]');
  function announce(msg) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); }

  function change(id, delta, opts) {
    var it = ITEMS[id];
    if (!it) return;
    var before = state.cart[id] || 0;
    var q = Math.max(0, Math.min(99, before + delta));
    if (q) state.cart[id] = q; else delete state.cart[id];
    render();
    var t = totals();
    if (delta > 0) {
      announce('Added ' + it.name + '. Your order has ' + plural(t.count) + ', ' + money(t.total) + ' with tax.');
      bump();
      if (before === 0 && !(opts && opts.fromPairing)) maybeSuggest(it);
    } else {
      announce((q ? 'One ' + it.name + ' removed. ' : it.name + ' removed. ') + 'Your order has ' + plural(t.count) + '.');
    }
    if (opts && opts.fromPairing) hideSuggest(true);
  }
  function bump() {
    ['[data-count]', '[data-cart-bar] .btn'].forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    });
  }

  /* ---------- Pairing suggestion ---------- */
  var suggestEl = $('[data-suggest]'), suggestTimer = null;
  function maybeSuggest(it) {
    var list = (PAIRINGS[it.cat] || []).filter(function (id) { return ITEMS[id] && !state.cart[id]; });
    if (!list.length || (isDrawer() && cartEl.classList.contains('open'))) return;
    $('[data-suggest-title]').textContent = 'Goes well with your ' + it.name;
    $('[data-suggest-chips]').innerHTML = list.map(chipHTML).join('');
    suggestEl.hidden = false;
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(function () { hideSuggest(false); }, 10000);
  }
  function hideSuggest(force) {
    if (!force && suggestEl.contains(document.activeElement)) {
      suggestTimer = setTimeout(function () { hideSuggest(false); }, 4000);
      return;
    }
    var hadFocus = suggestEl.contains(document.activeElement);
    suggestEl.hidden = true;
    clearTimeout(suggestTimer);
    if (hadFocus) { var b = $('[data-cart-bar]:not([hidden]) .btn') || $('#cart-title'); if (b) b.focus(); }
  }

  /* ---------- Drawer (phones and tablets in portrait) ---------- */
  var cartEl = $('[data-cart]'), scrim = $('[data-scrim]'), opener = null;
  var mq = window.matchMedia('(min-width: 1000px)');
  function isDrawer() { return !mq.matches; }
  function openCart(from) {
    if (!isDrawer()) { $('#cart-title').focus(); return; }
    opener = from || null;
    hideSuggest(true);
    cartEl.setAttribute('role', 'dialog');
    cartEl.setAttribute('aria-modal', 'true');
    cartEl.classList.add('open');
    scrim.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    $$('[data-open-cart]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    setTimeout(function () { $('#cart-title').focus(); }, 60);
  }
  function closeCart() {
    cartEl.classList.remove('open');
    cartEl.removeAttribute('role');
    cartEl.removeAttribute('aria-modal');
    scrim.hidden = true;
    document.documentElement.style.overflow = '';
    $$('[data-open-cart]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    var back = opener && opener.offsetParent ? opener : ($('[data-cart-bar]:not([hidden]) .btn') || $('[data-open-cart]'));
    if (back) back.focus();
    opener = null;
  }
  mq.addEventListener ? mq.addEventListener('change', function () { if (cartEl.classList.contains('open')) closeCart(); })
    : mq.addListener(function () { if (cartEl.classList.contains('open')) closeCart(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (cartEl.classList.contains('open')) closeCart();
      else if (!suggestEl.hidden) hideSuggest(true);
    }
    if (e.key === 'Tab' && cartEl.classList.contains('open')) {
      var f = $$('button:not([disabled]), select:not([hidden]), input, a[href], [tabindex="0"]', cartEl).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#cart-title'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Pickup time ---------- */
  var slotSel = $('[data-slot]');
  function timeLabel(d) {
    var now = new Date();
    var t = d.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
    return (d.toDateString() === now.toDateString() ? 'Today, ' : 'Tomorrow, ') + t;
  }
  function fillSlots() {
    var prev = slotSel.value;
    var d = new Date(Date.now() + 30 * 60000);
    d.setSeconds(0, 0);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
    var html = '';
    for (var i = 0; i < 12; i++) {
      var s = new Date(d.getTime() + i * 15 * 60000);
      var label = timeLabel(s);
      html += '<option value="' + esc(label) + '">' + esc(label) + '</option>';
    }
    slotSel.innerHTML = html;
    if (prev && $$('option', slotSel).some(function (o) { return o.value === prev; })) slotSel.value = prev;
  }
  function whenLabel() { return state.when === 'later' && slotSel.value ? slotSel.value : 'As soon as possible'; }

  /* ---------- Place order and confirmation ---------- */
  var confirmEl = $('#confirm');
  function placeOrder() {
    var ids = cartIds();
    if (!ids.length) return;
    var t = totals(), loc = LOCS[state.loc];
    $('[data-confirm-where]').textContent = loc.full + ', ' + loc.addr;
    $('[data-confirm-when]').textContent = whenLabel();
    $('[data-confirm-lines]').innerHTML = ids.map(function (id) {
      var it = ITEMS[id], q = state.cart[id];
      return '<li><span><span class="q">' + q + ' ×</span>' + esc(it.name) + '</span><span>' + money(q * it.price) + '</span></li>';
    }).join('');
    $('[data-confirm-subtotal]').textContent = money(t.sub);
    $('[data-confirm-hst]').textContent = money(t.hst);
    $('[data-confirm-total]').textContent = money(t.total);

    if (cartEl.classList.contains('open')) closeCart();
    hideSuggest(true);
    state.cart = {};
    document.body.classList.add('is-confirmed');
    confirmEl.hidden = false;
    render();
    window.scrollTo(0, 0);
    $('#confirm-title').focus();
  }
  function newOrder() {
    confirmEl.hidden = true;
    document.body.classList.remove('is-confirmed');
    state.when = 'asap';
    $$('input[name="when"]').forEach(function (r) { r.checked = r.value === 'asap'; });
    slotSel.hidden = true;
    render();
    window.scrollTo(0, 0);
    $('#order-title').setAttribute('tabindex', '-1');
    $('#order-title').focus();
  }

  /* ---------- Category bar: highlight the section in view ---------- */
  var catScroll = $('[data-cat-scroll]');
  var catLinks = $$('a', catScroll);
  function setActive(id) {
    catLinks.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      if (on) {
        a.setAttribute('aria-current', 'true');
        var left = a.offsetLeft - (catScroll.clientWidth - a.offsetWidth) / 2;
        if (catScroll.scrollTo) catScroll.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); else catScroll.scrollLeft = left;
      } else a.removeAttribute('aria-current');
    });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-30% 0px -65% 0px' });
    $$('[data-section]').forEach(function (s) { io.observe(s); });
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act) {
      var id = t.getAttribute('data-id');
      var fromPairing = t.hasAttribute('data-pair');
      if (act === 'add' || act === 'inc') change(id, 1, { fromPairing: fromPairing });
      else if (act === 'dec') change(id, -1);
      return;
    }
    if (t.hasAttribute('data-open-cart')) { e.preventDefault(); openCart(t); return; }
    if (t.hasAttribute('data-close-cart')) { closeCart(); return; }
    if (t.hasAttribute('data-suggest-close')) { hideSuggest(true); return; }
    if (t.hasAttribute('data-place')) { window.location.href = 'https://order.menuconnect.ca/r/joesitaliankitchen.menuconnect.ca/order?demo=1'; return; }
    if (t.hasAttribute('data-new-order')) { newOrder(); return; }
  });
  scrim.addEventListener('click', closeCart);

  $$('input[name="loc"]').forEach(function (r) {
    r.addEventListener('change', function () {
      if (!r.checked || !LOCS[r.value]) return;
      state.loc = r.value;
      renderLocation();
      save();
      try {
        var u = new URL(location.href);
        u.searchParams.set('loc', state.loc);
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) { /* ignore */ }
      announce('Pickup at ' + LOCS[state.loc].full + '.');
    });
  });
  $$('input[name="when"]').forEach(function (r) {
    r.addEventListener('change', function () {
      if (!r.checked) return;
      state.when = r.value;
      if (state.when === 'later') fillSlots();
      slotSel.hidden = state.when !== 'later';
    });
  });

  /* ---------- Start ---------- */
  load();
  var params = null, addedFromLink = false;
  try { params = new URL(location.href).searchParams; } catch (e) { params = null; }
  if (params) {
    var loc = params.get('loc');
    if (LOCS[loc]) state.loc = loc;
    var add = params.get('add');
    if (add && ITEMS[add]) {
      addedFromLink = true;
      state.cart[add] = Math.min((state.cart[add] || 0) + 1, 99);
      params.delete('add');
      try {
        var qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + (location.hash || '#' + ITEMS[add].cat));
      } catch (e) { /* ignore */ }
      setTimeout(function () {
        var el = ITEMS[add].el;
        el.scrollIntoView({ block: 'center' });
        announce('Added ' + ITEMS[add].name + ' to your order.');
      }, 50);
    }
  }
  fillSlots();
  renderLocation();
  render();
  if (location.hash && !addedFromLink) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) setTimeout(function () { target.scrollIntoView(); }, 30);
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
