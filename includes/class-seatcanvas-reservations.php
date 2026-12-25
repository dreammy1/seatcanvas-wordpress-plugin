<?php
/**
 * Provider independent pricing and reservation ledger.
 *
 * All writers lock the binding row before reading or changing reservations.
 * Provider adapters must authenticate the owner and verify lifecycle events.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class Seat_Pricing {
	/** Prices are integer minor units configured by an administrator. */
	public static function validate( $config ) {
		if ( ! is_array( $config ) || empty( $config['currency'] ) ||
			! is_string( $config['currency'] ) || ! preg_match( '/^[A-Z]{3}$/', $config['currency'] ) ||
			! isset( $config['categories'] ) || ! is_array( $config['categories'] ) || count( $config['categories'] ) > 500 ) {
			return new \WP_Error( 'seatcanvas_invalid_price_config', __( 'Provide a currency and category prices in minor units.', 'seatcanvas' ), array( 'status' => 400 ) );
		}
		$clean = array( 'currency' => $config['currency'], 'categories' => array() );
		foreach ( $config['categories'] as $id => $amount ) {
			if ( ! is_string( $id ) || ! preg_match( '/^[-a-zA-Z0-9_]{1,80}$/', $id ) || ! is_int( $amount ) || $amount < 0 || $amount > 100000000 ) {
				return new \WP_Error( 'seatcanvas_invalid_price_config', __( 'Category prices must be nonnegative integer minor units.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$clean['categories'][ $id ] = $amount;
		}
		if ( array_key_exists( 'default_minor', $config ) ) {
			if ( ! is_int( $config['default_minor'] ) || $config['default_minor'] < 0 || $config['default_minor'] > 100000000 ) {
				return new \WP_Error( 'seatcanvas_invalid_price_config', __( 'The default price must be nonnegative integer minor units.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$clean['default_minor'] = $config['default_minor'];
		}
		return $clean;
	}

	/** Resolve the most specific assigned category, including zone defaults. */
	public static function category_for_seat( $seat, $objects, $sections, $zones ) {
		$row = $objects[ strtolower( $seat['row_id'] ?? '' ) ] ?? array();
		$table = $objects[ strtolower( $seat['table_id'] ?? '' ) ] ?? array();
		$section_id = ! empty( $seat['section_id'] ) ? $seat['section_id'] : ( $row['section_id'] ?? ( $table['section_id'] ?? '' ) );
		$section = $sections[ strtolower( $section_id ) ] ?? array();
		$zone_id = ! empty( $seat['zone_id'] ) ? $seat['zone_id'] : ( ! empty( $section['zone_id'] ) ? $section['zone_id'] : ( $row['zone_id'] ?? '' ) );
		$zone = $zones[ strtolower( $zone_id ) ] ?? array();
		foreach ( array( $seat, $row, $table, $section, $zone ) as $item ) {
			if ( ! empty( $item['category_id'] ) && is_string( $item['category_id'] ) ) { return $item['category_id']; }
		}
		return '';
	}

	public static function quote( $config, $document, $seat_ids ) {
		$config = self::validate( $config );
		if ( is_wp_error( $config ) ) { return $config; }
		$objects = array();
		$sections = array();
		$zones = array();
		foreach ( $document['objects'] ?? array() as $object ) { $objects[ strtolower( $object['id'] ) ] = $object; }
		foreach ( $document['sections'] ?? array() as $section ) { $sections[ strtolower( $section['id'] ) ] = $section; }
		foreach ( $document['zones'] ?? array() as $zone ) { $zones[ strtolower( $zone['id'] ) ] = $zone; }
		$quotes = array();
		foreach ( $seat_ids as $id ) {
			$seat = $objects[ $id ] ?? null;
			if ( ! $seat || 'seat' !== ( $seat['type'] ?? '' ) || ( isset( $seat['visible'] ) && ! $seat['visible'] ) ) {
				return new \WP_Error( 'seatcanvas_invalid_seat', __( 'A selected seat is not available in this revision.', 'seatcanvas' ), array( 'status' => 400 ) );
			}
			$category = self::category_for_seat( $seat, $objects, $sections, $zones );
			if ( ! array_key_exists( $category, $config['categories'] ) && ! array_key_exists( 'default_minor', $config ) ) {
				return new \WP_Error( 'seatcanvas_price_missing', __( 'A selected seat has no configured price.', 'seatcanvas' ), array( 'status' => 409 ) );
			}
			$quotes[ $id ] = array( 'amount_minor' => $config['categories'][ $category ] ?? $config['default_minor'], 'currency' => $config['currency'] );
		}
		return $quotes;
	}
}

/** Select contiguous seats in authored row order. The hold operation decides availability. */
final class Seat_Selection {
	public static function best_available( $document, $busy, $count ) {
		if ( ! is_array( $document ) || ! is_array( $busy ) || ! is_int( $count ) || $count < 1 || $count > 100 ) { return array(); }
		$objects = array();
		foreach ( $document['objects'] ?? array() as $object ) { if ( isset( $object['id'] ) ) { $objects[ strtolower( $object['id'] ) ] = $object; } }
		$sections = array(); $zones = array();
		foreach ( $document['sections'] ?? array() as $section ) { $sections[ strtolower( $section['id'] ) ] = $section; }
		foreach ( $document['zones'] ?? array() as $zone ) { $zones[ strtolower( $zone['id'] ) ] = $zone; }
		$unavailable = array_fill_keys( array_map( 'strtolower', $busy ), true );
		$focus = $document['chart']['focal_point'] ?? array();
		$fx = (float) ( $focus['x'] ?? ( $document['chart']['width'] ?? 0 ) / 2 );
		$fy = (float) ( $focus['y'] ?? ( $document['chart']['height'] ?? 0 ) / 2 );
		$best = array(); $best_score = INF;
		foreach ( $objects as $row ) {
			if ( 'row' !== ( $row['type'] ?? '' ) || empty( $row['seat_ids'] ) ) { continue; }
			$run = array(); $score = 0; $category = null;
			foreach ( $row['seat_ids'] as $raw_id ) {
				$id = strtolower( $raw_id ); $seat = $objects[ $id ] ?? null;
				$cat = $seat ? Seat_Pricing::category_for_seat( $seat, $objects, $sections, $zones ) : '';
				if ( ! $seat || 'seat' !== ( $seat['type'] ?? '' ) || isset( $unavailable[ $id ] ) || ( isset( $seat['visible'] ) && ! $seat['visible'] ) ) { $run = array(); $score = 0; $category = null; continue; }
				if ( null !== $category && $category !== $cat ) { $run = array(); $score = 0; }
				$category = $cat;
				$g = $seat['geometry'] ?? array();
				$run[] = $id; $score += hypot( (float) ( $g['x'] ?? 0 ) - $fx, (float) ( $g['y'] ?? 0 ) - $fy );
				if ( count( $run ) > $count ) {
					$first = array_shift( $run ); $fg = $objects[ $first ]['geometry'] ?? array();
					$score -= hypot( (float) ( $fg['x'] ?? 0 ) - $fx, (float) ( $fg['y'] ?? 0 ) - $fy );
				}
				if ( count( $run ) === $count && $score < $best_score ) { $best = $run; $best_score = $score; }
			}
		}
		return $best;
	}
}

final class Reservation_Service {
	private static function error( $code, $message, $status = 409 ) {
		return new \WP_Error( 'seatcanvas_' . $code, $message, array( 'status' => $status ) );
	}
	private static function tables() {
		global $wpdb;
		return array( $wpdb->prefix . 'seatcanvas_bindings', $wpdb->prefix . 'seatcanvas_reservations', $wpdb->prefix . 'seatcanvas_reservation_units' );
	}
	private static function digest( $value ) {
		return hash_hmac( 'sha256', $value, wp_salt( 'auth' ) );
	}
	private static function transaction( $callback ) {
		global $wpdb;
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
			return self::error( 'ledger_unavailable', __( 'Reservation storage is unavailable.', 'seatcanvas' ), 503 );
		}
		try {
			$result = $callback();
			if ( is_wp_error( $result ) ) {
				$wpdb->query( 'ROLLBACK' );
				return $result;
			}
			if ( false === $wpdb->query( 'COMMIT' ) ) { throw new \RuntimeException( 'Commit failed' ); }
			return $result;
		} catch ( \Throwable $e ) {
			$wpdb->query( 'ROLLBACK' );
			return self::error( 'ledger_unavailable', __( 'Reservation storage is unavailable. Please retry.', 'seatcanvas' ), 503 );
		}
	}
	private static function lock_binding( $id ) {
		global $wpdb;
		list( $table ) = self::tables();
		$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$table} WHERE id = %d FOR UPDATE", $id ) );
		if ( $wpdb->last_error ) { throw new \RuntimeException( 'Binding lock failed' ); }
		return $row;
	}
	private static function occurrence( $type, $occurrence ) {
		if ( ! is_array( $occurrence ) ) { return false; }
		if ( 'event' === $type ) {
			$date = $occurrence['date'] ?? '';
			$d = is_string( $date ) ? \DateTimeImmutable::createFromFormat( '!Y-m-d', $date, new \DateTimeZone( 'UTC' ) ) : false;
			return $d && $d->format( 'Y-m-d' ) === $date ? array( 'key' => 'date:' . $date, 'start' => null, 'end' => null ) : false;
		}
		if ( 'service' !== $type ) { return false; }
		$start = $occurrence['start_utc'] ?? '';
		$end = $occurrence['end_utc'] ?? '';
		foreach ( array( $start, $end ) as $value ) {
			$d = is_string( $value ) ? \DateTimeImmutable::createFromFormat( '!Y-m-d H:i:s', $value, new \DateTimeZone( 'UTC' ) ) : false;
			if ( ! $d || $d->format( 'Y-m-d H:i:s' ) !== $value ) { return false; }
		}
		return $start < $end ? array( 'key' => 'slots', 'start' => $start, 'end' => $end ) : false;
	}
	/** Read occupied and administratively blocked seats for a resolved occurrence. */
	private static function busy_seats( $binding, $slot, $exclude_reservation = 0 ) {
		global $wpdb;
		list( , $reservations, $units ) = self::tables();
		$blocks = $wpdb->prefix . 'seatcanvas_seat_blocks';
		$condition = ' AND r.scope_key = %s';
		$args = array( $binding->id, $slot['key'] );
		if ( 'service' === $binding->target_type ) {
			$condition .= ' AND r.start_utc < %s AND r.end_utc > %s';
			$args[] = $slot['end']; $args[] = $slot['start'];
		}
		$reservation_args = $args;
		$exclude = '';
		if ( $exclude_reservation ) { $exclude = ' AND r.id <> %d'; $reservation_args[] = $exclude_reservation; }
		$busy = $wpdb->get_col( $wpdb->prepare( "SELECT u.seat_id FROM {$units} u INNER JOIN {$reservations} r ON r.id = u.reservation_id WHERE r.binding_id = %d AND (r.state = 'confirmed' OR (r.state = 'held' AND r.expires_at > UTC_TIMESTAMP())) {$condition} {$exclude}", $reservation_args ) );
		if ( $wpdb->last_error ) { throw new \RuntimeException( 'Reservation lookup failed' ); }
		$block_sql = str_replace( 'r.', 'b.', $condition );
		$blocked = $wpdb->get_col( $wpdb->prepare( "SELECT b.seat_id FROM {$blocks} b WHERE b.binding_id = %d {$block_sql}", $args ) );
		if ( $wpdb->last_error ) { throw new \RuntimeException( 'Block lookup failed' ); }
		return array_values( array_unique( array_merge( $busy, $blocked ) ) );
	}
	/** Adapter only. The provider must resolve the occurrence before calling. */
	public static function availability( $binding_id, $occurrence ) {
		return self::transaction( static function () use ( $binding_id, $occurrence ) {
			$binding = self::lock_binding( $binding_id );
			$slot = $binding ? self::occurrence( $binding->target_type, $occurrence ) : false;
			if ( ! $binding || ! $binding->enabled || ! $slot ) { return self::error( 'invalid_occurrence', __( 'Invalid booking occurrence.', 'seatcanvas' ) ); }
			return self::busy_seats( $binding, $slot );
		} );
	}
	/** Suggest seats from a snapshot. Call hold() to reserve the returned IDs. */
	public static function best_available( $binding_id, $occurrence, $count ) {
		return self::transaction( static function () use ( $binding_id, $occurrence, $count ) {
			$binding = self::lock_binding( $binding_id );
			$slot = $binding ? self::occurrence( $binding->target_type, $occurrence ) : false;
			if ( ! $binding || ! $binding->enabled || ! $slot || ! is_int( $count ) || $count < 1 || $count > (int) $binding->max_seats ) {
				return self::error( 'invalid_occurrence', __( 'Invalid booking occurrence or seat count.', 'seatcanvas' ), 400 );
			}
			$revision = Chart_Repository::get_revision( $binding->revision_id );
			$doc = $revision ? json_decode( $revision->document, true ) : null;
			if ( ! is_array( $doc ) ) { return self::error( 'invalid_revision', __( 'Chart revision unavailable.', 'seatcanvas' ) ); }
			return Seat_Selection::best_available( $doc, self::busy_seats( $binding, $slot ), $count );
		} );
	}
	/** Block a canonical seat only when no overlapping reservation exists. */
	public static function block_seat( $binding_id, $occurrence, $seat_id, $reason ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { return self::error( 'forbidden', __( 'Permission denied.', 'seatcanvas' ), 403 ); }
		if ( ! is_string( $seat_id ) || ! preg_match( Chart_Validator::ID_PATTERN, $seat_id ) || ! is_string( $reason ) ) { return self::error( 'invalid_seat', __( 'Invalid seat.', 'seatcanvas' ), 400 ); }
		$seat_id = strtolower( $seat_id );
		return self::transaction( static function () use ( $binding_id, $occurrence, $seat_id, $reason ) {
			global $wpdb;
			$binding = self::lock_binding( $binding_id );
			$slot = $binding ? self::occurrence( $binding->target_type, $occurrence ) : false;
			$revision = $binding ? Chart_Repository::get_revision( $binding->revision_id ) : null;
			$doc = $revision ? json_decode( $revision->document, true ) : null;
			$found = false;
			foreach ( $doc['objects'] ?? array() as $object ) {
				if ( strtolower( $object['id'] ?? '' ) === $seat_id && 'seat' === ( $object['type'] ?? '' ) ) { $found = true; break; }
			}
			if ( ! $slot || ! $found ) { return self::error( 'invalid_seat', __( 'Invalid seat or occurrence.', 'seatcanvas' ), 400 ); }
			if ( in_array( $seat_id, self::busy_seats( $binding, $slot ), true ) ) { return self::error( 'seat_unavailable', __( 'This seat is already reserved or blocked.', 'seatcanvas' ) ); }
			$table = $wpdb->prefix . 'seatcanvas_seat_blocks';
			if ( false === $wpdb->insert( $table, array( 'binding_id' => $binding_id, 'scope_key' => $slot['key'], 'start_utc' => $slot['start'], 'end_utc' => $slot['end'], 'seat_id' => $seat_id, 'reason' => substr( sanitize_text_field( $reason ), 0, 190 ), 'created_by' => get_current_user_id(), 'created_at' => gmdate( 'Y-m-d H:i:s' ) ) ) ) { throw new \RuntimeException( 'Block write failed' ); }
			return (int) $wpdb->insert_id;
		} );
	}
	public static function unblock_seat( $binding_id, $block_id ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { return self::error( 'forbidden', __( 'Permission denied.', 'seatcanvas' ), 403 ); }
		return self::transaction( static function () use ( $binding_id, $block_id ) {
			global $wpdb;
			if ( ! self::lock_binding( $binding_id ) ) { return self::error( 'binding_missing', __( 'Link not found.', 'seatcanvas' ), 404 ); }
			$result = $wpdb->delete( $wpdb->prefix . 'seatcanvas_seat_blocks', array( 'id' => $block_id, 'binding_id' => $binding_id ) );
			if ( false === $result ) { throw new \RuntimeException( 'Block removal failed' ); }
			return (bool) $result;
		} );
	}
	/** Move a standalone confirmed reservation without changing its quantity or price. */
	public static function reassign_confirmed( $binding_id, $reservation_id, $seat_ids, $reason ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { return self::error( 'forbidden', __( 'Permission denied.', 'seatcanvas' ), 403 ); }
		if ( ! is_array( $seat_ids ) || ! $seat_ids || count( $seat_ids ) > 100 || ! is_string( $reason ) || '' === trim( $reason ) ) {
			return self::error( 'invalid_seat', __( 'Provide replacement seats and a reason.', 'seatcanvas' ), 400 );
		}
		$ids = array();
		foreach ( $seat_ids as $id ) {
			if ( ! is_string( $id ) || ! preg_match( Chart_Validator::ID_PATTERN, $id ) ) { return self::error( 'invalid_seat', __( 'Invalid seat ID.', 'seatcanvas' ), 400 ); }
			$ids[] = strtolower( $id );
		}
		if ( count( array_unique( $ids ) ) !== count( $ids ) ) { return self::error( 'duplicate_seat', __( 'Duplicate seat IDs are not allowed.', 'seatcanvas' ), 400 ); }
		sort( $ids, SORT_STRING );
		return self::transaction( static function () use ( $binding_id, $reservation_id, $ids, $reason ) {
			global $wpdb;
			list( , $reservations, $units ) = self::tables();
			$binding = self::lock_binding( $binding_id );
			if ( ! $binding || 'standalone' !== $binding->provider ) {
				return self::error( 'provider_sync_required', __( 'This booking requires its provider adapter to coordinate reassignment.', 'seatcanvas' ) );
			}
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$reservations} WHERE id = %d AND binding_id = %d AND state = 'confirmed' FOR UPDATE", $reservation_id, $binding_id ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Reservation lookup failed' ); }
			if ( ! $row ) { return self::error( 'reservation_missing', __( 'Confirmed reservation not found.', 'seatcanvas' ), 404 ); }
			$old = $wpdb->get_results( $wpdb->prepare( "SELECT seat_id, amount_minor, currency FROM {$units} WHERE reservation_id = %d ORDER BY seat_id", $reservation_id ), ARRAY_A );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Unit lookup failed' ); }
			if ( count( $old ) !== count( $ids ) ) { return self::error( 'quantity_changed', __( 'Reassignment must preserve the seat count.', 'seatcanvas' ) ); }
			$old_ids = array_column( $old, 'seat_id' );
			if ( $old_ids === $ids ) { return true; }
			$occurrence = 'event' === $binding->target_type ? array( 'date' => substr( $row->scope_key, 5 ) ) : array( 'start_utc' => $row->start_utc, 'end_utc' => $row->end_utc );
			$slot = self::occurrence( $binding->target_type, $occurrence );
			if ( ! $slot || (int) $row->revision_id !== (int) $binding->revision_id ) { return self::error( 'invalid_occurrence', __( 'Reservation occurrence or revision is invalid.', 'seatcanvas' ) ); }
			if ( array_intersect( $ids, self::busy_seats( $binding, $slot, $reservation_id ) ) ) { return self::error( 'seat_unavailable', __( 'A replacement seat is reserved or blocked.', 'seatcanvas' ) ); }
			$revision = Chart_Repository::get_revision( $row->revision_id );
			$quotes = Seat_Pricing::quote( json_decode( $binding->price_config, true ), $revision ? json_decode( $revision->document, true ) : array(), $ids );
			if ( is_wp_error( $quotes ) ) { return $quotes; }
			$old_total = 0; $new_total = 0; $currency = $old[0]['currency'] ?? '';
			foreach ( $old as $unit ) { if ( $unit['currency'] !== $currency ) { return self::error( 'price_changed', __( 'Reservation currency is inconsistent.', 'seatcanvas' ) ); } $old_total += (int) $unit['amount_minor']; }
			foreach ( $quotes as $quote ) { if ( $quote['currency'] !== $currency ) { return self::error( 'price_changed', __( 'Reassignment would change the currency.', 'seatcanvas' ) ); } $new_total += (int) $quote['amount_minor']; }
			if ( $old_total !== $new_total ) { return self::error( 'price_changed', __( 'Reassignment must preserve the paid total.', 'seatcanvas' ) ); }
			if ( false === $wpdb->delete( $units, array( 'reservation_id' => $reservation_id ) ) ) { throw new \RuntimeException( 'Unit replacement failed' ); }
			foreach ( $quotes as $seat_id => $quote ) {
				if ( false === $wpdb->insert( $units, array_merge( array( 'reservation_id' => $reservation_id, 'seat_id' => $seat_id ), $quote ) ) ) { throw new \RuntimeException( 'Unit replacement failed' ); }
			}
			$audit = $wpdb->prefix . 'seatcanvas_audit';
			$details = wp_json_encode( array( 'reservation_id' => (int) $reservation_id, 'binding_id' => (int) $binding_id, 'before' => $old_ids, 'after' => $ids, 'reason' => sanitize_text_field( $reason ) ) );
			if ( false === $wpdb->insert( $audit, array( 'chart_id' => $binding->chart_id, 'actor_user_id' => get_current_user_id(), 'action' => 'reservation_reassigned', 'details' => $details, 'created_at' => gmdate( 'Y-m-d H:i:s' ) ) ) ) { throw new \RuntimeException( 'Audit write failed' ); }
			return true;
		} );
	}
	/** Move a standalone booking to another occurrence while retaining its seats. */
	public static function reschedule_confirmed( $binding_id, $reservation_id, $occurrence, $reason ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { return self::error( 'forbidden', __( 'Permission denied.', 'seatcanvas' ), 403 ); }
		if ( ! is_string( $reason ) || '' === trim( $reason ) ) { return self::error( 'invalid_reason', __( 'Provide a reason for rescheduling.', 'seatcanvas' ), 400 ); }
		return self::transaction( static function () use ( $binding_id, $reservation_id, $occurrence, $reason ) {
			global $wpdb;
			list( , $reservations, $units ) = self::tables();
			$binding = self::lock_binding( $binding_id );
			if ( ! $binding || 'standalone' !== $binding->provider ) { return self::error( 'provider_sync_required', __( 'This booking requires its provider adapter to coordinate rescheduling.', 'seatcanvas' ) ); }
			$slot = self::occurrence( $binding->target_type, $occurrence );
			if ( ! $slot ) { return self::error( 'invalid_occurrence', __( 'Invalid booking occurrence.', 'seatcanvas' ), 400 ); }
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$reservations} WHERE id = %d AND binding_id = %d AND state = 'confirmed' FOR UPDATE", $reservation_id, $binding_id ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Reservation lookup failed' ); }
			if ( ! $row || (int) $row->revision_id !== (int) $binding->revision_id ) { return self::error( 'reservation_missing', __( 'Confirmed reservation not found.', 'seatcanvas' ), 404 ); }
			$seats = $wpdb->get_col( $wpdb->prepare( "SELECT seat_id FROM {$units} WHERE reservation_id = %d", $reservation_id ) );
			if ( $wpdb->last_error || ! $seats ) { throw new \RuntimeException( 'Unit lookup failed' ); }
			if ( array_intersect( $seats, self::busy_seats( $binding, $slot, $reservation_id ) ) ) { return self::error( 'seat_unavailable', __( 'A seat is unavailable at the new occurrence.', 'seatcanvas' ) ); }
			$before = array( 'scope_key' => $row->scope_key, 'start_utc' => $row->start_utc, 'end_utc' => $row->end_utc );
			$after = array( 'scope_key' => $slot['key'], 'start_utc' => $slot['start'], 'end_utc' => $slot['end'] );
			if ( $before === $after ) { return true; }
			if ( false === $wpdb->update( $reservations, array_merge( $after, array( 'updated_at' => gmdate( 'Y-m-d H:i:s' ) ) ), array( 'id' => $reservation_id ) ) ) { throw new \RuntimeException( 'Occurrence update failed' ); }
			$details = wp_json_encode( array( 'reservation_id' => (int) $reservation_id, 'binding_id' => (int) $binding_id, 'before' => $before, 'after' => $after, 'reason' => sanitize_text_field( $reason ) ) );
			if ( false === $wpdb->insert( $wpdb->prefix . 'seatcanvas_audit', array( 'chart_id' => $binding->chart_id, 'actor_user_id' => get_current_user_id(), 'action' => 'reservation_rescheduled', 'details' => $details, 'created_at' => gmdate( 'Y-m-d H:i:s' ) ) ) ) { throw new \RuntimeException( 'Audit write failed' ); }
			return true;
		} );
	}

	/** Admin operation. Pin a published revision and configure prices independently of chart defaults. */
	public static function configure( $provider, $type, $target_id, $chart_id, $revision_id, $prices, $minutes = 10, $max_seats = 8, $enabled = false ) {
		if ( ! current_user_can( 'manage_seatcanvas' ) ) { return self::error( 'forbidden', __( 'Permission denied.', 'seatcanvas' ), 403 ); }
		$prices = Seat_Pricing::validate( $prices );
		if ( is_wp_error( $prices ) ) { return $prices; }
		if ( ! is_string( $provider ) || ! preg_match( '/^[a-z0-9_]{1,32}$/', $provider ) ||
			! in_array( $type, array( 'service', 'event' ), true ) || ! is_int( $target_id ) || $target_id < 1 ||
			! is_int( $minutes ) || $minutes < 1 || $minutes > 30 || ! is_int( $max_seats ) || $max_seats < 1 || $max_seats > 100 ) {
			return self::error( 'invalid_binding', __( 'Invalid reservation configuration.', 'seatcanvas' ), 400 );
		}
		$revision = Chart_Repository::get_revision( $revision_id );
		$chart = Chart_Repository::get_chart( $chart_id );
		if ( ! $chart || 'archived' === $chart->status || ! $revision || 'published' !== $revision->revision_type || (int) $revision->chart_id !== (int) $chart_id ) {
			return self::error( 'invalid_revision', __( 'Choose a published chart revision.', 'seatcanvas' ), 400 );
		}
		return self::transaction( static function () use ( $provider, $type, $target_id, $chart_id, $revision_id, $prices, $minutes, $max_seats, $enabled ) {
			global $wpdb;
			list( $bindings, $reservations ) = self::tables();
			$old = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$bindings} WHERE provider = %s AND target_type = %s AND target_id = %d FOR UPDATE", $provider, $type, $target_id ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Binding lookup failed' ); }
			if ( $old ) {
				$blocks = $wpdb->prefix . 'seatcanvas_seat_blocks';
				$blocked = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$blocks} WHERE binding_id = %d LIMIT 1", $old->id ) );
				if ( $wpdb->last_error ) { throw new \RuntimeException( 'Block lookup failed' ); }
				if ( $blocked ) { return self::error( 'binding_in_use', __( 'Remove seat blocks before changing this link.', 'seatcanvas' ) ); }
				$active = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$reservations} WHERE binding_id = %d AND (state = 'confirmed' OR (state = 'held' AND expires_at > UTC_TIMESTAMP())) LIMIT 1", $old->id ) );
				if ( $wpdb->last_error ) { throw new \RuntimeException( 'Reservation lookup failed' ); }
				if ( $active ) { return self::error( 'binding_in_use', __( 'Resolve active reservations before changing this link.', 'seatcanvas' ) ); }
			}
			$data = array( 'provider' => $provider, 'target_type' => $type, 'target_id' => $target_id, 'chart_id' => $chart_id,
				'revision_id' => $revision_id, 'price_config' => wp_json_encode( $prices ), 'hold_minutes' => $minutes, 'max_seats' => $max_seats, 'enabled' => $enabled ? 1 : 0 );
			$result = $old ? $wpdb->update( $bindings, $data, array( 'id' => $old->id ) ) : $wpdb->insert( $bindings, $data );
			if ( false === $result ) { throw new \RuntimeException( 'Binding write failed' ); }
			return $old ? (int) $old->id : (int) $wpdb->insert_id;
		} );
	}

	/**
	 * Hold explicit canonical seats as one operation. Owner and request key must
	 * come from the adapter's authenticated booking session, never a seat ID.
	 */
	public static function hold( $binding_id, $occurrence, $seat_ids, $owner, $request_key ) {
		if ( ! is_string( $owner ) || strlen( $owner ) < 16 || strlen( $owner ) > 256 ||
			! is_string( $request_key ) || strlen( $request_key ) < 16 || strlen( $request_key ) > 256 ||
			! is_array( $seat_ids ) || ! $seat_ids || count( $seat_ids ) > 100 ) {
			return self::error( 'invalid_hold', __( 'Invalid hold request.', 'seatcanvas' ), 400 );
		}
		$ids = array();
		foreach ( $seat_ids as $id ) {
			if ( ! is_string( $id ) || ! preg_match( Chart_Validator::ID_PATTERN, $id ) ) { return self::error( 'invalid_seat', __( 'Invalid seat ID.', 'seatcanvas' ), 400 ); }
			$ids[] = strtolower( $id );
		}
		if ( count( array_unique( $ids ) ) !== count( $ids ) ) { return self::error( 'duplicate_seat', __( 'Duplicate seat IDs are not allowed.', 'seatcanvas' ), 400 ); }
		sort( $ids, SORT_STRING );
		return self::transaction( static function () use ( $binding_id, $occurrence, $ids, $owner, $request_key ) {
			global $wpdb;
			list( , $reservations, $units ) = self::tables();
			$binding = self::lock_binding( $binding_id );
			if ( ! $binding || ! $binding->enabled ) { return self::error( 'binding_missing', __( 'Seat selection is unavailable.', 'seatcanvas' ), 404 ); }
			$slot = self::occurrence( $binding->target_type, $occurrence );
			if ( ! $slot || count( $ids ) > (int) $binding->max_seats ) { return self::error( 'invalid_occurrence', __( 'Invalid occurrence or seat count.', 'seatcanvas' ), 400 ); }
			$owner_hash = self::digest( 'owner:' . $owner );
			$request_hash = self::digest( 'request:' . $owner . ':' . $request_key );
			$token = self::digest( 'token:' . $binding->id . ':' . $owner . ':' . $request_key );
			$fingerprint = hash( 'sha256', wp_json_encode( array( $binding->revision_id, $slot, $ids ) ) );
			$existing = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$reservations} WHERE binding_id = %d AND request_hash = %s", $binding->id, $request_hash ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Hold lookup failed' ); }
			if ( $existing ) {
				if ( ! hash_equals( $existing->fingerprint, $fingerprint ) || 'held' !== $existing->state || $existing->expires_at <= gmdate( 'Y-m-d H:i:s' ) ) {
					return self::error( 'request_conflict', __( 'This request key has already been used or expired.', 'seatcanvas' ) );
				}
				return array( 'id' => (int) $existing->id, 'token' => $token, 'expires_at' => $existing->expires_at );
			}
			$revision = Chart_Repository::get_revision( $binding->revision_id );
			if ( ! $revision || 'published' !== $revision->revision_type || (int) $revision->chart_id !== (int) $binding->chart_id ) {
				return self::error( 'invalid_revision', __( 'The linked revision is unavailable.', 'seatcanvas' ) );
			}
			// The price source is the binding, never the chart document.
			$quotes = Seat_Pricing::quote( json_decode( $binding->price_config, true ), json_decode( $revision->document, true ), $ids );
			if ( is_wp_error( $quotes ) ) { return $quotes; }
			$busy = array_intersect( $ids, self::busy_seats( $binding, $slot ) );
			if ( $busy ) { return self::error( 'seat_unavailable', __( 'One or more seats are no longer available.', 'seatcanvas' ) ); }
			$now = gmdate( 'Y-m-d H:i:s' );
			$expiry = gmdate( 'Y-m-d H:i:s', time() + 60 * (int) $binding->hold_minutes );
			if ( false === $wpdb->insert( $reservations, array( 'binding_id' => $binding->id, 'revision_id' => $binding->revision_id,
				'scope_key' => $slot['key'], 'start_utc' => $slot['start'], 'end_utc' => $slot['end'], 'state' => 'held',
				'owner_hash' => $owner_hash, 'request_hash' => $request_hash, 'fingerprint' => $fingerprint,
				'token_hash' => hash( 'sha256', $token ), 'expires_at' => $expiry, 'created_at' => $now, 'updated_at' => $now ) ) ) {
				throw new \RuntimeException( 'Hold write failed' );
			}
			$id = (int) $wpdb->insert_id;
			foreach ( $quotes as $seat_id => $quote ) {
				if ( false === $wpdb->insert( $units, array_merge( array( 'reservation_id' => $id, 'seat_id' => $seat_id ), $quote ) ) ) {
					throw new \RuntimeException( 'Seat write failed' );
				}
			}
			return array( 'id' => $id, 'token' => $token, 'expires_at' => $expiry );
		} );
	}

	/** Confirm only after the adapter verifies its provider's authoritative outcome. */
	public static function confirm( $binding_id, $token, $owner, $provider_ref ) {
		if ( ! is_string( $provider_ref ) || ! preg_match( '/^[a-zA-Z0-9:_.-]{1,190}$/', $provider_ref ) ) {
			return self::error( 'invalid_reference', __( 'A verified provider reference is required.', 'seatcanvas' ), 400 );
		}
		return self::transition( $binding_id, $token, $owner, 'confirmed', $provider_ref );
	}
	public static function release( $binding_id, $token, $owner ) {
		return self::transition( $binding_id, $token, $owner, 'released', null );
	}
	/** Revalidate a hold against the server-resolved booking occurrence before continuing. */
	public static function validate_hold( $binding_id, $token, $owner, $occurrence ) {
		if ( ! is_string( $token ) || ! preg_match( '/^[a-f0-9]{64}$/', $token ) || ! is_string( $owner ) || strlen( $owner ) < 16 ) {
			return self::error( 'invalid_token', __( 'Invalid reservation context.', 'seatcanvas' ), 403 );
		}
		return self::transaction( static function () use ( $binding_id, $token, $owner, $occurrence ) {
			global $wpdb;
			list( , $reservations, $units ) = self::tables();
			$binding = self::lock_binding( $binding_id );
			$slot = $binding ? self::occurrence( $binding->target_type, $occurrence ) : false;
			if ( ! $binding || ! $binding->enabled || ! $slot ) { return self::error( 'invalid_occurrence', __( 'Invalid booking occurrence.', 'seatcanvas' ) ); }
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$reservations} WHERE binding_id = %d AND token_hash = %s", $binding_id, hash( 'sha256', $token ) ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Hold lookup failed' ); }
			if ( ! $row || ! hash_equals( $row->owner_hash, self::digest( 'owner:' . $owner ) ) ||
				'held' !== $row->state || $row->expires_at <= gmdate( 'Y-m-d H:i:s' ) ||
				$row->scope_key !== $slot['key'] || $row->start_utc !== $slot['start'] || $row->end_utc !== $slot['end'] ||
				(int) $row->revision_id !== (int) $binding->revision_id ) {
				return self::error( 'hold_expired', __( 'The hold is expired or does not match this booking.', 'seatcanvas' ) );
			}
			$items = $wpdb->get_results( $wpdb->prepare( "SELECT seat_id, amount_minor, currency FROM {$units} WHERE reservation_id = %d ORDER BY seat_id", $row->id ), ARRAY_A );
			if ( $wpdb->last_error || ! $items ) { throw new \RuntimeException( 'Hold units unavailable' ); }
			return array( 'id' => (int) $row->id, 'expires_at' => $row->expires_at, 'units' => $items );
		} );
	}
	/** Call only after the provider confirms cancellation of this exact reference. */
	public static function cancel_confirmed( $binding_id, $provider_ref ) {
		if ( ! is_string( $provider_ref ) || ! preg_match( '/^[a-zA-Z0-9:_.-]{1,190}$/', $provider_ref ) ) {
			return self::error( 'invalid_reference', __( 'A verified provider reference is required.', 'seatcanvas' ), 400 );
		}
		return self::transaction( static function () use ( $binding_id, $provider_ref ) {
			global $wpdb;
			list( , $reservations ) = self::tables();
			if ( ! self::lock_binding( $binding_id ) ) { return self::error( 'binding_missing', __( 'Reservation not found.', 'seatcanvas' ), 404 ); }
			$result = $wpdb->query( $wpdb->prepare( "UPDATE {$reservations} SET state = 'cancelled', updated_at = UTC_TIMESTAMP() WHERE binding_id = %d AND provider_ref = %s AND state = 'confirmed'", $binding_id, $provider_ref ) );
			if ( false === $result ) { throw new \RuntimeException( 'Cancellation failed' ); }
			return (int) $result;
		} );
	}
	private static function transition( $binding_id, $token, $owner, $state, $reference ) {
		if ( ! is_string( $token ) || ! preg_match( '/^[a-f0-9]{64}$/', $token ) || ! is_string( $owner ) || strlen( $owner ) < 16 ) {
			return self::error( 'invalid_token', __( 'Invalid reservation context.', 'seatcanvas' ), 403 );
		}
		return self::transaction( static function () use ( $binding_id, $token, $owner, $state, $reference ) {
			global $wpdb;
			list( , $reservations ) = self::tables();
			if ( ! self::lock_binding( $binding_id ) ) { return self::error( 'binding_missing', __( 'Reservation not found.', 'seatcanvas' ), 404 ); }
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$reservations} WHERE binding_id = %d AND token_hash = %s FOR UPDATE", $binding_id, hash( 'sha256', $token ) ) );
			if ( $wpdb->last_error ) { throw new \RuntimeException( 'Reservation lookup failed' ); }
			if ( ! $row || ! hash_equals( $row->owner_hash, self::digest( 'owner:' . $owner ) ) ) {
				return self::error( 'invalid_token', __( 'Reservation not found.', 'seatcanvas' ), 403 );
			}
			if ( $row->state === $state && ( 'confirmed' !== $state || $row->provider_ref === $reference ) ) { return true; }
			if ( 'held' !== $row->state || $row->expires_at <= gmdate( 'Y-m-d H:i:s' ) ) {
				return self::error( 'hold_expired', __( 'This hold is no longer active.', 'seatcanvas' ) );
			}
			if ( false === $wpdb->update( $reservations, array( 'state' => $state, 'provider_ref' => $reference, 'updated_at' => gmdate( 'Y-m-d H:i:s' ) ), array( 'id' => $row->id ) ) ) {
				throw new \RuntimeException( 'Transition failed' );
			}
			return true;
		} );
	}
}
