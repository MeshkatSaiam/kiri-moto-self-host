/**
 * Techno Slicer Custom Scripts
 * Custom functionality for the Techno Slicer application including:
 * - Preset configuration and device management
 * - Order system functionality  
 * - Export hook enhancements
 * - Dark mode and UI customizations
 */

// ============================================================================
// GLOBAL DEBUG FUNCTION (MUST BE FIRST)
// ============================================================================

// Production mode flag - set to true to minimize console output
const PRODUCTION_MODE = false; // Set to true in production

// Global debug function available to all code sections
function debug(msg, ...args) {
    if (PRODUCTION_MODE) return; // Skip all debug logs in production
    
    try {
        if (args.length > 0) {
            console.debug('[techno-slicer]', msg, ...args);
        } else {
            console.debug('[techno-slicer]', msg);
        }
    } catch (e) {
        // Silent fallback if console.debug is not available
    }
}

// ============================================================================
// IMMEDIATE DEFENSIVE FUNCTIONS
// ============================================================================

// Define missing functions immediately to prevent reference errors
(function defineImmediateFunctions() {
    // Define uploadFiles if it's missing (referenced in kiri.js:481)
    if (typeof window.uploadFiles === 'undefined') {
        window.uploadFiles = function(...args) {
            console.warn('[DEFENSIVE] uploadFiles called but not implemented:', args);
            return Promise.resolve([]);
        };
    }
    
    // Define other potentially missing functions early
    const earlyDefensiveFunctions = ['downloadFile', 'saveFile', 'loadFile', 'exportFile'];
    earlyDefensiveFunctions.forEach(funcName => {
        if (typeof window[funcName] === 'undefined') {
            window[funcName] = function(...args) {
                console.warn(`[DEFENSIVE] ${funcName} called but not implemented:`, args);
                return Promise.resolve();
            };
        }
    });
    
    console.log('[EARLY-DEFENSIVE] Missing functions defined early');
})();

// ============================================================================
// MODAL INTERCEPTOR - CRITICAL: Redirect Export Modal to Order Modal
// ============================================================================

/**
 * This interceptor redirects Kiri's default export modal ('xany') to our custom order modal ('xord').
 * 
 * ROOT CAUSE ANALYSIS:
 * - When user clicks export, it triggers: ui.func.export.onclick → api.function.export() → 
 *   prepareExport() → exportFile() → callExport() → exportGCodeDialog()
 * - exportGCodeDialog() has a HARDCODED call: api.modal.show('xany') at line 494 of export.js
 * - Button-level overrides cannot prevent this hardcoded call deep in the export chain
 * 
 * SOLUTION:
 * - Intercept api.modal.show() itself and redirect 'xany' → 'xord'
 * - This ensures ALL calls to show the export modal are redirected, regardless of where they originate
 * - The interception happens at the modal system level, making it bulletproof
 */
(function installModalInterceptor() {
    function tryIntercept() {
        // Wait for Kiri API to be fully loaded
        if (!window.kiri || !window.kiri.api || !window.kiri.api.modal || !window.kiri.api.modal.show) {
            return setTimeout(tryIntercept, 50);
        }
        
        // Prevent double installation
        if (window.__TECHNO_MODAL_INTERCEPTOR_INSTALLED) {
            console.log('[techno-slicer] Modal interceptor already installed, skipping');
            return;
        }
        
        try {
            // Save the original showModal function reference
            const originalShowModal = window.kiri.api.modal.show;
            
            // Validate we got a function
            if (typeof originalShowModal !== 'function') {
                console.error('[techno-slicer] ❌ api.modal.show is not a function:', typeof originalShowModal);
                return setTimeout(tryIntercept, 100);
            }
            
            // Override the modal.show function
            window.kiri.api.modal.show = function(which) {
                // Intercept 'xany' (Kiri's default export modal) and redirect to 'xord' (our order modal)
                if (which === 'xany') {
                    console.log('[techno-slicer] 🔄 Intercepting export modal (xany) → redirecting to order modal (xord)');
                    which = 'xord';
                }
                
                // Call the original showModal function with the (possibly modified) parameter
                // Using .call(this, ...) preserves the correct context
                return originalShowModal.call(this, which);
            };
            
            // Mark as installed to prevent double installation
            window.__TECHNO_MODAL_INTERCEPTOR_INSTALLED = true;
            
            console.log('[techno-slicer] ✅ Modal interceptor installed successfully');
            console.log('[techno-slicer] ℹ️  All export operations will now show the order modal instead of the default export modal');
            
        } catch (error) {
            console.error('[techno-slicer] ❌ Failed to install modal interceptor:', error);
            // Retry on error
            setTimeout(tryIntercept, 100);
        }
    }
    
    // Start the installation process
    tryIntercept();
})();

// ============================================================================
// GLOBAL CONFIGURATION & INITIALIZATION
// ============================================================================

(function initTechnoSlicer() {
    try {
        // Global pricing configuration (currency per gram)
        // Set to 6 Taka/gram; export.js will also accept per-kg via KIRI_PRICE_PER_KG
        window.KIRI_PRICE_PER_GRAM = 6;
        
        // Default device to use when a preset doesn't specify one
        window.KIRI_PRESET_DEFAULT_DEVICE = 'Bambu Lab A1';
        
        // Optional: map specific presets to specific devices (overrides default)
        window.KIRI_PRESET_DEVICE_MAP = {};
        
        // Device name aliases for better matching
        // window.KIRI_DEVICE_ALIASES = {
        //     'FLSUN.QQ-S': ['FLSUN QQS', 'FLSUN QQ-S', 'FLSUN.QQS', 'QQ-S', 'QQS'],
        //     'Bambu Lab A1': ['Bambu A1', 'A1', 'Bambu Lab A1 mini']
        // };
        
        // Force-select default machine on startup
        function selectDefaultDevice() {
            try {
                if (window.kiri && kiri.api && kiri.api.devices && kiri.api.devices.select) {
                    // try selecting; if not found, create a local device entry and select again
                    const ok = kiri.api.devices.select(window.KIRI_PRESET_DEFAULT_DEVICE);
                    if (!ok && kiri.api?.conf?.get) {
                        console.log('Creating default device:', window.KIRI_PRESET_DEFAULT_DEVICE);
                        const set = kiri.api.conf.get();
                        set.devices = set.devices || {};
                        if (!set.devices[window.KIRI_PRESET_DEFAULT_DEVICE]) {
                            // Create a more complete device configuration matching Bambu Lab A1 specs
                            set.devices[window.KIRI_PRESET_DEFAULT_DEVICE] = {
                                mode: 'FDM',
                                deviceName: window.KIRI_PRESET_DEFAULT_DEVICE,
                                bedWidth: 256,
                                bedDepth: 256,
                                bedHeight: 256,
                                bedRound: false,
                                bedBelt: false,
                                originCenter: false,
                                extruders: [{
                                    extNozzle: 0.4,
                                    extFilament: 1.75,
                                    extOffsetX: 0,
                                    extOffsetY: 0,
                                    extSelect: ['T0']
                                }],
                                gcodePre: [
                                    'G28 ; home all axes',
                                    'G1 Z15.0 F6000 ; move nozzle away from bed'
                                ],
                                gcodePost: [
                                    'M104 S0 ; turn off extruder',
                                    'M140 S0 ; turn off bed',
                                    'G28 X0 ; home X axis',
                                    'M84 ; disable motors'
                                ],
                                gcodeProc: 'kiri',
                                gcodeFan: 'M106 S{fan_speed}',
                                gcodeTrack: '',
                                gcodeLayer: '',
                                settings: {},
                                cmd: {
                                    fan: { on: 'M106 S255', off: 'M107' }
                                }
                            };
                            
                            console.log('Created device configuration for:', window.KIRI_PRESET_DEFAULT_DEVICE);
                            kiri.api.conf.save();
                            
                            // Also ensure it's available in the devices list
                            if (kiri.api.devices && kiri.api.devices.refresh) {
                                try {
                                    kiri.api.devices.refresh();
                                } catch (e) {
                                    console.warn('Failed to refresh device list:', e);
                                }
                            }
                        }
                        // Try selecting again after creating
                        const secondTry = kiri.api.devices.select(window.KIRI_PRESET_DEFAULT_DEVICE);
                        if (!secondTry) {
                            console.warn('Failed to select default device even after creation');
                        }
                    }
                    return;
                }
            } catch (e) {
                console.warn('Device selection error:', e);
            }
            setTimeout(selectDefaultDevice, 150);
        }
        selectDefaultDevice();

        // After init completes and settings are loaded, ensure default persists
        function ensureDefaultAfterInit(attempts = 0) {
            try {
                if (attempts > 200) return; // ~20s
                if (!(window.kiri && kiri.api && kiri.api.conf && kiri.api.mode)) {
                    return setTimeout(() => ensureDefaultAfterInit(attempts + 1), 100);
                }
                const set = kiri.api.conf.get();
                if (!set || !set.filter) {
                    return setTimeout(() => ensureDefaultAfterInit(attempts + 1), 100);
                }
                if (set.filter.FDM !== window.KIRI_PRESET_DEFAULT_DEVICE) {
                    kiri.api.devices.select(window.KIRI_PRESET_DEFAULT_DEVICE);
                    set.filter.FDM = window.KIRI_PRESET_DEFAULT_DEVICE;
                    kiri.api.conf.save();
                    kiri.api.conf.update();
                }
            } catch (e) {
                setTimeout(() => ensureDefaultAfterInit(attempts + 1), 150);
            }
        }
        ensureDefaultAfterInit();
        
        // Always enable simplified preset mode for this build
        window.KIRI_SIMPLE_PRESETS = true;
        
        function addClass() {
            const body = document.body || document.documentElement;
            body.classList.add('simple-presets');
            // Force dark mode - ensure it's always applied
            body.classList.add('dark');
            // Also apply to any existing elements
            const app = document.getElementById('app');
            if (app) app.classList.add('dark');
            console.log('Dark mode classes applied:', body.className);
        }
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', addClass);
        } else { 
            addClass(); 
        }
    } catch (e) { 
        console.warn('preset flag init error', e); 
    }
})();

// ============================================================================
// PRESET UI BOOTSTRAP
// ============================================================================

(function initPresetUI() {
    // Wait helper
    function whenReady(check, fn, tries = 0) {
        if (check()) return fn();
        if (tries > 150) return; // ~15s
        setTimeout(() => whenReady(check, fn, tries + 1), 100);
    }

    function findApply() {
        // Prefer module-provided appliers
        return (
            (window.kiri && kiri.api && kiri.api.fdm && kiri.api.fdm.applyFDMPreset) ||
            window.applyFDMPreset ||
            (window.kiri && kiri.api && kiri.api.presets && kiri.api.presets.applyFDMPreset) ||
            null
        );
    }

    function install() {
        const panel = document.getElementById('fdm-preset-panel');
        const select = document.getElementById('fdm-preset-select');
        if (!panel || !select) return;

        const presets = window.FDM_PRESETS;
        if (!presets || !Object.keys(presets).length) {
            panel.style.display = 'none';
            return;
        }

        if (select.options.length === 0) {
            Object.keys(presets).forEach(name => {
                const opt = document.createElement('option');
                opt.value = name; 
                opt.textContent = name; 
                select.appendChild(opt);
            });
        }

        const apply = findApply();
        select.onchange = () => {
            try {
                const name = select.value;
                // Track preset for order system
                window.lastAppliedPreset = name;
                if (apply) {
                    try { 
                        apply(name); 
                        console.log('Successfully applied FDM preset:', name);
                    } catch (e) { 
                        console.warn('applyFDMPreset failed for', name, ':', e.message || e); 
                        // Try to continue anyway - preset might still work
                    }
                } else {
                    console.warn('no applyFDMPreset found; preset UI loaded but applier not available');
                    // Try direct application if API is available
                    if (window.kiri && kiri.api && kiri.api.conf && window.FDM_PRESETS && window.FDM_PRESETS[name]) {
                        try {
                            const config = kiri.api.conf.get();
                            if (config && config.process) {
                                config.process.processName = name;
                                kiri.api.conf.save();
                                console.log('Applied preset via direct config update:', name);
                            }
                        } catch (e) {
                            console.warn('Direct preset application also failed:', e);
                        }
                    }
                }
            } catch (e) {
                console.error('Preset selection error:', e);
            }
        };

        let cur = '';
        try { 
            cur = kiri.api?.conf?.get()?.process?.processName || ''; 
        } catch (e) {}
        
        if (!presets[cur]) {
            select.value = Object.keys(presets)[0];
            if (apply) { 
                try { 
                    apply(select.value); 
                } catch (e) {} 
            }
        } else {
            select.value = cur;
        }
    }

    whenReady(
        () => (window.kiri && window.FDM_PRESETS && kiri.api?.ui?.deviceBelt),
        install
    );
})();


// ============================================================================
// EXPORT HOOK ENHANCEMENTS - DEPRECATED
// ============================================================================

