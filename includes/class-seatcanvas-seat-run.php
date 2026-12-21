<?php
/**
 * Compact row-run derived seat-key prototype.
 *
 * This class is an isolated prototype. It does not alter schema-v1 validation,
 * chart persistence, editor rendering, or buyer inventory behavior.
 *
 * @package SeatCanvas
 */
namespace SeatCanvas;

defined( 'ABSPATH' ) || exit;

final class Seat_Run {
	const IDENTITY_VERSION = 1;
	const MAX_SEATS_PER_RUN = 100000;

	/**
	 * Derive a deterministic UUIDv5 key for one virtual seat. This is not a canonical persisted seat ID.
	 *
	 * Identity depends only on the immutable row UUID and zero-based ordinal.
	 * Labels, category, geometry, spacing and accessibility are deliberately
	 * excluded so edits do not change a seat's derived key.
	 *
	 * @param string $row_id Canonical row UUID.
	 * @param int    $ordinal Zero-based seat ordinal.
	 * @return string
	 */
	public static function derived_seat_key( $row_id, $ordinal ) {
		$row_id = strtolower( (string) $row_id );
		if ( ! preg_match( Chart_Validator::ID_PATTERN, $row_id ) ) {
			throw new \InvalidArgumentException( 'A virtual seat requires a valid canonical row UUID.' );
		}
		if ( ! is_int( $ordinal ) || $ordinal < 0 || $ordinal >= self::MAX_SEATS_PER_RUN ) {
			throw new \InvalidArgumentException( 'Seat ordinal is outside the supported row-run range.' );
		}

		$hex = str_replace( '-', '', $row_id );
		$namespace = pack( 'H*', $hex );
		$name = 'seatcanvas:virtual-seat:v' . self::IDENTITY_VERSION . ':' . $ordinal;
		$bytes = substr( sha1( $namespace . $name, true ), 0, 16 );
		$bytes[6] = chr( ( ord( $bytes[6] ) & 0x0f ) | 0x50 );
		$bytes[8] = chr( ( ord( $bytes[8] ) & 0x3f ) | 0x80 );
		$parts = str_split( bin2hex( $bytes ), 4 );

		return strtolower(
			substr( $parts[0], 0, 8 ) . '-' .
			substr( $parts[1], 0, 4 ) . '-' .
			substr( $parts[2], 0, 4 ) . '-' .
			substr( $parts[3], 0, 4 ) . '-' .
			$parts[4] . $parts[5]
		);
	}

	/**
	 * Yield virtual seat references without materializing a full seat array.
	 *
	 * @param array $row Canonical row-run prototype.
	 * @return \Generator
	 */
	public static function virtual_seats( $row ) {
		if ( ! is_array( $row ) || empty( $row['id'] ) || ! isset( $row['seat_count'] ) || ! is_int( $row['seat_count'] ) || $row['seat_count'] < 1 || $row['seat_count'] > self::MAX_SEATS_PER_RUN ) {
			throw new \InvalidArgumentException( 'A row run requires a UUID, and a positive supported integer seat_count.' );
		}
		for ( $ordinal = 0; $ordinal < $row['seat_count']; ++$ordinal ) {
			yield array(
				'key' => self::derived_seat_key( $row['id'], $ordinal ),
				'row_id' => strtolower( $row['id'] ),
				'ordinal' => $ordinal,
			);
		}
	}
}
