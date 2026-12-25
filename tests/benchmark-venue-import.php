<?php
/**
 * CLI conversion benchmark. Pass local source JSON paths as arguments.
 * Uses a minimal WordPress shim; this does not test WordPress or browser performance.
 */
if ( 'cli' !== PHP_SAPI ) { exit( 1 ); }
define( 'ABSPATH', __DIR__ . '/' );
class WP_Error {
	private $message;
	public function __construct( $code, $message, $data = array() ) { $this->message = $message; }
	public function get_error_message() { return $this->message; }
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function __( $value, $domain = '' ) { return $value; }
function wp_json_encode( $value ) { return json_encode( $value ); }
function sanitize_text_field( $value ) { return trim( strip_tags( $value ) ); }
function sanitize_key( $value ) { return preg_replace( '/[^a-z0-9_-]/', '', strtolower( $value ) ); }
function wp_generate_uuid4() {
	$b = random_bytes( 16 ); $b[6] = chr( ( ord( $b[6] ) & 15 ) | 64 ); $b[8] = chr( ( ord( $b[8] ) & 63 ) | 128 );
	$h = bin2hex( $b );
	return substr( $h, 0, 8 ) . '-' . substr( $h, 8, 4 ) . '-' . substr( $h, 12, 4 ) . '-' . substr( $h, 16, 4 ) . '-' . substr( $h, 20 );
}
require dirname( __DIR__ ) . '/includes/class-seatcanvas-chart-validator.php';
require dirname( __DIR__ ) . '/includes/class-seatcanvas-venue-import.php';
if ( count( $argv ) < 2 ) { fwrite( STDERR, "Pass one or more venue JSON files.\n" ); exit( 2 ); }
$failed = false;
foreach ( array_slice( $argv, 1 ) as $file ) {
	$source = json_decode( file_get_contents( $file ), true );
	$mapping = array();
	foreach ( $source['zones'] ?? array() as $zone ) { $mapping[ $zone['id'] ] = $zone['label']; }
	if ( ! $mapping ) { $mapping['__venue'] = 'Ground'; }
	$start = microtime( true );
	$result = SeatCanvas\Venue_Import::prepare( $source, $mapping, true, true );
	$ms = round( ( microtime( true ) - $start ) * 1000 );
	if ( is_wp_error( $result ) ) {
		$failed = true;
		echo basename( $file ) . ': FAIL ' . $result->get_error_message() . " ({$ms} ms)\n";
	} else {
		$expected = 0;
		foreach ( $source['objects'] as $object ) {
			if ( in_array( $object['type'], array( 'row', 'table' ), true ) ) { $expected += $object['seatCount']; }
		}
		$actual = 0; $ids = array(); $valid = true;
		foreach ( $result['document']['objects'] as $object ) {
			if ( isset( $ids[ $object['id'] ] ) ) { $valid = false; }
			$ids[ $object['id'] ] = true;
			if ( 'seat' === $object['type'] ) { ++$actual; }
			if ( $object['geometry']['x'] < -0.001 || $object['geometry']['y'] < -0.001 ) { $valid = false; }
		}
		if ( $actual !== $expected || $actual !== $result['report']['seats'] || ! $valid ) {
			$failed = true;
			echo basename( $file ) . ": FAIL seat count, identity or bounds mismatch\n";
		} else {
			echo basename( $file ) . ': ' . wp_json_encode( $result['report'] ) . " ({$ms} ms, peak " . round( memory_get_peak_usage( true ) / 1048576, 1 ) . " MiB)\n";
		}
	}
	unset( $source, $result );
}
exit( $failed ? 1 : 0 );
