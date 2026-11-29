<?php
/**
 * OT Page Intel analyzer. Pure PHP: all HTTP goes through the injected fetcher.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class OTPI_Analyzer {

	const VERSION = '1.0.0';

	private $fetcher;
	private $input;
	private $raw = '';
	private $dom;
	private $xp;
	private $final_url = '';
	private $host      = '';
	private $origin    = '';
	private $headers   = array();
	private $metas     = array( 'name' => array(), 'property' => array(), 'http-equiv' => array() );
	private $links_tag = array();
	private $checks    = array();
	private $r         = array();

	public function __construct( $url, $fetcher ) {
		$this->input   = $url;
		$this->fetcher = $fetcher;
	}

	/* ================================================================== */
	/* Helpers                                                             */
	/* ================================================================== */

	public static function normalize_url( $url ) {
		$url = trim( (string) $url );
		$url = preg_replace( '/\s+/', '', $url );
		if ( '' === $url || strlen( $url ) > 2048 ) {
			return false;
		}
		if ( ! preg_match( '#^https?://#i', $url ) ) {
			if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $url ) && ! preg_match( '#^[^/]+:\d+#', $url ) ) {
				return false;
			}
			$url = 'https://' . ltrim( $url, '/' );
		}
		$p = parse_url( $url );
		if ( empty( $p['host'] ) || false === strpos( $p['host'], '.' ) ) {
			return false;
		}
		if ( ! preg_match( '/^[\p{L}\p{N}.-]+$/u', $p['host'] ) ) {
			return false;
		}
		if ( empty( $p['path'] ) ) {
			$url .= '/';
		}
		return $url;
	}

	public static function resolve( $base, $rel ) {
		$rel = trim( (string) $rel );
		if ( '' === $rel ) {
			return $base;
		}
		if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $rel ) ) {
			return $rel;
		}
		$b = parse_url( $base );
		if ( ! $b || empty( $b['host'] ) ) {
			return $rel;
		}
		$scheme = isset( $b['scheme'] ) ? $b['scheme'] : 'https';
		if ( 0 === strpos( $rel, '//' ) ) {
			return $scheme . ':' . $rel;
		}
		$auth = $scheme . '://' . $b['host'] . ( isset( $b['port'] ) ? ':' . $b['port'] : '' );
		if ( '#' === $rel[0] ) {
			return preg_replace( '/#.*$/', '', $base ) . $rel;
		}
		if ( '?' === $rel[0] ) {
			return $auth . ( isset( $b['path'] ) ? $b['path'] : '/' ) . $rel;
		}
		if ( '/' === $rel[0] ) {
			$path = $rel;
		} else {
			$dir  = isset( $b['path'] ) ? preg_replace( '#/[^/]*$#', '/', $b['path'] ) : '/';
			$path = $dir . $rel;
		}
		$q    = '';
		$frag = '';
		if ( false !== ( $h = strpos( $path, '#' ) ) ) {
			$frag = substr( $path, $h );
			$path = substr( $path, 0, $h );
		}
		if ( false !== ( $qp = strpos( $path, '?' ) ) ) {
			$q    = substr( $path, $qp );
			$path = substr( $path, 0, $qp );
		}
		$out = array();
		foreach ( explode( '/', $path ) as $seg ) {
			if ( '..' === $seg ) {
				array_pop( $out );
			} elseif ( '.' !== $seg ) {
				$out[] = $seg;
			}
		}
		$path = implode( '/', $out );
		if ( '' === $path || '/' !== $path[0] ) {
			$path = '/' . $path;
		}
		return $auth . $path . $q . $frag;
	}

	private static function bare_host( $h ) {
		return preg_replace( '/^www\./i', '', strtolower( (string) $h ) );
	}

	private static function clean( $s ) {
		return trim( preg_replace( '/\s+/u', ' ', html_entity_decode( (string) $s, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );
	}

	private static function cut( $s, $n ) {
		$s = (string) $s;
		return mb_strlen( $s ) > $n ? mb_substr( $s, 0, $n ) . '…' : $s;
	}

	private static function friendly_error( $e ) {
		$map = array(
			'/resolve host|getaddrinfo|name or service not known/i' => 'That domain does not resolve. Check the spelling, or the domain may not be live.',
			'/timed out|timeout/i'                                  => 'The site took too long to respond. Try again in a minute.',
			'/refused/i'                                            => 'The server refused the connection.',
			'/ssl|certificate/i'                                    => 'The site has an SSL problem we could not get past.',
			'/valid url/i'                                          => 'Only public websites can be scanned.',
		);
		foreach ( $map as $re => $msg ) {
			if ( preg_match( $re, (string) $e ) ) {
				return $msg;
			}
		}
		return 'Could not reach that site. ' . self::cut( (string) $e, 160 );
	}

	private function fetch( $url, $timeout = 10, $limit = 4194304 ) {
		$res = call_user_func( $this->fetcher, $url, array( 'timeout' => $timeout, 'limit' => $limit ) );
		if ( ! is_array( $res ) ) {
			return array( 'ok' => false, 'error' => 'No response', 'ms' => 0 );
		}
		return $res + array( 'ok' => false, 'code' => 0, 'headers' => array(), 'body' => '', 'ms' => 0, 'ssl_ok' => true );
	}

	/** Fetch and follow up to $max redirects (used for robots.txt, sitemaps, llms.txt). */
	private function fetch_follow( $url, $timeout = 8, $limit = 1048576, $max = 4 ) {
		$res = $this->fetch( $url, $timeout, $limit );
		for ( $i = 0; $i < $max && $res['ok'] && $res['code'] >= 300 && $res['code'] < 400 && ! empty( $res['headers']['location'] ); $i++ ) {
			$url = self::resolve( $url, $res['headers']['location'] );
			$res = $this->fetch( $url, $timeout, $limit );
		}
		$res['url'] = $url;
		return $res;
	}

	private function q( $expr, $ctx = null ) {
		return $ctx ? $this->xp->query( $expr, $ctx ) : $this->xp->query( $expr );
	}

	/** Approximate Google desktop title width in pixels (Arial 20px). */
	private static function px_width( $s ) {
		$w   = 0;
		$len = mb_strlen( $s );
		for ( $i = 0; $i < $len; $i++ ) {
			$c = mb_substr( $s, $i, 1 );
			if ( false !== strpos( "il.,:;'|!I`", $c ) ) {
				$w += 5;
			} elseif ( false !== strpos( 'fjrt()[]{}-/" ', $c ) ) {
				$w += 6.5;
			} elseif ( false !== strpos( 'mwMW', $c ) ) {
				$w += 16;
			} elseif ( preg_match( '/[A-Z]/', $c ) ) {
				$w += 13;
			} elseif ( preg_match( '/[0-9]/', $c ) ) {
				$w += 11;
			} elseif ( preg_match( '/[a-z]/', $c ) ) {
				$w += 10;
			} else {
				$w += 11;
			}
		}
		return (int) round( $w );
	}

	/* ================================================================== */
	/* Run                                                                 */
	/* ================================================================== */

	public function run() {
		$started = microtime( true );
		$chain   = array();
		$url     = $this->input;
		$res     = null;
		$loop    = false;

		for ( $i = 0; $i < 10; $i++ ) {
			$res = $this->fetch( $url, 15 );
			if ( ! $res['ok'] ) {
				// Retry once on plain http when https fails at connection level for the very first hop.
				if ( 0 === $i && 0 === stripos( $url, 'https://' ) ) {
					$alt = 'http://' . substr( $url, 8 );
					$try = $this->fetch( $alt, 15 );
					if ( $try['ok'] ) {
						$url = $alt;
						$res = $try;
					}
				}
				if ( ! $res['ok'] ) {
					if ( empty( $chain ) ) {
						return array( 'error' => self::friendly_error( $res['error'] ?? '' ) );
					}
					break;
				}
			}
			$chain[] = array(
				'url'    => $url,
				'status' => (int) $res['code'],
				'ms'     => (int) $res['ms'],
			);
			if ( $res['code'] >= 300 && $res['code'] < 400 && ! empty( $res['headers']['location'] ) ) {
				$next = self::resolve( $url, $res['headers']['location'] );
				if ( in_array( $next, array_column( $chain, 'url' ), true ) ) {
					$loop = true;
					break;
				}
				$url = $next;
				continue;
			}
			break;
		}

		$this->final_url = $url;
		$this->headers   = $res['headers'] ?? array();
		$status          = $res['code'] ?? 0;
		$this->raw       = ( $status < 300 || $status >= 400 ) ? (string) ( $res['body'] ?? '' ) : '';
		$p               = parse_url( $url );
		$this->host      = strtolower( $p['host'] ?? '' );
		$this->origin    = ( $p['scheme'] ?? 'https' ) . '://' . ( $p['host'] ?? '' ) . ( isset( $p['port'] ) ? ':' . $p['port'] : '' );

		$ctype   = strtolower( $this->headers['content-type'] ?? '' );
		$is_html = ( false !== strpos( $ctype, 'html' ) ) || ( '' === $ctype && preg_match( '/<html|<head|<body/i', substr( $this->raw, 0, 4000 ) ) );

		$this->r = array(
			'version'    => self::VERSION,
			'scanned_at' => gmdate( 'c' ),
			'input_url'  => $this->input,
			'final_url'  => $this->final_url,
			'host'       => $this->host,
			'fetch'      => array(
				'status'          => $status,
				'chain'           => $chain,
				'redirects'       => max( 0, count( $chain ) - 1 ),
				'loop'            => $loop || ( count( $chain ) >= 10 ),
				'ms'              => (int) ( $res['ms'] ?? 0 ),
				'total_ms'        => (int) array_sum( array_column( $chain, 'ms' ) ),
				'bytes'           => strlen( $this->raw ),
				'content_type'    => $this->headers['content-type'] ?? '',
				'encoding'        => $this->headers['content-encoding'] ?? '',
				'server'          => $this->headers['server'] ?? '',
				'ssl_ok'          => (bool) ( $res['ssl_ok'] ?? true ),
				'is_html'         => (bool) $is_html,
				'blocked'         => in_array( (int) $status, array( 401, 403, 429, 503 ), true ) || ( (bool) preg_match( '/captcha|cf-chl|challenge-platform|datadome|px-captcha|Access Denied/i', substr( $this->raw, 0, 20000 ) ) && strlen( $this->raw ) < 60000 ),
				'headers'         => $this->headers,
			),
		);

		$this->load_dom();
		$this->url_info();
		$this->head();
		$this->headings();
		$this->content();
		$this->links();
		$this->images();
		$this->social();
		$this->schema();
		$this->tags();
		$this->resources();
		$this->security();
		$this->robots();
		$this->sitemap();
		$this->llms();
		$this->indexability();
		$this->geo();
		$this->score();

		$this->r['elapsed_ms'] = (int) round( ( microtime( true ) - $started ) * 1000 );
		return $this->r;
	}

	private function load_dom() {
		$html = $this->raw;
		if ( '' !== $html && ! preg_match( '//u', $html ) ) {
			$enc  = mb_detect_encoding( $html, array( 'UTF-8', 'Windows-1252', 'ISO-8859-1' ), true );
			$html = mb_convert_encoding( $html, 'UTF-8', $enc ? $enc : 'Windows-1252' );
			$this->raw = $html;
		}
		$prev = libxml_use_internal_errors( true );
		$this->dom = new DOMDocument();
		if ( '' !== trim( $html ) ) {
			$this->dom->loadHTML( '<?xml encoding="UTF-8">' . $html, LIBXML_NOWARNING | LIBXML_NOERROR | LIBXML_NONET | LIBXML_COMPACT );
		} else {
			$this->dom->loadHTML( '<html><head></head><body></body></html>' );
		}
		libxml_clear_errors();
		libxml_use_internal_errors( $prev );
		$this->xp = new DOMXPath( $this->dom );

		foreach ( $this->q( '//meta' ) as $m ) {
			$content = self::clean( $m->getAttribute( 'content' ) );
			foreach ( array( 'name', 'property', 'http-equiv' ) as $attr ) {
				$k = strtolower( trim( $m->getAttribute( $attr ) ) );
				if ( '' !== $k ) {
					$this->metas[ $attr ][ $k ][] = $content;
				}
			}
		}
		foreach ( $this->q( '//link[@rel]' ) as $l ) {
			$this->links_tag[] = array(
				'rel'      => preg_split( '/\s+/', strtolower( trim( $l->getAttribute( 'rel' ) ) ) ),
				'href'     => trim( $l->getAttribute( 'href' ) ),
				'hreflang' => trim( $l->getAttribute( 'hreflang' ) ),
				'type'     => trim( $l->getAttribute( 'type' ) ),
				'sizes'    => trim( $l->getAttribute( 'sizes' ) ),
				'as'       => trim( $l->getAttribute( 'as' ) ),
				'in_head'  => $l->parentNode && 'head' === strtolower( $l->parentNode->nodeName ),
			);
		}
	}

	private function meta( $type, $key ) {
		return isset( $this->metas[ $type ][ $key ] ) ? $this->metas[ $type ][ $key ] : array();
	}

	private function links_with( $rel ) {
		return array_values(
			array_filter(
				$this->links_tag,
				function ( $l ) use ( $rel ) {
					return in_array( $rel, $l['rel'], true );
				}
			)
		);
	}

	/* ================================================================== */
	/* Sections                                                            */
	/* ================================================================== */

	private function url_info() {
		$p    = parse_url( $this->final_url );
		$path = $p['path'] ?? '/';
		parse_str( $p['query'] ?? '', $params );
		$this->r['url'] = array(
			'length'      => strlen( $this->final_url ),
			'scheme'      => $p['scheme'] ?? '',
			'path'        => $path,
			'depth'       => count( array_filter( explode( '/', $path ), 'strlen' ) ),
			'params'      => count( $params ),
			'uppercase'   => (bool) preg_match( '/[A-Z]/', $path ),
			'underscores' => false !== strpos( $path, '_' ),
			'https'       => 'https' === ( $p['scheme'] ?? '' ),
		);
	}

	private function head() {
		$titles = $this->q( '//head/title' );
		if ( ! $titles->length ) {
			$titles = $this->q( '//title[not(ancestor::svg)]' );
		}
		$title = $titles->length ? self::clean( $titles->item( 0 )->textContent ) : '';
		$desc  = $this->meta( 'name', 'description' );
		$d     = $desc ? $desc[0] : '';

		$canon = array();
		foreach ( $this->links_with( 'canonical' ) as $l ) {
			if ( '' !== $l['href'] ) {
				$canon[] = $l['href'];
			}
		}
		$header_canon = '';
		if ( ! empty( $this->headers['link'] ) && preg_match( '/<([^>]+)>\s*;\s*rel="?canonical"?/i', $this->headers['link'], $m ) ) {
			$header_canon = $m[1];
		}
		$canon_href = $canon ? self::resolve( $this->final_url, $canon[0] ) : ( $header_canon ? self::resolve( $this->final_url, $header_canon ) : '' );
		$norm       = function ( $u ) {
			$u = preg_replace( '/#.*$/', '', (string) $u );
			return rtrim( strtolower( preg_replace( '#^https?://(www\.)?#i', '', $u ) ), '/' );
		};
		$canon_state = 'missing';
		if ( $canon_href ) {
			$same_exact  = ( preg_replace( '/#.*$/', '', $canon_href ) === preg_replace( '/#.*$/', '', $this->final_url ) );
			$canon_state = $same_exact ? 'self' : ( $norm( $canon_href ) === $norm( $this->final_url ) ? 'near' : 'other' );
		}

		$hreflang = array();
		foreach ( $this->links_with( 'alternate' ) as $l ) {
			if ( '' !== $l['hreflang'] ) {
				$hreflang[] = array( 'lang' => $l['hreflang'], 'href' => self::resolve( $this->final_url, $l['href'] ) );
			}
		}

		$icon = '';
		foreach ( $this->links_tag as $l ) {
			if ( in_array( 'icon', $l['rel'], true ) && '' !== $l['href'] ) {
				$icon = self::resolve( $this->final_url, $l['href'] );
				break;
			}
		}
		$apple = $this->links_with( 'apple-touch-icon' );
		$mani  = $this->links_with( 'manifest' );
		$amp   = $this->links_with( 'amphtml' );
		$prev  = $this->links_with( 'prev' );
		$next  = $this->links_with( 'next' );

		$html_el  = $this->q( '//html' )->item( 0 );
		$charset  = '';
		$cs_nodes = $this->q( '//meta[@charset]' );
		if ( $cs_nodes->length ) {
			$charset = $cs_nodes->item( 0 )->getAttribute( 'charset' );
		} elseif ( $this->meta( 'http-equiv', 'content-type' ) && preg_match( '/charset=([\w-]+)/i', $this->meta( 'http-equiv', 'content-type' )[0], $cm ) ) {
			$charset = $cm[1];
		} elseif ( preg_match( '/charset=([\w-]+)/i', $this->headers['content-type'] ?? '', $cm ) ) {
			$charset = $cm[1] . ' (header)';
		}

		$robots_meta = $this->meta( 'name', 'robots' );
		$gbot_meta   = $this->meta( 'name', 'googlebot' );

		$this->r['head'] = array(
			'title'       => array(
				'text'   => $title,
				'length' => mb_strlen( $title ),
				'px'     => self::px_width( $title ),
				'count'  => $this->q( '//head/title' )->length,
			),
			'description' => array(
				'text'   => $d,
				'length' => mb_strlen( $d ),
				'count'  => count( $desc ),
			),
			'canonical'   => array(
				'href'    => $canon_href,
				'raw'     => $canon ? $canon[0] : $header_canon,
				'count'   => count( $canon ),
				'header'  => $header_canon,
				'state'   => $canon_state,
				'relative' => $canon && ! preg_match( '#^https?://#i', $canon[0] ),
			),
			'robots'      => $robots_meta ? implode( ', ', $robots_meta ) : '',
			'googlebot'   => $gbot_meta ? implode( ', ', $gbot_meta ) : '',
			'lang'        => $html_el ? trim( $html_el->getAttribute( 'lang' ) ) : '',
			'dir'         => $html_el ? trim( $html_el->getAttribute( 'dir' ) ) : '',
			'charset'     => $charset,
			'viewport'    => $this->meta( 'name', 'viewport' ) ? $this->meta( 'name', 'viewport' )[0] : '',
			'keywords'    => $this->meta( 'name', 'keywords' ) ? self::cut( $this->meta( 'name', 'keywords' )[0], 300 ) : '',
			'generator'   => $this->meta( 'name', 'generator' ) ? implode( ', ', array_unique( $this->meta( 'name', 'generator' ) ) ) : '',
			'theme_color' => $this->meta( 'name', 'theme-color' ) ? $this->meta( 'name', 'theme-color' )[0] : '',
			'author'      => $this->meta( 'name', 'author' ) ? $this->meta( 'name', 'author' )[0] : '',
			'favicon'     => $icon,
			'apple_icon'  => $apple ? self::resolve( $this->final_url, $apple[0]['href'] ) : '',
			'manifest'    => $mani ? self::resolve( $this->final_url, $mani[0]['href'] ) : '',
			'amp'         => $amp ? self::resolve( $this->final_url, $amp[0]['href'] ) : '',
			'prev'        => $prev ? self::resolve( $this->final_url, $prev[0]['href'] ) : '',
			'next'        => $next ? self::resolve( $this->final_url, $next[0]['href'] ) : '',
			'hreflang'    => array_slice( $hreflang, 0, 100 ),
			'verification' => array_values(
				array_filter(
					array(
						$this->meta( 'name', 'google-site-verification' ) ? 'Google Search Console' : '',
						$this->meta( 'name', 'msvalidate.01' ) ? 'Bing Webmaster Tools' : '',
						$this->meta( 'name', 'yandex-verification' ) ? 'Yandex' : '',
						$this->meta( 'name', 'p:domain_verify' ) ? 'Pinterest' : '',
						$this->meta( 'name', 'facebook-domain-verification' ) ? 'Facebook' : '',
					)
				)
			),
		);
	}

	private function headings() {
		$outline = array();
		$counts  = array( 'h1' => 0, 'h2' => 0, 'h3' => 0, 'h4' => 0, 'h5' => 0, 'h6' => 0 );
		$skips   = 0;
		$last    = 0;
		foreach ( $this->q( '//body//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6]' ) as $h ) {
			$tag = strtolower( $h->nodeName );
			$lvl = (int) substr( $tag, 1 );
			++$counts[ $tag ];
			$text = self::clean( $h->textContent );
			$skip = $last && $lvl > $last + 1;
			if ( $skip ) {
				++$skips;
			}
			$last = $lvl;
			if ( count( $outline ) < 250 ) {
				$outline[] = array( 'level' => $lvl, 'text' => self::cut( $text, 160 ), 'skip' => $skip, 'empty' => '' === $text );
			}
		}
		$h1s = array();
		foreach ( $outline as $o ) {
			if ( 1 === $o['level'] ) {
				$h1s[] = $o['text'];
			}
		}
		$this->r['headings'] = array(
			'counts'  => $counts,
			'total'   => array_sum( $counts ),
			'outline' => $outline,
			'h1s'     => $h1s,
			'skips'   => $skips,
			'empty'   => count( array_filter( $outline, function ( $o ) { return $o['empty']; } ) ),
			'questions' => count( array_filter( $outline, function ( $o ) { return false !== strpos( $o['text'], '?' ); } ) ),
		);
	}

	private function text_of( $node ) {
		if ( ! $node ) {
			return '';
		}
		$clone = $node->cloneNode( true );
		$doc   = new DOMDocument();
		$doc->appendChild( $doc->importNode( $clone, true ) );
		$xp = new DOMXPath( $doc );
		foreach ( iterator_to_array( $xp->query( '//script|//style|//noscript|//template|//svg|//iframe|//canvas' ) ) as $n ) {
			$n->parentNode->removeChild( $n );
		}
		// Add spacing between block elements so words do not glue together.
		foreach ( iterator_to_array( $xp->query( '//*' ) ) as $n ) {
			$n->appendChild( $doc->createTextNode( ' ' ) );
		}
		return self::clean( $doc->textContent );
	}

	private static function words( $text ) {
		preg_match_all( "/[\p{L}\p{N}][\p{L}\p{N}'’-]*/u", $text, $m );
		return $m[0];
	}

	private function content() {
		$body  = $this->q( '//body' )->item( 0 );
		$text  = $this->text_of( $body );
		$words = self::words( $text );

		$main      = $this->q( '//main' )->item( 0 );
		$main_from = 'main';
		if ( ! $main ) {
			$best = null;
			$max  = 0;
			foreach ( $this->q( '//article' ) as $a ) {
				$len = strlen( $a->textContent );
				if ( $len > $max ) {
					$max  = $len;
					$best = $a;
				}
			}
			$main      = $best;
			$main_from = $best ? 'article' : '';
		}
		$main_text  = $main ? $this->text_of( $main ) : '';
		$main_words = $main ? count( self::words( $main_text ) ) : null;

		$stop = array_flip( explode( ' ', 'the and for are but not you all any can had her was one our out has have him his how its may new now old see two who boy did get let put say she too use that with this from they will your what when which their there been were into more also than then them some such only over just like other most very about would could should these those here after before where while each make made being because does doing much many well through between under again further once same both own off who whom why can just don doesn didn isn aren wasn weren won wouldn shouldn couldn mustn its it’s i’m you’re we’re they’re per via upon onto yet nor ours yours hers theirs itself myself yourself himself herself themselves ourselves am is be to of in on at by an or as if it we us my me he no so do up go www com http https amp nbsp get got use used using' ) );
		$freq = array();
		$bi   = array();
		$prev = '';
		foreach ( $words as $w ) {
			$lw = mb_strtolower( str_replace( '’', "'", $w ) );
			$lw = trim( $lw, "'-" );
			if ( mb_strlen( $lw ) < 3 || isset( $stop[ $lw ] ) || is_numeric( $lw ) ) {
				$prev = '';
				continue;
			}
			$freq[ $lw ] = ( $freq[ $lw ] ?? 0 ) + 1;
			if ( $prev ) {
				$k        = $prev . ' ' . $lw;
				$bi[ $k ] = ( $bi[ $k ] ?? 0 ) + 1;
			}
			$prev = $lw;
		}
		arsort( $freq );
		arsort( $bi );
		$total = max( 1, count( $words ) );
		$top   = array();
		foreach ( array_slice( $freq, 0, 15, true ) as $t => $c ) {
			$top[] = array( 'term' => $t, 'count' => $c, 'density' => round( $c / $total * 100, 2 ) );
		}
		$top_bi = array();
		foreach ( array_slice( $bi, 0, 12, true ) as $t => $c ) {
			if ( $c < 2 ) {
				break;
			}
			$top_bi[] = array( 'term' => $t, 'count' => $c );
		}

		$time_nodes = array();
		foreach ( $this->q( '//time[@datetime]' ) as $tn ) {
			$time_nodes[] = $tn->getAttribute( 'datetime' );
			if ( count( $time_nodes ) >= 5 ) {
				break;
			}
		}

		$this->r['content'] = array(
			'words'        => count( $words ),
			'main_words'   => $main_words,
			'main_from'    => $main_from,
			'chars'        => mb_strlen( $text ),
			'ratio'        => strlen( $this->raw ) ? round( strlen( $text ) / strlen( $this->raw ) * 100, 1 ) : 0,
			'reading_min'  => max( 1, (int) round( count( $words ) / 230 ) ),
			'paragraphs'   => $this->q( '//body//p' )->length,
			'lists'        => $this->q( '//body//ul|//body//ol' )->length,
			'tables'       => $this->q( '//body//table' )->length,
			'iframes'      => $this->q( '//body//iframe' )->length,
			'videos'       => $this->q( '//body//video' )->length + $this->q( '//iframe[contains(@src,"youtube") or contains(@src,"vimeo") or contains(@src,"wistia")]' )->length,
			'forms'        => $this->q( '//body//form' )->length,
			'top_terms'    => $top,
			'top_bigrams'  => $top_bi,
			'time_tags'    => $time_nodes,
			'excerpt'      => self::cut( $main_words ? $main_text : $text, 320 ),
		);
	}

	private function links() {
		$items    = array(
			'internal' => array(),
			'external' => array(),
		);
		$stats    = array(
			'total'     => 0,
			'internal'  => 0,
			'external'  => 0,
			'nofollow'  => 0,
			'sponsored' => 0,
			'ugc'       => 0,
			'empty'     => 0,
			'unsafe'    => 0,
			'anchors'   => 0,
			'mailto'    => 0,
			'tel'       => 0,
			'js'        => 0,
			'http'      => 0,
		);
		$domains  = array();
		$bare     = self::bare_host( $this->host );
		$seen_int = array();
		$seen_ext = array();

		foreach ( $this->q( '//a[@href]' ) as $a ) {
			$href = trim( $a->getAttribute( 'href' ) );
			if ( '' === $href ) {
				continue;
			}
			if ( '#' === $href[0] ) {
				++$stats['anchors'];
				continue;
			}
			if ( preg_match( '/^mailto:/i', $href ) ) {
				++$stats['mailto'];
				continue;
			}
			if ( preg_match( '/^tel:/i', $href ) ) {
				++$stats['tel'];
				continue;
			}
			if ( preg_match( '/^javascript:/i', $href ) ) {
				++$stats['js'];
				continue;
			}
			$abs = self::resolve( $this->final_url, $href );
			if ( ! preg_match( '#^https?://#i', $abs ) ) {
				continue;
			}
			++$stats['total'];
			$rel  = strtolower( $a->getAttribute( 'rel' ) );
			$text = self::clean( $a->textContent );
			if ( '' === $text ) {
				$img = $this->q( './/img[@alt]', $a )->item( 0 );
				if ( $img && '' !== trim( $img->getAttribute( 'alt' ) ) ) {
					$text = '[img] ' . self::clean( $img->getAttribute( 'alt' ) );
				} elseif ( '' !== trim( $a->getAttribute( 'aria-label' ) ) ) {
					$text = '[aria] ' . self::clean( $a->getAttribute( 'aria-label' ) );
				} elseif ( '' !== trim( $a->getAttribute( 'title' ) ) ) {
					$text = '[title] ' . self::clean( $a->getAttribute( 'title' ) );
				}
			}
			if ( '' === $text ) {
				++$stats['empty'];
			}
			$flags = array();
			foreach ( array( 'nofollow', 'sponsored', 'ugc' ) as $f ) {
				if ( false !== strpos( $rel, $f ) ) {
					++$stats[ $f ];
					$flags[] = $f;
				}
			}
			if ( '_blank' === strtolower( $a->getAttribute( 'target' ) ) && false === strpos( $rel, 'noopener' ) && false === strpos( $rel, 'noreferrer' ) ) {
				++$stats['unsafe'];
			}
			if ( 0 === stripos( $abs, 'http://' ) && $this->r['url']['https'] ) {
				++$stats['http'];
			}
			$h        = self::bare_host( parse_url( $abs, PHP_URL_HOST ) );
			$internal = ( $h === $bare );
			$row      = array( 'href' => self::cut( $abs, 400 ), 'text' => self::cut( $text, 120 ), 'rel' => implode( ' ', $flags ) );
			if ( $internal ) {
				++$stats['internal'];
				$k = strtok( $abs, '#' );
				if ( ! isset( $seen_int[ $k ] ) && count( $items['internal'] ) < 250 ) {
					$seen_int[ $k ]      = 1;
					$items['internal'][] = $row;
				}
			} else {
				++$stats['external'];
				$domains[ $h ] = ( $domains[ $h ] ?? 0 ) + 1;
				if ( ! isset( $seen_ext[ $abs ] ) && count( $items['external'] ) < 250 ) {
					$seen_ext[ $abs ]    = 1;
					$items['external'][] = $row;
				}
			}
		}
		arsort( $domains );
		$top = array();
		foreach ( array_slice( $domains, 0, 15, true ) as $d => $c ) {
			$top[] = array( 'domain' => $d, 'count' => $c );
		}
		$this->r['links'] = $stats + array(
			'unique_internal'  => count( $seen_int ),
			'unique_external'  => count( $seen_ext ),
			'external_domains' => count( $domains ),
			'top_domains'      => $top,
			'items'            => $items,
		);
	}

	private function images() {
		$stats  = array(
			'total'         => 0,
			'missing_alt'   => 0,
			'empty_alt'     => 0,
			'lazy'          => 0,
			'no_dimensions' => 0,
			'srcset'        => 0,
		);
		$fmt    = array();
		$list   = array();
		$modern = $this->q( '//picture/source[contains(@type,"webp") or contains(@type,"avif")]' )->length;

		foreach ( $this->q( '//body//img' ) as $img ) {
			++$stats['total'];
			$src = '';
			foreach ( array( 'src', 'data-src', 'data-lazy-src', 'data-original' ) as $attr ) {
				$v = trim( $img->getAttribute( $attr ) );
				if ( '' !== $v && 0 !== strpos( $v, 'data:image/gif' ) && 0 !== strpos( $v, 'data:image/svg' ) ) {
					$src = $v;
					break;
				}
			}
			if ( '' === $src && '' !== $img->getAttribute( 'srcset' ) ) {
				$src = trim( preg_split( '/[\s,]+/', trim( $img->getAttribute( 'srcset' ) ) )[0] );
			}
			if ( '' === $src ) {
				$src = trim( $img->getAttribute( 'src' ) );
			}
			$abs = ( '' !== $src && 0 !== strpos( $src, 'data:' ) ) ? self::resolve( $this->final_url, $src ) : $src;

			$has_alt = $img->hasAttribute( 'alt' );
			$alt     = self::clean( $img->getAttribute( 'alt' ) );
			if ( ! $has_alt ) {
				++$stats['missing_alt'];
			} elseif ( '' === $alt ) {
				++$stats['empty_alt'];
			}
			$lazy = 'lazy' === strtolower( $img->getAttribute( 'loading' ) ) || $img->hasAttribute( 'data-src' ) || $img->hasAttribute( 'data-lazy-src' ) || false !== stripos( $img->getAttribute( 'class' ), 'lazy' );
			if ( $lazy ) {
				++$stats['lazy'];
			}
			$w = $img->getAttribute( 'width' );
			$h = $img->getAttribute( 'height' );
			if ( '' === $w || '' === $h ) {
				++$stats['no_dimensions'];
			}
			if ( '' !== $img->getAttribute( 'srcset' ) ) {
				++$stats['srcset'];
			}
			if ( 0 === strpos( $abs, 'data:' ) ) {
				$ext = 'inline';
			} else {
				$path = strtolower( (string) parse_url( $abs, PHP_URL_PATH ) );
				$ext  = preg_match( '/\.(webp|avif|jpe?g|png|gif|svg|ico|bmp)$/', $path, $m ) ? str_replace( 'jpeg', 'jpg', $m[1] ) : 'other';
			}
			$fmt[ $ext ] = ( $fmt[ $ext ] ?? 0 ) + 1;
			if ( count( $list ) < 60 ) {
				$list[] = array(
					'src'     => preg_match( '#^https?://#i', $abs ) ? self::cut( $abs, 500 ) : '',
					'alt'     => self::cut( $alt, 160 ),
					'has_alt' => $has_alt,
					'w'       => $w,
					'h'       => $h,
					'lazy'    => $lazy,
					'fmt'     => $ext,
				);
			}
		}
		arsort( $fmt );
		$this->r['images'] = $stats + array(
			'formats'      => $fmt,
			'modern'       => ( $fmt['webp'] ?? 0 ) + ( $fmt['avif'] ?? 0 ) + $modern,
			'picture_srcs' => $modern,
			'list'         => $list,
		);
	}

	private function social() {
		$og = array();
		$tw = array();
		$fb = array();
		foreach ( $this->metas['property'] as $k => $v ) {
			if ( 0 === strpos( $k, 'og:' ) || 0 === strpos( $k, 'article:' ) || 0 === strpos( $k, 'product:' ) ) {
				$og[ $k ] = self::cut( $v[0], 600 );
			} elseif ( 0 === strpos( $k, 'fb:' ) ) {
				$fb[ $k ] = $v[0];
			} elseif ( 0 === strpos( $k, 'twitter:' ) ) {
				$tw[ $k ] = self::cut( $v[0], 600 );
			}
		}
		foreach ( $this->metas['name'] as $k => $v ) {
			if ( 0 === strpos( $k, 'twitter:' ) ) {
				$tw[ $k ] = self::cut( $v[0], 600 );
			} elseif ( 0 === strpos( $k, 'og:' ) && ! isset( $og[ $k ] ) ) {
				$og[ $k ] = self::cut( $v[0], 600 );
			}
		}
		foreach ( array( 'og:image', 'og:image:secure_url', 'twitter:image' ) as $k ) {
			if ( isset( $og[ $k ] ) ) {
				$og[ $k ] = self::resolve( $this->final_url, $og[ $k ] );
			}
			if ( isset( $tw[ $k ] ) ) {
				$tw[ $k ] = self::resolve( $this->final_url, $tw[ $k ] );
			}
		}
		$missing = array();
		foreach ( array( 'og:title', 'og:description', 'og:image', 'og:url', 'og:type' ) as $k ) {
			if ( empty( $og[ $k ] ) ) {
				$missing[] = $k;
			}
		}
		if ( empty( $tw['twitter:card'] ) ) {
			$missing[] = 'twitter:card';
		}
		$this->r['social'] = array(
			'og'      => $og,
			'twitter' => $tw,
			'fb'      => $fb,
			'missing' => $missing,
		);
	}

	private static function collect_types( $node, &$all, &$props, $depth = 0 ) {
		if ( $depth > 12 || ! is_array( $node ) ) {
			return;
		}
		if ( isset( $node['@type'] ) ) {
			foreach ( (array) $node['@type'] as $t ) {
				if ( is_string( $t ) ) {
					$t         = preg_replace( '#^https?://schema\.org/#i', '', $t );
					$all[ $t ] = ( $all[ $t ] ?? 0 ) + 1;
				}
			}
		}
		foreach ( array( 'datePublished', 'dateModified', 'author', 'sameAs', 'publisher', 'mainEntity', 'aggregateRating', 'review', 'offers', 'breadcrumb', 'speakable' ) as $p ) {
			if ( isset( $node[ $p ] ) && ! isset( $props[ $p ] ) ) {
				$v           = $node[ $p ];
				$props[ $p ] = is_scalar( $v ) ? self::cut( (string) $v, 80 ) : ( isset( $v['name'] ) && is_string( $v['name'] ) ? self::cut( $v['name'], 80 ) : 'present' );
			}
		}
		foreach ( $node as $v ) {
			if ( is_array( $v ) ) {
				self::collect_types( $v, $all, $props, $depth + 1 );
			}
		}
	}

	private function schema() {
		$blocks = array();
		$all    = array();
		$props  = array();
		foreach ( $this->q( '//script' ) as $s ) {
			if ( 'application/ld+json' !== strtolower( trim( $s->getAttribute( 'type' ) ) ) ) {
				continue;
			}
			$txt = trim( $s->textContent );
			$txt = preg_replace( '/^\s*(<!--|\/\/\s*<!\[CDATA\[)|(-->|\/\/\s*\]\]>)\s*$/', '', $txt );
			$data = json_decode( $txt, true );
			$ok   = JSON_ERROR_NONE === json_last_error();
			$err  = $ok ? '' : json_last_error_msg();
			$top  = array();
			if ( $ok && is_array( $data ) ) {
				$nodes = isset( $data['@graph'] ) ? $data['@graph'] : ( array_keys( $data ) === range( 0, count( $data ) - 1 ) ? $data : array( $data ) );
				foreach ( (array) $nodes as $n ) {
					if ( is_array( $n ) && isset( $n['@type'] ) ) {
						foreach ( (array) $n['@type'] as $t ) {
							if ( is_string( $t ) ) {
								$top[] = preg_replace( '#^https?://schema\.org/#i', '', $t );
							}
						}
					}
				}
				self::collect_types( $data, $all, $props );
			}
			$pretty   = $ok ? json_encode( $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) : $txt;
			$blocks[] = array(
				'types' => array_values( array_unique( $top ) ),
				'valid' => $ok,
				'error' => $err,
				'json'  => self::cut( (string) $pretty, 25000 ),
				'bytes' => strlen( $txt ),
			);
			if ( count( $blocks ) >= 20 ) {
				break;
			}
		}
		$micro = array();
		foreach ( $this->q( '//*[@itemtype]' ) as $n ) {
			foreach ( preg_split( '/\s+/', trim( $n->getAttribute( 'itemtype' ) ) ) as $t ) {
				$t = preg_replace( '#^https?://(www\.)?schema\.org/#i', '', $t );
				if ( '' !== $t ) {
					$micro[ $t ] = ( $micro[ $t ] ?? 0 ) + 1;
				}
			}
		}
		$rdfa = array();
		foreach ( $this->q( '//*[@typeof]' ) as $n ) {
			$t          = trim( $n->getAttribute( 'typeof' ) );
			$rdfa[ $t ] = ( $rdfa[ $t ] ?? 0 ) + 1;
		}
		arsort( $all );
		$this->r['schema'] = array(
			'jsonld'    => $blocks,
			'types'     => $all,
			'microdata' => $micro,
			'rdfa'      => array_slice( $rdfa, 0, 20, true ),
			'props'     => $props,
			'count'     => count( $blocks ) + count( $micro ) + count( $rdfa ),
			'invalid'   => count( array_filter( $blocks, function ( $b ) { return ! $b['valid']; } ) ),
		);
	}

	private function tags() {
		$h  = $this->raw;
		$hd = strtolower( implode( "\n", array_map( function ( $k, $v ) { return $k . ': ' . $v; }, array_keys( $this->headers ), $this->headers ) ) );

		$tracking = array();
		$add      = function ( $name, $cat, $ids = array() ) use ( &$tracking ) {
			$ids = array_values( array_unique( array_filter( (array) $ids ) ) );
			if ( isset( $tracking[ $name ] ) ) {
				$tracking[ $name ]['ids'] = array_values( array_unique( array_merge( $tracking[ $name ]['ids'], $ids ) ) );
			} else {
				$tracking[ $name ] = array( 'name' => $name, 'category' => $cat, 'ids' => $ids );
			}
		};
		$grab = function ( $re ) use ( $h ) {
			return preg_match_all( $re, $h, $m ) ? array_slice( array_unique( $m[1] ), 0, 8 ) : array();
		};

		$ga4 = $grab( '/(?:gtag\(\s*[\'"]config[\'"]\s*,\s*[\'"]|[?&](?:amp;)?id=|"measurementId"\s*:\s*")(G-[A-Z0-9]{4,14})/' );
		if ( $ga4 || preg_match( '/gtag\/js\?id=G-/', $h ) ) {
			$add( 'Google Analytics 4', 'Analytics', $ga4 );
		}
		$ua = $grab( '/[\'"](UA-\d{4,10}-\d{1,4})[\'"]/' );
		if ( $ua ) {
			$add( 'Universal Analytics (retired)', 'Analytics', $ua );
		}
		$gtm = $grab( '/(GTM-[A-Z0-9]{4,9})\b/' );
		if ( $gtm ) {
			$add( 'Google Tag Manager', 'Tag manager', $gtm );
		}
		$aw = $grab( '/[\'"=](AW-\d{6,12})/' );
		if ( $aw ) {
			$add( 'Google Ads', 'Advertising', $aw );
		}
		$dc = $grab( '/[\'"=](DC-\d{6,12})/' );
		if ( $dc ) {
			$add( 'Google Campaign Manager', 'Advertising', $dc );
		}
		$pub = $grab( '/(ca-pub-\d{10,20})/' );
		if ( $pub ) {
			$add( 'Google AdSense', 'Advertising', $pub );
		}
		if ( preg_match( '/connect\.facebook\.net\/[^"\']*fbevents\.js|fbq\(\s*[\'"]init/', $h ) ) {
			$add( 'Meta Pixel', 'Advertising', $grab( '/fbq\(\s*[\'"]init[\'"]\s*,\s*[\'"]?(\d{8,20})/' ) );
		}
		if ( preg_match( '/snap\.licdn\.com|_linkedin_partner_id/', $h ) ) {
			$add( 'LinkedIn Insight Tag', 'Advertising', $grab( '/_linkedin_partner_id\s*=\s*[\'"]?(\d+)/' ) );
		}
		if ( preg_match( '/analytics\.tiktok\.com|ttq\.load/', $h ) ) {
			$add( 'TikTok Pixel', 'Advertising', $grab( '/ttq\.load\(\s*[\'"]([A-Z0-9]+)/' ) );
		}
		if ( preg_match( '/bat\.bing\.com/', $h ) ) {
			$add( 'Microsoft Ads UET', 'Advertising', $grab( '/\bti\s*:\s*[\'"]?(\d{5,12})/' ) );
		}
		if ( preg_match( '/s\.pinimg\.com\/ct\/core\.js|pintrk\(/', $h ) ) {
			$add( 'Pinterest Tag', 'Advertising', $grab( '/pintrk\(\s*[\'"]load[\'"]\s*,\s*[\'"](\d+)/' ) );
		}
		if ( preg_match( '/static\.ads-twitter\.com|twq\(/', $h ) ) {
			$add( 'X (Twitter) Pixel', 'Advertising', $grab( '/twq\(\s*[\'"](?:init|config)[\'"]\s*,\s*[\'"]([a-z0-9]+)/i' ) );
		}
		if ( preg_match( '/sc-static\.net\/scevent|snaptr\(/', $h ) ) {
			$add( 'Snap Pixel', 'Advertising', $grab( '/snaptr\(\s*[\'"]init[\'"]\s*,\s*[\'"]([a-f0-9-]+)/' ) );
		}
		if ( preg_match( '/redditstatic\.com\/ads|rdt\(\s*[\'"]init/', $h ) ) {
			$add( 'Reddit Pixel', 'Advertising', $grab( '/rdt\(\s*[\'"]init[\'"]\s*,\s*[\'"]([a-z0-9_]+)/' ) );
		}
		if ( preg_match( '/static\.hotjar\.com|hotjar/i', $h ) ) {
			$add( 'Hotjar', 'Behavior', $grab( '/hjid\s*:\s*(\d+)/' ) );
		}
		if ( preg_match( '/clarity\.ms\/tag|[\'"]clarity[\'"]\s*,\s*[\'"]script[\'"]/', $h ) ) {
			$add( 'Microsoft Clarity', 'Behavior', array_merge( $grab( '/clarity\.ms\/tag\/([a-z0-9]+)/' ), $grab( '/[\'"]clarity[\'"]\s*,\s*[\'"]script[\'"]\s*,\s*[\'"]([a-z0-9]+)/' ) ) );
		}
		if ( preg_match( '/plausible\.io\/js/', $h ) ) {
			$add( 'Plausible', 'Analytics', $grab( '/data-domain=[\'"]([^\'"]+)/' ) );
		}
		if ( preg_match( '/cdn\.usefathom\.com/', $h ) ) {
			$add( 'Fathom', 'Analytics', $grab( '/data-site=[\'"]([A-Z0-9]+)/' ) );
		}
		if ( preg_match( '/_paq\.push|matomo\.js|piwik\.js/', $h ) ) {
			$add( 'Matomo', 'Analytics', $grab( '/setSiteId[\'"]\s*,\s*[\'"]?(\d+)/' ) );
		}
		if ( preg_match( '/static\.cloudflareinsights\.com/', $h ) ) {
			$add( 'Cloudflare Web Analytics', 'Analytics' );
		}
		if ( preg_match( '/cdn\.segment\.com|analytics\.load\(/', $h ) ) {
			$add( 'Segment', 'Analytics', $grab( '/analytics\.load\(\s*[\'"]([A-Za-z0-9]+)/' ) );
		}
		if ( preg_match( '/cdn\.mxpnl\.com|mixpanel\.init/', $h ) ) {
			$add( 'Mixpanel', 'Analytics' );
		}
		if ( preg_match( '/heapanalytics\.com|heap\.load/', $h ) ) {
			$add( 'Heap', 'Analytics' );
		}
		if ( preg_match( '/js\.hs-scripts\.com\/(\d+)|js\.hs-analytics\.net/', $h ) ) {
			$add( 'HubSpot', 'Marketing', $grab( '/js\.hs-scripts\.com\/(\d+)/' ) );
		}
		if ( preg_match( '/static\.klaviyo\.com/', $h ) ) {
			$add( 'Klaviyo', 'Marketing', $grab( '/company_id=([A-Za-z0-9]+)/' ) );
		}
		if ( preg_match( '/chimpstatic\.com|list-manage\.com/', $h ) ) {
			$add( 'Mailchimp', 'Marketing' );
		}
		if ( preg_match( '/widget\.intercom\.io|intercomSettings/', $h ) ) {
			$add( 'Intercom', 'Chat' );
		}
		if ( preg_match( '/client\.crisp\.chat/', $h ) ) {
			$add( 'Crisp', 'Chat' );
		}
		if ( preg_match( '/embed\.tawk\.to/', $h ) ) {
			$add( 'Tawk.to', 'Chat' );
		}
		if ( preg_match( '/js\.driftt\.com/', $h ) ) {
			$add( 'Drift', 'Chat' );
		}
		if ( preg_match( '/cookiebot\.com|consent\.cookiebot/', $h ) ) {
			$add( 'Cookiebot', 'Consent' );
		}
		if ( preg_match( '/cdn\.cookielaw\.org|onetrust/i', $h ) ) {
			$add( 'OneTrust', 'Consent' );
		}
		if ( preg_match( '/cookieyes\.com/', $h ) ) {
			$add( 'CookieYes', 'Consent' );
		}
		if ( preg_match( '/googletagmanager\.com\/gtag\/js|gtag\(/', $h ) && ! isset( $tracking['Google Analytics 4'] ) && ! isset( $tracking['Google Ads'] ) ) {
			$add( 'Google tag (gtag.js)', 'Tag manager', $grab( '/gtag\/js\?id=([A-Z]{1,3}-[A-Z0-9]+)/' ) );
		}

		$tech = array();
		$t    = function ( $name, $cat, $ver = '' ) use ( &$tech ) {
			$tech[ $name ] = array( 'name' => $name, 'category' => $cat, 'version' => $ver );
		};
		$gen = strtolower( $this->r['head']['generator'] ?? '' );
		if ( preg_match( '/wp-content|wp-includes/', $h ) || false !== strpos( $gen, 'wordpress' ) ) {
			$t( 'WordPress', 'CMS', preg_match( '/wordpress\s*([\d.]+)/i', $gen, $m ) ? $m[1] : '' );
		}
		if ( preg_match( '/cdn\.shopify\.com|Shopify\.theme/', $h ) ) {
			$t( 'Shopify', 'CMS' );
		}
		if ( preg_match( '/static\.wixstatic\.com|wix\.com/', $h ) && false !== strpos( $gen, 'wix' ) || preg_match( '/static\.parastorage\.com/', $h ) ) {
			$t( 'Wix', 'CMS' );
		}
		if ( preg_match( '/static1\.squarespace\.com|squarespace/i', $h ) && preg_match( '/squarespace/i', $gen . $h ) ) {
			$t( 'Squarespace', 'CMS' );
		}
		if ( preg_match( '/data-wf-site|webflow\.js|assets\.website-files\.com/', $h ) ) {
			$t( 'Webflow', 'CMS' );
		}
		if ( false !== strpos( $gen, 'ghost' ) ) {
			$t( 'Ghost', 'CMS' );
		}
		if ( false !== strpos( $gen, 'drupal' ) || preg_match( '/drupal-settings-json|\/sites\/default\/files/', $h ) ) {
			$t( 'Drupal', 'CMS' );
		}
		if ( false !== strpos( $gen, 'joomla' ) ) {
			$t( 'Joomla', 'CMS' );
		}
		if ( preg_match( '/hs-sites\.com|hubspot-cms|hs_cos_wrapper/', $h ) ) {
			$t( 'HubSpot CMS', 'CMS' );
		}
		if ( preg_match( '/__NEXT_DATA__|\/_next\/static/', $h ) ) {
			$t( 'Next.js', 'Framework' );
		}
		if ( preg_match( '/__NUXT__|\/_nuxt\//', $h ) ) {
			$t( 'Nuxt', 'Framework' );
		}
		if ( preg_match( '/___gatsby|gatsby-/', $h ) ) {
			$t( 'Gatsby', 'Framework' );
		}
		if ( preg_match( '/astro-island|\/_astro\//', $h ) ) {
			$t( 'Astro', 'Framework' );
		}
		if ( preg_match( '/ng-version=/', $h ) ) {
			$t( 'Angular', 'Framework' );
		}
		if ( preg_match( '/data-reactroot|react-dom|__REACT/', $h ) ) {
			$t( 'React', 'JS library' );
		}
		if ( preg_match( '/data-v-[a-f0-9]{6,}|vue(\.min)?\.js|__VUE/', $h ) ) {
			$t( 'Vue.js', 'JS library' );
		}
		if ( preg_match( '/svelte-[a-z0-9]{5,}/', $h ) ) {
			$t( 'Svelte', 'JS library' );
		}
		if ( preg_match( '/jquery[.-]?([\d.]*)(\.min)?\.js/i', $h, $m ) ) {
			$t( 'jQuery', 'JS library', rtrim( $m[1], '.' ) );
		}
		if ( preg_match( '/bootstrap(\.min)?\.(css|js)/', $h ) ) {
			$t( 'Bootstrap', 'UI framework' );
		}
		if ( preg_match( '#/plugins/elementor/|data-elementor-type="|class="[^"]*elementor-section#', $h ) ) {
			$t( 'Elementor', 'Page builder' );
		}
		if ( preg_match( '/et_pb_|divi/i', $h ) && preg_match( '/et_pb_/', $h ) ) {
			$t( 'Divi', 'Page builder' );
		}
		if ( preg_match( '/dslc-|live-composer/', $h ) ) {
			$t( 'Live Composer', 'Page builder' );
		}
		if ( preg_match( '/wp-block-/', $h ) ) {
			$t( 'Gutenberg blocks', 'Page builder' );
		}
		if ( preg_match( '/woocommerce/', $h ) ) {
			$t( 'WooCommerce', 'Ecommerce' );
		}
		if ( preg_match( '/This site is optimized with the Yoast|yoast-schema-graph/', $h ) ) {
			$t( 'Yoast SEO', 'SEO plugin', preg_match( '/Yoast SEO( Premium)? plugin v([\d.]+)/', $h, $m ) ? $m[2] : '' );
		}
		if ( preg_match( '/rank-math|Rank Math/', $h ) ) {
			$t( 'Rank Math', 'SEO plugin' );
		}
		if ( preg_match( '/All in One SEO|aioseo/', $h ) ) {
			$t( 'All in One SEO', 'SEO plugin' );
		}
		if ( preg_match( '/SEOPress/', $h ) ) {
			$t( 'SEOPress', 'SEO plugin' );
		}
		if ( preg_match( '/slim-seo|Slim SEO/', $h ) ) {
			$t( 'Slim SEO', 'SEO plugin' );
		}
		if ( preg_match( '/The SEO Framework/', $h ) ) {
			$t( 'The SEO Framework', 'SEO plugin' );
		}
		if ( preg_match( '/WP Rocket/', $h ) ) {
			$t( 'WP Rocket', 'Caching' );
		}
		if ( preg_match( '/litespeed/', $h . $hd ) ) {
			$t( 'LiteSpeed', 'Server / caching' );
		}
		if ( preg_match( '/W3 Total Cache/', $h ) ) {
			$t( 'W3 Total Cache', 'Caching' );
		}
		if ( preg_match( '/autoptimize/', $h ) ) {
			$t( 'Autoptimize', 'Caching' );
		}
		if ( preg_match( '/wp-super-cache|WP-Super-Cache/', $h ) ) {
			$t( 'WP Super Cache', 'Caching' );
		}
		if ( false !== strpos( $hd, 'cf-ray' ) || false !== strpos( $hd, 'server: cloudflare' ) ) {
			$t( 'Cloudflare', 'CDN' );
		}
		if ( false !== strpos( $hd, 'x-vercel' ) ) {
			$t( 'Vercel', 'Hosting' );
		}
		if ( false !== strpos( $hd, 'x-nf-request-id' ) || false !== strpos( $hd, 'server: netlify' ) ) {
			$t( 'Netlify', 'Hosting' );
		}
		if ( false !== strpos( $hd, 'x-served-by: cache' ) || false !== strpos( $hd, 'fastly' ) ) {
			$t( 'Fastly', 'CDN' );
		}
		if ( false !== strpos( $hd, 'akamai' ) ) {
			$t( 'Akamai', 'CDN' );
		}
		if ( false !== strpos( $hd, 'x-amz-cf' ) || false !== strpos( $hd, 'cloudfront' ) ) {
			$t( 'Amazon CloudFront', 'CDN' );
		}
		if ( false !== strpos( $hd, 'x-kinsta' ) ) {
			$t( 'Kinsta', 'Hosting' );
		}
		if ( false !== strpos( $hd, 'wpe-backend' ) || false !== strpos( $hd, 'x-wpe' ) ) {
			$t( 'WP Engine', 'Hosting' );
		}
		if ( false !== strpos( $hd, 'x-github-request-id' ) ) {
			$t( 'GitHub Pages', 'Hosting' );
		}
		$server = strtolower( $this->headers['server'] ?? '' );
		if ( false !== strpos( $server, 'nginx' ) ) {
			$t( 'Nginx', 'Web server' );
		} elseif ( false !== strpos( $server, 'apache' ) ) {
			$t( 'Apache', 'Web server' );
		} elseif ( false !== strpos( $server, 'microsoft-iis' ) ) {
			$t( 'Microsoft IIS', 'Web server' );
		}
		if ( ! empty( $this->headers['x-powered-by'] ) ) {
			$t( self::cut( $this->headers['x-powered-by'], 40 ), 'Powered by' );
		}
		if ( preg_match( '/fonts\.googleapis\.com|fonts\.gstatic\.com/', $h ) ) {
			$t( 'Google Fonts', 'Fonts' );
		}
		if ( preg_match( '/use\.typekit\.net/', $h ) ) {
			$t( 'Adobe Fonts', 'Fonts' );
		}
		if ( preg_match( '/font-?awesome/i', $h ) ) {
			$t( 'Font Awesome', 'Fonts' );
		}
		if ( preg_match( '/google\.com\/recaptcha|grecaptcha/', $h ) ) {
			$t( 'reCAPTCHA', 'Security' );
		}
		if ( preg_match( '/challenges\.cloudflare\.com\/turnstile/', $h ) ) {
			$t( 'Cloudflare Turnstile', 'Security' );
		}
		if ( preg_match( '/js\.stripe\.com/', $h ) ) {
			$t( 'Stripe', 'Payments' );
		}
		if ( preg_match( '/paypal\.com\/sdk/', $h ) ) {
			$t( 'PayPal', 'Payments' );
		}
		if ( preg_match( '/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com/', $h ) ) {
			$t( 'Public JS CDN', 'CDN' );
		}

		$this->r['tags'] = array(
			'tracking' => array_values( $tracking ),
			'tech'     => array_values( $tech ),
		);
	}

	private function resources() {
		$scripts   = 0;
		$ext       = 0;
		$async     = 0;
		$blocking  = array();
		$inline    = 0;
		$inline_b  = 0;
		$third     = array();
		$bare      = self::bare_host( $this->host );
		foreach ( $this->q( '//script' ) as $s ) {
			$type = strtolower( trim( $s->getAttribute( 'type' ) ) );
			if ( '' !== $type && ! in_array( $type, array( 'text/javascript', 'module', 'application/javascript' ), true ) ) {
				continue;
			}
			$src = trim( $s->getAttribute( 'src' ) );
			if ( '' === $src ) {
				++$inline;
				$inline_b += strlen( $s->textContent );
				continue;
			}
			++$scripts;
			$abs = self::resolve( $this->final_url, $src );
			$h   = self::bare_host( parse_url( $abs, PHP_URL_HOST ) );
			if ( $h && $h !== $bare ) {
				++$ext;
				$third[ $h ] = ( $third[ $h ] ?? 0 ) + 1;
			}
			$is_async = $s->hasAttribute( 'async' ) || $s->hasAttribute( 'defer' ) || 'module' === $type;
			if ( $is_async ) {
				++$async;
			} elseif ( $s->parentNode && 'head' === strtolower( $s->parentNode->nodeName ) && count( $blocking ) < 40 ) {
				$blocking[] = self::cut( $abs, 200 );
			}
		}
		$css = array();
		foreach ( $this->links_with( 'stylesheet' ) as $l ) {
			$css[] = self::cut( self::resolve( $this->final_url, $l['href'] ), 200 );
		}
		$inline_css = 0;
		foreach ( $this->q( '//style' ) as $st ) {
			$inline_css += strlen( $st->textContent );
		}
		$mixed = array();
		if ( $this->r['url']['https'] ) {
			foreach ( $this->q( '//img[@src]|//script[@src]|//iframe[@src]|//source[@src]|//video[@src]|//audio[@src]|//link[@href][contains(@rel,"stylesheet")]' ) as $n ) {
				$u = $n->hasAttribute( 'src' ) ? $n->getAttribute( 'src' ) : $n->getAttribute( 'href' );
				if ( 0 === stripos( trim( $u ), 'http://' ) ) {
					$mixed[] = self::cut( trim( $u ), 200 );
					if ( count( $mixed ) >= 25 ) {
						break;
					}
				}
			}
		}
		arsort( $third );
		$this->r['resources'] = array(
			'scripts'        => $scripts,
			'scripts_ext'    => $ext,
			'scripts_async'  => $async,
			'blocking'       => $blocking,
			'inline_scripts' => $inline,
			'inline_js_kb'   => round( $inline_b / 1024, 1 ),
			'stylesheets'    => count( $css ),
			'css'            => array_slice( $css, 0, 40 ),
			'blocking_css'   => count( array_filter( $this->links_with( 'stylesheet' ), function ( $l ) { return $l['in_head']; } ) ),
			'inline_css_kb'  => round( $inline_css / 1024, 1 ),
			'preload'        => count( $this->links_with( 'preload' ) ),
			'preconnect'     => count( $this->links_with( 'preconnect' ) ),
			'dns_prefetch'   => count( $this->links_with( 'dns-prefetch' ) ),
			'dom_nodes'      => $this->q( '//*' )->length,
			'third_parties'  => array_slice( $third, 0, 20, true ),
			'mixed'          => $mixed,
		);
	}

	private function security() {
		$h = $this->headers;
		$this->r['security'] = array(
			'https'       => $this->r['url']['https'],
			'ssl_ok'      => $this->r['fetch']['ssl_ok'],
			'hsts'        => $h['strict-transport-security'] ?? '',
			'csp'         => isset( $h['content-security-policy'] ) ? self::cut( $h['content-security-policy'], 400 ) : '',
			'xfo'         => $h['x-frame-options'] ?? '',
			'xcto'        => $h['x-content-type-options'] ?? '',
			'referrer'    => $h['referrer-policy'] ?? '',
			'permissions' => isset( $h['permissions-policy'] ) ? self::cut( $h['permissions-policy'], 300 ) : '',
			'coop'        => $h['cross-origin-opener-policy'] ?? '',
			'cache'       => $h['cache-control'] ?? '',
			'x_robots'    => $h['x-robots-tag'] ?? '',
		);
	}

	/* ---------------- robots.txt ---------------- */

	public static function parse_robots( $txt ) {
		$groups   = array();
		$sitemaps = array();
		$last_ua  = false;
		foreach ( preg_split( '/\r\n|\r|\n/', (string) $txt ) as $line ) {
			$line = trim( preg_replace( '/#.*$/', '', $line ) );
			if ( '' === $line || false === strpos( $line, ':' ) ) {
				continue;
			}
			list( $k, $v ) = array_map( 'trim', explode( ':', $line, 2 ) );
			$k             = strtolower( $k );
			if ( 'user-agent' === $k ) {
				if ( ! $last_ua ) {
					$groups[] = array( 'agents' => array(), 'rules' => array() );
				}
				$groups[ count( $groups ) - 1 ]['agents'][] = strtolower( $v );
				$last_ua                                     = true;
			} elseif ( 'allow' === $k || 'disallow' === $k ) {
				$last_ua = false;
				if ( $groups ) {
					$groups[ count( $groups ) - 1 ]['rules'][] = array( 'type' => $k, 'path' => $v );
				}
			} elseif ( 'sitemap' === $k ) {
				$sitemaps[] = $v;
			} else {
				$last_ua = false;
			}
		}
		return array( 'groups' => $groups, 'sitemaps' => $sitemaps );
	}

	public static function robots_allowed( $parsed, $bot, $path ) {
		$bot     = strtolower( $bot );
		$best    = -1;
		$matched = array();
		foreach ( $parsed['groups'] as $g ) {
			foreach ( $g['agents'] as $a ) {
				if ( '*' !== $a && '' !== $a && 0 === strpos( $bot, $a ) ) {
					$len = strlen( $a );
					if ( $len > $best ) {
						$best    = $len;
						$matched = array( $g );
					} elseif ( $len === $best ) {
						$matched[] = $g;
					}
				}
			}
		}
		$agent = $best >= 0 ? $bot : '*';
		if ( $best < 0 ) {
			foreach ( $parsed['groups'] as $g ) {
				if ( in_array( '*', $g['agents'], true ) ) {
					$matched[] = $g;
				}
			}
		}
		$rule    = null;
		$rule_ln = -1;
		foreach ( $matched as $g ) {
			foreach ( $g['rules'] as $r ) {
				if ( '' === $r['path'] ) {
					continue;
				}
				$pat = preg_quote( $r['path'], '#' );
				$pat = str_replace( '\*', '.*', $pat );
				if ( '\$' === substr( $pat, -2 ) ) {
					$pat = substr( $pat, 0, -2 ) . '$';
				}
				if ( preg_match( '#^' . $pat . '#', $path ) ) {
					$len = strlen( $r['path'] );
					if ( $len > $rule_ln || ( $len === $rule_ln && 'allow' === $r['type'] ) ) {
						$rule_ln = $len;
						$rule    = $r;
					}
				}
			}
		}
		return array(
			'allowed' => ! $rule || 'allow' === $rule['type'],
			'rule'    => $rule ? ucfirst( $rule['type'] ) . ': ' . $rule['path'] : '',
			'agent'   => $matched ? $agent : 'none',
		);
	}

	private function robots() {
		$url  = $this->origin . '/robots.txt';
		$res  = $this->fetch_follow( $url, 8, 512 * 1024 );
		$code = $res['ok'] ? (int) $res['code'] : 0;
		$body = $res['ok'] ? (string) $res['body'] : '';
		$p    = parse_url( $this->final_url );
		$path = ( $p['path'] ?? '/' ) . ( isset( $p['query'] ) ? '?' . $p['query'] : '' );

		$found = 200 === $code && '' !== trim( $body ) && ! preg_match( '/^\s*</', $body );
		$out   = array(
			'url'      => $url,
			'status'   => $code,
			'found'    => $found,
			'bytes'    => strlen( $body ),
			'raw'      => $found ? self::cut( $body, 12000 ) : '',
			'sitemaps' => array(),
			'google'   => array( 'allowed' => true, 'rule' => '', 'agent' => '' ),
			'all'      => array( 'allowed' => true, 'rule' => '', 'agent' => '' ),
			'ai'       => array(),
			'note'     => '',
		);
		$parsed = array( 'groups' => array(), 'sitemaps' => array() );
		if ( $found ) {
			$parsed          = self::parse_robots( $body );
			$out['sitemaps'] = array_slice( array_values( array_unique( $parsed['sitemaps'] ) ), 0, 20 );
			$out['google']   = self::robots_allowed( $parsed, 'googlebot', $path );
			$out['bing']     = self::robots_allowed( $parsed, 'bingbot', $path );
			$out['all']      = self::robots_allowed( $parsed, '*', $path );
		} elseif ( $code >= 500 ) {
			$out['note']              = 'robots.txt returned a server error. Google treats that as "disallow everything" until it recovers.';
			$out['google']['allowed'] = false;
			$out['google']['rule']    = 'robots.txt ' . $code;
		} elseif ( $code >= 400 ) {
			$out['note'] = 'No robots.txt (HTTP ' . $code . '). Crawlers treat that as permission to crawl everything.';
		}

		$bots = array(
			array( 'GPTBot', 'OpenAI', 'Model training' ),
			array( 'OAI-SearchBot', 'OpenAI', 'ChatGPT search results' ),
			array( 'ChatGPT-User', 'OpenAI', 'Live fetches for ChatGPT users' ),
			array( 'ClaudeBot', 'Anthropic', 'Model training' ),
			array( 'Claude-SearchBot', 'Anthropic', 'Claude search results' ),
			array( 'Claude-User', 'Anthropic', 'Live fetches for Claude users' ),
			array( 'PerplexityBot', 'Perplexity', 'Perplexity search index' ),
			array( 'Google-Extended', 'Google', 'Gemini training and grounding' ),
			array( 'Applebot-Extended', 'Apple', 'Apple Intelligence training' ),
			array( 'meta-externalagent', 'Meta', 'Meta AI training' ),
			array( 'CCBot', 'Common Crawl', 'Open dataset used by many LLMs' ),
			array( 'Bytespider', 'ByteDance', 'Doubao / TikTok AI' ),
			array( 'Amazonbot', 'Amazon', 'Alexa and Rufus answers' ),
			array( 'DuckAssistBot', 'DuckDuckGo', 'DuckAssist answers' ),
		);
		foreach ( $bots as $b ) {
			$res_b       = $found ? self::robots_allowed( $parsed, $b[0], $path ) : array( 'allowed' => $code < 500, 'rule' => '', 'agent' => '' );
			$out['ai'][] = array(
				'bot'      => $b[0],
				'owner'    => $b[1],
				'purpose'  => $b[2],
				'allowed'  => $res_b['allowed'],
				'rule'     => $res_b['rule'],
				'explicit' => $found && $res_b['agent'] === strtolower( $b[0] ),
			);
		}
		$this->r['robots'] = $out;
	}

	private function sitemap() {
		$cands = array();
		foreach ( $this->r['robots']['sitemaps'] as $s ) {
			if ( self::bare_host( parse_url( $s, PHP_URL_HOST ) ) === self::bare_host( $this->host ) ) {
				$cands[] = $s;
			}
		}
		$cands  = array_slice( $cands, 0, 2 );
		$cands  = array_merge( $cands, array( $this->origin . '/sitemap.xml', $this->origin . '/sitemap_index.xml', $this->origin . '/wp-sitemap.xml' ) );
		$cands  = array_slice( array_values( array_unique( $cands ) ), 0, 4 );
		$out    = array( 'found' => false, 'url' => '', 'type' => '', 'count' => 0, 'in_sitemap' => null, 'children' => array() );
		$target = rtrim( preg_replace( '/#.*$/', '', $this->final_url ), '/' );
		$tries  = 0;
		foreach ( $cands as $c ) {
			if ( ++$tries > 3 ) {
				break;
			}
			$res = $this->fetch_follow( $c, 8, 3 * 1024 * 1024 );
			if ( ! $res['ok'] ) {
				continue;
			}
			$c = $res['url'];
			$b = (string) $res['body'];
			if ( 200 !== (int) $res['code'] || ( false === stripos( $b, '<urlset' ) && false === stripos( $b, '<sitemapindex' ) ) ) {
				continue;
			}
			$out['found'] = true;
			$out['url']   = $c;
			$out['type']  = false !== stripos( $b, '<sitemapindex' ) ? 'index' : 'urlset';
			$out['count'] = substr_count( strtolower( $b ), '<loc>' );
			if ( 'urlset' === $out['type'] ) {
				$out['in_sitemap'] = ( false !== strpos( $b, '<loc>' . $target . '</loc>' ) || false !== strpos( $b, '<loc>' . $target . '/</loc>' ) || false !== strpos( $b, htmlspecialchars( $target, ENT_XML1 ) ) );
			} else {
				preg_match_all( '#<loc>\s*([^<\s]+)\s*</loc>#i', $b, $m );
				$out['children'] = array_slice( $m[1], 0, 40 );
			}
			break;
		}
		$this->r['sitemap'] = $out;
	}

	private function llms() {
		$url = $this->origin . '/llms.txt';
		$res = $this->fetch_follow( $url, 6, 256 * 1024 );
		$ok  = $res['ok'] && 200 === (int) $res['code'] && '' !== trim( (string) $res['body'] ) && ! preg_match( '/^\s*</', (string) $res['body'] );
		$this->r['llms'] = array(
			'url'     => $url,
			'found'   => $ok,
			'status'  => $res['ok'] ? (int) $res['code'] : 0,
			'bytes'   => $ok ? strlen( $res['body'] ) : 0,
			'preview' => $ok ? self::cut( (string) $res['body'], 1500 ) : '',
		);
	}

	private function indexability() {
		$reasons = array();
		$status  = $this->r['fetch']['status'];
		if ( $status < 200 || $status >= 300 ) {
			$reasons[] = 'Returns HTTP ' . $status;
		}
		$robots = strtolower( $this->r['head']['robots'] . ',' . $this->r['head']['googlebot'] );
		if ( preg_match( '/noindex|\bnone\b/', $robots ) ) {
			$reasons[] = 'Meta robots says noindex';
		}
		$xr = strtolower( $this->r['security']['x_robots'] );
		if ( preg_match( '/noindex|\bnone\b/', $xr ) ) {
			$reasons[] = 'X-Robots-Tag header says noindex';
		}
		if ( ! $this->r['robots']['google']['allowed'] ) {
			$reasons[] = 'robots.txt blocks Googlebot (' . $this->r['robots']['google']['rule'] . ')';
		}
		if ( 'other' === $this->r['head']['canonical']['state'] ) {
			$reasons[] = 'Canonical points to a different URL';
		}
		if ( ! $this->r['fetch']['is_html'] ) {
			$reasons[] = 'Response is not HTML';
		}
		$hard = array_filter(
			$reasons,
			function ( $x ) {
				return 0 !== strpos( $x, 'Canonical' );
			}
		);
		$this->r['indexability'] = array(
			'indexable' => empty( $hard ),
			'canonicalized' => 'other' === $this->r['head']['canonical']['state'],
			'reasons'   => $reasons,
			'nofollow'  => (bool) preg_match( '/nofollow|\bnone\b/', $robots . ',' . $xr ),
			'nosnippet' => (bool) preg_match( '/nosnippet|max-snippet:\s*0/', $robots . ',' . $xr ),
			'noarchive' => (bool) preg_match( '/noarchive/', $robots . ',' . $xr ),
			'noimageindex' => (bool) preg_match( '/noimageindex/', $robots . ',' . $xr ),
		);
	}

	private function geo() {
		$ai      = $this->r['robots']['ai'];
		$key     = array( 'GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended' );
		$blocked = array();
		foreach ( $ai as $b ) {
			if ( ! $b['allowed'] ) {
				$blocked[] = $b['bot'];
			}
		}
		$props    = $this->r['schema']['props'];
		$og       = $this->r['social']['og'];
		$date_pub = $props['datePublished'] ?? ( $og['article:published_time'] ?? ( $this->r['content']['time_tags'][0] ?? '' ) );
		$date_mod = $props['dateModified'] ?? ( $og['article:modified_time'] ?? ( $og['og:updated_time'] ?? '' ) );
		$author   = $props['author'] ?? ( $this->r['head']['author'] ?: ( $og['article:author'] ?? '' ) );
		$types    = array_keys( $this->r['schema']['types'] );
		$this->r['geo'] = array(
			'blocked'        => $blocked,
			'key_blocked'    => array_values( array_intersect( $key, $blocked ) ),
			'llms'           => $this->r['llms']['found'],
			'ssr_words'      => $this->r['content']['words'],
			'date_published' => is_string( $date_pub ) ? $date_pub : '',
			'date_modified'  => is_string( $date_mod ) ? $date_mod : '',
			'author'         => is_string( $author ) ? $author : 'present',
			'faq'            => (bool) array_intersect( $types, array( 'FAQPage', 'QAPage' ) ),
			'question_heads' => $this->r['headings']['questions'],
			'lists_tables'   => $this->r['content']['lists'] + $this->r['content']['tables'],
			'entity'         => (bool) array_intersect( $types, array( 'Organization', 'Person', 'LocalBusiness', 'Corporation', 'ProfessionalService' ) ),
			'same_as'        => isset( $props['sameAs'] ),
		);
	}

	/* ================================================================== */
	/* Scoring                                                             */
	/* ================================================================== */

	private function check( $cat, $pass, $sev, $weight, $title, $detail = '', $fix = '' ) {
		if ( null === $pass ) {
			return;
		}
		$this->checks[] = array(
			'cat'    => $cat,
			'pass'   => (bool) $pass,
			'sev'    => $pass ? 'pass' : $sev,
			'weight' => $weight,
			'title'  => $title,
			'detail' => $detail,
			'fix'    => $pass ? '' : $fix,
		);
	}

	private function score() {
		$r  = $this->r;
		$h  = $r['head'];
		$st = $r['fetch']['status'];

		/* Indexability */
		$this->check( 'indexability', $st >= 200 && $st < 300, 'critical', 10, $st >= 200 && $st < 300 ? 'Page returns ' . $st . ' OK' : 'Page returns HTTP ' . $st, 'Search engines only index pages that answer 200.', 'Fix the server response or point links at the live URL.' );
		$this->check( 'indexability', ! $r['fetch']['loop'], 'critical', 6, $r['fetch']['loop'] ? 'Redirect loop or chain longer than 10 hops' : 'No redirect loop', '', 'Break the loop so the URL resolves to a single 200 page.' );
		if ( $r['fetch']['redirects'] > 0 ) {
			$this->check( 'indexability', $r['fetch']['redirects'] < 2, 'warning', 3, $r['fetch']['redirects'] . ' redirect hop' . ( $r['fetch']['redirects'] > 1 ? 's' : '' ) . ' before the final page', 'Each hop adds latency and leaks a little crawl budget.', 'Link straight to the final URL and collapse chains to a single 301.' );
		}
		$noindex = (bool) array_filter( $r['indexability']['reasons'], function ( $x ) { return false !== stripos( $x, 'noindex' ); } );
		$this->check( 'indexability', ! $noindex, 'critical', 10, $noindex ? 'Page is set to noindex' : 'No noindex directive', $noindex ? 'Google will drop this page from results.' : '', 'Remove noindex from the meta robots tag or X-Robots-Tag header if this page should rank.' );
		$this->check( 'indexability', $r['robots']['google']['allowed'], 'critical', 10, $r['robots']['google']['allowed'] ? 'Googlebot is allowed by robots.txt' : 'robots.txt blocks Googlebot from this URL', $r['robots']['google']['rule'], 'Remove or narrow the Disallow rule so Googlebot can crawl this path.' );
		$this->check( 'indexability', '' !== $h['canonical']['href'], 'warning', 4, '' !== $h['canonical']['href'] ? 'Canonical tag present' : 'No canonical tag', '', 'Add <link rel="canonical" href="(final URL)"> to the head.' );
		if ( '' !== $h['canonical']['href'] ) {
			$this->check( 'indexability', 'other' !== $h['canonical']['state'], 'warning', 5, 'other' === $h['canonical']['state'] ? 'Canonical points to a different URL' : 'Canonical is self-referencing', 'other' === $h['canonical']['state'] ? $h['canonical']['href'] : '', 'If this page should rank on its own, point the canonical at itself.' );
			$this->check( 'indexability', $h['canonical']['count'] <= 1, 'warning', 3, $h['canonical']['count'] > 1 ? $h['canonical']['count'] . ' canonical tags found' : 'Single canonical tag', '', 'Keep exactly one canonical. Multiple tags make Google ignore all of them.' );
			$this->check( 'indexability', ! $h['canonical']['relative'], 'notice', 1, $h['canonical']['relative'] ? 'Canonical uses a relative URL' : 'Canonical uses an absolute URL', '', 'Use a full absolute URL including https:// in the canonical.' );
		}
		$this->check( 'indexability', $r['robots']['found'] || $r['robots']['status'] === 404, 'notice', 1, $r['robots']['found'] ? 'robots.txt found' : 'robots.txt missing or unreadable', '', 'Publish a robots.txt that lists your XML sitemap.' );
		$this->check( 'indexability', $r['sitemap']['found'], 'warning', 3, $r['sitemap']['found'] ? 'XML sitemap found' : 'No XML sitemap found', $r['sitemap']['url'], 'Publish an XML sitemap and reference it in robots.txt.' );
		if ( null !== $r['sitemap']['in_sitemap'] ) {
			$this->check( 'indexability', $r['sitemap']['in_sitemap'], 'notice', 2, $r['sitemap']['in_sitemap'] ? 'URL is listed in the sitemap' : 'URL not found in the sitemap', '', 'Add this URL to your XML sitemap so crawlers find it faster.' );
		}

		/* On-page */
		$tl = $h['title']['length'];
		$this->check( 'onpage', $tl > 0, 'critical', 10, $tl ? 'Title tag present' : 'Missing title tag', '', 'Add a unique, descriptive <title> with your main keyword near the front.' );
		if ( $tl ) {
			$this->check( 'onpage', $tl >= 30 && $h['title']['px'] <= 580, 'warning', 4, ( $tl < 30 ? 'Title is short (' . $tl . ' chars)' : ( $h['title']['px'] > 580 ? 'Title likely truncated (~' . $h['title']['px'] . 'px)' : 'Title length is ideal (' . $tl . ' chars)' ) ), '', $tl < 30 ? 'Expand the title to 50 to 60 characters with a keyword and a reason to click.' : 'Trim the title under about 580px (roughly 60 characters) so Google shows it in full.' );
			$this->check( 'onpage', $h['title']['count'] <= 1, 'warning', 2, $h['title']['count'] > 1 ? 'Multiple title tags' : 'Single title tag', '', 'Remove duplicate <title> tags.' );
		}
		$dl = $h['description']['length'];
		$this->check( 'onpage', $dl > 0, 'warning', 6, $dl ? 'Meta description present' : 'Missing meta description', '', 'Write a 140 to 160 character description that sells the click.' );
		if ( $dl ) {
			$this->check( 'onpage', $dl >= 70 && $dl <= 165, 'notice', 3, $dl < 70 ? 'Meta description is short (' . $dl . ' chars)' : ( $dl > 165 ? 'Meta description may truncate (' . $dl . ' chars)' : 'Meta description length is good (' . $dl . ' chars)' ), '', 'Aim for 140 to 160 characters.' );
		}
		$h1 = $r['headings']['counts']['h1'];
		$this->check( 'onpage', 1 === $h1, $h1 ? 'warning' : 'critical', 6, 0 === $h1 ? 'No H1 heading' : ( 1 === $h1 ? 'Exactly one H1' : $h1 . ' H1 headings' ), '', 0 === $h1 ? 'Add one H1 that states what the page is about.' : 'Use a single H1 and demote the rest to H2.' );
		$this->check( 'onpage', 0 === $r['headings']['skips'], 'notice', 2, $r['headings']['skips'] ? 'Heading levels skip ' . $r['headings']['skips'] . ' time' . ( $r['headings']['skips'] > 1 ? 's' : '' ) : 'Heading hierarchy is clean', '', 'Step down one level at a time (H2 then H3) so the outline stays logical.' );
		$this->check( 'onpage', '' !== $h['lang'], 'warning', 3, '' !== $h['lang'] ? 'Language declared (' . $h['lang'] . ')' : 'No lang attribute on <html>', '', 'Add lang="en" (or your language) to the <html> tag.' );
		$this->check( 'onpage', '' !== $h['viewport'], 'critical', 6, '' !== $h['viewport'] ? 'Mobile viewport set' : 'No mobile viewport tag', '', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' );
		$this->check( 'onpage', '' !== $h['charset'], 'notice', 1, '' !== $h['charset'] ? 'Character set declared' : 'No charset declared', '', 'Add <meta charset="utf-8"> as the first tag in the head.' );
		$url_ok = $r['url']['length'] <= 115 && ! $r['url']['uppercase'] && ! $r['url']['underscores'] && $r['url']['params'] < 3;
		$this->check( 'onpage', $url_ok, 'notice', 2, $url_ok ? 'URL is clean and readable' : 'URL could be cleaner', trim( ( $r['url']['uppercase'] ? 'Contains uppercase letters. ' : '' ) . ( $r['url']['underscores'] ? 'Uses underscores. ' : '' ) . ( $r['url']['length'] > 115 ? 'Longer than 115 characters. ' : '' ) ), 'Use short, lowercase, hyphenated URLs with few parameters.' );
		if ( $tl && $h1 ) {
			$same = mb_strtolower( trim( $h['title']['text'] ) ) === mb_strtolower( trim( $r['headings']['h1s'][0] ?? '' ) );
			$this->check( 'onpage', ! $same, 'notice', 1, $same ? 'Title and H1 are identical' : 'Title and H1 are differentiated', '', 'Let the title and H1 overlap in topic but vary the wording to cover more queries.' );
		}

		/* Content */
		$w = $r['content']['words'];
		$this->check( 'content', $w >= 300, $w < 100 ? 'critical' : 'warning', 7, $w >= 300 ? number_format( $w ) . ' words of indexable text' : 'Thin content (' . $w . ' words)', '', 'Add depth: answer the core question, then cover the follow-ups people ask.' );
		$this->check( 'content', $r['content']['ratio'] >= 8, 'notice', 2, 'Text to HTML ratio ' . $r['content']['ratio'] . '%', '', 'Trim bloated markup and inline code, or add more useful copy.' );
		if ( $r['images']['total'] ) {
			$cov = 1 - $r['images']['missing_alt'] / $r['images']['total'];
			$this->check( 'content', $cov >= 0.9, 'warning', 4, $r['images']['missing_alt'] ? $r['images']['missing_alt'] . ' image' . ( $r['images']['missing_alt'] > 1 ? 's' : '' ) . ' missing alt text' : 'Every image has an alt attribute', '', 'Describe each meaningful image in its alt attribute. Use alt="" for decorative ones.' );
		}
		$this->check( 'content', $r['links']['internal'] >= 3, 'warning', 3, $r['links']['internal'] . ' internal links', '', 'Link to related pages on your site with descriptive anchor text.' );
		$this->check( 'content', 0 === $r['links']['empty'], 'notice', 2, $r['links']['empty'] ? $r['links']['empty'] . ' links with no anchor text' : 'All links have anchor text', '', 'Give every link visible text, an image alt, or an aria-label.' );
		$this->check( 'content', $r['content']['paragraphs'] >= 3, 'notice', 1, $r['content']['paragraphs'] . ' paragraphs', '', 'Break content into real <p> paragraphs.' );

		/* Social */
		$og = $r['social']['og'];
		$this->check( 'social', ! empty( $og['og:title'] ), 'warning', 3, ! empty( $og['og:title'] ) ? 'og:title set' : 'Missing og:title', '', 'Add an og:title so shared links get a proper headline.' );
		$this->check( 'social', ! empty( $og['og:description'] ), 'notice', 2, ! empty( $og['og:description'] ) ? 'og:description set' : 'Missing og:description', '', 'Add an og:description.' );
		$this->check( 'social', ! empty( $og['og:image'] ), 'warning', 5, ! empty( $og['og:image'] ) ? 'og:image set' : 'Missing og:image', '', 'Add a 1200 x 630 og:image so links show a big preview card.' );
		$this->check( 'social', ! empty( $og['og:url'] ), 'notice', 1, ! empty( $og['og:url'] ) ? 'og:url set' : 'Missing og:url', '', 'Add og:url matching the canonical.' );
		$this->check( 'social', ! empty( $og['og:type'] ), 'notice', 1, ! empty( $og['og:type'] ) ? 'og:type set' : 'Missing og:type', '', 'Add og:type (website or article).' );
		$this->check( 'social', ! empty( $r['social']['twitter']['twitter:card'] ), 'notice', 2, ! empty( $r['social']['twitter']['twitter:card'] ) ? 'X card set (' . $r['social']['twitter']['twitter:card'] . ')' : 'Missing twitter:card', '', 'Add <meta name="twitter:card" content="summary_large_image">.' );

		/* Schema */
		$sc = $r['schema'];
		$this->check( 'schema', $sc['count'] > 0, 'warning', 7, $sc['count'] ? 'Structured data found (' . count( $sc['types'] + $sc['microdata'] ) . ' types)' : 'No structured data', '', 'Add JSON-LD schema that matches the page (Article, Product, LocalBusiness, FAQPage and so on).' );
		if ( $sc['jsonld'] ) {
			$this->check( 'schema', 0 === $sc['invalid'], 'critical', 5, $sc['invalid'] ? $sc['invalid'] . ' JSON-LD block' . ( $sc['invalid'] > 1 ? 's' : '' ) . ' fail to parse' : 'All JSON-LD parses cleanly', '', 'Fix the JSON syntax. Broken blocks are ignored entirely.' );
		}
		$types = array_keys( $sc['types'] + $sc['microdata'] );
		$this->check( 'schema', (bool) array_intersect( $types, array( 'Organization', 'WebSite', 'Person', 'LocalBusiness', 'Corporation', 'ProfessionalService', 'OnlineStore' ) ), 'notice', 3, 'Entity schema (Organization, Person or WebSite) ' . ( array_intersect( $types, array( 'Organization', 'WebSite', 'Person', 'LocalBusiness', 'Corporation', 'ProfessionalService', 'OnlineStore' ) ) ? 'present' : 'missing' ), '', 'Describe who is behind the site with Organization or Person schema plus sameAs links.' );
		if ( $r['url']['depth'] > 0 ) {
			$this->check( 'schema', in_array( 'BreadcrumbList', $types, true ), 'notice', 2, in_array( 'BreadcrumbList', $types, true ) ? 'Breadcrumb schema present' : 'No breadcrumb schema', '', 'Add BreadcrumbList schema to show the page path in results.' );
		}

		/* Technical */
		$ms = $r['fetch']['ms'];
		$this->check( 'technical', $ms <= 800, $ms > 1800 ? 'critical' : 'warning', 5, 'Server responded in ' . number_format( $ms ) . ' ms', 'Measured from our server, full HTML download.', 'Add page caching, a CDN, or faster hosting. Aim under 600 ms.' );
		$kb = $r['fetch']['bytes'] / 1024;
		$this->check( 'technical', $kb <= 500, 'notice', 2, 'HTML weighs ' . number_format( $kb, 0 ) . ' KB', '', 'Strip inline scripts, unused markup and base64 images.' );
		$this->check( 'technical', '' !== $r['fetch']['encoding'], 'warning', 3, '' !== $r['fetch']['encoding'] ? 'Compression on (' . $r['fetch']['encoding'] . ')' : 'No gzip or brotli compression', '', 'Turn on gzip or brotli at the server or CDN.' );
		$this->check( 'technical', count( $r['resources']['blocking'] ) <= 2, 'notice', 3, count( $r['resources']['blocking'] ) . ' render-blocking scripts in the head', '', 'Add defer or async to scripts that are not needed for first paint.' );
		if ( $r['images']['total'] ) {
			$this->check( 'technical', $r['images']['no_dimensions'] <= max( 1, $r['images']['total'] * 0.2 ), 'notice', 2, $r['images']['no_dimensions'] ? $r['images']['no_dimensions'] . ' images without width and height' : 'All images have dimensions', '', 'Set width and height on images to prevent layout shift (CLS).' );
		}
		if ( $r['images']['total'] > 5 ) {
			$this->check( 'technical', $r['images']['lazy'] > 0, 'notice', 2, $r['images']['lazy'] ? $r['images']['lazy'] . ' images lazy-loaded' : 'No lazy loading', '', 'Add loading="lazy" to images below the fold.' );
			$this->check( 'technical', $r['images']['modern'] > 0, 'notice', 2, $r['images']['modern'] ? 'Modern image formats in use' : 'No WebP or AVIF images', '', 'Serve WebP or AVIF to cut image weight 25 to 50 percent.' );
		}
		$this->check( 'technical', $r['resources']['dom_nodes'] <= 1500, 'notice', 2, number_format( $r['resources']['dom_nodes'] ) . ' DOM elements', '', 'Simplify the markup. Large DOMs slow rendering and INP.' );
		$this->check( 'technical', '' !== $h['favicon'], 'notice', 1, '' !== $h['favicon'] ? 'Favicon declared' : 'No favicon link', '', 'Add a favicon. Google shows it next to mobile results.' );
		$this->check( 'technical', 0 === $r['links']['unsafe'], 'notice', 1, $r['links']['unsafe'] ? $r['links']['unsafe'] . ' target="_blank" links without noopener' : 'External new-tab links are safe', '', 'Add rel="noopener" to links that open in a new tab.' );

		/* Security */
		$this->check( 'security', $r['url']['https'], 'critical', 10, $r['url']['https'] ? 'Served over HTTPS' : 'Not served over HTTPS', '', 'Install an SSL certificate and 301 all http URLs to https.' );
		if ( $r['url']['https'] ) {
			$this->check( 'security', $r['fetch']['ssl_ok'], 'critical', 8, $r['fetch']['ssl_ok'] ? 'SSL certificate valid' : 'SSL certificate problem', '', 'Renew or fix the certificate chain. Browsers will show a warning.' );
			$this->check( 'security', '' !== $r['security']['hsts'], 'notice', 2, '' !== $r['security']['hsts'] ? 'HSTS enabled' : 'No HSTS header', '', 'Add Strict-Transport-Security: max-age=31536000; includeSubDomains.' );
			$this->check( 'security', empty( $r['resources']['mixed'] ), 'warning', 4, empty( $r['resources']['mixed'] ) ? 'No mixed content' : count( $r['resources']['mixed'] ) . ' insecure http:// resources', '', 'Load every script, image and stylesheet over https.' );
		}
		$this->check( 'security', '' !== $r['security']['xcto'], 'notice', 1, '' !== $r['security']['xcto'] ? 'X-Content-Type-Options set' : 'No X-Content-Type-Options', '', 'Add X-Content-Type-Options: nosniff.' );
		$this->check( 'security', '' !== $r['security']['xfo'] || false !== stripos( $r['security']['csp'], 'frame-ancestors' ), 'notice', 1, ( '' !== $r['security']['xfo'] || false !== stripos( $r['security']['csp'], 'frame-ancestors' ) ) ? 'Clickjacking protection set' : 'No clickjacking protection', '', 'Add X-Frame-Options: SAMEORIGIN or a CSP frame-ancestors rule.' );
		$this->check( 'security', '' !== $r['security']['referrer'], 'notice', 1, '' !== $r['security']['referrer'] ? 'Referrer-Policy set' : 'No Referrer-Policy', '', 'Add Referrer-Policy: strict-origin-when-cross-origin.' );
		$this->check( 'security', '' !== $r['security']['csp'], 'notice', 1, '' !== $r['security']['csp'] ? 'Content-Security-Policy set' : 'No Content-Security-Policy', '', 'Add a CSP header to limit where scripts can load from.' );

		/* GEO / AI readiness */
		$g = $r['geo'];
		$this->check( 'geo', empty( $g['key_blocked'] ), 'warning', 6, empty( $g['key_blocked'] ) ? 'Major AI crawlers can reach this page' : 'robots.txt blocks ' . implode( ', ', $g['key_blocked'] ), '', 'If you want to be cited by ChatGPT, Claude, Perplexity and Gemini, allow their crawlers in robots.txt.' );
		$this->check( 'geo', $w >= 150, 'warning', 5, $w >= 150 ? 'Content is in the raw HTML (no JS needed)' : 'Little text in the raw HTML', 'Most AI crawlers do not run JavaScript.', 'Server-render or pre-render your main content.' );
		$this->check( 'geo', $sc['count'] > 0, 'warning', 4, $sc['count'] ? 'Structured data helps machines parse it' : 'No structured data for machines', '', 'Add JSON-LD so answer engines understand entities and facts.' );
		$this->check( 'geo', $g['llms'], 'notice', 2, $g['llms'] ? 'llms.txt found' : 'No llms.txt', '', 'Publish /llms.txt with a short map of your most important pages.' );
		$this->check( 'geo', '' !== $g['date_published'] || '' !== $g['date_modified'], 'notice', 2, ( '' !== $g['date_published'] || '' !== $g['date_modified'] ) ? 'Freshness date detected' : 'No published or modified date', '', 'Expose datePublished and dateModified in schema and on the page.' );
		$this->check( 'geo', '' !== $g['author'], 'notice', 2, '' !== $g['author'] ? 'Author signal detected' : 'No author signal', '', 'Name the author with schema and a visible byline linked to a bio.' );
		$this->check( 'geo', $g['entity'] && $g['same_as'], 'notice', 2, ( $g['entity'] && $g['same_as'] ) ? 'Entity linked with sameAs' : 'No sameAs entity links', '', 'Link your Organization or Person schema to LinkedIn, Wikipedia, Crunchbase and other profiles with sameAs.' );
		$this->check( 'geo', $g['lists_tables'] > 0 || $g['question_heads'] > 0 || $g['faq'], 'notice', 2, ( $g['lists_tables'] || $g['question_heads'] || $g['faq'] ) ? 'Extractable formats (lists, tables or Q&A)' : 'No lists, tables or Q&A headings', '', 'Use lists, tables and question headings that answer engines can lift as citations.' );

		/* Tally */
		$cats = array(
			'indexability' => array( 'Indexability', 20 ),
			'onpage'       => array( 'Title and meta', 18 ),
			'content'      => array( 'Content', 14 ),
			'technical'    => array( 'Performance', 12 ),
			'schema'       => array( 'Schema', 10 ),
			'geo'          => array( 'AI and GEO', 10 ),
			'social'       => array( 'Social', 8 ),
			'security'     => array( 'Security', 8 ),
		);
		$scores = array();
		$num    = 0;
		$den    = 0;
		foreach ( $cats as $k => $c ) {
			$tw = 0;
			$pw = 0;
			foreach ( $this->checks as $ch ) {
				if ( $ch['cat'] === $k ) {
					$tw += $ch['weight'];
					$pw += $ch['pass'] ? $ch['weight'] : 0;
				}
			}
			$s            = $tw ? (int) round( $pw / $tw * 100 ) : 100;
			$scores[ $k ] = array( 'label' => $c[0], 'score' => $s );
			$num         += $s * $c[1];
			$den         += $c[1];
		}
		$overall = $den ? (int) round( $num / $den ) : 0;
		// Hard caps: an unindexable page cannot score well.
		if ( ! $r['indexability']['indexable'] ) {
			$overall = min( $overall, 45 );
		}

		$order = array( 'critical' => 0, 'warning' => 1, 'notice' => 2, 'pass' => 3 );
		$list  = $this->checks;
		usort(
			$list,
			function ( $a, $b ) use ( $order ) {
				return array( $order[ $a['sev'] ], -$a['weight'] ) <=> array( $order[ $b['sev'] ], -$b['weight'] );
			}
		);
		$counts = array( 'critical' => 0, 'warning' => 0, 'notice' => 0, 'pass' => 0 );
		foreach ( $list as $c ) {
			++$counts[ $c['sev'] ];
		}
		$this->r['scores'] = array(
			'overall'    => $overall,
			'categories' => $scores,
			'counts'     => $counts,
			'total'      => count( $list ),
		);
		$this->r['checks'] = $list;
	}
}