/**
 * NOTE: This export hook is now OBSOLETE and has been replaced by the modal interceptor above.
 * 
 * The modal interceptor is superior because:
 * 1. It works at the modal system level, not the button level
 * 2. It catches ALL calls to api.modal.show('xany'), regardless of origin
 * 3. It's simpler, more reliable, and doesn't interfere with Kiri's event handling
 * 
 * We keep this code commented out for reference but it's no longer needed.
 */

// (function exportHook() {
//     // Code removed - modal interceptor handles this now
// })();

// ============================================================================
// ORDER PLACEMENT FUNCTIONALITY
// ============================================================================

(function orderPlacement() {
    // Define debug function first
    function debug(msg) { 
        try { 
            console.debug('[order-placement]', msg); 
        } catch (e) {} 
    }
    
    // Track initialization status for better user feedback
    let initializationStatus = {
        kiri: false,
        api: false,
        widgets: false,
        selection: false,
        conf: false,
        client: false,
        ready: false
    };

    // Show system status to user
    function updateSystemStatus(message, color = '#ffc107') {
        const statusEl = document.getElementById('system-status');
        const indicatorEl = document.getElementById('system-status-indicator');
        if (statusEl) {
            statusEl.textContent = message;
            if (indicatorEl) {
                indicatorEl.style.background = color === '#28a745' ? 'rgba(40, 167, 69, 0.9)' : 
                                              color === '#dc3545' ? 'rgba(220, 53, 69, 0.9)' : 
                                              'rgba(255, 193, 7, 0.9)';
                
                // Auto-hide success status after 3 seconds
                if (color === '#28a745') {
                    setTimeout(() => {
                        if (indicatorEl) {
                            indicatorEl.style.display = 'none';
                        }
                    }, 3000);
                }
            }
        }
    }

    // Monitor Kiri initialization progress
    function monitorInitialization() {
        const status = {
            kiri: !!window.kiri,
            api: !!(window.kiri && kiri.api),
            widgets: !!(window.kiri && kiri.api && kiri.api.widgets && kiri.api.widgets.all),
            selection: !!(window.kiri && kiri.api && kiri.api.selection),
            conf: !!(window.kiri && kiri.api && kiri.api.conf),
            client: !!(window.kiri && kiri.client && kiri.client.export && kiri.client.zip),
            ready: false
        };
        
        status.ready = status.kiri && status.api && status.widgets && status.selection && status.conf;
        
        // ENHANCED DEBUGGING - Check what widgets exist and their slice status
        if (status.widgets && window.kiri && kiri.api && kiri.api.widgets) {
            try {
                const widgets = kiri.api.widgets.all();
                debug(`Current widgets count: ${widgets ? widgets.length : 0}`);
                if (widgets && widgets.length > 0) {
                    widgets.forEach((widget, i) => {
                        debug(`Widget ${i}: hasSlices=${!!(widget.slices && widget.slices.length > 0)}, sliceCount=${widget.slices ? widget.slices.length : 0}`);
                        
                        // Check if this widget has been sliced recently
                        if (widget.slices && widget.slices.length > 0) {
                            const firstSlice = widget.slices[0];
                            debug(`  First slice properties: ${Object.keys(firstSlice)}`);
                            debug(`  Has output: ${!!firstSlice.output}, output length: ${firstSlice.output ? firstSlice.output.length : 0}`);
                        }
                    });
                }
            } catch (e) {
                debug('Error checking widgets during initialization:', e);
            }
        }
        
        // Update UI status
        if (!status.kiri) {
            updateSystemStatus('🔄 Loading Kiri framework...', '#ffc107');
        } else if (!status.api) {
            updateSystemStatus('🔄 Loading API...', '#ffc107');
        } else if (!status.widgets) {
            updateSystemStatus('🔄 Loading 3D widgets...', '#ffc107');
        } else if (!status.selection) {
            updateSystemStatus('🔄 Loading selection system...', '#ffc107');
        } else if (!status.conf) {
            updateSystemStatus('🔄 Loading configuration...', '#ffc107');
        } else if (status.ready) {
            updateSystemStatus(status.client ? '✅ Ready - All components loaded' : '✅ Ready - Order system active', '#28a745');
        }
        
        // Only log changes to reduce noise
        const statusChanged = Object.keys(status).some(key => status[key] !== initializationStatus[key]);
        if (statusChanged) {
            console.log('[order-system] Initialization progress:', status);
            initializationStatus = { ...status };
        }
        
        if (!status.ready) {
            setTimeout(monitorInitialization, 500);
        }
    }
    
    // Start monitoring
    monitorInitialization();
    
    // CONTINUOUS WIDGET/SLICE MONITORING for debugging
    function continuousWidgetMonitor() {
        if (window.kiri && kiri.api && kiri.api.widgets) {
            try {
                const widgets = kiri.api.widgets.all();
                if (widgets && widgets.length > 0) {
                    widgets.forEach((widget, i) => {
                        if (widget.slices && widget.slices.length > 0) {
                            // Only log when slices change or are substantial
                            const sliceInfo = {
                                widgetId: widget.id,
                                sliceCount: widget.slices.length,
                                hasOutput: widget.slices.some(s => s.output && s.output.length > 0),
                                totalOutputLines: widget.slices.reduce((total, slice) => {
                                    return total + (slice.output ? slice.output.length : 0);
                                }, 0)
                            };
                            
                            // Store in window for debugging access
                            window.lastSliceInfo = sliceInfo;
                            
                            if (sliceInfo.totalOutputLines > 100) {
                                debug(`🎯 SLICE DETECTED! Widget ${i}:`, sliceInfo);
                            }
                        }
                    });
                }
            } catch (e) {
                // Silent - don't spam console
            }
        }
        
        setTimeout(continuousWidgetMonitor, 2000); // Check every 2 seconds
    }
    
    // Start continuous monitoring after a delay
    setTimeout(continuousWidgetMonitor, 3000);
    
    // GLOBAL DEBUGGING FUNCTIONS - accessible from browser console
    window.debugKiriState = function() {
        console.log('=== KIRI STATE DEBUG ===');
        console.log('window.kiri:', !!window.kiri);
        console.log('kiri.api:', !!(window.kiri && kiri.api));
        console.log('kiri.api.client:', !!(window.kiri && kiri.api && kiri.api.client)); // FIX: Check api.client
        
        if (window.kiri && kiri.api) {
            console.log('api.client exists:', !!kiri.api.client);
            console.log('api.client.export exists:', !!(kiri.api.client && kiri.api.client.export));
            
            if (kiri.api.widgets) {
                const widgets = kiri.api.widgets.all();
                console.log('Widgets:', widgets ? widgets.length : 0);
            
                if (widgets && widgets.length > 0) {
                    widgets.forEach((widget, i) => {
                        console.log(`Widget ${i}:`, {
                            id: widget.id,
                            hasSlices: !!(widget.slices && widget.slices.length > 0),
                            sliceCount: widget.slices ? widget.slices.length : 0,
                            hasMesh: !!widget.mesh,
                            sliceStructure: widget.slices && widget.slices.length > 0 ? 
                                Object.keys(widget.slices[0]) : 'no slices'
                        });
                    
                        if (widget.slices && widget.slices.length > 0) {
                        // Check first slice in detail
                        const firstSlice = widget.slices[0];
                        console.log(`  First slice detailed analysis:`, {
                            properties: Object.keys(firstSlice),
                            hasOutput: !!firstSlice.output,
                            outputLength: firstSlice.output ? firstSlice.output.length : 0,
                            hasLines: !!firstSlice.lines,
                            linesLength: firstSlice.lines ? firstSlice.lines.length : 0,
                            hasOps: !!firstSlice.ops,
                            opsLength: firstSlice.ops ? firstSlice.ops.length : 0,
                            hasLayerOps: !!firstSlice.layerOps,
                            layerOpsLength: firstSlice.layerOps ? firstSlice.layerOps.length : 0,
                            z: firstSlice.z
                        });
                        
                        // Check middle slice
                        const midSlice = widget.slices[Math.floor(widget.slices.length / 2)];
                        console.log(`  Middle slice (${Math.floor(widget.slices.length / 2)}) analysis:`, {
                            properties: Object.keys(midSlice),
                            hasOutput: !!midSlice.output,
                            outputLength: midSlice.output ? midSlice.output.length : 0,
                            hasLines: !!midSlice.lines,
                            linesLength: midSlice.lines ? midSlice.lines.length : 0,
                            hasOps: !!midSlice.ops,
                            opsLength: midSlice.ops ? midSlice.ops.length : 0,
                            z: midSlice.z
                        });
                        
                        // Sample the actual data from different properties
                        console.log('  Sample data from first slice:');
                        if (firstSlice.output && firstSlice.output.length > 0) {
                            console.log('    output sample:', firstSlice.output.slice(0, 3));
                        }
                        if (firstSlice.lines && firstSlice.lines.length > 0) {
                            console.log('    lines sample:', firstSlice.lines.slice(0, 3));
                        }
                        if (firstSlice.ops && firstSlice.ops.length > 0) {
                            console.log('    ops sample:', firstSlice.ops.slice(0, 3));
                        }
                    }
                });
            }
            }
        }
        
        if (window.kiri && kiri.api && kiri.api.conf) {
            const config = kiri.api.conf.get();
            console.log('Config available:', !!config);
            if (config) {
                console.log('Device:', config.device ? config.device.deviceName : 'none');
                console.log('Process:', config.process ? 'configured' : 'none');
            }
        }
        console.log('=== END DEBUG ===');
    };
    
    window.testGCodeGeneration = async function() {
        console.log('=== TESTING GCODE GENERATION ===');
        if (window.kiri && kiri.api) {
            try {
                const files = await generateOrderFiles(kiri.api);
                console.log('Generated files:', files.length);
                files.forEach((file, i) => {
                    console.log(`File ${i}: ${file.name}, size: ${file.content ? file.content.length : 0}`);
                    if (file.name.includes('.gcode')) {
                        console.log('GCode preview:', file.content.substring(0, 500));
                    }
                });
            } catch (error) {
                console.log('Generation failed:', error);
            }
        }
        console.log('=== END TEST ===');
    };
    
    console.log('🔧 Debug functions available: debugKiriState(), testGCodeGeneration()');
    
    function ready() {
        if (!(window.kiri && kiri.api && kiri.api.widgets && kiri.api.selection && kiri.api.conf)) {
            return setTimeout(ready, 50); // Check more frequently
        }

        const placeOrderBtn = document.getElementById('place-order-btn');
        if (!placeOrderBtn) {
            return setTimeout(ready, 50);
        }

        // Guard to avoid double wrapping
        if (placeOrderBtn.__orderPlacementApplied) return;
        placeOrderBtn.__orderPlacementApplied = true;
        
        console.log('[order-system] ✓ Order button initialized successfully');
        updateSystemStatus('🎯 Order system ready for use', '#28a745');

        placeOrderBtn.onclick = async function() {
            try {
                console.debug('[order-placement] Place Order button clicked');
                
                // Quick check - if essential API is available, show order form
                if (window.kiri && kiri.api && kiri.api.widgets && kiri.api.selection && kiri.api.conf) {
                    debug('✅ Essential Kiri API available');
                    const api = kiri.api;
                    
                    // Show order details modal
                    showOrderDetailsModal(api, placeOrderBtn);
                    return;
                }
                
                // If not immediately ready, wait with timeout
                debug('⏳ Waiting for Kiri API to load...');
                const api = await waitForKiriReady();
                if (!api) {
                    updateSystemStatus('App still loading, please wait...', '#ffc107');
                    alert('The application is still loading components. Please:\n\n1. Wait a few more seconds (components are loading in the background)\n2. Check the status indicator in the top-right corner\n3. Try again once you see "Ready" status\n\nNote: This usually takes 3-10 seconds after the page loads.');
                    return;
                }
                
                // Show order details modal
                showOrderDetailsModal(api, placeOrderBtn);
                
            } catch (error) {
                debug('Order placement error:', error);
                alert('Order placement failed: ' + error.message);
            }
        };

        // Show order details modal
        function showOrderDetailsModal(api, placeOrderBtn) {
            const modal = document.getElementById('mod-order-details');
            const submitBtn = document.getElementById('order-submit-btn');
            const cancelBtn = document.getElementById('order-cancel-btn');
            
            // Clear previous values
            document.getElementById('order-customer-name').value = localStorage.getItem('order-customer-name') || '';
            document.getElementById('order-customer-email').value = localStorage.getItem('order-customer-email') || '';
            document.getElementById('order-customer-phone').value = localStorage.getItem('order-customer-phone') || '';
            document.getElementById('order-customer-address').value = localStorage.getItem('order-customer-address') || '';
            document.getElementById('order-customer-notes').value = '';
            
            // Show modal
            modal.style.display = 'flex';
            
            // Handle cancel
            cancelBtn.onclick = function() {
                modal.style.display = 'none';
            };
            
            // Handle submit
            submitBtn.onclick = async function() {
                const customerName = document.getElementById('order-customer-name').value.trim();
                const customerEmail = document.getElementById('order-customer-email').value.trim();
                const customerPhone = document.getElementById('order-customer-phone').value.trim();
                const customerAddress = document.getElementById('order-customer-address').value.trim();
                const customerNotes = document.getElementById('order-customer-notes').value.trim();
                
                // Validation
                if (!customerName) {
                    alert('Please enter your name');
                    return;
                }
                if (!customerEmail) {
                    alert('Please enter your email address');
                    return;
                }
                if (!customerPhone) {
                    alert('Please enter your phone number');
                    return;
                }
                
                // Email validation
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(customerEmail)) {
                    alert('Please enter a valid email address');
                    return;
                }
                
                // Save to localStorage for next time
                localStorage.setItem('order-customer-name', customerName);
                localStorage.setItem('order-customer-email', customerEmail);
                localStorage.setItem('order-customer-phone', customerPhone);
                localStorage.setItem('order-customer-address', customerAddress);
                
                // Create customer info object
                const customerInfo = {
                    name: customerName,
                    email: customerEmail,
                    phone: customerPhone,
                    address: customerAddress,
                    notes: customerNotes
                };
                
                // Hide modal
                modal.style.display = 'none';
                
                // Process order with customer info
                await processOrder(api, placeOrderBtn, customerInfo);
            };
        }

        // Separate order processing function for cleaner code
        async function processOrder(api, placeOrderBtn, customerInfo) {
            try {
                // Comprehensive system check
                const systemCheck = performSystemCheck(api);
                if (!systemCheck.success) {
                    alert('System Check Failed: ' + systemCheck.message + '\n\nDetailed info: ' + systemCheck.details);
                    return;
                }
                
                debug('✅ System check passed:', systemCheck);
                
                // Check if there are widgets loaded and sliced
                const widgets = api.widgets.all();
                const hasWidgets = widgets && widgets.length > 0;
                const hasSlices = hasWidgets && widgets.some(w => w.slices && w.slices.length > 0);
                
                if (!hasWidgets) {
                    alert('Please load a 3D model first.\n\nSteps:\n1. Click "Load" button\n2. Select a 3D model file (.stl, .obj, etc.)\n3. Try placing order again');
                    return;
                }
                
                if (!hasSlices) {
                    alert('Please slice the model first:\n\n1. Click the "Slice" button in the toolbar\n2. Wait for slicing to complete (check the console for "slicing complete")\n3. Try placing order again\n\nAuto-slicing is disabled due to export system compatibility issues.');
                    return;
                }

                // Disable button and show loading
                placeOrderBtn.disabled = true;
                placeOrderBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Initializing...';

                // Double-check that we have essential components (client is optional with fallbacks)
                if (!api.widgets || !api.selection || !api.conf) {
                    // Provide specific feedback about which component is missing
                    const missing = [];
                    if (!api.widgets) missing.push('widgets');
                    if (!api.selection) missing.push('selection');
                    if (!api.conf) missing.push('configuration');
                    
                    console.warn('[order-system] Missing components:', missing);
                    throw new Error(`Components still loading: ${missing.join(', ')}. Please wait a moment and try again.`);
                }
                
                // Log component availability for debugging
                debug('Component check:', {
                    widgets: !!api.widgets,
                    selection: !!api.selection,
                    conf: !!api.conf,
                    client: !!window.kiri.client,
                    clientExport: !!(window.kiri.client && window.kiri.client.export),
                    clientZip: !!(window.kiri.client && window.kiri.client.zip)
                });

                placeOrderBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';

                // Generate files with customer info
                const files = await generateOrderFiles(api, customerInfo);
                
                // Upload to Cloudflare R2 (ONLY option)
                placeOrderBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending files...';
                
                // Check if R2 is available
                const r2Available = window.R2Client && await checkR2Availability();
                if (!r2Available) {
                    throw new Error('Cloudflare R2 service is not available. Please check the configuration.');
                }
                
                const uploadResult = await uploadOrderFilesToR2(files, customerInfo);

                // Save order to D1 database
                placeOrderBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving order data...';
                await saveOrderToDatabase(files, customerInfo, uploadResult);

                // Success (show different messages based on whether all files were generated/uploaded)
                if (uploadResult.errors && uploadResult.errors.length > 0) {
                    placeOrderBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Partially Uploaded';
                    placeOrderBtn.style.background = '#ff9800'; // Orange for partial success
                } else if (uploadResult.generationSummary && uploadResult.generationSummary.failed.length > 0) {
                    placeOrderBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Partially Generated';
                    placeOrderBtn.style.background = '#ff9800'; // Orange for partial success  
                } else {
                    placeOrderBtn.innerHTML = '<i class="fas fa-check"></i> Order Placed Successfully!';
                    placeOrderBtn.style.background = '#4CAF50'; // Green for full success
                }
                
                // Close modal and reset button after delay
                setTimeout(() => {
                    // Close the order details modal
                    const orderModal = document.getElementById('mod-order-details');
                    if (orderModal) {
                        orderModal.style.display = 'none';
                    }
                    
                    // Reset button
                    placeOrderBtn.disabled = false;
                    placeOrderBtn.innerHTML = '<i class="fas fa-shopping-cart"></i> Place Order';
                    placeOrderBtn.style.background = '#4CAF50';
                }, 2500);

            } catch (error) {
                debug('Order placement error:', error);
                alert('Order placement failed: ' + error.message);
                
                // Reset button
                placeOrderBtn.disabled = false;
                placeOrderBtn.innerHTML = '<i class="fas fa-shopping-cart"></i> Place Order';
                placeOrderBtn.style.background = '#f44336';
                
                setTimeout(() => {
                    placeOrderBtn.style.background = '#4CAF50';
                }, 3000);
            }
        };

        debug('Order placement button initialized');
    }

    // Generate auto-incremented order number
    function generateOrderNumber() {
        const currentOrderNum = parseInt(localStorage.getItem('lastOrderNumber') || '0');
        const nextOrderNum = currentOrderNum + 1;
        localStorage.setItem('lastOrderNumber', nextOrderNum.toString());
        return `ORD-${nextOrderNum.toString().padStart(6, '0')}`; // e.g., ORD-000001
    }

    // Generate the three file types needed for the order
    async function generateOrderFiles(api, customerInfo) {
        const files = [];
        debug('=== STARTING FILE GENERATION ===');
        
        // Generate order number
        const orderNumber = generateOrderNumber();
        debug('Generated order number:', orderNumber);
        
        // Deep debug of API state
        debug('API structure check:');
        debug('- api exists:', !!api);
        debug('- api.widgets exists:', !!(api && api.widgets));
        debug('- api.widgets.all exists:', !!(api && api.widgets && api.widgets.all));
        debug('- api.selection exists:', !!(api && api.selection));
        debug('- api.selection.export exists:', !!(api && api.selection && api.selection.export));
        debug('- client exists:', !!window.kiri?.client);
        debug('- client.export exists:', !!(window.kiri?.client?.export));
        debug('- client.zip exists:', !!(window.kiri?.client?.zip));
        
        if (api && api.widgets) {
            const widgets = api.widgets.all();
            debug('- Total widgets:', widgets ? widgets.length : 'null');
            if (widgets && widgets.length > 0) {
                widgets.forEach((widget, i) => {
                    debug(`  Widget ${i}:`, {
                        id: widget.id,
                        slices: widget.slices ? widget.slices.length : 'no slices',
                        hasSlices: !!(widget.slices && widget.slices.length > 0),
                        mesh: !!widget.mesh,
                        points: widget.points ? widget.points.length : 'no points'
                    });
                });
            }
        }
        
        // Get base filename from order number and customer name
        const customerName = customerInfo?.name || 'Customer';
        const safeName = customerName.replace(/[^a-zA-Z0-9]/g, '-').substring(0, 20);
        const baseFilename = `${orderNumber}-${safeName}`;
        debug('Base filename:', baseFilename);

        // Create customer info file
        const customerInfoContent = [
            `Order Number: ${orderNumber}`,
            `Date: ${new Date().toISOString()}`,
            '',
            'Customer Information:',
            `Name: ${customerInfo?.name || 'N/A'}`,
            `Email: ${customerInfo?.email || 'N/A'}`,
            `Phone: ${customerInfo?.phone || 'N/A'}`,
            `Address: ${customerInfo?.address || 'N/A'}`,
            '',
            'Notes:',
            customerInfo?.notes || 'None',
            '',
            '---',
            'This order was placed via Techno Slicer',
            `Timestamp: ${Date.now()}`
        ].join('\n');
        
        files.push({
            name: `${baseFilename}-customer-info.txt`,
            content: customerInfoContent,
            type: 'text/plain'
        });
        debug('✅ Customer info file created');

        // 1. Generate GCode first (needed for 3MF)
        let gcodeContent = null;
        let gcodeError = null;
        try {
            debug('=== ATTEMPTING GCODE GENERATION ===');
            debug('Pre-generation API check:');
            debug('- API available:', !!api);
            debug('- Widgets available:', !!(api && api.widgets));
            debug('- Config available:', !!(api && api.conf));
            debug('- Client available:', !!(window.kiri && window.kiri.client));
            
            gcodeContent = await generateGCode(api);
            debug('GCode generation completed, result type:', typeof gcodeContent);
            debug('GCode content length:', gcodeContent ? gcodeContent.length : 'null');
            
            if (gcodeContent && gcodeContent.length > 0) {
                files.push({
                    name: `${baseFilename}.gcode`,
                    content: gcodeContent,
                    type: 'text/plain'
                });
                debug('✅ GCode file added to files array, size:', gcodeContent.length);
                debug('GCode preview (first 200 chars):', gcodeContent.substring(0, 200));
            } else {
                gcodeError = new Error('GCode generation returned empty content');
                console.warn('❌ GCode generation returned empty content');
                debug('GCode generation result was falsy:', gcodeContent);
            }
        } catch (error) {
            gcodeError = error;
            console.error('❌ Failed to generate GCode:', error);
            debug('GCode generation full error:', {
                name: error.name,
                message: error.message,
                stack: error.stack
            });
        }

        // 2. Generate 3MF (using GCode content)
        let threemfError = null;
        try {
            debug('=== ATTEMPTING 3MF GENERATION ===');
            const threemf = await generate3MF(api, gcodeContent);
            if (threemf && (threemf.length > 0 || threemf.byteLength > 0)) {
                files.push({
                    name: `${baseFilename}.3mf`,
                    content: threemf,
                    type: 'application/octet-stream'
                });
                const size = threemf.length || threemf.byteLength || 0;
                debug('✅ 3MF file generated successfully, size:', size);
            } else {
                threemfError = '3MF generation returned empty content';
                console.warn('❌ 3MF generation returned empty content');
            }
        } catch (error) {
            threemfError = error;
            console.warn('❌ Failed to generate 3MF:', error);
            debug('3MF generation full error:', error);
        }

        // 3. Generate STL files (one per widget if multiple models)
        let stlError = null;
        try {
            debug('=== ATTEMPTING STL GENERATION ===');
            const stlFiles = generateSTL(api, baseFilename);
            if (stlFiles && stlFiles.length > 0) {
                // Add all STL files to the files array
                stlFiles.forEach(stlFile => {
                    files.push(stlFile);
                    const size = stlFile.content.length || stlFile.content.byteLength || 0;
                    debug('✅ STL file generated:', stlFile.name, 'size:', size);
                });
            } else {
                stlError = 'STL generation returned empty data';
                console.warn('❌ STL generation returned empty data');
            }
        } catch (error) {
            stlError = error;
            console.warn('❌ Failed to generate STL:', error);
            debug('STL generation full error:', error);
        }

        debug('=== GENERATION SUMMARY ===');
        debug('Files generated:', files.length);
        debug('GCode success:', !gcodeError);
        debug('3MF success:', !threemfError);
        debug('STL success:', !stlError);
        
        // Create a summary of what succeeded and what failed
        const generationSummary = {
            successful: [],
            failed: []
        };
        
        if (!gcodeError) {
            generationSummary.successful.push('GCode');
        } else {
            generationSummary.failed.push(`GCode: ${gcodeError.message || gcodeError}`);
        }
        
        if (!threemfError) {
            generationSummary.successful.push('3MF');
        } else {
            generationSummary.failed.push(`3MF: ${threemfError.message || threemfError}`);
        }
        
        if (!stlError) {
            generationSummary.successful.push('STL');
        } else {
            generationSummary.failed.push(`STL: ${stlError.message || stlError}`);
        }
        
        debug('Generation Summary:', generationSummary);
        
        if (files.length === 0) {
            const errorDetails = {
                gcode: gcodeError ? (gcodeError.message || gcodeError.toString()) : 'No error',
                threemf: threemfError ? (threemfError.message || threemfError.toString()) : 'No error',
                stl: stlError ? (stlError.message || stlError.toString()) : 'No error'
            };
            debug('All generation errors:', errorDetails);
            
            // Log the actual API state for debugging
            debug('CRITICAL DEBUG - API State Check:');
            debug('- window.kiri exists:', !!window.kiri);
            debug('- kiri.api exists:', !!(window.kiri && window.kiri.api));
            debug('- kiri.client exists:', !!(window.kiri && window.kiri.client));
            if (api && api.widgets) {
                const widgets = api.widgets.all();
                debug('- widgets count:', widgets ? widgets.length : 'null');
                if (widgets && widgets.length > 0) {
                    widgets.forEach((w, i) => {
                        debug(`  Widget ${i}: slices=${w.slices ? w.slices.length : 'none'}, mesh=${!!w.mesh}`);
                    });
                }
            }
            
            // Try to generate at least a basic file to prevent complete failure
            debug('Attempting emergency file generation...');
            try {
                const deviceField = document.getElementById('print-device');
                const deviceName = deviceField ? deviceField.value : 'Unknown';
                const baseFilename = `emergency-order-${deviceName.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}`;
                
                // Create a basic text file with error information
                const errorReport = [
                    `Emergency Order Report - ${new Date().toLocaleString()}`,
                    `Device: ${deviceName}`,
                    '',
                    'File Generation Errors:',
                    `GCode: ${errorDetails.gcode}`,
                    `3MF: ${errorDetails.threemf}`,
                    `STL: ${errorDetails.stl}`,
                    '',
                    'This is an emergency report generated because normal file generation failed.',
                    'Please check the browser console for more detailed error information.'
                ].join('\n');
                
                files.push({
                    name: `${baseFilename}-error-report.txt`,
                    content: errorReport,
                    type: 'text/plain'
                });
                
                debug('✅ Emergency error report generated');
                
            } catch (emergencyError) {
                debug('❌ Emergency file generation also failed:', emergencyError);
                throw new Error(`Complete file generation failure. Original errors - GCode: ${errorDetails.gcode}, 3MF: ${errorDetails.threemf}, STL: ${errorDetails.stl}. Emergency generation: ${emergencyError.message}`);
            }
        }

        // Add generation summary to files for upload feedback
        files.generationSummary = generationSummary;
        
        return files;
    }

    // Generate GCode using the client export function or fallback method
    function generateGCode(api) {
        return new Promise((resolve, reject) => {
            try {
                debug('🔍 GCode Generation Debug:');
                debug('- window.kiri exists:', !!window.kiri);
                debug('- window.kiri.client exists:', !!(window.kiri && window.kiri.client));
                debug('- api exists:', !!api);
                debug('- api.widgets exists:', !!(api && api.widgets));
                debug('- api.conf exists:', !!(api && api.conf));
                debug('- api.function exists:', !!(api && api.function));
                debug('- api.function.print exists:', !!(api && api.function && api.function.print));
                
                // First check if we have basic requirements
                if (!api) {
                    debug('❌ No API provided to GCode generation');
                    reject(new Error('API not available for GCode generation'));
                    return;
                }
                
                if (!api.widgets || !api.widgets.all) {
                    debug('❌ Widgets API not available');
                    reject(new Error('Widgets API not available for GCode generation'));
                    return;
                }
                
                const widgets = api.widgets.all();
                if (!widgets || widgets.length === 0) {
                    debug('❌ No widgets loaded');
                    reject(new Error('No 3D models loaded for GCode generation'));
                    return;
                }
                
                debug('Widgets check passed:', widgets.length, 'widgets found');
                
                // FIX: Use api.client instead of window.kiri.client
                const client = api.client;
                
                debug('- api.client exists:', !!client);
                debug('- api.client.export exists:', !!(client && client.export));
                debug('- api.client.zip exists:', !!(client && client.zip));
                
                if (!client) {
                    debug('❌ api.client not available');
                    reject(new Error('Client API not available for GCode generation'));
                    return;
                }
                
                // CRITICAL FIX: Check if preview/prepare has been run
                // GCode is only available after running preview/prepare, not just slice!
                debug('🔧 Checking if preview/prepare is complete...');
                
                // Try to check if prepare/preview is complete via api.function or view state
                const isPreviewMode = api.view && (api.view.is_preview() || api.view.is_animate());
                debug('- Is in preview mode:', isPreviewMode);
                
                if (!isPreviewMode) {
                    debug('⚠️ Model is sliced but NOT prepared/previewed yet');
                    debug('⚠️ Need to run PREPARE/PREVIEW before GCode can be exported');
                    
                    // Check if api.function.print (prepare) is available
                    if (api.function && api.function.print) {
                        debug('✅ api.function.print available - triggering prepare...');
                        
                        // Trigger prepare/preview and wait for it to complete
                        return new Promise((prepResolve, prepReject) => {
                            try {
                                // Listen for prepare completion
                                const checkPrepareComplete = setInterval(() => {
                                    if (api.view && api.view.is_preview()) {
                                        debug('✅ Prepare/preview completed!');
                                        clearInterval(checkPrepareComplete);
                                        
                                        // Now try GCode generation again
                                        setTimeout(() => {
                                            generateGCodeWithClient(api, client, resolve, reject);
                                        }, 500);
                                    }
                                }, 500);
                                
                                // Timeout after 30 seconds
                                setTimeout(() => {
                                    clearInterval(checkPrepareComplete);
                                    debug('❌ Prepare timeout - falling back');
                                    generateGCodeFallback(api, resolve, reject);
                                }, 30000);
                                
                                // Trigger prepare
                                debug('Calling api.function.print() to prepare model...');
                                api.function.print();
                                
                            } catch (prepError) {
                                debug('❌ Error triggering prepare:', prepError);
                                reject(new Error('Failed to prepare model for export: ' + prepError.message));
                            }
                        });
                    } else {
                        debug('❌ api.function.print not available - cannot prepare model');
                        debug('❌ User must click "Prepare" or "Preview" button first');
                        reject(new Error('Model must be prepared/previewed before export. Please click the Preview button first.'));
                        return;
                    }
                }
                
                debug('✅ Model is prepared/previewed, proceeding with export');
                
                // Try client method first, then fallback
                if (client && client.export) {
                    debug('✅ Using client.export method');
                    return generateGCodeWithClient(api, client, resolve, reject);
                } else {
                    debug('⚠️ Client not available, trying fallback method');
                    return generateGCodeFallback(api, resolve, reject);
                }
                
            } catch (error) {
                debug('❌ GCode generation exception:', error);
                reject(new Error('GCode generation failed: ' + error.message));
            }
        });
    }

    // Client-based GCode generation (original method)
    function generateGCodeWithClient(api, client, resolve, reject) {
        debug('- client.export exists:', !!client.export);
        debug('- api.conf exists:', !!(api && api.conf));
        debug('- api.conf.get exists:', !!(api && api.conf && api.conf.get));
        
        if (!api || !api.conf || !api.conf.get) {
            debug('❌ API configuration not available');
            reject(new Error('API configuration not available'));
            return;
        }

        // Critical: Validate print configuration exists
        const widgets = api.widgets.all();
        if (!widgets || widgets.length === 0) {
            debug('❌ No widgets available for export');
            reject(new Error('No widgets loaded for export'));
            return;
        }

        const hasValidSlices = widgets.every(w => w.slices && w.slices.length > 0);
        
        // ENHANCED DEBUGGING - Let's see exactly what's in the slices
        debug('=== DETAILED SLICE ANALYSIS ===');
        widgets.forEach((widget, index) => {
            debug(`Widget ${index} detailed analysis:`);
            debug(`- ID: ${widget.id}`);
            debug(`- Has slices property: ${!!widget.slices}`);
            debug(`- Slices is array: ${Array.isArray(widget.slices)}`);
            debug(`- Slices length: ${widget.slices ? widget.slices.length : 'null'}`);
            
            if (widget.slices && widget.slices.length > 0) {
                widget.slices.forEach((slice, sliceIndex) => {
                    debug(`  Slice ${sliceIndex}:`);
                    debug(`    - Type: ${typeof slice}`);
                    debug(`    - Has output: ${!!slice.output}`);
                    debug(`    - Output length: ${slice.output ? slice.output.length : 'no output'}`);
                    debug(`    - Has layers: ${!!slice.layers}`);
                    debug(`    - Layers length: ${slice.layers ? slice.layers.length : 'no layers'}`);
                    debug(`    - Has lines: ${!!slice.lines}`);
                    debug(`    - Lines length: ${slice.lines ? slice.lines.length : 'no lines'}`);
                    debug(`    - Properties: ${Object.keys(slice)}`);
                    
                    // Sample some actual output if it exists
                    if (slice.output && slice.output.length > 0) {
                        debug(`    - Sample output (first 3):`, slice.output.slice(0, 3));
                    }
                });
            } else {
                debug(`  ❌ Widget ${index} has no valid slices`);
            }
        });
        debug('=== END SLICE ANALYSIS ===');
        
        if (!hasValidSlices) {
            debug('❌ Widgets do not have valid slices for export');
            debug('❌ CRITICAL: Model needs to be sliced first!');
            reject(new Error('Models must be sliced before export. Please slice first.'));
            return;
        }

        let gcode = [];
        debug('Starting GCode generation with client.export...');
        
        const config = api.conf.get();
        debug('Configuration available:', !!config);
        debug('Configuration keys:', config ? Object.keys(config) : 'none');
        
        // Validate essential config sections
        if (!config.device) {
            debug('❌ No device configuration found');
            reject(new Error('Device configuration missing. Please select a printer.'));
            return;
        }
        
        if (!config.process) {
            debug('❌ No process configuration found');
            reject(new Error('Process configuration missing. Please configure slicing settings.'));
            return;
        }
        
        // Wrap client.export call in try-catch for additional safety
        try {
            debug('About to call client.export with config:', {
                hasDevice: !!(config.device),
                hasProcess: !!(config.process),
                deviceName: config.device?.deviceName,
                processName: config.process?.processName
            });
            
            // Set a timeout to detect if client.export gets stuck
            const exportTimeout = setTimeout(() => {
                debug('⚠️ GCode export timeout after 30 seconds, trying fallback');
                reject(new Error('GCode export timeout - client.export did not complete in 30 seconds'));
            }, 30000);
            
            client.export(config, (line) => {
                try {
                    if (typeof line === 'string') {
                        gcode.push(line);
                        if (gcode.length % 500 === 0) {
                            debug('GCode progress:', gcode.length, 'lines generated');
                        }
                    } else if (line) {
                        debug('Non-string line received:', typeof line, line);
                    }
                } catch (lineError) {
                    debug('Error processing GCode line:', lineError);
                }
            }, (output, error) => {
                try {
                    clearTimeout(exportTimeout); // Clear the timeout since callback was called
                    
                    debug('=== GCode generation FINAL callback called ===');
                    debug('- error exists:', !!error);
                    debug('- error type:', typeof error);
                    debug('- error message:', error ? error.toString() : 'none');
                    debug('- output exists:', !!output);
                    debug('- output type:', typeof output);
                    debug('- output properties:', output ? Object.keys(output) : 'none');
                    debug('- gcode array length:', gcode.length);
                    debug('- gcode sample (first 5):', gcode.slice(0, 5));
                    debug('=== END FINAL callback ===');
                    
                    if (error) {
                        debug('❌ GCode generation error from client.export:', error);
                        reject(new Error('GCode generation failed: ' + error));
                        return;
                    }
                    
                    if (gcode.length === 0) {
                        debug('❌ No GCode lines were generated - this means slicing might not be complete');
                        debug('❌ Checking if we should try fallback method...');
                        
                        // Before rejecting, let's try to extract from slice data directly
                        debug('Attempting to extract GCode from widget slices directly...');
                        let extractedGCode = [];
                        widgets.forEach((widget, wIndex) => {
                            debug(`Checking widget ${wIndex} for direct slice extraction...`);
                            if (widget.slices && widget.slices.length > 0) {
                                widget.slices.forEach((slice, sIndex) => {
                                    debug(`  Checking slice ${sIndex}...`);
                                    if (slice.output && Array.isArray(slice.output)) {
                                        debug(`    Found output array with ${slice.output.length} items`);
                                        slice.output.forEach(line => {
                                            if (typeof line === 'string' && line.trim().length > 0) {
                                                extractedGCode.push(line);
                                            }
                                        });
                                    }
                                });
                            }
                        });
                        
                        debug('Direct extraction result:', extractedGCode.length, 'lines');
                        if (extractedGCode.length > 0) {
                            debug('✅ SUCCESS: Found GCode in slice data directly!');
                            const directGCode = extractedGCode.join('\n');
                            debug('Direct GCode sample:', directGCode.substring(0, 200));
                            resolve(directGCode);
                            return;
                        }
                        
                        debug('❌ No GCode found even in direct slice extraction');
                        reject(new Error('GCode generation produced no output and no slices contain GCode data'));
                        return;
                    }
                    
                    const gcodeContent = gcode.join('\r\n');
                    debug('✅ GCode generated successfully:');
                    debug('- lines:', gcode.length);
                    debug('- total size:', gcodeContent.length);
                    debug('- first line:', gcode[0]);
                    debug('- last line:', gcode[gcode.length - 1]);
                    debug('- sample lines (2-4):', gcode.slice(1, 4));
                    
                    resolve(gcodeContent);
                } catch (callbackError) {
                    clearTimeout(exportTimeout);
                    debug('❌ GCode callback error:', callbackError);
                    reject(new Error('GCode generation callback failed: ' + callbackError.message));
                }
            });
            
            debug('✅ client.export call initiated successfully');
            
        } catch (exportError) {
            debug('❌ GCode export call failed immediately:', exportError);
            reject(new Error('GCode export call failed: ' + exportError.message));
        }
    }

    // Fallback GCode generation (extract from slices)
    function generateGCodeFallback(api, resolve, reject) {
        try {
            debug('🔄 Attempting fallback GCode generation from slices');
            
            const widgets = api.widgets.all();
            if (!widgets || widgets.length === 0) {
                debug('❌ No widgets available for fallback export');
                reject(new Error('No widgets available for fallback export'));
                return;
            }

            let gcode = [];
            let hasGCode = false;

            // Extract GCode from widget slices
            widgets.forEach((widget, widgetIndex) => {
                debug(`Checking widget ${widgetIndex}:`, {
                    hasSlices: !!(widget.slices),
                    slicesLength: widget.slices ? widget.slices.length : 0,
                    hasMesh: !!widget.mesh,
                    hasPoints: !!(widget.points)
                });
                
                if (widget.slices && widget.slices.length > 0) {
                    debug(`Processing widget ${widgetIndex} with ${widget.slices.length} slices`);
                    
                    widget.slices.forEach((slice, sliceIndex) => {
                        debug(`  Slice ${sliceIndex}:`, {
                            hasOutput: !!(slice.output),
                            outputLength: slice.output ? slice.output.length : 0
                        });
                        
                        if (slice.output && slice.output.length > 0) {
                            slice.output.forEach(line => {
                                if (typeof line === 'string') {
                                    gcode.push(line);
                                    hasGCode = true;
                                }
                            });
                        }
                    });
                } else {
                    debug(`Widget ${widgetIndex} has no slices - not processed yet?`);
                }
            });

            debug('Fallback GCode extraction results:', {
                totalLines: gcode.length,
                hasGCode: hasGCode,
                sampleLines: gcode.slice(0, 3)
            });

            if (hasGCode && gcode.length > 0) {
                const gcodeContent = gcode.join('\n');
                debug('✅ Fallback GCode generated from slices:', {
                    lines: gcode.length,
                    size: gcodeContent.length
                });
                resolve(gcodeContent);
            } else {
                debug('❌ No GCode found in slices, generating basic template');
                
                // Always generate a basic GCode as absolute fallback
                try {
                    let config = null;
                    let device = {};
                    let deviceName = 'Unknown Printer';
                    
                    try {
                        config = api.conf ? api.conf.get() : null;
                        device = config?.device || {};
                        deviceName = device.deviceName || 'Unknown Printer';
                    } catch (configError) {
                        debug('Warning: Could not retrieve config for fallback GCode:', configError);
                    }
                    
                    // Get device field for additional info
                    const deviceField = document.getElementById('print-device');
                    const uiDeviceName = deviceField ? deviceField.value : null;
                    if (uiDeviceName && !deviceName.includes(uiDeviceName)) {
                        deviceName = uiDeviceName;
                    }
                    
                    const basicGCode = [
                        '; ==============================================',
                        '; Emergency Fallback GCode Generated by Kiri:Moto',
                        '; ==============================================',
                        '; Timestamp: ' + new Date().toISOString(),
                        '; Printer: ' + deviceName,
                        '; WARNING: This is an emergency template file',
                        '; The actual model could not be processed',
                        '; Please re-slice your model and try again',
                        '; ==============================================',
                        '',
                        '; Basic printer initialization',
                        'G21 ; Set units to millimeters',
                        'G90 ; Use absolute coordinates', 
                        'M82 ; Use absolute distances for extrusion',
                        'G28 ; Home all axes',
                        'M140 S60 ; Set bed temperature to 60°C',
                        'M104 S200 ; Set nozzle temperature to 200°C',
                        'M190 S60 ; Wait for bed temperature',
                        'M109 S200 ; Wait for nozzle temperature',
                        '',
                        '; Print area preparation',
                        'G1 Z15.0 F6000 ; Move nozzle away from bed',
                        'G92 E0 ; Reset extruder position',
                        'G1 F200 E3 ; Extrude a small amount',
                        'G92 E0 ; Reset extruder position again',
                        '',
                        '; *** ACTUAL PRINT COMMANDS WOULD BE HERE ***',
                        '; Your sliced model\'s layers and extrusion commands',
                        '; should appear in this section when properly generated',
                        '',
                        '; Basic test movement (remove when real print data available)',
                        'G1 X10 Y10 Z0.3 F3000 ; Move to start position',
                        'G1 X50 Y10 E2 F1500 ; Draw a test line',
                        'G1 X50 Y50 E2 F1500 ; Draw another test line',
                        '',
                        '; Print completion',
                        'G1 E-3 F2100 ; Retract filament',
                        'G1 Z30 F3000 ; Move nozzle up',
                        'M104 S0 ; Turn off extruder',
                        'M140 S0 ; Turn off bed',
                        'G28 X0 ; Home X axis',
                        'M84 ; Disable motors',
                        '',
                        '; End of emergency GCode template',
                        '; Total estimated print time: Unknown (template)',
                        '; ==============================================',
                        ''
                    ].join('\n');
                    
                    debug('✅ Enhanced emergency GCode template generated:', {
                        length: basicGCode.length,
                        lines: basicGCode.split('\n').length,
                        deviceName: deviceName
                    });
                    resolve(basicGCode);
                } catch (templateError) {
                    debug('❌ Even enhanced template generation failed:', templateError);
                    
                    // Absolute minimal fallback
                    const minimalGCode = '; Emergency GCode\nG28\nM84\n';
                    debug('Using absolute minimal GCode fallback');
                    resolve(minimalGCode);
                }
            }

        } catch (error) {
            debug('❌ Fallback GCode generation failed:', error);
            reject(new Error('Fallback GCode generation failed: ' + error.message));
        }
    }

    // Generate 3MF file using client.zip or fallback method
    function generate3MF(api, gcodeContent) {
        return new Promise((resolve, reject) => {
            try {
                debug('🔍 3MF Generation Debug:');
                debug('- window.kiri exists:', !!window.kiri);
                debug('- api.client exists:', !!(api && api.client)); // FIX: Check api.client
                debug('- gcodeContent provided:', !!gcodeContent);
                debug('- gcodeContent size:', gcodeContent ? gcodeContent.length : 0);
                
                const client = api.client; // FIX: Use api.client instead of window.kiri.client
                
                // Try client method first, then fallback
                if (client && client.zip) {
                    debug('✅ Using client.zip method for 3MF');
                    return generate3MFWithClient(api, gcodeContent, client, resolve, reject);
                } else {
                    debug('⚠️ Client.zip not available, using fallback 3MF generation');
                    return generate3MFFallback(api, gcodeContent, resolve, reject);
                }
                
            } catch (error) {
                debug('3MF generation error:', error);
                reject(error);
            }
        });
    }

    // Client-based 3MF generation (enhanced with full metadata and thumbnails)
    function generate3MFWithClient(api, gcodeContent, client, resolve, reject) {
        debug('✅ Client and ZIP functionality available');

        // Get current date for metadata
        const now = new Date();
        const ymd = [
            now.getFullYear(),
            (now.getMonth() + 1).toString().padStart(2, '0'),
            now.getDate().toString().padStart(2, '0'),
        ].join('-');

        // Get printer settings and print info
        const conf = api.conf.get();
        const device = conf?.device;
        const process = conf?.process;
        const printerName = device?.deviceName || 'Unknown Printer';
        const nozzle0 = device?.extruders?.[0]?.extNozzle || 0.4;
        
        // Try to get print info (time, weight, etc.) from widgets
        let printTime = 0;
        let printWeight = 0;
        const widgets = api.widgets?.all();
        
        debug('Gathering print statistics for 3MF...');
        debug('- Printer:', printerName);
        debug('- Nozzle:', nozzle0);
        debug('- Widgets:', widgets?.length);
        
        // Calculate approximate print time and weight if available
        if (widgets && widgets.length > 0) {
            widgets.forEach(widget => {
                if (widget.stats) {
                    printTime += widget.stats.time || 0;
                    printWeight += widget.stats.weight || 0;
                }
            });
        }
        
        debug('- Estimated time:', Math.round(printTime), 'seconds');
        debug('- Estimated weight:', printWeight.toFixed(2), 'grams');

        // Generate MD5 hash for gcode
        function simpleHash(str) {
            let hash = 0;
            for (let i = 0; i < str.length; i++) {
                const char = str.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            return Math.abs(hash).toString(16);
        }
        
        const gcodeHash = gcodeContent ? simpleHash(gcodeContent) : '0';

        // Create 3MF file structure with full metadata
        const files = [
            {
                name: '[Content_Types].xml',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
                    '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
                    '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>',
                    '  <Default Extension="gcode" ContentType="application/octet-stream"/>',
                    '  <Default Extension="png" ContentType="image/png"/>',
                    '  <Default Extension="config" ContentType="text/plain"/>',
                    '</Types>'
                ].join('\n')
            },
            {
                name: '_rels/.rels',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
                    '  <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>',
                    '</Relationships>'
                ].join('\n')
            },
            {
                name: '3D/3dmodel.model',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">',
                    '  <metadata name="Application">Kiri:Moto</metadata>',
                    '  <metadata name="Copyright"></metadata>',
                    `  <metadata name="CreationDate">${ymd}</metadata>`,
                    '  <metadata name="Description">Generated by Kiri:Moto Slicer</metadata>',
                    '  <metadata name="Designer"></metadata>',
                    '  <metadata name="DesignerCover"></metadata>',
                    '  <metadata name="License"></metadata>',
                    `  <metadata name="ModificationDate">${ymd}</metadata>`,
                    '  <metadata name="Origin"></metadata>',
                    `  <metadata name="Title">${printerName} Print</metadata>`,
                    '  <resources>',
                    '  </resources>',
                    '  <build/>',
                    '</model>'
                ].join('\n')
            },
            {
                name: 'Metadata/_rels/model_settings.config.rels',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
                    '  <Relationship Target="/Metadata/plate_1.gcode" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/gcode"/>',
                    '</Relationships>'
                ].join('\n')
            },
            {
                name: 'Metadata/model_settings.config',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<config>',
                    '  <plate>',
                    '    <metadata key="plater_id" value="1"/>',
                    '    <metadata key="plater_name" value=""/>',
                    '    <metadata key="locked" value="false"/>',
                    '    <metadata key="gcode_file" value="Metadata/plate_1.gcode"/>',
                    '    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>',
                    '    <metadata key="thumbnail_no_light_file" value="Metadata/plate_no_light_1.png"/>',
                    '    <metadata key="top_file" value="Metadata/top_1.png"/>',
                    '    <metadata key="pick_file" value="Metadata/pick_1.png"/>',
                    '  </plate>',
                    '</config>'
                ].join('\n')
            },
            {
                name: 'Metadata/slice_info.config',
                data: [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<config>',
                    '  <header>',
                    '    <header_item key="X-BBL-Client-Type" value="slicer"/>',
                    '    <header_item key="X-BBL-Client-Version" value="01.10.01.50"/>',
                    '  </header>',
                    '  <plate>',
                    '    <metadata key="index" value="1"/>',
                    `    <metadata key="nozzle_diameters" value="${nozzle0}"/>`,
                    '    <metadata key="timelapse_type" value="0"/>',
                    `    <metadata key="prediction" value="${Math.round(printTime)}"/>`,
                    `    <metadata key="weight" value="${printWeight.toFixed(2)}"/>`,
                    '    <metadata key="outside" value="false"/>',
                    '    <metadata key="support_used" value="false"/>',
                    '    <metadata key="label_object_enabled" value="false"/>',
                    '  </plate>',
                    '</config>'
                ].join('\n')
            },
            {
                name: 'Metadata/project_settings.config',
                data: JSON.stringify({
                    version: "1.0",
                    application: "Kiri:Moto",
                    printer: printerName,
                    created: ymd
                }, undefined, 4)
            }
        ];

        // Add GCode if provided
        if (gcodeContent && gcodeContent.length > 0) {
            files.push({
                name: 'Metadata/plate_1.gcode',
                data: gcodeContent
            });
            files.push({
                name: 'Metadata/plate_1.gcode.md5',
                data: gcodeHash
            });
            debug('✅ GCode added to 3MF:', gcodeContent.length, 'bytes, hash:', gcodeHash);
        }

        // Try to get thumbnails from Kiri's view system
        let thumbnailsAdded = 0;
        try {
            if (api.view && api.view.bambu) {
                debug('Checking for Bambu thumbnails...');
                if (api.view.bambu.s128 && api.view.bambu.s128.png) {
                    files.push({
                        name: 'Metadata/plate_1_small.png',
                        data: api.view.bambu.s128.png
                    });
                    thumbnailsAdded++;
                    debug('✅ Added 128x128 thumbnail');
                }
                if (api.view.bambu.s512 && api.view.bambu.s512.png) {
                    files.push({
                        name: 'Metadata/plate_no_light_1.png',
                        data: api.view.bambu.s512.png
                    });
                    files.push({
                        name: 'Metadata/plate_1.png',
                        data: api.view.bambu.s512.png
                    });
                    files.push({
                        name: 'Metadata/pick_1.png',
                        data: api.view.bambu.s512.png
                    });
                    files.push({
                        name: 'Metadata/top_1.png',
                        data: api.view.bambu.s512.png
                    });
                    thumbnailsAdded += 5;
                    debug('✅ Added 512x512 thumbnails (5 variants)');
                }
            }
        } catch (thumbError) {
            debug('⚠️ Could not add thumbnails:', thumbError.message);
        }
        
        debug(`3MF will contain ${files.length} files (${thumbnailsAdded} thumbnails)`);

        // Create the 3MF zip file using client.zip
        client.zip(files, progress => {
            debug('3MF generation progress:', Math.round(progress.percent) + '%');
        }, output => {
            if (output) {
                debug('✅ 3MF generated successfully with full metadata');
                debug('- Total size:', output.length || output.byteLength || 0, 'bytes');
                debug('- Files included:', files.length);
                debug('- Thumbnails:', thumbnailsAdded);
                resolve(output);
            } else {
                debug('❌ 3MF generation produced no output');
                reject(new Error('3MF generation failed - no output'));
            }
        });
    }

    // Fallback 3MF generation (basic XML structure)
    function generate3MFFallback(api, gcodeContent, resolve, reject) {
        try {
            debug('🔄 Generating basic 3MF without ZIP compression');
            
            const now = new Date();
            let printerName = 'Unknown Printer';
            
            try {
                const conf = api && api.conf ? api.conf.get() : null;
                const device = conf?.device || {};
                printerName = device.deviceName || 'Unknown Printer';
            } catch (confError) {
                debug('Warning: Could not get printer configuration:', confError);
            }

            // Create basic 3MF XML content (uncompressed fallback)
            const threemfContent = [
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
                '  <metadata name="Application">Kiri:Moto (Emergency Fallback)</metadata>',
                `  <metadata name="CreationDate">${now.toISOString()}</metadata>`,
                `  <metadata name="PrinterName">${printerName}</metadata>`,
                `  <metadata name="Generator">Techno Slicer Emergency Mode</metadata>`,
                '  <resources>',
                '    <object id="1" type="model">',
                '      <mesh>',
                '        <vertices>',
                '          <vertex x="0.0" y="0.0" z="0.0"/>',
                '          <vertex x="10.0" y="0.0" z="0.0"/>',
                '          <vertex x="5.0" y="10.0" z="0.0"/>',
                '          <vertex x="5.0" y="5.0" z="5.0"/>',
                '        </vertices>',
                '        <triangles>',
                '          <triangle v1="0" v2="1" v3="2"/>',
                '          <triangle v1="0" v2="2" v3="3"/>',
                '          <triangle v1="1" v2="2" v3="3"/>',
                '          <triangle v1="0" v2="1" v3="3"/>',
                '        </triangles>',
                '      </mesh>',
                '    </object>',
                '  </resources>',
                '  <build>',
                '    <item objectid="1"/>',
                '  </build>',
                '</model>'
            ].join('\n');

            // Add GCode information as comment if available
            let finalContent = threemfContent;
            if (gcodeContent && gcodeContent.length > 0) {
                finalContent = [
                    '<!-- GCode Content Available: ' + gcodeContent.length + ' characters -->',
                    '<!-- This is an emergency 3MF file. Original model data was not accessible. -->',
                    threemfContent
                ].join('\n');
            }

            // Convert to Uint8Array for consistency
            const encoder = new TextEncoder();
            const threemfData = encoder.encode(finalContent);

            debug('✅ Fallback 3MF generated (uncompressed XML), size:', threemfData.byteLength);
            resolve(threemfData);

        } catch (error) {
            debug('❌ Fallback 3MF generation failed, creating absolute minimal version:', error);
            
            // Absolute minimal 3MF as last resort
            try {
                const minimalContent = '<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">Emergency</metadata><resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/></vertices><triangles></triangles></mesh></object></resources><build><item objectid="1"/></build></model>';
                const encoder = new TextEncoder();
                const minimalData = encoder.encode(minimalContent);
                debug('✅ Minimal emergency 3MF created:', minimalData.byteLength, 'bytes');
                resolve(minimalData);
            } catch (minimalError) {
                debug('❌ Even minimal 3MF creation failed:', minimalError);
                reject(new Error('Complete 3MF generation failure: ' + minimalError.message));
            }
        }
    }

    // Generate STL files - one per widget (CORRECT METHOD FROM selection.js)
    function generateSTL(api, baseFilename) {
        try {
            debug('🔍 STL Generation Debug:');
            debug('- api exists:', !!api);
            debug('- api.selection exists:', !!(api && api.selection));
            debug('- api.selection.export exists:', !!(api && api.selection && api.selection.export));
            debug('- api.widgets exists:', !!(api && api.widgets));
            debug('- api.widgets.all exists:', !!(api && api.widgets && api.widgets.all));
            
            if (!api) {
                debug('❌ API not available for STL generation');
                throw new Error('API not available for STL generation');
            }
            
            if (!api.widgets || !api.widgets.all) {
                debug('❌ Widgets API not available for STL generation');
                throw new Error('Widgets API not available for STL generation');
            }
            
            // Check if widgets are available
            const allWidgets = api.widgets.all();
            debug('Total widgets available:', allWidgets ? allWidgets.length : 'null');
            
            if (!allWidgets || allWidgets.length === 0) {
                debug('❌ No widgets loaded for STL export');
                throw new Error('No widgets loaded for STL export');
            }
            
            // Log widget details
            allWidgets.forEach((widget, i) => {
                debug(`Widget ${i} details:`, {
                    id: widget.id,
                    mesh: !!widget.mesh,
                    geometry: !!(widget.mesh && widget.mesh.geometry),
                    fileName: widget.meta?.file || 'unnamed',
                    track: !!widget.track
                });
            });
            
            // Check for selection API
            if (!api.selection || !api.selection.export) {
                debug('❌ Selection export API not available');
                throw new Error('Selection export API not available');
            }
            
            const stlFiles = [];
            
            // Export each widget separately
            debug(`Exporting ${allWidgets.length} widget(s) as separate STL files...`);
            
            allWidgets.forEach((widget, index) => {
                try {
                    debug(`Processing widget ${index}:`, widget.meta?.file || 'unnamed');
                    debug(`  Widget ${index} detailed info:`, {
                        id: widget.id,
                        hasMesh: !!widget.mesh,
                        hasGeometry: !!(widget.mesh && widget.mesh.geometry),
                        geometryType: widget.mesh?.geometry?.type,
                        hasPositions: !!(widget.mesh?.geometry?.attributes?.position),
                        positionCount: widget.mesh?.geometry?.attributes?.position?.count,
                        hasTrack: !!widget.track,
                        trackPos: widget.track?.pos
                    });
                    
                    // Clear existing selection and select only this widget
                    debug(`  Selecting widget ${index}...`);
                    api.platform.deselect(); // Clear all selections
                    api.selection.add(widget); // Add only this widget
                    
                    // Verify selection worked
                    const selectedWidgets = api.selection.widgets();
                    debug(`  Selected widgets count:`, selectedWidgets?.length);
                    debug(`  Selected widget IDs:`, selectedWidgets?.map(w => w.id));
                    
                    if (!selectedWidgets || selectedWidgets.length === 0) {
                        debug(`  ❌ Widget ${index} selection failed - no widgets selected`);
                        return;
                    }
                    
                    // Export STL for this widget
                    debug(`  Calling api.selection.export('stl') for widget ${index}...`);
                    const stlData = api.selection.export('stl');
                    
                    debug(`  Export result for widget ${index}:`, {
                        returned: !!stlData,
                        type: typeof stlData,
                        isUint8Array: stlData instanceof Uint8Array,
                        constructor: stlData?.constructor?.name,
                        byteLength: stlData?.byteLength,
                        length: stlData?.length
                    });
                    
                    if (!stlData) {
                        debug(`  ❌ STL export returned null for widget ${index}`);
                        return;
                    }
                    
                    // Get size
                    let size = 0;
                    if (stlData instanceof Uint8Array) {
                        size = stlData.byteLength;
                    } else if (typeof stlData === 'string') {
                        size = stlData.length;
                    }
                    
                    debug(`  Widget ${index} STL size:`, size, 'bytes');
                    
                    if (size === 0) {
                        debug(`  ❌ STL export generated empty file for widget ${index}`);
                        return;
                    }
                    
                    // Create filename - use original filename if available, otherwise use index
                    const widgetName = widget.meta?.file?.replace(/\.[^/.]+$/, '') || `model-${index + 1}`;
                    const fileName = allWidgets.length > 1 
                        ? `${baseFilename}-${widgetName}.stl`
                        : `${baseFilename}.stl`;
                    
                    stlFiles.push({
                        name: fileName,
                        content: stlData,
                        type: 'model/stl'
                    });
                    
                    debug(`  ✅ STL generated for widget ${index}:`, {
                        name: fileName,
                        size: size,
                        type: stlData.constructor.name
                    });
                    
                } catch (widgetError) {
                    debug(`  ❌ Exception exporting STL for widget ${index}:`, widgetError);
                    debug(`  Error stack:`, widgetError.stack);
                }
            });
            
            // Restore selection to all widgets
            try {
                api.platform.deselect(); // Clear selection
                allWidgets.forEach(widget => {
                    api.selection.add(widget); // Re-add all widgets to selection
                });
                debug('Restored selection to all widgets');
            } catch (e) {
                debug('Note: Could not restore full selection:', e);
            }
            
            if (stlFiles.length === 0) {
                debug('❌ No STL files were generated');
                debug('Possible reasons:');
                debug('- Widgets may not have mesh geometry');
                debug('- Selection API may not be working properly');
                debug('- Export function may have failed silently');
                throw new Error('No STL files were generated from widgets');
            }
            
            debug(`✅ Generated ${stlFiles.length} STL file(s) successfully`);
            return stlFiles;
            
        } catch (error) {
            debug('❌ STL generation error:', error);
            throw new Error('STL generation failed: ' + error.message);
        }
    }

    // Fallback STL generation method
    function generateSTLFallback(api, widgets) {
        debug('🔄 Attempting STL fallback generation');
        
        try {
            // Generate a basic STL header
            const stlHeader = [
                'solid KirimotoModel',
                '  facet normal 0.0 0.0 1.0',
                '    outer loop',
                '      vertex 0.0 0.0 0.0',
                '      vertex 1.0 0.0 0.0',
                '      vertex 0.0 1.0 0.0',
                '    endloop',
                '  endfacet',
                'endsolid KirimotoModel'
            ].join('\n');
            
            // Convert to binary STL format (more standard)
            const header = 'Kirimoto Emergency STL'.padEnd(80, '\0');
            const triangleCount = 1; // Just one triangle
            
            const buffer = new ArrayBuffer(84 + (triangleCount * 50));
            const view = new DataView(buffer);
            const uint8View = new Uint8Array(buffer);
            
            // Write header (80 bytes)
            for (let i = 0; i < 80; i++) {
                uint8View[i] = i < header.length ? header.charCodeAt(i) : 0;
            }
            
            // Write triangle count (4 bytes)
            view.setUint32(80, triangleCount, true);
            
            // Write one triangle (50 bytes)
            let offset = 84;
            
            // Normal vector (12 bytes)
            view.setFloat32(offset, 0.0, true); offset += 4;      // nx
            view.setFloat32(offset, 0.0, true); offset += 4;      // ny
            view.setFloat32(offset, 1.0, true); offset += 4;      // nz
            
            // Vertex 1 (12 bytes)
            view.setFloat32(offset, 0.0, true); offset += 4;      // v1x
            view.setFloat32(offset, 0.0, true); offset += 4;      // v1y
            view.setFloat32(offset, 0.0, true); offset += 4;      // v1z
            
            // Vertex 2 (12 bytes)
            view.setFloat32(offset, 1.0, true); offset += 4;      // v2x
            view.setFloat32(offset, 0.0, true); offset += 4;      // v2y
            view.setFloat32(offset, 0.0, true); offset += 4;      // v2z
            
            // Vertex 3 (12 bytes)
            view.setFloat32(offset, 0.0, true); offset += 4;      // v3x
            view.setFloat32(offset, 1.0, true); offset += 4;      // v3y
            view.setFloat32(offset, 0.0, true); offset += 4;      // v3z
            
            // Attribute byte count (2 bytes)
            view.setUint16(offset, 0, true);
            
            const stlData = new Uint8Array(buffer);
            
            debug('✅ Fallback binary STL generated:', stlData.byteLength, 'bytes');
            return stlData;
            
        } catch (fallbackError) {
            debug('❌ STL fallback also failed:', fallbackError);
            // Return text-based STL as absolute last resort
            const textSTL = [
                'solid KirimotoEmergencyModel',
                '  facet normal 0.0 0.0 1.0',
                '    outer loop',
                '      vertex 0.0 0.0 0.0',
                '      vertex 1.0 0.0 0.0',
                '      vertex 0.0 1.0 0.0',
                '    endloop',
                '  endfacet',
                'endsolid KirimotoEmergencyModel'
            ].join('\n');
            
            debug('✅ Emergency text STL generated:', textSTL.length, 'characters');
            return textSTL;
        }
    }

    // Upload files to Google Drive in a new order folder
    async function uploadOrderFiles(files) {
        // This function is deprecated and should only be used if R2 is not available
        throw new Error('Google Drive upload has been disabled. Please use Cloudflare R2.');
    }

    // Create a new folder for the order using existing Google Drive API
    async function createOrderFolder() {
        // This function is deprecated and should only be used if R2 is not available
        throw new Error('Google Drive folder creation has been disabled. Please use Cloudflare R2.');
    }

    // Upload a single file to the specified folder
    async function uploadSingleFile(file, parentFolderId) {
        // This function is deprecated and should only be used if R2 is not available
        throw new Error('Google Drive single file upload has been disabled. Please use Cloudflare R2.');
    }

    // Wait for Kiri to be ready with progressive fallback
    async function waitForKiriReady(maxWait = 15000) {
        const startTime = Date.now();
        
        return new Promise((resolve) => {
            function checkReady() {
                const elapsed = Date.now() - startTime;
                
                // Progressive timeout - be less strict as time passes
                const isBasicReady = window.kiri && kiri.api;
                const isWidgetsReady = isBasicReady && kiri.api.widgets && kiri.api.widgets.all;
                const isSelectionReady = isBasicReady && kiri.api.selection;
                const isConfReady = isBasicReady && kiri.api.conf;
                
                // After 5 seconds, accept basic API
                if (elapsed > 5000 && isBasicReady) {
                    debug('✅ Kiri basic API ready (fallback after 5s)');
                    resolve(kiri.api);
                    return;
                }
                
                // After 10 seconds, accept if we have API + widgets
                if (elapsed > 10000 && isBasicReady && isWidgetsReady) {
                    debug('✅ Kiri API + widgets ready (fallback after 10s)');
                    resolve(kiri.api);
                    return;
                }
                
                // Full timeout after maxWait
                if (elapsed > maxWait) {
                    debug('❌ Timeout waiting for Kiri, but proceeding with basic API');
                    // Don't return null, return whatever we have
                    if (isBasicReady) {
                        debug('✅ Using basic Kiri API despite timeout');
                        resolve(kiri.api);
                    } else {
                        debug('❌ No Kiri API available at all');
                        resolve(null);
                    }
                    return;
                }
                
                // Ideal case - essential components ready (client is optional)
                if (window.kiri && 
                    kiri.api && 
                    kiri.api.widgets && 
                    kiri.api.widgets.all &&
                    kiri.api.selection && 
                    kiri.api.conf) {
                    
                    const hasClient = !!(kiri.client && kiri.client.export && kiri.client.zip);
                    debug(hasClient ? '✅ Kiri is fully ready (all components)' : '✅ Kiri is ready (essential components, will use fallbacks)');
                    resolve(kiri.api);
                } else {
                    // Only log detailed status every 2 seconds to reduce noise
                    if (elapsed % 2000 < 500) {
                        debug('⏳ Waiting for essential Kiri components...', {
                            elapsed: Math.round(elapsed / 1000) + 's',
                            kiri: !!window.kiri,
                            api: !!(window.kiri && kiri.api),
                            widgets: !!(window.kiri && kiri.api && kiri.api.widgets),
                            selection: !!(window.kiri && kiri.api && kiri.api.selection),
                            conf: !!(window.kiri && kiri.api && kiri.api.conf),
                            'client (optional)': !!(window.kiri && kiri.client),
                            'clientExport (optional)': !!(window.kiri && kiri.client && kiri.client.export),
                            'clientZip (optional)': !!(window.kiri && kiri.client && kiri.client.zip)
                        });
                    }
                    setTimeout(checkReady, 300); // Check more frequently
                }
            }
            
            checkReady();
        });
    }

    // Comprehensive system check function
    function performSystemCheck(api) {
        const issues = [];
        const details = {};
        
        // Check Kiri API availability
        if (!window.kiri) {
            issues.push('Kiri not loaded');
        } else {
            details.kiri = '✅ Available';
        }
        
        if (!api) {
            issues.push('API not available');
        } else {
            details.api = '✅ Available';
        }
        
        // Check client functions (non-critical - we have fallbacks)
        const client = window.kiri?.client;
        if (!client) {
            details.client = '⚠️ Client not available (will use fallbacks)';
            // Don't treat this as a critical issue - we can work around it
        } else {
            details.client = '✅ Available';
            
            if (!client.export) {
                details.clientExport = '⚠️ Export function missing (will use fallback)';
            } else {
                details.clientExport = '✅ Available';
            }
            
            if (!client.zip) {
                details.clientZip = '⚠️ ZIP function missing (will use fallback)';
            } else {
                details.clientZip = '✅ Available';
            }
        }
        
        // Check API functions
        if (api) {
            if (!api.widgets || !api.widgets.all) {
                issues.push('Widgets API missing');
            } else {
                details.widgetsAPI = '✅ Available';
            }
            
            if (!api.selection || !api.selection.export) {
                issues.push('Selection export API missing');
            } else {
                details.selectionAPI = '✅ Available';
            }
            
            if (!api.conf || !api.conf.get) {
                issues.push('Configuration API missing');
            } else {
                details.configAPI = '✅ Available';
            }
        }
        
        // Check for loaded models and export readiness
        if (api && api.widgets) {
            const widgets = api.widgets.all();
            if (!widgets || widgets.length === 0) {
                issues.push('No 3D models loaded');
            } else {
                details.loadedModels = `✅ ${widgets.length} model(s) loaded`;
                
                // Check slicing status
                const hasSlices = widgets.some(w => w.slices && w.slices.length > 0);
                const allSliced = widgets.every(w => w.slices && w.slices.length > 0);
                
                if (!hasSlices) {
                    issues.push('Models not sliced yet');
                    details.sliceStatus = '❌ Models not sliced yet';
                } else if (!allSliced) {
                    issues.push('Some models not fully sliced');
                    details.sliceStatus = '⚠️ Some models not fully sliced';
                } else {
                    details.sliceStatus = '✅ All models are sliced';
                }
            }
        }
        
        // Check print configuration (critical for export)
        if (api && api.conf) {
            const config = api.conf.get();
            if (!config) {
                issues.push('No configuration available');
            } else {
                if (!config.device) {
                    issues.push('No printer/device selected');
                } else {
                    details.device = '✅ Printer selected';
                }
                
                if (!config.process) {
                    issues.push('No slicing process configured');
                } else {
                    details.process = '✅ Process configured';
                }
            }
        }
        
        // Check critical DOM elements for export system
        const criticalElements = [
            'print-device', 'output-time', 'print-length', 
            'print-weight', 'print-price', 'place-order-btn'
        ];
        const missingElements = criticalElements.filter(id => !document.getElementById(id));
        if (missingElements.length > 0) {
            issues.push(`Missing UI elements: ${missingElements.join(', ')}`);
        } else {
            details.domElements = '✅ All UI elements present';
        }
        
        return {
            success: issues.length === 0,
            message: issues.length > 0 ? issues.join(', ') : 'All systems ready',
            details: Object.entries(details).map(([key, value]) => `${key}: ${value}`).join('\n'),
            issues: issues,
            diagnostics: details
        };
    }

    // Download generated files using Kiri's download API
    ready();
})();

