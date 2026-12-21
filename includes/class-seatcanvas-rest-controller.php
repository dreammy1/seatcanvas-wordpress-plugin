<?php
namespace SeatCanvas;
use WP_Error;
use WP_REST_Request;
use WP_REST_Response;
defined( 'ABSPATH' ) || exit;
final class REST_Controller {
	public function register_routes() {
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
			'methods' => 'GET', 'callback' => array( $this, 'get_chart' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array( 'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ) ),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)/draft', array(
			'methods' => 'POST', 'callback' => array( $this, 'save_draft' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array(
				'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ),
				'title' => array( 'required' => true, 'type' => 'string', 'sanitize_callback' => 'sanitize_text_field' ),
				'document' => array( 'required' => true, 'type' => 'object' ),
			),
		) );
		register_rest_route( 'seatcanvas/v1', '/charts/(?P<id>\d+)/publish', array(
			'methods' => 'POST', 'callback' => array( $this, 'publish_chart' ),
			'permission_callback' => array( $this, 'can_publish_charts' ),
			'args' => array( 'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ) ),
		) );
	}
	public function can_edit_charts() {
		return current_user_can( 'edit_seatcanvas_charts' );
	}
	public function can_publish_charts() {
		return current_user_can( 'publish_seatcanvas_charts' );
	}
	public function list_charts() {
		return rest_ensure_response( Chart_Repository::list_charts() );
	}
	public function create_chart( WP_REST_Request $request ) {
		$id = Chart_Repository::create_draft( sanitize_text_field( $request->get_param( 'title' ) ), $request->get_param( 'document' ), get_current_user_id() );
		if ( is_wp_error( $id ) ) {
			return $id;
		}
		$response = new WP_REST_Response( array( 'id' => $id, 'status' => 'draft' ), 201 );
		$response->header( 'Location', rest_url( 'seatcanvas/v1/charts/' . $id ) );
		return $response;
	}
	public function get_chart( WP_REST_Request $request ) {
		$chart = Chart_Repository::get_chart( absint( $request['id'] ) );
		if ( ! $chart ) {
			return new WP_Error( 'seatcanvas_chart_not_found', __( 'Chart not found.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$revision = $chart->current_draft_revision_id ? Chart_Repository::get_revision( $chart->current_draft_revision_id ) : null;
		return rest_ensure_response( array( 'chart' => $chart, 'draft' => $revision ? json_decode( $revision->document, true ) : null ) );
	}
	public function save_draft( WP_REST_Request $request ) {
		$id = Chart_Repository::save_draft( absint( $request['id'] ), sanitize_text_field( $request->get_param( 'title' ) ), $request->get_param( 'document' ), get_current_user_id() );
		if ( is_wp_error( $id ) ) {
			return $id;
		}
		return new WP_REST_Response( array( 'revision_id' => $id, 'status' => 'draft' ), 200 );
	}
	public function publish_chart( WP_REST_Request $request ) {
		$id = Chart_Repository::publish( absint( $request['id'] ), get_current_user_id() );
		if ( is_wp_error( $id ) ) {
			return $id;
		}
		return new WP_REST_Response( array( 'revision_id' => $id, 'status' => 'published' ), 200 );
	}
}
