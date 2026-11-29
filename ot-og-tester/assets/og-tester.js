/* OT Open Graph Tester v1.2.0 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- */
  /* Helpers                                                           */
  /* ---------------------------------------------------------------- */

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function accentTitle(t) {
    var w = String(t).trim().split(/\s+/);
    if (w.length < 2) return esc(t);
    var last = w.pop();
    return esc(w.join(' ')) + ' <span>' + esc(last) + '</span>';
  }
  function trunc(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function fmtBytes(b) {
    if (b == null || isNaN(b)) return 'Unknown';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB';
    return (b / 1048576).toFixed(2) + ' MB';
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function ratioLabel(w, h) {
    if (!w || !h) return 'Unknown';
    var r = w / h, g = gcd(w, h), a = w / g, b = h / g;
    var pretty = (a <= 32 && b <= 32) ? a + ':' + b : r.toFixed(2) + ':1';
    return pretty + (pretty.indexOf('.') === -1 ? '  (' + r.toFixed(2) + ':1)' : '');
  }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function copy(text, btn) {
    var done = function () {
      if (!btn) return;
      if (!btn._otogLabel) btn._otogLabel = btn.innerHTML;
      btn.classList.add('is-copied');
      btn.innerHTML = ICON.pass + 'Copied';
      clearTimeout(btn._otogT);
      btn._otogT = setTimeout(function () { btn.innerHTML = btn._otogLabel; btn.classList.remove('is-copied'); }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* no-op */ }
      document.body.removeChild(ta);
    }
  }

  var ICON = {
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    pass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5"/><path d="M12 17h.01"/></svg>',
    fail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/></svg>',
    globe: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm4.9 6.3h-2a11 11 0 0 0-.8-3.8 5.6 5.6 0 0 1 2.8 3.8ZM8 2.5c.5.6 1.3 2.2 1.5 4.8h-3C6.7 4.7 7.5 3.1 8 2.5ZM5.9 3.5a11 11 0 0 0-.8 3.8h-2a5.6 5.6 0 0 1 2.8-3.8ZM3.1 8.7h2a11 11 0 0 0 .8 3.8 5.6 5.6 0 0 1-2.8-3.8ZM8 13.5c-.5-.6-1.3-2.2-1.5-4.8h3c-.2 2.6-1 4.2-1.5 4.8Zm2.1-1a11 11 0 0 0 .8-3.8h2a5.6 5.6 0 0 1-2.8 3.8Z"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>'
  };

  var PLATFORMS = [
    { id: 'facebook', name: 'Facebook', color: '#1877f2' },
    { id: 'x', name: 'X', color: '#e7e9ea' },
    { id: 'linkedin', name: 'LinkedIn', color: '#0a66c2' },
    { id: 'slack', name: 'Slack', color: '#e01e5a' },
    { id: 'discord', name: 'Discord', color: '#5865f2' },
    { id: 'whatsapp', name: 'WhatsApp', color: '#25d366' },
    { id: 'imessage', name: 'iMessage', color: '#34c759' },
    { id: 'google', name: 'Google', color: '#fbbc05' }
  ];

  /* ---------------------------------------------------------------- */
  /* Data model                                                        */
  /* ---------------------------------------------------------------- */

  function model(data) {
    var p = data.page || {}, og = p.og || {}, tw = p.twitter || {};
    var img0 = (p.og_images && p.og_images[0]) || {};
    var ogImage = og['og:image__abs'] || og['og:image:url__abs'] || og['og:image:secure_url__abs'] || '';
    var twImage = tw['twitter:image__abs'] || tw['twitter:image:src__abs'] || '';
    var pageUrl = safeUrl(og['og:url__abs']) || data.final_url;
    var h = host(pageUrl) || host(data.final_url);
    var probe = (data.images || [])[0] || null;
    return {
      raw: data,
      p: p, og: og, tw: tw, img0: img0,
      url: data.final_url,
      host: h,
      htmlTitle: p.title || '',
      title: og['og:title'] || p.title || '',
      desc: og['og:description'] || p.description || '',
      siteName: og['og:site_name'] || h,
      image: safeUrl(ogImage || twImage),
      ogImageRaw: og['og:image'] || og['og:image:url'] || '',
      twCard: (tw['twitter:card'] || '').toLowerCase(),
      twTitle: tw['twitter:title'] || og['og:title'] || p.title || '',
      twDesc: tw['twitter:description'] || og['og:description'] || p.description || '',
      twImage: safeUrl(twImage || ogImage),
      favicon: safeUrl(p.favicon),
      theme: /^#[0-9a-f]{3,8}$/i.test(p.theme_color || '') ? p.theme_color : '',
      probe: probe,
      imgW: null, imgH: null, imgLoaded: false
    };
  }

  function measure(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve(null);
      var im = new Image(), t = setTimeout(function () { resolve(null); }, 7000);
      im.referrerPolicy = 'no-referrer';
      im.onload = function () { clearTimeout(t); resolve({ w: im.naturalWidth, h: im.naturalHeight }); };
      im.onerror = function () { clearTimeout(t); resolve(null); };
      im.src = url;
    });
  }

  /* ---------------------------------------------------------------- */
  /* Checks + score                                                    */
  /* ---------------------------------------------------------------- */

  function checks(m) {
    var out = [], og = m.og, tw = m.tw, p = m.p, d = m.raw;
    function add(status, label, detail, weight) { out.push({ s: status, label: label, detail: detail, w: weight || 1 }); }

    add(d.status === 200 ? 'pass' : 'fail', 'Page returns HTTP ' + d.status,
      d.status === 200 ? 'Crawlers can read the page.' : 'Social crawlers expect a 200 response. Anything else usually means no preview at all.', 2);

    var t = og['og:title'] || '';
    if (!t) add('fail', 'og:title is missing', p.title ? 'Platforms will fall back to your <title>, but results vary. Set og:title explicitly.' : 'There is no title for platforms to show.', 3);
    else if (t.length > 90) add('warn', 'og:title is long (' + t.length + ' chars)', 'Most cards cut off around 60 to 70 characters. Front-load the important words.', 3);
    else if (t.length > 65) add('warn', 'og:title may truncate (' + t.length + ' chars)', 'It fits on some platforms but gets clipped on mobile and in Slack.', 3);
    else add('pass', 'og:title looks good (' + t.length + ' chars)', 'Short enough to survive every card layout.', 3);

    var ds = og['og:description'] || '';
    if (!ds) add(p.description ? 'warn' : 'fail', 'og:description is missing', p.description ? 'Falling back to your meta description for now.' : 'No description at all, so cards will look bare.', 2);
    else if (ds.length > 200) add('warn', 'og:description is long (' + ds.length + ' chars)', 'Anything past about 155 characters is rarely shown.', 2);
    else if (ds.length < 50) add('warn', 'og:description is short (' + ds.length + ' chars)', 'You have room to sell the click. Aim for 110 to 155 characters.', 2);
    else add('pass', 'og:description length is solid (' + ds.length + ' chars)', 'Reads fully on most platforms.', 2);

    if (!m.image) {
      add('fail', 'No share image', 'Without og:image your link shows as a plain text card and gets far fewer clicks.', 4);
    } else {
      add('pass', 'Share image is set', 'Found via ' + (m.og['og:image'] || m.og['og:image:url'] ? 'og:image' : 'twitter:image') + '.', 4);
      var rawImg = m.ogImageRaw;
      if (rawImg && !/^https?:\/\//i.test(rawImg)) add('warn', 'og:image uses a relative URL', 'The spec requires an absolute URL. Some crawlers will not resolve it.', 1);
      else if (/^http:\/\//i.test(m.image)) add('warn', 'og:image is served over http', 'Use https so the image is not blocked as mixed content.', 1);
      else add('pass', 'og:image is an absolute https URL', 'Exactly what crawlers want.', 1);

      var probeOk = m.probe && m.probe.ok;
      if (!m.imgLoaded && !probeOk) add('fail', 'Share image did not load', (m.probe && m.probe.error) || 'The image URL errored or timed out.', 3);
      else add('pass', 'Share image loads', m.imgLoaded ? 'Loaded fine in the browser.' : 'Reachable by crawlers (your server may block browser hotlinking, which is fine).', 3);

      var w = m.imgW, h = m.imgH;
      if (w && h) {
        if (w >= 1200 && h >= 630) add('pass', 'Image is ' + w + ' × ' + h, 'Big enough for crisp large cards everywhere.', 3);
        else if (w >= 600 && h >= 315) add('warn', 'Image is ' + w + ' × ' + h, 'Works, but 1200 × 630 looks sharper on retina screens.', 3);
        else add('fail', 'Image is too small (' + w + ' × ' + h + ')', 'Under 600 × 315 gets demoted to a small thumbnail or dropped. Use 1200 × 630.', 3);
        var r = w / h;
        if (Math.abs(r - 1.91) <= 0.06) add('pass', 'Aspect ratio is about 1.91:1', 'No awkward cropping on large cards.', 1);
        else add('warn', 'Aspect ratio is ' + r.toFixed(2) + ':1', 'Large cards crop to 1.91:1. Check the crop preview below to see what gets cut.', 1);
      }

      if (m.probe) {
        var b = m.probe.bytes;
        if (b != null) {
          if (b > 8 * 1048576) add('fail', 'Image weighs ' + fmtBytes(b), 'Facebook rejects images over 8 MB and X over 5 MB.', 1);
          else if (b > 5 * 1048576) add('warn', 'Image weighs ' + fmtBytes(b), 'X will not use images over 5 MB. Compress it.', 1);
          else if (b > 1048576) add('warn', 'Image weighs ' + fmtBytes(b), 'It works, but under 1 MB renders faster in chat apps.', 1);
          else add('pass', 'Image weighs ' + fmtBytes(b), 'Light and fast.', 1);
        }
        var ct = m.probe.content_type || '';
        if (/svg/.test(ct)) add('fail', 'Image is SVG', 'No major platform renders SVG share images. Export a JPG or PNG.', 1);
        else if (/(jpe?g|png|webp|gif)/.test(ct)) add('pass', 'Image format: ' + ct.replace('image/', '').toUpperCase(), 'Supported everywhere that matters.', 1);
        else if (ct) add('warn', 'Unusual image type: ' + ct, 'Stick with JPG, PNG or WebP.', 1);
      }

      var alt = m.img0.alt || tw['twitter:image:alt'];
      add(alt ? 'pass' : 'warn', alt ? 'Image has alt text' : 'Image alt text is missing', alt ? 'Screen reader users get context too.' : 'Add og:image:alt and twitter:image:alt for accessibility.', 1);

      var declared = m.img0.width && m.img0.height;
      add(declared ? 'pass' : 'warn', declared ? 'Image dimensions are declared' : 'og:image:width and height not set',
        declared ? 'Facebook can render the card on the very first share.' : 'Without them Facebook may show no image the first time a link is shared.', 1);
    }

    var ou = og['og:url__abs'] || '';
    if (!ou) add('warn', 'og:url is missing', 'Set it to the canonical URL so shares and likes consolidate.', 1);
    else if (p.canonical && ou.replace(/\/$/, '') !== p.canonical.replace(/\/$/, '')) add('warn', 'og:url does not match the canonical', 'og:url: ' + ou + '  vs canonical: ' + p.canonical, 1);
    else add('pass', 'og:url is set' + (p.canonical ? ' and matches the canonical' : ''), 'Share counts consolidate to one URL.', 1);

    add(og['og:type'] ? 'pass' : 'warn', og['og:type'] ? 'og:type is "' + og['og:type'] + '"' : 'og:type is missing', og['og:type'] ? 'Declared content type.' : 'Defaults to website. Use article for posts.', 1);
    add(og['og:site_name'] ? 'pass' : 'warn', og['og:site_name'] ? 'og:site_name is "' + og['og:site_name'] + '"' : 'og:site_name is missing', og['og:site_name'] ? 'Shows as the brand line in Slack, Discord and Facebook.' : 'Slack and Discord show your brand name from this tag.', 1);

    var card = m.twCard;
    if (!card) add('warn', 'twitter:card is missing', 'X needs this to show a card. Use summary_large_image.', 2);
    else if (['summary', 'summary_large_image', 'app', 'player'].indexOf(card) === -1) add('fail', 'twitter:card value "' + card + '" is invalid', 'Use summary or summary_large_image.', 2);
    else add(card === 'summary_large_image' ? 'pass' : 'warn', 'twitter:card is ' + card, card === 'summary_large_image' ? 'Big image card on X.' : 'Small thumbnail card. summary_large_image gets more attention.', 2);

    var dupes = {};
    (p.meta || []).forEach(function (r) { if (/^(og:title|og:description|og:url|og:type|og:site_name|twitter:card|twitter:title|twitter:description)$/.test(r.key)) dupes[r.key] = (dupes[r.key] || 0) + 1; });
    var dupList = Object.keys(dupes).filter(function (k) { return dupes[k] > 1; });
    add(dupList.length ? 'warn' : 'pass', dupList.length ? 'Duplicate tags: ' + dupList.join(', ') : 'No duplicate Open Graph tags',
      dupList.length ? 'Usually two SEO plugins fighting. Platforms pick one at random, so keep a single source.' : 'One clean set of tags, no plugin conflicts.', 1);

    add(p.canonical ? 'pass' : 'warn', p.canonical ? 'Canonical tag present' : 'Canonical tag missing', p.canonical || 'Helps search engines and platforms pick the right URL.', 1);
    add(p.title ? 'pass' : 'fail', p.title ? '<title> present (' + p.title.length + ' chars)' : '<title> is missing', p.title ? 'Google and fallbacks use this.' : 'Every page needs a title tag.', 1);
    add(p.description ? 'pass' : 'warn', p.description ? 'Meta description present (' + p.description.length + ' chars)' : 'Meta description missing', p.description ? 'Used by Google and as a social fallback.' : 'Google will write its own snippet.', 1);

    return out;
  }

  function score(list) {
    var tot = 0, got = 0;
    list.forEach(function (c) { tot += c.w; got += c.w * (c.s === 'pass' ? 1 : c.s === 'warn' ? 0.5 : 0); });
    return tot ? Math.round(got / tot * 100) : 0;
  }
  function grade(n) {
    if (n >= 90) return { label: 'Share-ready', cls: 'great' };
    if (n >= 75) return { label: 'Solid', cls: 'good' };
    if (n >= 50) return { label: 'Needs work', cls: 'meh' };
    return { label: 'Broken previews', cls: 'bad' };
  }

  /* ---------------------------------------------------------------- */
  /* Preview renderers (approximations of each platform)               */
  /* ---------------------------------------------------------------- */

  function imgTag(src, cls) {
    return src ? '<img class="' + cls + '" src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.classList.add(\'is-broken\')">' :
      '<div class="' + cls + ' otog-noimg">' + ICON.img + '<span>No image</span></div>';
  }
  function fav(m, cls) {
    return m.favicon ? '<img class="' + cls + '" src="' + esc(m.favicon) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">' : '<span class="' + cls + '"></span>';
  }
  function isLarge(m) { return m.image && (!m.imgW || m.imgW >= 600); }

  var RENDER = {
    facebook: function (m) {
      var large = isLarge(m);
      return '<div class="pv-fb"><div class="pv-fb-head"><span class="pv-ava"></span><div><b>Your Page</b><small>Just now · ' + ICON.globe + '</small></div></div>' +
        '<p class="pv-fb-text">Worth a read 👇</p>' +
        '<div class="pv-fb-card ' + (large ? 'is-large' : 'is-small') + '">' + imgTag(m.image, 'pv-fb-img') +
        '<div class="pv-fb-meta"><div class="pv-fb-dom">' + esc(m.host.toUpperCase()) + '</div><div class="pv-fb-title">' + esc(trunc(m.title, 88)) + '</div>' +
        (m.desc ? '<div class="pv-fb-desc">' + esc(trunc(m.desc, 110)) + '</div>' : '') + '</div></div></div>';
    },
    x: function (m) {
      var big = m.twCard === 'summary_large_image' && m.twImage;
      var card = big ?
        '<div class="pv-x-card is-large">' + imgTag(m.twImage, 'pv-x-img') + '<span class="pv-x-over">' + esc(trunc(m.twTitle, 70)) + '</span></div><div class="pv-x-from">From ' + esc(m.host) + '</div>' :
        '<div class="pv-x-card is-small">' + imgTag(m.twImage, 'pv-x-img') + '<div class="pv-x-meta"><span>' + esc(m.host) + '</span><b>' + esc(trunc(m.twTitle, 70)) + '</b><span>' + esc(trunc(m.twDesc, 100)) + '</span></div></div>';
      return '<div class="pv-x"><span class="pv-ava"></span><div class="pv-x-body"><div class="pv-x-name"><b>Your Name</b><span>@yourhandle · 1m</span></div><p>Worth a read</p>' + card +
        (!m.twCard ? '<div class="pv-flag">No twitter:card tag. X may show a bare link.</div>' : '') + '</div></div>';
    },
    linkedin: function (m) {
      return '<div class="pv-li"><div class="pv-li-head"><span class="pv-ava"></span><div><b>Your Name</b><small>SEO Consultant · 1m</small></div></div><p>Worth a read</p>' +
        '<div class="pv-li-card">' + imgTag(m.image, 'pv-li-img') + '<div class="pv-li-meta"><b>' + esc(trunc(m.title, 100)) + '</b><span>' + esc(m.host) + '</span></div></div></div>';
    },
    slack: function (m) {
      return '<div class="pv-sl"><span class="pv-sl-ava">OT</span><div class="pv-sl-body"><div class="pv-sl-name"><b>Optimization Theory</b><span>9:41 AM</span></div>' +
        '<a class="pv-sl-link">' + esc(trunc(m.url, 60)) + '</a><div class="pv-sl-att"><div class="pv-sl-site">' + fav(m, 'pv-fav') + '<b>' + esc(m.siteName) + '</b></div>' +
        '<div class="pv-sl-title">' + esc(trunc(m.title, 90)) + '</div>' + (m.desc ? '<div class="pv-sl-desc">' + esc(trunc(m.desc, 160)) + '</div>' : '') +
        (m.image ? imgTag(m.image, 'pv-sl-img') : '') + '</div></div></div>';
    },
    discord: function (m) {
      return '<div class="pv-dc"><span class="pv-ava"></span><div class="pv-dc-body"><div class="pv-dc-name"><b>yourname</b><span>Today at 9:41 AM</span></div>' +
        '<a class="pv-dc-link">' + esc(trunc(m.url, 60)) + '</a><div class="pv-dc-embed" style="border-left-color:' + esc(m.theme || '#1e1f22') + '">' +
        '<div class="pv-dc-site">' + esc(m.siteName) + '</div><div class="pv-dc-title">' + esc(trunc(m.title, 100)) + '</div>' +
        (m.desc ? '<div class="pv-dc-desc">' + esc(trunc(m.desc, 200)) + '</div>' : '') + (m.image ? imgTag(m.image, 'pv-dc-img') : '') + '</div></div></div>';
    },
    whatsapp: function (m) {
      return '<div class="pv-wa"><div class="pv-wa-bubble"><div class="pv-wa-card">' + (m.image ? imgTag(m.image, 'pv-wa-img') : '') +
        '<div class="pv-wa-meta"><b>' + esc(trunc(m.title, 80)) + '</b>' + (m.desc ? '<span>' + esc(trunc(m.desc, 90)) + '</span>' : '') + '<small>' + esc(m.host) + '</small></div></div>' +
        '<a class="pv-wa-link">' + esc(trunc(m.url, 52)) + '</a><span class="pv-wa-time">9:41 \u2713\u2713</span></div></div>';
    },
    imessage: function (m) {
      return '<div class="pv-im"><div class="pv-im-bubble">' + (m.image ? imgTag(m.image, 'pv-im-img') : '') +
        '<div class="pv-im-meta"><b>' + esc(trunc(m.title, 80)) + '</b><span>' + esc(m.host) + '</span></div></div><small class="pv-im-del">Delivered</small></div>';
    },
    google: function (m) {
      var path = '';
      try { var u = new URL(m.url); path = u.pathname.split('/').filter(Boolean).slice(0, 3).join(' › '); } catch (e) { /* ignore */ }
      var t = m.htmlTitle || m.title;
      return '<div class="pv-g"><div class="pv-g-site">' + fav(m, 'pv-g-fav') + '<div><b>' + esc(m.siteName) + '</b><span>https://' + esc(m.host) + (path ? ' › ' + esc(path) : '') + '</span></div></div>' +
        '<div class="pv-g-title">' + esc(trunc(t, 62)) + '</div><div class="pv-g-desc">' + esc(trunc(m.p.description || m.desc || 'Google will generate a snippet from the page content.', 158)) + '</div></div>';
    }
  };

  /* ---------------------------------------------------------------- */
  /* Fix-it code                                                       */
  /* ---------------------------------------------------------------- */

  function fixCode(m) {
    var og = m.og, tw = m.tw, p = m.p, lines = [];
    function line(tag, has) { lines.push({ t: tag, add: !has }); }
    function attr(v) { return esc(v).replace(/&#39;/g, "'"); }
    var title = og['og:title'] || p.title || 'Your compelling title (under 60 chars)';
    var desc = og['og:description'] || p.description || 'One or two sentences that earn the click (110 to 155 chars)';
    var url = og['og:url__abs'] || p.canonical || m.url;
    var img = m.image || 'https://' + (m.host || 'example.com') + '/path/to/share-image-1200x630.jpg';
    var alt = m.img0.alt || tw['twitter:image:alt'] || 'Describe the image for screen readers';
    var lang = (p.lang || 'en-US').replace('-', '_');

    lines.push({ c: '<!-- Primary -->' });
    line('<title>' + attr(p.title || title) + '</title>', !!p.title);
    line('<meta name="description" content="' + attr(p.description || desc) + '">', !!p.description);
    line('<link rel="canonical" href="' + attr(p.canonical || url) + '">', !!p.canonical);
    lines.push({ c: '' });
    lines.push({ c: '<!-- Open Graph -->' });
    line('<meta property="og:type" content="' + attr(og['og:type'] || 'website') + '">', !!og['og:type']);
    line('<meta property="og:url" content="' + attr(url) + '">', !!og['og:url']);
    line('<meta property="og:title" content="' + attr(title) + '">', !!og['og:title']);
    line('<meta property="og:description" content="' + attr(desc) + '">', !!og['og:description']);
    line('<meta property="og:image" content="' + attr(img) + '">', !!(og['og:image'] || og['og:image:url']) && /^https:\/\//i.test(m.ogImageRaw));
    line('<meta property="og:image:width" content="' + attr(m.img0.width || m.imgW || 1200) + '">', !!m.img0.width);
    line('<meta property="og:image:height" content="' + attr(m.img0.height || m.imgH || 630) + '">', !!m.img0.height);
    line('<meta property="og:image:alt" content="' + attr(alt) + '">', !!m.img0.alt);
    line('<meta property="og:site_name" content="' + attr(og['og:site_name'] || m.host) + '">', !!og['og:site_name']);
    line('<meta property="og:locale" content="' + attr(og['og:locale'] || lang) + '">', !!og['og:locale']);
    lines.push({ c: '' });
    lines.push({ c: '<!-- X (Twitter) -->' });
    line('<meta name="twitter:card" content="summary_large_image">', m.twCard === 'summary_large_image');
    line('<meta name="twitter:title" content="' + attr(tw['twitter:title'] || title) + '">', !!tw['twitter:title']);
    line('<meta name="twitter:description" content="' + attr(tw['twitter:description'] || desc) + '">', !!tw['twitter:description']);
    line('<meta name="twitter:image" content="' + attr(m.twImage || img) + '">', !!(tw['twitter:image'] || tw['twitter:image:src']));
    line('<meta name="twitter:image:alt" content="' + attr(tw['twitter:image:alt'] || alt) + '">', !!tw['twitter:image:alt']);
    return lines;
  }

  function highlight(s) {
    // s is already HTML-escaped tag text.
    return s
      .replace(/ ([a-z:-]+)=&quot;(.*?)&quot;/g, ' <span class="tk-attr">$1</span>=<span class="tk-val">&quot;$2&quot;</span>')
      .replace(/(&lt;\/?)([a-z]+)/g, '$1<span class="tk-tag">$2</span>');
  }

  /* ---------------------------------------------------------------- */
  /* App                                                               */
  /* ---------------------------------------------------------------- */

  function App(root) {
    this.root = root;
    try { this.cfg = JSON.parse(root.getAttribute('data-otog') || '{}'); } catch (e) { this.cfg = {}; }
    this.tab = 'all';
    this.cropMode = '191';
    this.render();
    var q = new URLSearchParams(location.search).get('check');
    if (q) { this.input.value = q; this.run(q); }
  }

  App.prototype.render = function () {
    var c = this.cfg, self = this;
    var ex = (c.examples || []).map(function (e) { return '<button type="button" class="otog-chip" data-ex="' + esc(e) + '">' + esc(e) + '</button>'; }).join('');
    this.root.innerHTML =
      '<div class="otog-shell">' +
      (c.header !== false ? '<header class="otog-hero"><div class="otog-eyebrow"><span class="otog-pulse"></span>' + esc(c.eyebrow || 'Free SEO tool \u00b7 Social preview lab') + '</div>' +
        '<' + (c.heading === 'h1' ? 'h1' : 'h2') + ' class="otog-h">' + accentTitle(c.title || 'Open Graph Tester') + '</' + (c.heading === 'h1' ? 'h1' : 'h2') + '><p class="otog-sub">' + esc(c.subtitle || '') + '</p></header>' : '') +
      '<form class="otog-form" novalidate><span class="otog-form-ico">' + ICON.link + '</span>' +
      '<input class="otog-input" type="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="' + esc(c.placeholder || 'https://') + '" aria-label="URL to test" required>' +
      '<button class="otog-go" type="submit"><span>Inspect</span>' + ICON.arrow + '</button></form>' +
      (ex ? '<div class="otog-examples"><span>Try</span>' + ex + '</div>' : '') +
      '<div class="otog-status" aria-live="polite"></div><div class="otog-results"></div></div>';

    this.form = this.root.querySelector('.otog-form');
    this.input = this.root.querySelector('.otog-input');
    this.status = this.root.querySelector('.otog-status');
    this.results = this.root.querySelector('.otog-results');
    this.btn = this.root.querySelector('.otog-go');

    this.form.addEventListener('submit', function (e) { e.preventDefault(); self.run(self.input.value); });
    this.root.querySelectorAll('[data-ex]').forEach(function (b) {
      b.addEventListener('click', function () { self.input.value = b.getAttribute('data-ex'); self.run(self.input.value); });
    });
  };

  App.prototype.loading = function (on) {
    var self = this;
    clearInterval(this._ldTimer);
    this.btn.disabled = on;
    this.root.classList.toggle('is-loading', on);
    if (!on) { this.status.innerHTML = ''; return; }
    var steps = ['Fetching the page', 'Reading meta tags', 'Probing the share image', 'Rendering previews'], i = 0;
    this.status.innerHTML = '<div class="otog-loader"><div class="otog-scan"><span></span></div><div class="otog-steps">' +
      steps.map(function (s, n) { return '<div class="otog-step' + (n === 0 ? ' is-on' : '') + '">' + s + '</div>'; }).join('') + '</div></div>';
    var els = this.status.querySelectorAll('.otog-step');
    this._ldTimer = setInterval(function () {
      if (i < els.length - 1) { els[i].classList.remove('is-on'); els[i].classList.add('is-done'); i++; els[i].classList.add('is-on'); }
    }, 700);
  };

  App.prototype.error = function (msg) {
    this.status.innerHTML = '<div class="otog-error"><span class="otog-error-ico">' + ICON.fail + '</span><div><b>That did not work</b><p>' + esc(msg) + '</p></div></div>';
  };

  App.prototype.run = function (raw, refresh) {
    var self = this, url = String(raw || '').trim();
    if (!url) { this.input.focus(); return; }
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    this.input.value = url;
    this.results.innerHTML = '';
    this.loading(true);
    var t0 = Date.now();
    var ep = this.cfg.endpoint + (this.cfg.endpoint.indexOf('?') > -1 ? '&' : '?') + 'url=' + encodeURIComponent(url) + (refresh ? '&refresh=1' : '');

    fetch(ep, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }, function () { return { ok: false, j: { message: 'The server returned an unexpected response (HTTP ' + r.status + ').' } }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error((res.j && res.j.message) || 'Something went wrong.');
        var m = model(res.j);
        return measure(m.image).then(function (dim) {
          if (dim) { m.imgW = dim.w; m.imgH = dim.h; m.imgLoaded = true; }
          else if (m.probe && m.probe.width) { m.imgW = m.probe.width; m.imgH = m.probe.height; }
          return m;
        });
      })
      .then(function (m) {
        var wait = Math.max(0, 1100 - (Date.now() - t0)); // let the loader breathe
        setTimeout(function () {
          self.loading(false);
          self.m = m;
          self.showResults();
          try { var u = new URL(location.href); u.searchParams.set('check', url); history.replaceState(null, '', u.toString()); } catch (e) { /* ignore */ }
        }, wait);
      })
      .catch(function (err) { self.loading(false); self.error(err.message || String(err)); });
  };

  App.prototype.showResults = function () {
    var m = this.m, self = this, list = checks(m), sc = score(list), g = grade(sc);
    var counts = { pass: 0, warn: 0, fail: 0 };
    list.forEach(function (c) { counts[c.s]++; });
    var d = m.raw, circ = 2 * Math.PI * 52;

    var chips = '<span class="otog-pill ' + (d.status === 200 ? 'is-ok' : 'is-bad') + '">HTTP ' + d.status + '</span>' +
      '<span class="otog-pill">' + d.time_ms + ' ms</span>' +
      (d.redirects && d.redirects.length ? '<span class="otog-pill is-warn">' + d.redirects.length + ' redirect' + (d.redirects.length > 1 ? 's' : '') + '</span>' : '') +
      (d.cached ? '<span class="otog-pill">Cached</span>' : '') +
      (d.page && d.page.jsonld ? '<span class="otog-pill">' + d.page.jsonld + ' JSON-LD</span>' : '');

    var summary =
      '<section class="otog-card otog-summary otog-in">' +
      '<div class="otog-sum-main">' +
      '<div class="otog-sum-site">' + fav(m, 'otog-sum-fav') + '<span>' + esc(m.siteName) + '</span></div>' +
      '<h3 class="otog-sum-title">' + esc(m.title || 'Untitled page') + '</h3>' +
      '<a class="otog-sum-url" href="' + esc(safeUrl(m.url)) + '" target="_blank" rel="nofollow noopener">' + esc(m.url) + '</a>' +
      '<div class="otog-pills">' + chips + '</div>' +
      '<div class="otog-sum-actions"><button type="button" class="otog-btn" data-act="refresh">' + ICON.refresh + 'Re-scan fresh</button>' +
      '<button type="button" class="otog-btn" data-act="share">' + ICON.share + 'Copy report link</button></div></div>' +
      '<div class="otog-score otog-score--' + g.cls + '"><svg viewBox="0 0 120 120"><defs><linearGradient id="otogGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--otog-a1)"/><stop offset="1" stop-color="var(--otog-a2)"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="52" class="otog-ring-bg"/><circle cx="60" cy="60" r="52" class="otog-ring" stroke-dasharray="' + circ + '" stroke-dashoffset="' + circ + '" data-off="' + (circ * (1 - sc / 100)) + '"/></svg>' +
      '<div class="otog-score-num"><b data-count="' + sc + '">0</b><span>/100</span></div><div class="otog-grade">' + g.label + '</div>' +
      '<div class="otog-counts"><span class="c-pass">' + counts.pass + ' passed</span><span class="c-warn">' + counts.warn + ' warnings</span><span class="c-fail">' + counts.fail + ' errors</span></div></div>' +
      '</section>';

    var tabs = '<div class="otog-tabs" role="tablist"><button type="button" role="tab" class="otog-tab' + (this.tab === 'all' ? ' is-on' : '') + '" data-tab="all">All</button>' +
      PLATFORMS.map(function (pl) { return '<button type="button" role="tab" class="otog-tab' + (self.tab === pl.id ? ' is-on' : '') + '" data-tab="' + pl.id + '"><i style="background:' + pl.color + '"></i>' + pl.name + '</button>'; }).join('') + '</div>';

    var previews = '<section class="otog-section otog-in" style="--d:.08s"><div class="otog-sec-head"><div><h3>Live previews</h3><p>Close approximations of how each platform renders this link today.</p></div></div>' + tabs +
      '<div class="otog-grid' + (this.tab !== 'all' ? ' is-single' : '') + '">' +
      PLATFORMS.map(function (pl) {
        return '<article class="otog-pv otog-pv--' + pl.id + '" data-pv="' + pl.id + '"' + (self.tab !== 'all' && self.tab !== pl.id ? ' hidden' : '') + '>' +
          '<div class="otog-pv-label"><i style="background:' + pl.color + '"></i>' + pl.name + '</div><div class="otog-pv-surface">' + RENDER[pl.id](m) + '</div></article>';
      }).join('') + '</div></section>';

    var inspector = this.inspectorHTML();
    var checklist = '<section class="otog-card otog-checks"><div class="otog-sec-head"><div><h3>Checklist</h3><p>' + list.length + ' checks, weighted by impact.</p></div></div><ul>' +
      list.slice().sort(function (a, b) { var o = { fail: 0, warn: 1, pass: 2 }; return o[a.s] - o[b.s] || b.w - a.w; }).map(function (c) {
        return '<li class="ck ck--' + c.s + '"><span class="ck-ico">' + ICON[c.s] + '</span><div><b>' + esc(c.label) + '</b><p>' + esc(c.detail) + '</p></div></li>';
      }).join('') + '</ul></section>';

    var two = '<div class="otog-two otog-in" style="--d:.16s">' + inspector + checklist + '</div>';

    var tags = this.tagsHTML();
    var lines = fixCode(m), plain = lines.map(function (l) { return l.c != null ? l.c : l.t; }).join('\n');
    var added = lines.filter(function (l) { return l.add; }).length;
    var code = '<section class="otog-card otog-code otog-in" style="--d:.24s"><div class="otog-sec-head"><div><h3>Fix-it code</h3><p>' +
      (added ? added + ' line' + (added > 1 ? 's' : '') + ' marked <em class="otog-plus">+</em> are missing or need fixing. Paste the full block into your &lt;head&gt;, or set the values in Yoast or Rank Math under the Social tab.' : 'Nothing missing. Here is your full tag set for reference.') +
      '</p></div><button type="button" class="otog-btn otog-btn--accent" data-copy="code">Copy all</button></div>' +
      '<pre class="otog-pre"><code>' + lines.map(function (l) {
        if (l.c != null) return '<span class="ln ln--c">' + (l.c ? '<span class="tk-com">' + esc(l.c) + '</span>' : '&nbsp;') + '</span>';
        return '<span class="ln' + (l.add ? ' ln--add' : '') + '">' + highlight(esc(l.t)) + '</span>';
      }).join('') + '</code></pre></section>';

    this.results.innerHTML = summary + previews + two + tags + code +
      '<p class="otog-foot">Checked ' + new Date(d.checked_at).toLocaleString() + '. Platforms cache previews, so after fixing tags use each platform’s own debugger to refresh its cache.</p>';
    this._plain = plain;
    this.bind();
    this.animateScore();
    this.results.querySelector('.otog-summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  App.prototype.inspectorHTML = function () {
    var m = this.m, w = m.imgW, h = m.imgH;
    if (!m.image) {
      return '<section class="otog-card otog-insp"><div class="otog-sec-head"><div><h3>Share image</h3><p>No og:image or twitter:image found.</p></div></div>' +
        '<div class="otog-insp-empty">' + ICON.img + '<b>No share image</b><span>Create a 1200 × 630 JPG or PNG and add it as og:image.</span></div></section>';
    }
    var pr = m.probe || {};
    var crops = [['191', '1.91:1 large card'], ['1', '1:1 thumbnail'], ['none', 'Full image']];
    var stats = [
      ['Dimensions', w && h ? w + ' × ' + h : 'Unknown'],
      ['Aspect ratio', ratioLabel(w, h)],
      ['File size', fmtBytes(pr.bytes)],
      ['Format', pr.content_type ? pr.content_type.replace('image/', '').toUpperCase() : 'Unknown'],
      ['In browser', m.imgLoaded ? 'Loads' : 'Blocked or failed'],
      ['Images declared', String((m.p.og_images || []).length || 1)]
    ];
    return '<section class="otog-card otog-insp"><div class="otog-sec-head"><div><h3>Share image</h3><p>See what survives each platform’s crop.</p></div></div>' +
      '<div class="otog-seg">' + crops.map(function (c) { return '<button type="button" data-crop="' + c[0] + '" class="' + (this.cropMode === c[0] ? 'is-on' : '') + '">' + c[1] + '</button>'; }, this).join('') + '</div>' +
      '<div class="otog-frame"><div class="otog-frame-inner" style="aspect-ratio:' + (w && h ? w + '/' + h : '1.91/1') + ';width:min(100%,' + Math.round(420 * (w && h ? w / h : 1.91)) + 'px)">' +
      '<img src="' + esc(m.image) + '" alt="" referrerpolicy="no-referrer" onerror="this.closest(\'.otog-frame\').classList.add(\'is-broken\')"><span class="otog-crop"></span></div>' +
      '<div class="otog-frame-broken">' + ICON.img + 'The browser could not load this image</div></div>' +
      '<dl class="otog-stats">' + stats.map(function (s) { return '<div><dt>' + s[0] + '</dt><dd>' + esc(s[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<a class="otog-imglink" href="' + esc(m.image) + '" target="_blank" rel="nofollow noopener">' + esc(trunc(m.image, 80)) + '</a></section>';
  };

  App.prototype.tagsHTML = function () {
    var m = this.m, p = m.p, rows = [];
    if (p.title) rows.push({ g: 'other', k: '<title>', v: p.title });
    if (p.canonical) rows.push({ g: 'other', k: 'link canonical', v: p.canonical });
    (p.meta || []).forEach(function (r) {
      var g = /^og:|^article:|^fb:/.test(r.key) ? 'og' : /^twitter:/.test(r.key) ? 'x' : 'other';
      rows.push({ g: g, k: r.key, v: r.value });
    });
    var c = { all: rows.length, og: 0, x: 0, other: 0 };
    rows.forEach(function (r) { c[r.g]++; });
    this._rows = rows;
    var filt = [['all', 'All'], ['og', 'Open Graph'], ['x', 'X'], ['other', 'Other']];
    return '<section class="otog-card otog-tags otog-in" style="--d:.2s"><div class="otog-sec-head"><div><h3>Every tag we found</h3><p>Straight from the page head, in source order.</p></div>' +
      '<button type="button" class="otog-btn" data-copy="tags">Copy as text</button></div>' +
      '<div class="otog-seg otog-seg--sm">' + filt.map(function (f, i) { return '<button type="button" data-filter="' + f[0] + '" class="' + (i === 0 ? 'is-on' : '') + '">' + f[1] + ' <em>' + c[f[0]] + '</em></button>'; }).join('') + '</div>' +
      '<div class="otog-table-wrap"><table class="otog-table"><tbody>' + rows.map(function (r) {
        var isImg = /image(:url|:secure_url|:src)?$/.test(r.k) && safeUrl(r.v);
        return '<tr data-g="' + r.g + '"><th><span class="otog-tag otog-tag--' + r.g + '">' + esc(r.k) + '</span></th><td>' +
          (isImg ? '<img class="otog-thumb" src="' + esc(r.v) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '<span>' + esc(r.v) + '</span></td></tr>';
      }).join('') + (rows.length ? '' : '<tr><td colspan="2" class="otog-empty">No meta tags found.</td></tr>') + '</tbody></table></div></section>';
  };

  App.prototype.applyCrop = function () {
    var box = this.results.querySelector('.otog-crop');
    if (!box) return;
    var m = this.m, r = m.imgW && m.imgH ? m.imgW / m.imgH : 1.91, mode = this.cropMode;
    if (mode === 'none') { box.style.opacity = '0'; return; }
    var t = mode === '1' ? 1 : 1.91, wp, hp;
    if (r > t) { wp = t / r * 100; hp = 100; } else { wp = 100; hp = r / t * 100; }
    box.style.opacity = '1';
    box.style.width = wp + '%';
    box.style.height = hp + '%';
  };

  App.prototype.animateScore = function () {
    var ring = this.results.querySelector('.otog-ring'), num = this.results.querySelector('[data-count]');
    if (!ring || !num) return;
    var target = +num.getAttribute('data-count');
    requestAnimationFrame(function () { requestAnimationFrame(function () { ring.style.strokeDashoffset = ring.getAttribute('data-off'); }); });
    var start = null, dur = 1100;
    function step(ts) {
      if (!start) start = ts;
      var k = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - k, 3);
      num.textContent = Math.round(target * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };

  App.prototype.bind = function () {
    var self = this, R = this.results;
    R.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        self.tab = b.getAttribute('data-tab');
        R.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        R.querySelector('.otog-grid').classList.toggle('is-single', self.tab !== 'all');
        R.querySelectorAll('[data-pv]').forEach(function (pv) { pv.hidden = self.tab !== 'all' && pv.getAttribute('data-pv') !== self.tab; });
      });
    });
    R.querySelectorAll('[data-crop]').forEach(function (b) {
      b.addEventListener('click', function () {
        self.cropMode = b.getAttribute('data-crop');
        R.querySelectorAll('[data-crop]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        self.applyCrop();
      });
    });
    R.querySelectorAll('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        R.querySelectorAll('[data-filter]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        R.querySelectorAll('.otog-table tr[data-g]').forEach(function (tr) { tr.hidden = f !== 'all' && tr.getAttribute('data-g') !== f; });
      });
    });
    var c = R.querySelector('[data-copy="code"]');
    if (c) c.addEventListener('click', function () { copy(self._plain, c); });
    var t = R.querySelector('[data-copy="tags"]');
    if (t) t.addEventListener('click', function () { copy(self._rows.map(function (r) { return r.k + '\t' + r.v; }).join('\n'), t); });
    var rf = R.querySelector('[data-act="refresh"]');
    if (rf) rf.addEventListener('click', function () { self.run(self.m.raw.requested_url, true); });
    var sh = R.querySelector('[data-act="share"]');
    if (sh) sh.addEventListener('click', function () { copy(location.href, sh); });
    this.applyCrop();
  };

  function boot() {
    document.querySelectorAll('.otog[data-otog]:not([data-ready])').forEach(function (root) {
      root.setAttribute('data-ready', '1');
      new App(root);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
