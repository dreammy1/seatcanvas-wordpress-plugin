<?php
/**
 * Versioned, preview-first conversion of SeatLayer-style venue JSON.
 * Imports create a new draft. Source IDs are retained as provenance.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class Venue_Import {
	const MAX_SOURCE_BYTES = 8388608;

	private static function error( $message, $details = array() ) {
		return new \WP_Error( 'seatcanvas_import_invalid', $message, array( 'status' => 400, 'details' => $details ) );
	}
	private static function point( $p ) {
		return is_array( $p ) && isset( $p['x'], $p['y'] ) && is_numeric( $p['x'] ) && is_numeric( $p['y'] )
			&& is_finite( (float) $p['x'] ) && is_finite( (float) $p['y'] )
			&& abs( (float) $p['x'] ) <= 10000000 && abs( (float) $p['y'] ) <= 10000000;
	}
	private static function polygon( $points ) {
		if ( ! is_array( $points ) || count( $points ) < 3 || count( $points ) > 10000 ) { return false; }
		foreach ( $points as $p ) { if ( ! self::point( $p ) ) { return false; } }
		return true;
	}
	private static function contains( $p, $polygon ) {
		$inside = false;
		for ( $i = 0, $j = count( $polygon ) - 1; $i < count( $polygon ); $j = $i++ ) {
			$a = $polygon[ $i ]; $b = $polygon[ $j ];
			if ( ( $a['y'] > $p['y'] ) !== ( $b['y'] > $p['y'] ) &&
				$p['x'] < ( $b['x'] - $a['x'] ) * ( $p['y'] - $a['y'] ) / ( $b['y'] - $a['y'] ) + $a['x'] ) { $inside = ! $inside; }
		}
		return $inside;
	}
	private static function section_contains( $section, $point ) {
		$g = $section['record']['geometry'];
		if ( $point['x'] < $g['x'] || $point['y'] < $g['y'] ||
			$point['x'] > $g['x'] + $g['width'] || $point['y'] > $g['y'] + $g['height'] ) { return false; }
		return self::contains( $point, $section['points'] );
	}
	private static function geometry( $points ) {
		$xs = array_column( $points, 'x' ); $ys = array_column( $points, 'y' );
		return array( 'x' => min( $xs ), 'y' => min( $ys ), 'width' => max( $xs ) - min( $xs ),
			'height' => max( $ys ) - min( $ys ), 'points' => $points );
	}
	private static function label( $value, $fallback ) {
		$value = is_scalar( $value ) ? sanitize_text_field( (string) $value ) : '';
		return '' === $value ? $fallback : substr( $value, 0, 190 );
	}
	private static function color( $value ) {
		return is_string( $value ) && preg_match( '/^#[0-9a-fA-F]{6}$/', $value ) ? strtoupper( $value ) : '#64748B';
	}

	/**
	 * Convert a supported export into a new canonical draft.
	 * Floor names must be supplied for every source zone; use __venue when
	 * the source has no zones. Curved row geometry requires explicit consent.
	 */
	public static function prepare( $source, $floor_mapping, $allow_approximate_curves = false, $omit_decor = false ) {
		if ( ! is_array( $source ) || 1 !== (int) ( $source['version'] ?? 0 ) ||
			! isset( $source['name'], $source['objects'], $source['categories'] ) ||
			! is_array( $source['objects'] ) || ! is_array( $source['categories'] ) || ! is_array( $source['zones'] ?? array() ) ||
			! is_array( $floor_mapping ) || count( $source['objects'] ) > 5000 || count( $source['categories'] ) > 500 || count( $source['zones'] ?? array() ) > 1000 ) {
			return self::error( __( 'Unsupported venue export or collection size.', 'seatcanvas' ) );
		}
		$json = wp_json_encode( $source );
		if ( false === $json || strlen( $json ) > self::MAX_SOURCE_BYTES ) { return self::error( __( 'The source exceeds the 8 MB import limit.', 'seatcanvas' ) ); }
		$zones = ! empty( $source['zones'] ) ? $source['zones'] : array( array( 'id' => '__venue', 'label' => 'Venue' ) );
		$doc = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px', 'width' => 1, 'height' => 1 ),
			'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array( 'categories' => array() ) );
		$floors = array(); $zone_ids = array(); $categories = array(); $sections = array(); $source_ids = array(); $mapping = array();
		$warnings = array(); $curved = 0; $seat_count = 0; $omitted = 0;
		$losses = array();
		$used = array(
			'row' => array( 'type', 'id', 'label', 'displayLabel', 'origin', 'rotation', 'curve', 'seatCount', 'seatSpacing', 'categoryKey', 'seatLabelStart', 'overrides' ),
			'section' => array( 'type', 'id', 'label', 'displayLabel', 'zone', 'outline', 'rake' ),
			'shape' => array( 'type', 'id', 'label', 'points', 'x', 'y', 'width', 'height', 'fill', 'role' ),
			'gaArea' => array( 'type', 'id', 'label', 'points', 'capacity', 'categoryKey' ),
			'text' => array( 'type', 'id', 'text', 'label', 'position' ),
			'table' => array( 'type', 'id', 'label', 'center', 'seatCount', 'rotation', 'seatArc', 'radius', 'categoryKey' ),
			'decorImage' => array( 'type', 'id' ),
		);
		$record_losses = static function ( $record, $fields, $prefix ) use ( &$losses ) {
			foreach ( array_keys( $record ) as $field ) {
				if ( ! in_array( $field, $fields, true ) ) {
					$key = $prefix . '.' . sanitize_key( (string) $field );
					$losses[ $key ] = ( $losses[ $key ] ?? 0 ) + 1;
				}
			}
		};
		$record_losses( $source, array( 'version', 'name', 'objects', 'categories', 'zones', 'focalPoint' ), 'venue' );
		foreach ( $source['categories'] as $category ) {
			if ( is_array( $category ) ) { $record_losses( $category, array( 'key', 'label', 'color' ), 'category' ); }
		}
		foreach ( $source['zones'] ?? array() as $zone ) {
			if ( is_array( $zone ) ) { $record_losses( $zone, array( 'id', 'label' ), 'zone' ); }
		}
		foreach ( $source['objects'] as $object ) {
			if ( is_array( $object ) && isset( $object['type'] ) && is_string( $object['type'] ) && isset( $used[ $object['type'] ] ) ) {
				$record_losses( $object, $used[ $object['type'] ], $object['type'] );
				if ( 'row' === $object['type'] && is_array( $object['overrides'] ?? null ) ) {
					foreach ( $object['overrides'] as $override ) {
						if ( is_array( $override ) ) { $record_losses( $override, array( 'index', 'accessibility' ), 'row.override' ); }
					}
				}
			}
		}
		foreach ( $zones as $zone ) {
			$key = $zone['id'] ?? '';
			if ( ! is_string( $key ) || '' === $key || isset( $zone_ids[ $key ] ) || empty( $floor_mapping[ $key ] ) || ! is_string( $floor_mapping[ $key ] ) ) {
				return self::error( __( 'Each unique source zone needs an explicit floor name.', 'seatcanvas' ) );
			}
			$name = self::label( $floor_mapping[ $key ], '' );
			if ( '' === $name ) { return self::error( __( 'Floor names cannot be empty.', 'seatcanvas' ) ); }
			if ( ! isset( $floors[ $name ] ) ) {
				$floors[ $name ] = wp_generate_uuid4();
				$doc['floors'][] = array( 'id' => $floors[ $name ], 'name' => $name );
			}
			$id = wp_generate_uuid4();
			$zone_ids[ $key ] = array( 'id' => $id, 'floor' => $floors[ $name ] );
			$doc['zones'][] = array( 'id' => $id, 'name' => self::label( $zone['label'] ?? '', $key ), 'floor_id' => $floors[ $name ] );
		}
		foreach ( $source['categories'] as $category ) {
			$key = $category['key'] ?? '';
			if ( ! is_string( $key ) || '' === $key || isset( $categories[ $key ] ) ) { return self::error( __( 'Category keys must be unique.', 'seatcanvas' ) ); }
			$id = 'cat_' . substr( hash( 'sha256', $key ), 0, 24 );
			$categories[ $key ] = $id;
			$doc['metadata']['categories'][] = array( 'id' => $id, 'name' => self::label( $category['label'] ?? '', $key ), 'color' => self::color( $category['color'] ?? '' ) );
		}
		foreach ( $source['objects'] as $object ) {
			if ( ! is_array( $object ) || ! isset( $object['type'] ) || ! is_string( $object['type'] ) ||
				( isset( $object['categoryKey'] ) && ! is_string( $object['categoryKey'] ) ) ||
				( isset( $object['zone'] ) && ! is_string( $object['zone'] ) ) ) {
				return self::error( __( 'An object has invalid type, category or zone fields.', 'seatcanvas' ) );
			}
			$key = $object['id'] ?? '';
			if ( ! is_string( $key ) || '' === $key || isset( $source_ids[ $key ] ) ) { return self::error( __( 'Object IDs must be unique strings.', 'seatcanvas' ) ); }
			$source_ids[ $key ] = true;
			$mapping[ $key ] = wp_generate_uuid4();
		}
		foreach ( $source['objects'] as $object ) {
			if ( 'section' !== ( $object['type'] ?? '' ) ) { continue; }
			$points = $object['outline'] ?? null;
			$zone = $object['zone'] ?? ( 1 === count( $zone_ids ) ? array_key_first( $zone_ids ) : '' );
			if ( ! self::polygon( $points ) || ! isset( $zone_ids[ $zone ] ) ) { return self::error( __( 'A section has an invalid outline or zone.', 'seatcanvas' ), array( 'source_id' => $object['id'] ) ); }
			$z = $zone_ids[ $zone ];
			$section = array( 'id' => $mapping[ $object['id'] ], 'name' => self::label( $object['displayLabel'] ?? $object['label'] ?? '', $object['id'] ),
				'floor_id' => $z['floor'], 'zone_id' => $z['id'], 'geometry' => self::geometry( $points ) );
			$doc['sections'][] = $section;
			$sections[] = array( 'record' => $section, 'points' => $points );
			if ( isset( $object['rake'] ) && is_numeric( $object['rake'] ) && $object['rake'] >= 0 && $object['rake'] <= 45 ) {
				$doc['pluginExtensions']['sections3D'][] = array( 'sectionId' => $section['id'], 'slopeDegrees' => (float) $object['rake'] );
			}
		}
		$attributes = array();
		foreach ( $source['objects'] as $object ) {
			$type = $object['type'] ?? '';
			if ( 'section' === $type ) { continue; }
			$id = $mapping[ $object['id'] ];
			if ( 'row' === $type ) {
				$origin = $object['origin'] ?? null; $count = $object['seatCount'] ?? 0;
				$spacing = $object['seatSpacing'] ?? 0; $angle = $object['rotation'] ?? 0; $curve = $object['curve'] ?? 0;
				if ( ! self::point( $origin ) || ! is_int( $count ) || $count < 1 || $count > 200 ||
					! is_numeric( $spacing ) || ! is_finite( (float) $spacing ) || $spacing <= 0 || $spacing > 10000 ||
					! is_numeric( $angle ) || ! is_finite( (float) $angle ) || ! is_numeric( $curve ) || ! is_finite( (float) $curve ) || abs( $curve ) > 10000 ) {
					return self::error( __( 'A row has invalid geometry or seat count.', 'seatcanvas' ), array( 'source_id' => $object['id'] ) );
				}
				$matches = array_values( array_filter( $sections, static function ( $s ) use ( $origin ) { return self::section_contains( $s, $origin ); } ) );
				if ( 1 !== count( $matches ) ) { return self::error( __( 'A row must start inside exactly one section.', 'seatcanvas' ), array( 'source_id' => $object['id'] ) ); }
				$s = $matches[0]['record']; $category = $object['categoryKey'] ?? '';
				if ( $category && ! isset( $categories[ $category ] ) ) { return self::error( __( 'A row references an unknown category.', 'seatcanvas' ) ); }
				if ( 0.0 !== (float) $curve ) {
					++$curved;
					if ( ! $allow_approximate_curves ) { return self::error( __( 'Curved rows require explicit approval of the approximate curve conversion.', 'seatcanvas' ) ); }
				}
				$seat_ids = array(); $xs = array(); $ys = array(); $radians = deg2rad( $angle );
				$overrides = array();
				if ( isset( $object['overrides'] ) && ! is_array( $object['overrides'] ) ) { return self::error( __( 'Row overrides must be a list.', 'seatcanvas' ) ); }
				if ( isset( $object['seatLabelStart'] ) && ( ! is_int( $object['seatLabelStart'] ) || $object['seatLabelStart'] < 0 || $object['seatLabelStart'] > 1000000 ) ) {
					return self::error( __( 'A row has an invalid starting seat number.', 'seatcanvas' ) );
				}
				foreach ( $object['overrides'] ?? array() as $override ) {
					if ( ! is_array( $override ) || ! isset( $override['index'] ) || ! is_int( $override['index'] ) || $override['index'] < 0 || $override['index'] >= $count ) {
						return self::error( __( 'A row has an invalid seat override.', 'seatcanvas' ) );
					}
					$overrides[ $override['index'] ] = $override;
				}
				for ( $i = 0; $i < $count; ++$i ) {
					$t = $count > 1 ? $i / ( $count - 1 ) : 0;
					$offset = sin( M_PI * $t ) * $curve;
					$x = $origin['x'] + cos( $radians ) * $spacing * $i - sin( $radians ) * $offset;
					$y = $origin['y'] + sin( $radians ) * $spacing * $i + cos( $radians ) * $offset;
					$seat_id = wp_generate_uuid4(); $seat_ids[] = $seat_id; $xs[] = $x; $ys[] = $y;
					$number = (int) ( $object['seatLabelStart'] ?? 1 ) + $i;
					$seat = array( 'id' => $seat_id, 'type' => 'seat', 'label' => (string) $number, 'seat_number' => $number,
						'row_id' => $id, 'section_id' => $s['id'], 'floor_id' => $s['floor_id'], 'zone_id' => $s['zone_id'],
						'geometry' => array( 'x' => $x - 8, 'y' => $y - 8, 'width' => 16, 'height' => 16, 'rotation' => $angle ) );
					if ( $category ) { $seat['category_id'] = $categories[ $category ]; }
					$types = array_values( array_intersect( (array) ( $overrides[ $i ]['accessibility'] ?? array() ), array( 'wheelchair', 'companion', 'aisle_transfer', 'limited_view', 'premium' ) ) );
					if ( $types ) { $attributes[ $seat_id ] = array( 'types' => array_values( array_unique( $types ) ) ); }
					$doc['objects'][] = $seat;
				}
				$row = array( 'id' => $id, 'type' => 'row', 'label' => self::label( $object['displayLabel'] ?? $object['label'] ?? '', $object['id'] ),
					'section_id' => $s['id'], 'floor_id' => $s['floor_id'], 'zone_id' => $s['zone_id'], 'seat_ids' => $seat_ids,
					'geometry' => array( 'x' => min( $xs ), 'y' => min( $ys ), 'width' => max( 1, max( $xs ) - min( $xs ) ), 'height' => max( 1, max( $ys ) - min( $ys ) ) ) );
				if ( $category ) { $row['category_id'] = $categories[ $category ]; }
				$doc['objects'][] = $row; $seat_count += $count;
			} elseif ( 'table' === $type ) {
				$center = $object['center'] ?? null; $count = $object['seatCount'] ?? 0;
				$radius = $object['radius'] ?? 0; $rotation = $object['rotation'] ?? 0; $arc = $object['seatArc'] ?? 360;
				if ( ! self::point( $center ) || ! is_int( $count ) || $count < 1 || $count > 100 ||
					! is_numeric( $radius ) || $radius <= 0 || $radius > 10000 || ! is_numeric( $rotation ) ||
					! is_finite( (float) $rotation ) || ! is_numeric( $arc ) || $arc <= 0 || $arc > 360 ) {
					return self::error( __( 'A table has invalid geometry or seat count.', 'seatcanvas' ) );
				}
				$matches = array_values( array_filter( $sections, static function ( $s ) use ( $center ) { return self::section_contains( $s, $center ); } ) );
				if ( 1 !== count( $matches ) ) { return self::error( __( 'A table must be inside exactly one section.', 'seatcanvas' ) ); }
				$s = $matches[0]['record']; $seat_ids = array();
				$category = $object['categoryKey'] ?? '';
				if ( $category && ! isset( $categories[ $category ] ) ) { return self::error( __( 'A table references an unknown category.', 'seatcanvas' ) ); }
				for ( $i = 0; $i < $count; ++$i ) {
					$angle = deg2rad( (float) $rotation + ( $count > 1 ? (float) $arc * $i / ( 360 == $arc ? $count : $count - 1 ) : 0 ) );
					$seat_id = wp_generate_uuid4(); $seat_ids[] = $seat_id;
					$seat = array( 'id' => $seat_id, 'type' => 'seat', 'label' => (string) ( $i + 1 ), 'seat_number' => $i + 1,
						'section_id' => $s['id'], 'floor_id' => $s['floor_id'], 'zone_id' => $s['zone_id'],
						'geometry' => array( 'x' => $center['x'] + cos( $angle ) * ( $radius + 12 ) - 8,
							'y' => $center['y'] + sin( $angle ) * ( $radius + 12 ) - 8, 'width' => 16, 'height' => 16, 'rotation' => rad2deg( $angle ) + 90 ) );
					if ( $category ) { $seat['category_id'] = $categories[ $category ]; }
					$doc['objects'][] = $seat;
				}
				$table = array( 'id' => $id, 'type' => 'table', 'label' => self::label( $object['label'] ?? '', $object['id'] ),
					'section_id' => $s['id'], 'floor_id' => $s['floor_id'], 'zone_id' => $s['zone_id'], 'seat_ids' => $seat_ids,
					'geometry' => array( 'x' => $center['x'] - $radius, 'y' => $center['y'] - $radius, 'width' => $radius * 2, 'height' => $radius * 2, 'rotation' => $rotation ) );
				if ( $category ) { $table['category_id'] = $categories[ $category ]; }
				$doc['objects'][] = $table; $seat_count += $count;
			} elseif ( 'decorImage' === $type ) {
				if ( ! $omit_decor ) { return self::error( __( 'Embedded decoration images require explicit permission to omit. Add a trusted image in the editor after import.', 'seatcanvas' ) ); }
				++$omitted;
			} elseif ( 'shape' === $type || 'gaArea' === $type || 'text' === $type ) {
				$points = $object['points'] ?? null;
				if ( self::polygon( $points ) ) { $geometry = self::geometry( $points ); }
				elseif ( 'text' === $type && self::point( $object['position'] ?? null ) ) {
					$geometry = array( 'x' => $object['position']['x'], 'y' => $object['position']['y'], 'width' => 120, 'height' => 24 );
				}
				elseif ( self::point( $object ) && isset( $object['width'], $object['height'] ) && is_numeric( $object['width'] ) && is_numeric( $object['height'] ) && $object['width'] > 0 && $object['height'] > 0 ) {
					$geometry = array_intersect_key( $object, array_flip( array( 'x', 'y', 'width', 'height' ) ) );
				} else { return self::error( __( 'A shape has unsupported geometry.', 'seatcanvas' ), array( 'source_id' => $object['id'] ) ); }
				$kind = 'text' === $type ? 'label' : ( 'gaArea' === $type ? 'general_admission' : ( 'stage' === ( $object['role'] ?? '' ) ? 'stage' : 'shape' ) );
				$item = array( 'id' => $id, 'type' => $kind, 'label' => self::label( $object['label'] ?? $object['text'] ?? '', $object['id'] ), 'geometry' => $geometry );
				if ( isset( $object['fill'] ) ) { $item['fill'] = self::color( $object['fill'] ); }
				if ( 'general_admission' === $kind ) {
					if ( ! isset( $object['capacity'] ) || ! is_int( $object['capacity'] ) || $object['capacity'] < 1 ) { return self::error( __( 'A standing area needs a positive capacity.', 'seatcanvas' ) ); }
					$item['capacity'] = $object['capacity'];
					if ( isset( $categories[ $object['categoryKey'] ?? '' ] ) ) { $item['category_id'] = $categories[ $object['categoryKey'] ]; }
				}
				$doc['objects'][] = $item;
			} else {
				return self::error( __( 'This export contains an unsupported object type. No chart was created.', 'seatcanvas' ), array( 'source_id' => $object['id'], 'type' => $type ) );
			}
			if ( count( $doc['objects'] ) > Chart_Validator::MAX_OBJECTS ) { return self::error( __( 'The converted chart exceeds the supported object limit.', 'seatcanvas' ) ); }
		}
		if ( $curved ) { $warnings[] = __( 'Curved rows use an approximate sine arc. Review seat positions before publishing.', 'seatcanvas' ); }
		if ( $omitted ) { $warnings[] = sprintf( __( '%d embedded decoration images were omitted.', 'seatcanvas' ), $omitted ); }
		$warnings[] = __( 'Source prices, theme and template settings are not imported. Configure booking prices separately.', 'seatcanvas' );
		if ( $attributes ) { $doc['pluginExtensions']['seatAttributes'] = $attributes; }
		if ( isset( $source['focalPoint'] ) && self::point( $source['focalPoint'] ) ) {
			$doc['pluginExtensions']['focalPoint'] = array( 'x' => (float) $source['focalPoint']['x'], 'y' => (float) $source['focalPoint']['y'], 'z' => 0 );
		}
		// Translate the entire venue into the editor's positive canvas space.
		$min_x = INF; $min_y = INF; $max_x = -INF; $max_y = -INF;
		foreach ( array_merge( $doc['sections'], $doc['objects'] ) as $item ) {
			$g = $item['geometry'];
			$min_x = min( $min_x, $g['x'] ); $min_y = min( $min_y, $g['y'] );
			$max_x = max( $max_x, $g['x'] + ( $g['width'] ?? 0 ) );
			$max_y = max( $max_y, $g['y'] + ( $g['height'] ?? 0 ) );
		}
		if ( ! is_finite( $min_x ) ) { return self::error( __( 'The venue contains no usable geometry.', 'seatcanvas' ) ); }
		$dx = 50 - $min_x; $dy = 50 - $min_y;
		foreach ( array( 'sections', 'objects' ) as $group ) {
			foreach ( $doc[ $group ] as &$item ) {
				$item['geometry']['x'] += $dx; $item['geometry']['y'] += $dy;
				if ( isset( $item['geometry']['points'] ) ) {
					foreach ( $item['geometry']['points'] as &$point ) { $point['x'] += $dx; $point['y'] += $dy; }
					unset( $point );
				}
			}
			unset( $item );
		}
		if ( isset( $doc['pluginExtensions']['focalPoint'] ) ) {
			$doc['pluginExtensions']['focalPoint']['x'] += $dx;
			$doc['pluginExtensions']['focalPoint']['y'] += $dy;
		}
		$doc['chart']['width'] = max( 100, $max_x - $min_x + 100 );
		$doc['chart']['height'] = max( 100, $max_y - $min_y + 100 );
		$doc['metadata']['importProvenance'] = array( 'format' => 'seatlayer-v1', 'sourceChecksum' => hash( 'sha256', $json ), 'objectIds' => $mapping );
		$validated = Chart_Validator::validate( $doc, self::label( $source['name'], 'Imported venue' ) );
		if ( is_wp_error( $validated ) ) { return $validated; }
		return array( 'document' => $validated, 'report' => array( 'seats' => $seat_count, 'sections' => count( $sections ),
			'objects' => count( $doc['objects'] ), 'curved_rows' => $curved, 'warnings' => $warnings, 'fields_not_imported' => $losses ) );
	}
}
