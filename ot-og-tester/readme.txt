=== OT Open Graph Tester ===
Contributors: optimizationtheory
Tags: open graph, social preview, twitter card, seo, meta tags
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPLv2 or later

A public Open Graph and social card tester you can drop on any page.

== Description ==

Add the [og_tester] shortcode to any page. Visitors paste a URL and get:

* Live previews for Facebook, X, LinkedIn, Slack, Discord, iMessage and Google
* A share image inspector with 1.91:1 and 1:1 crop overlays, dimensions, file size and format
* A weighted 0 to 100 score with a pass, warning and error checklist
* Every meta tag found, filterable by Open Graph, X and other
* Fix-it code with missing tags marked, ready to paste into the head
* Shareable report links (?check=example.com)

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

= 1.1.0 =
* Restyled to the Optimization Theory brand: navy, blue and green, Roboto, pill buttons.

= 1.0.0 =
* First release.
