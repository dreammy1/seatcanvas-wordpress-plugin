<?php
/**
 * Chart draft and immutable published-revision persistence.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Chart_Repository {
	public static function create_draft( $title, $document, $user_id ) {
		global $wpdb;
		$title = sanitize_text_field( $title );
		if ( '' === $title || strlen( $title ) > 190 ) {
			return new \WP_Error( 'seatcanvas_invalid_title', __( 'Enter a chart title up to 190 characters.', 'seatcanvas' ) );
		}
		$document = self::validate_document( $document, $title );
		if ( is_wp_error( $document ) ) {
			return $document;
		}
		$table = $wpdb->prefix . 'seatcanvas_charts';
		$now = current_time( 'mysql', true );
		$ok = $wpdb->insert( $table, array(
			'chart_uuid' => wp_generate_uuid4(), 'title' => $title, 'status' => 'draft',
			'owner_user_id' => absint( $user_id ), 'created_at' => $now, 'updated_at' => $now,
		), array( '%s', '%s', '%s', '%d', '%s', '%s' ) );
		if ( false === $ok ) {
			return new \WP_Error( 'seatcanvas_chart_insert_failed', __( 'The chart could not be created.', 'seatcanvas' ) );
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
	public static function save_draft( $chart_id, $title, $document, $user_id ) {
		global $wpdb;
		$chart = self::get_chart( $chart_id );
		if ( ! $chart ) {
			return new \WP_Error( 'seatcanvas_chart_not_found', __( 'Chart not found.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$title = sanitize_text_field( $title );
		if ( '' === $title || strlen( $title ) > 190 ) {
			return new \WP_Error( 'seatcanvas_invalid_title', __( 'Enter a chart title up to 190 characters.', 'seatcanvas' ) );
		}
		$document = self::validate_document( $document, $title );
		if ( is_wp_error( $document ) ) {
			return $document;
		}
		$revision_id = self::insert_next_revision( $chart_id, 'draft', $document, $user_id );
		if ( is_wp_error( $revision_id ) ) {
			return $revision_id;
		}
		$wpdb->update( $wpdb->prefix . 'seatcanvas_charts', array(
			'title' => $title, 'status' => 'draft', 'current_draft_revision_id' => $revision_id,
			'updated_at' => current_time( 'mysql', true ),
		), array( 'id' => $chart_id ), array( '%s', '%s', '%d', '%s' ), array( '%d' ) );
		self::audit( $chart_id, $user_id, 'chart.draft_saved', array( 'revision_id' => $revision_id ) );
		return $revision_id;
	}
	public static function publish( $chart_id, $user_id ) {
		$chart = self::get_chart( $chart_id );
		if ( ! $chart || ! $chart->current_draft_revision_id ) {
			return new \WP_Error( 'seatcanvas_no_draft', __( 'No draft is available to publish.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$draft = self::get_revision( $chart->current_draft_revision_id );
		if ( ! $draft || 'draft' !== $draft->revision_type ) {
			return new \WP_Error( 'seatcanvas_invalid_draft', __( 'The current draft revision is invalid.', 'seatcanvas' ) );
		}
		$revision_id = self::insert_next_revision( $chart_id, 'published', json_decode( $draft->document, true ), $user_id );
		if ( is_wp_error( $revision_id ) ) {
			return $revision_id;
		}
		global $wpdb;
		$wpdb->update( $wpdb->prefix . 'seatcanvas_charts', array(
			'status' => 'published', 'current_published_revision_id' => $revision_id,
			'updated_at' => current_time( 'mysql', true ),
		), array( 'id' => $chart_id ), array( '%s', '%d', '%s' ), array( '%d' ) );
		self::audit( $chart_id, $user_id, 'chart.published', array( 'revision_id' => $revision_id ) );
		return $revision_id;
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
	public static function list_charts( $limit = 50 ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_charts';
		$limit = max( 1, min( 100, absint( $limit ) ) );
		return $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} ORDER BY updated_at DESC LIMIT %d", $limit ) );
	}
	private static function validate_document( $document, $title ) {
		if ( ! is_array( $document ) ) {
			return new \WP_Error( 'seatcanvas_invalid_document', __( 'Chart data must be a JSON object.', 'seatcanvas' ) );
		}
		$json = wp_json_encode( $document );
		if ( false === $json || strlen( $json ) > 1048576 ) {
			return new \WP_Error( 'seatcanvas_document_too_large', __( 'Chart data is invalid or exceeds 1 MB.', 'seatcanvas' ) );
		}
		if ( ! isset( $document['schema_version'] ) || 1 !== (int) $document['schema_version'] || ! isset( $document['objects'] ) || ! is_array( $document['objects'] ) ) {
			return new \WP_Error( 'seatcanvas_invalid_schema', __( 'Chart schema version 1 with an objects array is required.', 'seatcanvas' ) );
		}
		if ( count( $document['objects'] ) > 10000 ) {
			return new \WP_Error( 'seatcanvas_too_many_objects', __( 'A chart cannot contain more than 10,000 objects.', 'seatcanvas' ) );
		}
		$document['chart'] = isset( $document['chart'] ) && is_array( $document['chart'] ) ? $document['chart'] : array();
		$document['chart']['title'] = $title;
		$document['chart']['unit'] = isset( $document['chart']['unit'] ) && in_array( $document['chart']['unit'], array( 'px', 'm' ), true ) ? $document['chart']['unit'] : 'px';
		foreach ( array( 'floors', 'zones', 'sections', 'metadata' ) as $key ) {
			$document[ $key ] = isset( $document[ $key ] ) && is_array( $document[ $key ] ) ? $document[ $key ] : array();
		}
		return $document;
	}
	private static function insert_next_revision( $chart_id, $type, $document, $user_id ) {
		global $wpdb;
		$table = $wpdb->prefix . 'seatcanvas_revisions';
		$next = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COALESCE(MAX(revision_number),0)+1 FROM {$table} WHERE chart_id = %d", $chart_id ) );
		return self::insert_revision( $chart_id, $next, $type, $document, $user_id );
	}
	private static function insert_revision( $chart_id, $number, $type, $document, $user_id ) {
		global $wpdb;
		$json = wp_json_encode( $document );
		if ( false === $json ) {
			return new \WP_Error( 'seatcanvas_encode_failed', __( 'Chart data could not be encoded.', 'seatcanvas' ) );
		}
		$ok = $wpdb->insert( $wpdb->prefix . 'seatcanvas_revisions', array(
			'chart_id' => absint( $chart_id ), 'revision_number' => absint( $number ),
			'revision_type' => $type, 'document' => $json, 'checksum' => hash( 'sha256', $json ),
			'created_by' => absint( $user_id ), 'created_at' => current_time( 'mysql', true ),
		), array( '%d', '%d', '%s', '%s', '%s', '%d', '%s' ) );
		if ( false === $ok ) {
			return new \WP_Error( 'seatcanvas_revision_insert_failed', __( 'The revision could not be saved.', 'seatcanvas' ) );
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
