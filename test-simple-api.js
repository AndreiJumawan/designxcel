// Simple test to check if the products API is working
// Run this in the browser console

console.log('Testing basic products API...');

async function testBasicProductsAPI() {
    try {
        console.log('1. Testing /api/products endpoint...');
        const response = await fetch('/api/products');
        console.log('Response status:', response.status);
        console.log('Response ok:', response.ok);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Response data:', data);
            
            if (data.success && data.products) {
                console.log('✅ SUCCESS: Products API is working!');
                console.log('Total products returned:', data.products.length);
                
                if (data.products.length > 0) {
                    console.log('First product sample:', data.products[0]);
                }
            } else {
                console.log('❌ FAILED: API response structure is incorrect');
                console.log('Expected: { success: true, products: [...] }');
                console.log('Got:', data);
            }
        } else {
            console.log('❌ FAILED: HTTP error', response.status, response.statusText);
        }
    } catch (error) {
        console.log('❌ ERROR:', error);
    }
}

async function testBasicProductsTest() {
    try {
        console.log('1a. Testing /api/products/test endpoint...');
        const response = await fetch('/api/products/test');
        console.log('Test endpoint response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Test endpoint response:', data);
            
            if (data.success) {
                console.log('✅ SUCCESS: Basic products test endpoint working!');
                console.log('Products count in database:', data.count);
                if (data.sample) {
                    console.log('Sample product:', data.sample);
                }
            } else {
                console.log('❌ FAILED: Test endpoint returned error');
            }
        } else {
            console.log('❌ FAILED: Test endpoint HTTP error', response.status);
        }
    } catch (error) {
        console.log('❌ TEST ENDPOINT ERROR:', error);
    }
}

async function testSearchAPI() {
    try {
        console.log('\n2. Testing /api/products/search endpoint...');
        const response = await fetch('/api/products/search?q=desk');
        console.log('Response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Search response:', data);
            
            if (data.success && data.products) {
                console.log('✅ SUCCESS: Search API is working!');
                console.log('Search results:', data.products.length);
            } else {
                console.log('❌ FAILED: Search API response structure is incorrect');
            }
        } else {
            console.log('❌ FAILED: Search API HTTP error', response.status);
        }
    } catch (error) {
        console.log('❌ SEARCH API ERROR:', error);
    }
}

async function testBackendHealth() {
    try {
        console.log('\n3. Testing backend health...');
        const response = await fetch('http://localhost:5000/api/products');
        console.log('Backend response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Backend is responding with:', data);
        } else {
            console.log('❌ Backend is not responding correctly');
        }
    } catch (error) {
        console.log('❌ Cannot connect to backend:', error.message);
    }
}

// Run all tests
async function runAllTests() {
    console.log('🚀 Starting API tests...\n');
    
    await testBasicProductsTest();
    await testBasicProductsAPI();
    await testSearchAPI();
    await testBackendHealth();
    
    console.log('\n✅ All tests completed!');
}

// Run tests
runAllTests();

// Export for manual testing
window.testBasicAPI = runAllTests; 