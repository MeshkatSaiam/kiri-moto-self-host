// FDM Preset System
// Provides simplified high-level profile selection hiding granular controls.
// Activate with URL ?simplePresets=1 or window.KIRI_SIMPLE_PRESETS = true before init.

import { conf } from '../../core/conf.js';
import { api } from '../../core/api.js';

export const FDM_PRESETS = {
    "Fast Draft (0.3mm)": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.3,
        sliceShells: 2,
        sliceBottomLayers: 3,
        sliceTopLayers: 3,
        sliceFillSparse: 0.10,
        sliceFillType: "hex",
        outputTemp: 215,
        outputBedTemp: 60,
        outputFeedrate: 70,
        outputFinishrate: 70,
        outputSeekrate: 120,
        outputShellMult: 1.2,
        outputFillMult: 1.2,
        outputSparseMult: 1.2,
        firstLayerRate: 25,
        firstLayerFillRate: 30
    },
    "Standard Quality (0.2mm)": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 0.20,
        sliceFillType: "hex",
        outputTemp: 210,
        outputBedTemp: 60,
        outputFeedrate: 60,
        outputFinishrate: 50,
        outputSeekrate: 100,
        outputShellMult: 1.25,
        outputFillMult: 1.25,
        outputSparseMult: 1.25,
        firstLayerRate: 20,
        firstLayerFillRate: 25
    },
    "High Detail (0.12mm)": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.12,
        sliceShells: 4,
        sliceBottomLayers: 5,
        sliceTopLayers: 5,
        sliceFillSparse: 0.25,
        sliceFillType: "lines",
        outputTemp: 205,
        outputBedTemp: 60,
        outputFeedrate: 45,
        outputFinishrate: 40,
        outputSeekrate: 80,
        outputShellMult: 1.3,
        outputFillMult: 1.3,
        outputSparseMult: 1.3,
        firstLayerRate: 15,
        firstLayerFillRate: 20
    },
    "Extra Fine (0.08mm)": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.08,
        sliceShells: 4,
        sliceBottomLayers: 6,
        sliceTopLayers: 6,
        sliceFillSparse: 0.30,
        sliceFillType: "lines",
        outputTemp: 200,
        outputBedTemp: 60,
        outputFeedrate: 35,
        outputFinishrate: 30,
        outputSeekrate: 70,
        outputShellMult: 1.35,
        outputFillMult: 1.35,
        outputSparseMult: 1.35,
        firstLayerRate: 12,
        firstLayerFillRate: 15
    },
    "Strong (100% Infill)": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 1.0,
        sliceFillType: "hex",
        outputTemp: 215,
        outputBedTemp: 65,
        outputFeedrate: 50,
        outputFinishrate: 45,
        outputSeekrate: 90,
        outputShellMult: 1.3,
        outputFillMult: 1.3,
        outputSparseMult: 1.3,
        firstLayerRate: 20,
        firstLayerFillRate: 25
    },
    "Vase Mode": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 1,
        sliceBottomLayers: 3,
        sliceTopLayers: 0,
        sliceFillSparse: 0,
        sliceFillType: "hex",
        outputTemp: 210,
        outputBedTemp: 60,
        outputFeedrate: 55,
        outputFinishrate: 55,
        outputSeekrate: 100,
        outputShellMult: 1.2,
        firstLayerRate: 20,
        firstLayerFillRate: 25
    },
    "TPU Flexible": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 0.15,
        sliceFillType: "hex",
        outputTemp: 230,
        outputBedTemp: 50,
        outputFeedrate: 25,
        outputFinishrate: 20,
        outputSeekrate: 40,
        outputRetractDist: 0.5,
        outputRetractSpeed: 20,
        outputShellMult: 1.2,
        outputFillMult: 1.2,
        outputSparseMult: 1.2,
        firstLayerRate: 15,
        firstLayerFillRate: 18
    },
    "PETG Standard": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 0.20,
        sliceFillType: "hex",
        outputTemp: 235,
        outputBedTemp: 80,
        outputFeedrate: 55,
        outputFinishrate: 50,
        outputSeekrate: 100,
        outputRetractDist: 1.2,
        outputRetractSpeed: 35,
        outputShellMult: 1.25,
        outputFillMult: 1.25,
        outputSparseMult: 1.25,
        firstLayerRate: 18,
        firstLayerFillRate: 22
    },
    "ABS High Temp": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 5,
        sliceTopLayers: 5,
        sliceFillSparse: 0.20,
        sliceFillType: "hex",
        outputTemp: 245,
        outputBedTemp: 100,
        outputFeedrate: 60,
        outputFinishrate: 55,
        outputSeekrate: 110,
        outputShellMult: 1.25,
        outputFillMult: 1.25,
        outputSparseMult: 1.25,
        firstLayerRate: 20,
        firstLayerFillRate: 25,
        firstLayerBedTemp: 110
    },
    "Support Heavy": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.2,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 0.25,
        sliceFillType: "hex",
        sliceSupportEnable: true,
        sliceSupportDensity: 0.25,
        sliceSupportOffset: 1.0,
        sliceSupportGap: 1,
        sliceSupportSize: 6,
        sliceSupportArea: 0.5,
        sliceSupportSpan: 5,
        sliceSupportAngle: 45,
        outputTemp: 210,
        outputBedTemp: 60,
        outputFeedrate: 55,
        outputFinishrate: 50,
        outputSeekrate: 100
    },
    "Miniature Detail": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.1,
        sliceShells: 3,
        sliceBottomLayers: 4,
        sliceTopLayers: 4,
        sliceFillSparse: 0.15,
        sliceFillType: "lines",
        outputTemp: 205,
        outputBedTemp: 60,
        outputFeedrate: 40,
        outputFinishrate: 35,
        outputSeekrate: 75,
        outputShellMult: 1.3,
        outputFillMult: 1.3,
        outputSparseMult: 1.3,
        firstLayerRate: 15,
        firstLayerFillRate: 18,
        sliceDetectThin: "on"
    },
    "Prototype Fast": {
        deviceName: "Bambu.P1S",
        sliceHeight: 0.32,
        sliceShells: 2,
        sliceBottomLayers: 2,
        sliceTopLayers: 2,
        sliceFillSparse: 0.08,
        sliceFillType: "hex",
        outputTemp: 220,
        outputBedTemp: 60,
        outputFeedrate: 80,
        outputFinishrate: 75,
        outputSeekrate: 130,
        outputShellMult: 1.2,
        outputFillMult: 1.2,
        outputSparseMult: 1.2,
        firstLayerRate: 30,
        firstLayerFillRate: 35
    }
};

