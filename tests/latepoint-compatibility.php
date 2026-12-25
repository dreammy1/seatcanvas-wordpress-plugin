<?php
// Isolated adapter checks. These do not boot WordPress or LatePoint.
define( 'ABSPATH', __DIR__ );
require __DIR__ . '/../includes/class-seatcanvas-latepoint.php';
function check_latepoint_condition( $condition, $message ) {
	if ( ! $condition ) { throw new RuntimeException( $message ); }
}
check_latepoint_condition( 'missing' === SeatCanvas\LatePoint_Bridge::compatibility_status(), 'Missing core' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'service', 1 ), 'Missing core rejects targets' );
define( 'LATEPOINT_VERSION', '5.7.11' );
check_latepoint_condition( 'supported' === SeatCanvas\LatePoint_Bridge::compatibility_status(), 'Reviewed version' );
class OsServiceModel {
	public $id;
	public function __construct( $id ) { $this->id = $id; }
	public function is_new_record() { return 42 !== $this->id; }
}
check_latepoint_condition( SeatCanvas\LatePoint_Bridge::target_exists( 'service', 42 ), 'Existing service' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'service', 43 ), 'Missing service' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'event', 42 ), 'Missing event model' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'other', 42 ), 'Unknown target type' );
echo "LatePoint compatibility checks passed.\n";
