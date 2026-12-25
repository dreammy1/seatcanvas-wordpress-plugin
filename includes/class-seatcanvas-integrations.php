<?php
/**
 * Integration catalog and local development activation.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class Integrations {
	public static function register() {
		add_action( 'admin_post_seatcanvas_integration_state', array( __CLASS__, 'save_state' ) );
	}
	public static function state() {
		$value = get_option( 'seatcanvas_latepoint_state', array() );
		return array(
			'activated' => ! empty( $value['activated'] ),
			'enabled'   => ! empty( $value['activated'] ) && ! empty( $value['enabled'] ),
		);
	}
	public static function save_state() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) {
			wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'seatcanvas_integration_state' );
		$state = self::state();
		$operation = isset( $_POST['operation'] ) && is_string( $_POST['operation'] ) ? sanitize_key( wp_unslash( $_POST['operation'] ) ) : '';
		$notice = 'invalid';
		if ( 'activate' === $operation ) {
			$code = isset( $_POST['activation_code'] ) && is_string( $_POST['activation_code'] ) ? trim( wp_unslash( $_POST['activation_code'] ) ) : '';
			// Development-only activation. Replace with server-side license verification before commercial release.
			if ( hash_equals( hash( 'sha256', 'sml_1234' ), hash( 'sha256', $code ) ) ) {
				$state = array( 'activated' => true, 'enabled' => true );
				$notice = 'enabled';
			}
		} elseif ( 'disable' === $operation && $state['activated'] ) {
			$state['enabled'] = false;
			$notice = 'disabled';
		} elseif ( 'enable' === $operation && $state['activated'] ) {
			$state['enabled'] = true;
			$notice = 'enabled';
		}
		if ( 'invalid' !== $notice ) { update_option( 'seatcanvas_latepoint_state', $state, false ); }
		wp_safe_redirect( add_query_arg( array( 'page' => 'seatcanvas-settings', 'integration_notice' => $notice ), admin_url( 'admin.php' ) ) );
		exit;
	}
	public static function render_catalog() {
		$state = self::state();
		$notice = isset( $_GET['integration_notice'] ) && is_string( $_GET['integration_notice'] ) ? sanitize_key( wp_unslash( $_GET['integration_notice'] ) ) : '';
		$messages = array(
			'enabled' => __( 'LatePoint setup is enabled. The new menu items are now available.', 'seatcanvas' ),
			'disabled' => __( 'LatePoint setup is disabled. Saved links are retained.', 'seatcanvas' ),
			'invalid' => __( 'Activation failed. Check the test activation code.', 'seatcanvas' ),
		);
		?>
		<section class="sc-integration-catalog" aria-labelledby="sc-integrations-title">
			<h2 id="sc-integrations-title"><?php esc_html_e( 'Integrations', 'seatcanvas' ); ?></h2>
			<p class="sc-admin-intro"><?php esc_html_e( 'Activate an optional add-on to configure connections to your booking platform.', 'seatcanvas' ); ?></p>
			<?php if ( isset( $messages[ $notice ] ) ) : ?>
				<div class="notice <?php echo 'invalid' === $notice ? 'notice-error' : 'notice-success'; ?>"><p><?php echo esc_html( $messages[ $notice ] ); ?></p></div>
			<?php endif; ?>
			<div class="sc-integration-grid">
				<article class="sc-integration-card">
					<div class="sc-integration-heading">
						<span class="sc-integration-icon" aria-hidden="true">LP</span>
						<span class="sc-integration-status"><?php echo esc_html( $state['enabled'] ? __( 'Enabled', 'seatcanvas' ) : ( $state['activated'] ? __( 'Disabled', 'seatcanvas' ) : __( 'Not activated', 'seatcanvas' ) ) ); ?></span>
					</div>
					<h3><?php esc_html_e( 'LatePoint Integration Add-on', 'seatcanvas' ); ?></h3>
					<p><?php esc_html_e( 'Configure published seat charts and category pricing for LatePoint services and events.', 'seatcanvas' ); ?></p>
					<p class="description"><?php
						$compatibility = LatePoint_Bridge::compatibility_status();
						echo esc_html( 'active' === $compatibility
							? sprintf( __( 'LatePoint is active (version %s). Booking lifecycle verification is still required.', 'seatcanvas' ), LATEPOINT_VERSION )
							: ( 'active_missing_models' === $compatibility ? __( 'LatePoint is active, but its public service model is unavailable.', 'seatcanvas' ) : __( 'LatePoint is not active.', 'seatcanvas' ) ) );
					?></p>
					<p class="sc-integration-price">$10 <small><?php esc_html_e( 'Add-on', 'seatcanvas' ); ?></small></p>
					<form class="sc-integration-action" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="seatcanvas_integration_state">
						<?php wp_nonce_field( 'seatcanvas_integration_state' ); ?>
						<?php if ( ! $state['activated'] ) : ?>
							<label for="sc-lp-code"><?php esc_html_e( 'Activation code', 'seatcanvas' ); ?></label>
							<input id="sc-lp-code" name="activation_code" type="password" autocomplete="off" required>
							<small><?php esc_html_e( 'Development activation only. License server verification is not connected.', 'seatcanvas' ); ?></small>
							<button class="button button-primary" name="operation" value="activate"><?php esc_html_e( 'Activate & enable', 'seatcanvas' ); ?></button>
						<?php else : ?>
							<button class="button button-primary" name="operation" value="<?php echo $state['enabled'] ? 'disable' : 'enable'; ?>"><?php echo esc_html( $state['enabled'] ? __( 'Disable', 'seatcanvas' ) : __( 'Enable', 'seatcanvas' ) ); ?></button>
						<?php endif; ?>
						<a class="button" href="#"><?php esc_html_e( 'Buy now', 'seatcanvas' ); ?></a>
					</form>
					<?php if ( $state['enabled'] ) : ?>
						<p><a href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas-latepoint' ) ); ?>"><?php esc_html_e( 'LatePoint link setup', 'seatcanvas' ); ?></a></p>
					<?php endif; ?>
				</article>
				<?php
				$upcoming = array(
					'Booknetic' => array( 'BK', __( 'Appointment booking integration.', 'seatcanvas' ) ),
					'Amelia'    => array( 'AM', __( 'Appointment and event booking integration.', 'seatcanvas' ) ),
					'CredoQ'    => array( 'CQ', __( 'Booking platform integration.', 'seatcanvas' ) ),
				);
				foreach ( $upcoming as $name => $details ) :
					?>
					<article class="sc-integration-card sc-integration-upcoming">
						<div class="sc-integration-heading">
							<span class="sc-integration-icon" aria-hidden="true"><?php echo esc_html( $details[0] ); ?></span>
							<span class="sc-integration-status"><?php esc_html_e( 'Coming soon', 'seatcanvas' ); ?></span>
						</div>
						<h3><?php echo esc_html( $name . ' ' . __( 'Integration Add-on', 'seatcanvas' ) ); ?></h3>
						<p><?php echo esc_html( $details[1] ); ?></p>
						<button class="button" type="button" disabled><?php esc_html_e( 'Coming soon', 'seatcanvas' ); ?></button>
					</article>
				<?php endforeach; ?>
			</div>
		</section>
		<?php
	}
}
