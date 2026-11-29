<?php
/**
 * Plugin Name:       OT SEO Tools (Open Graph Checker, Redirect Checker, Page Intel)
 * Plugin URI:        https://optimizationtheory.com/
 * Description:       Free public SEO tools for your site. [og_tester] is an Open Graph checker with live previews for 8 platforms. [redirect_checker] is an animated 301 redirect checker with chain tracing, all-versions and bulk modes. [page_intel] delivers full SEO intel on any page as a full-screen report.
 * Version:           1.4.0
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Optimization Theory
 * Author URI:        https://optimizationtheory.com/
 * License:           GPL-2.0-or-later
 * Text Domain:       ot-og-tester
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'OTOG_VERSION', '1.4.0' );
define( 'OTOG_FILE', __FILE__ );
define( 'OTOG_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/class-otog-parser.php';
require_once __DIR__ . '/includes/class-otrc.php';
require_once __DIR__ . '/includes/class-otpi.php';

final class OTOG_Plugin {

	const REST_NS        = 'ot-og/v1';
	const MAX_HTML_BYTES = 2097152; // 2 MB is plenty for any <head>.

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
		add_shortcode( 'og_tester', array( __CLASS__, 'shortcode' ) );
		add_shortcode( 'og_tester_guide', array( __CLASS__, 'guide_shortcode' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( OTOG_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/* ------------------------------------------------------------------ */
	/* Assets + shortcode                                                  */
	/* ------------------------------------------------------------------ */

	public static function register_assets() {
		if ( apply_filters( 'otog_load_fonts', true ) ) {
			wp_register_style(
				'otog-fonts',
				'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;800;900&family=Roboto+Mono:wght@400;500&display=swap',
				array(),
				null
			);
		}
		wp_register_style( 'otog', OTOG_URL . 'assets/og-tester.css', array(), OTOG_VERSION );
		wp_register_script( 'otog', OTOG_URL . 'assets/og-tester.js', array(), OTOG_VERSION, true );

		// Load styles in the <head> on pages that use the shortcodes, so nothing flashes unstyled.
		$post = get_post();
		if ( $post && ( has_shortcode( $post->post_content, 'og_tester' ) || has_shortcode( $post->post_content, 'og_tester_guide' ) || has_shortcode( $post->post_content, 'redirect_checker' ) ) ) {
			if ( wp_style_is( 'otog-fonts', 'registered' ) ) {
				wp_enqueue_style( 'otog-fonts' );
			}
			wp_enqueue_style( 'otog' );
		}
	}

	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'theme'       => 'light',
				'title'       => 'Open Graph Tester',
				'eyebrow'     => 'Free SEO tool · Social preview lab',
				'subtitle'    => 'See exactly how any link will look when it gets shared. Live previews, image checks and copy-ready tags in one pass.',
				'header'      => 'yes',
				'heading'     => 'h2',
				'placeholder' => 'https://example.com/your-page/',
				'examples'    => 'optimizationtheory.com, infographi.ac, vuss.io, dronediari.es',
			),
			$atts,
			'og_tester'
		);

		if ( wp_style_is( 'otog-fonts', 'registered' ) ) {
			wp_enqueue_style( 'otog-fonts' );
		}
		wp_enqueue_style( 'otog' );
		wp_enqueue_script( 'otog' );

		$config = array(
			'endpoint'    => esc_url_raw( rest_url( self::REST_NS . '/inspect' ) ),
			'title'       => sanitize_text_field( $atts['title'] ),
			'eyebrow'     => sanitize_text_field( $atts['eyebrow'] ),
			'subtitle'    => sanitize_text_field( $atts['subtitle'] ),
			'header'      => 'no' !== strtolower( $atts['header'] ),
			'heading'     => 'h1' === strtolower( $atts['heading'] ) ? 'h1' : 'h2',
			'placeholder' => sanitize_text_field( $atts['placeholder'] ),
			'examples'    => array_values( array_filter( array_map( 'trim', explode( ',', sanitize_text_field( $atts['examples'] ) ) ) ) ),
		);

		$theme = in_array( $atts['theme'], array( 'dark', 'light' ), true ) ? $atts['theme'] : 'light';

		$tool = sprintf(
			'<div class="otog otog--%1$s" data-otog="%2$s"><noscript>%3$s</noscript></div>',
			esc_attr( $theme ),
			esc_attr( wp_json_encode( $config ) ),
			esc_html__( 'The Open Graph Tester needs JavaScript enabled.', 'ot-og-tester' )
		);
		return $tool;
	}

	/**
	 * Wraps long-form copy below the tool so it picks up the tool's brand styles.
	 * Usage: [og_tester_guide] ...HTML... [/og_tester_guide]
	 */
	public static function guide_shortcode( $atts, $content = '' ) {
		wp_enqueue_style( 'otog' );
		$atts = shortcode_atts( array( 'theme' => 'light' ), $atts, 'og_tester_guide' );
		$theme = 'dark' === $atts['theme'] ? 'dark' : 'light';
		return '<div class="otog otog--' . esc_attr( $theme ) . '"><div class="otog-guide">' . do_shortcode( shortcode_unautop( $content ) ) . '</div></div>';
	}

	public static function action_links( $links ) {
		$links[] = '<span style="color:#666">Shortcode: <code>[og_tester]</code></span>';
		return $links;
	}

	/* ------------------------------------------------------------------ */
	/* REST                                                                */
	/* ------------------------------------------------------------------ */

	public static function register_routes() {
		register_rest_route(
			self::REST_NS,
			'/inspect',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_inspect' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'url'     => array(
						'required'          => true,
						'type'              => 'string',
						'sanitize_callback' => 'sanitize_text_field',
					),
					'refresh' => array(
						'required' => false,
						'type'     => 'boolean',
						'default'  => false,
					),
				),
			)
		);
	}

	public static function client_ip() {
		$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '0.0.0.0';
		return apply_filters( 'otog_client_ip', $ip );
	}

	public static function rate_limited( $weight = 1 ) {
		$limit  = (int) apply_filters( 'otog_rate_limit', 30 );       // Requests...
		$window = (int) apply_filters( 'otog_rate_window', 600 );     // ...per 10 minutes.
		if ( $limit <= 0 || current_user_can( 'manage_options' ) ) {
			return false;
		}
		$key   = 'otog_rl_' . md5( self::client_ip() );
		$count = (int) get_transient( $key );
		if ( $count + $weight > $limit ) {
			return true;
		}
		set_transient( $key, $count + $weight, $window );
		return false;
	}

	private static function normalize_url( $url ) {
		$url = trim( (string) $url );
		if ( '' === $url ) {
			return '';
		}
		if ( ! preg_match( '#^https?://#i', $url ) ) {
			$url = 'https://' . ltrim( $url, '/' );
		}
		$url = esc_url_raw( $url, array( 'http', 'https' ) );
		if ( ! $url || ! wp_http_validate_url( $url ) ) {
			return '';
		}
		return $url;
	}

	public static function user_agent() {
		return apply_filters(
			'otog_user_agent',
			'Mozilla/5.0 (compatible; OT-OG-Tester/1.0; +' . home_url( '/' ) . ') facebookexternalhit/1.1 Twitterbot/1.0'
		);
	}

	public static function handle_inspect( WP_REST_Request $request ) {
		$url = self::normalize_url( $request->get_param( 'url' ) );
		if ( ! $url ) {
			return new WP_Error( 'otog_bad_url', 'That does not look like a public http or https URL.', array( 'status' => 400 ) );
		}

		$cache_key = 'otog_c_' . md5( $url );
		if ( ! $request->get_param( 'refresh' ) ) {
			$cached = get_transient( $cache_key );
			if ( is_array( $cached ) ) {
				$cached['cached'] = true;
				return rest_ensure_response( $cached );
			}
		}

		if ( self::rate_limited() ) {
			return new WP_Error( 'otog_rate_limited', 'Easy there. You have hit the hourly limit for this tool, try again in a few minutes.', array( 'status' => 429 ) );
		}

		$start    = microtime( true );
		$response = wp_safe_remote_get(
			$url,
			array(
				'timeout'             => 12,
				'redirection'         => 6,
				'user-agent'          => self::user_agent(),
				'limit_response_size' => self::MAX_HTML_BYTES,
				'headers'             => array(
					'Accept'          => 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
					'Accept-Language' => 'en-US,en;q=0.9',
				),
			)
		);
		$elapsed = (int) round( ( microtime( true ) - $start ) * 1000 );

		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'otog_fetch_failed', 'Could not reach that page: ' . $response->get_error_message(), array( 'status' => 502 ) );
		}

		$status       = (int) wp_remote_retrieve_response_code( $response );
		$content_type = (string) wp_remote_retrieve_header( $response, 'content-type' );
		$body         = (string) wp_remote_retrieve_body( $response );
		$final_url    = $url;
		$redirects    = array();

		if ( isset( $response['http_response'] ) && is_object( $response['http_response'] ) && method_exists( $response['http_response'], 'get_response_object' ) ) {
			$raw = $response['http_response']->get_response_object();
			if ( is_object( $raw ) ) {
				if ( ! empty( $raw->url ) ) {
					$final_url = (string) $raw->url;
				}
				if ( ! empty( $raw->history ) && is_array( $raw->history ) ) {
					foreach ( $raw->history as $hop ) {
						$redirects[] = array(
							'url'    => isset( $hop->url ) ? (string) $hop->url : '',
							'status' => isset( $hop->status_code ) ? (int) $hop->status_code : 0,
						);
					}
				}
			}
		}

		if ( $content_type && false === stripos( $content_type, 'html' ) ) {
			return new WP_Error( 'otog_not_html', 'That URL returned ' . $content_type . ', not an HTML page.', array( 'status' => 422 ) );
		}

		$parsed = OTOG_Parser::parse( $body, $final_url );

		// Check the primary share images server side too, so we can report type,
		// weight and dimensions even when the site blocks hotlinking in the browser.
		$images = array();
		$seen   = array();
		$cands  = array();
		if ( ! empty( $parsed['og']['og:image__abs'] ) ) {
			$cands[] = array( 'source' => 'og:image', 'url' => $parsed['og']['og:image__abs'] );
		}
		$tw_img = ! empty( $parsed['twitter']['twitter:image__abs'] ) ? $parsed['twitter']['twitter:image__abs'] : ( ! empty( $parsed['twitter']['twitter:image:src__abs'] ) ? $parsed['twitter']['twitter:image:src__abs'] : '' );
		if ( $tw_img ) {
			$cands[] = array( 'source' => 'twitter:image', 'url' => $tw_img );
		}
		foreach ( $cands as $c ) {
			if ( isset( $seen[ $c['url'] ] ) ) {
				$images[ $seen[ $c['url'] ] ]['sources'][] = $c['source'];
				continue;
			}
			$info             = self::probe_image( $c['url'] );
			$info['sources']  = array( $c['source'] );
			$seen[ $c['url'] ] = count( $images );
			$images[]         = $info;
		}

		$data = array(
			'requested_url' => $url,
			'final_url'     => $final_url,
			'status'        => $status,
			'content_type'  => $content_type,
			'time_ms'       => $elapsed,
			'redirects'     => $redirects,
			'html_bytes'    => strlen( $body ),
			'x_robots'      => (string) wp_remote_retrieve_header( $response, 'x-robots-tag' ),
			'page'          => $parsed,
			'images'        => $images,
			'checked_at'    => gmdate( 'c' ),
			'cached'        => false,
		);

		set_transient( $cache_key, $data, (int) apply_filters( 'otog_cache_ttl', 600 ) );

		return rest_ensure_response( $data );
	}

	/**
	 * Fetch the first 64 KB of an image to learn its type, size and dimensions.
	 */
	private static function probe_image( $url ) {
		$info = array(
			'url'          => $url,
			'ok'           => false,
			'status'       => 0,
			'content_type' => '',
			'bytes'        => null,
			'width'        => null,
			'height'       => null,
			'error'        => '',
		);
		if ( 0 === stripos( $url, 'data:' ) ) {
			$info['error'] = 'Data URIs are not supported by social platforms.';
			return $info;
		}
		if ( ! wp_http_validate_url( $url ) ) {
			$info['error'] = 'Image URL is not publicly reachable.';
			return $info;
		}
		$res = wp_safe_remote_get(
			$url,
			array(
				'timeout'             => 8,
				'redirection'         => 4,
				'user-agent'          => self::user_agent(),
				'limit_response_size' => 65536,
				'headers'             => array( 'Range' => 'bytes=0-65535' ),
			)
		);
		if ( is_wp_error( $res ) ) {
			$info['error'] = $res->get_error_message();
			return $info;
		}
		$info['status']       = (int) wp_remote_retrieve_response_code( $res );
		$info['content_type'] = strtolower( trim( explode( ';', (string) wp_remote_retrieve_header( $res, 'content-type' ) )[0] ) );
		$info['ok']           = $info['status'] >= 200 && $info['status'] < 300;

		$range = (string) wp_remote_retrieve_header( $res, 'content-range' );
		if ( $range && preg_match( '#/(\d+)$#', $range, $m ) ) {
			$info['bytes'] = (int) $m[1];
		} else {
			$len = wp_remote_retrieve_header( $res, 'content-length' );
			if ( '' !== $len && 206 !== $info['status'] ) {
				$info['bytes'] = (int) $len;
			}
		}

		$chunk = (string) wp_remote_retrieve_body( $res );
		if ( '' !== $chunk && function_exists( 'getimagesizefromstring' ) ) {
			$dim = @getimagesizefromstring( $chunk ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			if ( is_array( $dim ) && ! empty( $dim[0] ) ) {
				$info['width']  = (int) $dim[0];
				$info['height'] = (int) $dim[1];
				if ( ! $info['content_type'] && ! empty( $dim['mime'] ) ) {
					$info['content_type'] = $dim['mime'];
				}
			}
		}
		if ( ! $info['ok'] && ! $info['error'] ) {
			$info['error'] = 'Image returned HTTP ' . $info['status'] . '.';
		}
		return $info;
	}
}

OTOG_Plugin::init();
