# OT Open Graph Checker for WordPress

A free, self-hosted Open Graph checker and OG image tester you can drop on any WordPress page with one shortcode. Paste a URL and get live link previews for **Facebook, X, LinkedIn, WhatsApp, Slack, Discord, iMessage and Google**, a scored checklist, a share image inspector and copy-ready fix code.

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

## Install

1. Download **[ot-og-tester-1.2.0.zip](https://github.com/jourdanrombough/ot-open-graph-checker/raw/main/dist/ot-og-tester-1.2.0.zip)** (or zip the `ot-og-tester` folder yourself).
2. In WordPress go to **Plugins › Add New › Upload Plugin**, choose the zip and activate it.
3. Add `[og_tester]` to any page.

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

The browser cannot read other sites' HTML because of CORS, so the plugin adds a small REST endpoint (`/wp-json/ot-og/v1/inspect`) that fetches the page server side, parses the `<head>`, probes the share image and returns JSON. The front end is vanilla JavaScript with no dependencies.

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

**1.2.0**: WhatsApp preview, duplicate tag check, `heading` option, guide wrapper shortcode, styles load in the head.

**1.1.0**: Restyled to the Optimization Theory brand.

**1.0.0**: First release.

## License

GPL-2.0-or-later. Built by [Jourdan Rombough](https://optimizationtheory.com/about-jourdan-rombough-seo-web-visibility-expert/) at [Optimization Theory](https://optimizationtheory.com/).
