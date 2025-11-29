/**
 * Quick Test Script for Order Modal Fix
 * Run this in browser console after loading the slicer
 */

console.log('=== ORDER MODAL FIX VERIFICATION ===\n');

// Check if modals exist
const orderModal = document.getElementById('mod-x-ord');
const exportModal = document.getElementById('mod-x-any');
const customerModal = document.getElementById('mod-order-details');
const placeOrderBtn = document.getElementById('place-order-btn');

console.log('1. Modal Elements Check:');
console.log('   ✓ Order Modal (mod-x-ord):', !!orderModal);
console.log('   ✓ Export Modal (mod-x-any):', !!exportModal);
console.log('   ✓ Customer Modal (mod-order-details):', !!customerModal);
console.log('   ✓ Place Order Button:', !!placeOrderBtn);

// Check if modals are properly separated
if (orderModal && exportModal) {
    const orderContent = orderModal.innerHTML;
    const hasOrderDetails = orderContent.includes('order details');
    const hasPlaceOrder = orderContent.includes('Place Order');
    const hasTimeEstimate = orderContent.includes('time estimate');
    const hasPrice = orderContent.includes('price');
    
    console.log('\n2. Order Modal Content:');
    console.log('   ✓ Has "order details" header:', hasOrderDetails);
    console.log('   ✓ Has "Place Order" button:', hasPlaceOrder);
    console.log('   ✓ Has time estimate field:', hasTimeEstimate);
    console.log('   ✓ Has price field:', hasPrice);
}

// Check modal registration in Kiri
console.log('\n3. Kiri API Check:');
if (window.kiri && kiri.api && kiri.api.modal) {
    console.log('   ✓ Kiri API available');
    console.log('   ✓ Modal system ready');
    
    // Check if xord is registered
    const modals = kiri.api.modal;
    console.log('   ✓ Available modals:', Object.keys(modals).join(', '));
} else {
    console.log('   ⚠ Kiri API not yet ready (this is normal on page load)');
}

// Test function to show order modal
window.testOrderModalFix = function() {
    console.log('\n=== TESTING ORDER MODAL ===');
    
    if (!window.kiri || !kiri.api || !kiri.api.modal) {
        console.error('❌ Kiri API not ready yet. Wait for page to fully load.');
        return;
    }
    
    try {
        console.log('Attempting to show order modal (xord)...');
        kiri.api.modal.show('xord');
        
        setTimeout(() => {
            const visibleModal = document.querySelector('.mdialog[style*="display: flex"], .mdialog[style*="display: block"]');
            if (visibleModal) {
                console.log('✅ Modal shown:', visibleModal.id);
                
                if (visibleModal.id === 'mod-x-ord') {
                    console.log('✅ SUCCESS! Order modal is showing correctly!');
                    console.log('   - Modal ID:', visibleModal.id);
                    console.log('   - Has Place Order button:', !!visibleModal.querySelector('#place-order-btn'));
                } else {
                    console.log('❌ WRONG MODAL! Expected mod-x-ord, got:', visibleModal.id);
                }
            } else {
                console.log('⚠ No modal visible');
            }
        }, 100);
        
    } catch (error) {
        console.error('❌ Error showing modal:', error);
    }
};

console.log('\n4. Test Functions Available:');
console.log('   Run: testOrderModalFix() - to test the order modal');
console.log('   Note: Load a 3D model first for full functionality');

console.log('\n=== VERIFICATION COMPLETE ===');
