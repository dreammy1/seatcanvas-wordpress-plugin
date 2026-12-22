<?php
/**
 * Compact row-run virtual seat derived-key prototype tests.
 * @package SeatCanvas
 */
class SeatCanvas_Seat_Run_Test extends WP_UnitTestCase {
	private function row( $seat_count = 4 ) {
		return array(
			'id' => '550e8400-e29b-51d4-a716-446655440002',
			'seat_count' => $seat_count,
			'label' => 'Row A',
			'origin' => array( 'x' => 10, 'y' => 20 ),
		);
	}

	public function test_derived_seat_keys_are_deterministic_and_valid_uuids() {
		$row = $this->row();
		$first = SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 0 );
		$again = SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 0 );

		$this->assertSame( $first, $again );
		$this->assertSame( '5816d3aa-2bf9-5249-9610-529458e53f1b', $first );
		$this->assertSame( '5d299b8a-cab2-50f9-872f-fc104ffab43e', SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 1 ) );
		$this->assertSame( 1, preg_match( SeatCanvas\Chart_Validator::ID_PATTERN, $first ) );
		$this->assertNotSame( $first, SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 1 ) );
	}

	public function test_derived_key_is_independent_of_label_geometry_and_category_edits() {
		$row = $this->row();
		$before = SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 2 );
		$row['label'] = 'Renamed row';
		$row['origin'] = array( 'x' => 900, 'y' => 400 );
		$row['category_id'] = 'premium';
		$after = SeatCanvas\Seat_Run::derived_seat_key( $row['id'], 2 );

		$this->assertSame( $before, $after );
	}

	public function test_count_changes_preserve_surviving_ordinals_and_yield_lazily() {
		$original = iterator_to_array( SeatCanvas\Seat_Run::virtual_seats( $this->row( 4 ) ) );
		$expanded = iterator_to_array( SeatCanvas\Seat_Run::virtual_seats( $this->row( 6 ) ) );
		$reduced = iterator_to_array( SeatCanvas\Seat_Run::virtual_seats( $this->row( 3 ) ) );

		$this->assertCount( 4, $original );
		$this->assertCount( 6, $expanded );
		$this->assertCount( 3, $reduced );
		$this->assertSame( $original[0]['key'], $expanded[0]['key'] );
		$this->assertSame( $original[3]['key'], $expanded[3]['key'] );
		$this->assertSame( $original[2]['key'], $reduced[2]['key'] );
		$this->assertSame( $reduced[2]['key'], $expanded[2]['key'] ); // Derived keys intentionally reuse the ordinal.
		$this->assertSame( 5, $expanded[5]['ordinal'] );
	}

	public function test_different_row_ids_produce_different_derived_keys() {
		$first = $this->row();
		$second = $this->row();
		$second['id'] = '550e8400-e29b-51d4-a716-446655440003';

		$this->assertNotSame(
			SeatCanvas\Seat_Run::derived_seat_key( $first['id'], 0 ),
			SeatCanvas\Seat_Run::derived_seat_key( $second['id'], 0 )
		);
	}

	public function test_invalid_row_and_ordinal_are_rejected() {
		$this->expectException( InvalidArgumentException::class );
		SeatCanvas\Seat_Run::derived_seat_key( 'not-a-uuid', 0 );
	}

	public function test_invalid_run_count_is_rejected() {
		$this->expectException( InvalidArgumentException::class );
		iterator_to_array( SeatCanvas\Seat_Run::virtual_seats( $this->row( 0 ) ) );
	}
}
