/**
 * Techno Slicer Custom Scripts
 * Custom functionality for the Techno Slicer application including:
 * - Preset configuration and device management
 * - Order system functionality  
 * - Export hook enhancements
 * - Dark mode and UI customizations
 */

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
                        const set = kiri.api.conf.get();
                        set.devices = set.devices || {};
                        if (!set.devices[window.KIRI_PRESET_DEFAULT_DEVICE]) {
                            set.devices[window.KIRI_PRESET_DEFAULT_DEVICE] = { mode: 'FDM' };
                            kiri.api.conf.save();
                        }
                        kiri.api.devices.select(window.KIRI_PRESET_DEFAULT_DEVICE);
                    }
                    return;
                }
            } catch (e) {}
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
            const name = select.value;
            // Track preset for order system
            window.lastAppliedPreset = name;
            if (apply) {
                try { 
                    apply(name); 
                } catch (e) { 
                    console.warn('applyFDMPreset failed', e); 
                }
            } else {
                console.warn('no applyFDMPreset found; preset UI loaded but applier not available');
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
        () => (window.kiri && window.FDM_PRESETS),
        install
    );
})();

// ============================================================================
// ORDER SYSTEM FUNCTIONALITY
// ============================================================================

(function orderHook() {
    function debug(msg) { 
        try { 
            console.debug('[order-hook]', msg); 
        } catch (e) {} 
    }
    
    function ready() {
        if (!(window.kiri && kiri.api)) {
            return setTimeout(ready, 120);
        }

        const orderBtn = document.getElementById('act-order');
        if (!orderBtn) return debug('order button not found');

        // Guard to avoid double wrapping
        if (orderBtn.__orderHookApplied) return;
        orderBtn.__orderHookApplied = true;

        // Add pointer cursor
        orderBtn.style.cursor = 'pointer';

        orderBtn.onclick = function (ev) {
            try {
                debug('Order button clicked');

                // Check if slice has been generated
                const api = kiri.api;
                const hasOutput = api.var && api.var.last && api.var.last.bytes > 0;

                if (!hasOutput) {
                    if (api.show && api.show.alert) {
                        api.show.alert('Please slice the model first (preview) before placing an order', 5);
                    }
                    return;
                }

                // Populate order dialog with current data
                populateOrderDialog();

                // Show order modal
                if (api.modal && api.modal.show) {
                    api.modal.show('order');
                }

            } catch (err) {
                debug('Order button error:', err);
            }
        };

        debug('Order button hook installed');
    }

    function populateOrderDialog() {
        try {
            const api = kiri.api;
            const settings = api.conf.get();
            const widgets = api.widgets.all();

            // Get filename from first widget
            const filename = widgets.length > 0 && widgets[0].meta ? widgets[0].meta.file : 'model';
            document.getElementById('order-filename').value = filename || 'untitled';

            // Get device name
            const deviceName = settings.device ? settings.device.deviceName : 'Unknown';
            document.getElementById('order-device').value = deviceName;

            // Get print info (these would normally come from slicing results)
            document.getElementById('order-time').value = '00:00:00';
            document.getElementById('order-length').value = '0';
            document.getElementById('order-weight').value = '0';
            document.getElementById('order-price').value = '0';

            // Initialize cost calculation
            updateOrderCosts();

        } catch (err) {
            debug('Error populating order dialog:', err);
        }
    }

    function updateOrderCosts() {
        try {
            const printCost = parseFloat(document.getElementById('order-price').value) || 0;

            // Calculate delivery cost
            const deliverySelect = document.getElementById('delivery-option');
            let deliveryCost = 0;
            if (deliverySelect.value === 'delivery') deliveryCost = 50;
            else if (deliverySelect.value === 'express') deliveryCost = 100;

            // Calculate urgency cost
            const urgencySelect = document.getElementById('urgency-level');
            let urgencyCost = 0;
            if (urgencySelect.value === 'urgent') urgencyCost = 100;
            else if (urgencySelect.value === 'express') urgencyCost = 200;

            // Update summary
            document.getElementById('summary-print-cost').textContent = '৳' + printCost.toFixed(0);
            document.getElementById('summary-delivery-cost').textContent = '৳' + deliveryCost.toFixed(0);
            document.getElementById('summary-urgency-cost').textContent = '৳' + urgencyCost.toFixed(0);

            const totalCost = printCost + deliveryCost + urgencyCost;
            document.getElementById('summary-total-cost').textContent = '৳' + totalCost.toFixed(0);

        } catch (err) {
            debug('Error updating order costs:', err);
        }
    }

    // Setup event listeners when DOM is ready
    function setupEventListeners() {
        const deliverySelect = document.getElementById('delivery-option');
        const urgencySelect = document.getElementById('urgency-level');
        const orderCancel = document.getElementById('order-cancel');
        const orderPreview = document.getElementById('order-preview');
        const orderSubmit = document.getElementById('order-submit');

        if (deliverySelect) deliverySelect.onchange = updateOrderCosts;
        if (urgencySelect) urgencySelect.onchange = updateOrderCosts;

        if (orderCancel) {
            orderCancel.onclick = function () {
                if (kiri.api && kiri.api.modal) {
                    kiri.api.modal.hide();
                }
            };
        }

        if (orderPreview) {
            orderPreview.onclick = function () {
                debug('Preview order clicked - functionality not implemented yet');
                alert('Order preview functionality will be implemented soon!');
            };
        }

        if (orderSubmit) {
            orderSubmit.onclick = function () {
                debug('Submit order clicked - functionality not implemented yet');

                // Basic validation
                const name = document.getElementById('customer-name').value.trim();
                const phone = document.getElementById('customer-phone').value.trim();

                if (!name || !phone) {
                    alert('Please fill in your name and phone number.');
                    return;
                }

                alert('Order submission functionality will be implemented soon!\\n\\nOrder details:\\n- Customer: ' + name + '\\n- Phone: ' + phone);
            };
        }

        debug('Order event listeners setup complete');
    }

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupEventListeners);
    } else {
        setupEventListeners();
    }

    ready();
})();

