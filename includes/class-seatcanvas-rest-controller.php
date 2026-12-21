<?php
/**
 * Authenticated editor API for standalone chart lifecycle.
 * @package SeatCanvas
 */
namespace SeatCanvas;
use WP_Error;
use WP_REST_Request;
use WP_REST_Response;
defined( 'ABSPATH' ) || exit;
final class REST_Controller {
	public function register_routes() {
		register_rest_route( 'seatcanvas/v1', '/imports/hockey-arena/preview', array(
			'methods' => 'POST', 'callback' => array( $this, 'preview_hockey_arena_import' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array(
				'source' => array( 'required' => true, 'type' => 'object' ),
				'floor_mapping' => array( 'required' => false, 'type' => 'object' ),
			),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts', array(
			array( 'methods' => 'GET', 'callback' => array( $this, 'list_charts' ), 'permission_callback' => array( $this, 'can_edit_charts' ) ),
			array(
				'methods' => 'POST', 'callback' => array( $this, 'create_chart' ),
				'permission_callback' => array( $this, 'can_edit_charts' ),
				'args' => array(
					'title' => array( 'required' => true, 'type' => 'string', 'sanitize_callback' => 'sanitize_text_field' ),
					'document' => array( 'required' => true, 'type' => 'object' ),
				),
			),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)', array(
			array( 'methods' => 'GET', 'callback' => array( $this, 'get_chart' ), 'permission_callback' => array( $this, 'can_edit_charts' ) ),
			array( 'methods' => 'DELETE', 'callback' => array( $this, 'archive_chart' ), 'permission_callback' => array( $this, 'can_edit_charts' ) ),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)/draft', array(
			'methods' => 'POST', 'callback' => array( $this, 'save_draft' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array(
				'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ),
				'title' => array( 'required' => true, 'type' => 'string', 'sanitize_callback' => 'sanitize_text_field' ),
				'document' => array( 'required' => true, 'type' => 'object' ),
				'expected_draft_revision_id' => array( 'required' => true, 'type' => 'integer', 'minimum' => 0 ),
			),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)/publish', array(
			'methods' => 'POST', 'callback' => array( $this, 'publish_chart' ),
			'permission_callback' => array( $this, 'can_publish_charts' ),
			'args' => array( 'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ) ),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)/duplicate', array(
			'methods' => 'POST', 'callback' => array( $this, 'duplicate_chart' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array( 'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ), 'title' => array( 'required' => false, 'type' => 'string', 'sanitize_callback' => 'sanitize_text_field' ) ),
		) );
	}
	public function preview_hockey_arena_import( WP_REST_Request $request ) {
		$source = $request->get_param( 'source' );
		$floor_mapping = $request->get_param( 'floor_mapping' );
		if ( ! is_array( $floor_mapping ) ) { $floor_mapping = array(); }
		$preview = Hockey_Arena_Importer::preview( $source, $floor_mapping );
		if ( is_wp_error( $preview ) ) { return $preview; }
		return new WP_REST_Response( $preview, 200 );
	}

	public function can_edit_charts() { return current_user_can( 'edit_seatcanvas_charts' ); }
	public function can_publish_charts() { return current_user_can( 'publish_seatcanvas_charts' ); }
	private function can_manage_all() { return current_user_can( 'manage_seatcanvas' ); }
	private function accessible_chart( $id ) {
		return Chart_Repository::get_accessible_chart( absint( $id ), get_current_user_id(), $this->can_manage_all() );
	}
	public function list_charts() {
		return rest_ensure_response( Chart_Repository::list_charts( get_current_user_id(), $this->can_manage_all() ) );
	}
	public function create_chart( WP_REST_Request $request ) {
		$id = Chart_Repository::create_draft( $request->get_param( 'title' ), $request->get_param( 'document' ), get_current_user_id() );
		if ( is_wp_error( $id ) ) { return $id; }
		$response = new WP_REST_Response( array( 'id' => $id, 'status' => 'draft', 'draft_revision_id' => absint( Chart_Repository::get_chart( $id )->current_draft_revision_id ) ), 201 );
		$response->header( 'Location', rest_url( 'seatcanvas/v1/charts/' . $id ) );
		return $response;
	}
	public function get_chart( WP_REST_Request $request ) {
		$chart = $this->accessible_chart( $request['id'] );
		if ( is_wp_error( $chart ) ) { return $chart; }
		$draft = $chart->current_draft_revision_id ? Chart_Repository::get_revision( $chart->current_draft_revision_id ) : null;
		$published = $chart->current_published_revision_id ? Chart_Repository::get_revision( $chart->current_published_revision_id ) : null;
		return rest_ensure_response( array(
			'chart' => $chart,
			'draft' => $draft ? array( 'revision_id' => (int) $draft->id, 'revision_number' => (int) $draft->revision_number, 'document' => json_decode( $draft->document, true ) ) : null,
			'published' => $published ? array( 'revision_id' => (int) $published->id, 'revision_number' => (int) $published->revision_number, 'document' => json_decode( $published->document, true ) ) : null,
		) );
	}
	public function save_draft( WP_REST_Request $request ) {
		$chart = $this->accessible_chart( $request['id'] );
		if ( is_wp_error( $chart ) ) { return $chart; }
		$id = Chart_Repository::save_draft(
			absint( $request['id'] ), $request->get_param( 'title' ), $request->get_param( 'document' ),
			get_current_user_id(), absint( $request->get_param( 'expected_draft_revision_id' ) )
		);
		if ( is_wp_error( $id ) ) { return $id; }
		return new WP_REST_Response( array( 'revision_id' => $id, 'status' => 'draft' ), 200 );
	}
	public function publish_chart( WP_REST_Request $request ) {
		$chart = $this->accessible_chart( $request['id'] );
		if ( is_wp_error( $chart ) ) { return $chart; }
		$id = Chart_Repository::publish( absint( $request['id'] ), get_current_user_id() );
		if ( is_wp_error( $id ) ) { return $id; }
		return new WP_REST_Response( array( 'revision_id' => $id, 'status' => 'published' ), 200 );
	}
	public function duplicate_chart( WP_REST_Request $request ) {
		$id = Chart_Repository::duplicate( absint( $request['id'] ), $request->get_param( 'title' ), get_current_user_id(), $this->can_manage_all() );
		if ( is_wp_error( $id ) ) { return $id; }
		return new WP_REST_Response( array( 'id' => $id, 'status' => 'draft' ), 201 );
	}
	public function archive_chart( WP_REST_Request $request ) {
		$result = Chart_Repository::archive( absint( $request['id'] ), get_current_user_id(), $this->can_manage_all() );
		if ( is_wp_error( $result ) ) { return $result; }
		return new WP_REST_Response( array( 'id' => absint( $request['id'] ), 'status' => 'archived' ), 200 );
	}
}
