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
	public function test_migration_rerun_preserves_existing_chart_data() {
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		$document = array( 'schema_version' => 1, 'chart' => array( 'unit' => 'px' ), 'floors' => array(), 'zones' => array(), 'sections' => array(), 'objects' => array(), 'metadata' => array() );
		$chart_id = SeatCanvas\\Chart_Repository::create_draft( 'Preserved chart', $document, $user_id );
		$this->assertIsInt( $chart_id );
		SeatCanvas\\Activator::migrate();
		$this->assertNotNull( SeatCanvas\\Chart_Repository::get_chart( $chart_id ) );
	}
	public function test_invalid_chart_schema_is_rejected() {
		$result = SeatCanvas\Chart_Repository::create_draft( 'Invalid', array( 'schema_version' => 99, 'objects' => array() ), get_current_user_id() );
		$this->assertWPError( $result );
	}
}
