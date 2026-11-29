<?php
/**
 * OT Page Intel: full SEO intel on any page, delivered as a full-screen report.
 *
 * Shortcode: [page_intel]
 * REST:      /wp-json/ot-page-intel/v1/scan and /psi
 * Settings:  Settings > Page Intel
 *
 * Merged into OT SEO Tools in 1.4.0 (was the standalone OT Page Intel plugin).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// If the old standalone plugin is still active, let it run and skip this copy.
if ( class_exists( 'OT_Page_Intel' ) ) {
	return;
}

if ( ! defined( 'OTPI_VERSION' ) ) {
	define( 'OTPI_VERSION', OTOG_VERSION );
	define( 'OTPI_FILE', OTOG_FILE );
	define( 'OTPI_URL', OTOG_URL );
	define( 'OTPI_DIR', plugin_dir_path( OTOG_FILE ) );
}

require_once __DIR__ . '/class-otpi-analyzer.php';
require_once __DIR__ . '/class-otpi-main.php';

