<?php
/**
 * WordPress PHPUnit bootstrap. Set WP_TESTS_DIR to a configured WP test suite.
 */
$tests_dir = getenv( 'WP_TESTS_DIR' );
if ( ! $tests_dir || ! file_exists( $tests_dir . '/includes/functions.php' ) ) {
	throw new RuntimeException( 'Set WP_TESTS_DIR to a configured WordPress PHPUnit test suite.' );
}
require_once $tests_dir . '/includes/functions.php';
tests_add_filter( 'muplugins_loaded', static function () {
	require dirname( __DIR__ ) . '/seatcanvas.php';
} );
require $tests_dir . '/includes/bootstrap.php';
SeatCanvas\Activator::activate();
