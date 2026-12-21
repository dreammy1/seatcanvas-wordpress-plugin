<?php
/**
 * Read-only preview for SeatLayer-style venue exports.
 *
 * This class deliberately does not create canonical chart records. Import
 * conversion must wait until floor mapping, identity mapping and capacity
 * constraints have been resolved by the user.
 *
 * @package SeatCanvas
 */
namespace SeatCanvas;

defined( 'ABSPATH' ) || exit;

final class Hockey_Arena_Importer {
	const MAX_CANONICAL_OBJECTS = 10000;
	const MAX_DOCUMENT_BYTES = 1048576;

	/**
	 * Inspect a source export without changing it or persisting a chart.
	 *
	 * @param mixed $source Decoded source JSON object.
	 * @param array $floor_mapping Optional source-zone ID => user-confirmed floor label map.
	 * @return array|\WP_Error
	 */
	public static function preview( $source, $floor_mapping = array() ) {
		if ( ! is_array( $source ) || ! isset( $source['version'], $source['name'], $source['zones'], $source['categories'], $source['objects'] ) ) {
			return new \WP_Error( 'seatcanvas_import_invalid_source', __( 'This file is not a supported SeatLayer-style venue export.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		if ( 1 !== (int) $source['version'] || ! is_array( $source['zones'] ) || ! is_array( $source['categories'] ) || ! is_array( $source['objects'] ) ) {
			return new \WP_Error( 'seatcanvas_import_invalid_source', __( 'The source export has an unsupported version or invalid collections.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		$source_json = wp_json_encode( $source );
		if ( false === $source_json ) {
			return new \WP_Error( 'seatcanvas_import_invalid_json', __( 'The source export could not be encoded safely.', 'seatcanvas' ), array( 'status' => 400 ) );
		}

		$zones = array();
		foreach ( $source['zones'] as $zone ) {
			if ( ! is_array( $zone ) || empty( $zone['id'] ) || empty( $zone['label'] ) || isset( $zones[ (string) $zone['id'] ] ) ) {
				return new \WP_Error( 'seatcanvas_import_invalid_zone', __( 'Every source zone must have a unique ID and label.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$zones[ (string) $zone['id'] ] = (string) $zone['label'];
		}
		$categories = array();
		foreach ( $source['categories'] as $category ) {
			if ( ! is_array( $category ) || empty( $category['key'] ) || empty( $category['label'] ) || isset( $categories[ (string) $category['key'] ] ) ) {
				return new \WP_Error( 'seatcanvas_import_invalid_category', __( 'Every source category must have a unique key and label.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$categories[ (string) $category['key'] ] = (string) $category['label'];
		}

		$counts = array( 'row' => 0, 'section' => 0, 'shape' => 0, 'seats_described' => 0, 'accessibility_overrides' => 0 );
		$source_ids = array();
		$issues = array();
		$warnings = array();
		foreach ( $source['objects'] as $object ) {
			if ( ! is_array( $object ) || empty( $object['id'] ) || empty( $object['type'] ) ) {
				return new \WP_Error( 'seatcanvas_import_invalid_object', __( 'Every source object must have an ID and type.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$id = (string) $object['id'];
			if ( isset( $source_ids[ $id ] ) ) {
				return new \WP_Error( 'seatcanvas_import_duplicate_source_id', __( 'Source object IDs must be unique.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$source_ids[ $id ] = true;
			$type = (string) $object['type'];
			if ( ! array_key_exists( $type, $counts ) || ! in_array( $type, array( 'row', 'section', 'shape' ), true ) ) {
				$issues[] = sprintf( __( 'Unsupported source object type: %s.', 'seatcanvas' ), $type );
				continue;
			}
			++$counts[ $type ];
			if ( 'row' === $type ) {
				$seat_count = isset( $object['seatCount'] ) ? absint( $object['seatCount'] ) : 0;
				if ( $seat_count < 1 || $seat_count > 200 ) {
					$issues[] = sprintf( __( 'Row %s has an invalid seat count.', 'seatcanvas' ), $id );
				}
				$counts['seats_described'] += $seat_count;
				if ( isset( $object['categoryKey'] ) && ! isset( $categories[ (string) $object['categoryKey'] ] ) ) {
					$issues[] = sprintf( __( 'Row %s references an unknown category.', 'seatcanvas' ), $id );
				}
				if ( isset( $object['overrides'] ) && is_array( $object['overrides'] ) ) {
					foreach ( $object['overrides'] as $override ) {
						if ( is_array( $override ) && ! empty( $override['accessibility'] ) ) {
							++$counts['accessibility_overrides'];
						}
					}
				}
				if ( empty( $object['origin'] ) || ! is_array( $object['origin'] ) || ! isset( $object['origin']['x'], $object['origin']['y'] ) || ! is_numeric( $object['origin']['x'] ) || ! is_numeric( $object['origin']['y'] ) ) {
					$issues[] = sprintf( __( 'Row %s is missing its origin coordinates.', 'seatcanvas' ), $id );
				}
			} elseif ( 'section' === $type ) {
				if ( empty( $object['zone'] ) || ! isset( $zones[ (string) $object['zone'] ] ) ) {
					$issues[] = sprintf( __( 'Section %s references an unknown zone.', 'seatcanvas' ), $id );
				}
				if ( empty( $object['outline'] ) || ! is_array( $object['outline'] ) || count( $object['outline'] ) < 3 ) {
					$issues[] = sprintf( __( 'Section %s has no usable outline.', 'seatcanvas' ), $id );
				}
			} elseif ( 'shape' === $type ) {
				if ( isset( $object['kind'] ) && 'polygon' === $object['kind'] && ( empty( $object['points'] ) || ! is_array( $object['points'] ) || count( $object['points'] ) < 3 ) ) {
					$issues[] = sprintf( __( 'Polygon shape %s has insufficient points.', 'seatcanvas' ), $id );
				}
			}
		}

		$missing_floor_mappings = array();
		foreach ( $zones as $zone_id => $zone_label ) {
			if ( empty( $floor_mapping[ $zone_id ] ) || ! is_string( $floor_mapping[ $zone_id ] ) ) {
				$missing_floor_mappings[] = array( 'zone_id' => $zone_id, 'zone_label' => $zone_label );
			}
		}
		$expanded_object_count = $counts['row'] + $counts['section'] + $counts['shape'] + $counts['seats_described'];
		if ( $expanded_object_count > self::MAX_CANONICAL_OBJECTS ) {
			$issues[] = sprintf(
				__( 'Expanded import would create approximately %1$d canonical objects, exceeding the current %2$d-object limit. No seats may be silently omitted.', 'seatcanvas' ),
				$expanded_object_count,
				self::MAX_CANONICAL_OBJECTS
			);
		}
		if ( strlen( $source_json ) > self::MAX_DOCUMENT_BYTES ) {
			$issues[] = __( 'The source JSON itself exceeds the current 1 MB chart-document limit.', 'seatcanvas' );
		}
		$warnings[] = __( 'Category prices are source display data only; checkout pricing requires a separate explicit pricing configuration.', 'seatcanvas' );

		return array(
			'status' => 'preview_only',
			'source' => array( 'name' => sanitize_text_field( $source['name'] ), 'version' => (int) $source['version'], 'venue_type' => isset( $source['venueType'] ) ? sanitize_key( $source['venueType'] ) : '' ),
			'counts' => $counts,
			'category_count' => count( $categories ),
			'zone_count' => count( $zones ),
			'source_bytes' => strlen( $source_json ),
			'estimated_canonical_object_count' => $expanded_object_count,
			'floor_mapping_required' => $missing_floor_mappings,
			'issues' => array_values( array_unique( $issues ) ),
			'warnings' => array_values( array_unique( $warnings ) ),
			'can_commit' => empty( $missing_floor_mappings ) && empty( $issues ),
			'commit_supported' => false,
			'notice' => __( 'This endpoint is read-only. It does not create charts, IDs, seats, or database records.', 'seatcanvas' ),
		);
	}
}
