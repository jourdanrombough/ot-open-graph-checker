# OT SEO Tools for WordPress

**Open Graph Checker, Redirect Checker and Page Intel**

Three free, self-hosted SEO tools you can drop on any WordPress page with one shortcode each.

## Open Graph Checker `[og_tester]`

A free Open Graph checker and OG image tester. Paste a URL and get live link previews for **Facebook, X, LinkedIn, WhatsApp, Slack, Discord, iMessage and Google**, a scored checklist, a share image inspector and copy-ready fix code.

**Live demo:** [optimizationtheory.com/open-graph-checker](https://optimizationtheory.com/open-graph-checker/)

![OT Open Graph Checker screenshot](docs/screenshot-top.png)

## Features

- **8 live previews** that mimic how each platform renders the card, including X large vs summary cards and Discord theme colors
- **0 to 100 score** with a weighted pass, warning and error checklist (titles, descriptions, image size, ratio, weight, format, alt text, og:url vs canonical, twitter:card, duplicate tags and more)
- **Share image inspector** with 1.91:1 and 1:1 crop overlays, real dimensions, file size and format, checked server side even when a site blocks hotlinking
- **Every meta tag found**, filterable by Open Graph, X and other
- **Fix-it code** that writes the tags you are missing, marked with `+`
- **Shareable report links** (`?check=example.com`)
- **Brand styled** light theme with an optional navy dark theme, fully scoped so it will not clash with your theme

## Redirect Checker `[redirect_checker]`

An animated 301 redirect checker. Paste a URL and watch every hop light up along the trail, with a traveling packet between hops, then get a score, a checklist and the exact rule that fixes the chain.

![Redirect Checker screenshot](docs/redirect-checker.png)

- **Hop-by-hop tracing** of 301, 302, 303, 307 and 308 redirects, plus meta refresh and JavaScript redirects most checkers miss
- **Highlights what changed** at each hop (HTTPS upgrade, adds www, trailing slash, new path)
- **Flags problems:** chains of 2+ hops, loops, dead ends, temporary redirects, HTTPS downgrades, noindex destinations, canonical mismatches
- **All versions mode** checks http, https, www and non-www and confirms they converge in one hop
- **Bulk mode** traces up to 50 URLs with live progress, clickable rows and CSV export
- **Browser or Googlebot** user agent, since some sites redirect bots differently
- **Fix-it rules** for Apache, Nginx and WordPress redirect plugins
- **Bot wall detection:** when a site like McDonald's or Amazon blocks server requests with Akamai, Cloudflare or CloudFront, the checker labels it as a bot wall instead of a broken page
- Response headers for every hop, shareable report links and reduced-motion support

## Page Intel `[page_intel]`

Full SEO intel on any page or domain. Enter a URL, a short scan animation plays, then the whole screen becomes a report:

- **Page X-ray:** the page itself renders inside the report with every H1 to H6 boxed and labelled where it sits on screen, color coded by level. Hidden, empty, screen reader only and off screen headings get flagged, and one click tags every image with its alt text or NO ALT. Desktop and mobile views, level filters and full screen.
- Indexability, status, redirects and canonicals
- Title, meta description, headings and content stats
- Schema, Open Graph and Twitter cards
- Links, images and alt text
- Tracking tags and tech stack
- robots.txt, sitemaps, llms.txt and AI crawler access
- Security headers and Core Web Vitals (via PageSpeed Insights)
- Score, prioritized issues, print and share links

![Page Intel X-ray screenshot](docs/page-xray.png)

| Headings on desktop | Image alt tags | Mobile view |
|---|---|---|
| ![X-ray of vuss.io with every heading boxed](docs/xray/page-intel-x-ray-vuss-desktop.webp) | ![X-ray tagging image alt text on vuss.io](docs/xray/page-intel-x-ray-vuss-alt.webp) | ![Mobile X-ray of optimizationtheory.com](docs/xray/page-intel-x-ray-ot-mobile.webp) |

Settings live under **Settings > Page Intel**.

## Install

1. Download **[ot-og-tester-1.5.0.zip](https://github.com/jourdanrombough/ot-open-graph-checker/raw/main/dist/ot-og-tester-1.5.0.zip)** (or zip the `ot-og-tester` folder yourself).
2. In WordPress go to **Plugins › Add New › Upload Plugin**, choose the zip and activate it.
3. Add `[og_tester]`, `[redirect_checker]` or `[page_intel]` to any page.

Requires WordPress 5.8+ and PHP 7.4+.

## Shortcode options

| Attribute | Default | Notes |
|---|---|---|
| `theme` | `light` | `light` or `dark` |
| `title` | `Open Graph Tester` | The last word is highlighted |
| `subtitle` | | Text under the heading |
| `eyebrow` | `Free SEO tool · Social preview lab` | Small label above the heading |
| `heading` | `h2` | Use `h1` if your theme does not output one |
| `header` | `yes` | `no` hides the heading block |
| `examples` | | Comma-separated example domains shown as chips |
| `placeholder` | `https://example.com/your-page/` | Input placeholder |

There is also an `[og_tester_guide]...[/og_tester_guide]` wrapper that applies the same styles to long-form content below the tool.

## How it works

The browser cannot read other sites' HTML because of CORS, so the plugin adds small REST endpoints (`/wp-json/ot-og/v1/inspect` and `/wp-json/ot-og/v1/redirects`) that fetches the page server side, parses the `<head>`, probes the share image and returns JSON. The front end is vanilla JavaScript with no dependencies.

## Safety

- Fetches use `wp_safe_remote_get`, which blocks localhost, private IP ranges and unusual ports, including on redirects
- Rate limited to 30 uncached lookups per IP per 10 minutes (admins are exempt)
- Results cached for 10 minutes per URL
- Only the first 2 MB of a page and 64 KB of an image are downloaded
- All remote values are escaped before rendering

## Developer filters

| Filter | Default |
|---|---|
| `otog_rate_limit` | `30` |
| `otog_rate_window` | `600` seconds |
| `otog_cache_ttl` | `600` seconds |
| `otog_user_agent` | Browser-style UA with facebookexternalhit and Twitterbot tokens |
| `otog_client_ip` | `REMOTE_ADDR` (use this to read `CF-Connecting-IP` behind Cloudflare) |
| `otog_load_fonts` | `true` (loads Roboto and Roboto Mono from Google Fonts) |

## Changelog

**1.5.0**: Page X-ray in Page Intel. Every heading boxed and labelled on a live render of the page, plus image alt tags, desktop and mobile views.

**1.4.0**: Page Intel merged in as the third tool.

**1.3.3**: Official HSTS preload lookup, HEAD retry when a bot filter blocks a full page load, smarter All versions scoring for preloaded and moved domains.

**1.3.2**: When a site's http:// version errors (common behind Cloudflare), the checker retries over https:// and explains HSTS preload. Plain-English Cloudflare 52x labels.

**1.3.1**: Recognizes bot protection walls (Akamai, Cloudflare, CloudFront, Sucuri, Imperva, DataDome) and labels them instead of reporting a broken page.

**1.3.0**: New animated Redirect Checker with chain tracing, all versions mode, bulk mode with CSV, Googlebot user agent and fix-it rules. Plugin renamed OT SEO Tools.

**1.2.0**: WhatsApp preview, duplicate tag check, `heading` option, guide wrapper shortcode, styles load in the head.

**1.1.0**: Restyled to the Optimization Theory brand.

**1.0.0**: First release.

## License

GPL-2.0-or-later. Built by [Jourdan Rombough](https://optimizationtheory.com/about-jourdan-rombough-seo-web-visibility-expert/) at [Optimization Theory](https://optimizationtheory.com/).
