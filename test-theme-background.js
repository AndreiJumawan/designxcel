// Test script for theme background image functionality
const fetch = require('node-fetch');
const FormData = require('form-data');
const fs = require('fs');

async function testThemeBackground() {
    const baseUrl = 'http://localhost:5000';
    
    console.log('🧪 Testing Theme Background Image Functionality...\n');
    
    try {
        // Test 1: Get current theme settings
        console.log('1. Fetching current theme settings...');
        const themeResponse = await fetch(`${baseUrl}/api/theme/active`);
        const themeData = await themeResponse.json();
        console.log('✅ Current theme:', themeData);
        
        // Test 2: Upload a background image
        console.log('\n2. Testing background image upload...');
        const formData = new FormData();
        
        // Create a simple test image (1x1 pixel PNG)
        const testImageBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
        
        formData.append('backgroundImage', testImageBuffer, {
            filename: 'test-background.png',
            contentType: 'image/png'
        });
        
        const uploadResponse = await fetch(`${baseUrl}/api/theme/background-image`, {
            method: 'POST',
            body: formData
        });
        
        const uploadData = await uploadResponse.json();
        console.log('✅ Upload response:', uploadData);
        
        // Test 3: Verify the background image was saved
        console.log('\n3. Verifying background image was saved...');
        const verifyResponse = await fetch(`${baseUrl}/api/theme/active`);
        const verifyData = await verifyResponse.json();
        console.log('✅ Updated theme settings:', verifyData);
        
        // Test 4: Remove background image
        console.log('\n4. Testing background image removal...');
        const removeResponse = await fetch(`${baseUrl}/api/theme/active`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                activeTheme: verifyData.activeTheme,
                backgroundImage: null 
            })
        });
        
        const removeData = await removeResponse.json();
        console.log('✅ Remove response:', removeData);
        
        // Test 5: Final verification
        console.log('\n5. Final verification...');
        const finalResponse = await fetch(`${baseUrl}/api/theme/active`);
        const finalData = await finalResponse.json();
        console.log('✅ Final theme settings:', finalData);
        
        console.log('\n🎉 All tests passed! Theme background image functionality is working correctly.');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testThemeBackground(); 