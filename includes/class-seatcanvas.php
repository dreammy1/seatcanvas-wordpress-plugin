<?php
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Plugin {
	private static $instance = null;
	public static function instance() {
		if ( null === self::$instance ) { self::$instance = new self(); }
		return self::$instance;
	}
	public function boot() {
		load_plugin_textdomain( 'seatcanvas', false, dirname( plugin_basename( SEATCANVAS_FILE ) ) . '/languages' );
		Activator::migrate();
		LatePoint_Bridge::register();
		if ( is_admin() ) {
			Integrations::register();
			$admin = new Admin();
			$admin->register_hooks();
			$editor = new Editor_Admin();
			$editor->register_hooks();
		}
		$rest = new REST_Controller();
		add_action( 'rest_api_init', array( $rest, 'register_routes' ) );
		$buyer = new Buyer_Public();
		$buyer->register_hooks();
	}
}
