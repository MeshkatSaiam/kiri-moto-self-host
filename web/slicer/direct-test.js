// Direct Modal Test
console.log('=== DIRECT MODAL TEST ===');

// Test function to manually check what happens
window.directModalTest = function() {
    console.log('Starting direct modal test...');
    
    // Check DOM structure
    const orderModal = document.getElementById('mod-x-ord');
    const exportModal = document.getElementById('mod-x-any');
    const donationModal = document.getElementById('mod-don8');
    
    console.log('Modal elements found:');
    console.log('- Order modal (mod-x-ord):', !!orderModal);
    console.log('- Export modal (mod-x-any):', !!exportModal);
    console.log('- Donation modal (mod-don8):', !!donationModal);
    
    if (orderModal) {
        console.log('Order modal content preview:', orderModal.innerHTML.substring(0, 200));
        console.log('Order modal classes:', orderModal.className);
    }
    
    // Test the API calls
    if (window.kiri && window.kiri.api && window.kiri.api.modal) {
        console.log('Testing API calls...');
        
        // Test 1: Call export modal (should work)
        console.log('Test 1: Calling export modal (xany)');
        window.kiri.api.modal.show('xany');
        
        setTimeout(() => {
            console.log('Current visible modal after xany:');
            const visible1 = document.querySelector('#modal .mdialog:not([style*="none"])');
            console.log('- Visible modal ID:', visible1 ? visible1.id : 'none');
            
            // Hide it
            window.kiri.api.modal.hide();
            
            setTimeout(() => {
                // Test 2: Call order modal (our test)
                console.log('Test 2: Calling order modal (xord)');
                window.kiri.api.modal.show('xord');
                
                setTimeout(() => {
                    console.log('Current visible modal after xord:');
                    const visible2 = document.querySelector('#modal .mdialog:not([style*="none"])');
                    console.log('- Visible modal ID:', visible2 ? visible2.id : 'none');
                    
                    if (visible2) {
                        const content = visible2.innerHTML;
                        const hasOrderContent = content.includes('order details') || content.includes('Test Device');
                        const hasDonationContent = content.includes('contribution') || content.includes('donate');
                        console.log('- Has order content:', hasOrderContent);
                        console.log('- Has donation content:', hasDonationContent);
                        
                        if (hasDonationContent) {
                            console.log('ERROR: Showing donation modal instead of order modal!');
                        } else if (hasOrderContent) {
                            console.log('SUCCESS: Order modal is showing correctly!');
                        } else {
                            console.log('UNKNOWN: Modal content is neither order nor donation');
                            console.log('Content preview:', content.substring(0, 300));
                        }
                    }
                }, 1000);
                
            }, 1000);
            
        }, 1000);
    }
};

// Auto-run test after page loads
setTimeout(() => {
    console.log('Auto-running direct modal test...');
    directModalTest();
}, 8000);

console.log('Direct test available: directModalTest()');