export function isSimplePresetMode() {
    return !!(self.window && self.window.KIRI_SIMPLE_PRESETS === true);
}

export function applyFDMPreset(name) {
    const over = FDM_PRESETS[name];
    if (!over) {
        console.warn('Unknown FDM preset:', name);
        return;
    }
    // Select device first (global map override, preset's deviceName, global default, or fallback)
    try {
        const mapDev = (self.window && window.KIRI_PRESET_DEVICE_MAP && window.KIRI_PRESET_DEVICE_MAP[name]);
        const dev = mapDev || over.deviceName || (self.window && window.KIRI_PRESET_DEFAULT_DEVICE) || 'Bambu.P1S';
        if (dev && api?.devices?.select) {
            console.log('Applying FDM preset, selecting device:', dev);
            const result = api.devices.select(dev);
            if (!result) {
                console.warn('Device selection failed for:', dev);
            } else {
                console.log('Successfully selected device:', dev);
            }
        }
    } catch (e) {
        console.warn('device select failed (continuing)', e);
    }

    // Re-fetch settings after device change so process defaults align with device
    const set = api.conf.get();
    const base = Object.clone(conf.defaults.fdm.p);
    // Avoid leaking non-process fields like deviceName into process
    const { deviceName: _dn, ...procOver } = over;
    Object.assign(base, procOver);
    base.processName = name;

    // Ensure preset stores exist
    set.process = base;
    set.sproc = set.sproc || { FDM: {} };
    set.sproc.FDM = set.sproc.FDM || {};
    set.sproc.FDM[name] = base;
    set.cproc = set.cproc || {};
    set.cproc.FDM = name;

    api.conf.save();
    api.event.emit('settings.load', set);
    api.conf.update_fields();
}

export function installFDMPresetSelector() {
    if (!isSimplePresetMode()) return;
    if (api.conf.get().mode !== 'FDM') return;
    // Try to locate existing static panel markup
    const existingPanel = document.getElementById('fdm-preset-panel');
    const panel = document.getElementById('panel-left');
    if (!panel) return;

    let select = document.getElementById('fdm-preset-select');
    if (existingPanel && select) {
        // Populate options if empty
        if (select.options.length === 0) {
            Object.keys(FDM_PRESETS).forEach(name => {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                select.appendChild(opt);
            });
        }
        if (!select.onchange) {
            select.onchange = () => applyFDMPreset(select.value);
        }
    } else {
        // Build dynamic panel if not statically provided
        // Clear existing children
        while (panel.firstChild) panel.removeChild(panel.firstChild);
        const panelWrap = document.createElement('div');
        panelWrap.id = 'fdm-preset-panel';
        panelWrap.className = 'preset-only f-col';
        const title = document.createElement('div');
        title.className = 'preset-title';
        title.textContent = 'Print Preset';
        const holder = document.createElement('div');
        holder.id = 'fdm-preset-holder';
        holder.className = 'f-row';
        select = document.createElement('select');
        select.id = 'fdm-preset-select';
        Object.keys(FDM_PRESETS).forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            select.appendChild(opt);
        });
        select.onchange = () => applyFDMPreset(select.value);
        holder.appendChild(select);
        panelWrap.appendChild(title);
        panelWrap.appendChild(holder);
        panel.appendChild(panelWrap);
    }

    // Apply or sync current selection
    const currentName = api.conf.get().process.processName;
    const first = Object.keys(FDM_PRESETS)[0];
    if (!FDM_PRESETS[currentName] && first) {
        select.value = first;
        applyFDMPreset(first);
    } else if (FDM_PRESETS[currentName]) {
        select.value = currentName;
    }
}

// Expose to global for non-module consumers (HTML bootstrap)
try {
    if (typeof window !== 'undefined') {
        // Make presets discoverable without import
        if (!window.FDM_PRESETS) window.FDM_PRESETS = FDM_PRESETS;
        // Provide a global applier fallback
        if (!window.applyFDMPreset) window.applyFDMPreset = applyFDMPreset;
        // Ensure api path hosts an applier for programmatic use
        try {
            window.kiri = window.kiri || {};
            window.kiri.api = window.kiri.api || api;
            window.kiri.api.fdm = window.kiri.api.fdm || {};
            if (!window.kiri.api.fdm.applyFDMPreset) {
                window.kiri.api.fdm.applyFDMPreset = applyFDMPreset;
            }
        } catch (e) { /* ignore */ }
        // Set a default device for presets when none specified
        if (!window.KIRI_PRESET_DEFAULT_DEVICE) window.KIRI_PRESET_DEFAULT_DEVICE = 'Bambu.P1S';
    }
} catch (e) {
    // ignore
}
