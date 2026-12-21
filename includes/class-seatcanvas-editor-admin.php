<?php
/**
 * Responsive standalone 2D editor admin screen.
 * @package SeatCanvas
 */
namespace SeatCanvas;
defined( 'ABSPATH' ) || exit;

final class Editor_Admin {
	public function register_hooks() {
		add_action( 'admin_menu', array( $this, 'register_menu' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_assets' ) );
	}
	public function register_menu() {
		add_submenu_page( 'seatcanvas', __( '2D Editor', 'seatcanvas' ), __( '2D Editor', 'seatcanvas' ), 'edit_seatcanvas_charts', 'seatcanvas-editor', array( $this, 'render_editor' ) );
	}
	public function enqueue_assets( $hook ) {
		if ( 'seatcanvas_page_seatcanvas-editor' !== $hook ) { return; }
		wp_enqueue_style( 'seatcanvas-editor', SEATCANVAS_URL . 'assets/editor/seatcanvas-editor.css', array(), SEATCANVAS_VERSION );
		wp_enqueue_script( 'seatcanvas-geometry', SEATCANVAS_URL . 'assets/editor/seatcanvas-geometry.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-editor', SEATCANVAS_URL . 'assets/editor/seatcanvas-editor.js', array( 'seatcanvas-geometry' ), SEATCANVAS_VERSION, true );
		wp_localize_script( 'seatcanvas-editor', 'SeatCanvasEditorConfig', array(
			'apiRoot' => esc_url_raw( rest_url( 'seatcanvas/v1/' ) ),
			'nonce' => wp_create_nonce( 'wp_rest' ),
			'adminUrl' => admin_url( 'admin.php?page=seatcanvas' ),
			'canPublish' => current_user_can( 'publish_seatcanvas_charts' ),
			'strings' => array(
				'loading' => __( 'Loading charts…', 'seatcanvas' ),
				'saved' => __( 'All changes saved', 'seatcanvas' ),
				'saving' => __( 'Saving…', 'seatcanvas' ),
				'unsaved' => __( 'Unsaved changes', 'seatcanvas' ),
				'conflict' => __( 'This chart changed elsewhere. Reload the latest draft before continuing.', 'seatcanvas' ),
				'loadError' => __( 'Could not load this chart.', 'seatcanvas' ),
				'empty' => __( 'Create a chart to start designing your venue.', 'seatcanvas' ),
			),
		) );
	}
	public function render_editor() {
		if ( ! current_user_can( 'edit_seatcanvas_charts' ) ) {
			wp_die( esc_html__( 'You are not allowed to edit SeatCanvas charts.', 'seatcanvas' ), '', array( 'response' => 403 ) );
		}
		?>
		<div class="wrap seatcanvas-editor-wrap">
			<div id="seatcanvas-editor" class="sc-editor" aria-label="<?php esc_attr_e( 'SeatCanvas 2D editor', 'seatcanvas' ); ?>">
				<header class="sc-topbar">
					<div class="sc-brand"><span class="dashicons dashicons-layout"></span><strong>SeatCanvas</strong><span class="sc-separator">/</span><input id="sc-chart-title" type="text" maxlength="190" value="" aria-label="<?php esc_attr_e( 'Chart title', 'seatcanvas' ); ?>" placeholder="<?php esc_attr_e( 'Untitled venue', 'seatcanvas' ); ?>" /></div>
					<div class="sc-top-actions">
						<span id="sc-save-state" class="sc-save-state" role="status" aria-live="polite"><?php esc_html_e( 'Choose a chart', 'seatcanvas' ); ?></span>
						<button type="button" class="button" id="sc-undo" disabled><?php esc_html_e( 'Undo', 'seatcanvas' ); ?></button>
						<button type="button" class="button" id="sc-redo" disabled><?php esc_html_e( 'Redo', 'seatcanvas' ); ?></button>
						<button type="button" class="button" id="sc-save"><?php esc_html_e( 'Save draft', 'seatcanvas' ); ?></button>
						<button type="button" class="button button-primary" id="sc-publish" <?php disabled( ! current_user_can( 'publish_seatcanvas_charts' ) ); ?>><?php esc_html_e( 'Publish', 'seatcanvas' ); ?></button>
					</div>
				</header>
				<div class="sc-workspace">
					<aside class="sc-leftbar" aria-label="<?php esc_attr_e( 'Editor tools', 'seatcanvas' ); ?>">
						<div class="sc-chart-picker"><label for="sc-chart-select"><?php esc_html_e( 'Chart', 'seatcanvas' ); ?></label><select id="sc-chart-select"><option><?php esc_html_e( 'Loading…', 'seatcanvas' ); ?></option></select><button type="button" class="button" id="sc-new-chart"><?php esc_html_e( '+ New chart', 'seatcanvas' ); ?></button></div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'SELECT', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool is-active" data-tool="select" title="Select (V)" aria-pressed="true">↖ <small>V</small><b><?php esc_html_e( 'Select', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="pan" title="Pan (H / Space)" aria-pressed="false">✋ <small>H</small><b><?php esc_html_e( 'Pan', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'DRAW', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool" data-tool="section" title="Section (O)" aria-pressed="false">▱ <small>O</small><b><?php esc_html_e( 'Section', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="polygon" title="Polygon section (P)" aria-pressed="false">⬠ <small>P</small><b><?php esc_html_e( 'Polygon', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="row" title="Row (R)" aria-pressed="false">☷ <small>R</small><b><?php esc_html_e( 'Row', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="seat" title="Seat select / place (C)" aria-pressed="false">● <small>C</small><b><?php esc_html_e( 'Seat', 'seatcanvas' ); ?></b></button>
		\t\t\t\t\t\t<button type="button" class="sc-tool" data-tool="table" title="Round table" aria-pressed="false">◉ <b><?php esc_html_e( 'Table', 'seatcanvas' ); ?></b></button>
		\t\t\t\t\t\t<button type="button" class="sc-tool" data-tool="booth" title="Booth" aria-pressed="false">▣ <b><?php esc_html_e( 'Booth', 'seatcanvas' ); ?></b></button>
\t\t\t\t\t\t\t<button type="button" class="sc-tool" data-tool="general_admission" title="General Admission (G)" aria-pressed="false">▤ <small>G</small><b><?php esc_html_e( 'GA Area', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="aisle" title="Aisle (A)" aria-pressed="false">↔ <small>A</small><b><?php esc_html_e( 'Aisle', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="entrance" title="Entrance (E)" aria-pressed="false">⇥ <small>E</small><b><?php esc_html_e( 'Entrance', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="stage" title="Stage / focal point (F)" aria-pressed="false">▰ <small>F</small><b><?php esc_html_e( 'Stage', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="label" title="Text (X)" aria-pressed="false">T <small>X</small><b><?php esc_html_e( 'Text', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'VIEW', 'seatcanvas' ); ?></span><button type="button" class="button" id="sc-fit"><?php esc_html_e( 'Fit canvas', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-add-floor"><?php esc_html_e( '+ Floor & zone', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-manage-floor"><?php esc_html_e( 'Manage floor / zone', 'seatcanvas' ); ?></button></div>
					</aside>
					<main class="sc-canvas-area">
						<div class="sc-canvas-toolbar"><span id="sc-tool-hint"><?php esc_html_e( 'Select objects or choose a drawing tool.', 'seatcanvas' ); ?></span><div><button type="button" class="button sc-validation-chip is-valid" id="sc-validation-chip" aria-live="polite"><?php esc_html_e( 'Valid', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-zoom-out" aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">−</button><span id="sc-zoom-level">100%</span><button type="button" class="button" id="sc-zoom-in" aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">+</button></div></div>
						<div class="sc-canvas-viewport"><canvas id="sc-canvas" tabindex="0" aria-label="<?php esc_attr_e( 'Venue chart canvas. Use arrow keys to move selection.', 'seatcanvas' ); ?>"></canvas><div id="sc-canvas-empty" class="sc-canvas-empty"><?php esc_html_e( 'Add a floor and zone, then draw your first section.', 'seatcanvas' ); ?></div></div>
						<div class="sc-bottom-bar"><div id="sc-floor-tabs" class="sc-floor-tabs"></div><div id="sc-category-bar" class="sc-category-bar"><span><?php esc_html_e( 'Categories are configured in chart settings.', 'seatcanvas' ); ?></span></div></div>
					</main>
					<aside class="sc-inspector" aria-label="<?php esc_attr_e( 'Properties inspector', 'seatcanvas' ); ?>">
						<div class="sc-inspector-head"><strong><?php esc_html_e( 'Properties', 'seatcanvas' ); ?></strong><span id="sc-selection-type"><?php esc_html_e( 'Nothing selected', 'seatcanvas' ); ?></span></div>
						<div id="sc-inspector-fields" class="sc-inspector-fields"><p><?php esc_html_e( 'Select an object on the canvas to edit its properties.', 'seatcanvas' ); ?></p></div>
						<div class="sc-inspector-actions"><button type="button" class="button" id="sc-duplicate" disabled><?php esc_html_e( 'Duplicate', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-delete" disabled><?php esc_html_e( 'Delete', 'seatcanvas' ); ?></button></div>
					</aside>
				</div>
				<div id="sc-editor-notice" class="sc-editor-notice" role="status" aria-live="polite"></div>
			</div>
		</div>
		<?php
	}
}