// ============================================================================
// EXPORT HOOK ENHANCEMENTS
// ============================================================================

(function exportHook() {
    function debug(msg) { 
        try { 
            console.debug('[export-hook]', msg); 
        } catch (e) {} 
    }
    
    function ready() {
        if (!(window.kiri && kiri.api && kiri.api.ui && kiri.api.ui.func && kiri.api.ui.func.export)) {
            return setTimeout(ready, 120);
        }
        
        const btn = kiri.api.ui.func.export; // #act-export span element
        if (!btn) return debug('export button not found');
        
        // guard to avoid double wrapping
        if (btn.__exportHookApplied) return;
        btn.__exportHookApplied = true;
        
        // Add pointer cursor
        btn.style.cursor = 'pointer';
        
        // Original internal activation path sometimes relies on function export() call chain
        // We'll preserve any existing onclick while ensuring modal fallback.
        const prior = btn.onclick;
        btn.onclick = function (ev) {
            try {
                // if slice hasn't been generated, guide user
                const api = kiri.api;
                const hasOutput = api.var && api.var.last && api.var.last.bytes > 0;
                if (prior) prior.call(this, ev);
                
                // try to locate internal export trigger (like api.function.export) if that's different
                if (!hasOutput && api.function && api.function.preview) {
                    api.show && api.show.alert && api.show.alert('slice first (preview) before export', 5);
                }
                
                // Force show modal if not already visible and structures exist
                if (api.modal && api.modal.show) {
                    // detect if modal already contains xany content; just call show
                    api.modal.show('xany');
                }
            } catch (err) {
                debug(err);
                if (kiri.api && kiri.api.modal) kiri.api.modal.show('xany');
            }
        };
        
        debug('export hook installed');
    }
    
    ready();
})();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Make updateOrderCosts globally available for use in HTML event handlers
window.updateOrderCosts = function() {
    try {
        const printCost = parseFloat(document.getElementById('order-price').value) || 0;

        // Calculate delivery cost
        const deliverySelect = document.getElementById('delivery-option');
        let deliveryCost = 0;
        if (deliverySelect && deliverySelect.value === 'delivery') deliveryCost = 50;
        else if (deliverySelect && deliverySelect.value === 'express') deliveryCost = 100;

        // Calculate urgency cost
        const urgencySelect = document.getElementById('urgency-level');
        let urgencyCost = 0;
        if (urgencySelect && urgencySelect.value === 'urgent') urgencyCost = 100;
        else if (urgencySelect && urgencySelect.value === 'express') urgencyCost = 200;

        // Update summary
        const summaryPrintCost = document.getElementById('summary-print-cost');
        const summaryDeliveryCost = document.getElementById('summary-delivery-cost');
        const summaryUrgencyCost = document.getElementById('summary-urgency-cost');
        const summaryTotalCost = document.getElementById('summary-total-cost');

        if (summaryPrintCost) summaryPrintCost.textContent = '৳' + printCost.toFixed(0);
        if (summaryDeliveryCost) summaryDeliveryCost.textContent = '৳' + deliveryCost.toFixed(0);
        if (summaryUrgencyCost) summaryUrgencyCost.textContent = '৳' + urgencyCost.toFixed(0);

        const totalCost = printCost + deliveryCost + urgencyCost;
        if (summaryTotalCost) summaryTotalCost.textContent = '৳' + totalCost.toFixed(0);

    } catch (err) {
        console.debug('Error updating order costs:', err);
    }
};

console.log('Techno Slicer scripts loaded successfully');