<?php
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Admin {
	public function register_hooks() {
		add_action( 'admin_menu', array( $this, 'register_menu' ) );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_post_seatcanvas_create_chart', array( $this, 'handle_create_chart' ) );
		add_filter( 'option_page_capability_seatcanvas_settings_group', array( $this, 'settings_capability' ) );
	}
	public function settings_capability() {
		return 'manage_seatcanvas';
	}
	public function register_menu() {
		add_menu_page( __( 'SeatCanvas', 'seatcanvas' ), __( 'SeatCanvas', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas', array( $this, 'render_dashboard' ), 'dashicons-layout', 58 );
		add_submenu_page( 'seatcanvas', __( 'Settings', 'seatcanvas' ), __( 'Settings', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-settings', array( $this, 'render_settings' ) );
		add_submenu_page( 'seatcanvas', __( 'LatePoint links', 'seatcanvas' ), __( 'LatePoint links', 'seatcanvas' ), 'manage_seatcanvas', 'seatcanvas-latepoint', array( 'SeatCanvas\LatePoint_Bridge', 'render_links' ) );
	}
	public function register_settings() {
		register_setting( 'seatcanvas_settings_group', 'seatcanvas_settings', array(
			'type' => 'array', 'sanitize_callback' => array( $this, 'sanitize_settings' ),
			'default' => array( 'default_unit' => 'px', 'enable_debug' => 0, 'latepoint_enabled' => 0 ),
		) );
		add_settings_section( 'seatcanvas_general', __( 'General settings', 'seatcanvas' ), '__return_false', 'seatcanvas-settings' );
		add_settings_field( 'seatcanvas_default_unit', __( 'Default chart unit', 'seatcanvas' ), array( $this, 'render_unit_field' ), 'seatcanvas-settings', 'seatcanvas_general' );
		add_settings_field( 'seatcanvas_debug', __( 'Debug logging', 'seatcanvas' ), array( $this, 'render_debug_field' ), 'seatcanvas-settings', 'seatcanvas_general' );
		add_settings_section( 'seatcanvas_integrations', __( 'Integrations', 'seatcanvas' ), '__return_false', 'seatcanvas-settings' );
		add_settings_field( 'seatcanvas_latepoint', __( 'LatePoint integration', 'seatcanvas' ), array( $this, 'render_latepoint_field' ), 'seatcanvas-settings', 'seatcanvas_integrations' );
	}
	public function sanitize_settings( $input ) {
		$input = is_array( $input ) ? $input : array();
		return array(
			'default_unit' => isset( $input['default_unit'] ) && in_array( $input['default_unit'], array( 'px', 'm' ), true ) ? $input['default_unit'] : 'px',
			'enable_debug' => empty( $input['enable_debug'] ) ? 0 : 1,
			'latepoint_enabled' => empty( $input['latepoint_enabled'] ) ? 0 : 1,
		);
	}
	public function render_latepoint_field() {
		$options = get_option( 'seatcanvas_settings', array() );
		$compatibility = LatePoint_Bridge::compatibility_status();
		$messages = array(
			'missing' => __( 'LatePoint core is not detected.', 'seatcanvas' ),
			'supported' => __( 'LatePoint 5.7.11 detected. Source interfaces reviewed. Booking lifecycle still requires runtime verification.', 'seatcanvas' ),
			'unverified' => __( 'A different LatePoint version is detected. Its booking interfaces have not been reviewed.', 'seatcanvas' ),
		);
		?>
		<style>
			.sc-setting-switch{display:inline-flex;align-items:center;gap:10px;font-weight:600}
			.sc-setting-switch input{position:absolute;opacity:0;width:1px;height:1px}
			.sc-setting-switch-track{display:inline-block;width:42px;height:24px;border-radius:14px;background:#72777c;position:relative}
			.sc-setting-switch-track:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:white}
			.sc-setting-switch input:checked + .sc-setting-switch-track{background:#2271b1}
			.sc-setting-switch input:checked + .sc-setting-switch-track:after{left:21px}
			.sc-setting-switch input:focus-visible + .sc-setting-switch-track{outline:2px solid #2271b1;outline-offset:3px}
		</style>
		<label class="sc-setting-switch"><input type="checkbox" role="switch" name="seatcanvas_settings[latepoint_enabled]" value="1" <?php checked( ! empty( $options['latepoint_enabled'] ) ); ?> />
			<span class="sc-setting-switch-track" aria-hidden="true"></span><?php esc_html_e( 'Enable LatePoint integration setup', 'seatcanvas' ); ?></label>
		<p class="description"><?php esc_html_e( 'Shows the Seat Charts menu and link configuration when LatePoint is active. Booking enforcement remains unavailable until the LatePoint lifecycle adapter is verified.', 'seatcanvas' ); ?></p>
		<p class="description"><?php echo esc_html( $messages[ $compatibility ] ); ?></p>
		<p><a href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas-latepoint' ) ); ?>"><?php esc_html_e( 'Manage LatePoint link drafts', 'seatcanvas' ); ?></a></p>
		<?php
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
		<div class="wrap">
			<h1><?php esc_html_e( 'SeatCanvas', 'seatcanvas' ); ?></h1>
			<?php if ( 'created' === $notice ) : ?><div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'Chart draft created.', 'seatcanvas' ); ?></p></div><?php elseif ( 'create_failed' === $notice ) : ?><div class="notice notice-error"><p><?php esc_html_e( 'The chart draft could not be created. Check the title and try again.', 'seatcanvas' ); ?></p></div><?php endif; ?>
			<p><?php esc_html_e( 'Standalone seat-chart workspace foundation. The visual editor is scheduled for the next development phase.', 'seatcanvas' ); ?></p>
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
					<tr><td><?php echo esc_html( $chart->title ); ?></td><td><?php echo esc_html( $chart->status ); ?></td><td><?php echo esc_html( get_date_from_gmt( $chart->updated_at, get_option( 'date_format' ) . ' ' . get_option( 'time_format' ) ) ); ?></td></tr>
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
		<div class="wrap"><h1><?php esc_html_e( 'SeatCanvas settings', 'seatcanvas' ); ?></h1>
			<form action="options.php" method="post">
				<?php settings_fields( 'seatcanvas_settings_group' ); do_settings_sections( 'seatcanvas-settings' ); submit_button(); ?>
			</form>
			<p><?php esc_html_e( 'Deactivation and uninstall do not delete chart data. Destructive cleanup will require a future explicit opt-in.', 'seatcanvas' ); ?></p>
		</div>
		<?php
	}
}
