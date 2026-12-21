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
		// Revision concurrency uses row locks and transactions; ensure all plugin tables support them.
		foreach ( array( $charts, $revisions, $audit ) as $table ) {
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
