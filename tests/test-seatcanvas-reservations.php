<?php
/** WordPress database integration tests for the reservation contract. */
class SeatCanvas_Reservations_Test extends WP_UnitTestCase {
	private function setup_binding( $type, $provider = 'test' ) {
		$user = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user );
		$floor = '550e8400-e29b-41d4-a716-446655440001';
		$seat = '550e8400-e29b-41d4-a716-446655440002';
		$doc = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array( array( 'id' => $floor, 'name' => 'Floor' ) ), 'zones' => array(), 'sections' => array(),
			'objects' => array(
				array( 'id' => $seat, 'type' => 'seat', 'floor_id' => $floor, 'category_id' => 'vip', 'geometry' => array( 'x' => 10, 'y' => 10, 'width' => 16, 'height' => 16 ) ),
				array( 'id' => '550e8400-e29b-41d4-a716-446655440003', 'type' => 'seat', 'floor_id' => $floor, 'category_id' => 'vip', 'geometry' => array( 'x' => 30, 'y' => 10, 'width' => 16, 'height' => 16 ) ),
				array( 'id' => '550e8400-e29b-41d4-a716-446655440004', 'type' => 'seat', 'floor_id' => $floor, 'category_id' => 'standard', 'geometry' => array( 'x' => 50, 'y' => 10, 'width' => 16, 'height' => 16 ) ),
			),
			'metadata' => array( 'categories' => array( array( 'id' => 'vip', 'name' => 'VIP', 'price' => 999 ) ) ) );
		$chart = SeatCanvas\Chart_Repository::create_draft( 'Ledger test', $doc, $user );
		$this->assertIsInt( $chart );
		$revision = SeatCanvas\Chart_Repository::publish( $chart, $user );
		$this->assertIsInt( $revision );
		$binding = SeatCanvas\Reservation_Service::configure( $provider, $type, $chart, $chart, $revision,
			array( 'currency' => 'USD', 'categories' => array( 'vip' => 1250, 'standard' => 800 ) ), 10, 8, true );
		$this->assertIsInt( $binding );
		return array( $binding, $seat );
	}
	public function test_overlapping_service_slots_are_exclusive_and_retries_are_idempotent() {
		list( $binding, $seat ) = $this->setup_binding( 'service' );
		$slot = array( 'start_utc' => '2030-01-01 10:00:00', 'end_utc' => '2030-01-01 11:00:00' );
		$owner = 'random-owner-aaaaaaaa'; $key = 'request-key-aaaaaaaa';
		$hold = SeatCanvas\Reservation_Service::hold( $binding, $slot, array( $seat ), $owner, $key );
		$this->assertIsArray( $hold );
		$this->assertSame( $hold, SeatCanvas\Reservation_Service::hold( $binding, $slot, array( $seat ), $owner, $key ) );
		$overlap = array( 'start_utc' => '2030-01-01 10:30:00', 'end_utc' => '2030-01-01 11:30:00' );
		$this->assertWPError( SeatCanvas\Reservation_Service::hold( $binding, $overlap, array( $seat ), 'random-owner-bbbbbbbb', 'request-key-bbbbbbbb' ) );
		$this->assertWPError( SeatCanvas\Reservation_Service::validate_hold( $binding, $hold['token'], $owner, $overlap ) );
		$valid = SeatCanvas\Reservation_Service::validate_hold( $binding, $hold['token'], $owner, $slot );
		$this->assertSame( '1250', (string) $valid['units'][0]['amount_minor'] );
		$this->assertTrue( SeatCanvas\Reservation_Service::release( $binding, $hold['token'], $owner ) );
		$this->assertIsArray( SeatCanvas\Reservation_Service::hold( $binding, $overlap, array( $seat ), 'random-owner-bbbbbbbb', 'request-key-bbbbbbbb' ) );
	}
	public function test_event_dates_and_confirmed_cancellation_are_separate() {
		list( $binding, $seat ) = $this->setup_binding( 'event' );
		$owner = 'random-owner-aaaaaaaa';
		$hold = SeatCanvas\Reservation_Service::hold( $binding, array( 'date' => '2030-02-01' ), array( $seat ), $owner, 'request-key-aaaaaaaa' );
		$this->assertIsArray( $hold );
		$this->assertTrue( SeatCanvas\Reservation_Service::confirm( $binding, $hold['token'], $owner, 'registration:123' ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::confirm( $binding, $hold['token'], $owner, 'registration:123' ) );
		$this->assertWPError( SeatCanvas\Reservation_Service::hold( $binding, array( 'date' => '2030-02-01' ), array( $seat ), 'random-owner-bbbbbbbb', 'request-key-bbbbbbbb' ) );
		$this->assertIsArray( SeatCanvas\Reservation_Service::hold( $binding, array( 'date' => '2030-02-02' ), array( $seat ), 'random-owner-bbbbbbbb', 'request-key-bbbbbbbb' ) );
		$this->assertSame( 1, SeatCanvas\Reservation_Service::cancel_confirmed( $binding, 'registration:123' ) );
		$this->assertSame( 0, SeatCanvas\Reservation_Service::cancel_confirmed( $binding, 'registration:123' ) );
	}
	public function test_price_configuration_rejects_float_and_missing_category() {
		$this->assertWPError( SeatCanvas\Seat_Pricing::validate( array( 'currency' => 'USD', 'categories' => array( 'vip' => 1.5 ) ) ) );
		$this->assertWPError( SeatCanvas\Seat_Pricing::quote( array( 'currency' => 'USD', 'categories' => array() ),
			array( 'objects' => array( array( 'id' => 'seat', 'type' => 'seat', 'category_id' => 'vip' ) ) ), array( 'seat' ) ) );
	}
	public function test_blocks_follow_service_overlap_and_do_not_replace_holds() {
		list( $binding, $seat ) = $this->setup_binding( 'service' );
		$slot = array( 'start_utc' => '2030-01-01 10:00:00', 'end_utc' => '2030-01-01 11:00:00' );
		$overlap = array( 'start_utc' => '2030-01-01 10:30:00', 'end_utc' => '2030-01-01 11:30:00' );
		$block = SeatCanvas\Reservation_Service::block_seat( $binding, $slot, $seat, 'Maintenance' );
		$this->assertIsInt( $block );
		$this->assertSame( array( $seat ), SeatCanvas\Reservation_Service::availability( $binding, $overlap ) );
		$this->assertWPError( SeatCanvas\Reservation_Service::hold( $binding, $overlap, array( $seat ), 'random-owner-aaaaaaaa', 'request-key-aaaaaaaa' ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::unblock_seat( $binding, $block ) );
		$this->assertIsArray( SeatCanvas\Reservation_Service::hold( $binding, $overlap, array( $seat ), 'random-owner-aaaaaaaa', 'request-key-aaaaaaaa' ) );
		$this->assertWPError( SeatCanvas\Reservation_Service::block_seat( $binding, $slot, $seat, 'Maintenance' ) );
	}
	public function test_event_blocks_are_scoped_to_date() {
		list( $binding, $seat ) = $this->setup_binding( 'event' );
		$block = SeatCanvas\Reservation_Service::block_seat( $binding, array( 'date' => '2030-02-01' ), $seat, '' );
		$this->assertIsInt( $block );
		$this->assertSame( array(), SeatCanvas\Reservation_Service::availability( $binding, array( 'date' => '2030-02-02' ) ) );
	}
	public function test_standalone_reassignment_preserves_inventory_and_price() {
		list( $binding, $seat ) = $this->setup_binding( 'event', 'standalone' );
		$slot = array( 'date' => '2030-02-01' );
		$owner = 'random-owner-aaaaaaaa';
		$hold = SeatCanvas\Reservation_Service::hold( $binding, $slot, array( $seat ), $owner, 'request-key-aaaaaaaa' );
		$this->assertTrue( SeatCanvas\Reservation_Service::confirm( $binding, $hold['token'], $owner, 'booking:123' ) );
		$replacement = '550e8400-e29b-41d4-a716-446655440003';
		$cheaper = '550e8400-e29b-41d4-a716-446655440004';
		$this->assertWPError( SeatCanvas\Reservation_Service::reassign_confirmed( $binding, $hold['id'], array( $cheaper ), 'Move' ) );
		$this->assertSame( array( $seat ), SeatCanvas\Reservation_Service::availability( $binding, $slot ) );
		$block = SeatCanvas\Reservation_Service::block_seat( $binding, $slot, $replacement, 'Maintenance' );
		$this->assertIsInt( $block );
		$this->assertWPError( SeatCanvas\Reservation_Service::reassign_confirmed( $binding, $hold['id'], array( $replacement ), 'Move' ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::unblock_seat( $binding, $block ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::reassign_confirmed( $binding, $hold['id'], array( $replacement ), 'Move' ) );
		$this->assertSame( array( $replacement ), SeatCanvas\Reservation_Service::availability( $binding, $slot ) );
	}
	public function test_external_provider_reassignment_requires_adapter() {
		list( $binding, $seat ) = $this->setup_binding( 'event' );
		$this->assertWPError( SeatCanvas\Reservation_Service::reassign_confirmed( $binding, 1, array( $seat ), 'Move' ) );
	}
	public function test_standalone_reschedule_keeps_original_when_destination_is_blocked() {
		list( $binding, $seat ) = $this->setup_binding( 'service', 'standalone' );
		$original = array( 'start_utc' => '2030-01-01 10:00:00', 'end_utc' => '2030-01-01 11:00:00' );
		$destination = array( 'start_utc' => '2030-01-01 12:00:00', 'end_utc' => '2030-01-01 13:00:00' );
		$owner = 'random-owner-aaaaaaaa';
		$hold = SeatCanvas\Reservation_Service::hold( $binding, $original, array( $seat ), $owner, 'request-key-aaaaaaaa' );
		$this->assertTrue( SeatCanvas\Reservation_Service::confirm( $binding, $hold['token'], $owner, 'booking:123' ) );
		$block = SeatCanvas\Reservation_Service::block_seat( $binding, $destination, $seat, 'Maintenance' );
		$this->assertWPError( SeatCanvas\Reservation_Service::reschedule_confirmed( $binding, $hold['id'], $destination, 'Move' ) );
		$this->assertSame( array( $seat ), SeatCanvas\Reservation_Service::availability( $binding, $original ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::unblock_seat( $binding, $block ) );
		$this->assertTrue( SeatCanvas\Reservation_Service::reschedule_confirmed( $binding, $hold['id'], $destination, 'Move' ) );
		$this->assertSame( array(), SeatCanvas\Reservation_Service::availability( $binding, $original ) );
		$this->assertSame( array( $seat ), SeatCanvas\Reservation_Service::availability( $binding, $destination ) );
	}
}
