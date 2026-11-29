/* OT Redirect Checker v1.3.3 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- */
  /* Helpers                                                           */
  /* ---------------------------------------------------------------- */

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function parse(u) { try { return new URL(u); } catch (e) { return null; } }
  function bare(h) { return String(h || '').replace(/^www\./i, ''); }
  function norm(u) { var p = parse(u); return p ? (p.protocol + '//' + p.host.toLowerCase() + p.pathname.replace(/\/+$/, '') + p.search) : String(u || ''); }
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, REDUCED ? 0 : ms); }); }

  function accentTitle(t) {
    var w = String(t).trim().split(/\s+/);
    if (w.length < 2) return esc(t);
    var last = w.pop();
    return esc(w.join(' ')) + ' <span>' + esc(last) + '</span>';
  }

  function copy(text, btn) {
    var done = function () {
      if (!btn) return;
      if (!btn._l) btn._l = btn.innerHTML;
      btn.classList.add('is-copied');
      btn.innerHTML = ICON.check + 'Copied';
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.innerHTML = btn._l; btn.classList.remove('is-copied'); }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fb); else fb();
    function fb() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* no-op */ }
      document.body.removeChild(ta);
    }
  }

  var ICON = {
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    pass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5"/><path d="M12 17h.01"/></svg>',
    fail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/></svg>',
    loop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>'
  };

  var STATUS = {
    200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content',
    300: 'Multiple Choices', 301: 'Moved Permanently', 302: 'Found', 303: 'See Other', 304: 'Not Modified', 307: 'Temporary Redirect', 308: 'Permanent Redirect',
    400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 410: 'Gone', 429: 'Too Many Requests',
    500: 'Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
    520: 'Unknown Error (Cloudflare)', 521: 'Web Server Is Down (Cloudflare)', 522: 'Connection Timed Out (Cloudflare)', 523: 'Origin Unreachable (Cloudflare)',
    524: 'Timeout Occurred (Cloudflare)', 525: 'SSL Handshake Failed (Cloudflare)', 526: 'Invalid SSL Certificate (Cloudflare)', 530: 'Origin Error (Cloudflare)'
  };

  function hopKind(h) {
    if (h.type === 'blocked') return 'wall';
    if (h.type === 'error' || !h.status) return 'err';
    if (h.type === 'meta' || h.type === 'js') return 'client';
    if (h.status === 301 || h.status === 308) return 'perm';
    if (h.status >= 300 && h.status < 400) return 'temp';
    if (h.status >= 200 && h.status < 300) return 'ok';
    return 'err';
  }
  function hopCode(h) { return h.type === 'meta' ? 'META' : h.type === 'js' ? 'JS' : (h.status ? String(h.status) : 'ERR'); }
  function hopLabel(h) {
    if (h.type === 'blocked') return 'Blocked by ' + (h.wall === 'bot protection' ? 'bot protection' : h.wall + ' bot protection');
    if (h.type === 'meta') return 'Meta refresh' + (h.delay ? ' after ' + h.delay + 's' : '');
    if (h.type === 'js') return 'JavaScript redirect';
    if (h.type === 'error' || !h.status) return 'No response';
    return STATUS[h.status] || 'HTTP ' + h.status;
  }
  function hopNote(h, ua) {
    var k = hopKind(h);
    if (k === 'wall') return 'The site turned away our checker, not your visitors. Every hop before this is accurate.' + (ua === 'googlebot' ? ' Sites verify Googlebot by IP address, so a checker posing as Googlebot is often blocked.' : '');
    if (k === 'perm') return 'Permanent redirect. Passes link equity.';
    if (k === 'temp') return 'Temporary redirect. Search engines may keep the old URL.';
    if (h.type === 'meta') return 'Client-side redirect. Slower, and weaker than a server 301.';
    if (h.type === 'js') return 'Client-side redirect. Crawlers must render JavaScript to follow it.';
    if (k === 'ok') return 'Final destination.';
    if (h.status >= 520 && h.status <= 530) return 'Cloudflare reached the site but the server behind it failed to answer properly.';
    return h.error || 'This URL returns an error.';
  }

  /* What changed between two URLs */
  function changes(a, b) {
    var A = parse(a), B = parse(b), out = [];
    if (!A || !B) return out;
    if (A.protocol !== B.protocol) out.push(B.protocol === 'https:' ? ['good', 'HTTPS upgrade'] : ['bad', 'HTTPS downgrade']);
    if (A.host.toLowerCase() !== B.host.toLowerCase()) {
      if (bare(A.host).toLowerCase() === bare(B.host).toLowerCase()) out.push(['info', /^www\./i.test(B.host) ? 'Adds www' : 'Drops www']);
      else out.push(['info', 'New domain: ' + B.host]);
    }
    if (A.pathname !== B.pathname) {
      if (A.pathname.replace(/\/$/, '') === B.pathname.replace(/\/$/, '')) out.push(['info', /\/$/.test(B.pathname) ? 'Adds trailing slash' : 'Drops trailing slash']);
      else if (A.pathname.toLowerCase() === B.pathname.toLowerCase()) out.push(['info', 'Lowercases path']);
      else out.push(['info', 'New path']);
    }
    if (A.search !== B.search) out.push(['info', 'Query string changed']);
    return out;
  }

  /* URL with the parts that changed since the previous hop highlighted */
  function diffUrl(cur, prev) {
    var C = parse(cur), P = parse(prev);
    if (!C) return esc(cur);
    function part(txt, changed) { return changed ? '<mark>' + esc(txt) + '</mark>' : esc(txt); }
    var hasP = !!P;
    return part(C.protocol + '//', hasP && P.protocol !== C.protocol) +
      part(C.host, hasP && P.host.toLowerCase() !== C.host.toLowerCase()) +
      part(C.pathname, hasP && P.pathname !== C.pathname) +
      part(C.search, hasP && P.search !== C.search);
  }

  /* ---------------------------------------------------------------- */
  /* Analysis                                                          */
  /* ---------------------------------------------------------------- */

  function analyze(t) {
    var hops = t.hops || [], redirects = hops.filter(function (h) { return h.type !== 'final' && h.type !== 'error' && h.type !== 'blocked'; });
    var last = hops[hops.length - 1] || {};
    var finalOk = last.type === 'final' && last.status >= 200 && last.status < 300;
    var blocked = last.type === 'blocked';
    return {
      t: t, hops: hops, redirects: redirects, last: last, finalOk: finalOk, blocked: blocked, reached: finalOk || blocked,
      count: redirects.length,
      temp: redirects.filter(function (h) { return hopKind(h) === 'temp'; }),
      client: redirects.filter(function (h) { return hopKind(h) === 'client'; }),
      downgrade: hops.some(function (h, i) { return i > 0 && /^https:/i.test(hops[i - 1].url) && /^http:/i.test(h.url); }),
      noindex: /noindex/i.test((t.robots || '') + ' ' + ((last.headers || {})['x-robots-tag'] || ''))
    };
  }

  function checks(a) {
    var out = [], t = a.t;
    function add(s, label, detail, w) { out.push({ s: s, label: label, detail: detail, w: w || 1 }); }

    if (t.error && !a.hops.length) { add('fail', 'Could not reach this URL', t.error, 4); return out; }
    if (t.http_attempt) {
      var ha = t.http_attempt, code = ha.status ? ha.status + (STATUS[ha.status] ? ' ' + STATUS[ha.status] : '') : 'no response';
      add('warn', 'The http:// version fails (' + code + ')', t.hsts_preload ? 'Browsers never request it because this domain is HSTS preloaded, so visitors are not affected. Old http:// links and some crawlers still hit this error.' : 'Anyone following an old http:// link may see an error. Redirect http to https at the server or CDN.', 2);
    }
    if (t.loop) add('fail', 'Redirect loop', 'The chain points back to a URL it already visited, so browsers and crawlers give up.', 5);
    if (t.too_many) add('fail', 'Too many redirects', 'Stopped after 10 hops. Browsers give up around 20, Google after about 10.', 5);

    if (a.blocked) add('warn', 'Final URL blocked our checker (' + a.last.wall + ')', 'That is the site\'s bot protection, not a broken page. Open ' + a.last.url + ' in your browser to confirm it loads normally.', 4);
    else if (a.last.type === 'error') add('fail', 'Chain ends with no response', a.last.error || 'The last URL did not answer.', 4);
    else if (a.finalOk) add('pass', 'Lands on a ' + a.last.status + ' page', 'The final URL loads normally.', 4);
    else if (a.last.status) add('fail', 'Lands on a ' + a.last.status + ' ' + (STATUS[a.last.status] || 'error'), 'The redirect sends visitors and link equity to a page that does not work.', 4);

    if (!t.loop) {
      if (a.count === 0) add('pass', 'No redirects', 'This URL loads directly. Fastest possible path.', 3);
      else if (a.count === 1) add('pass', '1 redirect', 'A single hop is the ideal redirect.', 3);
      else if (a.count === 2) add('warn', '2 redirects in a chain', 'Collapse it to a single 301 straight to the final URL.', 3);
      else add('fail', a.count + ' redirects in a chain', 'Long chains waste crawl budget, slow visitors down and leak link equity. Point the first URL straight at the last.', 3);
    }

    if (a.temp.length) add('warn', a.temp.length + ' temporary redirect' + (a.temp.length > 1 ? 's' : '') + ' (' + a.temp.map(hopCode).join(', ') + ')', 'If the move is permanent, use a 301 or 308 so search engines index the new URL.', 2);
    else if (a.count) add('pass', 'All server redirects are permanent', '301 and 308 pass full ranking signals.', 2);

    if (a.client.length) add('warn', 'Client-side redirect found (' + a.client.map(hopCode).join(', ') + ')', 'Meta refresh and JavaScript redirects are slower and less reliable than a server-side 301.', 2);
    if (a.downgrade) add('fail', 'HTTPS downgrade', 'A hop goes from https back to http, which browsers flag and visitors notice.', 2);
    if (a.blocked && /^https:/i.test(a.last.url)) add('pass', 'Destination is HTTPS', 'Secure destination.', 2);
    if (a.finalOk) {
      if (/^http:/i.test(a.last.url)) add('warn', 'Final URL is not HTTPS', 'Serve the destination over https.', 2);
      else add('pass', 'Final URL is HTTPS', 'Secure destination.', 2);
      if (t.canonical) {
        if (norm(t.canonical) === norm(a.last.url)) add('pass', 'Canonical matches the final URL', 'Search engines get one consistent signal.', 2);
        else add('warn', 'Final page canonicalizes elsewhere', 'Canonical points to ' + t.canonical + '. Redirect straight there instead.', 2);
      } else add('warn', 'Final page has no canonical tag', 'Add one so the destination confirms itself.', 1);
      if (a.noindex) add('fail', 'Final page is set to noindex', 'The redirect works, but the destination asks search engines not to index it.', 2);
    }
    if (t.total_ms > 1500) add('warn', 'Slow chain (' + t.total_ms + ' ms total)', 'Every hop adds a full round trip before the page even starts loading.', 1);
    else if (a.count) add('pass', 'Fast chain (' + t.total_ms + ' ms total)', 'Redirect overhead is small.', 1);
    return out;
  }

  function score(list) {
    var tot = 0, got = 0;
    list.forEach(function (c) { tot += c.w; got += c.w * (c.s === 'pass' ? 1 : c.s === 'warn' ? 0.5 : 0); });
    return tot ? Math.round(got / tot * 100) : 0;
  }
  function grade(n) {
    if (n >= 90) return { label: 'Clean', cls: 'great' };
    if (n >= 75) return { label: 'Minor issues', cls: 'good' };
    if (n >= 50) return { label: 'Needs work', cls: 'meh' };
    return { label: 'Broken', cls: 'bad' };
  }
  function verdict(a) {
    var t = a.t;
    if (t.error && !a.hops.length) return 'Could not reach this URL';
    if (t.loop) return 'Redirect loop detected';
    if (a.blocked) return a.count ? a.count + ' redirect' + (a.count > 1 ? 's' : '') + ', then a bot wall' : 'Blocked by ' + a.last.wall + ' bot protection';
    if (!a.count) return a.finalOk ? 'No redirects. It lands directly.' : 'No redirect, but the page returns ' + (a.last.status || 'an error');
    var tail = a.finalOk ? ' to a working page' : a.last.status ? ' to a ' + a.last.status : ' to a dead end';
    return a.count + ' redirect' + (a.count > 1 ? 's' : '') + tail;
  }

  /* ---------------------------------------------------------------- */
  /* Fix-it rules                                                      */
  /* ---------------------------------------------------------------- */

  function fixes(a) {
    var start = parse(a.t.url), fin = parse(a.last.url);
    if (!start || !fin || !a.reached) return null;
    var needs = a.count >= 2 || a.temp.length || a.client.length;
    var host = fin.host, finalUrl = fin.href, path = start.pathname + start.search;
    var sameSite = bare(start.host).toLowerCase() === bare(fin.host).toLowerCase();
    var hostOnly = start.pathname === fin.pathname && start.search === fin.search;
    var escHost = host.replace(/\./g, '\\.');
    var apache = [], nginx = [], wp = [];

    if (sameSite) {
      apache.push('# One hop: force https and the ' + (/^www\./i.test(host) ? 'www' : 'non-www') + ' host together');
      apache.push('RewriteEngine On');
      apache.push('RewriteCond %{HTTPS} off [OR]');
      apache.push('RewriteCond %{HTTP_HOST} !^' + escHost + '$ [NC]');
      apache.push('RewriteRule ^ https://' + host + '%{REQUEST_URI} [L,R=301]');
      nginx.push('# One hop: send http and the other host straight to https://' + host);
      nginx.push('server {');
      nginx.push('    listen 80;');
      nginx.push('    server_name ' + bare(host) + ' www.' + bare(host) + ';');
      nginx.push('    return 301 https://' + host + '$request_uri;');
      nginx.push('}');
    }
    if (!hostOnly) {
      if (apache.length) apache.push('');
      apache.push('# Point the old URL straight at the final destination');
      apache.push('Redirect 301 ' + path + ' ' + finalUrl);
      if (nginx.length) nginx.push('');
      nginx.push('# Inside your https server block');
      nginx.push('location = ' + start.pathname + ' {');
      nginx.push('    return 301 ' + finalUrl + ';');
      nginx.push('}');
    }
    wp.push('# WordPress: Redirection plugin, Rank Math or Yoast Premium');
    wp.push('Source URL:  ' + (hostOnly ? start.href : path));
    wp.push('Target URL:  ' + finalUrl);
    wp.push('Type:        301 Moved Permanently');
    wp.push('');
    wp.push('# Then update internal links and your sitemap to');
    wp.push('# point at ' + finalUrl + ' directly.');
    return { needs: needs, apache: apache.join('\n'), nginx: nginx.join('\n'), wp: wp.join('\n') };
  }

  /* ---------------------------------------------------------------- */
  /* Renderers                                                         */
  /* ---------------------------------------------------------------- */

  function strip(hops, animate) {
    return '<div class="otrc-strip' + (animate ? ' is-anim' : '') + '">' + hops.map(function (h, i) {
      return (i ? '<i class="otrc-strip-arrow" style="--i:' + i + '">' + ICON.arrow + '</i>' : '') +
        '<b class="otrc-pill otrc-pill--' + hopKind(h) + '" style="--i:' + i + '">' + esc(hopCode(h)) + '</b>';
    }).join('') + '</div>';
  }

  function hopHTML(h, i, hops, loop, ua) {
    var k = hopKind(h), prev = i ? hops[i - 1].url : null, last = i === hops.length - 1;
    var ch = h.next ? changes(h.url, h.next) : [];
    if (h.via === 'HEAD') ch.push(['info', 'Confirmed with a HEAD request']);
    var hdr = h.headers || {}, hk = Object.keys(hdr);
    var flag = last ? (k === 'wall' ? '<span class="otrc-flag otrc-flag--wall">' + ICON.shield + 'Bot wall</span>' : loop ? '<span class="otrc-flag otrc-flag--err">' + ICON.loop + 'Loops back</span>' : k === 'ok' ? '<span class="otrc-flag otrc-flag--ok">' + ICON.flag + 'Destination</span>' : k === 'err' || (h.status >= 400) ? '<span class="otrc-flag otrc-flag--err">' + ICON.fail + 'Dead end</span>' : '') : '';
    return '<li class="otrc-hop otrc-hop--' + k + (last ? ' is-last' : '') + '" data-i="' + i + '">' +
      '<div class="otrc-node"><span>' + (i + 1) + '</span></div>' +
      '<div class="otrc-hop-card">' +
      '<div class="otrc-hop-top"><span class="otrc-code otrc-code--' + k + '">' + esc(hopCode(h)) + '</span>' +
      '<div class="otrc-hop-title"><b>' + esc(hopLabel(h)) + '</b><small>' + esc(hopNote(h, ua)) + '</small></div>' +
      flag + '<span class="otrc-ms">' + (h.ms != null ? h.ms + ' ms' : '') + '</span></div>' +
      '<div class="otrc-url">' + diffUrl(h.url, prev) + '</div>' +
      (h.next ? '<div class="otrc-next"><span>' + ICON.arrow + 'Sends to</span><code>' + esc(h.next) + '</code></div>' : '') +
      (ch.length ? '<div class="otrc-chips">' + ch.map(function (c) { return '<span class="otrc-chip otrc-chip--' + c[0] + '">' + esc(c[1]) + '</span>'; }).join('') + '</div>' : '') +
      (hk.length ? '<details class="otrc-headers"><summary>Response headers</summary><dl>' + hk.map(function (key) { return '<div><dt>' + esc(key) + '</dt><dd>' + esc(hdr[key]) + '</dd></div>'; }).join('') + '</dl></details>' : '') +
      '</div>' +
      (last ? '' : '<div class="otrc-wire"><span class="otrc-packet"></span></div>') +
      '</li>';
  }

  var CUR_UA = 'browser';
  function timelineHTML(a) {
    return '<ol class="otrc-trail">' + a.hops.map(function (h, i) { return hopHTML(h, i, a.hops, a.t.loop, CUR_UA); }).join('') + '</ol>' +
      (a.blocked ? '<div class="otrc-wallnote">' + ICON.shield + '<p><b>Why a bot wall?</b> Big sites put services like ' + esc(a.last.wall === 'bot protection' ? 'Akamai or Cloudflare' : a.last.wall) + ' in front of their pages to stop scrapers, and they often block requests from servers. Your visitors get through normally. The redirects above are real, only the last response is the bot filter talking.</p>' + (safeUrl(a.last.url) ? '<a class="otog-btn otrc-open" href="' + esc(a.last.url) + '" target="_blank" rel="noopener nofollow">Open it in your browser</a>' : '') + '</div>' : '');
  }

  async function playTimeline(root) {
    var hops = root.querySelectorAll('.otrc-hop');
    hops.forEach(function (h) { h.classList.remove('is-in', 'is-wired'); });
    for (var i = 0; i < hops.length; i++) {
      hops[i].classList.add('is-in');
      await wait(420);
      if (i < hops.length - 1) { hops[i].classList.add('is-wired'); await wait(520); }
    }
  }

  function ringHTML(sc, g) {
    var circ = 2 * Math.PI * 52;
    return '<div class="otog-score otog-score--' + g.cls + '"><svg viewBox="0 0 120 120"><defs><linearGradient id="otrcGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--otog-a1)"/><stop offset="1" stop-color="var(--otog-a2)"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="52" class="otog-ring-bg"/><circle cx="60" cy="60" r="52" class="otog-ring" style="stroke:url(#otrcGrad)" stroke-dasharray="' + circ + '" stroke-dashoffset="' + circ + '" data-off="' + (circ * (1 - sc / 100)) + '"/></svg>' +
      '<div class="otog-score-num"><b data-count="' + sc + '">0</b><span>/100</span></div><div class="otog-grade">' + g.label + '</div></div>';
  }
  function animateRing(scope) {
    var ring = scope.querySelector('.otog-ring'), num = scope.querySelector('[data-count]');
    if (!ring || !num) return;
    var target = +num.getAttribute('data-count');
    requestAnimationFrame(function () { requestAnimationFrame(function () { ring.style.strokeDashoffset = ring.getAttribute('data-off'); }); });
    var st = null;
    requestAnimationFrame(function step(ts) { if (!st) st = ts; var k = Math.min(1, (ts - st) / 1100); num.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); });
  }

  function checklistHTML(list) {
    return '<ul>' + list.slice().sort(function (x, y) { var o = { fail: 0, warn: 1, pass: 2 }; return o[x.s] - o[y.s] || y.w - x.w; }).map(function (c) {
      return '<li class="ck ck--' + c.s + '"><span class="ck-ico">' + ICON[c.s] + '</span><div><b>' + esc(c.label) + '</b><p>' + esc(c.detail) + '</p></div></li>';
    }).join('') + '</ul>';
  }

  function fixHTML(f) {
    if (!f) return '<section class="otog-card otrc-fix"><div class="otog-sec-head"><div><h3>Fix-it rules</h3><p>Fix the destination first. Rules appear once the chain ends on a working page.</p></div></div></section>';
    function code(txt) {
      return '<pre class="otog-pre"><code>' + txt.split('\n').map(function (l) {
        return '<span class="ln">' + (l ? (/^#/.test(l) ? '<span class="tk-com">' + esc(l) + '</span>' : esc(l).replace(/^(\s*)(RewriteEngine|RewriteCond|RewriteRule|Redirect 301|server|listen|server_name|return 301|location =|Source URL:|Target URL:|Type:)/, '$1<span class="tk-tag">$2</span>')) : '&nbsp;') + '</span>';
      }).join('') + '</code></pre>';
    }
    return '<section class="otog-card otrc-fix"><div class="otog-sec-head"><div><h3>Fix-it rules</h3><p>' + (f.needs ? 'Collapse the chain into one permanent hop.' : 'Already clean. Here are the rules for reference.') + '</p></div>' +
      '<button type="button" class="otog-btn otog-btn--accent" data-copy-fix>Copy</button></div>' +
      '<div class="otog-seg otog-seg--sm" role="tablist"><button type="button" class="is-on" data-fix="apache">Apache .htaccess</button><button type="button" data-fix="nginx">Nginx</button><button type="button" data-fix="wp">WordPress</button></div>' +
      '<div data-fixpane="apache">' + code(f.apache || '# Nothing to change here') + '</div><div data-fixpane="nginx" hidden>' + code(f.nginx || '# Nothing to change here') + '</div><div data-fixpane="wp" hidden>' + code(f.wp) + '</div></section>';
  }

  function toCsv(rows) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return ['start_url,redirects,chain,final_status,final_url,total_ms,score,issues'].concat(rows.map(function (r) {
      var a = r.a, list = checks(a);
      return [r.t.url || r.t.input, a.count, a.hops.map(hopCode).join(' > '), a.last.status || 'ERR', a.last.url || '', r.t.total_ms || 0, score(list), list.filter(function (c) { return c.s !== 'pass'; }).map(function (c) { return c.label; }).join('; ')].map(q).join(',');
    })).join('\n');
  }

  /* ---------------------------------------------------------------- */
  /* App                                                               */
  /* ---------------------------------------------------------------- */

  function App(root) {
    this.root = root;
    try { this.cfg = JSON.parse(root.getAttribute('data-otrc') || '{}'); } catch (e) { this.cfg = {}; }
    this.mode = 'single';
    this.ua = 'browser';
    this.render();
    var qs = new URLSearchParams(location.search), q = qs.get('trace');
    if (q) {
      if (qs.get('mode') === 'variants') this.setMode('variants');
      if (qs.get('ua') === 'googlebot') this.setUa('googlebot');
      this.input.value = q; this.run();
    }
  }

  App.prototype.render = function () {
    var c = this.cfg, self = this, H = c.heading === 'h1' ? 'h1' : 'h2';
    var ex = (c.examples || []).map(function (e) { return '<button type="button" class="otog-chip" data-ex="' + esc(e) + '">' + esc(e.replace(/^https?:\/\//, '')) + '</button>'; }).join('');
    this.root.innerHTML =
      '<div class="otog-shell otrc-shell">' +
      (c.header !== false ? '<header class="otog-hero"><div class="otog-eyebrow"><span class="otog-pulse"></span>' + esc(c.eyebrow || 'Free SEO tool') + '</div>' +
        '<' + H + ' class="otog-h">' + accentTitle(c.title || 'Redirect Checker') + '</' + H + '><p class="otog-sub">' + esc(c.subtitle || '') + '</p></header>' : '') +
      '<div class="otrc-controls">' +
      '<div class="otog-seg otrc-modes" role="tablist"><button type="button" class="is-on" data-mode="single">Single URL</button><button type="button" data-mode="variants">All versions</button><button type="button" data-mode="bulk">Bulk</button></div>' +
      '<div class="otog-seg otrc-ua" role="tablist" title="Some sites redirect bots differently"><button type="button" class="is-on" data-ua="browser">Browser</button><button type="button" data-ua="googlebot">Googlebot</button></div>' +
      '</div>' +
      '<form class="otog-form otrc-form" novalidate><span class="otog-form-ico">' + ICON.link + '</span>' +
      '<input class="otog-input" type="text" inputmode="url" autocomplete="url" spellcheck="false" placeholder="' + esc(c.placeholder || 'http://example.com') + '" aria-label="URL to trace">' +
      '<button class="otog-go" type="submit"><span>Trace</span>' + ICON.arrow + '</button></form>' +
      '<form class="otrc-bulk" novalidate hidden><textarea spellcheck="false" placeholder="Paste up to 50 URLs, one per line&#10;http://example.com/old-page&#10;example.com/blog/post"></textarea>' +
      '<div class="otrc-bulk-foot"><span class="otrc-bulk-count">0 URLs</span><button class="otog-go" type="submit"><span>Trace all</span>' + ICON.arrow + '</button></div></form>' +
      '<p class="otrc-hint" data-hint></p>' +
      (ex ? '<div class="otog-examples"><span>Try</span>' + ex + '</div>' : '') +
      '<div class="otog-status" aria-live="polite"></div><div class="otog-results"></div></div>';

    var R = this.root;
    this.form = R.querySelector('.otrc-form'); this.input = R.querySelector('.otog-input');
    this.bulk = R.querySelector('.otrc-bulk'); this.ta = R.querySelector('textarea');
    this.status = R.querySelector('.otog-status'); this.results = R.querySelector('.otog-results');
    this.hint = R.querySelector('[data-hint]');
    this.form.addEventListener('submit', function (e) { e.preventDefault(); self.run(); });
    this.bulk.addEventListener('submit', function (e) { e.preventDefault(); self.run(); });
    this.ta.addEventListener('input', function () { var n = self.bulkUrls().length; R.querySelector('.otrc-bulk-count').textContent = n + ' URL' + (n === 1 ? '' : 's') + (n > 50 ? ' (first 50 will run)' : ''); });
    R.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { self.setMode(b.getAttribute('data-mode')); }); });
    R.querySelectorAll('[data-ua]').forEach(function (b) { b.addEventListener('click', function () { self.setUa(b.getAttribute('data-ua')); }); });
    R.querySelectorAll('[data-ex]').forEach(function (b) { b.addEventListener('click', function () { if (self.mode === 'bulk') self.setMode('single'); self.input.value = b.getAttribute('data-ex'); self.run(); }); });
    this.setMode('single');
  };

  App.prototype.setMode = function (m) {
    this.mode = m;
    this.root.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mode') === m); });
    this.form.hidden = m === 'bulk'; this.bulk.hidden = m !== 'bulk';
    this.hint.textContent = m === 'variants' ? 'Checks http, https, www and non-www versions of a domain and confirms they all land on one URL in a single hop.' :
      m === 'bulk' ? 'Great after a migration. Every URL is traced in full and you can export the results as CSV.' :
      'Tip: start with http:// to see the HTTPS upgrade hop too.';
    this.form.querySelector('.otog-go span').textContent = m === 'variants' ? 'Check versions' : 'Trace';
  };
  App.prototype.setUa = function (u) {
    this.ua = u;
    this.root.querySelectorAll('[data-ua]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-ua') === u); });
  };
  App.prototype.bulkUrls = function () {
    var seen = {};
    return this.ta.value.split(/[\n,\s]+/).map(function (s) { return s.trim(); }).filter(function (s) { if (!s || seen[s]) return false; seen[s] = 1; return true; });
  };

  App.prototype.loading = function (on, label) {
    clearInterval(this._lt);
    this.root.classList.toggle('is-loading', on);
    this.root.querySelectorAll('.otog-go').forEach(function (b) { b.disabled = on; });
    if (!on) { this.status.innerHTML = ''; return; }
    this.status.innerHTML = '<div class="otrc-loader"><div class="otrc-loader-rail"><i></i><i></i><i></i><i></i><span class="otrc-comet"></span></div>' +
      '<div class="otrc-loader-text"><b>' + esc(label || 'Following the redirect trail') + '</b><span data-ms>0.0s</span></div></div>';
    var el = this.status.querySelector('[data-ms]'), t0 = Date.now();
    this._lt = setInterval(function () { el.textContent = ((Date.now() - t0) / 1000).toFixed(1) + 's'; }, 100);
  };
  App.prototype.error = function (msg) {
    this.status.innerHTML = '<div class="otog-error"><span class="otog-error-ico">' + ICON.fail + '</span><div><b>That did not work</b><p>' + esc(msg) + '</p></div></div>';
  };

  App.prototype.call = function (urls, opts) {
    opts = opts || {};
    return fetch(this.cfg.endpoint, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ urls: urls, ua: this.ua, variants: !!opts.variants, refresh: !!opts.refresh })
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || 'Something went wrong.'); return j; },
        function () { throw new Error('The server returned an unexpected response (HTTP ' + r.status + ').'); });
    });
  };

  App.prototype.run = function (refresh) {
    var self = this;
    if (this.mode === 'bulk') return this.runBulk(refresh);
    var url = this.input.value.trim();
    if (!url) { this.input.focus(); return; }
    this.results.innerHTML = '';
    this.loading(true, this.mode === 'variants' ? 'Checking all four versions' : 'Following the redirect trail');
    var t0 = Date.now(), variants = this.mode === 'variants';
    this.call([url], { variants: variants, refresh: refresh }).then(function (j) {
      setTimeout(function () {
        self.loading(false);
        self.last = j;
        if (variants) self.showVariants(j); else self.showSingle(j.results[0]);
        try { var u = new URL(location.href); u.searchParams.set('trace', url); u.searchParams.set('mode', self.mode); if (self.ua === 'googlebot') u.searchParams.set('ua', 'googlebot'); else u.searchParams.delete('ua'); history.replaceState(null, '', u.toString()); } catch (e) { /* ignore */ }
      }, Math.max(0, 900 - (Date.now() - t0)));
    }).catch(function (e) { self.loading(false); self.error(e.message); });
  };

  /* ----- Single ----- */
  App.prototype.showSingle = function (t) {
    CUR_UA = this.ua;
    var self = this, a = analyze(t), list = checks(a), sc = score(list), g = grade(sc), f = fixes(a);
    var counts = { pass: 0, warn: 0, fail: 0 }; list.forEach(function (c) { counts[c.s]++; });
    var summary = '<section class="otog-card otog-summary otog-in otrc-summary">' +
      '<div class="otog-sum-main"><div class="otog-sum-site">' + (this.ua === 'googlebot' ? 'Traced as Googlebot' : 'Traced as a browser') + (t.cached ? ' · cached' : '') + '</div>' +
      '<h3 class="otog-sum-title">' + esc(verdict(a)) + '</h3>' + strip(a.hops, true) +
      '<div class="otrc-endpoints"><div><span>Start</span><code>' + esc(t.url || t.input) + '</code></div><div><span>Lands on</span><code>' + esc(a.last.url || '') + '</code></div></div>' +
      '<div class="otog-pills"><span class="otog-pill ' + (a.finalOk ? 'is-ok' : a.blocked ? 'is-warn' : 'is-bad') + '">' + (a.blocked ? 'Bot wall ' : 'Final ') + esc(a.last.status || 'ERR') + '</span>' +
      '<span class="otog-pill' + (a.count >= 2 ? ' is-warn' : '') + '">' + a.count + ' redirect' + (a.count === 1 ? '' : 's') + '</span><span class="otog-pill">' + (t.total_ms || 0) + ' ms</span></div>' +
      '<div class="otog-sum-actions"><button type="button" class="otog-btn" data-act="replay">' + ICON.play + 'Replay</button><button type="button" class="otog-btn" data-act="refresh">' + ICON.refresh + 'Re-trace fresh</button>' +
      '<button type="button" class="otog-btn" data-act="share">' + ICON.share + 'Copy report link</button></div></div>' +
      ringHTML(sc, g) + '</section>';
    var notice = '';
    if (t.http_attempt) {
      var ha = t.http_attempt;
      notice = '<div class="otrc-notice otog-in" style="--d:.04s">' + ICON.shield + '<div><b>We switched to https:// for you.</b><p>' + esc(ha.url) + ' returned ' + esc(ha.status ? ha.status + (STATUS[ha.status] ? ' ' + STATUS[ha.status] : '') : 'no response') + (ha.server && !/cloudflare/i.test(STATUS[ha.status] || '') ? ' from ' + esc(ha.server) : '') + '. ' +
        (t.hsts_preload ? 'This domain is on the HSTS preload list, so browsers jump straight to https:// and real visitors never see that error. Below is the https:// trail visitors actually take.' : 'Browsers that remember this site\'s HTTPS setting skip http:// entirely. Below is the https:// trail, which is what most visitors take.') + '</p></div></div>';
    }
    var trail = '<section class="otog-card otrc-trail-card otog-in" style="--d:.08s"><div class="otog-sec-head"><div><h3>The redirect trail</h3><p>Every hop in order. Highlighted parts show what changed.</p></div>' +
      '<div class="otrc-legend"><span class="k-perm">Permanent</span><span class="k-temp">Temporary</span><span class="k-client">Client-side</span><span class="k-ok">Final</span><span class="k-wall">Bot wall</span><span class="k-err">Error</span></div></div>' + timelineHTML(a) + '</section>';
    var two = '<div class="otog-two otog-in" style="--d:.16s"><section class="otog-card otog-checks"><div class="otog-sec-head"><div><h3>Checklist</h3><p>' + counts.pass + ' passed, ' + counts.warn + ' warnings, ' + counts.fail + ' errors.</p></div></div>' + checklistHTML(list) + '</section>' + fixHTML(f) + '</div>';
    this.results.innerHTML = summary + notice + trail + two + '<p class="otog-foot">Checked ' + new Date(this.last.checked_at).toLocaleString() + '. Results are cached for 10 minutes, use Re-trace fresh after changing a redirect.</p>';
    this.f = f;
    this.bindCommon();
    animateRing(this.results);
    this.results.querySelector('.otrc-summary').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    var tl = this.results.querySelector('.otrc-trail');
    setTimeout(function () { playTimeline(tl); }, REDUCED ? 0 : 500);
    this.results.querySelector('[data-act="replay"]').addEventListener('click', function () { tl.scrollIntoView({ behavior: 'smooth', block: 'center' }); playTimeline(tl); self.results.querySelector('.otrc-strip').classList.remove('is-anim'); void self.results.offsetWidth; self.results.querySelector('.otrc-strip').classList.add('is-anim'); });
  };

  /* ----- Variants ----- */
  App.prototype.showVariants = function (j) {
    CUR_UA = this.ua;
    var self = this, rows = j.results.map(function (t) { return { t: t, a: analyze(t) }; });
    var isHttp = function (r) { return /^http:/i.test(r.t.url || ''); };
    var edgeFail = rows.filter(function (r) { return isHttp(r) && !r.a.reached; });
    var httpsAllOk = rows.filter(function (r) { return !isHttp(r); }).every(function (r) { return r.a.reached; });
    var forgive = !!j.hsts_preload && edgeFail.length && httpsAllOk;
    if (forgive) rows.forEach(function (r) { r.forgiven = isHttp(r) && !r.a.reached; });
    var counted = rows.filter(function (r) { return !r.forgiven; });
    var finals = {}, ok = counted.filter(function (r) { return r.a.reached; });
    ok.forEach(function (r) { finals[norm(r.a.last.url)] = r.a.last.url; });
    var finalKeys = Object.keys(finals), converge = ok.length === counted.length && finalKeys.length === 1;
    var maxHops = Math.max.apply(null, counted.map(function (r) { return r.a.count; }));
    var winner = converge ? finals[finalKeys[0]] : '';
    var list = [];
    list.push(converge ? { s: 'pass', label: (counted.length === rows.length ? 'All 4 versions' : 'All ' + counted.length + ' working versions') + ' land on the same URL', detail: winner, w: 4 } : { s: 'fail', label: 'Versions land in different places', detail: finalKeys.length ? 'Found ' + finalKeys.length + ' different destinations. Pick one canonical version and 301 the rest to it.' : 'One or more versions do not resolve.', w: 4 });
    list.push(maxHops <= 1 ? { s: 'pass', label: 'Every version needs one hop or less', detail: 'Ideal setup.', w: 3 } : { s: maxHops === 2 ? 'warn' : 'fail', label: 'Some versions take ' + maxHops + ' hops', detail: 'Use a single rule that fixes protocol and host at the same time.', w: 3 });
    if (forgive) list.push({ s: 'warn', label: 'The http:// versions fail, but the domain is HSTS preloaded', detail: 'Browsers never request http:// for this domain, so visitors are not affected. Old http:// links and some crawlers still hit the error.', w: 2 });
    else if (edgeFail.length && httpsAllOk) list.push({ s: 'fail', label: 'The http:// versions fail', detail: 'Visitors following old http:// links get an error. Redirect http to https at the server or CDN.', w: 2 });
    var temps = rows.filter(function (r) { return r.a.temp.length; }).length;
    list.push(temps ? { s: 'warn', label: temps + ' version' + (temps > 1 ? 's use' : ' uses') + ' a temporary redirect', detail: 'Canonical host redirects should be 301 or 308.', w: 2 } : { s: 'pass', label: 'All host redirects are permanent', detail: '301 or 308 throughout.', w: 2 });
    var direct = rows.filter(function (r) { return r.a.count === 0 && r.a.reached; }).length;
    var startHost = bare((parse(rows[0].t.url) || {}).host || '').toLowerCase();
    var movedTo = converge && winner && bare((parse(winner) || {}).host || '').toLowerCase() !== startHost ? (parse(winner) || {}).host : '';
    if (movedTo) list.push({ s: 'pass', label: 'Every version forwards to ' + movedTo, detail: 'The domain has moved and all versions point to the new home.', w: 2 });
    else list.push(direct === 1 ? { s: 'pass', label: 'Exactly one version serves the page', detail: 'Everything else redirects to it.', w: 2 } : { s: direct ? 'warn' : 'fail', label: direct ? direct + ' versions serve the page directly' : 'No version serves the page directly', detail: direct ? 'Duplicate versions split your signals. Redirect all but one.' : 'Check for loops or errors below.', w: 2 });
    var sc = score(list), g = grade(sc);
    var okRows = rows.filter(function (r) { return r.a.reached; }).sort(function (x, y) { return y.a.count - x.a.count; });
    var f = okRows.length ? fixes(okRows[0].a) : null;
    if (f) f.needs = maxHops > 1 || temps > 0 || !converge;
    var summary = '<section class="otog-card otog-summary otog-in otrc-summary"><div class="otog-sum-main"><div class="otog-sum-site">All versions · ' + (this.ua === 'googlebot' ? 'Googlebot' : 'Browser') + '</div>' +
      '<h3 class="otog-sum-title">' + (converge ? 'All versions agree' : 'Your versions disagree') + '</h3>' +
      (converge ? '<div class="otrc-endpoints"><div><span>Canonical version</span><code>' + esc(winner) + '</code></div></div>' : '') +
      '<div class="otog-sum-actions"><button type="button" class="otog-btn" data-act="replay">' + ICON.play + 'Replay</button><button type="button" class="otog-btn" data-act="refresh">' + ICON.refresh + 'Re-check fresh</button><button type="button" class="otog-btn" data-act="share">' + ICON.share + 'Copy report link</button></div></div>' + ringHTML(sc, g) + '</section>';
    var grid = '<section class="otog-card otog-in otrc-variants" style="--d:.08s"><div class="otog-sec-head"><div><h3>Four versions, one destination?</h3><p>Click a version to see its full trail.</p></div></div>' +
      rows.map(function (r, i) {
        var lab = (r.t.url || '').replace(/^(https?:\/\/)(www\.)?([^/]+).*/, function (m, p, w, h) { return '<b>' + p + '</b>' + (w ? '<em>www.</em>' : '') + h; });
        return '<button type="button" class="otrc-vrow" data-v="' + i + '" style="--i:' + i + '"><span class="otrc-vlabel">' + lab + '</span>' + strip(r.a.hops, true) +
          '<span class="otrc-vhops otrc-vhops--' + (r.forgiven ? 'warn' : r.a.count <= 1 && r.a.reached ? 'ok' : r.a.count === 2 ? 'warn' : 'bad') + '">' + (r.forgiven ? 'Edge error (HSTS)' : r.a.reached ? r.a.count + ' hop' + (r.a.count === 1 ? '' : 's') + (r.a.blocked ? ' + wall' : '') : (r.a.last.status >= 500 ? 'Edge error' : 'Broken')) + '</span></button>';
      }).join('') + '<div class="otrc-vdetail"></div></section>';
    var two = '<div class="otog-two otog-in" style="--d:.16s"><section class="otog-card otog-checks"><div class="otog-sec-head"><div><h3>Checklist</h3><p>Canonical host health.</p></div></div>' + checklistHTML(list) + '</section>' + fixHTML(f) + '</div>';
    this.results.innerHTML = summary + grid + two;
    this.f = f; this.rows = rows;
    this.bindCommon(); animateRing(this.results);
    var detail = this.results.querySelector('.otrc-vdetail');
    function open(i) {
      self.results.querySelectorAll('.otrc-vrow').forEach(function (b) { b.classList.toggle('is-on', +b.getAttribute('data-v') === i); });
      detail.innerHTML = timelineHTML(rows[i].a);
      playTimeline(detail.querySelector('.otrc-trail'));
    }
    this.results.querySelectorAll('.otrc-vrow').forEach(function (b) { b.addEventListener('click', function () { open(+b.getAttribute('data-v')); }); });
    this.results.querySelector('[data-act="replay"]').addEventListener('click', function () {
      self.results.querySelectorAll('.otrc-vrow .otrc-strip').forEach(function (s) { s.classList.remove('is-anim'); void s.offsetWidth; s.classList.add('is-anim'); });
      var on = self.results.querySelector('.otrc-vrow.is-on'); if (on) open(+on.getAttribute('data-v'));
    });
    this.results.querySelector('.otrc-summary').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () { open(0); }, REDUCED ? 0 : 900);
  };

  /* ----- Bulk ----- */
  App.prototype.runBulk = async function (refresh) {
    CUR_UA = this.ua;
    var self = this, urls = this.bulkUrls().slice(0, 50);
    if (!urls.length) { this.ta.focus(); return; }
    this.status.innerHTML = '';
    this.root.querySelectorAll('.otog-go').forEach(function (b) { b.disabled = true; });
    this.results.innerHTML = '<section class="otog-card otog-in otrc-bulkres"><div class="otog-sec-head"><div><h3>Bulk trace</h3><p data-prog>Tracing 0 of ' + urls.length + '</p></div>' +
      '<div class="otrc-bulk-actions"><button type="button" class="otog-btn" data-csv-copy disabled>Copy CSV</button><button type="button" class="otog-btn otog-btn--accent" data-csv-dl disabled>' + ICON.download + 'Download CSV</button></div></div>' +
      '<div class="otrc-progress"><span></span></div><div class="otrc-counters"><div class="c-ok"><b data-c="clean">0</b><span>Clean</span></div><div class="c-warn"><b data-c="chain">0</b><span>Chains</span></div><div class="c-bad"><b data-c="broken">0</b><span>Broken or loops</span></div><div class="c-wall"><b data-c="wall">0</b><span>Bot walls</span></div></div>' +
      '<div class="otrc-table-wrap"><table class="otrc-table"><thead><tr><th>#</th><th>Start URL</th><th>Trail</th><th>Final</th><th>Lands on</th><th>Time</th></tr></thead><tbody></tbody></table></div><div class="otrc-bdetail"></div></section>';
    var R = this.results, tbody = R.querySelector('tbody'), prog = R.querySelector('[data-prog]'), bar = R.querySelector('.otrc-progress span');
    var rows = [], cnt = { clean: 0, chain: 0, broken: 0, wall: 0 }, batch = this.cfg.batch || 5;
    this.rows = rows;
    R.querySelector('.otrc-bulkres').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    for (var i = 0; i < urls.length; i += batch) {
      var group = urls.slice(i, i + batch);
      try {
        var j = await this.call(group, { refresh: refresh });
        for (var k = 0; k < j.results.length; k++) {
          var t = j.results[k], a = analyze(t), n = rows.length;
          rows.push({ t: t, a: a });
          var broken = !a.reached || t.loop, chain = !broken && a.count >= 2;
          if (broken) cnt.broken++; else if (a.blocked) cnt.wall++; else if (chain) cnt.chain++; else cnt.clean++;
          var tr = document.createElement('tr');
          tr.className = 'otrc-brow ' + (broken ? 'is-bad' : a.blocked ? 'is-wall' : chain ? 'is-warn' : 'is-ok');
          tr.setAttribute('data-r', n);
          tr.innerHTML = '<td>' + (n + 1) + '</td><td class="otrc-cell-url">' + esc(t.url || t.input) + '</td><td>' + (a.hops.length ? strip(a.hops, true) : '<span class="otrc-pill otrc-pill--err">ERR</span>') + '</td>' +
            '<td><span class="otrc-code otrc-code--' + (a.finalOk ? 'ok' : a.blocked ? 'wall' : 'err') + ' otrc-code--sm">' + esc(a.last.status || 'ERR') + '</span></td><td class="otrc-cell-url">' + esc(a.last.url || t.error || '') + '</td><td>' + (t.total_ms || 0) + ' ms</td>';
          tbody.appendChild(tr);
          await wait(90);
        }
      } catch (e) {
        group.forEach(function (u) { var tr = document.createElement('tr'); tr.className = 'otrc-brow is-bad'; tr.innerHTML = '<td>!</td><td class="otrc-cell-url">' + esc(u) + '</td><td colspan="4">' + esc(e.message) + '</td>'; tbody.appendChild(tr); });
        if (/limit/i.test(e.message)) break;
      }
      prog.textContent = 'Traced ' + Math.min(i + batch, urls.length) + ' of ' + urls.length;
      bar.style.width = (Math.min(i + batch, urls.length) / urls.length * 100) + '%';
      Object.keys(cnt).forEach(function (key) { R.querySelector('[data-c="' + key + '"]').textContent = cnt[key]; });
    }
    prog.textContent = 'Done. ' + rows.length + ' URL' + (rows.length === 1 ? '' : 's') + ' traced. Click a row for its full trail.';
    R.querySelector('.otrc-progress').classList.add('is-done');
    this.root.querySelectorAll('.otog-go').forEach(function (b) { b.disabled = false; });
    var csv = toCsv(rows), cc = R.querySelector('[data-csv-copy]'), dl = R.querySelector('[data-csv-dl]');
    cc.disabled = dl.disabled = false;
    cc.addEventListener('click', function () { copy(csv, cc); });
    dl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'redirect-trace.csv'; document.body.appendChild(a); a.click(); a.remove();
    });
    var detail = R.querySelector('.otrc-bdetail');
    tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-r]'); if (!tr) return;
      tbody.querySelectorAll('tr').forEach(function (x) { x.classList.toggle('is-on', x === tr); });
      var r = rows[+tr.getAttribute('data-r')];
      detail.innerHTML = '<div class="otog-sec-head"><div><h3>' + esc(verdict(r.a)) + '</h3><p>' + esc(r.t.url || r.t.input) + '</p></div></div>' + timelineHTML(r.a);
      detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      playTimeline(detail.querySelector('.otrc-trail'));
    });
  };

  App.prototype.bindCommon = function () {
    var self = this, R = this.results;
    var rf = R.querySelector('[data-act="refresh"]'); if (rf) rf.addEventListener('click', function () { self.run(true); });
    var sh = R.querySelector('[data-act="share"]'); if (sh) sh.addEventListener('click', function () { copy(location.href, sh); });
    R.querySelectorAll('[data-fix]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-fix');
        R.querySelectorAll('[data-fix]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        R.querySelectorAll('[data-fixpane]').forEach(function (p) { p.hidden = p.getAttribute('data-fixpane') !== k; });
      });
    });
    var cf = R.querySelector('[data-copy-fix]');
    if (cf) cf.addEventListener('click', function () {
      var on = R.querySelector('[data-fix].is-on'), k = on ? on.getAttribute('data-fix') : 'apache';
      if (self.f) copy(self.f[k] || '', cf);
    });
  };

  function boot() {
    document.querySelectorAll('.otrc[data-otrc]:not([data-ready])').forEach(function (root) { root.setAttribute('data-ready', '1'); new App(root); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
