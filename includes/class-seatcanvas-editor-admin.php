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
		wp_enqueue_media();
		wp_enqueue_style( 'seatcanvas-buyer-preview', SEATCANVAS_URL . 'assets/buyer/seatcanvas-buyer.css', array(), SEATCANVAS_VERSION );
		wp_enqueue_style( 'seatcanvas-editor', SEATCANVAS_URL . 'assets/editor/seatcanvas-editor.css', array(), SEATCANVAS_VERSION );
		wp_enqueue_style( 'seatcanvas-brand', SEATCANVAS_URL . 'assets/admin/seatcanvas-brand.css', array( 'seatcanvas-editor' ), SEATCANVAS_VERSION );
		wp_enqueue_script( 'seatcanvas-geometry', SEATCANVAS_URL . 'assets/editor/seatcanvas-geometry.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-interaction', SEATCANVAS_URL . 'assets/editor/seatcanvas-interaction.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-structure', SEATCANVAS_URL . 'assets/editor/seatcanvas-structure.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-categories', SEATCANVAS_URL . 'assets/editor/seatcanvas-categories.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-templates', SEATCANVAS_URL . 'assets/editor/seatcanvas-templates.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-library', SEATCANVAS_URL . 'assets/editor/seatcanvas-library.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-seating', SEATCANVAS_URL . 'assets/editor/seatcanvas-seating.js', array(), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-precision', SEATCANVAS_URL . 'assets/editor/seatcanvas-precision.js', array( 'seatcanvas-interaction', 'seatcanvas-geometry' ), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-studio-layout', SEATCANVAS_URL . 'assets/editor/seatcanvas-studio-layout.js', array( 'seatcanvas-geometry' ), SEATCANVAS_VERSION, true );
		wp_enqueue_script( 'seatcanvas-editor', SEATCANVAS_URL . 'assets/editor/seatcanvas-editor.js', array( 'seatcanvas-geometry', 'seatcanvas-interaction', 'seatcanvas-structure', 'seatcanvas-categories', 'seatcanvas-templates', 'seatcanvas-seating', 'seatcanvas-library', 'seatcanvas-precision', 'seatcanvas-studio-layout' ), SEATCANVAS_VERSION, true );
		wp_localize_script( 'seatcanvas-editor', 'SeatCanvasEditorConfig', array(
			'apiRoot' => esc_url_raw( rest_url( 'seatcanvas/v1/' ) ),
			'nonce' => wp_create_nonce( 'wp_rest' ),
			'adminUrl' => admin_url( 'admin.php?page=seatcanvas' ),
			'buyerAssetsVersion' => SEATCANVAS_VERSION,
			'buyerAssetsUrl' => trailingslashit( SEATCANVAS_URL ) . 'assets/buyer/',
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
					<div class="sc-topbar-start">
						<button type="button" class="sc-icon-button" id="sc-toggle-rail" aria-pressed="false" aria-controls="sc-leftbar" title="<?php esc_attr_e( 'Show or hide the tools panel', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">☰</span><span class="screen-reader-text"><?php esc_html_e( 'Toggle tools panel', 'seatcanvas' ); ?></span></button>
						<div class="sc-brand"><img class="sc-brand-logo" src="<?php echo esc_url( SEATCANVAS_URL . 'assets/admin/seatcanvas-brand-mark.png' ); ?>" alt="<?php esc_attr_e( 'SeatCanvas', 'seatcanvas' ); ?>" width="34" height="34" /><span class="sc-separator" aria-hidden="true">/</span><input id="sc-chart-title" type="text" maxlength="190" value="" aria-label="<?php esc_attr_e( 'Chart title', 'seatcanvas' ); ?>" placeholder="<?php esc_attr_e( 'Untitled venue', 'seatcanvas' ); ?>" /></div>
					</div>
					<button type="button" class="sc-command-launch" id="sc-top-search" aria-keyshortcuts="Control+K" aria-label="<?php esc_attr_e( 'Find or run an action', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">⌕</span><span class="sc-command-launch-text"><?php esc_html_e( 'Find or do anything…', 'seatcanvas' ); ?></span><kbd>Ctrl K</kbd></button>
					<div class="sc-top-actions">
						<button type="button" class="button sc-library-launch" id="sc-library-open" aria-haspopup="dialog" aria-controls="sc-library-dialog"><?php esc_html_e( '3D templates library', 'seatcanvas' ); ?></button>
						<span id="sc-save-state" class="sc-save-state" role="status" aria-live="polite"><?php esc_html_e( 'Choose a chart', 'seatcanvas' ); ?></span>
						<button type="button" class="sc-icon-button" id="sc-undo" disabled title="<?php esc_attr_e( 'Undo (Ctrl+Z)', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">↺</span><span class="screen-reader-text"><?php esc_html_e( 'Undo', 'seatcanvas' ); ?></span></button>
						<button type="button" class="sc-icon-button" id="sc-redo" disabled title="<?php esc_attr_e( 'Redo (Ctrl+Y)', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">↻</span><span class="screen-reader-text"><?php esc_html_e( 'Redo', 'seatcanvas' ); ?></span></button>
						<div class="sc-preview-switch" role="group" aria-label="<?php esc_attr_e( 'Buyer preview mode', 'seatcanvas' ); ?>">
							<button type="button" class="button" id="sc-preview-2d-launch" aria-pressed="true" title="<?php esc_attr_e( 'Open the current draft in a read-only 2D buyer preview', 'seatcanvas' ); ?>">2D</button>
							<button type="button" class="button" id="sc-preview-3d-launch" aria-pressed="false" title="<?php esc_attr_e( 'Open the current draft in a read-only 3D buyer preview', 'seatcanvas' ); ?>">3D</button>
							<button type="button" class="button" id="sc-preview-open"><?php esc_html_e( 'Preview', 'seatcanvas' ); ?></button>
						</div>
						<button type="button" class="button" id="sc-panorama-open"><?php esc_html_e( 'Panorama media', 'seatcanvas' ); ?></button>
                        <button type="button" class="button sc-save-button" id="sc-save"><span class="sc-glyph" aria-hidden="true">⤓</span><?php esc_html_e( 'Save', 'seatcanvas' ); ?></button>
						<button type="button" class="button button-primary" id="sc-publish" <?php disabled( ! current_user_can( 'publish_seatcanvas_charts' ) ); ?>><?php esc_html_e( 'Publish', 'seatcanvas' ); ?></button>
						<div class="sc-overflow">
							<button type="button" class="sc-icon-button" id="sc-overflow-toggle" aria-haspopup="true" aria-expanded="false" aria-controls="sc-overflow-menu" title="<?php esc_attr_e( 'More actions', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">⋯</span><span class="screen-reader-text"><?php esc_html_e( 'More actions', 'seatcanvas' ); ?></span></button>
							<div class="sc-overflow-menu" id="sc-overflow-menu" role="menu" hidden>
								<button type="button" role="menuitem" id="sc-overflow-new"><?php esc_html_e( 'New chart from template…', 'seatcanvas' ); ?></button>
								<button type="button" role="menuitem" id="sc-overflow-import"><?php esc_html_e( 'Import chart JSON…', 'seatcanvas' ); ?></button>
								<button type="button" role="menuitem" id="sc-overflow-search"><?php esc_html_e( 'Find or do anything', 'seatcanvas' ); ?></button>
								<button type="button" role="menuitem" id="sc-overflow-shortcuts"><?php esc_html_e( 'Keyboard shortcuts', 'seatcanvas' ); ?></button>
								<a role="menuitem" href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas' ) ); ?>"><?php esc_html_e( 'Chart dashboard', 'seatcanvas' ); ?></a>
								<a role="menuitem" href="<?php echo esc_url( admin_url( 'admin.php?page=seatcanvas-settings' ) ); ?>"><?php esc_html_e( 'Chart settings', 'seatcanvas' ); ?></a>
							</div>
						</div>
						<button type="button" class="sc-icon-button" id="sc-toggle-inspector" aria-pressed="false" aria-controls="sc-inspector" title="<?php esc_attr_e( 'Show or hide the properties panel', 'seatcanvas' ); ?>"><span class="sc-glyph" aria-hidden="true">▤</span><span class="screen-reader-text"><?php esc_html_e( 'Toggle properties panel', 'seatcanvas' ); ?></span></button>
					</div>
				</header>
				<div class="sc-workspace">
					<aside id="sc-leftbar" class="sc-leftbar" aria-label="<?php esc_attr_e( 'Editor tools', 'seatcanvas' ); ?>">
						<div class="sc-chart-picker"><label for="sc-chart-select"><?php esc_html_e( 'Chart', 'seatcanvas' ); ?></label><select id="sc-chart-select"><option><?php esc_html_e( 'Loading…', 'seatcanvas' ); ?></option></select><button type="button" class="button" id="sc-new-chart"><?php esc_html_e( '+ New chart', 'seatcanvas' ); ?></button></div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'SELECT', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool is-active" data-tool="select" title="Select (V)" aria-pressed="true">↖ <small>V</small><b><?php esc_html_e( 'Select', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="seat_select" title="Seat select (C)" aria-pressed="false">● <small>C</small><b><?php esc_html_e( 'Seat select', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="select_similar" title="Select similar (M)" aria-pressed="false">▦ <small>M</small><b><?php esc_html_e( 'Similar', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="brush_select" title="Brush select (A)" aria-pressed="false">▧ <small>A</small><b><?php esc_html_e( 'Brush', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="pan" title="Pan (H / hold Space)" aria-pressed="false">✋ <small>H</small><b><?php esc_html_e( 'Pan', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'SECTIONS', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool" data-tool="section" title="Section (O)" aria-pressed="false">▱ <small>O</small><b><?php esc_html_e( 'Section', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="polygon" title="<?php esc_attr_e( 'Polygon section sub-tool', 'seatcanvas' ); ?>" aria-pressed="false">⬠ <b><?php esc_html_e( 'Polygon', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="edit_points" title="Edit points (N)" aria-pressed="false">⌘ <small>N</small><b><?php esc_html_e( 'Edit points', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" title="<?php esc_attr_e( 'Trace from my plan (K) - requires the secure reference-plan uploader', 'seatcanvas' ); ?>" disabled>▧ <small>K</small><b><?php esc_html_e( 'Trace plan', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'SEATING', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool" data-tool="row" title="Row (R)" aria-pressed="false">☷ <small>R</small><b><?php esc_html_e( 'Row', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="table" title="Round table (T)" aria-pressed="false">◉ <small>T</small><b><?php esc_html_e( 'Table', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="booth" title="Booth (B)" aria-pressed="false">▣ <small>B</small><b><?php esc_html_e( 'Booth', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="general_admission" title="Standing area (G)" aria-pressed="false">▤ <small>G</small><b><?php esc_html_e( 'GA Area', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="seat" title="<?php esc_attr_e( 'Place a single seat', 'seatcanvas' ); ?>" aria-pressed="false">● <b><?php esc_html_e( 'Place seat', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'VENUE & WAYFINDING', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool" data-tool="focal_point" title="Focal point (F)" aria-pressed="false">✥ <small>F</small><b><?php esc_html_e( 'Focal point', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="wayfinding" title="Wayfinding (W)" aria-pressed="false">↗ <small>W</small><b><?php esc_html_e( 'Wayfinding', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="label" title="Text (X)" aria-pressed="false">T <small>X</small><b><?php esc_html_e( 'Text', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="stage" title="<?php esc_attr_e( 'Stage / pitch / court / fixture', 'seatcanvas' ); ?>" aria-pressed="false">▰ <b><?php esc_html_e( 'Stage / fixture', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="aisle" title="<?php esc_attr_e( 'Aisle tool', 'seatcanvas' ); ?>" aria-pressed="false">↔ <b><?php esc_html_e( 'Aisle', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="entrance" title="<?php esc_attr_e( 'Entrance marker', 'seatcanvas' ); ?>" aria-pressed="false">⇥ <b><?php esc_html_e( 'Entrance', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'TAGGING', 'seatcanvas' ); ?></span>
							<button type="button" class="sc-tool" data-tool="paint_category" title="Paint category (P)" aria-pressed="false">◉ <small>P</small><b><?php esc_html_e( 'Paint category', 'seatcanvas' ); ?></b></button>
							<button type="button" class="sc-tool" data-tool="paint_seat_type" title="Seat types (Y)" aria-pressed="false">♿ <small>Y</small><b><?php esc_html_e( 'Seat types', 'seatcanvas' ); ?></b></button>
						</div>
						<div class="sc-tool-group"><span><?php esc_html_e( 'VIEW & HELP', 'seatcanvas' ); ?></span><button type="button" class="button" id="sc-fit"><?php esc_html_e( 'Fit canvas', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-guides-open"><?php esc_html_e( 'Smart guides', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-precision-open"><?php esc_html_e( 'Precision layout', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-spacing-open"><?php esc_html_e( 'Review seat overlaps', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-add-floor"><?php esc_html_e( '+ Floor & zone', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-manage-floor"><?php esc_html_e( 'Manage floor / zone', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-help-shortcuts"><?php esc_html_e( 'Help & shortcuts (?)', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-quick-search"><?php esc_html_e( 'Quick search (Ctrl+K)', 'seatcanvas' ); ?></button></div>
					</aside>
					<aside id="sc-structure-panel" class="sc-structure-panel" hidden aria-label="<?php esc_attr_e( 'Canonical canvas structure', 'seatcanvas' ); ?>">
						<header class="sc-structure-head"><div><strong><?php esc_html_e( 'Structure', 'seatcanvas' ); ?></strong><small id="sc-structure-summary"><?php esc_html_e( 'Chart items', 'seatcanvas' ); ?></small></div><button type="button" class="button" id="sc-structure-close"><?php esc_html_e( 'Close', 'seatcanvas' ); ?></button></header>
						<div id="sc-structure-tree" class="sc-structure-tree" aria-live="polite"></div>
					</aside>
					<main class="sc-canvas-area">
						<div class="sc-canvas-toolbar"><span id="sc-tool-hint"><?php esc_html_e( 'Select objects or choose a drawing tool.', 'seatcanvas' ); ?></span><div><button type="button" class="button" id="sc-structure-toggle" aria-expanded="false" aria-controls="sc-structure-panel"><?php esc_html_e( 'Structure', 'seatcanvas' ); ?></button><button type="button" class="button sc-validation-chip is-valid" id="sc-validation-chip" aria-live="polite" aria-expanded="false" aria-controls="sc-validation-panel"><?php esc_html_e( 'Valid', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-zoom-out" aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">−</button><span id="sc-zoom-level">100%</span><button type="button" class="button" id="sc-zoom-in" aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">+</button></div></div>
						<section id="sc-validation-panel" class="sc-validation-panel" aria-labelledby="sc-validation-title" hidden>
							<div class="sc-validation-head"><strong id="sc-validation-title"><?php esc_html_e( 'Validation details', 'seatcanvas' ); ?></strong><button type="button" class="button" id="sc-validation-close" aria-label="<?php esc_attr_e( 'Close validation details', 'seatcanvas' ); ?>">×</button></div>
							<ul id="sc-validation-list"></ul>
						</section>
						<div class="sc-canvas-viewport"><canvas id="sc-canvas" tabindex="0" aria-label="<?php esc_attr_e( 'Venue chart canvas. Use arrow keys to move selection.', 'seatcanvas' ); ?>"></canvas><div id="sc-canvas-empty" class="sc-canvas-empty"><?php esc_html_e( 'Add a floor and zone, then draw your first section.', 'seatcanvas' ); ?></div></div>
						<div class="sc-bottom-bar"><div id="sc-floor-tabs" class="sc-floor-tabs"></div><div id="sc-category-bar" class="sc-category-bar"><span><?php esc_html_e( 'Categories are configured in chart settings.', 'seatcanvas' ); ?></span></div></div>
						<section id="sc-studio-view" class="sc-studio-view" aria-label="<?php esc_attr_e( 'Read-only 3D venue', 'seatcanvas' ); ?>" hidden>
							<div id="sc-studio-canvas" class="sc-studio-canvas"></div>
							<div id="sc-studio-badges" class="sc-studio-badges" aria-hidden="true"></div>
							<div class="sc-studio-label"><?php esc_html_e( '3D view · switch to 2D to edit', 'seatcanvas' ); ?></div>
							<div class="sc-studio-controls" role="group" aria-label="<?php esc_attr_e( '3D camera controls', 'seatcanvas' ); ?>">
								<button type="button" class="button" id="sc-studio-reset" aria-label="<?php esc_attr_e( 'Reset 3D view', 'seatcanvas' ); ?>">&#8634;</button>
								<button type="button" class="button" id="sc-studio-in" aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">+</button>
								<button type="button" class="button" id="sc-studio-out" aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">&#8722;</button>
							</div>
						</section>
					</main>
					<aside class="sc-inspector" aria-label="<?php esc_attr_e( 'Properties inspector', 'seatcanvas' ); ?>">
						<section id="sc-studio-inspector" class="sc-studio-inspector" hidden>
							<h2><?php esc_html_e( '3D venue preview', 'seatcanvas' ); ?></h2>
							<p><?php esc_html_e( 'Buyer view · Read only', 'seatcanvas' ); ?></p>
							<div class="sc-studio-info"><strong><?php esc_html_e( 'Venue', 'seatcanvas' ); ?></strong><p><?php esc_html_e( 'Inspect the current draft in 3D. Return to 2D to edit.', 'seatcanvas' ); ?></p><dl><dt><?php esc_html_e( 'Seats', 'seatcanvas' ); ?></dt><dd id="sc-studio-seats">0</dd><dt><?php esc_html_e( 'Sections', 'seatcanvas' ); ?></dt><dd id="sc-studio-sections">0</dd><dt><?php esc_html_e( 'Floors', 'seatcanvas' ); ?></dt><dd id="sc-studio-floors">0</dd></dl></div>
							<div class="sc-studio-info"><button type="button" class="button" id="sc-studio-detail"><?php esc_html_e( 'Row detail', 'seatcanvas' ); ?></button></div>
                        <div class="sc-studio-info"><strong><?php esc_html_e( 'Look around', 'seatcanvas' ); ?></strong><p><?php esc_html_e( 'Drag to orbit · Shift-drag to pan · Scroll or pinch to zoom', 'seatcanvas' ); ?></p></div>
							<button type="button" class="button" id="sc-studio-return"><?php esc_html_e( 'Return to 2D editing', 'seatcanvas' ); ?></button>
						</section>
						<div class="sc-inspector-head"><strong><?php esc_html_e( 'Properties', 'seatcanvas' ); ?></strong><span id="sc-selection-type"><?php esc_html_e( 'Nothing selected', 'seatcanvas' ); ?></span></div>
						<div id="sc-inspector-fields" class="sc-inspector-fields"><p><?php esc_html_e( 'Select an object on the canvas to edit its properties.', 'seatcanvas' ); ?></p></div>
						<div class="sc-inspector-actions"><button type="button" class="button" id="sc-duplicate" title="<?php esc_attr_e( 'Create a copy beside the selected item, including linked seats', 'seatcanvas' ); ?>" aria-label="<?php esc_attr_e( 'Duplicate selected item', 'seatcanvas' ); ?>" disabled><?php esc_html_e( 'Duplicate', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-delete" title="<?php esc_attr_e( 'Delete the selected item and its linked children', 'seatcanvas' ); ?>" aria-label="<?php esc_attr_e( 'Delete selected item', 'seatcanvas' ); ?>" disabled><?php esc_html_e( 'Delete', 'seatcanvas' ); ?></button></div>
					</aside>
				</div>
				<div id="sc-editor-notice" class="sc-editor-notice" role="status" aria-live="polite"></div>
				<section id="sc-library-dialog" class="sc-library-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-library-title" hidden>
					<div class="sc-library-modal">
						<header class="sc-library-header"><div><span class="sc-library-eyebrow"><?php esc_html_e( 'SeatCanvas catalog', 'seatcanvas' ); ?></span><h2 id="sc-library-title"><?php esc_html_e( '3D templates library', 'seatcanvas' ); ?></h2><p><?php esc_html_e( 'Insert reusable components into the current chart and edit them on the canvas.', 'seatcanvas' ); ?></p></div><button type="button" class="button" id="sc-library-close" aria-label="<?php esc_attr_e( 'Close templates library', 'seatcanvas' ); ?>">×</button></header>
						<div class="sc-library-actions"><label for="sc-library-search"><?php esc_html_e( 'Search templates', 'seatcanvas' ); ?></label><input type="search" id="sc-library-search" placeholder="<?php esc_attr_e( 'Search by name or category', 'seatcanvas' ); ?>" /><button type="button" class="button" id="sc-library-save-selection"><?php esc_html_e( 'Save selection to library', 'seatcanvas' ); ?></button><button type="button" class="button" id="sc-library-import"><?php esc_html_e( 'Import library', 'seatcanvas' ); ?></button><input type="file" id="sc-library-file" accept=".json,application/json" hidden /><button type="button" class="button" id="sc-library-export"><?php esc_html_e( 'Export library', 'seatcanvas' ); ?></button></div>
						<form id="sc-library-save-form" class="sc-library-save-form" hidden>
							<label for="sc-library-save-name"><?php esc_html_e( 'Template name', 'seatcanvas' ); ?></label>
							<input id="sc-library-save-name" type="text" maxlength="100" required />
							<button type="submit" class="button"><?php esc_html_e( 'Save template', 'seatcanvas' ); ?></button>
							<button type="button" class="button" id="sc-library-save-cancel"><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></button>
						</form>
						<p id="sc-library-status" class="sc-library-status" role="status" aria-live="polite"></p>
						<div id="sc-library-catalog" class="sc-library-catalog"></div>
					</div>
				</section>
				<section id="sc-category-dialog" class="sc-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-category-title" hidden>
					<div class="sc-dialog-modal">
						<header class="sc-dialog-head">
							<div><strong id="sc-category-title"><?php esc_html_e( 'Ticket categories', 'seatcanvas' ); ?></strong><small><?php esc_html_e( 'Labels and colours shown on the buyer chart.', 'seatcanvas' ); ?></small></div>
							<button type="button" class="button" id="sc-category-close" aria-label="<?php esc_attr_e( 'Close category manager', 'seatcanvas' ); ?>">×</button>
						</header>
						<div class="sc-dialog-body">
							<div id="sc-category-list" class="sc-category-list" aria-live="polite"></div>
							<form id="sc-category-form" class="sc-category-form">
								<strong id="sc-category-form-title"><?php esc_html_e( 'Add category', 'seatcanvas' ); ?></strong>
								<div class="sc-field"><label for="sc-category-name"><?php esc_html_e( 'Name', 'seatcanvas' ); ?></label><input id="sc-category-name" type="text" maxlength="80" placeholder="<?php esc_attr_e( 'e.g. Standard', 'seatcanvas' ); ?>" /></div>
								<div class="sc-category-form-row">
									<div class="sc-field"><label for="sc-category-color"><?php esc_html_e( 'Colour', 'seatcanvas' ); ?></label><input id="sc-category-color" type="color" value="#536dfe" /></div>
									<div class="sc-field"><label for="sc-category-price"><?php esc_html_e( 'Default price', 'seatcanvas' ); ?></label><input id="sc-category-price" type="number" min="0" step="0.01" value="0" /></div>
								</div>
								<div class="sc-field"><label for="sc-category-seat-style"><?php esc_html_e( 'Default seat design', 'seatcanvas' ); ?></label><select id="sc-category-seat-style"><option value="theatre">Theatre</option><option value="standard">Standard</option><option value="dining">Dining</option><option value="folding">Folding</option><option value="armchair">Armchair</option><option value="recliner">Recliner</option><option value="stool">Stool</option><option value="bench">Bench</option><option value="sofa-two">Sofa for two</option></select></div>
								<div id="sc-category-seat-preview" class="sc-category-seat-preview" aria-label="Live category seat preview"></div>
								<div class="sc-field"><label for="sc-category-currency"><?php esc_html_e( 'Chart currency', 'seatcanvas' ); ?></label><select id="sc-category-currency"><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="INR">INR</option><option value="BDT">BDT</option><option value="CAD">CAD</option><option value="AUD">AUD</option><option value="JPY">JPY</option></select></div>
                                <div class="sc-category-form-actions">
									<button type="button" class="button" id="sc-category-reset" hidden><?php esc_html_e( 'Cancel edit', 'seatcanvas' ); ?></button>
									<button type="submit" class="button button-primary" id="sc-category-submit"><?php esc_html_e( 'Add category', 'seatcanvas' ); ?></button>
								</div>
							</form>
						</div>
					</div>
				</section>
				<section id="sc-import-dialog" class="sc-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-import-title" hidden>
					<div class="sc-dialog-modal">
						<header class="sc-dialog-head">
							<div><strong id="sc-import-title"><?php esc_html_e( 'New chart', 'seatcanvas' ); ?></strong><small><?php esc_html_e( 'Start from a template or import a SeatCanvas chart JSON file.', 'seatcanvas' ); ?></small></div>
							<button type="button" class="button" id="sc-import-close" aria-label="<?php esc_attr_e( 'Close new chart dialog', 'seatcanvas' ); ?>">×</button>
						</header>
						<div class="sc-dialog-body">
							<div class="sc-field"><label for="sc-import-title-input"><?php esc_html_e( 'Chart title', 'seatcanvas' ); ?></label><input id="sc-import-title-input" type="text" maxlength="190" value="<?php esc_attr_e( 'New venue', 'seatcanvas' ); ?>" /></div>
							<div class="sc-field"><label for="sc-import-template"><?php esc_html_e( 'Template', 'seatcanvas' ); ?></label><select id="sc-import-template"></select></div>
							<p class="sc-dialog-hint" id="sc-import-template-hint"></p>
							<details class="sc-dialog-details" id="sc-import-details">
								<summary><?php esc_html_e( '…or import a chart JSON file', 'seatcanvas' ); ?></summary>
								<div class="sc-field">
									<label for="sc-import-file"><?php esc_html_e( 'Choose a .json file', 'seatcanvas' ); ?></label>
									<input id="sc-import-file" type="file" accept=".json,application/json" />
								</div>
								<div class="sc-field">
									<label for="sc-import-json"><?php esc_html_e( 'Paste chart JSON', 'seatcanvas' ); ?></label>
									<textarea id="sc-import-json" rows="7" spellcheck="false" placeholder="{ &quot;schema_version&quot;: 1, … }"></textarea>
								</div>
								<div id="sc-venue-import-options" hidden>
									<p><?php esc_html_e( 'Venue export detected. Assign a floor to each source zone, then preview the conversion.', 'seatcanvas' ); ?></p>
									<div id="sc-venue-floor-fields"></div>
									<label><input id="sc-venue-approximate" type="checkbox" /> <?php esc_html_e( 'Allow approximate curved rows and review their positions before publishing', 'seatcanvas' ); ?></label>
									<label><input id="sc-venue-omit-decor" type="checkbox" /> <?php esc_html_e( 'Allow omission of embedded decoration images', 'seatcanvas' ); ?></label>
									<p id="sc-venue-import-report" role="status"></p>
								</div>
							</details>
							<p class="sc-dialog-error" id="sc-import-error" role="alert" hidden></p>
						</div>
						<div class="sc-dialog-foot">
							<button type="button" class="button" id="sc-import-cancel"><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></button>
							<button type="button" class="button button-primary" id="sc-import-submit"><?php esc_html_e( 'Create chart', 'seatcanvas' ); ?></button>
						</div>
					</div>
				</section>
				<dialog id="sc-guides-dialog" class="sc-precision-dialog" aria-labelledby="sc-guides-title">
					<h2 id="sc-guides-title"><?php esc_html_e( 'Smart guides', 'seatcanvas' ); ?></h2>
					<p><?php esc_html_e( 'Snap while dragging. Hold Alt to temporarily bypass snapping.', 'seatcanvas' ); ?></p>
					<label class="sc-guide-check"><input type="checkbox" id="sc-guide-objects" checked /> <?php esc_html_e( 'Align to objects', 'seatcanvas' ); ?></label>
					<label class="sc-guide-check"><input type="checkbox" id="sc-guide-grid" /> <?php esc_html_e( 'Snap to grid', 'seatcanvas' ); ?></label>
					<label><?php esc_html_e( 'Grid size in chart units', 'seatcanvas' ); ?> <input id="sc-guide-size" type="number" min="0.01" max="10000" step="any" value="10" /></label>
					<div class="sc-precision-actions"><button type="button" class="button" id="sc-guide-close"><?php esc_html_e( 'Done', 'seatcanvas' ); ?></button></div>
				</dialog>
				<dialog id="sc-spacing-dialog" class="sc-precision-dialog" aria-labelledby="sc-spacing-title">
					<h2 id="sc-spacing-title"><?php esc_html_e( 'Seat overlap review', 'seatcanvas' ); ?></h2>
					<p><?php esc_html_e( 'Checks seat bounding boxes on the active floor. Rotated seats can produce false positives. Review each pair before editing.', 'seatcanvas' ); ?></p>
					<p id="sc-spacing-summary" role="status" aria-live="polite"></p>
					<ul id="sc-spacing-results"></ul>
					<div class="sc-precision-actions"><button type="button" class="button" id="sc-spacing-close"><?php esc_html_e( 'Close', 'seatcanvas' ); ?></button></div>
				</dialog>
				<dialog id="sc-precision-dialog" class="sc-precision-dialog" aria-labelledby="sc-precision-title">
					<h2 id="sc-precision-title"><?php esc_html_e( 'Precision layout', 'seatcanvas' ); ?></h2>
					<p><?php esc_html_e( 'Select items on the canvas. Align to the first selected item, distribute equal gaps, or snap bounds to a grid.', 'seatcanvas' ); ?></p>
					<label><?php esc_html_e( 'Operation', 'seatcanvas' ); ?>
					<select id="sc-precision-operation">
						<option value="left"><?php esc_html_e( 'Align left edges', 'seatcanvas' ); ?></option>
						<option value="center-x"><?php esc_html_e( 'Align horizontal centres', 'seatcanvas' ); ?></option>
						<option value="right"><?php esc_html_e( 'Align right edges', 'seatcanvas' ); ?></option>
						<option value="top"><?php esc_html_e( 'Align top edges', 'seatcanvas' ); ?></option>
						<option value="center-y"><?php esc_html_e( 'Align vertical centres', 'seatcanvas' ); ?></option>
						<option value="bottom"><?php esc_html_e( 'Align bottom edges', 'seatcanvas' ); ?></option>
						<option value="space-x"><?php esc_html_e( 'Distribute horizontal gaps', 'seatcanvas' ); ?></option>
						<option value="space-y"><?php esc_html_e( 'Distribute vertical gaps', 'seatcanvas' ); ?></option>
						<option value="grid"><?php esc_html_e( 'Snap to grid', 'seatcanvas' ); ?></option>
					</select></label>
					<label id="sc-precision-grid-label" hidden><?php esc_html_e( 'Grid size in chart units', 'seatcanvas' ); ?> <input id="sc-precision-grid" type="number" min="0.01" max="10000" step="any" value="10" /></label>
					<p id="sc-precision-summary" role="status" aria-live="polite"></p>
					<ul id="sc-precision-moves"></ul>
					<div class="sc-precision-actions"><button type="button" class="button" id="sc-precision-close"><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></button><button type="button" class="button button-primary" id="sc-precision-apply" disabled><?php esc_html_e( 'Apply layout', 'seatcanvas' ); ?></button></div>
				</dialog>
				<section id="sc-fill-dialog" class="sc-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-fill-title" hidden>
					<div class="sc-dialog-modal">
						<header class="sc-dialog-head">
							<div><strong id="sc-fill-title"><?php esc_html_e( 'Fill / plan seats', 'seatcanvas' ); ?></strong><small id="sc-fill-subtitle"><?php esc_html_e( 'Generate rows and seats inside the selected section.', 'seatcanvas' ); ?></small></div>
							<button type="button" class="button" id="sc-fill-close" aria-label="<?php esc_attr_e( 'Close fill dialog', 'seatcanvas' ); ?>">×</button>
						</header>
						<div class="sc-dialog-body">
							<div class="sc-fill-preview" id="sc-fill-preview" aria-hidden="true"></div>
							<div class="sc-fill-row">
								<div class="sc-field"><label for="sc-fill-layout"><?php esc_html_e( 'Row layout', 'seatcanvas' ); ?></label><select id="sc-fill-layout"><option value="straight"><?php esc_html_e( 'Straight', 'seatcanvas' ); ?></option><option value="bowed"><?php esc_html_e( 'Bowed / fan', 'seatcanvas' ); ?></option></select></div>
								<div class="sc-field"><label for="sc-fill-bow"><?php esc_html_e( 'Total bow angle (°)', 'seatcanvas' ); ?></label><input id="sc-fill-bow" type="number" min="-60" max="60" step="1" value="30" disabled /></div>
							</div>
							<div class="sc-field"><label for="sc-fill-target"><?php esc_html_e( 'Target seat count', 'seatcanvas' ); ?></label><input id="sc-fill-target" type="number" min="1" step="1" value="40" /></div>
							<div class="sc-fill-row">
								<div class="sc-field"><label for="sc-fill-rowmode"><?php esc_html_e( 'Row count', 'seatcanvas' ); ?></label><select id="sc-fill-rowmode"><option value="auto"><?php esc_html_e( 'Automatic', 'seatcanvas' ); ?></option><option value="exact"><?php esc_html_e( 'Exact', 'seatcanvas' ); ?></option></select></div>
								<div class="sc-field"><label for="sc-fill-rows"><?php esc_html_e( 'Rows', 'seatcanvas' ); ?></label><input id="sc-fill-rows" type="number" min="1" step="1" value="5" disabled /></div>
							</div>
							<div class="sc-fill-row">
								<div class="sc-field"><label for="sc-fill-seatpitch"><?php esc_html_e( 'Seat pitch (px)', 'seatcanvas' ); ?></label><input id="sc-fill-seatpitch" type="number" min="16" max="120" step="1" value="32" /></div>
								<div class="sc-field"><label for="sc-fill-rowpitch"><?php esc_html_e( 'Row pitch (px)', 'seatcanvas' ); ?></label><input id="sc-fill-rowpitch" type="number" min="24" max="200" step="1" value="44" /></div>
							</div>
							<div class="sc-fill-row">
								<div class="sc-field"><label for="sc-fill-rowlabelmode"><?php esc_html_e( 'Row labels', 'seatcanvas' ); ?></label><select id="sc-fill-rowlabelmode"><option value="letters"><?php esc_html_e( 'Letters (A, B…)', 'seatcanvas' ); ?></option><option value="numbers"><?php esc_html_e( 'Numbers (1, 2…)', 'seatcanvas' ); ?></option></select></div>
								<div class="sc-field"><label for="sc-fill-seqt"><?php esc_html_e( 'Seat sequence', 'seatcanvas' ); ?></label><select id="sc-fill-seqt"><option value="sequential"><?php esc_html_e( '1, 2, 3…', 'seatcanvas' ); ?></option><option value="odd"><?php esc_html_e( 'Odd', 'seatcanvas' ); ?></option><option value="even"><?php esc_html_e( 'Even', 'seatcanvas' ); ?></option><option value="roman"><?php esc_html_e( 'Roman', 'seatcanvas' ); ?></option><option value="letters"><?php esc_html_e( 'Letters', 'seatcanvas' ); ?></option></select></div>
							</div>
							<div class="sc-fill-row">
								<div class="sc-field"><label for="sc-fill-dir"><?php esc_html_e( 'Seat direction', 'seatcanvas' ); ?></label><select id="sc-fill-dir"><option value="left-to-right"><?php esc_html_e( 'Left to right', 'seatcanvas' ); ?></option><option value="right-to-left"><?php esc_html_e( 'Right to left', 'seatcanvas' ); ?></option><option value="centre-out"><?php esc_html_e( 'From centre', 'seatcanvas' ); ?></option><option value="snake"><?php esc_html_e( 'Snake by row', 'seatcanvas' ); ?></option></select></div>
								<label class="sc-fill-check"><input type="checkbox" id="sc-fill-skipio" /> <?php esc_html_e( 'Skip I and O row letters', 'seatcanvas' ); ?></label>
							</div>
							<p class="sc-dialog-hint" id="sc-fill-summary" role="status" aria-live="polite"></p>
							<p class="sc-dialog-error" id="sc-fill-error" role="alert" hidden></p>
						</div>
						<div class="sc-dialog-foot">
							<button type="button" class="button" id="sc-fill-grow"><?php esc_html_e( 'Grow section to fit', 'seatcanvas' ); ?></button>
							<button type="button" class="button" id="sc-fill-cancel"><?php esc_html_e( 'Cancel', 'seatcanvas' ); ?></button>
							<button type="button" class="button button-primary" id="sc-fill-submit"><?php esc_html_e( 'Fill section', 'seatcanvas' ); ?></button>
						</div>
					</div>
				</section>
				<section id="sc-panorama-dialog" class="sc-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-panorama-title" hidden>
                    <div class="sc-dialog-panel sc-panorama-panel">
                        <h2 id="sc-panorama-title"><?php esc_html_e( 'Panorama media', 'seatcanvas' ); ?></h2>
                        <p><?php esc_html_e( 'Choose a public equirectangular image from the Media Library. Published charts use this image in the buyer view. Select a seat, row or section in the editor to assign its own view.', 'seatcanvas' ); ?></p>
                        <label for="sc-panorama-scope"><?php esc_html_e( 'View location', 'seatcanvas' ); ?></label>
                        <select id="sc-panorama-scope"></select>
                        <p id="sc-panorama-current" role="status"></p>
                        <div class="sc-category-form-actions">
                            <button type="button" class="button button-primary" id="sc-panorama-choose"><?php esc_html_e( 'Choose image', 'seatcanvas' ); ?></button>
                            <button type="button" class="button" id="sc-panorama-remove"><?php esc_html_e( 'Remove image', 'seatcanvas' ); ?></button>
                            <button type="button" class="button" id="sc-panorama-close"><?php esc_html_e( 'Done', 'seatcanvas' ); ?></button>
                        </div>
                    </div>
                </section>
                <section id="sc-preview-dialog" class="sc-preview-overlay" role="dialog" aria-modal="true" aria-labelledby="sc-preview-title" hidden>
					<div class="sc-preview-modal">
						<header class="sc-preview-head">
							<div><strong id="sc-preview-title"><?php esc_html_e( 'Buyer preview', 'seatcanvas' ); ?></strong><small><?php esc_html_e( 'Interactive preview of the current editor draft', 'seatcanvas' ); ?></small></div>
							<div class="sc-preview-head-actions" role="group" aria-label="<?php esc_attr_e( 'Preview mode', 'seatcanvas' ); ?>">
								<button type="button" class="button is-active" id="sc-preview-mode-2d" aria-pressed="true"><?php esc_html_e( '2D Map', 'seatcanvas' ); ?></button>
								<button type="button" class="button" id="sc-preview-mode-3d" aria-pressed="false"><?php esc_html_e( '3D Venue', 'seatcanvas' ); ?></button>
								<button type="button" class="button" id="sc-preview-close" aria-label="<?php esc_attr_e( 'Close buyer preview', 'seatcanvas' ); ?>">×</button>
							</div>
						</header>
						<div class="sc-preview-stage">
							<div id="sc-preview-2d-panel" class="sc-preview-panel"><canvas id="sc-preview-canvas" aria-label="<?php esc_attr_e( 'Read-only 2D venue preview', 'seatcanvas' ); ?>"></canvas></div>
							<div id="sc-preview-3d-panel" class="sc-preview-panel" hidden><div id="sc-preview-3d-canvas"></div><div id="sc-preview-3d-badges" aria-hidden="true"></div>
								<div class="sc-preview-camera-controls" role="group" aria-label="<?php esc_attr_e( '3D camera controls', 'seatcanvas' ); ?>">
									<button type="button" class="button" id="sc-preview-reset" aria-label="<?php esc_attr_e( 'Reset 3D view', 'seatcanvas' ); ?>" title="<?php esc_attr_e( 'Reset 3D view', 'seatcanvas' ); ?>">&#8634;</button>
									<button type="button" class="button" id="sc-preview-zoom-in" aria-label="<?php esc_attr_e( 'Zoom in', 'seatcanvas' ); ?>">+</button>
									<button type="button" class="button" id="sc-preview-zoom-out" aria-label="<?php esc_attr_e( 'Zoom out', 'seatcanvas' ); ?>">&#8722;</button>
								</div>
							</div>
							<div id="sc-preview-buyer-hud"></div>
							<div id="sc-preview-status" class="sc-preview-status" role="status" aria-live="polite"><?php esc_html_e( '2D preview of the current draft.', 'seatcanvas' ); ?></div>
						</div>
						<footer class="sc-preview-foot"><?php esc_html_e( 'This preview uses the current draft in this editor session. It is not published or exposed to buyers.', 'seatcanvas' ); ?></footer>
					</div>
				</section>
			</div>
		</div>
		<?php
	}
}