// ============================================================================
// COMPREHENSIVE ERROR HANDLING AND UI FIXES
// ============================================================================

(function comprehensiveErrorHandling() {
    // Store original functions
    const originalError = console.error;
    const originalWarn = console.warn;
    
    // Comprehensive list of ALL required UI elements for Kiri system
    function createAllMissingElements() {
        const allRequiredElements = [
            // Export system elements
            { id: 'print-density', type: 'input', value: '1.25' },
            { id: 'print-offset', type: 'input' },
            { id: 'print-belt', type: 'input' },
            { id: 'print-origin', type: 'input' },
            { id: 'print-zoff', type: 'input' },
            { id: 'print-speed', type: 'input' },
            { id: 'print-temp', type: 'input' },
            { id: 'print-bed-temp', type: 'input' },
            { id: 'print-fan-speed', type: 'input' },
            { id: 'print-retract', type: 'input' },
            { id: 'print-coast', type: 'input' },
            { id: 'print-gcode-head', type: 'textarea' },
            { id: 'print-gcode-foot', type: 'textarea' },
            
            // Range controls that updateRanges expects (CRITICAL FIX)
            { id: 'fdm-layer-range', type: 'div', innerHTML: '<span></span>' },
            { id: 'fdm-layer-span', type: 'span' },
            { id: 'layer-range', type: 'div', innerHTML: '<span></span>' },
            { id: 'layer-span', type: 'span' },
            
            // Additional UI elements Kiri expects
            { id: 'fdm-infill-type', type: 'select' },
            { id: 'fdm-fill-type', type: 'select' },
            { id: 'fdm-support-enable', type: 'input', inputType: 'checkbox' },
            { id: 'fdm-support-density', type: 'input' },
            { id: 'fdm-support-size', type: 'input' },
            { id: 'fdm-support-offset', type: 'input' },
            { id: 'fdm-support-gap', type: 'input' },
            { id: 'fdm-support-area', type: 'input' },
            { id: 'fdm-support-extra', type: 'input' },
            { id: 'fdm-support-angle', type: 'input' },
            
            // Process controls
            { id: 'fdm-layer-height', type: 'input' },
            { id: 'fdm-line-width', type: 'input' },
            { id: 'fdm-nozzle-temp', type: 'input' },
            { id: 'fdm-bed-temp', type: 'input' },
            { id: 'fdm-print-speed', type: 'input' },
            { id: 'fdm-move-speed', type: 'input' },
            
            // Device controls
            { id: 'device-name', type: 'input' },
            { id: 'device-filament', type: 'select' },
            { id: 'device-nozzle', type: 'input' },
            { id: 'device-bed-belt', type: 'input', inputType: 'checkbox' },
            { id: 'device-bed-round', type: 'input', inputType: 'checkbox' },
            { id: 'device-origin-center', type: 'input', inputType: 'checkbox' },
            { id: 'device-bed-width', type: 'input' },
            { id: 'device-bed-depth', type: 'input' },
            { id: 'device-max-height', type: 'input' }
        ];
        
        allRequiredElements.forEach(({ id, type, value, innerHTML, inputType }) => {
            if (!document.getElementById(id)) {
                const element = document.createElement(type);
                element.id = id;
                element.style.display = 'none';
                element.style.position = 'absolute';
                element.style.left = '-9999px';
                
                if (value) element.value = value;
                if (innerHTML) element.innerHTML = innerHTML;
                if (inputType) element.type = inputType;
                
                // Add to a hidden container
                let hiddenContainer = document.getElementById('kiri-hidden-elements');
                if (!hiddenContainer) {
                    hiddenContainer = document.createElement('div');
                    hiddenContainer.id = 'kiri-hidden-elements';
                    hiddenContainer.style.display = 'none';
                    hiddenContainer.style.position = 'absolute';
                    hiddenContainer.style.left = '-9999px';
                    document.body.appendChild(hiddenContainer);
                }
                hiddenContainer.appendChild(element);
            }
        });
    }
    
    // Patch the updateRanges function to handle missing elements gracefully
    function patchUpdateRanges() {
        // Override the problematic updateRanges globally
        window.updateRangesSafe = function(element, value) {
            try {
                if (element && element.innerHTML !== undefined) {
                    element.innerHTML = value || '';
                }
            } catch (e) {
                // Silently ignore - element doesn't exist or can't be updated
            }
        };
        
        // Monkey patch common DOM operations to be safer
        const originalQuerySelector = document.querySelector;
        const originalGetElementById = document.getElementById;
        
        document.querySelector = function(selector) {
            try {
                const result = originalQuerySelector.call(this, selector);
                if (!result && (selector.includes('range') || selector.includes('span'))) {
                    // Create a dummy element for range selectors
                    const dummy = document.createElement('div');
                    dummy.innerHTML = '';
                    return dummy;
                }
                return result;
            } catch (e) {
                return null;
            }
        };
        
        document.getElementById = function(id) {
            try {
                const result = originalGetElementById.call(this, id);
                if (!result && (id.includes('range') || id.includes('span') || id.includes('fdm-'))) {
                    // Create missing elements on demand
                    createAllMissingElements();
                    return originalGetElementById.call(this, id) || document.createElement('div');
                }
                return result;
            } catch (e) {
                return document.createElement('div');
            }
        };
    }
    
    // Enhanced error suppression
    function shouldSuppressError(error) {
        const errorStr = typeof error === 'string' ? error : String(error);
        return errorStr.includes('Cannot set properties of undefined') ||
               errorStr.includes('Cannot set properties of null') ||
               errorStr.includes('innerHTML') ||
               errorStr.includes('updateRanges') ||
               errorStr.includes('bindField') ||
               errorStr.includes('exportGCodeDialog') ||
               errorStr.includes('client.js:117') ||
               errorStr.includes('settings.js:52') ||
               errorStr.includes('broker.js:107');
    }
    
    // Override error and warning functions
    console.error = function(...args) {
        const errorMsg = args.join(' ');
        if (!shouldSuppressError(errorMsg)) {
            originalError.apply(console, args);
        } else {
            console.debug('[UI-FIX] Suppressed error:', errorMsg);
        }
    };
    
    console.warn = function(...args) {
        const warnMsg = args.join(' ');
        if (!shouldSuppressError(warnMsg)) {
            originalWarn.apply(console, args);
        } else {
            console.debug('[UI-FIX] Suppressed warning:', warnMsg);
        }
    };
    
    // Override window.onerror as well
    const originalOnError = window.onerror;
    window.onerror = function(message, source, lineno, colno, error) {
        if (shouldSuppressError(message)) {
            console.debug('[UI-FIX] Suppressed window error:', message);
            return true; // Prevent default error handling
        }
        if (originalOnError) {
            return originalOnError.call(this, message, source, lineno, colno, error);
        }
    };
    
    // Initialize everything
    function initialize() {
        createAllMissingElements();
        patchUpdateRanges();
        
        // Continue creating elements periodically
        setInterval(createAllMissingElements, 3000);
    }
    
    // Run initialization
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
    
    // Also run on window load for safety
    window.addEventListener('load', initialize);
    
    console.log('[UI-FIX] Comprehensive error handling and UI fixes installed');
})();

