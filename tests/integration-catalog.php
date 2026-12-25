<?php
// Isolated validation checks. WordPress and LatePoint are not booted.
define( 'ABSPATH', __DIR__ );
class WP_Error {}
function __( $text ) { return $text; }
function get_option( $key, $default = array() ) { return $GLOBALS['test_options'][ $key ] ?? $default; }
require __DIR__ . '/../includes/class-seatcanvas-reservations.php';
require __DIR__ . '/../includes/class-seatcanvas-integrations.php';
require __DIR__ . '/../includes/class-seatcanvas-latepoint-setup.php';
function check_catalog( $condition, $message ) {
	if ( ! $condition ) { throw new RuntimeException( $message ); }
}
use SeatCanvas\LatePoint_Setup as Setup;
use SeatCanvas\Integrations;
check_catalog( array( 'activated' => false, 'enabled' => false ) === Integrations::state(), 'Default off' );
$GLOBALS['test_options']['seatcanvas_latepoint_state'] = array( 'enabled' => true );
check_catalog( ! Integrations::state()['enabled'], 'Unactivated cannot enable' );
$GLOBALS['test_options']['seatcanvas_latepoint_state'] = array( 'activated' => true, 'enabled' => true );
check_catalog( Integrations::state()['enabled'], 'Activated and enabled' );
check_catalog( 1250 === Setup::amount_minor( '12.50' ) && 1200 === Setup::amount_minor( '12' ), 'Decimal conversion' );
foreach ( array( '-1', '1.234', '1e3', '1000001', array(), '' ) as $value ) {
	check_catalog( null === Setup::amount_minor( $value ), 'Invalid amount rejected' );
}
$categories = array( 'vip' => 'VIP', 'standard' => 'Standard' );
$config = Setup::price_config( array( 'default' => '5', 'rows' => array(
	array( 'categories' => array( 'vip', 'standard' ), 'amount' => '12.50' ),
) ), $categories, 'USD' );
check_catalog( 1250 === $config['categories']['vip'] && 500 === $config['default_minor'], 'Grouped category prices' );
check_catalog( null === Setup::price_config( array( 'default' => '0', 'rows' => array(
	array( 'categories' => array( 'vip' ), 'amount' => '1' ),
	array( 'categories' => array( 'vip' ), 'amount' => '2' ),
) ), $categories, 'USD' ), 'Duplicate categories rejected' );
check_catalog( null === Setup::price_config( array( 'default' => '0', 'rows' => array(
	array( 'categories' => array( 'unknown' ), 'amount' => '1' ),
) ), $categories, 'USD' ), 'Unknown categories rejected' );
check_catalog( null === Setup::price_config( array( 'default' => '0' ), $categories, 'JPY' ), 'Unsupported currency rejected' );
$zone = array( 'id' => 'zone', 'category_id' => 'standard' );
$section = array( 'id' => 'section', 'zone_id' => 'zone' );
$objects = array(
	'seat' => array( 'id' => 'seat', 'type' => 'seat', 'section_id' => 'section', 'row_id' => 'row' ),
	'row' => array( 'id' => 'row', 'type' => 'row', 'section_id' => 'section', 'category_id' => 'vip' ),
);
check_catalog( 'vip' === SeatCanvas\Seat_Pricing::category_for_seat( $objects['seat'], $objects, array( 'section' => $section ), array( 'zone' => $zone ) ), 'Row category outranks zone' );
unset( $objects['row']['category_id'] );
check_catalog( 'standard' === SeatCanvas\Seat_Pricing::category_for_seat( $objects['seat'], $objects, array( 'section' => $section ), array( 'zone' => $zone ) ), 'Zone fallback reaches seat' );
echo "Integration catalog validation checks passed.\n";
