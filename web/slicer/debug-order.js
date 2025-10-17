// Comprehensive Modal System Debug
console.log('=== MODAL DEBUG STARTED ===');

function analyzeModalSystem() {
    console.log('\n=== MODAL SYSTEM ANALYSIS ===');
    
    // Find all modal-like elements
    const allModals = document.querySelectorAll('[id*="mod"]');
    console.log(`Found ${allModals.length} modal elements:`);
    allModals.forEach(modal => {
        console.log(`- ${modal.id}: "${modal.className}"`);
    });
    
    // Check specific modals we're interested in
    const targetModals = ['mod-x-orderform', 'mod-x-order', 'mod-x-any', 'mod-don8'];
    targetModals.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            console.log(`\n${id}:`, {
                exists: true,
                classes: element.className,
                display: window.getComputedStyle(element).display,
                hasContent: element.innerHTML.length > 100
            });
        } else {
            console.log(`\n${id}: NOT FOUND`);
        }
    });
    
    // Check API availability
    console.log('\n=== API ANALYSIS ===');
    const apis = {
        'window.kiri': window.kiri,
        'window.api': window.api,
        'window.kiri?.api': window.kiri?.api,
        'window.kiri?.api?.modal': window.kiri?.api?.modal,
        'window.api?.modal': window.api?.modal
    };
    
    Object.entries(apis).forEach(([path, value]) => {
        console.log(`${path}: ${typeof value} ${value ? '✓' : '✗'}`);
    });
}

function testModalCalls() {
    console.log('\n=== TESTING MODAL CALLS ===');
    
    const testModals = ['xorderform', 'xorder', 'xany', 'don8'];
    
    testModals.forEach((modalName, index) => {
        setTimeout(() => {
            console.log(`\nTesting modal: ${modalName}`);
            
            try {
                // Try different API paths
                if (window.kiri?.api?.modal?.show) {
                    console.log(`Calling kiri.api.modal.show('${modalName}')`);
                    window.kiri.api.modal.show(modalName);
                } else if (window.api?.modal?.show) {
                    console.log(`Calling api.modal.show('${modalName}')`);
                    window.api.modal.show(modalName);
                } else {
                    console.log('No modal API found');
                    return;
                }
                
                // Check what actually became visible
                setTimeout(() => {
                    const modalContainer = document.getElementById('modal');
                    if (modalContainer) {
                        const containerDisplay = window.getComputedStyle(modalContainer).display;
                        console.log(`Modal container display: ${containerDisplay}`);
                        
                        // Check which modal is actually showing
                        const visibleModals = Array.from(document.querySelectorAll('.mdialog')).filter(el => {
                            const style = window.getComputedStyle(el);
                            return style.display !== 'none' && style.visibility !== 'hidden';
                        });
                        
                        console.log(`Visible modals after show('${modalName}'):`);
                        visibleModals.forEach(modal => {
                            console.log(`- ${modal.id}: display=${window.getComputedStyle(modal).display}`);
                        });
                        
                        // Check modal content
                        if (visibleModals.length > 0) {
                            const firstVisible = visibleModals[0];
                            const content = firstVisible.innerHTML.substring(0, 200);
                            console.log(`Content preview: ${content}...`);
                        }
                    }
                    
                    // Hide modal for next test
                    if (window.kiri?.api?.modal?.hide) {
                        window.kiri.api.modal.hide();
                    } else if (window.api?.modal?.hide) {
                        window.api.modal.hide();
                    }
                }, 1500);
                
            } catch (error) {
                console.error(`Error testing ${modalName}:`, error);
            }
            
        }, index * 4000);
    });
}

// Run analysis when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(analyzeModalSystem, 1000);
        setTimeout(testModalCalls, 3000);
    });
} else {
    setTimeout(analyzeModalSystem, 1000);
    setTimeout(testModalCalls, 3000);
}

// Make functions globally available
window.debugModalSystem = analyzeModalSystem;
window.testModalCalls = testModalCalls;