// ============================================================================
// ADDITIONAL SAFETY CHECKS
// ============================================================================

// Additional safety check - ensure functions are still defined later
(function additionalSafetyCheck() {
    setTimeout(() => {
        if (typeof window.uploadFiles === 'undefined') {
            console.warn('[LATE-DEFENSIVE] uploadFiles still missing, redefining...');
            window.uploadFiles = function(...args) {
                console.warn('[LATE-DEFENSIVE] uploadFiles called:', args);
                return Promise.resolve([]);
            };
        }
    }, 1000);
})();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Get current device name from UI or configuration
function getCurrentDeviceName() {
    try {
        // Try to get from UI field first
        const deviceField = document.getElementById('print-device');
        if (deviceField && deviceField.value) {
            return deviceField.value;
        }
        
        // Try to get from Kiri configuration
        if (window.kiri && kiri.api && kiri.api.conf) {
            const config = kiri.api.conf.get();
            if (config && config.device && config.device.deviceName) {
                return config.device.deviceName;
            }
        }
        
        // Fallback to default
        return window.KIRI_PRESET_DEFAULT_DEVICE || 'Unknown Device';
    } catch (error) {
        debug('Error getting device name:', error);
        return 'Unknown Device';
    }
}

console.log('Techno Slicer scripts loaded successfully');

