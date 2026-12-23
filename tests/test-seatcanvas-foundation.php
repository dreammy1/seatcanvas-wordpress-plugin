<?php
/**
 * Foundation integration tests.
 * @package SeatCanvas
 */
class SeatCanvas_Foundation_Test extends WP_UnitTestCase {
	public function test_activation_creates_plugin_tables_and_schema_version() {
		global $wpdb;
		SeatCanvas\Activator::activate();
		$this->assertNotFalse( $wpdb->get_var( "SHOW TABLES LIKE '{$wpdb->prefix}seatcanvas_charts'" ) );
		$this->assertNotFalse( $wpdb->get_var( "SHOW TABLES LIKE '{$wpdb->prefix}seatcanvas_revisions'" ) );
		$this->assertNotFalse( $wpdb->get_var( "SHOW TABLES LIKE '{$wpdb->prefix}seatcanvas_audit'" ) );
		$this->assertSame( SEATCANVAS_SCHEMA_VERSION, get_option( SeatCanvas\Activator::DB_VERSION_OPTION ) );
	}
	public function test_admin_capabilities_are_granted() {
		$role = get_role( 'administrator' );
		$this->assertTrue( $role->has_cap( 'manage_seatcanvas' ) );
		$this->assertTrue( $role->has_cap( 'edit_seatcanvas_charts' ) );
		$this->assertTrue( $role->has_cap( 'publish_seatcanvas_charts' ) );
	}
	public function test_published_revision_is_not_changed_by_later_draft() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_id = SeatCanvas\Chart_Repository::create_draft( 'Test venue', $document, $user_id );
		$this->assertIsInt( $chart_id );
		$published_id = SeatCanvas\Chart_Repository::publish( $chart_id, $user_id );
		$this->assertIsInt( $published_id );
		$before = SeatCanvas\Chart_Repository::get_revision( $published_id );
		$document['metadata']['draft_change'] = true;
		$new_draft = SeatCanvas\Chart_Repository::save_draft( $chart_id, 'Test venue', $document, $user_id );
		$this->assertIsInt( $new_draft );
		$after = SeatCanvas\Chart_Repository::get_revision( $published_id );
		$this->assertSame( $before->document, $after->document );
		$this->assertSame( $before->checksum, $after->checksum );
	}
	/** Empty maps must survive both new storage and legacy associative decoding. */
	public function test_empty_chart_maps_are_encoded_as_objects() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(),
			'metadata' => array(), 'pluginExtensions' => array( 'seatAttributes' => array(), 'sections3D' => array() ),
		);
		$chart_id = SeatCanvas\Chart_Repository::create_draft( 'Empty maps', $document, $user_id );
		$this->assertIsInt( $chart_id );
		$chart = SeatCanvas\Chart_Repository::get_chart( $chart_id );
		$revision = SeatCanvas\Chart_Repository::get_revision( $chart->current_draft_revision_id );
		$stored = json_decode( $revision->document );
		$this->assertIsObject( $stored->metadata );
		$this->assertIsObject( $stored->pluginExtensions->seatAttributes );
		$this->assertSame( array(), $stored->floors );
		$this->assertSame( array(), $stored->pluginExtensions->sections3D );
		$legacy = json_decode( '{"metadata":[],"pluginExtensions":{"seatAttributes":[],"sections3D":[]},"objects":[]}', true );
		$restored = json_decode( wp_json_encode( SeatCanvas\Chart_Repository::document_for_json( $legacy ) ) );
		$this->assertIsObject( $restored->metadata );
		$this->assertIsObject( $restored->pluginExtensions->seatAttributes );
		$this->assertSame( array(), $restored->objects );
	}
	public function test_migration_rerun_preserves_existing_chart_data() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_id = SeatCanvas\Chart_Repository::create_draft( 'Preserved chart', $document, $user_id );
		$this->assertIsInt( $chart_id );
		SeatCanvas\Activator::migrate();
		$this->assertNotNull( SeatCanvas\Chart_Repository::get_chart( $chart_id ) );
	}
	public function test_invalid_chart_schema_is_rejected() {
		$result = SeatCanvas\Chart_Repository::create_draft( 'Invalid', array( 'schema_version' => 99, 'objects' => array() ), get_current_user_id() );
		$this->assertWPError( $result );
	}
	public function test_chart_validator_accepts_stable_seat_identity_and_preserves_id() {
		$seat_id = '550e8400-e29b-41d4-a716-446655440000';
		$document = array(
			'schema_version' => 1,
			'chart' => array( 'unit' => 'px' ),
			'floors' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440001', 'name' => 'Ground' ) ),
			'zones' => array(),
			'sections' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440002', 'name' => 'Main', 'floor_id' => '550e8400-e29b-41d4-a716-446655440001' ) ),
			'objects' => array( array( 'id' => $seat_id, 'type' => 'seat', 'section_id' => '550e8400-e29b-41d4-a716-446655440002', 'label' => 'A-01', 'geometry' => array( 'x' => 10, 'y' => 20, 'width' => 28, 'height' => 28 ) ) ),
			'metadata' => array(),
		);
		$result = SeatCanvas\Chart_Validator::validate( $document, 'Main Hall' );
		$this->assertNotWPError( $result );
		$this->assertSame( $seat_id, $result['objects'][0]['id'] );
		$this->assertSame( 'Main Hall', $result['chart']['title'] );
	}
	public function test_general_admission_requires_valid_capacity_and_preserves_booking_limits() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440010', 'name' => 'Ground' ) ),
			'zones' => array(), 'sections' => array(),
			'objects' => array( array(
				'id' => '550e8400-e29b-41d4-a716-446655440011', 'type' => 'general_admission',
				'floor_id' => '550e8400-e29b-41d4-a716-446655440010', 'label' => 'Standing floor',
				'capacity' => 500, 'accessible_capacity' => 12, 'min_per_order' => 1,
				'max_per_order' => 8, 'entry_label' => 'North gate',
				'geometry' => array( 'x' => 10, 'y' => 20, 'width' => 300, 'height' => 180 ),
			) ), 'metadata' => array(),
		);
		$result = SeatCanvas\Chart_Validator::validate( $document, 'GA test' );
		$this->assertNotWPError( $result );
		$this->assertSame( 500, $result['objects'][0]['capacity'] );
		$this->assertSame( 12, $result['objects'][0]['accessible_capacity'] );
	}
	public function test_general_admission_rejects_accessible_capacity_above_total() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(),
			'objects' => array( array(
				'id' => '550e8400-e29b-41d4-a716-446655440012', 'type' => 'general_admission',
				'capacity' => 20, 'accessible_capacity' => 21,
				'geometry' => array( 'x' => 0, 'y' => 0, 'width' => 100, 'height' => 100 ),
			) ), 'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Invalid GA' ) );
	}
	public function test_general_admission_rejects_minimum_party_size_above_maximum() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(),
			'objects' => array( array(
				'id' => '550e8400-e29b-41d4-a716-446655440014', 'type' => 'general_admission',
				'capacity' => 30, 'min_per_order' => 6, 'max_per_order' => 4,
				'geometry' => array( 'x' => 0, 'y' => 0, 'width' => 100, 'height' => 100 ),
			) ), 'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Invalid party limits' ) );
	}
	public function test_general_admission_requires_capacity() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(),
			'objects' => array( array(
				'id' => '550e8400-e29b-41d4-a716-446655440013', 'type' => 'general_admission',
				'geometry' => array( 'x' => 0, 'y' => 0, 'width' => 100, 'height' => 100 ),
			) ), 'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Missing GA capacity' ) );
	}
	public function test_chart_validator_rejects_duplicate_ids() {
		$id = '550e8400-e29b-41d4-a716-446655440001';
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array( array( 'id' => $id, 'name' => 'Ground' ) ),
			'zones' => array(), 'sections' => array(),
			'objects' => array( array( 'id' => $id, 'type' => 'seat', 'geometry' => array( 'x' => 0, 'y' => 0 ) ) ),
			'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Duplicate IDs' ) );
	}
	public function test_chart_validator_rejects_negative_geometry_dimensions() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(),
			'objects' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440003', 'type' => 'seat', 'geometry' => array( 'x' => 0, 'y' => 0, 'width' => -1 ) ) ),
			'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Negative width' ) );
	}
	public function test_chart_validator_rejects_dangling_section_reference() {
		$document = array(
			'schema_version' => 1, 'chart' => array( 'unit' => 'px' ),
			'floors' => array(), 'zones' => array(), 'sections' => array(),
			'objects' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440004', 'type' => 'seat', 'section_id' => '550e8400-e29b-41d4-a716-446655440005', 'geometry' => array( 'x' => 0, 'y' => 0 ) ) ),
			'metadata' => array(),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Dangling reference' ) );
	}


	public function test_chart_list_is_scoped_to_owner_unless_manager() {
		$owner_a = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$owner_b = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_a = SeatCanvas\Chart_Repository::create_draft( 'Owner A chart', $document, $owner_a );
		$chart_b = SeatCanvas\Chart_Repository::create_draft( 'Owner B chart', $document, $owner_b );
		$this->assertIsInt( $chart_a );
		$this->assertIsInt( $chart_b );
		$only_a = SeatCanvas\Chart_Repository::list_charts( $owner_a, false );
		$ids_a = array_map( 'strval', wp_list_pluck( $only_a, 'id' ) );
		$this->assertContains( (string) $chart_a, $ids_a );
		$this->assertNotContains( (string) $chart_b, $ids_a );
		$all = SeatCanvas\Chart_Repository::list_charts( $owner_a, true );
		$ids_all = array_map( 'strval', wp_list_pluck( $all, 'id' ) );
		$this->assertContains( (string) $chart_b, $ids_all );
	}
	public function test_chart_access_rejects_another_users_chart() {
		$owner = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$other = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_id = SeatCanvas\Chart_Repository::create_draft( 'Private chart', $document, $owner );
		$result = SeatCanvas\Chart_Repository::get_accessible_chart( $chart_id, $other, false );
		$this->assertWPError( $result );
		$this->assertSame( 403, $result->get_error_data()['status'] );
	}
	public function test_stale_draft_revision_is_rejected_without_creating_revision() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_id = SeatCanvas\Chart_Repository::create_draft( 'Concurrent chart', $document, $user_id );
		$chart = SeatCanvas\Chart_Repository::get_chart( $chart_id );
		$first = SeatCanvas\Chart_Repository::save_draft( $chart_id, 'Concurrent chart', $document, $user_id, $chart->current_draft_revision_id );
		$this->assertIsInt( $first );
		$stale = SeatCanvas\Chart_Repository::save_draft( $chart_id, 'Concurrent chart', $document, $user_id, $chart->current_draft_revision_id );
		$this->assertWPError( $stale );
		$this->assertSame( 'seatcanvas_revision_conflict', $stale->get_error_code() );
	}


	private function seatcanvas_extension_fixture() {
		return array(
			'schema_version' => 1,
			'chart' => array( 'unit' => 'px' ),
			'floors' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440101', 'name' => 'Ground' ) ),
			'zones' => array(),
			'sections' => array( array( 'id' => '550e8400-e29b-41d4-a716-446655440102', 'name' => 'Main', 'floor_id' => '550e8400-e29b-41d4-a716-446655440101' ) ),
			'objects' => array(
				array( 'id' => '550e8400-e29b-41d4-a716-446655440103', 'type' => 'seat', 'section_id' => '550e8400-e29b-41d4-a716-446655440102', 'geometry' => array( 'x' => 40, 'y' => 50, 'width' => 16, 'height' => 16 ) ),
				array( 'id' => '550e8400-e29b-41d4-a716-446655440104', 'type' => 'wayfinding', 'wayfinding_type' => 'step_free_route', 'floor_id' => '550e8400-e29b-41d4-a716-446655440101', 'geometry' => array( 'x' => 10, 'y' => 10, 'width' => 80, 'height' => 40, 'points' => array( array( 'x' => 10, 'y' => 10 ), array( 'x' => 90, 'y' => 50 ) ) ) ),
			),
			'metadata' => array(),
			'pluginExtensions' => array(
				'focalPoint' => array( 'x' => 80, 'y' => 60, 'z' => 0 ),
				'seatAttributes' => array(
					'550e8400-e29b-41d4-a716-446655440103' => array( 'types' => array( 'wheelchair', 'companion' ), 'aisle' => true, 'viewFromSeatUrl' => null ),
				),
				'sections3D' => array(
					array( 'sectionId' => '550e8400-e29b-41d4-a716-446655440102', 'tier' => 1, 'slopePreset' => 'stadium', 'slopeDegrees' => 22, 'frontElevationM' => 2.5 ),
				),
			),
		);
	}

	public function test_chart_validator_accepts_editor_extensions_and_step_free_wayfinding() {
		$document = $this->seatcanvas_extension_fixture();
		$result = SeatCanvas\Chart_Validator::validate( $document, 'Extension test' );
		$this->assertNotWPError( $result );
		$this->assertSame( 22, $result['pluginExtensions']['sections3D'][0]['slopeDegrees'] );
		$this->assertSame( 'step_free_route', $result['objects'][1]['wayfinding_type'] );
	}

	public function test_chart_validator_rejects_seat_attributes_for_unknown_seats() {
		$document = $this->seatcanvas_extension_fixture();
		$document['pluginExtensions']['seatAttributes']['550e8400-e29b-41d4-a716-446655440199'] = array( 'types' => array( 'wheelchair' ) );
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Unknown seat tag' ) );
	}

	public function test_chart_validator_rejects_invalid_section_slope() {
		$document = $this->seatcanvas_extension_fixture();
		$document['pluginExtensions']['sections3D'][0]['slopeDegrees'] = 46;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Invalid slope' ) );
	}

	public function test_chart_validator_rejects_step_free_route_with_one_point() {
		$document = $this->seatcanvas_extension_fixture();
		$document['objects'][1]['geometry']['points'] = array( array( 'x' => 10, 'y' => 10 ) );
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Incomplete step-free route' ) );
	}

	public function test_chart_validator_rejects_null_plugin_extensions() {
		$document = $this->seatcanvas_extension_fixture();
		$document['pluginExtensions'] = null;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Null extensions' ) );
	}


	public function test_chart_validator_accepts_section_curve_at_supported_bounds() {
		$document = $this->seatcanvas_extension_fixture();
		$document['sections'][0]['curve'] = -100;
		$result = SeatCanvas\Chart_Validator::validate( $document, 'Curved section' );
		$this->assertNotWPError( $result );
		$document['sections'][0]['curve'] = 100;
		$this->assertNotWPError( SeatCanvas\Chart_Validator::validate( $document, 'Curved section maximum' ) );
	}

	public function test_chart_validator_rejects_null_or_out_of_range_section_curve() {
		$document = $this->seatcanvas_extension_fixture();
		$document['sections'][0]['curve'] = null;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Null curve' ) );
		$document['sections'][0]['curve'] = 101;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Out of range curve' ) );
	}


	private function seatcanvas_cutout_fixture() {
		$document = $this->seatcanvas_extension_fixture();
		$document['sections'][0]['geometry'] = array(
			'x' => 0,
			'y' => 0,
			'width' => 400,
			'height' => 200,
			'rotation' => 0,
			'cutouts' => array(
				array( 'id' => '550e8400-e29b-41d4-a716-446655440105', 'type' => 'rect', 'x' => 0.3, 'y' => 0.1, 'width' => 0.2, 'height' => 0.2 ),
				array( 'id' => '550e8400-e29b-41d4-a716-446655440106', 'type' => 'round', 'x' => 0.7, 'y' => 0.7, 'width' => 0.2, 'height' => 0.2 ),
			),
		);
		return $document;
	}

	public function test_chart_validator_accepts_rectangular_and_round_section_cutouts() {
		$document = $this->seatcanvas_cutout_fixture();
		$result = SeatCanvas\Chart_Validator::validate( $document, 'Section cut-outs' );
		$this->assertNotWPError( $result );
		$this->assertSame( 'rect', $result['sections'][0]['geometry']['cutouts'][0]['type'] );
		$this->assertSame( 'round', $result['sections'][0]['geometry']['cutouts'][1]['type'] );
	}

	public function test_chart_validator_rejects_cutouts_outside_parent_section() {
		$document = $this->seatcanvas_cutout_fixture();
		$document['sections'][0]['geometry']['cutouts'][0]['x'] = 0.9;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Cut-out outside section' ) );
	}

	public function test_chart_validator_rejects_overlapping_section_cutouts() {
		$document = $this->seatcanvas_cutout_fixture();
		$document['sections'][0]['geometry']['cutouts'][1]['x'] = 0.4;
		$document['sections'][0]['geometry']['cutouts'][1]['y'] = 0.2;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Overlapping cut-outs' ) );
	}

	public function test_chart_validator_rejects_cutouts_on_polygon_curved_or_rotated_sections() {
		$document = $this->seatcanvas_cutout_fixture();
		$document['sections'][0]['geometry']['points'] = array(
			array( 'x' => 0, 'y' => 0 ),
			array( 'x' => 400, 'y' => 0 ),
			array( 'x' => 400, 'y' => 200 ),
		);
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Polygon cut-outs' ) );
		unset( $document['sections'][0]['geometry']['points'] );
		$document['sections'][0]['curve'] = 10;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Curved cut-outs' ) );
		unset( $document['sections'][0]['curve'] );
		$document['sections'][0]['geometry']['rotation'] = 15;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Rotated cut-outs' ) );
	}


	public function test_chart_validator_rejects_cutouts_that_cover_existing_seats() {
		$document = $this->seatcanvas_cutout_fixture();
		$document['sections'][0]['geometry']['cutouts'][0]['x'] = 0.08;
		$document['sections'][0]['geometry']['cutouts'][0]['y'] = 0.2;
		$this->assertWPError( SeatCanvas\Chart_Validator::validate( $document, 'Cut-out covers seat' ) );
	}

}
