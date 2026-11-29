<?php
/**
 * HTML meta parser for the OG Tester.
 * No WordPress dependencies, so it can be unit tested on its own.
 */

if ( ! class_exists( 'OTOG_Parser' ) ) :

class OTOG_Parser {

	/**
	 * Parse an HTML document and return everything the previews need.
	 *
	 * @param string $html     Raw HTML.
	 * @param string $base_url Final URL of the document, used to resolve relative links.
	 * @return array
	 */
	public static function parse( $html, $base_url ) {
		$out = array(
			'title'       => '',
			'description' => '',
			'canonical'   => '',
			'lang'        => '',
			'theme_color' => '',
			'favicon'     => '',
			'og'          => array(),
			'twitter'     => array(),
			'meta'        => array(),
			'og_images'   => array(),
			'jsonld'      => 0,
		);

		if ( '' === trim( (string) $html ) ) {
			return $out;
		}

		// Only the head matters and it keeps DOM parsing cheap on huge pages.
		$head_end = stripos( $html, '</head>' );
		if ( false !== $head_end ) {
			$html = substr( $html, 0, $head_end + 7 ) . '<body></body></html>';
		}

		$prev = libxml_use_internal_errors( true );
		$dom  = new DOMDocument();
		// Force UTF-8 interpretation.
		$dom->loadHTML( '<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR );
		libxml_clear_errors();
		libxml_use_internal_errors( $prev );

		$html_el = $dom->getElementsByTagName( 'html' )->item( 0 );
		if ( $html_el ) {
			$out['lang'] = trim( $html_el->getAttribute( 'lang' ) );
		}

		$title_el = $dom->getElementsByTagName( 'title' )->item( 0 );
		if ( $title_el ) {
			$out['title'] = self::clean( $title_el->textContent );
		}

		$current_og_image = null;

		foreach ( $dom->getElementsByTagName( 'meta' ) as $meta ) {
			$key  = '';
			$attr = '';
			foreach ( array( 'property', 'name', 'itemprop', 'http-equiv' ) as $a ) {
				if ( $meta->hasAttribute( $a ) ) {
					$key  = strtolower( trim( $meta->getAttribute( $a ) ) );
					$attr = $a;
					break;
				}
			}
			if ( '' === $key || ! $meta->hasAttribute( 'content' ) ) {
				continue;
			}
			$value = self::clean( $meta->getAttribute( 'content' ) );

			$out['meta'][] = array(
				'attr'  => $attr,
				'key'   => $key,
				'value' => $value,
			);

			if ( 'description' === $key && '' === $out['description'] ) {
				$out['description'] = $value;
			}
			if ( 'theme-color' === $key && '' === $out['theme_color'] ) {
				$out['theme_color'] = $value;
			}

			if ( 0 === strpos( $key, 'og:' ) ) {
				// Collect structured og:image groups (og:image followed by og:image:width etc).
				if ( 'og:image' === $key || 'og:image:url' === $key ) {
					if ( null !== $current_og_image && 'og:image:url' === $key && empty( $current_og_image['url_locked'] ) ) {
						// og:image:url directly after og:image describes the same image.
						$current_og_image['url_locked'] = true;
					} else {
						if ( null !== $current_og_image ) {
							$out['og_images'][] = $current_og_image;
						}
						$current_og_image = array( 'url' => self::resolve( $value, $base_url ) );
						if ( 'og:image:url' === $key ) {
							$current_og_image['url_locked'] = true;
						}
					}
				} elseif ( 0 === strpos( $key, 'og:image:' ) && null !== $current_og_image ) {
					$current_og_image[ substr( $key, 9 ) ] = $value;
				}

				if ( ! isset( $out['og'][ $key ] ) ) {
					$out['og'][ $key ] = $value;
				}
			} elseif ( 0 === strpos( $key, 'twitter:' ) ) {
				if ( ! isset( $out['twitter'][ $key ] ) ) {
					$out['twitter'][ $key ] = $value;
				}
			}
		}
		if ( null !== $current_og_image ) {
			unset( $current_og_image['url_locked'] );
			$out['og_images'][] = $current_og_image;
		}
		foreach ( $out['og_images'] as &$img ) {
			unset( $img['url_locked'] );
		}
		unset( $img );

		// Resolve image style values to absolute URLs, but keep the raw value for the tag table.
		foreach ( array( 'og:image', 'og:image:url', 'og:image:secure_url', 'og:url' ) as $k ) {
			if ( ! empty( $out['og'][ $k ] ) ) {
				$out['og'][ $k . '__abs' ] = self::resolve( $out['og'][ $k ], $base_url );
			}
		}
		foreach ( array( 'twitter:image', 'twitter:image:src' ) as $k ) {
			if ( ! empty( $out['twitter'][ $k ] ) ) {
				$out['twitter'][ $k . '__abs' ] = self::resolve( $out['twitter'][ $k ], $base_url );
			}
		}

		// Links: canonical and icons.
		$icons = array();
		foreach ( $dom->getElementsByTagName( 'link' ) as $link ) {
			$rel  = strtolower( trim( $link->getAttribute( 'rel' ) ) );
			$href = trim( $link->getAttribute( 'href' ) );
			if ( '' === $href ) {
				continue;
			}
			$rels = preg_split( '/\s+/', $rel );
			if ( in_array( 'canonical', $rels, true ) && '' === $out['canonical'] ) {
				$out['canonical'] = self::resolve( $href, $base_url );
			}
			if ( in_array( 'icon', $rels, true ) || in_array( 'apple-touch-icon', $rels, true ) ) {
				$size = 0;
				if ( preg_match( '/(\d+)x\d+/', $link->getAttribute( 'sizes' ), $m ) ) {
					$size = (int) $m[1];
				}
				if ( in_array( 'apple-touch-icon', $rels, true ) && ! $size ) {
					$size = 180;
				}
				$icons[] = array( 'href' => self::resolve( $href, $base_url ), 'size' => $size );
			}
		}
		if ( $icons ) {
			// Prefer something around 32 to 64px, then the largest.
			usort(
				$icons,
				function ( $a, $b ) {
					$score = function ( $s ) {
						if ( $s >= 32 && $s <= 96 ) {
							return 1000 - $s;
						}
						return $s;
					};
					return $score( $b['size'] ) <=> $score( $a['size'] );
				}
			);
			$out['favicon'] = $icons[0]['href'];
		} else {
			$p = parse_url( $base_url );
			if ( ! empty( $p['host'] ) ) {
				$out['favicon'] = ( isset( $p['scheme'] ) ? $p['scheme'] : 'https' ) . '://' . $p['host'] . '/favicon.ico';
			}
		}

		foreach ( $dom->getElementsByTagName( 'script' ) as $script ) {
			if ( 'application/ld+json' === strtolower( trim( $script->getAttribute( 'type' ) ) ) ) {
				$out['jsonld']++;
			}
		}

		return $out;
	}

	/**
	 * Collapse whitespace and decode entities.
	 */
	public static function clean( $s ) {
		$s = html_entity_decode( (string) $s, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		$s = preg_replace( '/\s+/u', ' ', $s );
		return trim( (string) $s );
	}

	/**
	 * Resolve a possibly relative URL against a base URL.
	 */
	public static function resolve( $rel, $base ) {
		$rel = trim( (string) $rel );
		if ( '' === $rel ) {
			return '';
		}
		if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $rel ) ) {
			return $rel; // Already absolute (http:, https:, data:, etc).
		}
		$b = parse_url( $base );
		if ( empty( $b['host'] ) ) {
			return $rel;
		}
		$scheme = isset( $b['scheme'] ) ? $b['scheme'] : 'https';
		if ( 0 === strpos( $rel, '//' ) ) {
			return $scheme . ':' . $rel;
		}
		$authority = $scheme . '://' . $b['host'] . ( isset( $b['port'] ) ? ':' . $b['port'] : '' );
		if ( '#' === $rel[0] || '?' === $rel[0] ) {
			$path = isset( $b['path'] ) ? $b['path'] : '/';
			if ( '#' === $rel[0] && isset( $b['query'] ) ) {
				$path .= '?' . $b['query'];
			}
			return $authority . $path . $rel;
		}
		if ( '/' === $rel[0] ) {
			$path = $rel;
		} else {
			$dir  = isset( $b['path'] ) ? preg_replace( '#/[^/]*$#', '/', $b['path'] ) : '/';
			$path = $dir . $rel;
		}
		// Normalize ./ and ../ segments.
		$parts = array();
		$query = '';
		if ( false !== ( $qpos = strpos( $path, '?' ) ) ) {
			$query = substr( $path, $qpos );
			$path  = substr( $path, 0, $qpos );
		}
		foreach ( explode( '/', $path ) as $seg ) {
			if ( '..' === $seg ) {
				array_pop( $parts );
			} elseif ( '.' !== $seg ) {
				$parts[] = $seg;
			}
		}
		$path = implode( '/', $parts );
		if ( '' === $path || '/' !== $path[0] ) {
			$path = '/' . ltrim( $path, '/' );
		}
		return $authority . $path . $query;
	}
}

endif;
