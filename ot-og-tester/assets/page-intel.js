/* OT Page Intel v1.5.0 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Utilities                                                           */
  /* ------------------------------------------------------------------ */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function num(n) { return (Number(n) || 0).toLocaleString('en-US'); }
  function kb(bytes) { var k = (Number(bytes) || 0) / 1024; return k >= 1024 ? (k / 1024).toFixed(2) + ' MB' : Math.round(k) + ' KB'; }
  function ms(n) { n = Number(n) || 0; return n >= 1000 ? (n / 1000).toFixed(2) + ' s' : Math.round(n) + ' ms'; }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function tone(score) { return score >= 80 ? 'good' : (score >= 50 ? 'ok' : 'bad'); }
  function hostOf(u) { try { return new URL(u).hostname; } catch (e) { return u; } }
  function plural(n, w) { return num(n) + ' ' + w + (Number(n) === 1 ? '' : 's'); }
  function accent(t) {
    var w = String(t).trim().split(/\s+/);
    if (w.length < 2) return '<span>' + esc(t) + '</span>';
    var last = w.pop();
    return esc(w.join(' ')) + ' <span>' + esc(last) + '</span>';
  }

  var I = {
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 8v5M12 16.5v.5"/><path d="M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    expand: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>'
  };

  function statusIcon(state) {
    if (state === 'pass' || state === true) return '<i class="otpi-si otpi-si--pass">' + I.check + '</i>';
    if (state === 'critical' || state === 'fail' || state === false) return '<i class="otpi-si otpi-si--fail">' + I.x + '</i>';
    if (state === 'warning' || state === 'warn') return '<i class="otpi-si otpi-si--warn">' + I.alert + '</i>';
    return '<i class="otpi-si otpi-si--info">' + I.info + '</i>';
  }

  function ring(score, size, label) {
    var r = size === 'xl' ? 70 : (size === 'sm' ? 22 : 34);
    var sw = size === 'xl' ? 12 : (size === 'sm' ? 5 : 7);
    var box = (r + sw) * 2;
    var c = 2 * Math.PI * r;
    var s = Math.max(0, Math.min(100, Number(score) || 0));
    return '<div class="otpi-ring otpi-ring--' + size + ' otpi-t-' + tone(s) + '" style="width:' + box + 'px;height:' + box + 'px">' +
      '<svg viewBox="0 0 ' + box + ' ' + box + '"><circle class="otpi-ring-bg" cx="' + (box / 2) + '" cy="' + (box / 2) + '" r="' + r + '" stroke-width="' + sw + '"/>' +
      '<circle class="otpi-ring-fg" cx="' + (box / 2) + '" cy="' + (box / 2) + '" r="' + r + '" stroke-width="' + sw + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + c.toFixed(1) + '" data-off="' + (c * (1 - s / 100)).toFixed(1) + '"/></svg>' +
      '<div class="otpi-ring-n"><b data-count="' + s + '">0</b>' + (label ? '<small>' + esc(label) + '</small>' : '') + '</div></div>';
  }

  function pill(text, state) { return '<span class="otpi-pill otpi-pill--' + state + '">' + esc(text) + '</span>'; }

  function kv(rows) {
    return '<div class="otpi-kv">' + rows.filter(Boolean).map(function (r) {
      return '<div class="otpi-kv-row">' + (r.state !== undefined ? statusIcon(r.state) : '<i class="otpi-si otpi-si--none"></i>') +
        '<div class="otpi-kv-k">' + esc(r.k) + '</div><div class="otpi-kv-v' + (r.mono ? ' otpi-mono' : '') + '">' + (r.html != null ? r.html : (r.v === '' || r.v == null ? '<em>Not set</em>' : esc(r.v))) + '</div></div>';
    }).join('') + '</div>';
  }

  function tile(label, value, sub, state) {
    return '<div class="otpi-tile' + (state ? ' otpi-tile--' + state : '') + '"><div class="otpi-tile-l">' + esc(label) + '</div><div class="otpi-tile-v">' + value + '</div>' + (sub ? '<div class="otpi-tile-s">' + sub + '</div>' : '') + '</div>';
  }

  function card(title, body, extra) {
    return '<div class="otpi-card' + (extra ? ' ' + extra : '') + '">' + (title ? '<h3 class="otpi-card-h">' + title + '</h3>' : '') + body + '</div>';
  }

  function meter(value, max, goodFrom, goodTo, label) {
    var p = Math.min(100, (value / max) * 100);
    var state = value === 0 ? 'bad' : (value >= goodFrom && value <= goodTo ? 'good' : 'ok');
    return '<div class="otpi-meter"><div class="otpi-meter-track"><span class="otpi-meter-zone" style="left:' + (goodFrom / max * 100) + '%;width:' + ((goodTo - goodFrom) / max * 100) + '%"></span>' +
      '<span class="otpi-meter-fill otpi-t-' + state + '" style="width:' + p + '%"></span></div><div class="otpi-meter-l">' + label + '</div></div>';
  }

  function jsonHi(s) {
    return esc(s).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, function (m, str, colon, lit, n) {
      if (str) return colon ? '<span class="otpi-j-k">' + str + '</span>' + colon : '<span class="otpi-j-s">' + str + '</span>';
      if (lit) return '<span class="otpi-j-l">' + lit + '</span>';
      return '<span class="otpi-j-n">' + n + '</span>';
    });
  }

  /* ------------------------------------------------------------------ */
  /* Mount                                                               */
  /* ------------------------------------------------------------------ */

  function mount(root) {
    var cfg = {};
    try { cfg = JSON.parse(root.getAttribute('data-otpi') || '{}'); } catch (e) {}
    root.__otpi = cfg;

    var feats = ['Indexability', 'Title and meta', 'Canonicals', 'Schema', 'Headings', 'Links', 'Images', 'Open Graph', 'Tracking tags', 'Tech stack', 'robots.txt', 'AI crawlers', 'Security', 'Core Web Vitals'];
    root.innerHTML =
      '<div class="otpi-hero">' +
        '<div class="otpi-hero-grid"></div>' +
        '<div class="otpi-hero-in">' +
          '<div class="otpi-eyebrow"><span class="otpi-pulse"></span>' + esc(cfg.eyebrow || 'Free SEO tool') + '</div>' +
          '<h2 class="otpi-hero-h">' + accent(cfg.title || 'Page Intel') + '</h2>' +
          '<p class="otpi-hero-p">' + esc(cfg.subtitle || '') + '</p>' +
          '<form class="otpi-form" novalidate>' +
            '<label class="otpi-field"><span class="otpi-field-i">' + I.globe + '</span>' +
            '<input type="text" inputmode="url" autocomplete="url" spellcheck="false" name="url" placeholder="' + esc(cfg.placeholder || 'example.com') + '" aria-label="Domain or page URL"></label>' +
            '<button type="submit" class="otpi-go">' + esc(cfg.button || 'Run intel') + I.arrow + '</button>' +
          '</form>' +
          '<div class="otpi-form-err" role="alert"></div>' +
          ((cfg.examples || []).length ? '<div class="otpi-try"><span>Try</span>' + cfg.examples.map(function (e) { return '<button type="button" class="otpi-chip" data-ex="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div>' : '') +
          '<ul class="otpi-feats">' + feats.map(function (f) { return '<li>' + I.check + esc(f) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
      '</div>';

    var form = root.querySelector('.otpi-form');
    var input = form.querySelector('input');
    var err = root.querySelector('.otpi-form-err');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = input.value.trim();
      if (!/^(https?:\/\/)?[^\s\/]+\.[^\s\/]{2,}/i.test(v)) {
        err.textContent = 'Enter a domain like example.com or a full page URL.';
        input.focus();
        return;
      }
      err.textContent = '';
      scan(v, cfg, false);
    });
    root.querySelectorAll('[data-ex]').forEach(function (b) {
      b.addEventListener('click', function () { input.value = b.getAttribute('data-ex'); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); });
    });

    var qp = new URLSearchParams(location.search).get('pi');
    if (qp && !document.querySelector('.otpi-layer')) {
      input.value = qp;
      scan(qp, cfg, false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Scan + overlay animation                                            */
  /* ------------------------------------------------------------------ */

  var STEPS = [
    'Resolving host and DNS',
    'Following redirects',
    'Reading the <head>',
    'Mapping headings and content',
    'Crawling links and images',
    'Extracting schema markup',
    'Detecting tracking tags',
    'Checking robots.txt and AI crawlers',
    'Scoring 60+ checks'
  ];

  function lockScroll(on) {
    document.documentElement.classList.toggle('otpi-lock', !!on);
  }

  function openOverlay(url) {
    var ov = document.createElement('div');
    ov.className = 'otpi-layer otpi-scan';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Scanning');
    var bars = '';
    for (var i = 0; i < 9; i++) bars += '<span style="--w:' + (40 + Math.round(Math.random() * 55)) + '%;--d:' + (i * 0.09) + 's"></span>';
    ov.innerHTML =
      '<div class="otpi-scan-bg"></div>' +
      '<div class="otpi-scan-stage">' +
        '<div class="otpi-scan-viz">' +
          '<div class="otpi-orbit otpi-orbit--1"><i></i></div><div class="otpi-orbit otpi-orbit--2"><i></i></div><div class="otpi-orbit otpi-orbit--3"><i></i></div>' +
          '<div class="otpi-doc"><div class="otpi-doc-top"><b></b><b></b><b></b></div><div class="otpi-doc-h"></div><div class="otpi-doc-lines">' + bars + '</div><div class="otpi-doc-img"></div><div class="otpi-beam"></div></div>' +
          '<div class="otpi-tag-fly"></div>' +
        '</div>' +
        '<div class="otpi-scan-info">' +
          '<div class="otpi-scan-k">Running intel on</div>' +
          '<div class="otpi-scan-url">' + esc(url) + '</div>' +
          '<div class="otpi-scan-bar"><span></span></div>' +
          '<div class="otpi-scan-pct"><b>0</b>%</div>' +
          '<ul class="otpi-steps">' + STEPS.map(function (s) { return '<li><i></i>' + esc(s) + '</li>'; }).join('') + '</ul>' +
          '<div class="otpi-scan-err" hidden></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    lockScroll(true);
    requestAnimationFrame(function () { ov.classList.add('is-in'); });

    var steps = ov.querySelectorAll('.otpi-steps li');
    var bar = ov.querySelector('.otpi-scan-bar span');
    var pctEl = ov.querySelector('.otpi-scan-pct b');
    var fly = ov.querySelector('.otpi-tag-fly');
    var tags = ['<title>', 'canonical', 'og:image', 'JSON-LD', 'H1', 'robots', 'hreflang', 'GTM', 'GA4', 'sitemap', 'alt=""', 'noindex?', 'GPTBot', 'viewport', 'schema.org', 'rel=nofollow'];
    var idx = 0, p = 0, done = false;

    function setStep(n) {
      steps.forEach(function (li, i) {
        li.classList.toggle('is-done', i < n);
        li.classList.toggle('is-on', i === n);
      });
    }
    function setPct(v) { p = v; bar.style.width = v + '%'; pctEl.textContent = Math.round(v); }

    setStep(0);
    var stepTimer = setInterval(function () {
      if (done) return;
      if (idx < STEPS.length - 2) { idx++; setStep(idx); }
    }, 520);
    var pctTimer = setInterval(function () {
      if (done) return;
      var target = 90;
      setPct(p + (target - p) * 0.06);
    }, 90);
    var flyTimer = setInterval(function () {
      var t = document.createElement('span');
      t.textContent = tags[Math.floor(Math.random() * tags.length)];
      t.style.left = (8 + Math.random() * 84) + '%';
      t.style.animationDuration = (2.4 + Math.random() * 1.6) + 's';
      fly.appendChild(t);
      setTimeout(function () { t.remove(); }, 4200);
    }, 260);

    function stop() { clearInterval(stepTimer); clearInterval(pctTimer); clearInterval(flyTimer); }

    return {
      el: ov,
      finish: function (cb) {
        done = true;
        var i = idx;
        var fin = setInterval(function () {
          i++;
          setStep(i);
          setPct(Math.min(100, p + (100 - p) * 0.5 + 2));
          if (i >= STEPS.length) {
            clearInterval(fin);
            setPct(100);
            stop();
            setTimeout(function () {
              ov.classList.add('is-out');
              cb && cb();
              setTimeout(function () { ov.remove(); }, 650);
            }, 380);
          }
        }, 110);
      },
      error: function (msg, retry) {
        done = true;
        stop();
        ov.classList.add('is-error');
        var box = ov.querySelector('.otpi-scan-err');
        box.hidden = false;
        box.innerHTML = '<b>Scan stopped.</b> ' + esc(msg) + '<div class="otpi-scan-err-a"><button type="button" class="otpi-btn otpi-btn--light" data-a="retry">' + I.redo + 'Try again</button><button type="button" class="otpi-btn otpi-btn--ghost" data-a="close">Close</button></div>';
        box.querySelector('[data-a="retry"]').onclick = function () { ov.remove(); retry(); };
        box.querySelector('[data-a="close"]').onclick = function () { ov.remove(); lockScroll(false); };
      }
    };
  }

  function scan(url, cfg, fresh) {
    var old = document.querySelector('.otpi-report');
    if (old) old.remove();
    var ov = openOverlay(url);
    var t0 = Date.now();
    var MIN = 3400;

    fetch(cfg.rest + 'scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ url: url, fresh: !!fresh })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j, status: res.status }; });
    }).then(function (o) {
      if (!o.ok || !o.j || !o.j.final_url) {
        throw new Error((o.j && o.j.message) || ('The server returned HTTP ' + o.status + '.'));
      }
      var wait = Math.max(0, MIN - (Date.now() - t0));
      setTimeout(function () {
        ov.finish(function () { renderReport(o.j, cfg, url); });
      }, wait);
    }).catch(function (e) {
      ov.error(e.message || 'Something went wrong.', function () { scan(url, cfg, fresh); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Report                                                              */
  /* ------------------------------------------------------------------ */

  var SECTIONS = [
    ['overview', 'Overview', null],
    ['xray', 'Page X-ray', null],
    ['issues', 'Issues and fixes', null],
    ['index', 'Indexability', 'indexability'],
    ['meta', 'Title and meta', 'onpage'],
    ['headings', 'Headings', null],
    ['content', 'Content', 'content'],
    ['links', 'Links', null],
    ['images', 'Images', null],
    ['schema', 'Schema', 'schema'],
    ['social', 'Social cards', 'social'],
    ['tags', 'Tags and tech', null],
    ['perf', 'Performance', 'technical'],
    ['security', 'Security', 'security'],
    ['geo', 'AI and GEO', 'geo'],
    ['raw', 'Raw data', null]
  ];

  function secHead(id, n, title, sub, catKey, r) {
    var sc = catKey && r.scores.categories[catKey] ? r.scores.categories[catKey].score : null;
    return '<header class="otpi-sh"><span class="otpi-sh-n">' + (n < 10 ? '0' + n : n) + '</span><div class="otpi-sh-t"><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' +
      (sc !== null ? '<div class="otpi-sh-s">' + ring(sc, 'sm') + '</div>' : '') + '</header>';
  }

  function summary(r) {
    var c = r.scores.counts;
    var ix = r.indexability;
    var s = ix.indexable ? 'This page is indexable' : 'This page is not indexable right now';
    s += ' and returns ' + r.fetch.status + ' in ' + ms(r.fetch.ms) + '. ';
    s += 'We ran ' + r.scores.total + ' checks: ' + c.critical + ' critical, ' + c.warning + ' warning' + (c.warning === 1 ? '' : 's') + ', ' + c.notice + ' notice' + (c.notice === 1 ? '' : 's') + ' and ' + c.pass + ' passed.';
    return s;
  }

  function secOverview(r) {
    var cats = r.scores.categories;
    var catSec = { indexability: 'index', onpage: 'meta', content: 'content', technical: 'perf', schema: 'schema', geo: 'geo', social: 'social', security: 'security' };
    var cms = r.tags.tech.filter(function (t) { return t.category === 'CMS'; })[0];
    var top = r.checks.filter(function (c) { return c.sev !== 'pass'; }).slice(0, 6);
    var schemaTypes = Object.keys(r.schema.types).length + Object.keys(r.schema.microdata).length;
    var date = new Date(r.scanned_at);

    var badges = [
      pill(r.fetch.status + (r.fetch.status >= 200 && r.fetch.status < 300 ? ' OK' : ''), r.fetch.status >= 200 && r.fetch.status < 300 ? 'pass' : 'fail'),
      pill(r.indexability.indexable ? (r.indexability.canonicalized ? 'Indexable, canonicalized' : 'Indexable') : 'Not indexable', r.indexability.indexable ? (r.indexability.canonicalized ? 'warn' : 'pass') : 'fail'),
      pill(r.url.https ? 'HTTPS' : 'No HTTPS', r.url.https ? 'pass' : 'fail'),
      pill(ms(r.fetch.ms), r.fetch.ms <= 800 ? 'pass' : (r.fetch.ms <= 1800 ? 'warn' : 'fail')),
      cms ? pill(cms.name + (cms.version ? ' ' + cms.version : ''), 'info') : '',
      r.cached ? pill('Cached result', 'info') : ''
    ].join('');

    var blocked = r.fetch.blocked ? '<div class="otpi-alert otpi-alert--warn">' + statusIcon('warning') + '<div><b>The site may have blocked our scanner.</b> It answered HTTP ' + r.fetch.status + ' or served a bot challenge. Everything below reflects what we were served, which may not be what Google sees.</div></div>' : '';

    return '<section class="otpi-sec otpi-sec--overview" id="otpi-s-overview">' +
      blocked +
      '<div class="otpi-ov">' +
        '<div class="otpi-ov-ring">' + ring(r.scores.overall, 'xl', 'Page score') + '<div class="otpi-ov-grade otpi-t-' + tone(r.scores.overall) + '">' + (r.scores.overall >= 90 ? 'Excellent' : r.scores.overall >= 80 ? 'Strong' : r.scores.overall >= 65 ? 'Decent' : r.scores.overall >= 50 ? 'Needs work' : 'Poor') + '</div></div>' +
        '<div class="otpi-ov-main">' +
          '<div class="otpi-eyebrow otpi-eyebrow--dark"><span class="otpi-pulse"></span>Page Intel report · ' + esc(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })) + '</div>' +
          '<div class="otpi-ov-title">' + esc(r.head.title.text || r.host) + '</div>' +
          '<a class="otpi-ov-url" href="' + esc(safeUrl(r.final_url)) + '" target="_blank" rel="noopener nofollow">' + esc(r.final_url) + I.ext + '</a>' +
          '<div class="otpi-badges">' + badges + '</div>' +
          '<p class="otpi-ov-sum">' + esc(summary(r)) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="otpi-cats">' + Object.keys(cats).map(function (k) {
        return '<a class="otpi-cat" href="#otpi-s-' + catSec[k] + '" data-jump="' + catSec[k] + '">' + ring(cats[k].score, 'md') + '<span>' + esc(cats[k].label) + '</span></a>';
      }).join('') + '</div>' +
      '<div class="otpi-tiles">' +
        tile('Response', ms(r.fetch.ms), r.fetch.redirects ? plural(r.fetch.redirects, 'redirect') : 'No redirects', r.fetch.ms <= 800 ? 'good' : 'ok') +
        tile('HTML size', kb(r.fetch.bytes), r.fetch.encoding ? esc(r.fetch.encoding) + ' compressed' : 'Uncompressed') +
        tile('Words', num(r.content.words), r.content.reading_min + ' min read') +
        tile('Links', num(r.links.total), num(r.links.internal) + ' internal · ' + num(r.links.external) + ' external') +
        tile('Images', num(r.images.total), r.images.missing_alt ? '<span class="otpi-bad">' + num(r.images.missing_alt) + ' missing alt</span>' : 'All have alt') +
        tile('Schema types', num(schemaTypes), schemaTypes ? esc(Object.keys(r.schema.types).slice(0, 3).join(', ')) : 'None found') +
        tile('Tracking tags', num(r.tags.tracking.length), esc(r.tags.tracking.slice(0, 2).map(function (t) { return t.name; }).join(', ')) || 'None in HTML') +
        tile('AI crawlers', r.geo.blocked.length ? '<span class="otpi-bad">' + r.geo.blocked.length + ' blocked</span>' : 'All allowed', r.llms.found ? 'llms.txt found' : 'No llms.txt') +
      '</div>' +
      '<div class="otpi-g2">' +
        card('Fix these first', top.length ? '<ol class="otpi-prio">' + top.map(function (c) {
          return '<li>' + statusIcon(c.sev) + '<div><b>' + esc(c.title) + '</b><span>' + esc(c.fix) + '</span></div></li>';
        }).join('') + '</ol><button type="button" class="otpi-link" data-jump="issues">See all ' + (r.scores.counts.critical + r.scores.counts.warning + r.scores.counts.notice) + ' issues' + I.arrow + '</button>' : '<p class="otpi-muted">Nothing to fix. Every check passed.</p>') +
        card('Search result preview', serp(r), 'otpi-card--serp') +
      '</div>' +
    '</section>';
  }

  function serp(r) {
    var host = hostOf(r.final_url);
    var crumbs = host + (r.url.path && r.url.path !== '/' ? ' › ' + r.url.path.split('/').filter(Boolean).slice(0, 3).map(decodeURIComponent).join(' › ') : '');
    var t = r.head.title.text || host;
    var d = r.head.description.text || r.content.excerpt || '';
    var tCut = r.head.title.px > 580 ? t.slice(0, Math.max(10, Math.floor(t.length * 580 / r.head.title.px) - 2)) + '...' : t;
    var dCut = d.length > 158 ? d.slice(0, 155).replace(/\s+\S*$/, '') + '...' : d;
    var icon = safeUrl(r.head.favicon);
    var site = (r.social.og['og:site_name'] || host.replace(/^www\./, ''));
    return '<div class="otpi-serp-tabs" role="tablist"><button type="button" class="is-on" data-serp="d">Desktop</button><button type="button" data-serp="m">Mobile</button></div>' +
      '<div class="otpi-serp" data-mode="d"><div class="otpi-serp-site"><span class="otpi-serp-fav">' + (icon ? '<img src="' + esc(icon) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">' : '') + '</span><div><b>' + esc(site) + '</b><span>' + esc(crumbs) + '</span></div></div>' +
      '<div class="otpi-serp-t">' + esc(tCut) + '</div><div class="otpi-serp-d">' + (r.head.description.text ? '' : '<em class="otpi-serp-auto">Google will write its own snippet: </em>') + esc(dCut) + '</div></div>' +
      '<div class="otpi-serp-note">Title ~' + r.head.title.px + 'px of 580px · description ' + r.head.description.length + ' of ~158 chars</div>';
  }

  function secIssues(r, n) {
    var groups = { critical: [], warning: [], notice: [], pass: [] };
    r.checks.forEach(function (c) { groups[c.sev].push(c); });
    var label = { critical: 'Critical', warning: 'Warnings', notice: 'Notices' };
    var cat = {};
    Object.keys(r.scores.categories).forEach(function (k) { cat[k] = r.scores.categories[k].label; });
    function item(c) {
      return '<li class="otpi-issue otpi-issue--' + c.sev + '">' + statusIcon(c.sev) + '<div class="otpi-issue-b"><div class="otpi-issue-t"><b>' + esc(c.title) + '</b><span class="otpi-tag">' + esc(cat[c.cat] || c.cat) + '</span></div>' +
        (c.detail ? '<div class="otpi-issue-d">' + esc(c.detail) + '</div>' : '') + (c.fix ? '<div class="otpi-issue-f"><b>Fix:</b> ' + esc(c.fix) + '</div>' : '') + '</div></li>';
    }
    var html = '<div class="otpi-issue-sum">' + ['critical', 'warning', 'notice', 'pass'].map(function (k) {
      return '<div class="otpi-isum otpi-isum--' + k + '"><b>' + groups[k].length + '</b><span>' + (k === 'pass' ? 'Passed' : label[k]) + '</span></div>';
    }).join('') + '</div>';
    ['critical', 'warning', 'notice'].forEach(function (k) {
      if (groups[k].length) html += '<h4 class="otpi-sub">' + label[k] + '</h4><ul class="otpi-issues">' + groups[k].map(item).join('') + '</ul>';
    });
    html += '<details class="otpi-det"><summary>' + groups.pass.length + ' checks passed</summary><ul class="otpi-issues otpi-issues--pass">' + groups.pass.map(item).join('') + '</ul></details>';
    return '<section class="otpi-sec" id="otpi-s-issues">' + secHead('issues', n, 'Issues and fixes', 'Every check we ran, ranked by impact, with the fix.', null, r) + html + '</section>';
  }

  function secIndex(r, n) {
    var ix = r.indexability, h = r.head, rb = r.robots, sm = r.sitemap;
    var verdict = '<div class="otpi-verdict otpi-verdict--' + (ix.indexable ? (ix.canonicalized ? 'warn' : 'pass') : 'fail') + '">' + statusIcon(ix.indexable ? (ix.canonicalized ? 'warning' : 'pass') : 'fail') +
      '<div><b>' + (ix.indexable ? (ix.canonicalized ? 'Indexable, but canonicalized elsewhere' : 'Google can index this page') : 'Google will not index this page') + '</b>' +
      (ix.reasons.length ? '<span>' + esc(ix.reasons.join(' · ')) + '</span>' : '<span>200 response, no noindex, crawlable, self-canonical.</span>') + '</div></div>';

    var chain = '<div class="otpi-chain">' + r.fetch.chain.map(function (c, i) {
      var st = c.status >= 200 && c.status < 300 ? 'pass' : (c.status >= 300 && c.status < 400 ? 'warn' : 'fail');
      return (i ? '<span class="otpi-chain-arrow">' + I.arrow + '</span>' : '') + '<div class="otpi-hop otpi-hop--' + st + '"><b>' + c.status + '</b><span class="otpi-mono">' + esc(c.url) + '</span><small>' + ms(c.ms) + '</small></div>';
    }).join('') + '</div>';

    var directives = ['nofollow', 'nosnippet', 'noarchive', 'noimageindex'].filter(function (d) { return ix[d]; });
    var canonState = { self: ['Self-referencing', 'pass'], near: ['Points to a variant of this URL (protocol, www or slash)', 'warning'], other: ['Points to a different URL', 'warning'], missing: ['No canonical tag', 'warning'] }[h.canonical.state];

    var hreflang = h.hreflang.length ? card('Hreflang <small>' + h.hreflang.length + ' alternates</small>', '<div class="otpi-tbl-w"><table class="otpi-tbl"><thead><tr><th>Lang</th><th>URL</th></tr></thead><tbody>' + h.hreflang.map(function (x) {
      return '<tr><td class="otpi-mono">' + esc(x.lang) + '</td><td class="otpi-mono otpi-break">' + esc(x.href) + '</td></tr>';
    }).join('') + '</tbody></table></div>') : '';

    return '<section class="otpi-sec" id="otpi-s-index">' + secHead('index', n, 'Indexability', 'Can Google find, crawl and index this page?', 'indexability', r) + verdict +
      '<div class="otpi-g2">' +
        card('Crawl and index signals', kv([
          { k: 'HTTP status', v: r.fetch.status, state: r.fetch.status >= 200 && r.fetch.status < 300 },
          { k: 'Meta robots', v: h.robots || 'Not set (defaults to index, follow)', state: !/noindex|none/i.test(h.robots), mono: !!h.robots },
          h.googlebot ? { k: 'Googlebot meta', v: h.googlebot, state: !/noindex|none/i.test(h.googlebot), mono: true } : null,
          { k: 'X-Robots-Tag', v: r.security.x_robots || 'Not set', state: !/noindex|none/i.test(r.security.x_robots), mono: !!r.security.x_robots },
          { k: 'robots.txt (Googlebot)', html: rb.google.allowed ? 'Allowed' + (rb.google.rule ? ' <code>' + esc(rb.google.rule) + '</code>' : '') : 'Blocked <code>' + esc(rb.google.rule) + '</code>', state: rb.google.allowed },
          rb.bing ? { k: 'robots.txt (Bingbot)', html: rb.bing.allowed ? 'Allowed' : 'Blocked <code>' + esc(rb.bing.rule) + '</code>', state: rb.bing.allowed } : null,
          { k: 'Other directives', v: directives.length ? directives.join(', ') : 'None', state: directives.length ? 'warning' : undefined },
          { k: 'In XML sitemap', v: sm.in_sitemap === null ? (sm.found ? 'Sitemap index, not checked' : 'No sitemap') : (sm.in_sitemap ? 'Yes' : 'Not found'), state: sm.in_sitemap === null ? undefined : sm.in_sitemap }
        ])) +
        card('Canonical', kv([
          { k: 'Status', v: canonState[0], state: canonState[1] },
          { k: 'Canonical URL', v: h.canonical.href, mono: true },
          { k: 'This URL', v: r.final_url, mono: true },
          { k: 'Tags found', v: h.canonical.count + (h.canonical.header ? ' + HTTP Link header' : ''), state: h.canonical.count <= 1 },
          h.canonical.relative ? { k: 'Format', v: 'Relative URL (use absolute)', state: 'warning' } : null
        ])) +
      '</div>' +
      card('Redirect chain <small>' + (r.fetch.redirects ? plural(r.fetch.redirects, 'hop') + ' · ' + ms(r.fetch.total_ms) + ' total' : 'Direct hit') + '</small>', chain) +
      '<div class="otpi-g2">' +
        card('XML sitemap', kv([
          { k: 'Found', v: sm.found ? 'Yes' : 'No', state: sm.found },
          { k: 'Location', v: sm.url, mono: true },
          { k: 'Type', v: sm.type === 'index' ? 'Sitemap index' : (sm.type ? 'URL set' : '') },
          { k: sm.type === 'index' ? 'Child sitemaps' : 'URLs listed', v: sm.found ? num(sm.count) : '' }
        ]) + (sm.children && sm.children.length ? '<details class="otpi-det"><summary>Child sitemaps</summary><ul class="otpi-list otpi-mono">' + sm.children.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></details>' : '')) +
        card('robots.txt', kv([
          { k: 'Status', v: rb.found ? 'Found (' + kb(rb.bytes) + ')' : (rb.status ? 'HTTP ' + rb.status : 'Unreachable'), state: rb.found || rb.status === 404 },
          { k: 'Sitemaps declared', v: rb.sitemaps.length ? rb.sitemaps.length : 'None', state: rb.sitemaps.length > 0 },
          rb.note ? { k: 'Note', v: rb.note } : null
        ]) + (rb.sitemaps.length ? '<ul class="otpi-list otpi-mono">' + rb.sitemaps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '')) +
      '</div>' + hreflang +
    '</section>';
  }

  function secMeta(r, n) {
    var h = r.head;
    var t = h.title, d = h.description;
    var icons = [h.favicon ? '<img src="' + esc(safeUrl(h.favicon)) + '" alt="" class="otpi-fav" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '', h.apple_icon ? '<img src="' + esc(safeUrl(h.apple_icon)) + '" alt="" class="otpi-fav otpi-fav--lg" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : ''].join('');
    return '<section class="otpi-sec" id="otpi-s-meta">' + secHead('meta', n, 'Title and meta', 'What Google reads first and shows in results.', 'onpage', r) +
      '<div class="otpi-g2">' +
        card('Title tag', '<div class="otpi-bigtext">' + (t.text ? esc(t.text) : '<em>Missing</em>') + '</div>' +
          meter(t.px, 700, 300, 580, t.length + ' characters · ~' + t.px + 'px <span>(Google cuts at ~580px)</span>')) +
        card('Meta description', '<div class="otpi-bigtext otpi-bigtext--sm">' + (d.text ? esc(d.text) : '<em>Missing. Google will pull text from the page.</em>') + '</div>' +
          meter(d.length, 200, 120, 160, d.length + ' characters <span>(sweet spot 120 to 160)</span>')) +
      '</div>' +
      '<div class="otpi-g2">' +
        card('Search result preview', serp(r), 'otpi-card--serp') +
        card('Head tags', kv([
          { k: 'Language', v: h.lang, state: !!h.lang, mono: true },
          { k: 'Charset', v: h.charset, state: !!h.charset, mono: true },
          { k: 'Viewport', v: h.viewport, state: !!h.viewport, mono: true },
          { k: 'Meta keywords', v: h.keywords || 'Not set (ignored by Google anyway)' },
          { k: 'Author', v: h.author },
          { k: 'Generator', v: h.generator, mono: true },
          { k: 'Theme color', html: h.theme_color ? '<span class="otpi-swatch" style="background:' + esc(/^#[0-9a-f]{3,8}$|^rgb/i.test(h.theme_color) ? h.theme_color : 'transparent') + '"></span>' + esc(h.theme_color) : '<em>Not set</em>' },
          { k: 'Favicon', html: h.favicon ? icons + '<span class="otpi-mono otpi-break">' + esc(h.favicon) + '</span>' : '<em>Not declared</em>', state: !!h.favicon },
          { k: 'Web manifest', v: h.manifest, mono: true },
          h.amp ? { k: 'AMP version', v: h.amp, mono: true } : null,
          h.prev || h.next ? { k: 'Pagination', v: [h.prev ? 'prev' : '', h.next ? 'next' : ''].filter(Boolean).join(' + ') } : null,
          { k: 'Verified with', v: h.verification.length ? h.verification.join(', ') : 'No verification tags in HTML' }
        ])) +
      '</div>' +
      card('URL anatomy', '<div class="otpi-url-anat otpi-mono">' + esc(r.final_url) + '</div>' + kv([
        { k: 'Length', v: r.url.length + ' characters', state: r.url.length <= 115 },
        { k: 'Folder depth', v: r.url.depth },
        { k: 'Parameters', v: r.url.params, state: r.url.params < 3 },
        { k: 'Lowercase', v: r.url.uppercase ? 'Contains uppercase' : 'Yes', state: !r.url.uppercase },
        { k: 'Word separators', v: r.url.underscores ? 'Underscores (use hyphens)' : 'Fine', state: !r.url.underscores }
      ])) +
    '</section>';
  }

  function secHeadings(r, n) {
    var hd = r.headings;
    var max = Math.max.apply(null, Object.keys(hd.counts).map(function (k) { return hd.counts[k]; }).concat([1]));
    var bars = '<div class="otpi-hbars">' + Object.keys(hd.counts).map(function (k) {
      var v = hd.counts[k];
      return '<div class="otpi-hbar' + (k === 'h1' && v !== 1 ? ' is-bad' : '') + '"><div class="otpi-hbar-col"><span style="height:' + Math.max(3, v / max * 100) + '%"></span></div><b>' + v + '</b><small>' + k.toUpperCase() + '</small></div>';
    }).join('') + '</div>';
    var tree = hd.outline.length ? '<ol class="otpi-tree">' + hd.outline.map(function (o) {
      return '<li class="otpi-tree-l' + o.level + (o.skip ? ' is-skip' : '') + '" style="--lvl:' + (o.level - 1) + '"><span class="otpi-htag">H' + o.level + '</span><span class="otpi-tree-t">' + (o.text ? esc(o.text) : '<em>Empty heading</em>') + '</span>' + (o.skip ? '<span class="otpi-tag otpi-tag--warn">skipped level</span>' : '') + '</li>';
    }).join('') + '</ol>' : '<p class="otpi-muted">No headings on this page.</p>';
    return '<section class="otpi-sec" id="otpi-s-headings">' + secHead('headings', n, 'Headings', 'The outline Google and answer engines use to understand the page.', null, r) +
      '<div class="otpi-g2 otpi-g2--side">' +
        card('Heading counts', bars + kv([
          { k: 'H1 count', v: hd.counts.h1, state: hd.counts.h1 === 1 ? 'pass' : (hd.counts.h1 ? 'warning' : 'fail') },
          { k: 'Skipped levels', v: hd.skips, state: hd.skips === 0 ? 'pass' : 'warning' },
          { k: 'Empty headings', v: hd.empty, state: hd.empty === 0 ? 'pass' : 'warning' },
          { k: 'Question headings', v: hd.questions }
        ]) + '<div class="otpi-btns"><button type="button" class="otpi-btn" data-jump="xray">' + I.expand + 'See them boxed on the page</button></div>') +
        card('Outline <small>' + plural(hd.total, 'heading') + '</small>', tree, 'otpi-card--scroll') +
      '</div></section>';
  }

  function secContent(r, n) {
    var c = r.content;
    var maxD = c.top_terms.length ? c.top_terms[0].count : 1;
    var terms = c.top_terms.length ? '<div class="otpi-terms">' + c.top_terms.map(function (t) {
      return '<div class="otpi-term"><span class="otpi-term-w">' + esc(t.term) + '</span><span class="otpi-term-bar"><i style="width:' + (t.count / maxD * 100) + '%"></i></span><span class="otpi-term-n">' + t.count + '</span><span class="otpi-term-d">' + t.density + '%</span></div>';
    }).join('') + '</div>' : '<p class="otpi-muted">Not enough text to analyze.</p>';
    var bi = c.top_bigrams.length ? '<div class="otpi-chips">' + c.top_bigrams.map(function (b) { return '<span class="otpi-chip2">' + esc(b.term) + ' <b>' + b.count + '</b></span>'; }).join('') + '</div>' : '<p class="otpi-muted">No repeated phrases.</p>';
    return '<section class="otpi-sec" id="otpi-s-content">' + secHead('content', n, 'Content', 'How much there is, what it is about, and how it is structured.', 'content', r) +
      '<div class="otpi-tiles">' +
        tile('Total words', num(c.words), c.words >= 300 ? 'Healthy depth' : '<span class="otpi-bad">Thin</span>', c.words >= 300 ? 'good' : 'bad') +
        tile('Main content', c.main_words === null ? 'n/a' : num(c.main_words), c.main_from ? 'Inside &lt;' + esc(c.main_from) + '&gt;' : 'No main or article tag') +
        tile('Reading time', c.reading_min + ' min', 'At 230 wpm') +
        tile('Text to HTML', c.ratio + '%', c.ratio >= 8 ? 'Good ratio' : 'Code heavy') +
        tile('Paragraphs', num(c.paragraphs)) +
        tile('Lists / tables', num(c.lists) + ' / ' + num(c.tables), 'Great for snippets') +
        tile('Videos', num(c.videos), plural(c.iframes, 'iframe')) +
        tile('Forms', num(c.forms)) +
      '</div>' +
      '<div class="otpi-g2">' +
        card('Top terms <small>keyword density</small>', terms) +
        card('Repeated phrases', bi + (c.excerpt ? '<h4 class="otpi-sub">Opening text crawlers see</h4><p class="otpi-quote">' + esc(c.excerpt) + '</p>' : '')) +
      '</div></section>';
  }

  function linkTable(rows) {
    if (!rows.length) return '<p class="otpi-muted">None.</p>';
    return '<div class="otpi-tbl-w otpi-tbl-w--tall"><table class="otpi-tbl"><thead><tr><th>Anchor text</th><th>URL</th><th>Rel</th></tr></thead><tbody>' + rows.map(function (l) {
      return '<tr><td>' + (l.text ? esc(l.text) : '<em class="otpi-bad">empty</em>') + '</td><td class="otpi-mono otpi-break"><a href="' + esc(safeUrl(l.href)) + '" target="_blank" rel="noopener nofollow">' + esc(l.href) + '</a></td><td>' + (l.rel ? l.rel.split(' ').map(function (x) { return '<span class="otpi-tag">' + esc(x) + '</span>'; }).join(' ') : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  function secLinks(r, n) {
    var L = r.links;
    var ip = pct(L.internal, L.total);
    var nf = L.items.internal.concat(L.items.external).filter(function (l) { return l.rel; });
    var maxD = L.top_domains.length ? L.top_domains[0].count : 1;
    return '<section class="otpi-sec" id="otpi-s-links">' + secHead('links', n, 'Links', 'Where this page sends people and link equity.', null, r) +
      '<div class="otpi-tiles">' +
        tile('Total links', num(L.total), num(L.unique_internal + L.unique_external) + ' unique') +
        tile('Internal', num(L.internal), num(L.unique_internal) + ' unique', L.internal >= 3 ? 'good' : 'ok') +
        tile('External', num(L.external), num(L.external_domains) + ' domains') +
        tile('Nofollow', num(L.nofollow)) +
        tile('Sponsored / UGC', num(L.sponsored) + ' / ' + num(L.ugc)) +
        tile('Empty anchors', num(L.empty), '', L.empty ? 'bad' : 'good') +
        tile('Unsafe _blank', num(L.unsafe), 'Missing noopener', L.unsafe ? 'ok' : 'good') +
        tile('Other links', num(L.anchors + L.mailto + L.tel), num(L.anchors) + ' jump · ' + num(L.mailto) + ' email · ' + num(L.tel) + ' phone') +
      '</div>' +
      '<div class="otpi-split"><div class="otpi-split-bar"><span class="otpi-split-a" style="width:' + ip + '%"></span><span class="otpi-split-b" style="width:' + (100 - ip) + '%"></span></div><div class="otpi-split-l"><span><i class="otpi-dot otpi-dot--a"></i>Internal ' + ip + '%</span><span><i class="otpi-dot otpi-dot--b"></i>External ' + (100 - ip) + '%</span></div></div>' +
      '<div class="otpi-g2 otpi-g2--side">' +
        card('Top external domains', L.top_domains.length ? '<div class="otpi-terms">' + L.top_domains.map(function (d) {
          return '<div class="otpi-term"><span class="otpi-term-w otpi-mono">' + esc(d.domain) + '</span><span class="otpi-term-bar"><i style="width:' + (d.count / maxD * 100) + '%"></i></span><span class="otpi-term-n">' + d.count + '</span></div>';
        }).join('') + '</div>' : '<p class="otpi-muted">No external links.</p>') +
        card('Link list', '<div class="otpi-tabs" data-tabs><button type="button" class="is-on" data-tab="int">Internal (' + L.items.internal.length + ')</button><button type="button" data-tab="ext">External (' + L.items.external.length + ')</button><button type="button" data-tab="nf">Qualified (' + nf.length + ')</button></div>' +
          '<div class="otpi-tabp is-on" data-panel="int">' + linkTable(L.items.internal) + '</div><div class="otpi-tabp" data-panel="ext">' + linkTable(L.items.external) + '</div><div class="otpi-tabp" data-panel="nf">' + linkTable(nf) + '</div>') +
      '</div></section>';
  }

  function secImages(r, n) {
    var im = r.images;
    var cov = im.total ? pct(im.total - im.missing_alt, im.total) : 100;
    var fmts = Object.keys(im.formats).map(function (k) { return '<span class="otpi-chip2' + (k === 'webp' || k === 'avif' || k === 'svg' ? ' is-good' : '') + '">' + esc(k.toUpperCase()) + ' <b>' + im.formats[k] + '</b></span>'; }).join('');
    var gal = im.list.length ? '<div class="otpi-gal">' + im.list.map(function (g) {
      var src = safeUrl(g.src);
      return '<figure class="otpi-img' + (!g.has_alt ? ' is-bad' : '') + '"><div class="otpi-img-th">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-broken\');this.remove()">' : '') + '<span class="otpi-img-f">' + esc(g.fmt) + '</span></div>' +
        '<figcaption>' + (!g.has_alt ? '<b class="otpi-bad">Missing alt</b>' : (g.alt ? esc(g.alt) : '<em>alt="" (decorative)</em>')) +
        '<span>' + (g.w && g.h ? esc(g.w) + '×' + esc(g.h) : 'no size') + (g.lazy ? ' · lazy' : '') + '</span></figcaption></figure>';
    }).join('') + '</div>' + (im.total > im.list.length ? '<p class="otpi-muted">Showing the first ' + im.list.length + ' of ' + im.total + '.</p>' : '') : '<p class="otpi-muted">No images in the HTML.</p>';
    return '<section class="otpi-sec" id="otpi-s-images">' + secHead('images', n, 'Images', 'Alt text, formats, sizing and lazy loading.', null, r) +
      '<div class="otpi-tiles otpi-tiles--6">' +
        tile('Images', num(im.total)) +
        tile('Missing alt', num(im.missing_alt), '', im.missing_alt ? 'bad' : 'good') +
        tile('Decorative alt=""', num(im.empty_alt)) +
        tile('Lazy loaded', num(im.lazy)) +
        tile('No dimensions', num(im.no_dimensions), 'CLS risk', im.no_dimensions ? 'ok' : 'good') +
        tile('Responsive srcset', num(im.srcset)) +
      '</div>' +
      '<div class="otpi-g2">' +
        card('Alt text coverage', '<div class="otpi-cov"><div class="otpi-cov-n otpi-t-' + tone(cov) + '">' + cov + '%</div><div class="otpi-cov-bar"><span class="otpi-t-' + tone(cov) + '" style="width:' + cov + '%"></span></div></div>') +
        card('Formats', fmts ? '<div class="otpi-chips">' + fmts + '</div>' : '<p class="otpi-muted">None.</p>') +
      '</div>' + card('Image audit', gal) + '</section>';
  }

  function secSchema(r, n) {
    var s = r.schema;
    var types = Object.keys(s.types);
    var micro = Object.keys(s.microdata);
    var chips = types.length || micro.length ? '<div class="otpi-chips otpi-chips--lg">' + types.map(function (t) { return '<span class="otpi-chip2 is-good">' + esc(t) + (s.types[t] > 1 ? ' <b>' + s.types[t] + '</b>' : '') + '</span>'; }).join('') +
      micro.map(function (t) { return '<span class="otpi-chip2">' + esc(t) + ' <b>microdata</b></span>'; }).join('') + '</div>' : '<p class="otpi-muted">No structured data found.</p>';
    var blocks = s.jsonld.map(function (b, i) {
      return '<details class="otpi-det otpi-det--code"' + (i === 0 && s.jsonld.length < 3 ? ' open' : '') + '><summary>' + statusIcon(b.valid) + 'JSON-LD block ' + (i + 1) + ' · ' + (b.types.length ? esc(b.types.join(', ')) : 'untyped') + ' <small>' + kb(b.bytes) + '</small>' + (b.valid ? '' : ' <span class="otpi-tag otpi-tag--bad">' + esc(b.error) + '</span>') + '</summary><pre class="otpi-code"><code>' + jsonHi(b.json) + '</code></pre></details>';
    }).join('');
    var props = Object.keys(s.props);
    var enc = encodeURIComponent(r.final_url);
    return '<section class="otpi-sec" id="otpi-s-schema">' + secHead('schema', n, 'Schema', 'Structured data search engines and AI models parse for meaning.', 'schema', r) +
      '<div class="otpi-g2 otpi-g2--side">' +
        card('Types found', chips + kv([
          { k: 'JSON-LD blocks', v: s.jsonld.length + (s.invalid ? ' (' + s.invalid + ' invalid)' : ''), state: s.jsonld.length ? !s.invalid : undefined },
          { k: 'Microdata items', v: micro.length },
          { k: 'RDFa types', v: Object.keys(s.rdfa).length ? Object.keys(s.rdfa).join(', ') : 0 }
        ]) + '<div class="otpi-btns"><a class="otpi-btn" href="https://search.google.com/test/rich-results?url=' + enc + '" target="_blank" rel="noopener">Rich Results Test' + I.ext + '</a><a class="otpi-btn" href="https://validator.schema.org/#url=' + enc + '" target="_blank" rel="noopener">Schema validator' + I.ext + '</a></div>') +
        card('Key properties', props.length ? kv(props.map(function (p) { return { k: p, v: s.props[p] }; })) : '<p class="otpi-muted">No author, date, sameAs or rating properties found.</p>') +
      '</div>' + (blocks ? card('Raw JSON-LD', blocks) : '') + '</section>';
  }

  function secSocial(r, n) {
    var og = r.social.og, tw = r.social.twitter;
    var img = safeUrl(og['og:image'] || tw['twitter:image']);
    var title = og['og:title'] || tw['twitter:title'] || r.head.title.text;
    var desc = og['og:description'] || tw['twitter:description'] || r.head.description.text;
    var host = hostOf(r.final_url).replace(/^www\./, '');
    var imgHtml = img ? '<img src="' + esc(img) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-empty\');this.remove()">' : '';
    var fb = '<div class="otpi-fb"><div class="otpi-fb-img' + (img ? '' : ' is-empty') + '">' + imgHtml + '</div><div class="otpi-fb-b"><span>' + esc(host.toUpperCase()) + '</span><b>' + esc(title) + '</b><p>' + esc(desc) + '</p></div></div>';
    var x = '<div class="otpi-x"><div class="otpi-x-img' + (img ? '' : ' is-empty') + '">' + imgHtml + '<span class="otpi-x-t">' + esc(title) + '</span></div><div class="otpi-x-d">From ' + esc(host) + '</div></div>';
    var rows = Object.keys(og).map(function (k) { return { k: k, v: og[k], mono: true }; }).concat(Object.keys(tw).map(function (k) { return { k: k, v: tw[k], mono: true }; }));
    return '<section class="otpi-sec" id="otpi-s-social">' + secHead('social', n, 'Social cards', 'How the link looks when someone shares it.', 'social', r) +
      '<div class="otpi-g2">' + card('Facebook and LinkedIn', fb) + card('X (Twitter)', x) + '</div>' +
      card('Open Graph and X tags <small>' + rows.length + ' found</small>', (r.social.missing.length ? '<div class="otpi-alert otpi-alert--warn">' + statusIcon('warning') + '<div>Missing: <b>' + esc(r.social.missing.join(', ')) + '</b></div></div>' : '') + (rows.length ? kv(rows) : '<p class="otpi-muted">No Open Graph or X tags.</p>')) +
      '</section>';
  }

  function secTags(r, n) {
    var tr = r.tags.tracking, te = r.tags.tech;
    var colors = { Analytics: 'a', 'Tag manager': 'b', Advertising: 'c', Behavior: 'd', Marketing: 'e', Chat: 'f', Consent: 'g' };
    var tags = tr.length ? '<div class="otpi-tagcards">' + tr.map(function (t) {
      var ini = t.name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
      return '<div class="otpi-tagcard"><span class="otpi-tagcard-i otpi-c-' + (colors[t.category] || 'a') + '">' + esc(ini) + '</span><div><b>' + esc(t.name) + '</b><small>' + esc(t.category) + '</small>' +
        (t.ids.length ? '<div class="otpi-ids">' + t.ids.map(function (id) { return '<code>' + esc(id) + '</code>'; }).join('') + '</div>' : '<div class="otpi-ids"><em>Loaded, ID not exposed</em></div>') + '</div></div>';
    }).join('') + '</div>' : '<p class="otpi-muted">No tracking tags found in the raw HTML.</p>';
    var groups = {};
    te.forEach(function (t) { (groups[t.category] = groups[t.category] || []).push(t); });
    var tech = te.length ? '<div class="otpi-techg">' + Object.keys(groups).map(function (g) {
      return '<div class="otpi-tech-row"><span class="otpi-tech-k">' + esc(g) + '</span><div class="otpi-chips">' + groups[g].map(function (t) { return '<span class="otpi-chip2">' + esc(t.name) + (t.version ? ' <b>' + esc(t.version) + '</b>' : '') + '</span>'; }).join('') + '</div></div>';
    }).join('') + '</div>' : '<p class="otpi-muted">Nothing fingerprinted.</p>';
    var tp = r.resources.third_parties, tpk = Object.keys(tp);
    return '<section class="otpi-sec" id="otpi-s-tags">' + secHead('tags', n, 'Tags and tech', 'Every tracking tag, pixel and platform we could fingerprint.', null, r) +
      card('Tracking tags <small>' + tr.length + ' found</small>', tags + '<p class="otpi-note">Read from the raw HTML. Tags fired later by Tag Manager or after cookie consent will not show here, so a GTM container can hide more.</p>') +
      '<div class="otpi-g2">' + card('Tech stack', tech) + card('Third-party script hosts <small>' + tpk.length + '</small>', tpk.length ? '<ul class="otpi-list otpi-mono">' + tpk.map(function (h) { return '<li>' + esc(h) + ' <b>' + tp[h] + '</b></li>'; }).join('') + '</ul>' : '<p class="otpi-muted">No third-party scripts.</p>') + '</div>' +
      '</section>';
  }

  function secPerf(r, n, cfg) {
    var rs = r.resources;
    return '<section class="otpi-sec" id="otpi-s-perf">' + secHead('perf', n, 'Performance', 'Server speed, page weight and what blocks rendering.', 'technical', r) +
      (cfg.psi ? card('Core Web Vitals <small>Google PageSpeed · mobile</small>', '<div class="otpi-psi" data-psi><div class="otpi-psi-load"><span class="otpi-spin"></span>Running Google PageSpeed Insights. This takes 15 to 40 seconds...</div></div>') : '') +
      '<div class="otpi-tiles otpi-tiles--5">' +
        tile('Server response', ms(r.fetch.ms), 'Full HTML download', r.fetch.ms <= 800 ? 'good' : (r.fetch.ms <= 1800 ? 'ok' : 'bad')) +
        tile('With redirects', ms(r.fetch.total_ms), plural(r.fetch.redirects, 'hop')) +
        tile('HTML weight', kb(r.fetch.bytes), r.fetch.encoding ? esc(r.fetch.encoding) : '<span class="otpi-bad">No compression</span>', r.fetch.bytes < 512000 ? 'good' : 'ok') +
        tile('DOM elements', num(rs.dom_nodes), '', rs.dom_nodes <= 1500 ? 'good' : 'ok') +
        tile('Scripts', num(rs.scripts), num(rs.scripts_ext) + ' third-party · ' + num(rs.scripts_async) + ' async/defer') +
        tile('Render-blocking JS', num(rs.blocking.length), 'In the head', rs.blocking.length <= 2 ? 'good' : 'ok') +
        tile('Stylesheets', num(rs.stylesheets), num(rs.blocking_css) + ' in head') +
        tile('Inline code', rs.inline_js_kb + ' KB JS', rs.inline_css_kb + ' KB CSS') +
        tile('Resource hints', num(rs.preconnect + rs.preload + rs.dns_prefetch), num(rs.preconnect) + ' preconnect · ' + num(rs.preload) + ' preload') +
        tile('Server', esc(r.fetch.server || 'Hidden')) +
      '</div>' +
      '<div class="otpi-g2">' +
        card('Render-blocking scripts', rs.blocking.length ? '<ul class="otpi-list otpi-mono">' + rs.blocking.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '<p class="otpi-muted">None. Nice.</p>') +
        card('Stylesheets', rs.css.length ? '<ul class="otpi-list otpi-mono">' + rs.css.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '<p class="otpi-muted">None linked.</p>') +
      '</div></section>';
  }

  function secSecurity(r, n) {
    var s = r.security;
    return '<section class="otpi-sec" id="otpi-s-security">' + secHead('security', n, 'Security', 'HTTPS, certificate and the headers browsers trust.', 'security', r) +
      '<div class="otpi-g2">' +
        card('Transport', kv([
          { k: 'HTTPS', v: s.https ? 'Yes' : 'No', state: s.https },
          { k: 'SSL certificate', v: s.https ? (s.ssl_ok ? 'Valid' : 'Problem detected') : 'n/a', state: s.https ? s.ssl_ok : false },
          { k: 'HSTS', v: s.hsts, state: !!s.hsts, mono: true },
          { k: 'Mixed content', v: r.resources.mixed.length ? r.resources.mixed.length + ' insecure resources' : 'None', state: !r.resources.mixed.length },
          { k: 'Cache-Control', v: s.cache, mono: true }
        ]) + (r.resources.mixed.length ? '<ul class="otpi-list otpi-mono">' + r.resources.mixed.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '')) +
        card('Security headers', kv([
          { k: 'Content-Security-Policy', v: s.csp, state: !!s.csp, mono: true },
          { k: 'X-Frame-Options', v: s.xfo, state: !!s.xfo || /frame-ancestors/i.test(s.csp), mono: true },
          { k: 'X-Content-Type-Options', v: s.xcto, state: !!s.xcto, mono: true },
          { k: 'Referrer-Policy', v: s.referrer, state: !!s.referrer, mono: true },
          { k: 'Permissions-Policy', v: s.permissions, state: s.permissions ? true : 'info', mono: true },
          { k: 'Cross-Origin-Opener', v: s.coop, mono: true }
        ])) +
      '</div></section>';
  }

  function secGeo(r, n) {
    var g = r.geo, ai = r.robots.ai;
    var rows = '<div class="otpi-tbl-w otpi-tbl-w--free"><table class="otpi-tbl otpi-tbl--ai"><thead><tr><th>Crawler</th><th>Company</th><th>What it does</th><th>Access</th></tr></thead><tbody>' + ai.map(function (b) {
      return '<tr><td class="otpi-mono"><b>' + esc(b.bot) + '</b></td><td>' + esc(b.owner) + '</td><td>' + esc(b.purpose) + '</td><td>' + (b.allowed ? pill('Allowed', 'pass') : pill('Blocked', 'fail')) + (b.rule ? ' <code>' + esc(b.rule) + '</code>' : '') + (b.explicit ? ' <span class="otpi-tag">named rule</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    return '<section class="otpi-sec" id="otpi-s-geo">' + secHead('geo', n, 'AI and GEO readiness', 'Can ChatGPT, Claude, Perplexity and Gemini read, trust and cite this page?', 'geo', r) +
      '<div class="otpi-g2 otpi-g2--side">' +
        card('Answer engine signals', kv([
          { k: 'Key AI crawlers', v: g.key_blocked.length ? 'Blocked: ' + g.key_blocked.join(', ') : 'All allowed', state: !g.key_blocked.length },
          { k: 'Text without JavaScript', v: num(g.ssr_words) + ' words', state: g.ssr_words >= 150 },
          { k: 'llms.txt', html: r.llms.found ? 'Found <a href="' + esc(safeUrl(r.llms.url)) + '" target="_blank" rel="noopener nofollow">view</a>' : 'Not found', state: r.llms.found ? 'pass' : 'info' },
          { k: 'Structured data', v: r.schema.count ? Object.keys(r.schema.types).length + ' types' : 'None', state: r.schema.count > 0 },
          { k: 'Entity + sameAs', v: g.entity ? (g.same_as ? 'Entity linked to profiles' : 'Entity without sameAs') : 'No entity schema', state: g.entity && g.same_as ? 'pass' : 'info' },
          { k: 'Author', v: g.author, state: g.author ? 'pass' : 'info' },
          { k: 'Published', v: g.date_published, state: g.date_published ? 'pass' : 'info', mono: true },
          { k: 'Modified', v: g.date_modified, state: g.date_modified ? 'pass' : 'info', mono: true },
          { k: 'Lists and tables', v: g.lists_tables },
          { k: 'Question headings / FAQ', v: g.question_heads + (g.faq ? ' + FAQ schema' : '') }
        ])) +
        card('AI crawler access <small>from robots.txt for this path</small>', rows + (r.llms.preview ? '<details class="otpi-det"><summary>llms.txt preview</summary><pre class="otpi-code"><code>' + esc(r.llms.preview) + '</code></pre></details>' : '')) +
      '</div></section>';
  }

  function secRaw(r, n) {
    var h = r.fetch.headers || {};
    var rows = Object.keys(h).sort().map(function (k) { return '<tr><td class="otpi-mono"><b>' + esc(k) + '</b></td><td class="otpi-mono otpi-break">' + esc(h[k]) + '</td></tr>'; }).join('');
    return '<section class="otpi-sec" id="otpi-s-raw">' + secHead('raw', n, 'Raw data', 'Response headers and robots.txt exactly as served.', null, r) +
      card('HTTP response headers <small>' + Object.keys(h).length + '</small>', '<div class="otpi-tbl-w"><table class="otpi-tbl"><tbody>' + rows + '</tbody></table></div>') +
      (r.robots.raw ? card('robots.txt', '<pre class="otpi-code otpi-code--tall"><code>' + esc(r.robots.raw) + '</code></pre>') : '') +
      '</section>';
  }

  function renderPsi(box, d) {
    if (!d || d.score == null) { box.innerHTML = '<p class="otpi-muted">PageSpeed returned no data for this URL.</p>'; return; }
    function labState(s) { return s == null ? 'info' : (s >= 0.9 ? 'good' : (s >= 0.5 ? 'ok' : 'bad')); }
    var labNames = { lcp: 'Largest Contentful Paint', fcp: 'First Contentful Paint', tbt: 'Total Blocking Time', cls: 'Cumulative Layout Shift', si: 'Speed Index' };
    var lab = Object.keys(labNames).filter(function (k) { return d.lab[k]; }).map(function (k) {
      return '<div class="otpi-vital otpi-t-' + labState(d.lab[k].score) + '"><small>' + esc(labNames[k]) + '</small><b>' + esc(d.lab[k].display) + '</b></div>';
    }).join('');
    var fieldNames = { lcp: ['LCP', function (v) { return (v / 1000).toFixed(1) + ' s'; }], inp: ['INP', function (v) { return v + ' ms'; }], cls: ['CLS', function (v) { return (v / 100).toFixed(2); }], fcp: ['FCP', function (v) { return (v / 1000).toFixed(1) + ' s'; }], ttfb: ['TTFB', function (v) { return (v / 1000).toFixed(2) + ' s'; }] };
    var catT = { FAST: 'good', AVERAGE: 'ok', SLOW: 'bad' };
    var field = Object.keys(fieldNames).filter(function (k) { return d.field[k] && d.field[k].p75 != null; }).map(function (k) {
      return '<div class="otpi-vital otpi-t-' + (catT[d.field[k].category] || 'info') + '"><small>' + fieldNames[k][0] + ' (p75)</small><b>' + fieldNames[k][1](d.field[k].p75) + '</b></div>';
    }).join('');
    box.innerHTML = '<div class="otpi-psi-grid"><div class="otpi-psi-score">' + ring(d.score, 'md', 'Mobile') + '<span>Lighthouse performance</span></div><div class="otpi-vitals">' + lab + '</div></div>' +
      (field ? '<h4 class="otpi-sub">Real users (Chrome UX Report' + (d.origin ? ', whole origin' : '') + ')' + (d.overall ? ' · ' + pill(d.overall === 'FAST' ? 'Passing' : (d.overall === 'AVERAGE' ? 'Needs work' : 'Failing'), d.overall === 'FAST' ? 'pass' : (d.overall === 'AVERAGE' ? 'warn' : 'fail')) : '') + '</h4><div class="otpi-vitals otpi-vitals--field">' + field + '</div>' : '<p class="otpi-note">Not enough real-user traffic for Chrome UX Report field data.</p>');
    animateRings(box);
  }

  function animateRings(scope) {
    scope.querySelectorAll('.otpi-ring-fg').forEach(function (c) {
      requestAnimationFrame(function () { c.style.strokeDashoffset = c.getAttribute('data-off'); });
    });
    scope.querySelectorAll('[data-count]').forEach(function (b) {
      var to = Number(b.getAttribute('data-count')), t0 = null;
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / 1100);
        b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Page X-ray: the real page, every heading boxed and labelled         */
  /* ------------------------------------------------------------------ */

  var XR = {
    colors: { 1: '#ff2d55', 2: '#ff8a00', 3: '#f5c400', 4: '#18b26b', 5: '#1e88ff', 6: '#9b51e0' },
    ink: { 1: '#fff', 2: '#fff', 3: '#1d1600', 4: '#fff', 5: '#fff', 6: '#fff' },
    views: { d: { w: 1280, label: 'Desktop' }, m: { w: 390, label: 'Mobile' } }
  };

  function secXray(r, n) {
    var hd = r.headings;
    var chips = [1, 2, 3, 4, 5, 6].map(function (l) {
      var c = hd.counts['h' + l];
      return '<button type="button" class="otpi-xr-chip is-on" data-xl="' + l + '" style="--c:' + XR.colors[l] + ';--k:' + XR.ink[l] + '"' + (c ? '' : ' disabled') + ' aria-pressed="true"><b>H' + l + '</b><i>' + c + '</i></button>';
    }).join('');
    return '<section class="otpi-sec" id="otpi-s-xray">' + secHead('xray', n, 'Page X-ray', 'The page itself, with every heading boxed and labelled where it sits on screen.', null, r) +
      '<div class="otpi-card otpi-xr-card" data-xray>' +
        '<div class="otpi-xr-bar">' +
          '<div class="otpi-serp-tabs otpi-xr-views" role="tablist"><button type="button" class="is-on" data-xv="d">Desktop</button><button type="button" data-xv="m">Mobile</button></div>' +
          '<div class="otpi-xr-chips" role="group" aria-label="Heading levels">' + chips + '</div>' +
          '<button type="button" class="otpi-xr-chip otpi-xr-chip--img" data-xi aria-pressed="false" style="--c:#0b2545;--k:#fff"><b>IMG</b><i>alt</i></button>' +
          '<button type="button" class="otpi-xr-full" data-xa="full" title="Full screen">' + I.expand + '<span>Full screen</span></button>' +
        '</div>' +
        '<div class="otpi-xr-sum" data-xsum><span class="otpi-xr-spin"></span>Rendering the page…</div>' +
        '<div class="otpi-xr-grid">' +
          '<div class="otpi-xr-view" data-xview><div class="otpi-xr-load"><span class="otpi-xr-spin"></span><b>Loading X-ray</b><small>Fetching the raw HTML and painting it with JavaScript off</small></div></div>' +
          '<ol class="otpi-xr-list" data-xlist></ol>' +
        '</div>' +
        '<p class="otpi-xr-note">Rendered from the raw HTML with JavaScript switched off, which is what Google reads on its first crawl pass. Content that only appears after scripts run will be missing here, and that is worth knowing too.</p>' +
      '</div>' +
    '</section>';
  }

  function xrayDoc(html, pageUrl) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var base = pageUrl;
    var b0 = doc.querySelector('base[href]');
    if (b0) { try { base = new URL(b0.getAttribute('href'), pageUrl).href; } catch (e) {} }
    function kill(sel) { doc.querySelectorAll(sel).forEach(function (el) { el.remove(); }); }
    kill('base, script, meta[http-equiv], link[rel~="prefetch"], link[rel~="modulepreload"], link[rel~="manifest"], link[rel~="serviceworker"]');

    // Stylesheets that wait on an onload handler to switch on.
    doc.querySelectorAll('link[rel~="preload"]').forEach(function (l) {
      if ((l.getAttribute('as') || '').toLowerCase() === 'style') l.setAttribute('rel', 'stylesheet'); else l.remove();
    });
    doc.querySelectorAll('link[rel~="stylesheet"][media="print"][onload], link[rel~="stylesheet"][media="none"]').forEach(function (l) { l.setAttribute('media', 'all'); });

    doc.querySelectorAll('*').forEach(function (el) {
      for (var i = el.attributes.length - 1; i >= 0; i--) { if (/^on/i.test(el.attributes[i].name)) el.removeAttribute(el.attributes[i].name); }
    });
    doc.querySelectorAll('a[href^="javascript:" i]').forEach(function (a) { a.setAttribute('href', '#'); });

    // Lazy loaded images: promote the real source.
    var srcAttrs = ['data-lazy-src', 'data-src', 'data-original', 'data-ll-src', 'data-orig-src', 'data-lazy'];
    var setAttrs = ['data-lazy-srcset', 'data-srcset', 'data-ll-srcset'];
    doc.querySelectorAll('img, source, video').forEach(function (el) {
      srcAttrs.forEach(function (a) {
        var v = el.getAttribute(a);
        if (v && !/^data:/i.test(v)) el.setAttribute(el.tagName === 'SOURCE' ? 'srcset' : (el.tagName === 'VIDEO' ? 'poster' : 'src'), v);
      });
      setAttrs.forEach(function (a) { var v = el.getAttribute(a); if (v) el.setAttribute('srcset', v); });
      if (el.getAttribute('data-sizes') === 'auto' || el.getAttribute('sizes') === 'auto') el.setAttribute('sizes', '100vw');
      el.removeAttribute('loading');
    });
    doc.querySelectorAll('[data-bg], [data-background-image], [data-lazy-background]').forEach(function (el) {
      var v = el.getAttribute('data-bg') || el.getAttribute('data-background-image') || el.getAttribute('data-lazy-background');
      if (v && !/url\(/i.test(v)) v = 'url("' + v.replace(/"/g, '') + '")';
      if (v) el.style.backgroundImage = v;
    });
    // Embedded frames cannot run scripts in here, so park them as grey boxes.
    doc.querySelectorAll('iframe, frame, object, embed').forEach(function (f) {
      f.removeAttribute('srcdoc');
      if (f.tagName === 'IFRAME' || f.tagName === 'FRAME') f.setAttribute('src', 'about:blank'); else f.removeAttribute('data');
      f.style.background = '#e7edf3';
    });

    if (!doc.head) doc.documentElement.insertBefore(doc.createElement('head'), doc.body);
    var bt = doc.createElement('base');
    bt.setAttribute('href', base);
    doc.head.insertBefore(bt, doc.head.firstChild);
    var st = doc.createElement('style');
    st.textContent =
      'html{overflow-y:auto!important;scroll-behavior:auto!important}' +
      '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' +
      '[data-aos],.wow,.reveal,.fade-in,.animate__animated,.elementor-invisible,.et_pb_animation_top,.et-waypoint,.sal-animate,[data-sal],.js-reveal{opacity:1!important;visibility:visible!important;transform:none!important}' +
      'img.lazyload,img.lazyloading,img[data-src],img[data-lazy-src],img.rocket-lazyload,img.lazy{opacity:1!important;visibility:visible!important}' +
      '#preloader,#loader,.preloader,.page-loader,.loader-wrap,#page-preloader,.site-preloader,#loading-screen{display:none!important}' +
      'a,button,input,select,textarea,label,summary,[role="button"]{pointer-events:none!important}';
    doc.head.appendChild(st);
    return (doc.doctype ? '<!DOCTYPE html>' : '') + doc.documentElement.outerHTML;
  }

  function initXray(wrap, r, cfg) {
    var card = wrap.querySelector('[data-xray]');
    if (!card) return;
    var view = card.querySelector('[data-xview]');
    var list = card.querySelector('[data-xlist]');
    var sum = card.querySelector('[data-xsum]');
    var state = { v: 'd', levels: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, img: false, k: 1, items: [], imgs: [] };
    var ifr, scaler, timers = [];

    function fail(msg) {
      sum.innerHTML = '';
      sum.style.display = 'none';
      view.innerHTML = '<div class="otpi-xr-load is-err"><b>X-ray unavailable</b><small>' + esc(msg) + '</small></div>';
    }

    fetch(cfg.rest + 'xray', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ url: r.final_url }) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (o) {
        if (!o.ok || !o.j || typeof o.j.html !== 'string') throw new Error((o.j && o.j.message) || 'The page could not be loaded.');
        build(xrayDoc(o.j.html, o.j.final_url || r.final_url));
      })
      .catch(function (e) { fail(e.message || 'The page could not be loaded.'); });

    function build(src) {
      view.innerHTML = '<div class="otpi-xr-scale"><iframe title="X-ray of ' + esc(r.host) + '" sandbox="allow-same-origin" referrerpolicy="no-referrer" tabindex="-1"></iframe></div>';
      scaler = view.firstChild;
      ifr = scaler.firstChild;
      fit();
      ifr.addEventListener('load', schedule);
      ifr.srcdoc = src;
      if ('ResizeObserver' in window) new ResizeObserver(function () { fit(); }).observe(view);
      else window.addEventListener('resize', fit);
    }

    function fit() {
      if (!ifr) return;
      var full = card.classList.contains('is-full');
      var w = XR.views[state.v].w;
      var avail = view.clientWidth || 600;
      var visH = full ? Math.max(320, card.clientHeight - card.querySelector('.otpi-xr-bar').offsetHeight - sum.offsetHeight - 40) : Math.max(420, Math.min(760, Math.round(window.innerHeight * 0.68)));
      var k = state.v === 'd' ? avail / w : Math.min(1, avail / w);
      var h = Math.round(visH / k);
      state.k = k;
      ifr.style.width = w + 'px';
      ifr.style.height = h + 'px';
      scaler.style.width = w + 'px';
      scaler.style.height = h + 'px';
      scaler.style.transform = 'scale(' + k + ')';
      scaler.style.left = state.v === 'd' ? '0' : Math.max(0, Math.round((avail - w * k) / 2)) + 'px';
      view.style.height = Math.round(h * k) + 'px';
      view.classList.toggle('is-m', state.v === 'm');
      if (state.items.length) draw();
    }

    function schedule() {
      timers.forEach(clearTimeout);
      draw();
      timers = [350, 1200, 2600, 5000].map(function (t) { return setTimeout(draw, t); });
    }

    function seen(el, d) {
      var rc = el.getBoundingClientRect();
      var cs = d.defaultView.getComputedStyle(el);
      if (rc.width < 2 || rc.height < 2) {
        var why = 'zero size';
        if (!el.getClientRects().length) why = 'display: none';
        else if (!(el.textContent || '').trim()) why = 'empty';
        else if (cs.position === 'absolute' || cs.position === 'fixed') why = 'screen reader only';
        return { rc: rc, vis: false, why: why };
      }
      var W = d.documentElement.clientWidth;
      if (rc.right < 0 || rc.left > W || rc.bottom + (d.defaultView.scrollY || 0) < 0) return { rc: rc, vis: false, why: 'off screen' };
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })) return { rc: rc, vis: false, why: 'hidden by CSS' };
      if (cs.visibility === 'hidden' || cs.opacity === '0') return { rc: rc, vis: false, why: 'hidden by CSS' };
      if (rc.width <= 2 && rc.height <= 2) return { rc: rc, vis: false, why: 'screen reader only' };
      var clip = cs.clip && cs.clip !== 'auto' && /rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(cs.clip);
      if (clip || (cs.clipPath && /inset\(50%\)/.test(cs.clipPath))) return { rc: rc, vis: false, why: 'screen reader only' };
      return { rc: rc, vis: true };
    }

    function box(d, layer, rc, sx, sy, color, ink, label, sub, dashed, k, textRc) {
      var pad = 4;
      var lp = Math.max(11, Math.round(12.5 / k));
      var bw = Math.max(2, Math.round(3 / Math.max(k, 0.5)));
      var R = { l: rc.left + sx - pad, t: rc.top + sy - pad, w: rc.width + pad * 2, h: rc.height + pad * 2 };
      var rad = Math.round(4 / k);
      var b = d.createElement('div');
      b.setAttribute('style', 'position:absolute;box-sizing:border-box;margin:0;padding:0;pointer-events:none;display:block;' +
        'left:' + R.l + 'px;top:' + R.t + 'px;width:' + R.w + 'px;height:' + R.h + 'px;' +
        'border:' + bw + 'px ' + (dashed ? 'dashed' : 'solid') + ' ' + color + ';border-radius:' + rad + 'px;background:' + color + '1f;' +
        'box-shadow:0 0 0 ' + Math.max(1, Math.round(1 / k)) + 'px rgba(255,255,255,.85),0 ' + Math.round(6 / k) + 'px ' + Math.round(18 / k) + 'px rgba(0,0,0,.28);transition:background .2s,box-shadow .2s');
      var t = d.createElement('div');
      t.setAttribute('style', 'position:absolute;left:' + (-bw) + 'px;top:' + (-bw) + 'px;margin:0;display:flex;align-items:center;gap:' + Math.round(lp * 0.45) + 'px;white-space:nowrap;max-width:' + Math.max(R.w + bw * 2, lp * 10) + 'px;overflow:hidden;box-sizing:border-box;' +
        'padding:' + Math.round(lp * 0.32) + 'px ' + Math.round(lp * 0.55) + 'px;border-radius:' + rad + 'px;' +
        'background:' + color + ';color:' + ink + ';font:800 ' + lp + 'px/1.05 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;text-transform:none;text-align:left;box-shadow:0 ' + Math.round(2 / k) + 'px ' + Math.round(6 / k) + 'px rgba(0,0,0,.25)');
      t.textContent = label;
      if (sub) {
        var s = d.createElement('span');
        s.setAttribute('style', 'font:600 ' + Math.round(lp * 0.82) + 'px/1.05 ui-sans-serif,system-ui,-apple-system,Segoe UI,Arial,sans-serif;opacity:.9;overflow:hidden;text-overflow:ellipsis');
        s.textContent = sub;
        t.appendChild(s);
      }
      b.appendChild(t);
      layer.appendChild(b);
      return { b: b, t: t, R: R, bw: bw, rad: rad, textR: textRc ? { l: textRc.left + sx, r: textRc.right + sx } : null };
    }

    // Put each tag where it covers the least: above the box, else inside on the empty right side, else inside top left.
    function placeLabels(boxes) {
      function hit(a, c) { return a.x < c.l + c.w && a.x + a.w > c.l && a.y < c.t + c.h && a.y + a.h > c.t; }
      var placed = [];
      boxes.forEach(function (o) {
        var lw = o.t.offsetWidth, lh = o.t.offsetHeight, R = o.R, bw = o.bw, rad = o.rad;
        var above = { x: R.l, y: R.t - lh + 1, w: lw, h: lh };
        var right = { x: R.l + R.w - lw, y: R.t, w: lw, h: lh };
        function free(c, skipBoxes) {
          if (c.y < 0) return false;
          for (var i = 0; i < placed.length; i++) if (hit(c, { l: placed[i].x, t: placed[i].y, w: placed[i].w, h: placed[i].h })) return false;
          if (!skipBoxes) for (var j = 0; j < boxes.length; j++) if (boxes[j] !== o && hit(c, { l: boxes[j].R.l + 2, t: boxes[j].R.t + 2, w: boxes[j].R.w - 4, h: boxes[j].R.h - 4 })) return false;
          return true;
        }
        var ts = o.t.style;
        if (o.inside !== true && free(above)) {
          ts.top = 'auto'; ts.bottom = '100%'; ts.left = (-bw) + 'px'; ts.right = 'auto';
          ts.borderRadius = rad + 'px ' + rad + 'px 0 0';
          placed.push(above);
        } else if (o.inside !== true && o.textR && o.textR.r + 10 < right.x && lw < R.w * 0.9 && free(right, true)) {
          ts.top = (-bw) + 'px'; ts.bottom = 'auto'; ts.left = 'auto'; ts.right = (-bw) + 'px';
          ts.borderRadius = '0 ' + rad + 'px 0 ' + rad + 'px';
          placed.push(right);
        } else {
          ts.top = (-bw) + 'px'; ts.bottom = 'auto'; ts.left = (-bw) + 'px'; ts.right = 'auto';
          ts.borderRadius = rad + 'px 0 ' + rad + 'px 0';
          placed.push({ x: R.l, y: R.t, w: lw, h: lh });
        }
      });
    }

    function draw() {
      var d;
      try { d = ifr.contentDocument; } catch (e) { d = null; }
      if (!d || !d.body) return;
      var old = d.getElementById('otpi-xr-layer');
      if (old) old.remove();
      var layer = d.createElement('div');
      layer.id = 'otpi-xr-layer';
      layer.setAttribute('style', 'position:absolute!important;left:0!important;top:0!important;width:0!important;height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:visible!important;z-index:2147483647!important;pointer-events:none!important;display:block!important;transform:none!important;opacity:1!important;visibility:visible!important;filter:none!important');
      var win = d.defaultView;
      var sx = win.scrollX || 0, sy = win.scrollY || 0;
      var k = state.k;
      d.documentElement.appendChild(layer);
      var drawn = [];
      var hs = d.body.querySelectorAll('h1,h2,h3,h4,h5,h6');
      var counter = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      var items = [];
      Array.prototype.forEach.call(hs, function (h, i) {
        if (h.closest('#otpi-xr-layer')) return;
        var lvl = +h.tagName.charAt(1);
        counter[lvl]++;
        var text = (h.textContent || '').replace(/\s+/g, ' ').trim();
        var v = seen(h, d);
        var it = { el: h, lvl: lvl, n: counter[lvl], i: i, text: text, vis: v.vis, why: v.why, y: v.rc.top + sy, box: null };
        if (v.vis) {
          var tr = null;
          try { var rg = d.createRange(); rg.selectNodeContents(h); tr = rg.getBoundingClientRect(); } catch (e) {}
          var o = box(d, layer, v.rc, sx, sy, XR.colors[lvl], XR.ink[lvl], 'H' + lvl, text ? (text.length > 60 ? text.slice(0, 58) + '…' : text) : 'empty heading', !text, k, tr);
          it.box = o.b;
          it.box.setAttribute('data-l', lvl);
          if (state.levels[lvl]) drawn.push(o); else it.box.style.display = 'none';
        }
        items.push(it);
      });
      var imgs = [];
      if (state.img) {
        Array.prototype.slice.call(d.body.querySelectorAll('img'), 0, 200).forEach(function (im) {
          var v = seen(im, d);
          if (!v.vis || v.rc.width < 24 || v.rc.height < 24) return;
          var has = im.hasAttribute('alt');
          var alt = (im.getAttribute('alt') || '').trim();
          var col = !has ? '#e5484d' : (alt ? '#0b2545' : '#e09412');
          var lab = !has ? 'NO ALT' : (alt ? 'ALT' : 'ALT=""');
          var o = box(d, layer, v.rc, sx, sy, col, '#fff', lab, alt ? (alt.length > 50 ? alt.slice(0, 48) + '…' : alt) : (has ? 'decorative' : 'missing'), true, k);
          o.inside = true;
          drawn.push(o);
          imgs.push(has ? (alt ? 'ok' : 'empty') : 'missing');
        });
      }
      placeLabels(drawn);
      state.items = items;
      state.imgs = imgs;
      renderSide();
    }

    function renderSide() {
      var items = state.items;
      var vis = items.filter(function (x) { return x.vis; }).length;
      var hid = items.length - vis;
      var h1 = items.filter(function (x) { return x.lvl === 1; });
      var h1vis = h1.filter(function (x) { return x.vis; }).length;
      var bits = ['<b>' + plural(items.length, 'heading') + '</b> in the HTML', '<b>' + num(vis) + '</b> boxed on screen'];
      if (hid) bits.push('<b class="otpi-bad">' + num(hid) + ' hidden</b>');
      if (!h1.length) bits.push('<b class="otpi-bad">no H1</b>');
      else if (!h1vis) bits.push('<b class="otpi-bad">H1 is not visible</b>');
      if (state.img) {
        var miss = state.imgs.filter(function (x) { return x === 'missing'; }).length;
        bits.push(plural(state.imgs.length, 'image') + ' tagged' + (miss ? ', <b class="otpi-bad">' + num(miss) + ' missing alt</b>' : ''));
      }
      var d = ifr && ifr.contentDocument;
      var thin = d && d.body && (d.body.textContent || '').replace(/\s+/g, ' ').trim().length < 250;
      card.querySelectorAll('[data-xl]').forEach(function (c) {
        var lv = +c.getAttribute('data-xl');
        var cnt = items.filter(function (x) { return x.lvl === lv; }).length;
        c.querySelector('i').textContent = cnt;
        c.disabled = !cnt;
      });
      sum.style.display = '';
      sum.innerHTML = bits.join('<i>·</i>') + (thin ? '<span class="otpi-tag otpi-tag--warn">Little or no content without JavaScript</span>' : '');
      list.innerHTML = items.length ? items.map(function (x, idx) {
        return '<li class="' + (x.vis ? '' : 'is-hid') + (state.levels[x.lvl] ? '' : ' is-off') + '" style="--c:' + XR.colors[x.lvl] + ';--k:' + XR.ink[x.lvl] + ';--lvl:' + (x.lvl - 1) + '">' +
          '<button type="button" data-xj="' + idx + '"' + (x.vis ? '' : ' disabled') + '><span class="otpi-xr-tag">H' + x.lvl + '</span><span class="otpi-xr-t">' + (x.text ? esc(x.text) : '<em>Empty heading</em>') + '</span>' +
          (x.vis ? '' : '<span class="otpi-tag otpi-tag--warn">' + esc(x.why) + '</span>') + '</button></li>';
      }).join('') : '<li class="otpi-xr-none">No headings in the HTML.</li>';
    }

    function focusItem(x, scroll) {
      if (!x || !x.box) return;
      var d = ifr.contentDocument;
      if (scroll) {
        var se = d.scrollingElement || d.documentElement;
        se.scrollTop = Math.max(0, x.y - (ifr.clientHeight * 0.3));
      }
      var bs = x.box.style;
      bs.background = XR.colors[x.lvl] + '55';
      bs.boxShadow = '0 0 0 ' + Math.round(6 / state.k) + 'px ' + XR.colors[x.lvl] + '66, 0 0 0 ' + Math.round(10 / state.k) + 'px rgba(255,255,255,.7)';
      clearTimeout(x.__t);
      x.__t = setTimeout(function () { bs.background = XR.colors[x.lvl] + '1f'; bs.boxShadow = '0 0 0 ' + Math.max(1, Math.round(1 / state.k)) + 'px rgba(255,255,255,.85),0 ' + Math.round(6 / state.k) + 'px ' + Math.round(18 / state.k) + 'px rgba(0,0,0,.28)'; }, scroll ? 1600 : 900);
    }

    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-xv]');
      if (b) {
        card.querySelectorAll('[data-xv]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        state.v = b.getAttribute('data-xv');
        fit();
        schedule();
        return;
      }
      b = e.target.closest('[data-xl]');
      if (b) {
        var l = b.getAttribute('data-xl');
        state.levels[l] = state.levels[l] ? 0 : 1;
        b.classList.toggle('is-on', !!state.levels[l]);
        b.setAttribute('aria-pressed', state.levels[l] ? 'true' : 'false');
        draw();
        return;
      }
      b = e.target.closest('[data-xi]');
      if (b) {
        state.img = !state.img;
        b.classList.toggle('is-on', state.img);
        b.setAttribute('aria-pressed', state.img ? 'true' : 'false');
        draw();
        return;
      }
      b = e.target.closest('[data-xa="full"]');
      if (b) {
        var on = !card.classList.contains('is-full');
        card.classList.toggle('is-full', on);
        b.querySelector('span').textContent = on ? 'Exit full screen' : 'Full screen';
        setTimeout(function () { fit(); schedule(); }, 30);
        return;
      }
      b = e.target.closest('[data-xj]');
      if (b) focusItem(state.items[+b.getAttribute('data-xj')], true);
    });
    list.addEventListener('mouseover', function (e) {
      var b = e.target.closest('[data-xj]');
      if (b && !b.__h) { b.__h = 1; focusItem(state.items[+b.getAttribute('data-xj')], false); b.addEventListener('mouseleave', function () { b.__h = 0; }, { once: true }); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && card.classList.contains('is-full')) {
        e.stopImmediatePropagation();
        card.querySelector('[data-xa="full"]').click();
      }
    }, true);
  }

  function renderReport(r, cfg, typed) {
    var n = 0;
    var body = [
      secOverview(r),
      secXray(r, ++n), secIssues(r, ++n), secIndex(r, ++n), secMeta(r, ++n), secHeadings(r, ++n), secContent(r, ++n), secLinks(r, ++n),
      secImages(r, ++n), secSchema(r, ++n), secSocial(r, ++n), secTags(r, ++n), secPerf(r, ++n, cfg), secSecurity(r, ++n), secGeo(r, ++n), secRaw(r, ++n)
    ].join('');

    var cta = cfg.cta && cfg.cta.text ? '<div class="otpi-cta"><div><b>' + esc(cfg.cta.text) + '</b></div>' + (cfg.cta.url ? '<a class="otpi-btn otpi-btn--green" href="' + esc(safeUrl(cfg.cta.url) || cfg.cta.url) + '">' + esc(cfg.cta.button || 'Get in touch') + I.arrow + '</a>' : '') + '</div>' : '';

    var nav = SECTIONS.map(function (s) {
      var sc = s[2] && r.scores.categories[s[2]] ? r.scores.categories[s[2]].score : null;
      return '<a href="#otpi-s-' + s[0] + '" data-nav="' + s[0] + '"><span>' + esc(s[1]) + '</span>' + (sc !== null ? '<i class="otpi-navs otpi-t-' + tone(sc) + '">' + sc + '</i>' : (s[0] === 'issues' ? '<i class="otpi-navs otpi-navs--n">' + (r.scores.counts.critical + r.scores.counts.warning + r.scores.counts.notice) + '</i>' : '')) + '</a>';
    }).join('');

    var wrap = document.createElement('div');
    wrap.className = 'otpi-layer otpi-report';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Page Intel report');
    wrap.innerHTML =
      '<div class="otpi-top">' +
        '<div class="otpi-top-brand"><span class="otpi-logo">' + I.globe + '</span><b>' + accent(cfg.title || 'Page Intel') + '</b></div>' +
        '<form class="otpi-top-form"><span class="otpi-top-score otpi-t-' + tone(r.scores.overall) + '">' + r.scores.overall + '</span><input type="text" name="url" value="' + esc(r.final_url) + '" spellcheck="false" aria-label="Scan another URL"><button type="submit" title="Scan this URL">' + I.arrow + '</button></form>' +
        '<div class="otpi-top-a">' +
          '<button type="button" class="otpi-ib otpi-ib--menu" data-a="menu" title="Sections">' + I.menu + '</button>' +
          '<button type="button" class="otpi-ib" data-a="rescan" title="Rescan (skip cache)">' + I.redo + '</button>' +
          '<button type="button" class="otpi-ib" data-a="copy" title="Copy share link">' + I.link + '</button>' +
          '<button type="button" class="otpi-ib" data-a="json" title="Download JSON">' + I.down + '</button>' +
          '<button type="button" class="otpi-ib" data-a="print" title="Print or save as PDF">' + I.print + '</button>' +
          '<button type="button" class="otpi-ib otpi-ib--x" data-a="close" title="Close (Esc)">' + I.x + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="otpi-body">' +
        '<nav class="otpi-nav">' + nav + '</nav>' +
        '<main class="otpi-main"><div class="otpi-main-in">' + body + cta +
          '<footer class="otpi-foot">Generated by ' + esc(cfg.title || 'Page Intel') + (cfg.site ? ' · ' + esc(cfg.site) : '') + ' · ' + esc(new Date(r.scanned_at).toLocaleString('en-US')) + ' · scan took ' + ms(r.elapsed_ms) + '</footer>' +
        '</div></main>' +
      '</div>' +
      '<div class="otpi-toast" aria-live="polite"></div>';

    document.body.appendChild(wrap);
    lockScroll(true);
    var main = wrap.querySelector('.otpi-main');
    requestAnimationFrame(function () {
      wrap.classList.add('is-in');
      setTimeout(function () { animateRings(wrap.querySelector('.otpi-sec--overview')); }, 250);
    });

    try {
      var u = new URL(location.href);
      u.searchParams.set('pi', typed || r.input_url);
      history.replaceState(null, '', u.toString());
    } catch (e) {}

    function toast(msg) {
      var t = wrap.querySelector('.otpi-toast');
      t.textContent = msg;
      t.classList.add('is-on');
      clearTimeout(t.__t);
      t.__t = setTimeout(function () { t.classList.remove('is-on'); }, 2200);
    }

    function close() {
      wrap.classList.remove('is-in');
      wrap.classList.add('is-out');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { wrap.remove(); lockScroll(false); }, 350);
      try {
        var u = new URL(location.href);
        u.searchParams.delete('pi');
        history.replaceState(null, '', u.toString());
      } catch (e) {}
    }
    function onKey(e) { if (e.key === 'Escape' && !document.querySelector('.otpi-scan')) close(); }
    document.addEventListener('keydown', onKey);

    function jump(id) {
      var el = wrap.querySelector('#otpi-s-' + id);
      if (el) main.scrollTo({ top: el.offsetTop - 16, behavior: 'smooth' });
      wrap.classList.remove('nav-open');
    }

    wrap.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]');
      if (a) {
        var act = a.getAttribute('data-a');
        if (act === 'close') close();
        if (act === 'menu') wrap.classList.toggle('nav-open');
        if (act === 'rescan') { wrap.remove(); scan(typed || r.input_url, cfg, true); }
        if (act === 'print') {
          wrap.querySelectorAll('details').forEach(function (d) { d.setAttribute('open', ''); });
          animateRings(wrap);
          setTimeout(function () { window.print(); }, 300);
        }
        if (act === 'json') {
          var blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
          var link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = 'page-intel-' + r.host.replace(/[^a-z0-9.-]/gi, '') + '.json';
          document.body.appendChild(link); link.click(); link.remove();
          setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
        }
        if (act === 'copy') {
          var share = location.href;
          if (navigator.clipboard) navigator.clipboard.writeText(share).then(function () { toast('Share link copied'); }, function () { toast(share); });
          else toast(share);
        }
        return;
      }
      var j = e.target.closest('[data-jump]');
      if (j) { e.preventDefault(); jump(j.getAttribute('data-jump')); return; }
      var nv = e.target.closest('[data-nav]');
      if (nv) { e.preventDefault(); jump(nv.getAttribute('data-nav')); return; }
      var tb = e.target.closest('[data-tab]');
      if (tb) {
        var cardEl = tb.closest('.otpi-card');
        cardEl.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('is-on', b === tb); });
        cardEl.querySelectorAll('[data-panel]').forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-panel') === tb.getAttribute('data-tab')); });
        return;
      }
      var sb = e.target.closest('[data-serp]');
      if (sb) {
        var c2 = sb.closest('.otpi-card');
        c2.querySelectorAll('[data-serp]').forEach(function (b) { b.classList.toggle('is-on', b === sb); });
        c2.querySelector('.otpi-serp').setAttribute('data-mode', sb.getAttribute('data-serp'));
      }
    });

    wrap.querySelector('.otpi-top-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = this.querySelector('input').value.trim();
      if (v) { wrap.remove(); scan(v, cfg, false); }
    });

    // Scroll spy + reveal on scroll.
    if ('IntersectionObserver' in window) {
      var links = {};
      wrap.querySelectorAll('[data-nav]').forEach(function (a) { links[a.getAttribute('data-nav')] = a; });
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            var id = en.target.id.replace('otpi-s-', '');
            Object.keys(links).forEach(function (k) { links[k].classList.toggle('is-on', k === id); });
          }
        });
      }, { root: main, rootMargin: '-20% 0px -70% 0px' });
      var reveal = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('is-vis');
            animateRings(en.target.querySelector('.otpi-sh') || en.target);
            reveal.unobserve(en.target);
          }
        });
      }, { root: main, rootMargin: '0px 0px -10% 0px' });
      wrap.querySelectorAll('.otpi-sec').forEach(function (s) {
        spy.observe(s);
        if (!s.classList.contains('otpi-sec--overview')) reveal.observe(s); else s.classList.add('is-vis');
      });
    } else {
      wrap.querySelectorAll('.otpi-sec').forEach(function (s) { s.classList.add('is-vis'); });
      animateRings(wrap);
    }

    initXray(wrap, r, cfg);

    // Core Web Vitals, loaded after the report is on screen.
    var psiBox = wrap.querySelector('[data-psi]');
    if (psiBox) {
      fetch(cfg.rest + 'psi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: r.final_url }) })
        .then(function (res) { return res.json().then(function (j) { return { ok: res.ok, j: j }; }); })
        .then(function (o) {
          if (!o.ok) throw new Error(o.j && o.j.message ? o.j.message : 'PageSpeed failed');
          renderPsi(psiBox, o.j);
        })
        .catch(function (e) { psiBox.innerHTML = '<p class="otpi-muted">Core Web Vitals unavailable: ' + esc(e.message) + '</p>'; });
    }
  }

  /* ------------------------------------------------------------------ */

  function boot() { document.querySelectorAll('.otpi-app').forEach(function (el) { if (!el.__otpi) mount(el); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.OTPageIntel = { render: renderReport, scan: scan };
})();
