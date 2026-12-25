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
		register_rest_route( 'seatcanvas/v1', '/imports/venue/preview', array(
			'methods' => 'POST', 'callback' => array( $this, 'preview_venue_import' ), 'permission_callback' => array( $this, 'can_edit_charts' ),
		) );
		register_rest_route( 'seatcanvas/v1', '/imports/venue/commit', array(
			'methods' => 'POST', 'callback' => array( $this, 'commit_venue_import' ), 'permission_callback' => array( $this, 'can_edit_charts' ),
		) );
		register_rest_route( 'seatcanvas/v1', '/public/charts/(?P<id>\\d+)', array(
			'methods' => 'GET', 'callback' => array( $this, 'get_public_chart' ),
			'permission_callback' => '__return_true',
			'args' => array( 'id' => array( 'required' => true, 'sanitize_callback' => 'absint' ) ),
		) );
		register_rest_route( 'seatcanvas/v1', '/imports/hockey-arena/preview', array(
			'methods' => 'POST', 'callback' => array( $this, 'preview_hockey_arena_import' ),
			'permission_callback' => array( $this, 'can_edit_charts' ),
			'args' => array(
				'source' => array( 'required' => true, 'type' => 'object' ),
				'floor_mapping' => array( 'required' => false, 'type' => 'object' ),
			),
		) );
		register_rest_route( 'seatcanvas/v1', '/template-library', array(
			array( 'methods' => 'GET', 'callback' => array( $this, 'get_template_library' ), 'permission_callback' => array( $this, 'can_edit_charts' ) ),
			array( 'methods' => 'POST', 'callback' => array( $this, 'save_template_library' ), 'permission_callback' => array( $this, 'can_edit_charts' ) ),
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
	private function venue_import_request( WP_REST_Request $request ) {
		$source = $request->get_param( 'source' );
		$mapping = $request->get_param( 'floor_mapping' );
		$approximate = true === $request->get_param( 'approximate_curves' );
		$omit_decor = true === $request->get_param( 'omit_decor' );
		if ( ! is_array( $mapping ) ) { $mapping = array(); }
		$payload = wp_json_encode( array( get_current_user_id(), $source, $mapping, $approximate, $omit_decor ) );
		if ( false === $payload || strlen( $payload ) > Venue_Import::MAX_SOURCE_BYTES + 65536 ) {
			return new WP_Error( 'seatcanvas_import_too_large', __( 'Import exceeds the supported size.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		return array( $source, $mapping, $approximate, hash_hmac( 'sha256', $payload, wp_salt( 'nonce' ) ), $omit_decor );
	}
	public function preview_venue_import( WP_REST_Request $request ) {
		$args = $this->venue_import_request( $request );
		if ( is_wp_error( $args ) ) { return $args; }
		list( $source, $mapping, $approximate, $signature, $omit_decor ) = $args;
		$result = Venue_Import::prepare( $source, $mapping, $approximate, $omit_decor );
		if ( is_wp_error( $result ) ) { return $result; }
		return rest_ensure_response( array( 'report' => $result['report'], 'preview_signature' => $signature ) );
	}
	public function commit_venue_import( WP_REST_Request $request ) {
		$args = $this->venue_import_request( $request );
		if ( is_wp_error( $args ) ) { return $args; }
		list( $source, $mapping, $approximate, $signature, $omit_decor ) = $args;
		$provided = $request->get_param( 'preview_signature' );
		if ( ! is_string( $provided ) || ! hash_equals( $signature, $provided ) ) {
			return new WP_Error( 'seatcanvas_preview_required', __( 'Preview these exact import settings before creating a chart.', 'seatcanvas' ), array( 'status' => 409 ) );
		}
		$result = Venue_Import::prepare( $source, $mapping, $approximate, $omit_decor );
		if ( is_wp_error( $result ) ) { return $result; }
		$title = sanitize_text_field( (string) $request->get_param( 'title' ) );
		$id = Chart_Repository::create_draft( $title ?: 'Imported venue', $result['document'], get_current_user_id() );
		return is_wp_error( $id ) ? $id : new WP_REST_Response( array( 'id' => $id, 'report' => $result['report'] ), 201 );
	}
	public function get_template_library() {
		return rest_ensure_response( array( 'templates' => array_values( (array) get_option( 'seatcanvas_template_library', array() ) ) ) );
	}

	public function save_template_library( WP_REST_Request $request ) {
		$library = $request->get_param( 'templates' );
		if ( ! is_array( $library ) || count( $library ) > 100 ) {
			return new WP_Error( 'seatcanvas_invalid_library', __( 'A library can contain at most 100 templates.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		$stored = (array) get_option( 'seatcanvas_template_library', array() );
		foreach ( $library as $template ) {
			if ( ! is_array( $template ) || empty( $template['id'] ) || ! is_string( $template['id'] ) || ! preg_match( '/^[-a-zA-Z0-9_]{1,80}$/', $template['id'] ) ||
				empty( $template['name'] ) || ! is_string( $template['name'] ) || strlen( $template['name'] ) > 100 ||
				empty( $template['category'] ) || ! is_string( $template['category'] ) || strlen( $template['category'] ) > 80 ||
				empty( $template['document'] ) || ! is_array( $template['document'] ) ) {
				return new WP_Error( 'seatcanvas_invalid_library', __( 'A template has invalid details.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$name = sanitize_text_field( $template['name'] );
			$document = Chart_Validator::validate( $template['document'], $name );
			if ( is_wp_error( $document ) ) { return $document; }
			if ( empty( $document['floors'] ) || empty( $document['zones'] ) || count( $document['objects'] ) > 2500 ) {
				return new WP_Error( 'seatcanvas_invalid_library', __( 'Each template needs a floor and zone and may contain up to 2,500 objects.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$stored[ $template['id'] ] = array(
				'id' => $template['id'], 'name' => $name,
				'category' => sanitize_text_field( $template['category'] ),
				'description' => isset( $template['description'] ) && is_string( $template['description'] ) ? substr( sanitize_text_field( $template['description'] ), 0, 250 ) : '',
				'document' => $document,
			);
		}
		$encoded = wp_json_encode( $stored );
		if ( count( $stored ) > 100 || false === $encoded || strlen( $encoded ) > 8388608 ) {
			return new WP_Error( 'seatcanvas_library_too_large', __( 'The shared library exceeds 100 templates or 8 MB.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		update_option( 'seatcanvas_template_library', $stored, false );
		return rest_ensure_response( array( 'templates' => array_values( $stored ) ) );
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
			'draft' => $draft ? array( 'revision_id' => (int) $draft->id, 'revision_number' => (int) $draft->revision_number, 'document' => Chart_Repository::document_for_json( json_decode( $draft->document, true ) ) ) : null,
			'published' => $published ? array( 'revision_id' => (int) $published->id, 'revision_number' => (int) $published->revision_number, 'document' => Chart_Repository::document_for_json( json_decode( $published->document, true ) ) ) : null,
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
	/**
	 * Public buyer endpoint. It exposes only the immutable published revision
	 * and a strict allow-list of buyer-safe chart fields.
	 */
	public function get_public_chart( WP_REST_Request $request ) {
		$chart = Chart_Repository::get_chart( absint( $request['id'] ) );
		if ( ! $chart || 'archived' === $chart->status || ! $chart->current_published_revision_id ) {
			return new WP_Error( 'seatcanvas_public_chart_not_found', __( 'This published venue is not available.', 'seatcanvas' ), array( 'status' => 404 ) );
		}
		$revision = Chart_Repository::get_revision( $chart->current_published_revision_id );
		$document = $revision ? json_decode( $revision->document, true ) : null;
		if ( ! is_array( $document ) ) {
			return new WP_Error( 'seatcanvas_public_chart_invalid', __( 'The published venue data could not be read.', 'seatcanvas' ), array( 'status' => 500 ) );
		}
		return new WP_REST_Response( array(
			'revision' => absint( $revision->revision_number ),
			'chart' => $this->buyer_safe_document( $document ),
		), 200 );
	}

	private function buyer_safe_document( $document ) {
		$chart = isset( $document['chart'] ) && is_array( $document['chart'] ) ? $document['chart'] : array();
		$output = array(
			'chart' => array(
				'title' => isset( $chart['title'] ) ? sanitize_text_field( $chart['title'] ) : __( 'Venue', 'seatcanvas' ),
				'unit' => isset( $chart['unit'] ) && in_array( $chart['unit'], array( 'px', 'm' ), true ) ? $chart['unit'] : 'px',
			),
			'floors' => array(),
			'zones' => array(),
			'sections' => array(),
			'objects' => array(),
		);
		foreach ( array( 'width', 'height' ) as $dimension ) {
			if ( isset( $chart[ $dimension ] ) && is_numeric( $chart[ $dimension ] ) && is_finite( (float) $chart[ $dimension ] ) && (float) $chart[ $dimension ] > 0 ) {
				$output['chart'][ $dimension ] = (float) $chart[ $dimension ];
			}
		}
		if ( isset( $chart['description'] ) && is_string( $chart['description'] ) ) {
			$output['chart']['description'] = sanitize_textarea_field( $chart['description'] );
		}
		foreach ( array( 'floors', 'zones', 'sections' ) as $collection ) {
			if ( empty( $document[ $collection ] ) || ! is_array( $document[ $collection ] ) ) {
				continue;
			}
			foreach ( $document[ $collection ] as $item ) {
				if ( ! is_array( $item ) || empty( $item['id'] ) ) {
					continue;
				}
				$record = array( 'id' => sanitize_text_field( $item['id'] ) );
				if ( isset( $item['name'] ) ) {
					$record['name'] = sanitize_text_field( $item['name'] );
				}
				foreach ( array( 'floor_id', 'zone_id', 'category_id' ) as $field ) {
					if ( isset( $item[ $field ] ) && is_scalar( $item[ $field ] ) ) {
						$record[ $field ] = sanitize_text_field( (string) $item[ $field ] );
					}
				}
				if ( isset( $item['elevation'] ) && is_numeric( $item['elevation'] ) ) {
					$record['elevation'] = (float) $item['elevation'];
				}
				if ( isset( $item['curve'] ) && is_numeric( $item['curve'] ) ) {
					$record['curve'] = (float) $item['curve'];
				}
				if ( isset( $item['geometry'] ) && is_array( $item['geometry'] ) ) {
					$record['geometry'] = $this->buyer_safe_geometry( $item['geometry'] );
				}
				$output[ $collection ][] = $record;
			}
		}
		$metadata = isset( $document['metadata'] ) && is_array( $document['metadata'] ) ? $document['metadata'] : array();
		if ( isset( $metadata['buyer3DTemplate'] ) && is_string( $metadata['buyer3DTemplate'] ) && in_array( $metadata['buyer3DTemplate'], array( 'arena-bowl' ), true ) ) {
			$output['metadata']['buyer3DTemplate'] = $metadata['buyer3DTemplate'];
		}
		if ( isset( $metadata['categories'] ) && is_array( $metadata['categories'] ) ) {
			$output['categories'] = array();
			foreach ( $metadata['categories'] as $category ) {
				if ( ! is_array( $category ) || empty( $category['id'] ) || empty( $category['name'] ) ) {
					continue;
				}
				if ( ( isset( $category['buyer_visible'] ) && false === $category['buyer_visible'] ) || ( isset( $category['buyerVisible'] ) && false === $category['buyerVisible'] ) ) {
					continue;
				}
				$record = array(
					'id' => sanitize_text_field( (string) $category['id'] ),
					'name' => sanitize_text_field( (string) $category['name'] ),
				);
				if ( isset( $category['color'] ) && is_string( $category['color'] ) && preg_match( '/^#[0-9a-fA-F]{6}$/', $category['color'] ) ) {
					$record['color'] = strtoupper( $category['color'] );
				}
				if ( isset( $category['sort_order'] ) && is_numeric( $category['sort_order'] ) && is_finite( (float) $category['sort_order'] ) ) {
					$record['sort_order'] = (float) $category['sort_order'];
				}
				if ( isset( $category['buyerPrice'] ) && is_numeric( $category['buyerPrice'] ) && is_finite( (float) $category['buyerPrice'] ) && (float) $category['buyerPrice'] >= 0 && (float) $category['buyerPrice'] <= 100000000 ) {
					$record['buyerPrice'] = (float) $category['buyerPrice'];
				}
				if ( isset( $category['buyerCurrency'] ) && is_string( $category['buyerCurrency'] ) && preg_match( '/^[A-Z]{3}$/', $category['buyerCurrency'] ) ) {
					$record['buyerCurrency'] = $category['buyerCurrency'];
				}
				$output['categories'][] = $record;
			}
		}
		$allowed_types = array( 'seat', 'row', 'stage', 'shape', 'aisle', 'entrance', 'wayfinding' );
		if ( ! empty( $document['objects'] ) && is_array( $document['objects'] ) ) {
			foreach ( $document['objects'] as $item ) {
				if ( ! is_array( $item ) || empty( $item['id'] ) || empty( $item['type'] ) || ! in_array( $item['type'], $allowed_types, true ) ) {
					continue;
				}
				if ( isset( $item['visible'] ) && false === $item['visible'] ) {
					continue;
				}
				$record = array(
					'id' => sanitize_text_field( $item['id'] ),
					'type' => sanitize_key( $item['type'] ),
					'geometry' => isset( $item['geometry'] ) && is_array( $item['geometry'] ) ? $this->buyer_safe_geometry( $item['geometry'] ) : array(),
				);
				if ( isset( $item['style'] ) && is_array( $item['style'] ) ) {
					$style = array();
					foreach ( array( 'fill', 'stroke' ) as $field ) {
						if ( isset( $item['style'][ $field ] ) && is_string( $item['style'][ $field ] ) && preg_match( '/^#[0-9a-fA-F]{6}$/', $item['style'][ $field ] ) ) {
							$style[ $field ] = $item['style'][ $field ];
						}
					}
					if ( isset( $item['style']['heightM'] ) && is_numeric( $item['style']['heightM'] ) && (float) $item['style']['heightM'] >= 0.02 && (float) $item['style']['heightM'] <= 20 ) {
						$style['heightM'] = (float) $item['style']['heightM'];
					}
					if ( $style ) { $record['style'] = $style; }
				}
				foreach ( array( 'floor_id', 'zone_id', 'section_id', 'row_id', 'category_id', 'label', 'seat_number', 'wayfinding_type' ) as $field ) {
					if ( isset( $item[ $field ] ) && is_scalar( $item[ $field ] ) ) {
						$record[ $field ] = 'wayfinding_type' === $field ? sanitize_key( $item[ $field ] ) : sanitize_text_field( (string) $item[ $field ] );
					}
				}
				foreach ( array( 'accessible', 'capacity', 'accessible_capacity' ) as $field ) {
					if ( isset( $item[ $field ] ) && is_scalar( $item[ $field ] ) ) {
						$record[ $field ] = 'accessible' === $field ? (bool) $item[ $field ] : absint( $item[ $field ] );
					}
				}
				if ( 'row' === $item['type'] && isset( $item['seat_ids'] ) && is_array( $item['seat_ids'] ) ) {
					$record['seat_ids'] = array_values( array_map( 'sanitize_text_field', $item['seat_ids'] ) );
				}
				$output['objects'][] = $record;
			}
		}
		// Resolve selected Media Library panoramas for the published chart.
		if ( isset( $metadata['panoramas'] ) && is_array( $metadata['panoramas'] ) ) {
			$output['metadata']['buyerPanoramas'] = array();
			foreach ( $metadata['panoramas'] as $panorama ) {
				if ( ! is_array( $panorama ) || ! isset( $panorama['scope'], $panorama['id'], $panorama['attachmentId'] ) ||
					! in_array( $panorama['scope'], array( 'venue', 'floor', 'section', 'row', 'seat' ), true ) ) {
					continue;
				}
				$attachment = absint( $panorama['attachmentId'] );
				$full = wp_get_attachment_image_url( $attachment, 'full' );
				$preview = wp_get_attachment_image_url( $attachment, 'medium_large' );
				if ( ! $full ) { continue; }
				$output['metadata']['buyerPanoramas'][] = array(
					'scope' => $panorama['scope'],
					'id' => sanitize_text_field( (string) $panorama['id'] ),
					'previewUrl' => esc_url_raw( $preview ? $preview : $full ),
					'viewFromSeatUrl' => esc_url_raw( $full ),
				);
			}
		}
		$extensions = isset( $document['pluginExtensions'] ) && is_array( $document['pluginExtensions'] ) ? $document['pluginExtensions'] : array();
		if ( isset( $extensions['focalPoint'] ) && is_array( $extensions['focalPoint'] ) ) {
			$output['pluginExtensions']['focalPoint'] = array();
			foreach ( array( 'x', 'y', 'z' ) as $axis ) {
				if ( isset( $extensions['focalPoint'][ $axis ] ) && is_numeric( $extensions['focalPoint'][ $axis ] ) && is_finite( (float) $extensions['focalPoint'][ $axis ] ) ) {
					$output['pluginExtensions']['focalPoint'][ $axis ] = (float) $extensions['focalPoint'][ $axis ];
				}
			}
		}
		if ( isset( $extensions['seatAttributes'] ) && is_array( $extensions['seatAttributes'] ) ) {
			$output['pluginExtensions']['seatAttributes'] = array();
			foreach ( $extensions['seatAttributes'] as $seat_id => $attributes ) {
				if ( ! is_array( $attributes ) ) {
					continue;
				}
				$record = array();
				if ( isset( $attributes['types'] ) && is_array( $attributes['types'] ) ) {
					$allowed_seat_types = array( 'standard', 'wheelchair', 'companion', 'aisle_transfer', 'limited_view', 'premium' );
					$record['types'] = array_values( array_intersect( $allowed_seat_types, array_map( 'sanitize_key', $attributes['types'] ) ) );
				}
				if ( isset( $attributes['aisle'] ) ) {
					$record['aisle'] = (bool) $attributes['aisle'];
				}
				if ( ! empty( $record ) ) {
					$output['pluginExtensions']['seatAttributes'][ sanitize_text_field( $seat_id ) ] = $record;
				}
			}
		}
		if ( isset( $extensions['sections3D'] ) && is_array( $extensions['sections3D'] ) ) {
			$output['pluginExtensions']['sections3D'] = array();
			foreach ( $extensions['sections3D'] as $settings ) {
				if ( ! is_array( $settings ) || empty( $settings['sectionId'] ) ) {
					continue;
				}
				$record = array( 'sectionId' => sanitize_text_field( $settings['sectionId'] ) );
				foreach ( array( 'tier', 'slopeDegrees', 'frontElevationM' ) as $field ) {
					if ( isset( $settings[ $field ] ) && is_numeric( $settings[ $field ] ) && is_finite( (float) $settings[ $field ] ) ) {
						$record[ $field ] = (float) $settings[ $field ];
					}
				}
				if ( isset( $settings['slopePreset'] ) && in_array( $settings['slopePreset'], array( 'flat', 'gentle', 'stadium', 'steep' ), true ) ) {
					$record['slopePreset'] = $settings['slopePreset'];
				}
				$output['pluginExtensions']['sections3D'][] = $record;
			}
		}
		if ( empty( $output['pluginExtensions'] ) ) {
			unset( $output['pluginExtensions'] );
		}
		return $output;
	}

	private function buyer_safe_geometry( $geometry ) {
		$safe = array();
		foreach ( array( 'x', 'y', 'width', 'height', 'rotation' ) as $field ) {
			if ( isset( $geometry[ $field ] ) && is_numeric( $geometry[ $field ] ) && is_finite( (float) $geometry[ $field ] ) ) {
				$safe[ $field ] = (float) $geometry[ $field ];
			}
		}
		if ( isset( $geometry['points'] ) && is_array( $geometry['points'] ) ) {
			$safe['points'] = array();
			foreach ( $geometry['points'] as $point ) {
				if ( is_array( $point ) && isset( $point['x'], $point['y'] ) && is_numeric( $point['x'] ) && is_numeric( $point['y'] ) && is_finite( (float) $point['x'] ) && is_finite( (float) $point['y'] ) ) {
					$safe['points'][] = array( 'x' => (float) $point['x'], 'y' => (float) $point['y'] );
				}
			}
		}
		return $safe;
	}

}
