<?php
/**
 * Activation, schema migrations and capabilities.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Activator {
	const DB_VERSION_OPTION = 'seatcanvas_schema_version';
	public static function activate() {
		self::migrate();
		$role = get_role( 'administrator' );
		if ( $role ) {
			foreach ( array( 'manage_seatcanvas', 'edit_seatcanvas_charts', 'publish_seatcanvas_charts' ) as $cap ) {
				$role->add_cap( $cap );
			}
		}
	}
	public static function deactivate() {
		// Deactivation deliberately preserves all chart and settings data.
	}
	public static function migrate() {
		$installed = get_option( self::DB_VERSION_OPTION, '0.0.0' );
		if ( version_compare( $installed, SEATCANVAS_SCHEMA_VERSION, '>=' ) ) {
			return;
		}
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$collate = $wpdb->get_charset_collate();
		$charts = $wpdb->prefix . 'seatcanvas_charts';
		$revisions = $wpdb->prefix . 'seatcanvas_revisions';
		$audit = $wpdb->prefix . 'seatcanvas_audit';
		$bindings = $wpdb->prefix . 'seatcanvas_bindings';
		$reservations = $wpdb->prefix . 'seatcanvas_reservations';
		$units = $wpdb->prefix . 'seatcanvas_reservation_units';
		$blocks = $wpdb->prefix . 'seatcanvas_seat_blocks';
		dbDelta( "CREATE TABLE {$charts} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			chart_uuid char(36) NOT NULL,
			title varchar(190) NOT NULL,
			status varchar(20) NOT NULL DEFAULT 'draft',
			current_draft_revision_id bigint(20) unsigned DEFAULT NULL,
			current_published_revision_id bigint(20) unsigned DEFAULT NULL,
			owner_user_id bigint(20) unsigned NOT NULL,
			created_at datetime NOT NULL,
			updated_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY chart_uuid (chart_uuid),
			KEY owner_user_id (owner_user_id),
			KEY status (status)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$revisions} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			chart_id bigint(20) unsigned NOT NULL,
			revision_number int(10) unsigned NOT NULL,
			revision_type varchar(20) NOT NULL,
			document longtext NOT NULL,
			checksum char(64) NOT NULL,
			created_by bigint(20) unsigned NOT NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY chart_revision (chart_id,revision_number),
			KEY chart_type (chart_id,revision_type)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$audit} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			chart_id bigint(20) unsigned DEFAULT NULL,
			actor_user_id bigint(20) unsigned NOT NULL DEFAULT 0,
			action varchar(80) NOT NULL,
			details longtext DEFAULT NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			KEY chart_id (chart_id),
			KEY action (action),
			KEY created_at (created_at)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$bindings} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			provider varchar(32) NOT NULL,
			target_type varchar(16) NOT NULL,
			target_id bigint(20) unsigned NOT NULL,
			chart_id bigint(20) unsigned NOT NULL,
			revision_id bigint(20) unsigned NOT NULL,
			price_config longtext NOT NULL,
			hold_minutes int unsigned NOT NULL DEFAULT 10,
			max_seats int unsigned NOT NULL DEFAULT 8,
			enabled tinyint unsigned NOT NULL DEFAULT 1,
			PRIMARY KEY  (id),
			UNIQUE KEY target (provider,target_type,target_id),
			KEY chart_id (chart_id)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$reservations} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			binding_id bigint(20) unsigned NOT NULL,
			revision_id bigint(20) unsigned NOT NULL,
			scope_key varchar(100) NOT NULL,
			start_utc datetime DEFAULT NULL,
			end_utc datetime DEFAULT NULL,
			state varchar(16) NOT NULL,
			owner_hash char(64) NOT NULL,
			request_hash char(64) NOT NULL,
			fingerprint char(64) NOT NULL,
			token_hash char(64) NOT NULL,
			expires_at datetime NOT NULL,
			provider_ref varchar(190) DEFAULT NULL,
			created_at datetime NOT NULL,
			updated_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY request_key (binding_id,request_hash),
			UNIQUE KEY token_hash (token_hash),
			KEY scope_state (binding_id,scope_key,state),
			KEY expiry (state,expires_at)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$units} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			reservation_id bigint(20) unsigned NOT NULL,
			seat_id char(36) NOT NULL,
			amount_minor bigint(20) unsigned NOT NULL,
			currency char(3) NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY reservation_seat (reservation_id,seat_id),
			KEY seat_id (seat_id)
		) {$collate};" );
		dbDelta( "CREATE TABLE {$blocks} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			binding_id bigint(20) unsigned NOT NULL,
			scope_key varchar(100) NOT NULL,
			start_utc datetime DEFAULT NULL,
			end_utc datetime DEFAULT NULL,
			seat_id char(36) NOT NULL,
			reason varchar(190) NOT NULL,
			created_by bigint(20) unsigned NOT NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			KEY binding_scope (binding_id,scope_key),
			KEY seat_id (seat_id)
		) {$collate};" );
		// Reservation and revision operations require transactional row locks.
		foreach ( array( $charts, $revisions, $audit, $bindings, $reservations, $units, $blocks ) as $table ) {
			$status = $wpdb->get_row( $wpdb->prepare( "SHOW TABLE STATUS WHERE Name = %s", $table ) );
			if ( ! $status ) {
				return;
			}
			if ( 'InnoDB' !== $status->Engine ) {
				if ( false === $wpdb->query( "ALTER TABLE {$table} ENGINE=InnoDB" ) ) {
					return;
				}
			}
		}
		update_option( self::DB_VERSION_OPTION, SEATCANVAS_SCHEMA_VERSION, false );
	}
}
