<?php
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Admin {
	public function register_hooks() {
		add_action( 'admin_menu', array( $this, 'register_menu' ) );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_admin_styles' ) );
		add_action( 'admin_footer', array( $this, 'render_brand_footer' ) );
		add_action( 'admin_post_seatcanvas_create_chart', array( $this, 'handle_create_chart' ) );
		add_action( 'admin_post_seatcanvas_reassign', array( $this, 'handle_reassign' ) );
		add_action( 'admin_post_seatcanvas_reschedule', array( $this, 'handle_reschedule' ) );
		add_filter( 'option_page_capability_seatcanvas_settings_group', array( $this, 'settings_capability' ) );
	}
	public function enqueue_admin_styles() {
		$page = isset( $_GET['page'] ) && is_string( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		if ( ! in_array( $page, array( 'seatcanvas', 'seatcanvas-settings', 'seatcanvas-reservations', 'seatcanvas-latepoint', 'seatcanvas-latepoint-reservations' ), true ) ) { return; }
		wp_enqueue_style( 'seatcanvas-admin', SEATCANVAS_URL . 'assets/admin/seatcanvas-admin.css', array(), SEATCANVAS_VERSION );
		wp_enqueue_style( 'seatcanvas-brand', SEATCANVAS_URL . 'assets/admin/seatcanvas-brand.css', array( 'seatcanvas-admin' ), SEATCANVAS_VERSION );
		if ( 'seatcanvas-latepoint' === $page ) {
			wp_enqueue_script( 'seatcanvas-latepoint-setup', SEATCANVAS_URL . 'assets/admin/latepoint-setup.js', array(), SEATCANVAS_VERSION, true );
			wp_localize_script( 'seatcanvas-latepoint-setup', 'scLatePointLabels', array(
				'Seat categories' => __( 'Seat categories', 'seatcanvas' ), 'Price' => __( 'Price', 'seatcanvas' ),
				'Remove price row' => __( 'Remove price row', 'seatcanvas' ), 'Default price' => __( 'Default price', 'seatcanvas' ),
				'Add price row' => __( 'Add price row', 'seatcanvas' ),
				'Select at least one target and a published chart.' => __( 'Select at least one target and a published chart.', 'seatcanvas' ),
				'Choose at least one category for each price row.' => __( 'Choose at least one category for each price row.', 'seatcanvas' ),
			) );
		}
	}
	public function settings_capability() {
		return 'manage_seatcanvas';
	}
	public function register_menu() {
		add_menu_page( __( 'SeatCanvas', 'seatcanvas' ), __( 'SeatCanvas', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas', array( $this, 'render_dashboard' ), SEATCANVAS_URL . 'assets/admin/seatcanvas-brand-mark.png', 58 );
		add_submenu_page( 'seatcanvas', __( 'Settings', 'seatcanvas' ), __( 'Settings', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-settings', array( $this, 'render_settings' ) );
		add_submenu_page( 'seatcanvas', __( 'Reservations', 'seatcanvas' ), __( 'Reservations', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-reservations', array( $this, 'render_reservations' ) );
		if ( LatePoint_Bridge::enabled() ) {
			add_submenu_page( 'seatcanvas', __( 'LatePoint link setup', 'seatcanvas' ), __( 'LatePoint link setup', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-latepoint', array( 'SeatCanvas\LatePoint_Bridge', 'render_links' ) );
			add_submenu_page( 'seatcanvas', __( 'LatePoint reservations', 'seatcanvas' ), __( 'LatePoint reservations', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-latepoint-reservations', array( $this, 'render_latepoint_reservations' ) );
		}
	}
	public function render_brand_footer() {
		$page = isset( $_GET['page'] ) && is_string( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		if ( ! in_array( $page, array( 'seatcanvas', 'seatcanvas-settings', 'seatcanvas-reservations', 'seatcanvas-latepoint', 'seatcanvas-latepoint-reservations', 'seatcanvas-editor' ), true ) || ( ! current_user_can( 'manage_seatcanvas' ) && ! current_user_can( 'edit_seatcanvas_charts' ) ) ) { return; }
		?>
		<div class="sc-brand-footer" role="contentinfo">
			<img src="<?php echo esc_url( SEATCANVAS_URL . 'assets/admin/seatcanvas-brand-mark.png' ); ?>" alt="" width="25" height="25" />
			<span><strong><?php esc_html_e( 'SeatCanvas Studio', 'seatcanvas' ); ?></strong> · <?php echo esc_html( sprintf( __( '© %s SeatCanvas', 'seatcanvas' ), wp_date( 'Y' ) ) ); ?></span>
		</div>
		<?php
	}
	public function handle_reassign() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) ); }
		check_admin_referer( 'seatcanvas_reassign' );
		$binding = absint( $_POST['binding_id'] ?? 0 );
		$reservation = absint( $_POST['reservation_id'] ?? 0 );
		$raw = isset( $_POST['seat_ids'] ) && is_string( $_POST['seat_ids'] ) ? wp_unslash( $_POST['seat_ids'] ) : '';
		$ids = preg_split( '/[\s,]+/', trim( $raw ), -1, PREG_SPLIT_NO_EMPTY );
		$reason = isset( $_POST['reason'] ) && is_string( $_POST['reason'] ) ? sanitize_text_field( wp_unslash( $_POST['reason'] ) ) : '';
		$result = Reservation_Service::reassign_confirmed( $binding, $reservation, $ids, $reason );
		wp_safe_redirect( add_query_arg( array( 'page' => 'seatcanvas-reservations', 'result' => is_wp_error( $result ) ? 'failed' : 'saved' ), admin_url( 'admin.php' ) ) );
		exit;
	}
	public function handle_reschedule() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) ); }
		check_admin_referer( 'seatcanvas_reschedule' );
		$read = static function ( $key ) { return isset( $_POST[ $key ] ) && is_string( $_POST[ $key ] ) ? sanitize_text_field( wp_unslash( $_POST[ $key ] ) ) : ''; };
		$utc = static function ( $value ) { return strlen( $value ) === 16 ? str_replace( 'T', ' ', $value ) . ':00' : str_replace( 'T', ' ', $value ); };
		$slot = 'event' === $read( 'target_type' ) ? array( 'date' => $read( 'date' ) ) : array( 'start_utc' => $utc( $read( 'start_utc' ) ), 'end_utc' => $utc( $read( 'end_utc' ) ) );
		$result = Reservation_Service::reschedule_confirmed( absint( $_POST['binding_id'] ?? 0 ), absint( $_POST['reservation_id'] ?? 0 ), $slot, $read( 'reason' ) );
		wp_safe_redirect( add_query_arg( array( 'page' => 'seatcanvas-reservations', 'result' => is_wp_error( $result ) ? 'reschedule_failed' : 'rescheduled' ), admin_url( 'admin.php' ) ) );
		exit;
	}
	public function render_latepoint_reservations() {
		if ( ! LatePoint_Bridge::enabled() ) { wp_die( esc_html__( 'Enable the LatePoint add-on in Settings first.', 'seatcanvas' ) ); }
		$this->render_reservations( 'latepoint' );
	}
	public function render_reservations( $provider = '' ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) ); }
		global $wpdb;
		$reservations = $wpdb->prefix . 'seatcanvas_reservations';
		$bindings = $wpdb->prefix . 'seatcanvas_bindings';
		$units = $wpdb->prefix . 'seatcanvas_reservation_units';
		$page = max( 1, min( 100000, absint( $_GET['paged'] ?? 1 ) ) );
		$filter = 'latepoint' === $provider ? " AND b.provider = 'latepoint'" : '';
		$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT r.id, r.binding_id, r.provider_ref, r.scope_key, r.start_utc, b.provider, b.target_type, b.target_id FROM {$reservations} r INNER JOIN {$bindings} b ON b.id = r.binding_id WHERE r.state = 'confirmed' {$filter} ORDER BY r.id DESC LIMIT %d OFFSET %d", 50, ( $page - 1 ) * 50 ) );
		$seats = array();
		if ( $rows ) {
			$ids = array_map( static function ( $row ) { return (int) $row->id; }, $rows );
			$records = (array) $wpdb->get_results( "SELECT reservation_id, seat_id FROM {$units} WHERE reservation_id IN (" . implode( ',', $ids ) . ') ORDER BY seat_id' );
			foreach ( $records as $record ) { $seats[ $record->reservation_id ][] = $record->seat_id; }
		}
		?>
		<div class="wrap sc-admin"><h1><?php esc_html_e( 'Confirmed reservations', 'seatcanvas' ); ?></h1>
		<?php if ( isset( $_GET['result'] ) && 'saved' === $_GET['result'] ) : ?><div class="notice notice-success"><p><?php esc_html_e( 'Reservation updated.', 'seatcanvas' ); ?></p></div>
		<?php elseif ( isset( $_GET['result'] ) && 'rescheduled' === $_GET['result'] ) : ?><div class="notice notice-success"><p><?php esc_html_e( 'Reservation rescheduled.', 'seatcanvas' ); ?></p></div>
		<?php elseif ( isset( $_GET['result'] ) && 'reschedule_failed' === $_GET['result'] ) : ?><div class="notice notice-error"><p><?php esc_html_e( 'Rescheduling failed. Check the occurrence, availability and provider support.', 'seatcanvas' ); ?></p></div>
		<?php elseif ( isset( $_GET['result'] ) && 'failed' === $_GET['result'] ) : ?><div class="notice notice-error"><p><?php esc_html_e( 'Reassignment failed. Check seat availability, count, price and provider support.', 'seatcanvas' ); ?></p></div><?php endif; ?>
		<?php if ( ! $rows ) : ?><p><?php esc_html_e( 'No confirmed reservations on this page.', 'seatcanvas' ); ?></p><?php endif; ?>
		<?php foreach ( $rows as $row ) : ?>
			<section><h2><?php echo esc_html( '#' . $row->id . ' · ' . $row->provider . ' · ' . $row->target_type . ' #' . $row->target_id ); ?></h2>
			<p><?php echo esc_html( $row->provider_ref . ' · ' . ( $row->start_utc ?: $row->scope_key ) ); ?></p>
			<?php if ( 'standalone' === $row->provider ) : ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="seatcanvas_reassign" /><input type="hidden" name="binding_id" value="<?php echo esc_attr( $row->binding_id ); ?>" /><input type="hidden" name="reservation_id" value="<?php echo esc_attr( $row->id ); ?>" />
			<?php wp_nonce_field( 'seatcanvas_reassign' ); ?>
			<p><label><?php esc_html_e( 'Replacement seat UUIDs', 'seatcanvas' ); ?><br /><textarea name="seat_ids" rows="4" cols="45" required><?php echo esc_textarea( implode( "\n", $seats[ $row->id ] ?? array() ) ); ?></textarea></label></p>
			<p><label><?php esc_html_e( 'Reason', 'seatcanvas' ); ?> <input name="reason" required maxlength="190" /></label></p>
			<?php submit_button( __( 'Reassign seats', 'seatcanvas' ), 'secondary' ); ?></form>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="seatcanvas_reschedule" /><input type="hidden" name="binding_id" value="<?php echo esc_attr( $row->binding_id ); ?>" /><input type="hidden" name="reservation_id" value="<?php echo esc_attr( $row->id ); ?>" /><input type="hidden" name="target_type" value="<?php echo esc_attr( $row->target_type ); ?>" />
			<?php wp_nonce_field( 'seatcanvas_reschedule' ); ?>
			<?php if ( 'event' === $row->target_type ) : ?>
			<p><label><?php esc_html_e( 'New event date', 'seatcanvas' ); ?> <input type="date" name="date" required /></label></p>
			<?php else : ?>
			<p><label><?php esc_html_e( 'New start (UTC)', 'seatcanvas' ); ?> <input type="datetime-local" name="start_utc" required /></label></p>
			<p><label><?php esc_html_e( 'New end (UTC)', 'seatcanvas' ); ?> <input type="datetime-local" name="end_utc" required /></label></p>
			<?php endif; ?>
			<p><label><?php esc_html_e( 'Reason', 'seatcanvas' ); ?> <input name="reason" required maxlength="190" /></label></p>
			<?php submit_button( __( 'Reschedule', 'seatcanvas' ), 'secondary' ); ?></form>
			<?php else : ?><p><?php esc_html_e( 'Reassignment requires coordination with the booking provider.', 'seatcanvas' ); ?></p><?php endif; ?>
			</section>
		<?php endforeach; ?>
		<p><?php if ( $page > 1 ) : ?><a href="<?php echo esc_url( add_query_arg( 'paged', $page - 1 ) ); ?>"><?php esc_html_e( 'Previous', 'seatcanvas' ); ?></a> <?php endif; ?>
		<?php if ( count( $rows ) === 50 ) : ?><a href="<?php echo esc_url( add_query_arg( 'paged', $page + 1 ) ); ?>"><?php esc_html_e( 'Next', 'seatcanvas' ); ?></a><?php endif; ?></p>
		<?php
		$audit = $wpdb->prefix . 'seatcanvas_audit';
		$changes = (array) $wpdb->get_results( "SELECT action, details, actor_user_id, created_at FROM {$audit} WHERE action IN ('reservation_reassigned', 'reservation_rescheduled') ORDER BY id DESC LIMIT 50" );
		?>
		<h2><?php esc_html_e( 'Recent reservation changes', 'seatcanvas' ); ?></h2>
		<?php foreach ( $changes as $change ) : $detail = json_decode( $change->details, true ); ?>
		<p><?php echo esc_html( $change->created_at . ' UTC · ' . $change->action . ' · #' . ( $detail['reservation_id'] ?? '' ) . ' · ' . ( $detail['reason'] ?? '' ) ); ?></p>
		<?php endforeach; ?></div>
		<?php
	}
	public function register_settings() {
		register_setting( 'seatcanvas_settings_group', 'seatcanvas_settings', array(
			'type' => 'array', 'sanitize_callback' => array( $this, 'sanitize_settings' ),
			'default' => array( 'default_unit' => 'px', 'enable_debug' => 0 ),
		) );
		add_settings_section( 'seatcanvas_general', __( 'General settings', 'seatcanvas' ), '__return_false', 'seatcanvas-settings' );
		add_settings_field( 'seatcanvas_default_unit', __( 'Default chart unit', 'seatcanvas' ), array( $this, 'render_unit_field' ), 'seatcanvas-settings', 'seatcanvas_general' );
		add_settings_field( 'seatcanvas_debug', __( 'Debug logging', 'seatcanvas' ), array( $this, 'render_debug_field' ), 'seatcanvas-settings', 'seatcanvas_general' );
	}
	public function sanitize_settings( $input ) {
		$input = is_array( $input ) ? $input : array();
		return array(
			'default_unit' => isset( $input['default_unit'] ) && in_array( $input['default_unit'], array( 'px', 'm' ), true ) ? $input['default_unit'] : 'px',
			'enable_debug' => empty( $input['enable_debug'] ) ? 0 : 1,
		);
	}
	public function render_unit_field() {
		$options = get_option( 'seatcanvas_settings', array() );
		$value = isset( $options['default_unit'] ) ? $options['default_unit'] : 'px';
		echo '<select name="seatcanvas_settings[default_unit]">';
		echo '<option value="px" ' . selected( $value, 'px', false ) . '>' . esc_html__( 'Pixels', 'seatcanvas' ) . '</option>';
		echo '<option value="m" ' . selected( $value, 'm', false ) . '>' . esc_html__( 'Metres', 'seatcanvas' ) . '</option>';
		echo '</select>';
	}
	public function render_debug_field() {
		$options = get_option( 'seatcanvas_settings', array() );
		echo '<label><input type="checkbox" name="seatcanvas_settings[enable_debug]" value="1" ' . checked( ! empty( $options['enable_debug'] ), true, false ) . ' /> ';
		esc_html_e( 'Enable diagnostic logging (no customer data is recorded).', 'seatcanvas' );
		echo '</label>';
	}
	public function render_dashboard() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) {
			wp_die( esc_html__( 'You are not allowed to manage SeatCanvas.', 'seatcanvas' ) );
		}
		$charts = Chart_Repository::list_charts( get_current_user_id(), true );
		$notice = isset( $_GET['seatcanvas_notice'] ) ? sanitize_key( wp_unslash( $_GET['seatcanvas_notice'] ) ) : '';
		?>
		<div class="wrap sc-admin">
			<h1><?php esc_html_e( 'SeatCanvas', 'seatcanvas' ); ?></h1>
			<?php if ( 'created' === $notice ) : ?><div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'Chart draft created.', 'seatcanvas' ); ?></p></div><?php elseif ( 'create_failed' === $notice ) : ?><div class="notice notice-error"><p><?php esc_html_e( 'The chart draft could not be created. Check the title and try again.', 'seatcanvas' ); ?></p></div><?php endif; ?>
			<p class="sc-admin-intro"><?php esc_html_e( 'Manage venue charts, publish revisions and open the visual editor.', 'seatcanvas' ); ?></p>
			<p><a class="button button-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas-editor' ) ); ?>"><?php esc_html_e( 'Open venue editor', 'seatcanvas' ); ?></a></p>
			<h2><?php esc_html_e( 'Create a chart draft', 'seatcanvas' ); ?></h2>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="seatcanvas_create_chart" />
				<?php wp_nonce_field( 'seatcanvas_create_chart' ); ?>
				<label for="seatcanvas-chart-title"><?php esc_html_e( 'Chart title', 'seatcanvas' ); ?></label>
				<input id="seatcanvas-chart-title" name="chart_title" type="text" class="regular-text" maxlength="190" required />
				<?php submit_button( __( 'Create draft', 'seatcanvas' ), 'primary', 'submit', false ); ?>
			</form>
			<h2><?php esc_html_e( 'Charts', 'seatcanvas' ); ?></h2>
			<?php if ( empty( $charts ) ) : ?>
				<p><?php esc_html_e( 'No charts have been created yet.', 'seatcanvas' ); ?></p>
			<?php else : ?>
				<table class="widefat striped"><thead><tr><th><?php esc_html_e( 'Title', 'seatcanvas' ); ?></th><th><?php esc_html_e( 'Status', 'seatcanvas' ); ?></th><th><?php esc_html_e( 'Updated', 'seatcanvas' ); ?></th></tr></thead><tbody>
				<?php foreach ( $charts as $chart ) : ?>
					<tr><td data-label="<?php esc_attr_e( 'Title', 'seatcanvas' ); ?>"><a href="<?php echo esc_url( add_query_arg( array( 'page' => 'seatcanvas-editor', 'chart_id' => $chart->id ), admin_url( 'admin.php' ) ) ); ?>"><?php echo esc_html( $chart->title ); ?></a></td><td data-label="<?php esc_attr_e( 'Status', 'seatcanvas' ); ?>"><?php echo esc_html( $chart->status ); ?></td><td data-label="<?php esc_attr_e( 'Updated', 'seatcanvas' ); ?>"><?php echo esc_html( get_date_from_gmt( $chart->updated_at, get_option( 'date_format' ) . ' ' . get_option( 'time_format' ) ) ); ?></td></tr>
				<?php endforeach; ?>
				</tbody></table>
			<?php endif; ?>
		</div>
		<?php
	}
	public function handle_create_chart() {
		if ( ! current_user_can( 'edit_seatcanvas_charts' ) ) {
			wp_die( esc_html__( 'You are not allowed to create charts.', 'seatcanvas' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'seatcanvas_create_chart' );
		$title = isset( $_POST['chart_title'] ) ? sanitize_text_field( wp_unslash( $_POST['chart_title'] ) ) : '';
		$options = get_option( 'seatcanvas_settings', array() );
		$unit = isset( $options['default_unit'] ) && in_array( $options['default_unit'], array( 'px', 'm' ), true ) ? $options['default_unit'] : 'px';
		$document = array(
			'schema_version' => 1, 'chart' => array( 'title' => $title, 'unit' => $unit ),
			'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array(),
		);
		$result = Chart_Repository::create_draft( $title, $document, get_current_user_id() );
		wp_safe_redirect( add_query_arg( 'seatcanvas_notice', is_wp_error( $result ) ? 'create_failed' : 'created', admin_url( 'admin.php?page=seatcanvas' ) ) );
		exit;
	}
	public function render_settings() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) {
			wp_die( esc_html__( 'You are not allowed to manage SeatCanvas.', 'seatcanvas' ) );
		}
		?>
		<div class="wrap sc-admin"><h1><?php esc_html_e( 'SeatCanvas settings', 'seatcanvas' ); ?></h1>
			<form action="options.php" method="post">
				<?php settings_fields( 'seatcanvas_settings_group' ); do_settings_sections( 'seatcanvas-settings' ); submit_button(); ?>
			</form>
			<?php Integrations::render_catalog(); ?>
			<p><?php esc_html_e( 'Deactivation and uninstall do not delete chart data. Destructive cleanup will require a future explicit opt-in.', 'seatcanvas' ); ?></p>
		</div>
		<?php
	}
}
