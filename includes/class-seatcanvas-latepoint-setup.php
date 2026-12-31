<?php
/**
 * Guided LatePoint link configuration. Each target owns a separate binding.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class LatePoint_Setup {
	public static function currencies() {
		// These currencies all use two decimal minor units.
		return array( 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'NZD', 'SGD', 'CHF' );
	}
	public static function amount_minor( $value ) {
		if ( ! is_string( $value ) || ! preg_match( '/^\d{1,7}(?:\.\d{1,2})?$/D', $value ) ) { return null; }
		$parts = explode( '.', $value );
		$minor = (int) $parts[0] * 100 + (int) str_pad( $parts[1] ?? '', 2, '0' );
		return $minor <= 100000000 ? $minor : null;
	}
	public static function targets( $type ) {
		if ( 'active' !== LatePoint_Bridge::compatibility_status() ) { return array(); }
		if ( 'service' === $type && class_exists( 'OsServiceModel' ) ) {
			$model = new \OsServiceModel();
			if ( ! method_exists( $model, 'should_be_active' ) ) { return array(); }
			$model = $model->should_be_active();
		} elseif ( 'event' === $type && class_exists( 'OsEventModel' ) ) {
			$model = new \OsEventModel();
			if ( ! method_exists( $model, 'should_be_published' ) ) { return array(); }
			$model = $model->should_be_published();
		} else { return array(); }
		$result = array();
		foreach ( (array) $model->get_results() as $item ) {
			if ( ! empty( $item->id ) ) { $result[ (int) $item->id ] = (string) $item->name; }
		}
		return $result;
	}
	public static function categories( $chart_id ) {
		$chart = Chart_Repository::get_chart( $chart_id );
		if ( ! $chart || 'archived' === $chart->status || ! $chart->current_published_revision_id ) { return null; }
		$revision = Chart_Repository::get_revision( $chart->current_published_revision_id );
		if ( ! $revision || 'published' !== $revision->revision_type ) { return null; }
		$doc = json_decode( $revision->document, true );
		$categories = array();
		foreach ( $doc['metadata']['categories'] ?? array() as $category ) {
			if ( isset( $category['id'], $category['name'] ) && is_string( $category['id'] ) ) {
				$categories[ $category['id'] ] = (string) $category['name'];
			}
		}
		return array( 'revision' => (int) $revision->id, 'categories' => $categories );
	}
	public static function price_config( $raw, $category_ids, $currency ) {
		if ( ! is_array( $raw ) || ! in_array( $currency, self::currencies(), true ) ) { return null; }
		$default = self::amount_minor( $raw['default'] ?? null );
		// An empty repeater is valid when the default price is used for every seat.
		if ( null === $default || ( isset( $raw['rows'] ) && ( ! is_array( $raw['rows'] ) || count( $raw['rows'] ) > 500 ) ) ) { return null; }
		$prices = array();
		foreach ( $raw['rows'] ?? array() as $row ) {
			if ( ! is_array( $row ) || ! isset( $row['categories'] ) || ! is_array( $row['categories'] ) || ! $row['categories'] ) { return null; }
			$amount = self::amount_minor( $row['amount'] ?? null );
			if ( null === $amount ) { return null; }
			foreach ( $row['categories'] as $id ) {
				if ( ! is_string( $id ) || ! array_key_exists( $id, $category_ids ) || isset( $prices[ $id ] ) ) { return null; }
				$prices[ $id ] = $amount;
			}
		}
		return Seat_Pricing::validate( array( 'currency' => $currency, 'categories' => $prices, 'default_minor' => $default ) );
	}
	private static function post_text( $value ) {
		return is_string( $value ) ? sanitize_text_field( wp_unslash( $value ) ) : '';
	}
	private static function redirect( $notice, $args = array() ) {
		wp_safe_redirect( add_query_arg( array_merge( array( 'page' => 'seatcanvas-latepoint', 'sc_notice' => $notice ), $args ), admin_url( 'admin.php' ) ) );
		exit;
	}
	public static function save() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ), '', array( 'response' => 403 ) ); }
		check_admin_referer( 'seatcanvas_latepoint_save' );
		if ( ! LatePoint_Bridge::enabled() ) { self::redirect( 'disabled' ); }
		$type = self::post_text( $_POST['target_type'] ?? '' );
		$ids = isset( $_POST['target_ids'] ) && is_array( $_POST['target_ids'] ) ? array_unique( array_map( 'absint', $_POST['target_ids'] ) ) : array();
		$chart_id = absint( $_POST['chart_id'] ?? 0 );
		$chart = self::categories( $chart_id );
		$currency = self::post_text( $_POST['currency'] ?? '' );
		$minutes = absint( $_POST['minutes'] ?? 10 );
		$max = absint( $_POST['max_seats'] ?? 8 );
		$edit = absint( $_POST['binding_id'] ?? 0 );
		$targets = self::targets( $type );
		if ( ! $chart || ! $ids || count( $ids ) > 100 || ! in_array( $type, array( 'service', 'event' ), true ) ||
			$minutes < 1 || $minutes > 30 || $max < 1 || $max > 100 || ( $edit && count( $ids ) !== 1 ) ) { self::redirect( 'invalid' ); }
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		$raw_prices = isset( $_POST['pricing'] ) && is_array( $_POST['pricing'] ) ? wp_unslash( $_POST['pricing'] ) : array();
		$configs = array();
		foreach ( $ids as $id ) {
			if ( ! isset( $targets[ $id ] ) ) { self::redirect( 'target_missing' ); }
			$existing = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE provider = 'latepoint' AND target_type = %s AND target_id = %d", $type, $id ) );
			if ( ( $existing && (int) $existing !== $edit ) || ( $edit && (int) $existing !== $edit ) ) { self::redirect( 'exists' ); }
			$config = self::price_config( $raw_prices[ $id ] ?? null, $chart['categories'], $currency );
			if ( null === $config || is_wp_error( $config ) ) { self::redirect( 'price_invalid' ); }
			$configs[ $id ] = $config;
		}
		$subject = self::post_text( $_POST['mail_subject'] ?? '' );
		$body = isset( $_POST['mail_body'] ) && is_string( $_POST['mail_body'] ) ? sanitize_textarea_field( wp_unslash( $_POST['mail_body'] ) ) : '';
		$mail = array( 'enabled' => ! empty( $_POST['mail_enabled'] ), 'subject' => $subject, 'body' => $body );
		$done = 0;
		foreach ( $configs as $id => $config ) {
			// Links stay inactive until the provider booking lifecycle is verified.
			$result = Reservation_Service::configure( 'latepoint', $type, (int) $id, $chart_id, $chart['revision'], $config, $minutes, $max, false );
			if ( is_wp_error( $result ) ) { self::redirect( $done ? 'partial' : 'invalid' ); }
			update_option( 'seatcanvas_latepoint_mail_' . $result, $mail, false );
			++$done;
		}
		self::redirect( 'saved' );
	}
	public static function render() {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { wp_die( esc_html__( 'Permission denied.', 'seatcanvas' ) ); }
		if ( ! LatePoint_Bridge::enabled() ) { wp_die( esc_html__( 'Enable the LatePoint add-on in Settings first.', 'seatcanvas' ) ); }
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_bindings';
		$links = (array) $wpdb->get_results( "SELECT * FROM {$table} WHERE provider = 'latepoint' ORDER BY target_type, target_id" );
		$edit_id = absint( $_GET['edit'] ?? 0 );
		$edit = null;
		foreach ( $links as $link ) { if ( (int) $link->id === $edit_id ) { $edit = $link; break; } }
		$is_form = isset( $_GET['new'] ) || $edit;
		$type = $edit ? $edit->target_type : ( isset( $_GET['type'] ) && 'event' === $_GET['type'] ? 'event' : 'service' );
		$selected_target = $edit ? (int) $edit->target_id : absint( $_GET['target_id'] ?? 0 );
		$targets = self::targets( $type );
		$charts = array();
		foreach ( Chart_Repository::list_charts( get_current_user_id(), true, 100 ) as $chart ) {
			$data = self::categories( $chart->id );
			if ( $data ) { $charts[ $chart->id ] = array_merge( $data, array( 'title' => $chart->title ) ); }
		}
		$notice = isset( $_GET['sc_notice'] ) ? sanitize_key( wp_unslash( $_GET['sc_notice'] ) ) : '';
		$messages = array(
			'saved' => __( 'Link configuration saved as a draft.', 'seatcanvas' ),
			'removed' => __( 'Link draft removed.', 'seatcanvas' ),
			'blocked' => __( 'Seat blocked.', 'seatcanvas' ), 'unblocked' => __( 'Seat unblocked.', 'seatcanvas' ),
			'disabled' => __( 'Enable the LatePoint add-on in Settings first.', 'seatcanvas' ),
			'target_missing' => __( 'A target is unavailable or the installed LatePoint public model interface could not verify it.', 'seatcanvas' ),
			'exists' => __( 'A selected target already has a link. Edit its existing link instead.', 'seatcanvas' ),
			'price_invalid' => __( 'Check prices and category selections. Each category may appear once per target.', 'seatcanvas' ),
			'partial' => __( 'Some links were saved before an error occurred. Review the list before retrying.', 'seatcanvas' ),
			'invalid' => __( 'The operation failed. Check the configuration and active reservations or seat blocks.', 'seatcanvas' ),
		);
		?>
		<div class="wrap sc-admin sc-lp-setup">
			<h1><?php esc_html_e( 'LatePoint link setup', 'seatcanvas' ); ?></h1>
			<p class="sc-admin-intro"><?php esc_html_e( 'Connect published charts to services or events and configure seat prices for each target.', 'seatcanvas' ); ?></p>
			<?php if ( isset( $messages[ $notice ] ) ) : ?><div class="notice <?php echo in_array( $notice, array( 'saved', 'removed', 'blocked', 'unblocked' ), true ) ? 'notice-success' : 'notice-error'; ?>"><p><?php echo esc_html( $messages[ $notice ] ); ?></p></div><?php endif; ?>
			<p class="sc-lp-notice"><?php esc_html_e( 'Setup saves drafts. Booking enforcement and confirmation email delivery remain unavailable until the LatePoint lifecycle adapter is verified.', 'seatcanvas' ); ?></p>
			<?php if ( ! $is_form ) : ?>
				<p><a class="button button-primary" href="<?php echo esc_url( add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'new' => 1 ), admin_url( 'admin.php' ) ) ); ?>"><?php esc_html_e( 'Add new link', 'seatcanvas' ); ?></a></p>
				<h2><?php esc_html_e( 'Saved links', 'seatcanvas' ); ?></h2>
				<?php if ( ! $links ) : ?><p><?php esc_html_e( 'No links have been created yet.', 'seatcanvas' ); ?></p><?php endif; ?>
				<?php foreach ( $links as $link ) : ?>
					<section class="sc-lp-link"><strong><?php echo esc_html( ucfirst( $link->target_type ) . ' #' . $link->target_id ); ?></strong>
					<p><?php echo esc_html( 'Chart #' . $link->chart_id . ' · Revision #' . $link->revision_id . ' · ' . ( $link->enabled ? 'Active' : 'Draft' ) ); ?></p>
					<a class="button" href="<?php echo esc_url( add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'edit' => $link->id ), admin_url( 'admin.php' ) ) ); ?>"><?php esc_html_e( 'Edit', 'seatcanvas' ); ?></a>
					<a class="button" href="<?php echo esc_url( add_query_arg( array( 'page' => 'seatcanvas-latepoint', 'block_binding' => $link->id ), admin_url( 'admin.php' ) ) ); ?>"><?php esc_html_e( 'Manage seat blocks', 'seatcanvas' ); ?></a>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="seatcanvas_latepoint_remove"><input type="hidden" name="binding_id" value="<?php echo esc_attr( $link->id ); ?>">
						<?php wp_nonce_field( 'seatcanvas_latepoint_remove' ); ?><button class="button"><?php esc_html_e( 'Remove draft', 'seatcanvas' ); ?></button>
					</form></section>
				<?php endforeach; ?>
			<?php else :
				$old = $edit ? json_decode( $edit->price_config, true ) : array();
				$mail = $edit ? get_option( 'seatcanvas_latepoint_mail_' . $edit->id, array() ) : array();
				?>
				<?php if ( $edit && isset( $charts[ $edit->chart_id ] ) && (int) $edit->revision_id !== $charts[ $edit->chart_id ]['revision'] ) : ?>
					<p class="sc-lp-notice"><?php esc_html_e( 'A newer published chart revision exists. Saving this link will use the latest revision and its categories.', 'seatcanvas' ); ?></p>
				<?php endif; ?>
				<?php if ( ! $edit ) : ?>
				<form method="get" class="sc-lp-type"><input type="hidden" name="page" value="seatcanvas-latepoint"><input type="hidden" name="new" value="1">
					<label for="sc-lp-type"><?php esc_html_e( 'Connection with', 'seatcanvas' ); ?></label>
					<select id="sc-lp-type" name="type"><option value="service" <?php selected( $type, 'service' ); ?>><?php esc_html_e( 'Services', 'seatcanvas' ); ?></option><option value="event" <?php selected( $type, 'event' ); ?>><?php esc_html_e( 'Events', 'seatcanvas' ); ?></option></select>
					<button class="button"><?php esc_html_e( 'Load targets', 'seatcanvas' ); ?></button>
				</form>
				<?php endif; ?>
				<form id="sc-lp-form" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="seatcanvas_latepoint_save">
					<input type="hidden" name="target_type" value="<?php echo esc_attr( $type ); ?>">
					<input type="hidden" name="binding_id" value="<?php echo esc_attr( $edit_id ); ?>">
					<?php wp_nonce_field( 'seatcanvas_latepoint_save' ); ?>
					<fieldset><legend><?php esc_html_e( 'Available services or events', 'seatcanvas' ); ?></legend>
					<?php if ( ! $targets ) : ?><p><?php esc_html_e( 'No active targets were found. Activate LatePoint, publish a service or event, or check that its public model interface is available.', 'seatcanvas' ); ?></p><?php endif; ?>
					<div class="sc-lp-choices">
					<?php foreach ( $targets as $id => $name ) : if ( $edit && (int) $edit->target_id !== $id ) { continue; } ?>
						<label><input type="checkbox" name="target_ids[]" value="<?php echo esc_attr( $id ); ?>" <?php checked( $selected_target === $id ); ?>> <?php echo esc_html( $name . ' · #' . $id ); ?></label>
					<?php endforeach; ?></div></fieldset>
					<fieldset><legend><?php esc_html_e( 'Published seat chart', 'seatcanvas' ); ?></legend><div class="sc-lp-choices">
					<?php foreach ( $charts as $id => $chart ) : ?>
						<label><input type="radio" name="chart_id" value="<?php echo esc_attr( $id ); ?>" required <?php checked( $edit && (int) $edit->chart_id === $id ); ?>> <?php echo esc_html( $chart['title'] ); ?></label>
					<?php endforeach; ?></div>
					<?php if ( ! $charts ) : ?><p><?php esc_html_e( 'Publish a chart before creating a link.', 'seatcanvas' ); ?></p><?php endif; ?></fieldset>
					<fieldset><legend><?php esc_html_e( 'Pricing configuration', 'seatcanvas' ); ?></legend>
						<label for="sc-lp-currency"><?php esc_html_e( 'Currency', 'seatcanvas' ); ?></label>
						<select id="sc-lp-currency" name="currency"><?php foreach ( self::currencies() as $currency ) : ?><option <?php selected( $old['currency'] ?? 'USD', $currency ); ?>><?php echo esc_html( $currency ); ?></option><?php endforeach; ?></select>
						<p><?php esc_html_e( 'Choose a target below to assign prices to its chart categories.', 'seatcanvas' ); ?></p>
						<div id="sc-lp-target-tabs"></div><div id="sc-lp-price-panels"></div>
					</fieldset>
					<fieldset><legend><?php esc_html_e( 'Confirmation email', 'seatcanvas' ); ?></legend>
						<label><input type="checkbox" name="mail_enabled" value="1" <?php checked( ! empty( $mail['enabled'] ) ); ?>> <?php esc_html_e( 'Save an email template for this link', 'seatcanvas' ); ?></label>
						<label class="sc-lp-input"><?php esc_html_e( 'Subject', 'seatcanvas' ); ?><input name="mail_subject" maxlength="190" value="<?php echo esc_attr( $mail['subject'] ?? '' ); ?>"></label>
						<label class="sc-lp-input"><?php esc_html_e( 'Message', 'seatcanvas' ); ?><textarea name="mail_body" rows="4" maxlength="5000"><?php echo esc_textarea( $mail['body'] ?? '' ); ?></textarea></label>
					</fieldset>
					<fieldset><legend><?php esc_html_e( 'Reservation limits', 'seatcanvas' ); ?></legend>
						<label><?php esc_html_e( 'Hold minutes', 'seatcanvas' ); ?> <input type="number" name="minutes" min="1" max="30" value="<?php echo esc_attr( $edit ? $edit->hold_minutes : 10 ); ?>" required></label>
						<label><?php esc_html_e( 'Maximum seats', 'seatcanvas' ); ?> <input type="number" name="max_seats" min="1" max="100" value="<?php echo esc_attr( $edit ? $edit->max_seats : 8 ); ?>" required></label>
					</fieldset>
					<noscript><p><?php esc_html_e( 'JavaScript is required for the category pricing editor.', 'seatcanvas' ); ?></p></noscript>
					<p><button class="button button-primary" type="submit" id="sc-lp-save"><?php esc_html_e( 'Save link configuration', 'seatcanvas' ); ?></button>
					<a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas-latepoint' ) ); ?>"><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></a></p>
				</form>
				<script type="application/json" id="sc-lp-data"><?php echo wp_json_encode( array( 'targets' => (object) $targets, 'charts' => (object) $charts, 'old' => $old, 'oldChart' => $edit ? (string) $edit->chart_id : '' ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
			<?php endif; ?>
		</div>
		<?php
	}
}