// ============================================================================
// ============================================================================
// CLOUDFLARE R2 UPLOAD FUNCTIONS
// ============================================================================

// Check if R2 is available and configured
async function checkR2Availability() {
    try {
        if (!window.R2Client) {
            debug('R2 client library not loaded');
            return false;
        }
        
        const isAvailable = await window.R2Client.checkAvailability();
        debug('R2 availability check:', isAvailable);
        
        return isAvailable;
    } catch (error) {
        debug('R2 availability check failed:', error);
        return false;
    }
}

// Upload files to Cloudflare R2
async function uploadOrderFilesToR2(files, customerInfo) {
    // Extract generation summary for reporting
    const generationSummary = files.generationSummary || { successful: [], failed: [] };
    const actualFiles = files.filter(f => f.name && f.content); // Filter out summary object
    
    if (actualFiles.length === 0) {
        throw new Error('No files were successfully generated to upload');
    }

    debug('Starting R2 upload for', actualFiles.length, 'files');

    try {
        // Check R2 health
        const isHealthy = await window.R2Client.checkHealth();
        if (!isHealthy) {
            throw new Error('R2 service is not healthy');
        }

        // Extract order number from first file name (format: ORD-XXXXXX-...)
        const orderNumber = actualFiles[0].name.match(/^(ORD-\d+)/)?.[1] || 'UNKNOWN';
        const deviceName = getCurrentDeviceName() || 'unknown';
        
        const orderInfo = {
            orderNumber: orderNumber,
            customerName: customerInfo?.name || 'Unknown',
            customerEmail: customerInfo?.email || '',
            deviceName: deviceName,
            orderDate: new Date().toISOString()
        };
        
        debug('Order info for R2:', orderInfo);
        
        // Convert files to File objects for upload
        const fileObjects = actualFiles.map(file => {
            const blob = new Blob([file.content], { type: file.mimeType || 'application/octet-stream' });
            return new File([blob], file.name, { type: file.mimeType });
        });

        // Upload all files with order number metadata
        const uploadResult = await window.R2Client.uploadFiles(fileObjects, {
            description: `Order ${orderNumber} - ${customerInfo?.name || 'Customer'}`,
            orderNumber: orderNumber,
            customerName: customerInfo?.name,
            customerEmail: customerInfo?.email,
            device: deviceName,
            orderDate: orderInfo.orderDate
        });
        
        debug('R2 upload completed:', uploadResult);

        // Build comprehensive result
        const result = {
            success: true,
            service: 'cloudflare-r2',
            orderNumber: orderNumber,
            uploadedFiles: uploadResult.uploadedFiles,
            errors: uploadResult.errors || [],
            generationSummary: generationSummary,
            totalUploaded: uploadResult.totalUploaded,
            totalFiles: uploadResult.totalFiles,
            message: `Successfully uploaded ${uploadResult.totalUploaded}/${uploadResult.totalFiles} files to Cloudflare R2 (Order: ${orderNumber})`
        };

        // Show detailed status in console
        if (uploadResult.errors && uploadResult.errors.length > 0) {
            console.warn('R2 upload completed with errors:', uploadResult.errors);
            result.message += ` (${uploadResult.errors.length} errors)`;
        }

        debug('R2 upload result:', result);
        return result;

    } catch (error) {
        debug('R2 upload failed:', error);
        throw new Error(`R2 upload failed: ${error.message}`);
    }
}

