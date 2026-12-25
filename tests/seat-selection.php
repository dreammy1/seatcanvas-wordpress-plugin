<?php
define( 'ABSPATH', __DIR__ );
require __DIR__ . '/../includes/class-seatcanvas-reservations.php';
$doc = array( 'chart' => array( 'width' => 100, 'height' => 100 ), 'objects' => array(
	array( 'id' => 'row', 'type' => 'row', 'seat_ids' => array( 'a', 'b', 'c', 'd' ) ),
	array( 'id' => 'a', 'type' => 'seat', 'geometry' => array( 'x' => 48, 'y' => 50 ) ),
	array( 'id' => 'b', 'type' => 'seat', 'geometry' => array( 'x' => 50, 'y' => 50 ) ),
	array( 'id' => 'c', 'type' => 'seat', 'geometry' => array( 'x' => 52, 'y' => 50 ) ),
	array( 'id' => 'd', 'type' => 'seat', 'geometry' => array( 'x' => 54, 'y' => 50 ) ),
) );
$select = 'SeatCanvas\\Seat_Selection';
if ( array( 'a', 'b' ) !== $select::best_available( $doc, array( 'c' ), 2 ) ||
	array( 'c', 'd' ) !== $select::best_available( $doc, array( 'b' ), 2 ) ||
	array() !== $select::best_available( $doc, array( 'b', 'd' ), 2 ) ||
	array() !== $select::best_available( $doc, array(), 0 ) ) {
	throw new RuntimeException( 'Seat selection failed.' );
}
echo "Seat selection checks passed.\n";
