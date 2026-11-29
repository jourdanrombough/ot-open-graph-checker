<?php
/**
 * OT Redirect Checker: follows a URL one hop at a time and reports every redirect.
 *
 * Shortcode: [redirect_checker]
 * REST:      POST /wp-json/ot-og/v1/redirects  { "urls": ["..."], "ua": "browser|googlebot", "variants": false }
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class OTRC_Plugin {

	const MAX_HOPS      = 10;
	const MAX_PER_CALL  = 5;    // URLs per request (bulk mode batches on the client).
	const TIME_BUDGET   = 22;   // Seconds per request, keeps us under PHP's 30s default.
	const HOP_TIMEOUT   = 7;

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ), 20 );
		add_shortcode( 'redirect_checker', array( __CLASS__, 'shortcode' ) );
	}

	public static function register_assets() {
		wp_register_style( 'otrc', OTOG_URL . 'assets/redirect-checker.css', array( 'otog' ), OTOG_VERSION );
		wp_register_script( 'otrc', OTOG_URL . 'assets/redirect-checker.js', array(), OTOG_VERSION, true );
		$post = get_post();
		if ( $post && has_shortcode( $post->post_content, 'redirect_checker' ) ) {
			wp_enqueue_style( 'otrc' );
		}
	}

	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'theme'       => 'light',
				'title'       => 'Redirect Checker',
				'eyebrow'     => 'Free SEO tool · Redirect lab',
				'subtitle'    => 'Trace every hop between a link and where it really lands. See 301s, 302s, meta refreshes and loops, then copy the rule that fixes the chain.',
				'heading'     => 'h2',
				'header'      => 'yes',
				'placeholder' => 'http://example.com/old-page',
				'examples'    => 'http://optimizationtheory.com, http://infographi.ac, vuss.io, http://www.dronediari.es',
			),
			$atts,
			'redirect_checker'
		);

		if ( wp_style_is( 'otog-fonts', 'registered' ) ) {
			wp_enqueue_style( 'otog-fonts' );
		}
		wp_enqueue_style( 'otog' );
		wp_enqueue_style( 'otrc' );
		wp_enqueue_script( 'otrc' );

		$config = array(
			'endpoint'    => esc_url_raw( rest_url( OTOG_Plugin::REST_NS . '/redirects' ) ),
			'title'       => sanitize_text_field( $atts['title'] ),
			'eyebrow'     => sanitize_text_field( $atts['eyebrow'] ),
			'subtitle'    => sanitize_text_field( $atts['subtitle'] ),
			'heading'     => 'h1' === strtolower( $atts['heading'] ) ? 'h1' : 'h2',
			'header'      => 'no' !== strtolower( $atts['header'] ),
			'placeholder' => sanitize_text_field( $atts['placeholder'] ),
			'examples'    => array_values( array_filter( array_map( 'trim', explode( ',', sanitize_text_field( $atts['examples'] ) ) ) ) ),
			'batch'       => self::MAX_PER_CALL,
		);
		$theme = 'dark' === $atts['theme'] ? 'dark' : 'light';

		return sprintf(
			'<div class="otog otog--%1$s otrc" data-otrc="%2$s"><noscript>%3$s</noscript></div>',
			esc_attr( $theme ),
			esc_attr( wp_json_encode( $config ) ),
			esc_html__( 'The Redirect Checker needs JavaScript enabled.', 'ot-og-tester' )
		);
	}

	/* ------------------------------------------------------------------ */

	public static function register_routes() {
		register_rest_route(
			OTOG_Plugin::REST_NS,
			'/redirects',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle' ),
				'permission_callback' => '__return_true',
			)
		);
	}

	private static function normalize( $url ) {
		$url = trim( (string) $url );
		if ( '' === $url ) {
			return '';
		}
		if ( ! preg_match( '#^https?://#i', $url ) ) {
			$url = 'http://' . ltrim( $url, '/' ); // Start at http so the https upgrade shows up as a hop.
		}
		$url = esc_url_raw( $url, array( 'http', 'https' ) );
		return ( $url && wp_http_validate_url( $url ) ) ? $url : '';
	}

	public static function handle( WP_REST_Request $request ) {
		$params   = $request->get_json_params();
		$params   = is_array( $params ) ? $params : array();
		$urls     = isset( $params['urls'] ) && is_array( $params['urls'] ) ? $params['urls'] : array();
		$ua       = ( isset( $params['ua'] ) && 'googlebot' === $params['ua'] ) ? 'googlebot' : 'browser';
		$variants = ! empty( $params['variants'] );
		$refresh  = ! empty( $params['refresh'] );

		$urls = array_slice( array_values( array_filter( array_map( 'sanitize_text_field', $urls ) ) ), 0, self::MAX_PER_CALL );
		if ( ! $urls ) {
			return new WP_Error( 'otrc_no_url', 'Add at least one URL.', array( 'status' => 400 ) );
		}

		// Expand one domain into its four common versions.
		if ( $variants ) {
			$first = self::normalize( $urls[0] );
			if ( ! $first ) {
				return new WP_Error( 'otrc_bad_url', 'That does not look like a public URL.', array( 'status' => 400 ) );
			}
			$p    = wp_parse_url( $first );
			$host = preg_replace( '/^www\./i', '', $p['host'] );
			$path = ( isset( $p['path'] ) ? $p['path'] : '/' ) . ( isset( $p['query'] ) ? '?' . $p['query'] : '' );
			$urls = array(
				'http://' . $host . $path,
				'http://www.' . $host . $path,
				'https://' . $host . $path,
				'https://www.' . $host . $path,
			);
		}

		if ( OTOG_Plugin::rate_limited( 1 ) ) {
			return new WP_Error( 'otrc_rate_limited', 'Easy there. You have hit the limit for this tool, try again in a few minutes.', array( 'status' => 429 ) );
		}

		$start   = microtime( true );
		$results = array();
		foreach ( $urls as $raw ) {
			$url = $variants ? esc_url_raw( $raw ) : self::normalize( $raw );
			if ( ! $url ) {
				$results[] = array( 'input' => $raw, 'error' => 'Not a valid public URL.', 'hops' => array() );
				continue;
			}
			$key    = 'otrc_' . md5( $url . '|' . $ua );
			$cached = $refresh ? false : get_transient( $key );
			if ( is_array( $cached ) ) {
				$cached['cached'] = true;
				$results[]        = $cached;
				continue;
			}
			if ( microtime( true ) - $start > self::TIME_BUDGET ) {
				$results[] = array( 'input' => $raw, 'error' => 'Skipped to stay within the time limit. Run it again.', 'hops' => array() );
				continue;
			}
			$trace          = self::trace( $url, $ua, $start );
			$trace['input'] = $raw;

			// If the plain http:// door is broken (common behind Cloudflare), try https:// too.
			// Browsers often never use http:// at all thanks to HSTS, so the https trail is what visitors see.
			$first = isset( $trace['hops'][0] ) ? $trace['hops'][0] : null;
			if ( ! $variants && 0 === stripos( $url, 'http://' ) && $first && ( (int) $first['status'] >= 500 || 0 === (int) $first['status'] ) && microtime( true ) - $start < self::TIME_BUDGET ) {
				$https = self::trace( 'https://' . substr( $url, 7 ), $ua, $start );
				$last  = end( $https['hops'] );
				if ( $last && ( 'final' === $last['type'] || 'blocked' === $last['type'] ) && (int) $last['status'] < 500 ) {
					$hsts = '';
					foreach ( $https['hops'] as $hp ) {
						if ( ! empty( $hp['headers']['strict-transport-security'] ) ) {
							$hsts = $hp['headers']['strict-transport-security'];
							break;
						}
					}
					$https['input']         = $raw;
					$https['http_attempt']  = array(
						'url'    => $url,
						'status' => (int) $first['status'],
						'error'  => isset( $first['error'] ) ? $first['error'] : '',
						'server' => isset( $first['headers']['server'] ) ? $first['headers']['server'] : '',
					);
					$https['hsts']          = $hsts;
					$https['hsts_preload']  = (bool) preg_match( '/preload/i', $hsts ) || self::hsts_preloaded( wp_parse_url( $url, PHP_URL_HOST ) );
					$trace = $https;
				}
			}
			set_transient( $key, $trace, 600 );
			$results[] = $trace;
		}

		$preload = false;
		if ( $variants && ! empty( $host ) ) {
			$preload = self::hsts_preloaded( $host );
		}

		return rest_ensure_response(
			array(
				'ua'           => $ua,
				'variants'     => $variants,
				'hsts_preload' => $preload,
				'results'    => $results,
				'checked_at' => gmdate( 'c' ),
			)
		);
	}

	private static function ua_string( $ua ) {
		if ( 'googlebot' === $ua ) {
			return 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
		}
		return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 OT-Redirect-Checker/1.0';
	}

	/**
	 * Follow redirects manually and record every hop.
	 */
	public static function trace( $url, $ua, $budget_start ) {
		$hops    = array();
		$seen    = array();
		$current = $url;
		$out     = array(
			'url'       => $url,
			'hops'      => array(),
			'final_url' => '',
			'loop'      => false,
			'too_many'  => false,
			'error'     => '',
			'canonical' => '',
			'robots'    => '',
			'title'     => '',
			'blocked'   => '',
			'total_ms'  => 0,
			'cached'    => false,
		);

		$method = 'GET';
		for ( $i = 0; $i < self::MAX_HOPS; $i++ ) {
			if ( isset( $seen[ $current ] ) ) {
				$out['loop'] = true;
				break;
			}
			$seen[ $current ] = true;

			if ( microtime( true ) - $budget_start > self::TIME_BUDGET + 5 ) {
				$out['error'] = 'Stopped early to stay within the time limit.';
				break;
			}

			$t0  = microtime( true );
			$res = wp_safe_remote_request(
				$current,
				array(
					'method'              => $method,
					'redirection'         => 0,
					'timeout'             => self::HOP_TIMEOUT,
					'user-agent'          => self::ua_string( $ua ),
					'limit_response_size' => 262144,
					'headers'             => array(
						'Accept'          => 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
						'Accept-Language' => 'en-US,en;q=0.9',
					),
				)
			);
			$ms = (int) round( ( microtime( true ) - $t0 ) * 1000 );
			$out['total_ms'] += $ms;

			if ( is_wp_error( $res ) ) {
				$hops[]       = array(
					'url'    => $current,
					'status' => 0,
					'type'   => 'error',
					'ms'     => $ms,
					'error'  => $res->get_error_message(),
				);
				$out['error'] = $res->get_error_message();
				break;
			}

			$status  = (int) wp_remote_retrieve_response_code( $res );
			$headers = wp_remote_retrieve_headers( $res );
			$hdr     = array();
			foreach ( array( 'location', 'server', 'cache-control', 'content-type', 'x-robots-tag', 'x-redirect-by', 'strict-transport-security', 'cf-cache-status', 'x-cache', 'age', 'vary', 'cf-ray', 'cf-mitigated', 'x-sucuri-id', 'x-iinfo', 'x-datadome', 'x-amz-cf-id', 'x-akamai-transformed' ) as $h ) {
				if ( isset( $headers[ $h ] ) ) {
					$v         = $headers[ $h ];
					$hdr[ $h ] = is_array( $v ) ? implode( ', ', $v ) : (string) $v;
				}
			}

			$hop = array(
				'url'     => $current,
				'status'  => $status,
				'type'    => 'final',
				'ms'      => $ms,
				'headers' => $hdr,
				'next'    => '',
			);

			// Server-side redirect.
			if ( $status >= 300 && $status < 400 && ! empty( $hdr['location'] ) ) {
				$hop['type'] = 'http';
				$hop['next'] = OTOG_Parser::resolve( $hdr['location'], $current );
				$hops[]      = $hop;
				$current     = $hop['next'];
				if ( ! wp_http_validate_url( $current ) ) {
					$out['error'] = 'Redirects to a URL that is not publicly reachable: ' . $current;
					$hops[]       = array( 'url' => $current, 'status' => 0, 'type' => 'error', 'ms' => 0, 'error' => 'Blocked or unreachable destination.' );
					break;
				}
				continue;
			}

			$body = (string) wp_remote_retrieve_body( $res );

			// Bot protection (Akamai, Cloudflare, CloudFront...) turning the checker away.
			$wall = self::detect_wall( $status, $hdr, $body );
			if ( $wall && 'GET' === $method ) {
				// Some bot filters only challenge full page loads. Ask again with a lightweight HEAD request.
				$retry = self::request( $current, 'HEAD', $ua );
				if ( ! is_wp_error( $retry ) ) {
					$r_status = (int) wp_remote_retrieve_response_code( $retry );
					$r_hdr    = self::pick_headers( wp_remote_retrieve_headers( $retry ) );
					if ( $r_status && ! self::detect_wall( $r_status, $r_hdr, '' ) && 405 !== $r_status && 501 !== $r_status ) {
						$method         = 'HEAD';
						$hop['status']  = $r_status;
						$hop['headers'] = $r_hdr;
						$hop['via']     = 'HEAD';
						if ( $r_status >= 300 && $r_status < 400 && ! empty( $r_hdr['location'] ) ) {
							$hop['type'] = 'http';
							$hop['next'] = OTOG_Parser::resolve( $r_hdr['location'], $current );
							$hops[]      = $hop;
							$current     = $hop['next'];
							continue;
						}
						$hops[] = $hop;
						break;
					}
				}
			}
			if ( $wall ) {
				$hop['type'] = 'blocked';
				$hop['wall'] = $wall;
				$hops[]      = $hop;
				$out['blocked'] = $wall;
				break;
			}

			// Client-side redirects hidden inside a 200 page.
			if ( $status >= 200 && $status < 300 && '' !== $body && false !== stripos( isset( $hdr['content-type'] ) ? $hdr['content-type'] : 'text/html', 'html' ) ) {
				$client = self::client_redirect( $body, $current );
				if ( $client && $client['url'] !== $current ) {
					$hop['type'] = $client['type'];
					$hop['next'] = $client['url'];
					$hop['delay'] = $client['delay'];
					$hops[]      = $hop;
					$current     = $client['url'];
					continue;
				}
				$parsed           = OTOG_Parser::parse( $body, $current );
				$out['canonical'] = $parsed['canonical'];
				$out['title']     = $parsed['title'];
				foreach ( $parsed['meta'] as $m ) {
					if ( 'robots' === $m['key'] ) {
						$out['robots'] = $m['value'];
						break;
					}
				}
			}

			$hops[] = $hop;
			break;
		}

		if ( count( $hops ) >= self::MAX_HOPS && ! $out['loop'] ) {
			$last = end( $hops );
			if ( $last && 'final' !== $last['type'] ) {
				$out['too_many'] = true;
			}
		}

		$out['hops']      = $hops;
		$last             = end( $hops );
		$out['final_url'] = $last ? $last['url'] : $url;
		return $out;
	}

	private static function request( $url, $method, $ua ) {
		return wp_safe_remote_request(
			$url,
			array(
				'method'              => $method,
				'redirection'         => 0,
				'timeout'             => self::HOP_TIMEOUT,
				'user-agent'          => self::ua_string( $ua ),
				'limit_response_size' => 262144,
				'headers'             => array(
					'Accept'          => 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
					'Accept-Language' => 'en-US,en;q=0.9',
				),
			)
		);
	}

	private static function pick_headers( $headers ) {
		$hdr = array();
		foreach ( array( 'location', 'server', 'cache-control', 'content-type', 'x-robots-tag', 'x-redirect-by', 'strict-transport-security', 'cf-cache-status', 'x-cache', 'age', 'vary', 'cf-ray', 'cf-mitigated', 'x-sucuri-id', 'x-iinfo', 'x-datadome', 'x-amz-cf-id', 'x-akamai-transformed' ) as $h ) {
			if ( isset( $headers[ $h ] ) ) {
				$v         = $headers[ $h ];
				$hdr[ $h ] = is_array( $v ) ? implode( ', ', $v ) : (string) $v;
			}
		}
		return $hdr;
	}

	/**
	 * Is this host on the browser HSTS preload list? Checks the official hstspreload.org API, cached for a day.
	 */
	public static function hsts_preloaded( $host ) {
		$host = strtolower( preg_replace( '/^www\./i', '', (string) $host ) );
		if ( '' === $host ) {
			return false;
		}
		$key    = 'otrc_hsts_' . md5( $host );
		$cached = get_transient( $key );
		if ( false !== $cached ) {
			return 'yes' === $cached;
		}
		$found  = false;
		$labels = explode( '.', $host );
		// Check the host, then its parent domains (a preloaded parent with includeSubDomains covers them).
		for ( $i = 0; $i < count( $labels ) - 1 && ! $found; $i++ ) {
			$name = implode( '.', array_slice( $labels, $i ) );
			$res  = wp_safe_remote_get( 'https://hstspreload.org/api/v2/status?domain=' . rawurlencode( $name ), array( 'timeout' => 5 ) );
			if ( is_wp_error( $res ) ) {
				break;
			}
			$j = json_decode( (string) wp_remote_retrieve_body( $res ), true );
			if ( is_array( $j ) && isset( $j['status'] ) && 'preloaded' === $j['status'] && ( 0 === $i || ! empty( $j['include_subdomains'] ) || ! empty( $j['includeSubDomains'] ) ) ) {
				$found = true;
			}
		}
		set_transient( $key, $found ? 'yes' : 'no', DAY_IN_SECONDS );
		return $found;
	}

	/**
	 * Recognize a bot-protection wall so it is not reported as a broken page.
	 * Returns the vendor name (or a generic label), or '' when it is a real response.
	 */
	public static function detect_wall( $status, $hdr, $body ) {
		$server = strtolower( isset( $hdr['server'] ) ? $hdr['server'] : '' );
		$cache  = strtolower( isset( $hdr['x-cache'] ) ? $hdr['x-cache'] : '' );
		$vendor = '';
		if ( false !== strpos( $server, 'akamai' ) || isset( $hdr['x-akamai-transformed'] ) ) {
			$vendor = 'Akamai';
		} elseif ( false !== strpos( $server, 'cloudflare' ) || isset( $hdr['cf-mitigated'] ) ) {
			$vendor = 'Cloudflare';
		} elseif ( false !== strpos( $server, 'cloudfront' ) || false !== strpos( $cache, 'cloudfront' ) || isset( $hdr['x-amz-cf-id'] ) ) {
			$vendor = 'Amazon CloudFront';
		} elseif ( false !== strpos( $server, 'sucuri' ) || isset( $hdr['x-sucuri-id'] ) ) {
			$vendor = 'Sucuri';
		} elseif ( isset( $hdr['x-iinfo'] ) || false !== stripos( $body, 'incapsula' ) ) {
			$vendor = 'Imperva';
		} elseif ( isset( $hdr['x-datadome'] ) || false !== strpos( $server, 'datadome' ) ) {
			$vendor = 'DataDome';
		}
		$snippet   = substr( $body, 0, 60000 );
		$challenge = (bool) preg_match( '/Access Denied|Just a moment|Attention Required|Pardon Our Interruption|captcha|are you a robot|Request unsuccessful|Checking your browser|cf-chl|_Incapsula_Resource|px-captcha|Reference #[0-9a-f.]+|bot detection|unusual traffic/i', $snippet );
		$blocky    = in_array( (int) $status, array( 202, 401, 403, 405, 406, 429, 503, 999 ), true );

		if ( isset( $hdr['cf-mitigated'] ) ) {
			return 'Cloudflare';
		}
		if ( $blocky && ( $vendor || $challenge ) ) {
			return $vendor ? $vendor : 'bot protection';
		}
		if ( $status >= 200 && $status < 300 && $challenge && $vendor && strlen( wp_strip_all_tags( $snippet ) ) < 4000 ) {
			return $vendor;
		}
		return '';
	}

	/**
	 * Detect meta refresh and simple JavaScript redirects.
	 */
	public static function client_redirect( $html, $base ) {
		$head = substr( $html, 0, 120000 );
		if ( preg_match( '/<meta[^>]+http-equiv\s*=\s*["\']?refresh["\']?[^>]*>/i', $head, $m ) ) {
			if ( preg_match( '/content\s*=\s*["\']\s*(\d+)\s*[;,]\s*(?:url\s*=\s*)?["\']?([^"\'>]+)/i', $m[0], $c ) ) {
				$target = trim( html_entity_decode( $c[2], ENT_QUOTES ), " '\"" );
				if ( '' !== $target ) {
					return array( 'type' => 'meta', 'url' => OTOG_Parser::resolve( $target, $base ), 'delay' => (int) $c[1] );
				}
			}
		}
		// Only treat it as a redirect if the page is tiny, so we do not flag every site that has a location assignment buried in a script.
		$text = trim( wp_strip_all_tags( preg_replace( '#<(script|style)[^>]*>.*?</\1>#is', '', $head ) ) );
		if ( strlen( $text ) < 400 && preg_match( '/(?:window\.|document\.|top\.|self\.)?location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*["\']([^"\']+)["\']/i', $head, $j ) ) {
			return array( 'type' => 'js', 'url' => OTOG_Parser::resolve( $j[1], $base ), 'delay' => 0 );
		}
		return null;
	}
}

OTRC_Plugin::init();