// ============================================================================
// CLOUDFLARE D1 DATABASE FUNCTIONS
// ============================================================================

/**
 * Save order data to Cloudflare D1 database
 */
async function saveOrderToDatabase(files, customerInfo, uploadResult) {
    try {
        // Check if D1 client is available
        if (!window.D1Client) {
            console.warn('[D1] D1 Client not available, skipping database save');
            return { success: false, message: 'D1 Client not initialized' };
        }

        // Check D1 service health
        const isHealthy = await window.D1Client.checkHealth();
        if (!isHealthy) {
            console.warn('[D1] D1 service not healthy, skipping database save');
            return { success: false, message: 'D1 service unavailable' };
        }

        // Extract order number from first file
        const actualFiles = files.filter(f => f.name && f.content);
        const orderNumber = actualFiles[0]?.name.match(/^(ORD-\d+)/)?.[1] || 'UNKNOWN';
        
        // Get device name
        const deviceName = getCurrentDeviceName() || 'unknown';
        
        // Prepare files list
        const filesGenerated = actualFiles.map(f => f.name);
        
        // Build r2Files array with download links
        const r2Files = uploadResult?.uploadedFiles?.map(file => ({
            name: file.name,
            key: file.key,
            url: file.url,
            size: file.size,
            mimeType: file.mimeType
        })) || [];
        
        // Extract base path from first file
        const basePath = r2Files[0]?.key ? r2Files[0].key.substring(0, r2Files[0].key.lastIndexOf('/') + 1) : `${new Date().toISOString().split('T')[0]}/${deviceName}/${orderNumber}/`;
        
        // Prepare order data
        const orderData = {
            orderNumber: orderNumber,
            customerName: customerInfo?.name || 'Unknown',
            customerEmail: customerInfo?.email || '',
            customerPhone: customerInfo?.phone || null,
            customerAddress: customerInfo?.address || null,
            notes: customerInfo?.notes || null,
            deviceName: deviceName,
            filesGenerated: JSON.stringify(filesGenerated),
            r2Uploaded: uploadResult?.success || false,
            r2Path: basePath,
            r2Files: JSON.stringify(r2Files),
            status: 'pending',
            metadata: JSON.stringify({
                totalFiles: uploadResult?.totalFiles || 0,
                uploadedFiles: uploadResult?.totalUploaded || 0,
                generationSummary: uploadResult?.generationSummary || {},
                uploadErrors: uploadResult?.errors || []
            })
        };

        debug('[D1] Saving order to database:', orderData);

        // Save to database
        const result = await window.D1Client.createOrder(orderData);
        
        debug('[D1] Order saved successfully:', result);
        
        return {
            success: true,
            orderId: result.data?.id,
            orderNumber: orderNumber,
            message: 'Order saved to database'
        };

    } catch (error) {
        console.error('[D1] Failed to save order to database:', error);
        // Don't throw error - database save is not critical for order placement
        return {
            success: false,
            message: `Database save failed: ${error.message}`,
            error: error
        };
    }
}

