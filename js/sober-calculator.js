/* Sobriety calculator. Everything runs here in the browser. Events sent to
   analytics carry no dates, amounts or habit, only that something was used. */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var DAY = 864e5, STEPS = [1, 2, 3, 4, 5, 7, 10, 14, 21, 30, 45, 60, 75, 90, 120, 150, 180, 210, 270];
  var WORDS = { alcohol: 'sober', smoking: 'smoke free', vaping: 'vape free', weed: 'weed free', gambling: 'without gambling', other: 'clean' };
  var used = false, last = null;
  function track(n, p) { try { window.posthog && window.posthog.capture(n, p || {}); } catch (e) { /* never block the page */ } }
  // Calendar days as UTC numbers, so clock changes can never add or lose a day.
  function today() { var t = new Date(); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY; }
  function parse(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); if (!m || +m[1] < 1900) return null; return Date.UTC(+m[1], m[2] - 1, +m[3]) / DAY; }
  function iso(d) { return new Date(d * DAY).toISOString().slice(0, 10); }
  // Same day N months on; the 31st falls back to the month's last day.
  function addMonths(d, n) { var t = new Date(d * DAY), y = t.getUTCFullYear(), m = t.getUTCMonth() + n; return Date.UTC(y, m, Math.min(t.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) / DAY; }
  function pl(n, w) { return n.toLocaleString() + ' ' + w + (n === 1 ? '' : 's'); }
  function money(v) { v = Math.floor(v + 1e-9); try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: $('c').value, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(v); } catch (e) { return $('c').selectedOptions[0].text + v.toLocaleString(); } }
  function also(start, now) {
    var n = now - start, w = Math.floor(n / 7), y;
    if (n < 7) return '';
    if (n < 61) return pl(w, 'week') + (n % 7 ? ' and ' + pl(n % 7, 'day') : '');
    var m = 0; while (addMonths(start, m + 1) <= now) m++;
    var d = now - addMonths(start, m); y = Math.floor(m / 12); m = m % 12;
    var p = []; if (y) p.push(pl(y, 'year')); if (m) p.push(pl(m, 'month')); if (d) p.push(pl(d, 'day'));
    return p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1] : p[0];
  }
  function draw() {
    var habit = document.querySelector('[name=h]:checked').value, start = parse($('d').value), now = today();
    var spend = Math.min(Math.max(parseFloat($('a').value) || 0, 0), 100000);
    if (start === null) { last = null; $('dh').textContent = 'Pick a full date to see your days.'; $('n').textContent = '?'; $('u').textContent = 'days ' + WORDS[habit]; $('al').textContent = $('nx').textContent = ''; $('b').style.width = '0%'; $('ml').textContent = "Money you've kept"; $('m').textContent = money(0); return; }
    var n = now - start, plan = n < 0, word = WORDS[habit], per = spend / 7;
    $('dh').textContent = 'Not started yet? Pick a day coming up.';
    $('n').textContent = Math.abs(n).toLocaleString();
    $('u').textContent = plan ? (n === -1 ? 'day until you start' : 'days until you start') : (n === 1 ? 'day ' : 'days ') + word;
    $('al').textContent = plan ? 'You have picked a day. That is a good start.' : n === 0 ? 'Today is the start. It counts.' : also(start, now);
    var from = 0, to = 1, years = 0;
    if (n >= 270) { // from here on the milestones are real calendar years
      while (addMonths(start, years * 12) <= now) years++;
      from = years === 1 ? 270 : addMonths(start, years * 12 - 12) - start; to = addMonths(start, years * 12) - start;
    }
    else if (!plan) for (var i = 0; i < STEPS.length; i++) if (STEPS[i] > n) { to = STEPS[i]; from = i ? STEPS[i - 1] : 0; break; }
    $('b').style.width = plan ? '0%' : Math.max(4, (n - from) / (to - from) * 100) + '%';
    $('nx').textContent = plan ? 'First milestone: 1 day' : 'Next: ' + (years ? pl(years, 'year') : pl(to, 'day')) + ', ' + pl(to - n, 'day') + ' to go';
    $('ml').textContent = plan ? "Money you'll keep each week" : "Money you've kept";
    var kept = plan ? spend : per * n; $('m').textContent = money(kept);
    [['p1', 1], ['p6', 6], ['p12', 12]].forEach(function (p) { $(p[0]).textContent = money(per * (addMonths(start, p[1]) - start)); });
    last = { n: n, plan: plan, unit: $('u').textContent, kept: money(kept), spend: spend };
  }
  function edited() { $('eg').hidden = true; if (!used) { used = true; track('calculator_used'); } draw(); }

  // Picture to save or share.
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function picture() {
    return Promise.all([load('/assets/bern-wave.webp'), load('/assets/logo-full-nav.webp'), document.fonts.load('680 200px "Google Sans Flex Variable"')]).then(function (r) {
      var W = 1080, H = 1350, k = document.createElement('canvas'); k.width = W; k.height = H; var x = k.getContext('2d');
      var font = function (w, s) { x.font = w + ' ' + s + 'px "Google Sans Flex Variable", sans-serif'; };
      var fit = function (t, w, s, max) { do { font(w, s); s -= 4; } while (x.measureText(t).width > max && s > 30); };
      x.fillStyle = '#9CD8FF'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(70, 70, W - 140, 640, 60); x.fill();
      x.fillStyle = '#1E4BC4'; fit(last.n.toLocaleString(), 680, 330, 800); x.fillText(last.n.toLocaleString(), 120, 400);
      x.fillStyle = '#17337B'; fit(last.unit, 650, 84, 820); x.fillText(last.unit, 126, 515);
      if (last.spend) { fit(last.kept + ' kept', 600, 58, 820); x.fillText(last.kept + ' kept', 128, 620); }
      var h = 620, w = h * r[0].width / r[0].height; x.drawImage(r[0], W - w - 60, H - h + 20, w, h);
      x.drawImage(r[1], 80, 1120, 400, 400 * r[1].height / r[1].width);
      font(600, 36); x.fillText('sobermark.app', 84, 1262);
      return new Promise(function (ok, no) { k.toBlob(function (b) { b ? ok(b) : no(); }, 'image/png'); });
    });
  }
  $('s').addEventListener('click', function () {
    var btn = this, old = 'Save as a picture';
    if (!last || last.plan) { btn.textContent = last ? 'Come back on day 1' : 'Pick a date first'; setTimeout(function () { btn.textContent = old; }, 2200); return; }
    btn.disabled = true;
    picture().then(function (blob) {
      var f = new File([blob], 'days-sober.png', { type: 'image/png' }), touch = matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }).then(function () { track('calculator_picture_saved'); }, function (e) { if (!e || e.name !== 'AbortError') { btn.textContent = 'That did not work. Try again'; setTimeout(function () { btn.textContent = old; }, 2600); } })
      .then(function () { btn.disabled = false; });
  });

  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/i.test(ua);
  var shop = ios ? 'apple' : android ? 'google' : null, link = shop && document.querySelector('[data-store=' + shop + ']');
  if (link) { var g = document.querySelector('.js-get'); g.href = link.href; g.addEventListener('click', function () { track('calculator_store_tapped', { store: shop, where: 'nav' }); }); }
  document.querySelectorAll('.js-store').forEach(function (a) { a.addEventListener('click', function () { track('calculator_store_tapped', { store: a.dataset.store, where: 'page' }); }); });

  var loc = (navigator.language || 'en-GB').toUpperCase(), cur = { US: 'USD', GB: 'GBP', AU: 'AUD', CA: 'CAD', NZ: 'NZD', IN: 'INR', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR' }[loc.split('-').pop()];
  if (cur) $('c').value = cur;
  $('d').value = iso(today() - 30); $('d').max = iso(today() + 365);
  $('f').addEventListener('input', edited); $('f').addEventListener('submit', function (e) { e.preventDefault(); });
  draw();
})();
