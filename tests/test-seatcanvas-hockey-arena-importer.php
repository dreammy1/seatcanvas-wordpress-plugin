<?php
/**
 * Read-only SeatLayer-style import preview tests.
 * @package SeatCanvas
 */
class SeatCanvas_Hockey_Arena_Importer_Test extends WP_UnitTestCase {
	private function fixture() {
		return array(
			'version' => 1, 'name' => 'Hockey Arena', 'venueType' => 'MIXED',
			'categories' => array( array( 'key' => 'lower', 'label' => 'Lower', 'color' => '#123456', 'price' => 50 ) ),
			'zones' => array( array( 'id' => 'z-lower', 'label' => 'Lower Bowl' ) ),
			'objects' => array(
				array( 'type' => 'row', 'id' => 'row-a', 'origin' => array( 'x' => 0, 'y' => 0 ), 'seatCount' => 12, 'seatSpacing' => 23, 'categoryKey' => 'lower' ),
				array( 'type' => 'section', 'id' => 'section-a', 'zone' => 'z-lower', 'outline' => array( array( 'x' => 0, 'y' => 0 ), array( 'x' => 10, 'y' => 0 ), array( 'x' => 10, 'y' => 10 ) ) ),
				array( 'type' => 'shape', 'id' => 'rink', 'kind' => 'polygon', 'points' => array( array( 'x' => 0, 'y' => 0 ), array( 'x' => 10, 'y' => 0 ), array( 'x' => 10, 'y' => 10 ) ) ),
			),
		);
	}
	public function test_preview_is_read_only_and_requires_explicit_floor_mapping() {
		$preview = SeatCanvas\Hockey_Arena_Importer::preview( $this->fixture() );
		$this->assertSame( 'preview_only', $preview['status'] );
		$this->assertFalse( $preview['can_commit'] );
		$this->assertFalse( $preview['commit_supported'] );
		$this->assertSame( 12, $preview['counts']['seats_described'] );
		$this->assertSame( 15, $preview['estimated_canonical_object_count'] );
		$this->assertSame( 'z-lower', $preview['floor_mapping_required'][0]['zone_id'] );
	}
	public function test_preview_accepts_confirmed_floor_mapping_but_never_claims_commit_support() {
		$preview = SeatCanvas\Hockey_Arena_Importer::preview( $this->fixture(), array( 'z-lower' => 'Ground Floor' ) );
		$this->assertSame( array(), $preview['floor_mapping_required'] );
		$this->assertTrue( $preview['can_commit'] );
		$this->assertFalse( $preview['commit_supported'] );
	}
	public function test_preview_rejects_duplicate_source_ids() {
		$source = $this->fixture();
		$source['objects'][] = $source['objects'][0];
		$result = SeatCanvas\Hockey_Arena_Importer::preview( $source );
		$this->assertWPError( $result );
		$this->assertSame( 'seatcanvas_import_duplicate_source_id', $result->get_error_code() );
	}
	public function test_preview_rejects_unknown_category_reference() {
		$source = $this->fixture();
		$source['objects'][0]['categoryKey'] = 'missing';
		$preview = SeatCanvas\Hockey_Arena_Importer::preview( $source );
		$this->assertNotEmpty( $preview['issues'] );
		$this->assertFalse( $preview['can_commit'] );
	}
}