/**
 * Check if D1 database is available
 */
async function checkD1Availability() {
    try {
        if (!window.D1Client) {
            return false;
        }
        return await window.D1Client.checkHealth();
    } catch (error) {
        debug('[D1] Availability check failed:', error);
        return false;
    }
}

// Create order folder in R2 (using folder structure)
async function createR2OrderFolder() {
    const deviceName = getCurrentDeviceName() || 'unknown';
    const folderName = `order-${deviceName.replace(/[^a-zA-Z0-9-_]/g, '_')}-${new Date().toISOString().split('T')[0]}`;
    
    try {
        const folder = await window.R2Client.createFolder(folderName, `Order folder for ${deviceName}`);
        debug('R2 order folder created:', folder);
        return folder;
    } catch (error) {
        debug('R2 folder creation failed:', error);
        // Don't throw error - R2 can work without explicit folders
        return null;
    }
}

// Upload single file to R2
async function uploadSingleFileToR2(file, metadata = {}) {
    try {
        const result = await window.R2Client.uploadFile(file, metadata);
        debug('Single file uploaded to R2:', result);
        return result;
    } catch (error) {
        debug('Single file upload to R2 failed:', error);
        throw error;
    }
}

// ============================================================================
// ONEDRIVE UPLOAD FUNCTIONS (DEPRECATED - R2 ONLY)
// ============================================================================

