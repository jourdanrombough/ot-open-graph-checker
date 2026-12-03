=== OT SEO Tools: Open Graph Checker, Redirect Checker and Page Intel ===
Contributors: optimizationtheory
Tags: open graph, redirect checker, 301 redirect, seo, meta tags
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.5.0
License: GPLv2 or later

Free public SEO tools you can drop on any page: an Open Graph checker, an animated 301 redirect checker and Page Intel, a full-screen on-page SEO report.

== Description ==

Add the [og_tester] shortcode to any page. Visitors paste a URL and get:

* Live previews for Facebook, X, LinkedIn, Slack, Discord, iMessage and Google
* A share image inspector with 1.91:1 and 1:1 crop overlays, dimensions, file size and format
* A weighted 0 to 100 score with a pass, warning and error checklist
* Every meta tag found, filterable by Open Graph, X and other
* Fix-it code with missing tags marked, ready to paste into the head
* Shareable report links (?check=example.com)

= Redirect Checker =

Add [redirect_checker] to any page. Visitors paste a URL and watch every hop animate in:

* Full redirect chain traced hop by hop (301, 302, 303, 307, 308, meta refresh and JavaScript redirects)
* Loop, dead end, HTTPS downgrade, temporary redirect and canonical mismatch detection
* All versions mode checks http, https, www and non-www in one go
* Bulk mode traces up to 50 URLs with CSV export
* Googlebot or browser user agent
* Copy-ready Apache, Nginx and WordPress rules to collapse a chain into one 301

Options: theme, title, eyebrow, subtitle, heading, header, placeholder, examples (same as [og_tester]).

= Page Intel =

Add [page_intel] to any page. Visitors enter a domain or URL, a short scan animation plays, then a full-screen report covers indexability, titles and meta, canonicals, schema, headings, links, images, Open Graph, tracking tags, tech stack, robots.txt, AI crawler access, security headers and Core Web Vitals. Settings live under Settings > Page Intel (PageSpeed key, rate limit, cache time and the call to action).

== Shortcode options ==

[og_tester theme="light"]           light (default, matches optimizationtheory.com) or dark (navy)
[og_tester title="OG Tester"]       Heading text (last word turns brand blue)
[og_tester eyebrow="..."]           Small label above the heading
[og_tester subtitle="..."]          Subheading text
[og_tester header="no"]             Hide the heading block
[og_tester examples="a.com, b.com"] Example chips under the input (blank to hide)
[og_tester placeholder="https://"]  Input placeholder

== Safety ==

* Fetches use wp_safe_remote_get, which blocks localhost, private IP ranges and odd ports, including on redirects
* Rate limited to 30 uncached lookups per IP per 10 minutes (admins are exempt)
* Results cached for 10 minutes per URL
* Only the first 2 MB of a page and 64 KB of an image are downloaded

== Developer filters ==

otog_rate_limit (int, default 30), otog_rate_window (seconds, default 600),
otog_cache_ttl (seconds, default 600), otog_user_agent (string),
otog_client_ip (string, use this to read CF-Connecting-IP behind Cloudflare),
otog_load_fonts (bool, default true)

== Changelog ==

= 1.5.0 =
* Page Intel: new Page X-ray. The scanned page renders inside the report with every H1 to H6 boxed and labelled on screen, color coded by level.
* X-ray flags headings that are hidden, empty, screen reader only or off screen, and can tag every image with its alt text (or NO ALT).
* Desktop and mobile views, level filters, full screen mode and a clickable heading list that jumps to each box.

= 1.4.0 =
* Page Intel merged in as the third tool: [page_intel].

= 1.3.3 =
* HSTS preload status now comes from the official hstspreload.org list.
* When a bot filter blocks a full page load, the checker retries once with a HEAD request.
* All versions mode treats failing http:// versions of preloaded domains as a warning, and recognizes domains that moved.
* "Open it in your browser" button on bot walls.

= 1.3.2 =
* When the http:// version of a site errors (common behind Cloudflare), the Redirect Checker retries over https://, shows the trail visitors actually take and explains HSTS preload.
* Plain-English labels for Cloudflare 52x errors.

= 1.3.1 =
* Redirect Checker recognizes bot protection walls (Akamai, Cloudflare, CloudFront, Sucuri, Imperva, DataDome) and explains them instead of reporting a broken page.

= 1.3.0 =
* New [redirect_checker] tool: animated redirect chain tracing, all versions mode, bulk mode with CSV, Googlebot user agent and fix-it rules.
* Plugin renamed OT SEO Tools.

= 1.2.0 =
* WhatsApp preview, duplicate tag check, heading option, guide wrapper shortcode.

= 1.1.0 =
* Restyled to the Optimization Theory brand: navy, blue and green, Roboto, pill buttons.

= 1.0.0 =
* First release.
