<?php
// Isolated adapter checks. These do not boot WordPress or LatePoint.
define( 'ABSPATH', __DIR__ );
require __DIR__ . '/../includes/class-seatcanvas-latepoint.php';
function check_latepoint_condition( $condition, $message ) {
	if ( ! $condition ) { throw new RuntimeException( $message ); }
}
check_latepoint_condition( 'inactive' === SeatCanvas\LatePoint_Bridge::compatibility_status(), 'Missing core' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'service', 1 ), 'Missing core rejects targets' );
define( 'LATEPOINT_VERSION', '6.2.0' );
check_latepoint_condition( 'active' === SeatCanvas\LatePoint_Bridge::compatibility_status(), 'Version-independent plugin activity' );
class OsServiceModel {
	public $id;
	public function __construct( $id ) { $this->id = $id; }
	public function is_new_record() { return ! in_array( $this->id, array( 41, 42 ), true ); }
	public function is_active() { return 42 === $this->id; }
}
check_latepoint_condition( 'active' === SeatCanvas\LatePoint_Bridge::compatibility_status(), 'Active public model interface' );
check_latepoint_condition( SeatCanvas\LatePoint_Bridge::target_exists( 'service', 42 ), 'Existing active service' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'service', 41 ), 'Inactive service' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'service', 43 ), 'Missing service' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'event', 42 ), 'Missing event model' );
check_latepoint_condition( ! SeatCanvas\LatePoint_Bridge::target_exists( 'other', 42 ), 'Unknown target type' );
echo "LatePoint compatibility checks passed.\n";
