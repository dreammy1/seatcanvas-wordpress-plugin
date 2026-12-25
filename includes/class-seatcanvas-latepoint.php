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
	/** Detect plugin activation and the public model interfaces used by setup. */
	public static function compatibility_status() {
		if ( ! defined( 'LATEPOINT_VERSION' ) || '' === trim( (string) LATEPOINT_VERSION ) ) { return 'inactive'; }
		if ( ! class_exists( 'OsServiceModel' ) ) { return 'active_missing_models'; }
		return 'active';
	}
	/** Resolve the target through LatePoint models before saving a link draft. */
	public static function target_exists( $type, $id ) {
		if ( self::compatibility_status() !== 'active' || $id < 1 ) { return false; }
		$classes = array( 'service' => 'OsServiceModel', 'event' => 'OsEventModel' );
		if ( ! isset( $classes[ $type ] ) || ! class_exists( $classes[ $type ] ) ) { return false; }
		$class = $classes[ $type ];
		$model = new $class( $id );
		if ( $model->is_new_record() || (int) $model->id !== (int) $id ) { return false; }
		if ( 'service' === $type && method_exists( $model, 'is_active' ) ) { return (bool) $model->is_active(); }
		if ( 'event' === $type && defined( 'LATEPOINT_EVENT_STATUS_PUBLISHED' ) ) {
			return isset( $model->status ) && LATEPOINT_EVENT_STATUS_PUBLISHED === $model->status;
		}
		return false;
	}
	public static function sticky_item( $items ) {
		if ( ! is_array( $items ) || ! current_user_can( 'manage_seatcanvas' ) ) { return $items; }
		$items[] = array( 'href' => 'seatcanvas-link-setup', 'label' => __( 'Seat Canvas', 'seatcanvas' ) );
		return $items;
	}
	public static function enabled() {
		return Integrations::state()['enabled'];
	}
	public static function menu( $items ) {
		if ( ! is_array( $items ) || ! current_user_can( 'edit_seatcanvas_charts' ) ) { return $items; }
		$items[] = array(
			'id' => 'seatcanvas', 'label' => __( 'Seat Canvas', 'seatcanvas' ),
			'icon' => 'latepoint-icon latepoint-icon-grid',
			'link' => admin_url( 'admin.php?page=seatcanvas-editor' ),
			'children' => array(
				array( 'id' => 'editor', 'label' => __( 'Chart editor', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-editor' ) ),
				array( 'id' => 'links', 'label' => __( 'Link setup', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-latepoint' ) ),
				array( 'id' => 'reservations', 'label' => __( 'Reservations', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-latepoint-reservations' ) ),
				array( 'id' => 'reservations', 'label' => __( 'Reservations', 'seatcanvas' ), 'link' => admin_url( 'admin.php?page=seatcanvas-latepoint-reservations' ) ),
			),
		);
		return $items;
	}
	public static function service_panel( $service ) { self::panel( 'service', $service ); }
	public static function event_panel( $event ) { self::panel( 'event', $event ); }
	private static function panel( $type, $target ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) || ! is_object( $target ) || empty( $target->id ) ) { return; }
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		$id = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE provider = 'latepoint' AND target_type = %s AND target_id = %d", $type, $target->id ) );
		$args = $id ? array( 'page' => 'seatcanvas-latepoint', 'edit' => $id ) : array( 'page' => 'seatcanvas-latepoint', 'new' => 1, 'type' => $type, 'target_id' => absint( $target->id ) );
		$url = add_query_arg( $args, admin_url( 'admin.php' ) );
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
		LatePoint_Setup::save();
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
		if ( $result ) { delete_option( 'seatcanvas_latepoint_mail_' . $id ); }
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
		LatePoint_Setup::render();
		if ( self::enabled() && isset( $_GET['block_binding'] ) && is_scalar( $_GET['block_binding'] ) ) {
			self::render_blocks( absint( $_GET['block_binding'] ) );
		}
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
