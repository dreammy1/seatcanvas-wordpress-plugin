<?php
/**
 * Canonical chart document validation.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;
final class Chart_Validator {
	const MAX_BYTES = 8388608;
	const MAX_OBJECTS = 10000;
	const ID_PATTERN = '/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i';
	public static function validate( $document, $title ) {
		if ( ! is_array( $document ) ) {
			return new \WP_Error( 'seatcanvas_invalid_document', __( 'Chart data must be a JSON object.', 'seatcanvas' ) );
		}
		$json = wp_json_encode( $document );
		if ( false === $json || strlen( $json ) > self::MAX_BYTES ) {
			return new \WP_Error( 'seatcanvas_document_too_large', __( 'Chart data is invalid or exceeds 8 MB.', 'seatcanvas' ) );
		}
		$allowed_top_level = array( 'schema_version', 'chart', 'floors', 'zones', 'sections', 'objects', 'metadata', 'pluginExtensions' );
		if ( array_diff( array_keys( $document ), $allowed_top_level ) ) {
			return new \WP_Error( 'seatcanvas_unknown_document_field', __( 'Chart document contains an unsupported top-level field.', 'seatcanvas' ) );
		}
		$required = array( 'schema_version', 'chart', 'floors', 'zones', 'sections', 'objects', 'metadata' );
		foreach ( $required as $key ) {
			if ( ! array_key_exists( $key, $document ) ) {
				return new \WP_Error( 'seatcanvas_missing_field', sprintf( __( 'Chart document is missing required field: %s.', 'seatcanvas' ), $key ) );
			}
		}
		if ( 1 !== (int) $document['schema_version'] ) {
			return new \WP_Error( 'seatcanvas_invalid_schema', __( 'Only chart schema version 1 is supported.', 'seatcanvas' ) );
		}
		if ( array_key_exists( 'pluginExtensions', $document ) && ! is_array( $document['pluginExtensions'] ) ) {
			return new \WP_Error( 'seatcanvas_invalid_extensions', __( 'Chart pluginExtensions must be an object.', 'seatcanvas' ) );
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
		foreach ( $document['sections'] as $section ) {
			if ( array_key_exists( 'curve', $section ) && ( ! is_numeric( $section['curve'] ) || ! is_finite( (float) $section['curve'] ) || (float) $section['curve'] < -100 || (float) $section['curve'] > 100 ) ) {
				return new \WP_Error( 'seatcanvas_invalid_section_curve', __( 'Section curve must be a finite number from -100 to 100.', 'seatcanvas' ) );
			}
			if ( ! isset( $section['geometry']['cutouts'] ) && ( ! is_array( $section['geometry'] ) || ! array_key_exists( 'cutouts', $section['geometry'] ) ) ) {
				continue;
			}
			$geometry = isset( $section['geometry'] ) && is_array( $section['geometry'] ) ? $section['geometry'] : array();
			$cutouts = array_key_exists( 'cutouts', $geometry ) ? $geometry['cutouts'] : null;
			if ( ! is_array( $cutouts ) || count( $cutouts ) > 50 ) {
				return new \WP_Error( 'seatcanvas_invalid_section_cutouts', __( 'A section can contain at most 50 rectangular or round cut-outs.', 'seatcanvas' ) );
			}
			if ( ! empty( $geometry['points'] ) || ! isset( $geometry['x'], $geometry['y'], $geometry['width'], $geometry['height'] ) || ! is_numeric( $geometry['x'] ) || ! is_numeric( $geometry['y'] ) || ! is_numeric( $geometry['width'] ) || ! is_numeric( $geometry['height'] ) || (float) $geometry['width'] <= 0 || (float) $geometry['height'] <= 0 ) {
				return new \WP_Error( 'seatcanvas_unsupported_section_cutouts', __( 'Cut-outs currently require a rectangular section with positive dimensions.', 'seatcanvas' ) );
			}
			if ( array_key_exists( 'rotation', $geometry ) && ( ! is_numeric( $geometry['rotation'] ) || (float) $geometry['rotation'] !== 0.0 ) ) {
				return new \WP_Error( 'seatcanvas_unsupported_section_cutouts', __( 'Cut-outs currently require an unrotated section.', 'seatcanvas' ) );
			}
			if ( array_key_exists( 'curve', $section ) && (float) $section['curve'] !== 0.0 ) {
				return new \WP_Error( 'seatcanvas_unsupported_section_cutouts', __( 'Cut-outs are not yet supported on curved sections.', 'seatcanvas' ) );
			}
			$cutout_boxes = array();
			foreach ( $cutouts as $cutout ) {
				if ( ! is_array( $cutout ) || array_diff( array_keys( $cutout ), array( 'id', 'type', 'x', 'y', 'width', 'height' ) ) ) {
					return new \WP_Error( 'seatcanvas_invalid_cutout_fields', __( 'Cut-outs contain an unsupported field or value.', 'seatcanvas' ) );
				}
				if ( ! is_array( $cutout ) || empty( $cutout['id'] ) || ! preg_match( self::ID_PATTERN, (string) $cutout['id'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_cutout_id', __( 'Every cut-out requires a valid UUID.', 'seatcanvas' ) );
				}
				$cutout_id = strtolower( $cutout['id'] );
				if ( isset( $ids[ $cutout_id ] ) ) {
					return new \WP_Error( 'seatcanvas_duplicate_id', __( 'Chart element IDs must be unique across the document, including cut-outs.', 'seatcanvas' ) );
				}
				$ids[ $cutout_id ] = 'cutouts';
				if ( empty( $cutout['type'] ) || ! in_array( $cutout['type'], array( 'rect', 'round' ), true ) || ! isset( $cutout['x'], $cutout['y'], $cutout['width'], $cutout['height'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_cutout', __( 'Cut-outs must be rectangular or round and include normalized bounds.', 'seatcanvas' ) );
				}
				foreach ( array( 'x', 'y', 'width', 'height' ) as $field ) {
					if ( ! is_numeric( $cutout[ $field ] ) || ! is_finite( (float) $cutout[ $field ] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_cutout', __( 'Cut-out bounds must be finite numbers.', 'seatcanvas' ) );
					}
				}
				$x = (float) $cutout['x'];
				$y = (float) $cutout['y'];
				$width = (float) $cutout['width'];
				$height = (float) $cutout['height'];
				if ( $x < 0 || $y < 0 || $width <= 0 || $height <= 0 || $x + $width > 1 || $y + $height > 1 ) {
					return new \WP_Error( 'seatcanvas_cutout_outside_section', __( 'Cut-outs must have positive dimensions and remain inside the section.', 'seatcanvas' ) );
				}
				foreach ( $cutout_boxes as $previous ) {
					if ( $x < $previous['x'] + $previous['width'] && $x + $width > $previous['x'] && $y < $previous['y'] + $previous['height'] && $y + $height > $previous['y'] ) {
						return new \WP_Error( 'seatcanvas_overlapping_cutouts', __( 'Section cut-outs cannot overlap.', 'seatcanvas' ) );
					}
				}
				$cutout_boxes[] = array( 'x' => $x, 'y' => $y, 'width' => $width, 'height' => $height );
				$cutout_left = (float) $geometry['x'] + $x * (float) $geometry['width'];
				$cutout_top = (float) $geometry['y'] + $y * (float) $geometry['height'];
				$cutout_width = $width * (float) $geometry['width'];
				$cutout_height = $height * (float) $geometry['height'];
				foreach ( $document['objects'] as $seat ) {
					if ( empty( $seat['type'] ) || 'seat' !== $seat['type'] || empty( $seat['section_id'] ) || strtolower( (string) $section['id'] ) !== strtolower( (string) $seat['section_id'] ) || empty( $seat['geometry'] ) || ! is_array( $seat['geometry'] ) ) {
						continue;
					}
					$seat_geometry = $seat['geometry'];
					if ( ! isset( $seat_geometry['x'], $seat_geometry['y'] ) || ! is_numeric( $seat_geometry['x'] ) || ! is_numeric( $seat_geometry['y'] ) || ! is_finite( (float) $seat_geometry['x'] ) || ! is_finite( (float) $seat_geometry['y'] ) ) {
						continue;
					}
					$seat_width = isset( $seat_geometry['width'] ) && is_numeric( $seat_geometry['width'] ) ? (float) $seat_geometry['width'] : 0.0;
					$seat_height = isset( $seat_geometry['height'] ) && is_numeric( $seat_geometry['height'] ) ? (float) $seat_geometry['height'] : 0.0;
					$angle = isset( $seat_geometry['rotation'] ) && is_numeric( $seat_geometry['rotation'] ) ? deg2rad( (float) $seat_geometry['rotation'] ) : 0.0;
					$half_width = ( abs( cos( $angle ) ) * $seat_width + abs( sin( $angle ) ) * $seat_height ) / 2;
					$half_height = ( abs( sin( $angle ) ) * $seat_width + abs( cos( $angle ) ) * $seat_height ) / 2;
					$center_x = (float) $seat_geometry['x'] + $seat_width / 2;
					$center_y = (float) $seat_geometry['y'] + $seat_height / 2;
					$nearest_x = max( $center_x - $half_width, min( $cutout_left + $cutout_width / 2, $center_x + $half_width ) );
					$nearest_y = max( $center_y - $half_height, min( $cutout_top + $cutout_height / 2, $center_y + $half_height ) );
					if ( 'rect' === $cutout['type'] ) {
						$intersects = $center_x + $half_width > $cutout_left && $center_x - $half_width < $cutout_left + $cutout_width && $center_y + $half_height > $cutout_top && $center_y - $half_height < $cutout_top + $cutout_height;
					} else {
						$radius_x = $cutout_width / 2;
						$radius_y = $cutout_height / 2;
						$distance = ( ( $nearest_x - ( $cutout_left + $radius_x ) ) ** 2 / ( $radius_x ** 2 ) ) + ( ( $nearest_y - ( $cutout_top + $radius_y ) ) ** 2 / ( $radius_y ** 2 ) );
						$intersects = $distance <= 1;
					}
					if ( $intersects ) {
						return new \WP_Error( 'seatcanvas_cutout_intersects_seat', __( 'A section cut-out cannot cover an existing seat.', 'seatcanvas' ) );
					}
				}
			}
		}
		$valid_types = array( 'seat', 'row', 'table', 'booth', 'general_admission', 'aisle', 'stage', 'shape', 'label', 'entrance', 'wayfinding' );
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
				return new \WP_Error( 'seatcanvas_invalid_capacity', __( 'Object capacity must be a positive integer.', 'seatcanvas' ) );
			}
			if ( 'general_admission' === $object['type'] ) {
				if ( ! isset( $object['capacity'] ) || ! is_int( $object['capacity'] ) || $object['capacity'] < 1 ) {
					return new \WP_Error( 'seatcanvas_ga_capacity_required', __( 'General Admission areas require a positive integer capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['accessible_capacity'] ) && ( ! is_int( $object['accessible_capacity'] ) || $object['accessible_capacity'] < 0 || $object['accessible_capacity'] > $object['capacity'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_accessible_capacity', __( 'Accessible capacity must be an integer between zero and total capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['min_per_order'] ) && ( ! is_int( $object['min_per_order'] ) || $object['min_per_order'] < 1 || $object['min_per_order'] > $object['capacity'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Minimum party size must be between one and the area capacity.', 'seatcanvas' ) );
				}
				if ( isset( $object['max_per_order'] ) && ( ! is_int( $object['max_per_order'] ) || $object['max_per_order'] < 1 || $object['max_per_order'] > $object['capacity'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Maximum party size must be between one and the area capacity.', 'seatcanvas' ) );
				}
				$minimum = isset( $object['min_per_order'] ) ? $object['min_per_order'] : 1;
				$maximum = isset( $object['max_per_order'] ) ? $object['max_per_order'] : $object['capacity'];
				if ( $minimum > $maximum ) {
					return new \WP_Error( 'seatcanvas_invalid_ga_order_limit', __( 'Minimum party size cannot exceed maximum party size.', 'seatcanvas' ) );
				}
			}
			if ( isset( $object['entry_label'] ) && ( ! is_string( $object['entry_label'] ) || strlen( $object['entry_label'] ) > 80 ) ) {
				return new \WP_Error( 'seatcanvas_invalid_entry_label', __( 'Entry label cannot exceed 80 characters.', 'seatcanvas' ) );
			}
			if ( 'wayfinding' === $object['type'] && ( empty( $object['wayfinding_type'] ) || ! in_array( $object['wayfinding_type'], array( 'gate', 'step_free_route', 'exit', 'stairs', 'lift', 'toilet', 'other' ), true ) ) ) {
				return new \WP_Error( 'seatcanvas_invalid_wayfinding_type', __( 'Wayfinding objects need a supported wayfinding type.', 'seatcanvas' ) );
			}
			if ( 'wayfinding' === $object['type'] && 'step_free_route' === $object['wayfinding_type'] ) {
				$points = isset( $geometry['points'] ) ? $geometry['points'] : array();
				if ( ! is_array( $points ) || count( $points ) < 2 ) {
					return new \WP_Error( 'seatcanvas_invalid_step_free_route', __( 'A step-free route needs at least two coordinate points.', 'seatcanvas' ) );
				}
				foreach ( $points as $point ) {
					if ( ! is_array( $point ) || ! isset( $point['x'], $point['y'] ) || ! is_numeric( $point['x'] ) || ! is_numeric( $point['y'] ) || ! is_finite( (float) $point['x'] ) || ! is_finite( (float) $point['y'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_step_free_route', __( 'Step-free route points must have finite x and y coordinates.', 'seatcanvas' ) );
					}
				}
			}
		}
		if ( array_key_exists( 'pluginExtensions', $document ) ) {
			$extensions = $document['pluginExtensions'];
			if ( array_diff( array_keys( $extensions ), array( 'focalPoint', 'seatAttributes', 'sections3D' ) ) ) {
				return new \WP_Error( 'seatcanvas_unknown_extension_field', __( 'Chart pluginExtensions contains an unsupported field.', 'seatcanvas' ) );
			}
			if ( array_key_exists( 'focalPoint', $extensions ) ) {
				if ( ! is_array( $extensions['focalPoint'] ) || array_diff( array_keys( $extensions['focalPoint'] ), array( 'x', 'y', 'z' ) ) ) {
					return new \WP_Error( 'seatcanvas_invalid_focal_point', __( 'Focal point must contain only x, y and z coordinates.', 'seatcanvas' ) );
				}
				if ( ! is_array( $extensions['focalPoint'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_focal_point', __( 'Focal point must contain x, y and z coordinates.', 'seatcanvas' ) );
				}
				foreach ( array( 'x', 'y', 'z' ) as $axis ) {
					if ( ! isset( $extensions['focalPoint'][ $axis ] ) || ! is_numeric( $extensions['focalPoint'][ $axis ] ) || ! is_finite( (float) $extensions['focalPoint'][ $axis ] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_focal_point', __( 'Focal point coordinates must be finite numbers.', 'seatcanvas' ) );
					}
				}
			}
			if ( array_key_exists( 'seatAttributes', $extensions ) ) {
				if ( ! is_array( $extensions['seatAttributes'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_seat_attributes', __( 'Seat attributes must be an object keyed by seat UUID.', 'seatcanvas' ) );
				}
				$valid_seat_types = array( 'standard', 'wheelchair', 'companion', 'aisle_transfer', 'limited_view', 'premium' );
				foreach ( $extensions['seatAttributes'] as $seat_id => $attributes ) {
					if ( is_array( $attributes ) && array_diff( array_keys( $attributes ), array( 'types', 'aisle', 'viewFromSeatUrl' ) ) ) {
						return new \WP_Error( 'seatcanvas_unknown_seat_attribute', __( 'Seat attributes contain an unsupported field.', 'seatcanvas' ) );
					}
					$seat_key = strtolower( (string) $seat_id );
					if ( ! preg_match( self::ID_PATTERN, (string) $seat_id ) || empty( $ids[ $seat_key ] ) || 'objects' !== $ids[ $seat_key ] || empty( $records[ $seat_key ]['type'] ) || 'seat' !== $records[ $seat_key ]['type'] || ! is_array( $attributes ) ) {
						return new \WP_Error( 'seatcanvas_invalid_seat_attributes', __( 'Seat attributes must reference an existing seat object by UUID.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'types', $attributes ) ) {
						if ( ! is_array( $attributes['types'] ) ) {
							return new \WP_Error( 'seatcanvas_invalid_seat_type', __( 'Seat types must be an array.', 'seatcanvas' ) );
						}
						$seen_types = array();
						foreach ( $attributes['types'] as $seat_type ) {
							if ( ! is_string( $seat_type ) || ! in_array( $seat_type, $valid_seat_types, true ) || isset( $seen_types[ $seat_type ] ) ) {
								return new \WP_Error( 'seatcanvas_invalid_seat_type', __( 'Seat types contain an unsupported or duplicate value.', 'seatcanvas' ) );
							}
							$seen_types[ $seat_type ] = true;
						}
					}
					if ( array_key_exists( 'aisle', $attributes ) && ! is_bool( $attributes['aisle'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_seat_aisle', __( 'The aisle seat attribute must be a boolean.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'viewFromSeatUrl', $attributes ) && null !== $attributes['viewFromSeatUrl'] && ( ! is_string( $attributes['viewFromSeatUrl'] ) || strlen( $attributes['viewFromSeatUrl'] ) > 2048 ) ) {
						return new \WP_Error( 'seatcanvas_invalid_seat_view_url', __( 'The view-from-seat URL must be null or a string up to 2,048 characters.', 'seatcanvas' ) );
					}
				}
			}
			if ( array_key_exists( 'sections3D', $extensions ) ) {
				if ( ! is_array( $extensions['sections3D'] ) ) {
					return new \WP_Error( 'seatcanvas_invalid_section_3d', __( 'Section 3D settings must be an array.', 'seatcanvas' ) );
				}
				foreach ( $extensions['sections3D'] as $settings ) {
					if ( is_array( $settings ) && array_diff( array_keys( $settings ), array( 'sectionId', 'zoneId', 'tier', 'slopePreset', 'slopeDegrees', 'frontElevationM', 'boundaryCutouts', 'mediaOverride' ) ) ) {
						return new \WP_Error( 'seatcanvas_unknown_section_3d_field', __( 'Section 3D settings contain an unsupported field.', 'seatcanvas' ) );
					}
					if ( ! is_array( $settings ) || empty( $settings['sectionId'] ) || ! is_string( $settings['sectionId'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_section_3d', __( 'Each section 3D settings record must reference an existing section.', 'seatcanvas' ) );
					}
					$section_key = strtolower( $settings['sectionId'] );
					if ( array_key_exists( 'zoneId', $settings ) && ( ! is_string( $settings['zoneId'] ) || ! isset( $ids[ strtolower( $settings['zoneId'] ) ] ) || 'zones' !== $ids[ strtolower( $settings['zoneId'] ) ] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_section_3d_zone', __( 'Section 3D zoneId must reference an existing zone.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'boundaryCutouts', $settings ) && ! is_array( $settings['boundaryCutouts'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_section_cutouts', __( 'Section boundary cut-outs must be an array.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'mediaOverride', $settings ) && null !== $settings['mediaOverride'] && ! is_array( $settings['mediaOverride'] ) ) {
						return new \WP_Error( 'seatcanvas_invalid_section_media', __( 'Section media override must be an object or null.', 'seatcanvas' ) );
					}
					if ( ! isset( $ids[ $section_key ] ) || 'sections' !== $ids[ $section_key ] ) {
						return new \WP_Error( 'seatcanvas_invalid_section_3d', __( 'Each section 3D settings record must reference an existing section.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'tier', $settings ) && ( ! is_int( $settings['tier'] ) || $settings['tier'] < 0 || $settings['tier'] > 3 ) ) {
						return new \WP_Error( 'seatcanvas_invalid_section_tier', __( 'Section tier must be an integer from zero to three.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'slopePreset', $settings ) && ! in_array( $settings['slopePreset'], array( 'flat', 'gentle', 'stadium', 'steep' ), true ) ) {
						return new \WP_Error( 'seatcanvas_invalid_slope_preset', __( 'Section slope preset is unsupported.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'slopeDegrees', $settings ) && ( ! is_numeric( $settings['slopeDegrees'] ) || ! is_finite( (float) $settings['slopeDegrees'] ) || (float) $settings['slopeDegrees'] < 0 || (float) $settings['slopeDegrees'] > 45 ) ) {
						return new \WP_Error( 'seatcanvas_invalid_slope_degrees', __( 'Section slope must be between zero and 45 degrees.', 'seatcanvas' ) );
					}
					if ( array_key_exists( 'frontElevationM', $settings ) && ( ! is_numeric( $settings['frontElevationM'] ) || ! is_finite( (float) $settings['frontElevationM'] ) || (float) $settings['frontElevationM'] < 0 ) ) {
						return new \WP_Error( 'seatcanvas_invalid_front_elevation', __( 'Section front elevation must be a nonnegative finite number.', 'seatcanvas' ) );
					}
				}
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