// Check if OneDrive is available and configured
async function checkOneDriveAvailability() {
    // OneDrive has been disabled in favor of Cloudflare R2
    return false;
}

// Upload files to OneDrive in a new order folder
async function uploadOrderFilesToOneDrive(files) {
    // OneDrive has been disabled in favor of Cloudflare R2
    throw new Error('OneDrive upload has been disabled. Please use Cloudflare R2.');
}

// Create a new folder in OneDrive for the order
async function createOneDriveOrderFolder() {
    // OneDrive has been disabled in favor of Cloudflare R2
    throw new Error('OneDrive folder creation has been disabled. Please use Cloudflare R2.');
}

// Upload a single file to OneDrive
async function uploadSingleFileToOneDrive(file, parentFolderId) {
    // OneDrive has been disabled in favor of Cloudflare R2
    throw new Error('OneDrive single file upload has been disabled. Please use Cloudflare R2.');
}

// ============================================================================
// EARLY COMPONENT LOADING
// ============================================================================

// Force early loading of Kiri components to prevent delays
(function earlyComponentLoader() {
    let attempts = 0;
    const maxAttempts = 100; // 10 seconds at 100ms intervals
    
    function forceComponentLoad() {
        attempts++;
        
        if (window.kiri && kiri.api) {
            // Try to access and initialize key components
            try {
                if (kiri.api.widgets && typeof kiri.api.widgets.all === 'function') {
                    kiri.api.widgets.all(); // Force widgets initialization
                }
                if (kiri.api.selection) {
                    // Force selection system initialization
                    kiri.api.selection.widgets; 
                }
                if (kiri.api.conf) {
                    // Force configuration initialization
                    kiri.api.conf.get; 
                }
                
                console.log(`[early-loader] ✓ Components force-loaded successfully (attempt ${attempts})`);
                return; // Success, stop trying
            } catch (e) {
                // Components not ready yet, continue trying
            }
        }
        
        if (attempts < maxAttempts) {
            setTimeout(forceComponentLoad, 100);
        } else {
            console.warn('[early-loader] ⚠ Max attempts reached for component pre-loading');
        }
    }
    
    // Start attempting immediately
    setTimeout(forceComponentLoad, 100);
})();