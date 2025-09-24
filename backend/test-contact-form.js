// Test script for contact form API
const fetch = require('node-fetch');

async function testContactForm() {
    const testData = {
        name: 'Test User',
        email: 'test@example.com',
        message: 'This is a test message from the contact form.'
    };

    try {
        console.log('Testing contact form API...');
        console.log('Sending data:', testData);

        const response = await fetch('http://localhost:5000/api/contact', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testData),
        });

        const result = await response.json();
        
        console.log('Response status:', response.status);
        console.log('Response data:', result);

        if (result.success) {
            console.log('✅ Contact form API test passed!');
        } else {
            console.log('❌ Contact form API test failed:', result.message);
        }
    } catch (error) {
        console.error('❌ Error testing contact form API:', error.message);
    }
}

// Run the test
testContactForm();
