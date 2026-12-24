<?php
/**
 * Public standalone buyer chart renderer.
 *
 * @package SeatCanvas
 */
namespace SeatCanvas;

defined( 'ABSPATH' ) || exit;

final class Buyer_Public {
	public function register_hooks() {
		add_shortcode( 'seatcanvas_buyer', array( $this, 'render_shortcode' ) );
		add_filter( 'script_loader_tag', array( $this, 'module_script_tag' ), 10, 3 );
	}

	public function module_script_tag( $tag, $handle, $src ) {
		if ( 'seatcanvas-buyer' !== $handle ) {
			return $tag;
		}
		return '<script type="module" src="' . esc_url( $src ) . '" id="seatcanvas-buyer-js"></script>';
	}

	public function render_shortcode( $attributes ) {
		$attributes = shortcode_atts( array( 'chart' => 0 ), $attributes, 'seatcanvas_buyer' );
		$chart_id = absint( $attributes['chart'] );
		if ( ! $chart_id ) {
			return '<p class="seatcanvas-buyer-message">' . esc_html__( 'Choose a published SeatCanvas chart with the chart attribute.', 'seatcanvas' ) . '</p>';
		}
		$chart = Chart_Repository::get_chart( $chart_id );
		if ( ! $chart || 'archived' === $chart->status || ! $chart->current_published_revision_id ) {
			return '<p class="seatcanvas-buyer-message">' . esc_html__( 'This SeatCanvas chart is not available to buyers.', 'seatcanvas' ) . '</p>';
		}

		wp_enqueue_style( 'seatcanvas-buyer', SEATCANVAS_URL . 'assets/buyer/seatcanvas-buyer.css', array(), SEATCANVAS_VERSION );
		wp_enqueue_script( 'seatcanvas-buyer', SEATCANVAS_URL . 'assets/buyer/seatcanvas-buyer.js', array(), SEATCANVAS_VERSION, true );
		$venue_title = isset( $chart->title ) ? $chart->title : __( 'Venue', 'seatcanvas' );
		$instance_id = function_exists( 'wp_unique_id' ) ? wp_unique_id( 'seatcanvas-buyer-' ) : 'seatcanvas-buyer-' . $chart_id . '-' . wp_rand( 1000, 9999 );
		$api_url = rest_url( 'seatcanvas/v1/public/charts/' . $chart_id );

		ob_start();
		?>
		<section id="<?php echo esc_attr( $instance_id ); ?>" class="seatcanvas-buyer" data-chart-id="<?php echo esc_attr( $chart_id ); ?>" data-api-url="<?php echo esc_url( $api_url ); ?>" aria-label="<?php echo esc_attr( sprintf( __( '%s seat selection', 'seatcanvas' ), $venue_title ) ); ?>">
			<header class="scb-header">
				<div class="scb-brand"><span class="scb-mark" aria-hidden="true">S</span><div><strong><?php echo esc_html( $venue_title ); ?></strong><small><?php esc_html_e( 'Choose your view and explore the venue', 'seatcanvas' ); ?></small></div></div>
				<div class="scb-view-switch" role="group" aria-label="<?php esc_attr_e( 'Venue view', 'seatcanvas' ); ?>">
					<button type="button" class="is-active" data-sc-view="map" aria-pressed="true"><?php esc_html_e( 'Map', 'seatcanvas' ); ?></button>
					<button type="button" data-sc-view="3d" aria-pressed="false"><?php esc_html_e( '3D', 'seatcanvas' ); ?></button>
				</div>
				<button type="button" class="scb-fullscreen" data-sc-fullscreen aria-label="<?php esc_attr_e( 'Toggle full screen', 'seatcanvas' ); ?>">⛶</button>
			</header>
			<div class="scb-workspace">
				<main class="scb-stage" aria-label="<?php esc_attr_e( 'Interactive venue map', 'seatcanvas' ); ?>">
					<div class="scb-map-toolbar">
						<label class="scb-map-select"><span><?php esc_html_e( 'Floor', 'seatcanvas' ); ?></span><select data-sc-floor aria-label="<?php esc_attr_e( 'Choose floor', 'seatcanvas' ); ?>"><option value=""><?php esc_html_e( 'All floors', 'seatcanvas' ); ?></option></select></label>
						<label class="scb-map-select"><span><?php esc_html_e( 'Zone', 'seatcanvas' ); ?></span><select data-sc-zone aria-label="<?php esc_attr_e( 'Choose zone', 'seatcanvas' ); ?>"><option value=""><?php esc_html_e( 'All zones', 'seatcanvas' ); ?></option></select></label>
						<button type="button" data-sc-fit><?php esc_html_e( 'Fit venue', 'seatcanvas' ); ?></button>
						<button type="button" data-sc-accessibility aria-pressed="false"><?php esc_html_e( 'Accessible seats', 'seatcanvas' ); ?></button>
						<button type="button" data-sc-crowd aria-pressed="false" hidden><?php esc_html_e( 'Show crowd', 'seatcanvas' ); ?></button>
                        <span data-sc-mode-status role="status" aria-live="polite"><?php esc_html_e( '2D map', 'seatcanvas' ); ?></span>
					</div>
					<div class="scb-viewport">
						<div class="scb-map-view" data-sc-map-view>
							<canvas data-sc-map-canvas class="scb-map-canvas" tabindex="0" aria-label="<?php esc_attr_e( '2D seat map. Use the seat list for keyboard navigation.', 'seatcanvas' ); ?>"></canvas>
						</div>
						<div class="scb-map-controls" role="group" aria-label="<?php esc_attr_e( 'Map zoom controls', 'seatcanvas' ); ?>">
							<button type="button" data-sc-map-zoom-in aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">＋</button>
							<button type="button" data-sc-map-zoom-out aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">－</button>
							<button type="button" data-sc-map-fit aria-label="<?php esc_attr_e( 'Fit venue to view', 'seatcanvas' ); ?>">⌖</button>
						</div>
						<div class="scb-3d-view" data-sc-3d-view hidden>
							<div class="scb-3d-canvas" data-sc-3d-canvas></div>
						<div class="scb-3d-badges" data-sc-3d-badges aria-hidden="true"></div>
						<div class="scb-3d-caption"><?php esc_html_e( 'Procedural live 3D view, not a venue photograph', 'seatcanvas' ); ?></div>
						<div class="scb-3d-gesture-hint"><?php esc_html_e( 'Drag to orbit · Pinch to zoom · In seat view, twist to look around', 'seatcanvas' ); ?></div>
						<div class="scb-3d-controls">
							<button type="button" data-sc-back-view aria-label="<?php esc_attr_e( 'Back to venue overview', 'seatcanvas' ); ?>">⌂</button>
							<button type="button" data-sc-reset-view aria-label="<?php esc_attr_e( 'Reset camera view', 'seatcanvas' ); ?>">↻</button>
							<button type="button" data-sc-zoom-in aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">＋</button>
							<button type="button" data-sc-zoom-out aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">－</button>
						</div>
						<div class="scb-view-here" data-sc-view-here hidden>
							<span data-sc-view-here-label></span>
							<button type="button" data-sc-previous-seat aria-label="<?php esc_attr_e( 'Previous seat', 'seatcanvas' ); ?>">‹</button>
							<button type="button" data-sc-look-around><?php esc_html_e( 'Look around in live 3D', 'seatcanvas' ); ?></button>
							<button type="button" data-sc-next-seat aria-label="<?php esc_attr_e( 'Next seat', 'seatcanvas' ); ?>">›</button>
						</div>
					</div>
					<div class="scb-detail-card" data-sc-detail hidden role="dialog" aria-label="<?php esc_attr_e( 'Selected seat details', 'seatcanvas' ); ?>">
						<div class="scb-detail-grid"><div><small><?php esc_html_e( 'SECTION', 'seatcanvas' ); ?></small><strong data-sc-detail-section></strong></div><div><small><?php esc_html_e( 'ROW', 'seatcanvas' ); ?></small><strong data-sc-detail-row></strong></div><div><small><?php esc_html_e( 'SEAT', 'seatcanvas' ); ?></small><strong data-sc-detail-seat></strong></div></div>
						<div class="scb-detail-attributes" data-sc-detail-attributes hidden></div>
                        <div class="scb-detail-category"><span data-sc-detail-category></span><span data-sc-detail-price><?php esc_html_e( 'Price set by event host', 'seatcanvas' ); ?></span></div>
						<button type="button" class="scb-view-from-seat" data-sc-view-from-seat><?php esc_html_e( 'View from here', 'seatcanvas' ); ?></button>
						<div class="scb-detail-actions"><button type="button" data-sc-cancel><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></button><button type="button" data-sc-add-seat><?php esc_html_e( 'Add seat', 'seatcanvas' ); ?></button></div>
					</div>
					<div class="scb-loading" data-sc-loading role="status"><?php esc_html_e( 'Loading published venue chart…', 'seatcanvas' ); ?></div>
					<div class="scb-error" data-sc-error role="alert" hidden></div>
				</main>
				<aside class="scb-sidebar" aria-label="<?php esc_attr_e( 'Ticket categories and selected seats', 'seatcanvas' ); ?>">
					<section class="scb-sidebar-section"><div class="scb-section-heading"><h2><?php esc_html_e( 'Ticket categories', 'seatcanvas' ); ?></h2><select data-sc-price-filter aria-label="<?php esc_attr_e( 'Filter ticket categories', 'seatcanvas' ); ?>"><option value=""><?php esc_html_e( 'All prices', 'seatcanvas' ); ?></option></select></div><div class="scb-category-list" data-sc-categories></div><p class="scb-muted"><?php esc_html_e( 'Prices are chart defaults. Live prices and availability are not connected; checkout is a preview.', 'seatcanvas' ); ?></p></section>
					<section class="scb-sidebar-section scb-best-seats"><h2><?php esc_html_e( 'Find seats together', 'seatcanvas' ); ?></h2><div><label><?php esc_html_e( 'Seats', 'seatcanvas' ); ?> <select data-sc-best-count><?php for ( $n = 1; $n <= 12; $n++ ) : ?><option value="<?php echo esc_attr( $n ); ?>" <?php selected( $n, 2 ); ?>><?php echo esc_html( $n ); ?></option><?php endfor; ?></select></label><button type="button" data-sc-best><?php esc_html_e( 'Find best seats', 'seatcanvas' ); ?></button></div><p data-sc-best-status role="status"></p><button type="button" data-sc-add-suggestion hidden><?php esc_html_e( 'Add suggested seats', 'seatcanvas' ); ?></button></section>
                    <section class="scb-sidebar-section scb-your-seats"><div class="scb-section-heading"><h2><?php esc_html_e( 'Your seats', 'seatcanvas' ); ?></h2><span data-sc-selected-count>0 selected</span></div><div class="scb-selected-list" data-sc-selected-list><p><?php esc_html_e( 'No seats selected yet.', 'seatcanvas' ); ?></p></div></section>
					<div class="scb-cart-dock"><div><span data-sc-ticket-count>0 seats</span><strong data-sc-total><?php esc_html_e( 'Preview selection', 'seatcanvas' ); ?></strong></div><button type="button" disabled aria-disabled="true"><?php esc_html_e( 'Checkout not connected', 'seatcanvas' ); ?></button></div>
				</aside>
			</div>
			<div class="scb-seat-list-wrap"><details><summary><?php esc_html_e( 'Browse seats by keyboard or screen reader', 'seatcanvas' ); ?></summary><div class="scb-seat-list" data-sc-seat-list></div></details></div>
		</section>
		<?php
		return ob_get_clean();
	}
}
