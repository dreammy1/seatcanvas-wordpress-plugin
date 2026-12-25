<?php
class SeatCanvas_Venue_Import_Test extends WP_UnitTestCase {
	private function source( $curve = 0 ) {
		return array( 'version' => 1, 'name' => 'Test venue', 'categories' => array( array( 'key' => 'vip', 'label' => 'VIP', 'color' => '#123456', 'price' => 50 ) ),
			'zones' => array(), 'objects' => array(
				array( 'id' => 'section', 'type' => 'section', 'label' => 'Main', 'outline' => array(
					array( 'x' => 0, 'y' => 0 ), array( 'x' => 200, 'y' => 0 ), array( 'x' => 200, 'y' => 200 ), array( 'x' => 0, 'y' => 200 ) ) ),
				array( 'id' => 'row', 'type' => 'row', 'label' => 'A', 'origin' => array( 'x' => 20, 'y' => 20 ),
					'rotation' => 0, 'curve' => $curve, 'seatCount' => 3, 'seatSpacing' => 23, 'categoryKey' => 'vip',
					'overrides' => array( array( 'index' => 1, 'accessibility' => array( 'wheelchair' ) ) ) ) ) );
	}
	public function test_conversion_requires_floor_and_curve_consent() {
		$this->assertWPError( SeatCanvas\Venue_Import::prepare( $this->source(), array() ) );
		$this->assertWPError( SeatCanvas\Venue_Import::prepare( $this->source( 10 ), array( '__venue' => 'Ground' ) ) );
		$result = SeatCanvas\Venue_Import::prepare( $this->source( 10 ), array( '__venue' => 'Ground' ), true );
		$this->assertNotWPError( $result );
		$this->assertSame( 3, $result['report']['seats'] );
		$this->assertSame( 1, $result['report']['curved_rows'] );
		$this->assertCount( 1, $result['document']['pluginExtensions']['seatAttributes'] );
		$this->assertArrayNotHasKey( 'price', $result['document']['metadata']['categories'][0] );
	}
	public function test_duplicate_ids_and_unsupported_objects_are_rejected() {
		$source = $this->source();
		$source['objects'][] = $source['objects'][0];
		$this->assertWPError( SeatCanvas\Venue_Import::prepare( $source, array( '__venue' => 'Ground' ) ) );
		$source = $this->source();
		$source['objects'][] = array( 'id' => 'unknown', 'type' => 'unknown' );
		$this->assertWPError( SeatCanvas\Venue_Import::prepare( $source, array( '__venue' => 'Ground' ) ) );
	}
}
