/**
 * Test Order Modal Functionality
 * Run this in the browser console to test the order modal
 */

window.testOrderModal = function() {
    console.log('=== Testing Order Modal ===');
    
    // Check if modal elements exist
    const overlay = document.getElementById('order-modal-overlay');
    const modal = document.getElementById('order-modal');
    
    console.log('Modal overlay found:', !!overlay);
    console.log('Modal found:', !!modal);
    
    if (!overlay || !modal) {
        console.error('Modal elements not found!');
        return;
    }
    
    // Test showing modal
    console.log('Showing modal...');
    overlay.style.display = 'block';
    
    setTimeout(() => {
        console.log('Modal visible?', window.getComputedStyle(overlay).display === 'block');
        
        // Test hiding modal after 3 seconds
        setTimeout(() => {
            console.log('Hiding modal...');
            overlay.style.display = 'none';
        }, 3000);
    }, 500);
};

window.testOrderButton = function() {
    console.log('=== Testing Order Button ===');
    
    const orderBtn = document.getElementById('act-order');
    if (!orderBtn) {
        console.error('Order button not found!');
        return;
    }
    
    console.log('Order button found, simulating click...');
    orderBtn.click();
};

window.fillTestData = function() {
    console.log('=== Filling Test Data ===');
    
    // Fill customer information
    const nameField = document.getElementById('customer-name');
    const phoneField = document.getElementById('customer-phone');
    const emailField = document.getElementById('customer-email');
    
    if (nameField) nameField.value = 'Test Customer';
    if (phoneField) phoneField.value = '+8801234567890';
    if (emailField) emailField.value = 'test@example.com';
    
    console.log('Test data filled');
};

console.log('Order modal test functions loaded:');
console.log('- testOrderModal() - Test modal show/hide');
console.log('- testOrderButton() - Test order button click');
console.log('- fillTestData() - Fill test customer data');