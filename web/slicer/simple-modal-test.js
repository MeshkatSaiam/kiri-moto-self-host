// Simple modal test script
console.log('Simple modal test script loaded');

// Wait for everything to load
setTimeout(() => {
    console.log('Testing modal system...');
    
    // Check if modals exist in DOM
    const exportModal = document.getElementById('mod-x-any');
    const orderModal = document.getElementById('mod-x-ord');
    console.log('Export modal exists:', !!exportModal);
    console.log('Order modal exists:', !!orderModal);
    
    // Test if we can call the export modal (which we know works)
    if (window.kiri && window.kiri.api && window.kiri.api.modal) {
        console.log('Kiri API found, testing both modals...');
        
        // Test export modal first
        setTimeout(() => {
            console.log('=== TESTING EXPORT MODAL ===');
            window.kiri.api.modal.show('xany');
            console.log('Called export modal (xany)');
            
            // Check which modal is visible
            setTimeout(() => {
                const visibleModal = document.querySelector('.mdialog:not([style*="none"])');
                console.log('Visible modal after xany call:', visibleModal ? visibleModal.id : 'none');
                
                // Hide and test order modal
                window.kiri.api.modal.hide();
                
                setTimeout(() => {
                    console.log('=== TESTING ORDER MODAL ===');
                    window.kiri.api.modal.show('xord');
                    console.log('Called order modal (xord)');
                    
                    // Check which modal is visible
                    setTimeout(() => {
                        const visibleModal2 = document.querySelector('.mdialog:not([style*="none"])');
                        console.log('Visible modal after xorderform call:', visibleModal2 ? visibleModal2.id : 'none');
                        
                        // Check modal content
                        if (visibleModal2) {
                            const hasTestDevice = visibleModal2.innerHTML.includes('Test Device');
                            const hasOrderDetails = visibleModal2.innerHTML.includes('order details');
                            console.log('Modal has test device:', hasTestDevice);
                            console.log('Modal has order details:', hasOrderDetails);
                        }
                        
                    }, 1000);
                    
                }, 1000);
                
            }, 1000);
            
        }, 3000);
    } else {
        console.log('Kiri API not found');
    }
}, 5000);

// Make test functions available globally
window.testExportModal = () => {
    if (window.kiri && window.kiri.api && window.kiri.api.modal) {
        window.kiri.api.modal.show('xany');
        console.log('Export modal called');
    }
};

window.testOrderModal = () => {
    if (window.kiri && window.kiri.api && window.kiri.api.modal) {
        window.kiri.api.modal.show('xord');
        console.log('Order modal called');
    }
};

console.log('Test functions available: testExportModal(), testOrderModal()');