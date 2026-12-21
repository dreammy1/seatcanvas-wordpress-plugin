<?php
/**
 * Main plugin coordinator.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Plugin {
	private static $instance = null;
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}
	public function boot() {
		load_plugin_textdomain( 'seatcanvas', false, dirname( plugin_basename( SEATCANVAS_FILE ) ) . '/languages' );
		if ( is_admin() ) {
			$admin = new Admin();
			$admin->register_hooks();
		}
		$rest = new REST_Controller();
		add_action( 'rest_api_init', array( $rest, 'register_routes' ) );
		add_action( 'plugins_loaded', array( Activator::class, 'migrate' ), 20 );
	}
}
