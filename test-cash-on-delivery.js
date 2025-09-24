// Test script for Cash on Delivery functionality
// Run this in the browser console on the frontend

console.log('Testing Cash on Delivery functionality...');

// Test 1: Check if the Cash on Delivery endpoint is working
async function testCashOnDeliveryAPI() {
    try {
        console.log('1. Testing /api/orders/cash-on-delivery endpoint...');
        
        const testOrder = {
            items: [
                {
                    productId: 1,
                    name: 'Test Product',
                    quantity: 1,
                    price: 100.00
                }
            ],
            email: 'andreijumaw@gmail.com',
            totalAmount: 100.00,
            paymentMethod: 'Cash on Delivery'
        };
        
        const response = await fetch('http://localhost:5000/api/orders/cash-on-delivery', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testOrder)
        });
        
        console.log('Response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log(' SUCCESS: Cash on Delivery API is working!');
            console.log('Response data:', data);
            
            if (data.success) {
                console.log('Order ID:', data.orderId);
                console.log('Total Amount:', data.totalAmount);
                console.log('Payment Method:', data.paymentMethod);
            }
        } else {
            console.log(' FAILED: HTTP error', response.status, response.statusText);
            const errorData = await response.json();
            console.log('Error details:', errorData);
        }
    } catch (error) {
        console.log(' ERROR:', error);
    }
}

// Test 2: Check if the Payment page shows Cash on Delivery
function testPaymentPageUI() {
    console.log('\n2. Testing Payment page UI...');
    
    // Check if we're on the payment page
    if (window.location.pathname.includes('/payment')) {
        console.log(' On payment page');
        
        // Check if Cash on Delivery tab exists
        const cashOnDeliveryTab = document.querySelector('button[onclick*="cash_on_delivery"]') || 
                                 document.querySelector('button:contains("Cash on Delivery")');
        
        if (cashOnDeliveryTab) {
            console.log(' Cash on Delivery tab found');
        } else {
            console.log(' Cash on Delivery tab not found');
        }
        
        // Check if Credit & Debit Cards tab is gone
        const creditCardTab = document.querySelector('button:contains("Credit & Debit Cards")');
        if (!creditCardTab) {
            console.log(' Credit & Debit Cards tab removed');
        } else {
            console.log(' Credit & Debit Cards tab still exists');
        }
        
        // Check for confirmation button
        const confirmButton = document.querySelector('button:contains("Confirm Cash on Delivery Order")');
        if (confirmButton) {
            console.log(' Cash on Delivery confirmation button found');
        } else {
            console.log(' Cash on Delivery confirmation button not found');
        }
    } else {
        console.log(' Not on payment page. Navigate to /payment to test UI');
    }
}

// Test 3: Check if orders are saved with correct payment method
async function testOrderDatabase() {
    try {
        console.log('\n3. Testing order database...');
        
        const response = await fetch('http://localhost:5000/api/customer/orders');
        console.log('Orders API response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Orders response:', data);
            
            if (data.success && data.orders) {
                console.log(' Orders API working');
                console.log('Total orders:', data.orders.length);
                
                // Check for Cash on Delivery orders
                const codOrders = data.orders.filter(order => order.PaymentMethod === 'Cash on Delivery');
                console.log('Cash on Delivery orders:', codOrders.length);
                
                if (codOrders.length > 0) {
                    console.log(' Cash on Delivery orders found in database');
                    console.log('Sample COD order:', codOrders[0]);
                } else {
                    console.log(' No Cash on Delivery orders found yet');
                }
            }
        } else {
            console.log(' Orders API failed:', response.status);
        }
    } catch (error) {
        console.log(' Orders API error:', error);
    }
}

// Run all tests
async function runAllTests() {
    console.log(' Starting Cash on Delivery tests...\n');
    
    await testCashOnDeliveryAPI();
    testPaymentPageUI();
    await testOrderDatabase();
    
    console.log('\n All tests completed!');
}

// Run tests
runAllTests();

// Export for manual testing
window.testCashOnDelivery = runAllTests;
