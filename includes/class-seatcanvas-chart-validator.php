<?php
/**
 * Canonical chart document validation.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Chart_Validator {
	const MAX_BYTES = 1048576;
	const MAX_OBJECTS = 10000;
	const ID_PATTERN = '/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i';
	public static function validate( $document, $title ) {
		if ( ! is_array( $document ) ) {
			return new \WP_Error( 'seatcanvas_invalid_document', __( 'Chart data must be a JSON object.', 'seatcanvas' ) );
		}
		$json = wp_json_encode( $document );
		if ( false === $json || strlen( $json ) > self::MAX_BYTES ) {
			return new \WP_Error( 'seatcanvas_document_too_large', __( 'Chart data is invalid or exceeds 1 MB.', 'seatcanvas' ) );
		}
		$allowed_top_level = array( 'schema_version', 'chart', 'floors', 'zones', 'sections', 'objects', 'metadata' );
		if ( array_diff( array_keys( $document ), $allowed_top_level ) ) {
			return new \WP_Error( 'seatcanvas_unknown_document_field', __( 'Chart document contains an unsupported top-level field.', 'seatcanvas' ) );
		}
		$required = $allowed_top_level;
		foreach ( $required as $key ) {
			if ( ! array_key_exists( $key, $document ) ) {
				return new \WP_Error( 'seatcanvas_missing_field', sprintf( __( 'Chart document is missing required field: %s.', 'seatcanvas' ), $key ) );
			}
		}
		if ( 1 !== (int) $document['schema_version'] ) {
			return new \WP_Error( 'seatcanvas_invalid_schema', __( 'Only chart schema version 1 is supported.', 'seatcanvas' ) );
		}
		foreach ( array( 'chart', 'floors', 'zones', 'sections', 'objects', 'metadata' ) as $key ) {
			if ( ! is_array( $document[ $key ] ) ) {
				return new \WP_Error( 'seatcanvas_invalid_field', sprintf( __( 'Chart field %s has an invalid type.', 'seatcanvas' ), $key ) );
			}
		}
		$allowed_chart_fields = array( 'title', 'unit', 'width', 'height', 'description' );
		if ( array_diff( array_keys( $document['chart'] ), $allowed_chart_fields ) ) {
			return new \WP_Error( 'seatcanvas_unknown_chart_field', __( 'Chart settings contain an unsupported field.', 'seatcanvas' ) );
		}
		$document['chart']['title'] = $title;
		if ( isset( $document['chart']['description'] ) && ( ! is_string( $document['chart']['description'] ) || strlen( $document['chart']['description'] ) > 2000 ) ) {
			return new \WP_Error( 'seatcanvas_invalid_chart_description', __( 'Chart description cannot exceed 2,000 characters.', 'seatcanvas' ) );
		}
		if ( ! isset( $document['chart']['unit'] ) || ! in_array( $document['chart']['unit'], array( 'px', 'm' ), true ) ) {
			$document['chart']['unit'] = 'px';
		}
		foreach ( array( 'width', 'height' ) as $dimension ) {
			if ( isset( $document['chart'][ $dimension ] ) && ( ! is_numeric( $document['chart'][ $dimension ] ) || ! is_finite( (float) $document['chart'][ $dimension ] ) || (float) $document['chart'][ $dimension ] <= 0 ) ) {
				return new \WP_Error( 'seatcanvas_invalid_chart_geometry', __( 'Chart width and height must be positive finite numbers.', 'seatcanvas' ) );
			}
		}
		foreach ( array( 'floors' => 100, 'zones' => 1000, 'sections' => 2000, 'objects' => self::MAX_OBJECTS ) as $key => $limit ) {
			if ( count( $document[ $key ] ) > $limit ) {
				return new \WP_Error( 'seatcanvas_too_many_items', sprintf( __( 'Chart field %1$s cannot contain more than %2$d items.', 'seatcanvas' ), $key, $limit ) );
			}
		}
		$ids = array();
		$records = array();
		foreach ( array( 'floors', 'zones', 'sections', 'objects' ) as $group ) {
			foreach ( $document[ $group ] as $item ) {
				if ( ! is_array( $item ) || empty( $item['id'] ) || ! preg_match( self::ID_PATTERN, (string) $item['id'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_id', __( 'Every floor, zone, section and object must have a valid UUID ID.', 'seatcanvas' ) );
				}
				$id = strtolower( $item['id'] );
				if ( isset( $ids[ $id ] ) ) {
					return new \WP_Error( 'seatcanvas_duplicate_id', __( 'Chart element IDs must be unique across the document.', 'seatcanvas' ) );
				}
				$ids[ $id ] = $group;
				$records[ $id ] = $item;
			}
		}
		foreach ( array( 'floors', 'zones', 'sections' ) as $group ) {
			foreach ( $document[ $group ] as $item ) {
				if ( empty( $item['name'] ) || ! is_string( $item['name'] ) || strlen( $item['name'] ) > 190 ) {
					return new \WP_Error( 'seatcanvas_invalid_record', __( 'Each floor, zone and section requires a name up to 190 characters.', 'seatcanvas' ) );
				}
			}
		}
		$valid_types = array( 'seat', 'row', 'table', 'booth', 'general_admission', 'aisle', 'stage', 'shape', 'label', 'entrance' );
		foreach ( $document['objects'] as $object ) {
			if ( empty( $object['type'] ) || ! in_array( $object['type'], $valid_types, true ) || empty( $object['geometry'] ) || ! is_array( $object['geometry'] ) ) {
				return new \WP_Error( 'seatcanvas_invalid_object', __( 'Each geometry object needs a supported type and geometry.', 'seatcanvas' ) );
			}
			$geometry = $object['geometry'];
			if ( ! isset( $geometry['x'], $geometry['y'] ) || ! is_numeric( $geometry['x'] ) || ! is_numeric( $geometry['y'] ) ) {
				return new \WP_Error( 'seatcanvas_invalid_geometry', __( 'Object geometry requires numeric x and y coordinates.', 'seatcanvas' ) );
			}
			foreach ( array( 'x', 'y', 'width', 'height', 'rotation' ) as $coordinate ) {
				if ( isset( $geometry[ $coordinate ] ) && ( ! is_numeric( $geometry[ $coordinate ] ) || ! is_finite( (float) $geometry[ $coordinate ] ) ) ) {
					return new \WP_Error( 'seatcanvas_invalid_geometry', __( 'Geometry values must be finite numbers.', 'seatcanvas' ) );
				}
			}
			foreach ( array( 'width', 'height' ) as $dimension ) {
				if ( isset( $geometry[ $dimension ] ) && (float) $geometry[ $dimension ] < 0 ) {
					return new \WP_Error( 'seatcanvas_invalid_geometry', __( 'Object width and height cannot be negative.', 'seatcanvas' ) );
				}
			}
			if ( isset( $object['capacity'] ) && ( ! is_int( $object['capacity'] ) || $object['capacity'] < 1 ) ) {
				return new \\WP_Error( 'seatcanvas_invalid_capacity', __( 'Object capacity must be a positive integer.', 'seatcanvas' ) );
			}
			if ( 'general_admission' === $object['type'] ) {
				if ( ! isset( $object['capacity'] ) || ! is_int( $object['capacity'] ) || $object['capacity'] < 1 ) {
					return new \\WP_Error( 'seatcanvas_ga_capacity_required', __( 'General Admission areas require a positive integer capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['accessible_capacity'] ) && ( ! is_int( $object['accessible_capacity'] ) || $object['accessible_capacity'] < 0 || $object['accessible_capacity'] > $object['capacity'] ) ) {
					return new \\WP_Error( 'seatcanvas_invalid_accessible_capacity', __( 'Accessible capacity must be an integer between zero and total capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['min_per_order'] ) && ( ! is_int( $object['min_per_order'] ) || $object['min_per_order'] < 1 || $object['min_per_order'] > $object['capacity'] ) ) {
					return new \\WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Minimum party size must be between one and the area capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['max_per_order'] ) && ( ! is_int( $object['max_per_order'] ) || $object['max_per_order'] < 1 || $object['max_per_order'] > $object['capacity'] ) ) {
					return new \\WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Maximum party size must be between one and the area capacity.', 'seatcanvas' ) );
				}
				$minimum = isset( $object['min_per_order'] ) ? $object['min_per_order'] : 1;
				$maximum = isset( $object['max_per_order'] ) ? $object['max_per_order'] : $object['capacity'];
				if ( $minimum > $maximum ) {
					return new \\WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Minimum party size cannot exceed maximum party size.', 'seatcanvas' ) );
				}
			}
			if ( isset( $object['entry_label'] ) && ( ! is_string( $object['entry_label'] ) || strlen( $object['entry_label'] ) > 80 ) ) {
				return new \\WP_Error( 'seatcanvas_invalid_entry_label', __( 'Entry label cannot exceed 80 characters.', 'seatcanvas' ) );
			}
		}
		foreach ( array( 'zones' => 'floor_id', 'sections' => 'floor_id' ) as $group => $required_reference ) {
			foreach ( $document[ $group ] as $item ) {
				if ( empty( $item[ $required_reference ] ) ) {
					return new \WP_Error( 'seatcanvas_missing_reference', sprintf( __( 'Every %1$s record requires %2$s.', 'seatcanvas' ), rtrim( $group, 's' ), $required_reference ) );
				}
			}
		}
		foreach ( array( 'zones' => array( 'floor_id' => 'floors' ), 'sections' => array( 'floor_id' => 'floors', 'zone_id' => 'zones' ), 'objects' => array( 'floor_id' => 'floors', 'zone_id' => 'zones', 'section_id' => 'sections' ) ) as $group => $references ) {
			foreach ( $document[ $group ] as $item ) {
				foreach ( $references as $field => $target_group ) {
					if ( isset( $item[ $field ] ) && ( ! isset( $ids[ strtolower( $item[ $field ] ) ] ) || $target_group !== $ids[ strtolower( $item[ $field ] ) ] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_reference', sprintf( __( 'The %1$s reference must point to an existing %2$s record.', 'seatcanvas' ), $field, $target_group ) );
					}
				}
				if ( isset( $item['row_id'] ) ) {
					$row_key = strtolower( (string) $item['row_id'] );
					if ( ! isset( $records[ $row_key ]['type'] ) || 'row' !== $records[ $row_key ]['type'] ) {
						return new \WP_Error( 'seatcanvas_invalid_reference', __( 'row_id must reference an existing row object.', 'seatcanvas' ) );
					}
				}
				if ( isset( $item['seat_ids'] ) ) {
					if ( ! is_array( $item['seat_ids'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_reference', __( 'seat_ids must be an array.', 'seatcanvas' ) );
					}
					if ( count( $item['seat_ids'] ) !== count( array_unique( $item['seat_ids'] ) ) ) {
						return new \WP_Error( 'seatcanvas_duplicate_seat_reference', __( 'seat_ids cannot contain duplicate references.', 'seatcanvas' ) );
					}
					foreach ( $item['seat_ids'] as $seat_id ) {
						$seat_key = strtolower( (string) $seat_id );
						if ( ! isset( $ids[ $seat_key ] ) || 'objects' !== $ids[ $seat_key ] || empty( $records[ $seat_key ]['type'] ) || 'seat' !== $records[ $seat_key ]['type'] ) {
							return new \WP_Error( 'seatcanvas_invalid_reference', __( 'Row/table seat_ids must reference existing seat objects.', 'seatcanvas' ) );
						}
					}
				}
			}
		}
		return $document;
	}
}
