<?php
/**
 * Chart lifecycle, ownership and immutable revision persistence.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Chart_Repository {
	public static function create_draft( $title, $document, $user_id ) {
		global $wpdb;
		$title = self::clean_title( $title );
		if ( is_wp_error( $title ) ) { return $title; }
		$document = self::validate_document( $document, $title );
		if ( is_wp_error( $document ) ) { return $document; }
		$table = $wpdb->prefix . 'seatcanvas_charts';
		$now = current_time( 'mysql', true );
		$ok = $wpdb->insert( $table, array(
			'chart_uuid' => wp_generate_uuid4(), 'title' => $title, 'status' => 'draft',
			'owner_user_id' => absint( $user_id ), 'created_at' => $now, 'updated_at' => $now,
		), array( '%s', '%s', '%s', '%d', '%s', '%s' ) );
		if ( false === $ok ) {
			return new \WP_Error( 'seatcanvas_chart_insert_failed', __( 'The chart could not be created.', 'seatcanvas' ), array( 'status' => 500 ) );
		}
		$chart_id = (int) $wpdb->insert_id;
		$revision_id = self::insert_revision( $chart_id, 1, 'draft', $document, $user_id );
		if ( is_wp_error( $revision_id ) ) {
			$wpdb->delete( $table, array( 'id' => $chart_id ), array( '%d' ) );
			return $revision_id;
		}
		$wpdb->update( $table, array( 'current_draft_revision_id' => $revision_id ), array( 'id' => $chart_id ), array( '%d' ), array( '%d' ) );
		self::audit( $chart_id, $user_id, 'chart.created', array( 'revision_id' => $revision_id ) );
		return $chart_id;
	}
	public static function save_draft( $chart_id, $title, $document, $user_id, $expected_revision_id ) {
		global $wpdb;
		$title = self::clean_title( $title );
		if ( is_wp_error( $title ) ) { return $title; }
		$document = self::validate_document( $document, $title );
		if ( is_wp_error( $document ) ) { return $document; }
		$charts = $wpdb->prefix . 'seatcanvas_charts';
		$wpdb->query( 'START TRANSACTION' );
		$chart = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$charts} WHERE id = %d FOR UPDATE", absint( $chart_id ) ) );
		if ( ! $chart || 'archived' === $chart->status ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_chart_not_found', __( 'Chart not found.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$current = absint( $chart->current_draft_revision_id );
		if ( $current !== absint( $expected_revision_id ) ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_revision_conflict', __( 'This chart changed since you opened it. Reload the latest draft before saving.', 'seatcanvas' ), array( 'status' => 409, 'current_revision_id' => $current ) );
		}
		$revision_id = self::insert_next_revision( $chart_id, 'draft', $document, $user_id );
		if ( is_wp_error( $revision_id ) ) {
			$wpdb->query( 'ROLLBACK' );
			return $revision_id;
		}
		$updated = $wpdb->update( $charts, array(
			'title' => $title, 'status' => 'draft', 'current_draft_revision_id' => $revision_id,
			'updated_at' => current_time( 'mysql', true ),
		), array( 'id' => absint( $chart_id ) ), array( '%s', '%s', '%d', '%s' ), array( '%d' ) );
		if ( false === $updated ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_chart_update_failed', __( 'The chart could not be saved.', 'seatcanvas' ), array( 'status' => 500 ) );
		}
		$wpdb->query( 'COMMIT' );
		self::audit( $chart_id, $user_id, 'chart.draft_saved', array( 'revision_id' => $revision_id, 'previous_revision_id' => $current ) );
		return $revision_id;
	}
	public static function publish( $chart_id, $user_id ) {
		global $wpdb;
		$charts = $wpdb->prefix . 'seatcanvas_charts';
		$wpdb->query( 'START TRANSACTION' );
		$chart = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$charts} WHERE id = %d FOR UPDATE", absint( $chart_id ) ) );
		if ( ! $chart || 'archived' === $chart->status || ! $chart->current_draft_revision_id ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_no_draft', __( 'No draft is available to publish.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$draft = self::get_revision( $chart->current_draft_revision_id );
		if ( ! $draft || 'draft' !== $draft->revision_type ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_invalid_draft', __( 'The current draft revision is invalid.', 'seatcanvas' ) );
		}
		$revision_id = self::insert_next_revision( $chart_id, 'published', json_decode( $draft->document, true ), $user_id );
		if ( is_wp_error( $revision_id ) ) {
			$wpdb->query( 'ROLLBACK' );
			return $revision_id;
		}
		$updated = $wpdb->update( $charts, array(
			'status' => 'published', 'current_published_revision_id' => $revision_id,
			'updated_at' => current_time( 'mysql', true ),
		), array( 'id' => absint( $chart_id ) ), array( '%s', '%d', '%s' ), array( '%d' ) );
		if ( false === $updated ) {
			$wpdb->query( 'ROLLBACK' );
			return new \WP_Error( 'seatcanvas_publish_failed', __( 'The chart could not be published.', 'seatcanvas' ), array( 'status' => 500 ) );
		}
		$wpdb->query( 'COMMIT' );
		self::audit( $chart_id, $user_id, 'chart.published', array( 'revision_id' => $revision_id ) );
		return $revision_id;
	}
	public static function duplicate( $chart_id, $title, $user_id, $can_manage = false ) {
		$source = self::get_accessible_chart( $chart_id, $user_id, $can_manage );
		if ( is_wp_error( $source ) ) { return $source; }
		$revision = $source->current_draft_revision_id ? self::get_revision( $source->current_draft_revision_id ) : null;
		if ( ! $revision && $source->current_published_revision_id ) { $revision = self::get_revision( $source->current_published_revision_id ); }
		if ( ! $revision ) { return new \WP_Error( 'seatcanvas_missing_revision', __( 'The source chart has no usable revision.', 'seatcanvas' ), array( 'status' => 409 ) ); }
		$title = '' === trim( (string) $title ) ? sprintf( __( '%s (copy)', 'seatcanvas' ), $source->title ) : $title;
		$result = self::create_draft( $title, json_decode( $revision->document, true ), $user_id );
		if ( ! is_wp_error( $result ) ) { self::audit( $result, $user_id, 'chart.duplicated', array( 'source_chart_id' => absint( $chart_id ) ) ); }
		return $result;
	}
	public static function archive( $chart_id, $user_id, $can_manage = false ) {
		global $wpdb;
		$chart = self::get_accessible_chart( $chart_id, $user_id, $can_manage );
		if ( is_wp_error( $chart ) ) { return $chart; }
		$updated = $wpdb->update( $wpdb->prefix . 'seatcanvas_charts', array(
			'status' => 'archived', 'updated_at' => current_time( 'mysql', true ),
		), array( 'id' => absint( $chart_id ) ), array( '%s', '%s' ), array( '%d' ) );
		if ( false === $updated ) { return new \WP_Error( 'seatcanvas_archive_failed', __( 'The chart could not be archived.', 'seatcanvas' ), array( 'status' => 500 ) ); }
		self::audit( $chart_id, $user_id, 'chart.archived', array() );
		return true;
	}
	public static function get_accessible_chart( $chart_id, $user_id, $can_manage = false ) {
		$chart = self::get_chart( $chart_id );
		if ( ! $chart || 'archived' === $chart->status ) {
			return new \WP_Error( 'seatcanvas_chart_not_found', __( 'Chart not found.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		if ( ! $can_manage && absint( $chart->owner_user_id ) !== absint( $user_id ) ) {
			return new \WP_Error( 'seatcanvas_forbidden', __( 'You do not have access to this chart.', 'seatcanvas' ), array( 'status' => 403 ) );
		}
		return $chart;
	}
	public static function get_chart( $chart_id ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_charts';
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$table} WHERE id = %d", absint( $chart_id ) ) );
	}
	public static function get_revision( $revision_id ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_revisions';
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$table} WHERE id = %d", absint( $revision_id ) ) );
	}
	public static function list_charts( $user_id = 0, $can_manage = false, $limit = 50 ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_charts';
		$limit = max( 1, min( 100, absint( $limit ) ) );
		if ( $can_manage ) {
			return $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} WHERE status <> 'archived' ORDER BY updated_at DESC LIMIT %d", $limit ) );
		}
		return $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} WHERE owner_user_id = %d AND status <> 'archived' ORDER BY updated_at DESC LIMIT %d", absint( $user_id ), $limit ) );
	}
	private static function clean_title( $title ) {
		$title = sanitize_text_field( $title );
		if ( '' === $title || strlen( $title ) > 190 ) {
			return new \WP_Error( 'seatcanvas_invalid_title', __( 'Enter a chart title up to 190 characters.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		return $title;
	}
	private static function validate_document( $document, $title ) {
		return Chart_Validator::validate( $document, $title );
	}
	private static function insert_next_revision( $chart_id, $type, $document, $user_id ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_revisions';
		$next = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COALESCE(MAX(revision_number),0)+1 FROM {$table} WHERE chart_id = %d", $chart_id ) );
		return self::insert_revision( $chart_id, $next, $type, $document, $user_id );
	}
	/**
	 * Restore JSON object shapes lost when WordPress decodes empty objects as arrays.
	 * Lists such as floors, zones, sections and objects must remain arrays.
	 */
	public static function document_for_json( $document ) {
		if ( ! is_array( $document ) ) { return $document; }
		if ( isset( $document['metadata'] ) && array() === $document['metadata'] ) {
			$document['metadata'] = (object) array();
		}
		if ( isset( $document['pluginExtensions'] ) && is_array( $document['pluginExtensions'] ) ) {
			$extensions = $document['pluginExtensions'];
			if ( isset( $extensions['seatAttributes'] ) && array() === $extensions['seatAttributes'] ) {
				$extensions['seatAttributes'] = (object) array();
			}
			$document['pluginExtensions'] = array() === $extensions ? (object) array() : $extensions;
		}
		return $document;
	}
	private static function insert_revision( $chart_id, $number, $type, $document, $user_id ) {
		global $wpdb;
		$json = wp_json_encode( self::document_for_json( $document ) );
		if ( false === $json ) {
			return new \WP_Error( 'seatcanvas_encode_failed', __( 'Chart data could not be encoded.', 'seatcanvas' ) );
		}
		$ok = $wpdb->insert( $wpdb->prefix . 'seatcanvas_revisions', array(
			'chart_id' => absint( $chart_id ), 'revision_number' => absint( $number ),
			'revision_type' => $type, 'document' => $json, 'checksum' => hash( 'sha256', $json ),
			'created_by' => absint( $user_id ), 'created_at' => current_time( 'mysql', true ),
		), array( '%d', '%d', '%s', '%s', '%s', '%d', '%s' ) );
		if ( false === $ok ) {
			return new \WP_Error( 'seatcanvas_revision_insert_failed', __( 'The revision could not be saved.', 'seatcanvas' ), array( 'status' => 500 ) );
		}
		return (int) $wpdb->insert_id;
	}
	private static function audit( $chart_id, $user_id, $action, $details ) {
		global $wpdb;
		$wpdb->insert( $wpdb->prefix . 'seatcanvas_audit', array(
			'chart_id' => absint( $chart_id ), 'actor_user_id' => absint( $user_id ),
			'action' => sanitize_key( $action ), 'details' => wp_json_encode( $details ),
			'created_at' => current_time( 'mysql', true ),
		), array( '%d', '%d', '%s', '%s', '%s' ) );
	}
}
