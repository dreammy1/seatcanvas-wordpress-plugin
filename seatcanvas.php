<?php
/**
 * Plugin Name: SeatCanvas
 * Description: A standalone WordPress seat-chart builder foundation.
 * Version: 0.1.25
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Text Domain: seatcanvas
 * @package SeatCanvas
 */
defined( 'ABSPATH' ) || exit;
define( 'SEATCANVAS_VERSION', '0.1.25' );
define( 'SEATCANVAS_SCHEMA_VERSION', '1.3.0' );
define( 'SEATCANVAS_FILE', __FILE__ );
define( 'SEATCANVAS_PATH', plugin_dir_path( __FILE__ ) );
define( 'SEATCANVAS_URL', plugin_dir_url( __FILE__ ) );
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-activator.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-chart-validator.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-hockey-arena-importer.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-venue-import.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-seat-run.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-reservations.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-latepoint.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-integrations.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-latepoint-setup.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-chart-repository.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-admin.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-editor-admin.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-rest-controller.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas-buyer.php';
require_once SEATCANVAS_PATH . 'includes/class-seatcanvas.php';
register_activation_hook( __FILE__, array( 'SeatCanvas\\Activator', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'SeatCanvas\\Activator', 'deactivate' ) );
add_action( 'plugins_loaded', static function () { SeatCanvas\Plugin::instance()->boot(); } );
