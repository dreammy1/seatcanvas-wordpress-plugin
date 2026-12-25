<?php
/**
 * LatePoint administration setup. Booking hooks remain gated until the
 * checkout and lifecycle contract is verified against LatePoint core.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class LatePoint_Bridge {
	public static function register() {
		add_action( 'admin_post_seatcanvas_latepoint_save', array( __CLASS__, 'save_link' ) );
		add_action( 'admin_post_seatcanvas_latepoint_remove', array( __CLASS__, 'remove_link' ) );
		add_action( 'admin_post_seatcanvas_block', array( __CLASS__, 'block' ) );
		add_action( 'admin_post_seatcanvas_unblock', array( __CLASS__, 'unblock' ) );
		if ( ! self::enabled() ) { return; }
		add_filter( 'latepoint_side_menu', array( __CLASS__, 'menu' ), 20, 2 );
		add_action( 'latepoint_service_form_after', array( __CLASS__, 'service_panel' ) );
		add_action( 'latepoint_event_form_after', array( __CLASS__, 'event_panel' ) );
		add_filter( 'latepoint_service_edit_form_sticky_section_items', array( __CLASS__, 'sticky_item' ) );
		add_filter( 'latepoint_event_edit_form_sticky_section_items', array( __CLASS__, 'sticky_item' ) );
	}
	/** Report the installed core version without loading or modifying provider files. */
	public static function compatibility_status() {
		if ( ! defined( 'LATEPOINT_VERSION' ) ) { return 'missing'; }
		return '5.7.11' === (string) LATEPOINT_VERSION ? 'supported' : 'unverified';
	}
	/** Resolve the target through LatePoint models before saving a link draft. */
	public static function target_exists( $type, $id ) {
		if ( self::compatibility_status() !== 'supported' || $id < 1 ) { return false; }
		$classes = array( 'service' => 'OsServiceModel', 'event' => 'OsEventModel' );
		if ( ! isset( $classes[ $type ] ) || ! class_exists( $classes[ $type ] ) ) { return false; }
		$class = $classes[ $type ];
		$model = new $class( $id );
		return ! $model->is_new_record() && (int) $model->id === (int) $id;
	}
	public static function sticky_item( $items ) {
		if ( ! is_array( $items ) || ! current_user_can( 'manage_seatcanvas' ) ) { return $items; }
		$items[] = array( 'href' => 'seatcanvas-link-setup', 'label' => __( 'SeatCanvas', 'seatcanvas' ) );
		return $items;
	}
	public static function enabled() {
		$settings = get_option( 'seatcanvas_settings', array() );
		return ! empty( $settings['latepoint_enabled'] );
	}
	public static function menu( $items ) {
		if ( ! is_array( $items ) || ! current_user_can( 'edit_seatcanvas_charts' ) ) { return $items; }
		$items[] = array(
			'id' => 'seatcanvas', 'label' => __( 'Seat Charts', 'seatcanvas' ),
			'icon' => 'latepoint-icon latepoint-icon-grid',
			'link' => admin_url( 'admin.php?page=seatcanvas-editor' ),
			'children' => array(
				array( 'id' => 'editor', 'label' => __( 'Chart editor', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-editor' ) ),
				array( 'id' => 'links', 'label' => __( 'Link setup', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-latepoint' ) ),
			),
		);
		return $items;
	}
	public static function service_panel( $service ) { self::panel( 'service', $service ); }
	public static function event_panel( $event ) { self::panel( 'event', $event ); }
	private static function panel( $type, $target ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) || ! is_object( $target ) || empty( $target->id ) ) { return; }
		$url = add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'target_type' => $type, 'target_id' => absint( $target->id ) ), admin_url( 'admin.php' ) );
		echo '<section id="seatcanvas-link-setup"><h3>' . esc_html__( 'SeatCanvas', 'seatcanvas' ) . '</h3><p><a href="' . esc_url( $url ) . '">' . esc_html__( 'Configure SeatCanvas link draft', 'seatcanvas' ) . '</a></p></section>';
	}
	private static function require_admin() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) ); }
	}
	private static function redirect( $message ) {
		wp_safe_redirect( add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'sc_notice' => $message ), admin_url( 'admin.php' ) ) );
		exit;
	}
	public static function save_link() {
		self::require_admin();
		check_admin_referer( 'seatcanvas_latepoint_save' );
		if ( ! self::enabled() ) { self::redirect( 'disabled' ); }
		$type = isset( $_POST['target_type'] ) ? sanitize_key( wp_unslash( $_POST['target_type'] ) ) : '';
		$target = isset( $_POST['target_id'] ) ? absint( $_POST['target_id'] ) : 0;
		$chart_id = isset( $_POST['chart_id'] ) ? absint( $_POST['chart_id'] ) : 0;
		$chart = Chart_Repository::get_chart( $chart_id );
		$prices = isset( $_POST['prices'] ) ? json_decode( wp_unslash( $_POST['prices'] ), true ) : null;
		$minutes = isset( $_POST['minutes'] ) ? absint( $_POST['minutes'] ) : 10;
		$maximum = isset( $_POST['max_seats'] ) ? absint( $_POST['max_seats'] ) : 8;
		if ( ! self::target_exists( $type, $target ) ) { self::redirect( 'target_missing' ); }
		if ( ! $chart || ! $chart->current_published_revision_id ) { self::redirect( 'invalid' ); }
		// A draft link cannot affect LatePoint bookings until the adapter is verified.
		$result = Reservation_Service::configure( 'latepoint', $type, $target, $chart_id, (int) $chart->current_published_revision_id, $prices, $minutes, $maximum, false );
		self::redirect( is_wp_error( $result ) ? 'invalid' : 'saved' );
	}
	public static function remove_link() {
		self::require_admin();
		check_admin_referer( 'seatcanvas_latepoint_remove' );
		global $wpdb;
		$id = isset( $_POST['binding_id'] ) ? absint( $_POST['binding_id'] ) : 0;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		// Remove only inactive drafts with no reservation history.
		$ledger = $wpdb->prefix . 'seatcanvas_reservations';
		$blocks = $wpdb->prefix . 'seatcanvas_seat_blocks';
		$result = $wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE id = %d AND provider = 'latepoint' AND enabled = 0 AND NOT EXISTS (SELECT 1 FROM {$ledger} WHERE binding_id = %d) AND NOT EXISTS (SELECT 1 FROM {$blocks} WHERE binding_id = %d)", $id, $id, $id ) );
		self::redirect( $result ? 'removed' : 'invalid' );
	}
	private static function binding( $id ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$table} WHERE id = %d AND provider = 'latepoint'", $id ) );
	}
	public static function block() {
		self::require_admin();
		check_admin_referer( 'seatcanvas_block' );
		$id = absint( $_POST['binding_id'] ?? 0 );
		$link = self::binding( $id );
		if ( ! $link ) { self::redirect( 'invalid' ); }
		$read = static function ( $key ) { return isset( $_POST[ $key ] ) ? sanitize_text_field( wp_unslash( $_POST[ $key ] ) ) : ''; };
		$utc = static function ( $value ) { return strlen( $value ) === 16 ? str_replace( 'T', ' ', $value ) . ':00' : str_replace( 'T', ' ', $value ); };
		$slot = 'event' === $link->target_type ? array( 'date' => $read( 'date' ) ) : array( 'start_utc' => $utc( $read( 'start_utc' ) ), 'end_utc' => $utc( $read( 'end_utc' ) ) );
		$result = Reservation_Service::block_seat( $id, $slot, $read( 'seat_id' ), $read( 'reason' ) );
		self::redirect( is_wp_error( $result ) ? 'invalid' : 'blocked' );
	}
	public static function unblock() {
		self::require_admin();
		check_admin_referer( 'seatcanvas_unblock' );
		$id = absint( $_POST['binding_id'] ?? 0 );
		if ( ! self::binding( $id ) ) { self::redirect( 'invalid' ); }
		$result = Reservation_Service::unblock_seat( $id, absint( $_POST['block_id'] ?? 0 ) );
		self::redirect( ! is_wp_error( $result ) && $result ? 'unblocked' : 'invalid' );
	}
	public static function render_links() {
		self::require_admin();
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		$links = $wpdb->get_results( "SELECT * FROM {$table} WHERE provider = 'latepoint' ORDER BY target_type, target_id" );
		$charts = Chart_Repository::list_charts( get_current_user_id(), true, 100 );
		$type = isset( $_GET['target_type'] ) ? sanitize_key( wp_unslash( $_GET['target_type'] ) ) : 'service';
		$target = isset( $_GET['target_id'] ) ? absint( $_GET['target_id'] ) : 0;
		$notice = isset( $_GET['sc_notice'] ) ? sanitize_key( wp_unslash( $_GET['sc_notice'] ) ) : '';
		?>
		<div class="wrap sc-admin">
			<h1><?php esc_html_e( 'LatePoint link setup', 'seatcanvas' ); ?></h1>
			<?php if ( $notice ) : ?><div class="notice notice-info"><p><?php
			$messages = array( 'saved' => __( 'Link draft saved.', 'seatcanvas' ), 'removed' => __( 'Link draft removed.', 'seatcanvas' ), 'blocked' => __( 'Seat blocked.', 'seatcanvas' ), 'unblocked' => __( 'Seat unblocked.', 'seatcanvas' ), 'disabled' => __( 'Enable integration setup in Settings first.', 'seatcanvas' ), 'target_missing' => __( 'The LatePoint target could not be verified. Check the installed version and target ID.', 'seatcanvas' ), 'invalid' => __( 'Could not complete the operation. Check the link, seat, occurrence and existing reservations.', 'seatcanvas' ) );
			echo esc_html( $messages[ $notice ] ?? '' ); ?></p></div><?php endif; ?>
			<p><?php esc_html_e( 'Links are drafts. Booking selection and payment lifecycle enforcement are not active until the LatePoint adapter passes its compatibility tests.', 'seatcanvas' ); ?></p>
			<?php if ( self::enabled() ) : ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="seatcanvas_latepoint_save" />
				<?php wp_nonce_field( 'seatcanvas_latepoint_save' ); ?>
				<table class="form-table" role="presentation">
					<tr><th><label for="sc-lp-type"><?php esc_html_e( 'Target type', 'seatcanvas' ); ?></label></th><td><select id="sc-lp-type" name="target_type"><option value="service" <?php selected( $type, 'service' ); ?>>Service</option><option value="event" <?php selected( $type, 'event' ); ?>>Event</option></select></td></tr>
					<tr><th><label for="sc-lp-id"><?php esc_html_e( 'LatePoint target ID', 'seatcanvas' ); ?></label></th><td><input id="sc-lp-id" name="target_id" type="number" min="1" required value="<?php echo esc_attr( $target ?: '' ); ?>" /></td></tr>
					<tr><th><label for="sc-lp-chart"><?php esc_html_e( 'Published chart', 'seatcanvas' ); ?></label></th><td><select id="sc-lp-chart" name="chart_id" required><option value="">—</option>
						<?php foreach ( $charts as $chart ) : if ( ! $chart->current_published_revision_id ) { continue; } ?>
						<option value="<?php echo esc_attr( $chart->id ); ?>"><?php echo esc_html( $chart->title ); ?></option><?php endforeach; ?>
					</select></td></tr>
					<tr><th><label for="sc-lp-prices"><?php esc_html_e( 'Price configuration', 'seatcanvas' ); ?></label></th><td><textarea id="sc-lp-prices" name="prices" rows="5" cols="55" required>{"currency":"USD","categories":{},"default_minor":0}</textarea>
						<p class="description"><?php esc_html_e( 'Use integer minor units. Category keys are chart category IDs; default_minor is optional. These prices are separate from chart display prices.', 'seatcanvas' ); ?></p></td></tr>
					<tr><th><label for="sc-lp-minutes"><?php esc_html_e( 'Hold minutes', 'seatcanvas' ); ?></label></th><td><input id="sc-lp-minutes" name="minutes" type="number" min="1" max="30" value="10" /></td></tr>
					<tr><th><label for="sc-lp-max"><?php esc_html_e( 'Maximum seats', 'seatcanvas' ); ?></label></th><td><input id="sc-lp-max" name="max_seats" type="number" min="1" max="100" value="8" /></td></tr>
				</table>
				<?php submit_button( __( 'Save link draft', 'seatcanvas' ) ); ?>
			</form>
			<?php endif; ?>
			<h2><?php esc_html_e( 'Saved links', 'seatcanvas' ); ?></h2>
			<table class="widefat striped"><thead><tr><th>Target</th><th>Chart</th><th>Status</th><th></th></tr></thead><tbody>
			<?php foreach ( $links as $link ) : ?>
				<tr><td data-label="<?php esc_attr_e( 'Target', 'seatcanvas' ); ?>"><?php echo esc_html( $link->target_type . ' #' . $link->target_id ); ?></td><td data-label="<?php esc_attr_e( 'Chart', 'seatcanvas' ); ?>"><?php echo esc_html( '#' . $link->chart_id . ' / revision #' . $link->revision_id ); ?></td><td data-label="<?php esc_attr_e( 'Status', 'seatcanvas' ); ?>"><?php echo esc_html( $link->enabled ? 'Active' : 'Draft' ); ?></td>
				<td><a class="button" href="<?php echo esc_url( add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'block_binding' => $link->id ), admin_url( 'admin.php' ) ) ); ?>"><?php esc_html_e( 'Manage seat blocks', 'seatcanvas' ); ?></a><form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>"><input type="hidden" name="action" value="seatcanvas_latepoint_remove" /><input type="hidden" name="binding_id" value="<?php echo esc_attr( $link->id ); ?>" /><?php wp_nonce_field( 'seatcanvas_latepoint_remove' ); ?><button class="button" type="submit"><?php esc_html_e( 'Remove draft', 'seatcanvas' ); ?></button></form></td></tr>
			<?php endforeach; ?>
			</tbody></table>
			<?php if ( self::enabled() && ! empty( $_GET['block_binding'] ) ) { self::render_blocks( absint( $_GET['block_binding'] ) ); } ?>
		</div>
		<?php
	}
	private static function render_blocks( $id ) {
		global $wpdb;
		$link = self::binding( $id );
		if ( ! $link ) { return; }
		$table = $wpdb->prefix . 'seatcanvas_seat_blocks';
		$blocks = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} WHERE binding_id = %d ORDER BY id DESC", $id ) );
		?>
		<h2><?php esc_html_e( 'Seat blocks', 'seatcanvas' ); ?></h2>
		<p><?php echo esc_html( sprintf( __( 'Chart revision #%1$d for %2$s', 'seatcanvas' ), $link->revision_id, $link->target_type . ' #' . $link->target_id ) ); ?></p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="seatcanvas_block" /><input type="hidden" name="binding_id" value="<?php echo esc_attr( $id ); ?>" />
			<?php wp_nonce_field( 'seatcanvas_block' ); ?>
			<p><label><?php esc_html_e( 'Seat UUID', 'seatcanvas' ); ?> <input name="seat_id" required /></label></p>
			<?php if ( 'event' === $link->target_type ) : ?>
			<p><label><?php esc_html_e( 'Event date', 'seatcanvas' ); ?> <input type="date" name="date" required /></label></p>
			<?php else : ?>
			<p><label><?php esc_html_e( 'Start (UTC)', 'seatcanvas' ); ?> <input type="datetime-local" name="start_utc" required /></label></p>
			<p><label><?php esc_html_e( 'End (UTC)', 'seatcanvas' ); ?> <input type="datetime-local" name="end_utc" required /></label></p>
			<?php endif; ?>
			<p><label><?php esc_html_e( 'Reason', 'seatcanvas' ); ?> <input name="reason" maxlength="190" /></label></p>
			<?php submit_button( __( 'Block seat', 'seatcanvas' ) ); ?>
		</form>
		<?php foreach ( $blocks as $block ) : ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="seatcanvas_unblock" /><input type="hidden" name="binding_id" value="<?php echo esc_attr( $id ); ?>" /><input type="hidden" name="block_id" value="<?php echo esc_attr( $block->id ); ?>" />
			<?php wp_nonce_field( 'seatcanvas_unblock' ); ?>
			<span><?php echo esc_html( $block->seat_id . ' · ' . ( $block->start_utc ?: $block->scope_key ) . ' · ' . $block->reason ); ?></span>
			<button class="button" type="submit"><?php esc_html_e( 'Unblock', 'seatcanvas' ); ?></button>
		</form>
		<?php endforeach;
	}
}
