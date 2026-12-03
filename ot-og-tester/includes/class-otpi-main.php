<?php
/**
 * Page Intel main class (loaded by class-otpi.php).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class OT_Page_Intel {

	const OPT = 'otpi_settings';

	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
		add_shortcode( 'page_intel', array( __CLASS__, 'shortcode' ) );
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'admin_menu', array( __CLASS__, 'admin_menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( OTOG_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/* ------------------------------------------------------------------ */
	/* Settings                                                            */
	/* ------------------------------------------------------------------ */

	public static function defaults() {
		return array(
			'psi_enabled'   => 1,
			'psi_key'       => '',
			'rate_limit'    => 40,
			'cache_minutes' => 60,
			'cta_text'      => 'Want an expert to fix all of this? Get a full SEO audit from Optimization Theory.',
			'cta_button'    => 'Get a full audit',
			'cta_url'       => home_url( '/instant-quote-seo-services/' ),
		);
	}

	public static function settings() {
		$saved = get_option( self::OPT, array() );
		return wp_parse_args( is_array( $saved ) ? $saved : array(), self::defaults() );
	}

	public static function register_settings() {
		register_setting(
			'otpi',
			self::OPT,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize_settings' ),
				'default'           => self::defaults(),
			)
		);
	}

	public static function sanitize_settings( $in ) {
		$in = is_array( $in ) ? $in : array();
		return array(
			'psi_enabled'   => empty( $in['psi_enabled'] ) ? 0 : 1,
			'psi_key'       => sanitize_text_field( $in['psi_key'] ?? '' ),
			'rate_limit'    => max( 1, min( 1000, absint( $in['rate_limit'] ?? 40 ) ) ),
			'cache_minutes' => max( 0, min( 10080, absint( $in['cache_minutes'] ?? 60 ) ) ),
			'cta_text'      => sanitize_text_field( $in['cta_text'] ?? '' ),
			'cta_button'    => sanitize_text_field( $in['cta_button'] ?? '' ),
			'cta_url'       => esc_url_raw( $in['cta_url'] ?? '' ),
		);
	}

	public static function admin_menu() {
		add_options_page( 'Page Intel', 'Page Intel', 'manage_options', 'ot-page-intel', array( __CLASS__, 'settings_page' ) );
	}

	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=ot-page-intel' ) ) . '">Settings</a>' );
		return $links;
	}

	public static function settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$s = self::settings();
		?>
		<div class="wrap">
			<h1>Page Intel</h1>
			<p>Add the <code>[page_intel]</code> shortcode to any page. A full-width page template works best.</p>
			<form method="post" action="options.php">
				<?php settings_fields( 'otpi' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row">Core Web Vitals</th>
						<td>
							<label><input type="checkbox" name="<?php echo esc_attr( self::OPT ); ?>[psi_enabled]" value="1" <?php checked( $s['psi_enabled'], 1 ); ?>> Run Google PageSpeed Insights (mobile) after each report</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-psi">PageSpeed API key</label></th>
						<td>
							<input id="otpi-psi" type="text" class="regular-text" name="<?php echo esc_attr( self::OPT ); ?>[psi_key]" value="<?php echo esc_attr( $s['psi_key'] ); ?>" autocomplete="off">
							<p class="description">Optional but recommended. Without a key Google's free quota runs out fast. Create one in Google Cloud Console under APIs and Services, enable the PageSpeed Insights API.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-rl">Scans per visitor per hour</label></th>
						<td><input id="otpi-rl" type="number" min="1" max="1000" name="<?php echo esc_attr( self::OPT ); ?>[rate_limit]" value="<?php echo esc_attr( $s['rate_limit'] ); ?>"> <span class="description">Admins are never limited.</span></td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-cache">Cache reports for (minutes)</label></th>
						<td><input id="otpi-cache" type="number" min="0" max="10080" name="<?php echo esc_attr( self::OPT ); ?>[cache_minutes]" value="<?php echo esc_attr( $s['cache_minutes'] ); ?>"> <span class="description">0 turns caching off.</span></td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-ctat">Report CTA text</label></th>
						<td><input id="otpi-ctat" type="text" class="large-text" name="<?php echo esc_attr( self::OPT ); ?>[cta_text]" value="<?php echo esc_attr( $s['cta_text'] ); ?>"></td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-ctab">CTA button label</label></th>
						<td><input id="otpi-ctab" type="text" class="regular-text" name="<?php echo esc_attr( self::OPT ); ?>[cta_button]" value="<?php echo esc_attr( $s['cta_button'] ); ?>"></td>
					</tr>
					<tr>
						<th scope="row"><label for="otpi-ctau">CTA button URL</label></th>
						<td><input id="otpi-ctau" type="url" class="regular-text" name="<?php echo esc_attr( self::OPT ); ?>[cta_url]" value="<?php echo esc_attr( $s['cta_url'] ); ?>"> <span class="description">Leave the text blank to hide the CTA.</span></td>
					</tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}

	/* ------------------------------------------------------------------ */
	/* Front end                                                           */
	/* ------------------------------------------------------------------ */

	public static function register_assets() {
		wp_register_style( 'otpi-fonts', 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&family=Roboto+Mono:wght@400;500&display=swap', array(), null );
		wp_register_style( 'otpi', OTPI_URL . 'assets/page-intel.css', array( 'otpi-fonts' ), OTPI_VERSION );
		wp_register_script( 'otpi', OTPI_URL . 'assets/page-intel.js', array(), OTPI_VERSION, true );
	}

	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'title'       => 'Page Intel',
				'eyebrow'     => 'Free SEO tool · Full page X-ray',
				'subtitle'    => 'Drop in any domain or URL. Get every SEO signal worth knowing: indexability, titles and meta, canonicals, schema, headings, links, tracking tags, AI crawler access and more.',
				'placeholder' => 'example.com or https://example.com/page/',
				'button'      => 'Run intel',
				'examples'    => 'optimizationtheory.com, wikipedia.org, apple.com',
			),
			$atts,
			'page_intel'
		);

		if ( ! wp_style_is( 'otpi', 'registered' ) ) {
			self::register_assets();
		}
		wp_enqueue_style( 'otpi' );
		wp_enqueue_script( 'otpi' );

		$s   = self::settings();
		$cfg = array(
			'rest'        => esc_url_raw( rest_url( 'ot-page-intel/v1/' ) ),
			'title'       => sanitize_text_field( $atts['title'] ),
			'eyebrow'     => sanitize_text_field( $atts['eyebrow'] ),
			'subtitle'    => sanitize_text_field( $atts['subtitle'] ),
			'placeholder' => sanitize_text_field( $atts['placeholder'] ),
			'button'      => sanitize_text_field( $atts['button'] ),
			'examples'    => array_values( array_filter( array_map( 'trim', explode( ',', sanitize_text_field( $atts['examples'] ) ) ) ) ),
			'psi'         => (bool) $s['psi_enabled'],
			'site'        => get_bloginfo( 'name' ),
			'cta'         => array(
				'text'   => $s['cta_text'],
				'button' => $s['cta_button'],
				'url'    => $s['cta_url'],
			),
		);

		return '<div class="otpi-app" data-otpi="' . esc_attr( wp_json_encode( $cfg ) ) . '"><noscript>Page Intel needs JavaScript to run.</noscript></div>';
	}

	/* ------------------------------------------------------------------ */
	/* REST                                                                */
	/* ------------------------------------------------------------------ */

	public static function routes() {
		register_rest_route(
			'ot-page-intel/v1',
			'/scan',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'rest_scan' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'url'   => array( 'required' => true, 'type' => 'string' ),
					'fresh' => array( 'required' => false, 'type' => 'boolean' ),
				),
			)
		);
		register_rest_route(
			'ot-page-intel/v1',
			'/psi',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'rest_psi' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'url' => array( 'required' => true, 'type' => 'string' ),
				),
			)
		);
		register_rest_route(
			'ot-page-intel/v1',
			'/xray',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'rest_xray' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'url' => array( 'required' => true, 'type' => 'string' ),
				),
			)
		);
	}

	private static function client_ip() {
		$ip = '';
		foreach ( array( 'HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR' ) as $k ) {
			if ( ! empty( $_SERVER[ $k ] ) ) {
				$ip = trim( explode( ',', sanitize_text_field( wp_unslash( $_SERVER[ $k ] ) ) )[0] );
				break;
			}
		}
		return apply_filters( 'otpi_client_ip', $ip );
	}

	private static function rate_limited( $bucket, $limit ) {
		if ( current_user_can( 'manage_options' ) ) {
			return false;
		}
		$key   = 'otpi_rl_' . $bucket . '_' . md5( self::client_ip() );
		$count = (int) get_transient( $key );
		if ( $count >= $limit ) {
			return true;
		}
		set_transient( $key, $count + 1, HOUR_IN_SECONDS );
		return false;
	}

	private static function host_blocked( $host ) {
		$host = strtolower( (string) $host );
		if ( '' === $host || 'localhost' === $host || preg_match( '/\.(local|internal|localhost|lan|home)$/', $host ) ) {
			return true;
		}
		if ( filter_var( $host, FILTER_VALIDATE_IP ) && ! filter_var( $host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
			return true;
		}
		return false;
	}

	public static function rest_scan( WP_REST_Request $req ) {
		$s   = self::settings();
		$url = OTPI_Analyzer::normalize_url( $req->get_param( 'url' ) );
		if ( ! $url ) {
			return new WP_Error( 'otpi_bad_url', 'That does not look like a valid domain or URL.', array( 'status' => 400 ) );
		}
		if ( self::host_blocked( wp_parse_url( $url, PHP_URL_HOST ) ) ) {
			return new WP_Error( 'otpi_blocked', 'Only public websites can be scanned.', array( 'status' => 400 ) );
		}

		$cache_key = 'otpi_r_' . md5( $url );
		$fresh     = (bool) $req->get_param( 'fresh' );
		if ( ! $fresh && $s['cache_minutes'] > 0 ) {
			$cached = get_transient( $cache_key );
			if ( is_array( $cached ) ) {
				$cached['cached'] = true;
				return rest_ensure_response( $cached );
			}
		}

		if ( self::rate_limited( 'scan', (int) $s['rate_limit'] ) ) {
			return new WP_Error( 'otpi_rate', 'You have hit the hourly scan limit. Try again a little later.', array( 'status' => 429 ) );
		}

		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 90 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}

		$analyzer = new OTPI_Analyzer( $url, array( __CLASS__, 'fetch' ) );
		$report   = $analyzer->run();

		if ( isset( $report['error'] ) ) {
			return new WP_Error( 'otpi_fetch', $report['error'], array( 'status' => 422 ) );
		}

		$report['cached'] = false;
		if ( $s['cache_minutes'] > 0 ) {
			set_transient( $cache_key, $report, (int) $s['cache_minutes'] * MINUTE_IN_SECONDS );
		}
		return rest_ensure_response( $report );
	}

	/**
	 * HTTP fetcher handed to the analyzer. No automatic redirects so the chain can be recorded.
	 * wp_safe_remote_get() refuses private and reserved IP ranges.
	 */
	public static function fetch( $url, $args = array() ) {
		$timeout = isset( $args['timeout'] ) ? (int) $args['timeout'] : 10;
		$limit   = isset( $args['limit'] ) ? (int) $args['limit'] : 4 * MB_IN_BYTES;
		$req     = array(
			'timeout'             => $timeout,
			'redirection'         => 0,
			'user-agent'          => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OTPageIntel/' . OTPI_VERSION,
			'limit_response_size' => $limit,
			'headers'             => array(
				'Accept'          => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
				'Accept-Language' => 'en-US,en;q=0.9',
			),
		);

		$t0  = microtime( true );
		$res = wp_safe_remote_get( $url, $req );
		$ssl = true;
		if ( is_wp_error( $res ) && preg_match( '/ssl|certificate|cURL error (35|51|58|60)/i', $res->get_error_message() ) ) {
			$ssl              = false;
			$req['sslverify'] = false;
			$t0               = microtime( true );
			$res              = wp_safe_remote_get( $url, $req );
		}
		$ms = (int) round( ( microtime( true ) - $t0 ) * 1000 );

		if ( is_wp_error( $res ) ) {
			return array(
				'ok'    => false,
				'error' => $res->get_error_message(),
				'ms'    => $ms,
			);
		}

		$raw_headers = wp_remote_retrieve_headers( $res );
		$all         = ( is_object( $raw_headers ) && method_exists( $raw_headers, 'getAll' ) ) ? $raw_headers->getAll() : (array) $raw_headers;
		$headers     = array();
		foreach ( $all as $k => $v ) {
			$headers[ strtolower( $k ) ] = is_array( $v ) ? implode( ', ', $v ) : (string) $v;
		}

		return array(
			'ok'      => true,
			'code'    => (int) wp_remote_retrieve_response_code( $res ),
			'headers' => $headers,
			'body'    => (string) wp_remote_retrieve_body( $res ),
			'ms'      => $ms,
			'ssl_ok'  => $ssl,
		);
	}

	/**
	 * X-ray: hands the browser the page's raw HTML so it can be rendered in a
	 * sandboxed, script-free frame with every heading boxed and labelled.
	 */
	public static function rest_xray( WP_REST_Request $req ) {
		$s   = self::settings();
		$url = OTPI_Analyzer::normalize_url( $req->get_param( 'url' ) );
		if ( ! $url || self::host_blocked( wp_parse_url( $url, PHP_URL_HOST ) ) ) {
			return new WP_Error( 'otpi_bad_url', 'Only public websites can be X-rayed.', array( 'status' => 400 ) );
		}

		$cache_key = 'otpi_x_' . md5( $url );
		if ( $s['cache_minutes'] > 0 ) {
			$cached = get_transient( $cache_key );
			if ( is_array( $cached ) ) {
				return rest_ensure_response( $cached );
			}
		}
		if ( self::rate_limited( 'xray', (int) $s['rate_limit'] ) ) {
			return new WP_Error( 'otpi_rate', 'You have hit the hourly limit. Try again a little later.', array( 'status' => 429 ) );
		}

		$current = $url;
		$res     = null;
		for ( $i = 0; $i < 6; $i++ ) {
			$res = self::fetch( $current, array( 'timeout' => 15, 'limit' => 3 * MB_IN_BYTES ) );
			if ( empty( $res['ok'] ) ) {
				return new WP_Error( 'otpi_xray', 'Could not load the page: ' . ( $res['error'] ?? 'unknown error' ), array( 'status' => 422 ) );
			}
			$code = (int) $res['code'];
			if ( $code >= 300 && $code < 400 && ! empty( $res['headers']['location'] ) ) {
				$next = WP_Http::make_absolute_url( $res['headers']['location'], $current );
				if ( ! $next || self::host_blocked( wp_parse_url( $next, PHP_URL_HOST ) ) ) {
					return new WP_Error( 'otpi_xray', 'The page redirects somewhere we cannot follow.', array( 'status' => 422 ) );
				}
				$current = $next;
				continue;
			}
			break;
		}

		$type = $res['headers']['content-type'] ?? '';
		$body = (string) ( $res['body'] ?? '' );
		if ( '' === $body || ( $type && false === stripos( $type, 'html' ) ) ) {
			return new WP_Error( 'otpi_xray', 'That URL did not return an HTML page.', array( 'status' => 422 ) );
		}
		if ( ! preg_match( '//u', $body ) ) {
			$charset = '';
			if ( preg_match( '/charset=["\']?([\w-]+)/i', $type . ' ' . substr( $body, 0, 4000 ), $m ) ) {
				$charset = $m[1];
			}
			$conv = ( $charset && function_exists( 'mb_convert_encoding' ) ) ? @mb_convert_encoding( $body, 'UTF-8', $charset ) : false; // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
			$body = $conv ? $conv : wp_check_invalid_utf8( $body, true );
		}
		// Scripts never run in the X-ray frame, so drop them to keep the payload small.
		$stripped = preg_replace( '#<script\b[^>]*>.*?</script\s*>#is', '', $body );
		if ( is_string( $stripped ) ) {
			$body = $stripped;
		}

		$out = array(
			'final_url' => $current,
			'status'    => (int) $res['code'],
			'html'      => $body,
		);
		if ( $s['cache_minutes'] > 0 && strlen( $body ) < 900 * KB_IN_BYTES ) {
			set_transient( $cache_key, $out, (int) $s['cache_minutes'] * MINUTE_IN_SECONDS );
		}
		return rest_ensure_response( $out );
	}

	public static function rest_psi( WP_REST_Request $req ) {
		$s = self::settings();
		if ( empty( $s['psi_enabled'] ) ) {
			return new WP_Error( 'otpi_psi_off', 'PageSpeed is turned off.', array( 'status' => 400 ) );
		}
		$url = OTPI_Analyzer::normalize_url( $req->get_param( 'url' ) );
		if ( ! $url || self::host_blocked( wp_parse_url( $url, PHP_URL_HOST ) ) ) {
			return new WP_Error( 'otpi_bad_url', 'Invalid URL.', array( 'status' => 400 ) );
		}
		$key    = 'otpi_psi_' . md5( $url );
		$cached = get_transient( $key );
		if ( is_array( $cached ) ) {
			return rest_ensure_response( $cached );
		}
		if ( self::rate_limited( 'psi', (int) $s['rate_limit'] ) ) {
			return new WP_Error( 'otpi_rate', 'Hourly limit reached.', array( 'status' => 429 ) );
		}
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 120 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}

		$api = add_query_arg(
			array_filter(
				array(
					'url'      => rawurlencode( $url ),
					'strategy' => 'mobile',
					'category' => 'performance',
					'key'      => $s['psi_key'] ? rawurlencode( $s['psi_key'] ) : null,
				)
			),
			'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
		);
		$res = wp_remote_get( $api, array( 'timeout' => 90 ) );
		if ( is_wp_error( $res ) ) {
			return new WP_Error( 'otpi_psi', 'PageSpeed did not respond: ' . $res->get_error_message(), array( 'status' => 502 ) );
		}
		$json = json_decode( wp_remote_retrieve_body( $res ), true );
		if ( ! is_array( $json ) || isset( $json['error'] ) ) {
			$msg = isset( $json['error']['message'] ) ? $json['error']['message'] : 'PageSpeed returned an error.';
			return new WP_Error( 'otpi_psi', $msg, array( 'status' => 502 ) );
		}

		$lh    = $json['lighthouseResult'] ?? array();
		$a     = $lh['audits'] ?? array();
		$lab   = array();
		$audit = array(
			'fcp' => 'first-contentful-paint',
			'lcp' => 'largest-contentful-paint',
			'tbt' => 'total-blocking-time',
			'cls' => 'cumulative-layout-shift',
			'si'  => 'speed-index',
		);
		foreach ( $audit as $short => $id ) {
			if ( isset( $a[ $id ] ) ) {
				$lab[ $short ] = array(
					'value'   => $a[ $id ]['numericValue'] ?? null,
					'display' => $a[ $id ]['displayValue'] ?? '',
					'score'   => $a[ $id ]['score'] ?? null,
				);
			}
		}
		$field = array();
		$map   = array(
			'lcp'  => 'LARGEST_CONTENTFUL_PAINT_MS',
			'inp'  => 'INTERACTION_TO_NEXT_PAINT',
			'cls'  => 'CUMULATIVE_LAYOUT_SHIFT_SCORE',
			'fcp'  => 'FIRST_CONTENTFUL_PAINT_MS',
			'ttfb' => 'EXPERIMENTAL_TIME_TO_FIRST_BYTE',
		);
		$le    = $json['loadingExperience']['metrics'] ?? array();
		foreach ( $map as $short => $id ) {
			if ( isset( $le[ $id ] ) ) {
				$field[ $short ] = array(
					'p75'      => $le[ $id ]['percentile'] ?? null,
					'category' => $le[ $id ]['category'] ?? '',
				);
			}
		}

		$out = array(
			'score'   => isset( $lh['categories']['performance']['score'] ) ? (int) round( $lh['categories']['performance']['score'] * 100 ) : null,
			'lab'     => $lab,
			'field'   => $field,
			'overall' => $json['loadingExperience']['overall_category'] ?? '',
			'origin'  => ! empty( $json['loadingExperience']['origin_fallback'] ),
		);
		set_transient( $key, $out, 12 * HOUR_IN_SECONDS );
		return rest_ensure_response( $out );
	}
}

OT_Page_Intel::init();
