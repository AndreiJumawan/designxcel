// Browser Console Debug Test
// Copy and paste this into your browser's console on the frontend page

console.log('🔍 Starting Frontend Discount Debug...');

// Test 1: Check if the API call is working
async function testApiCall() {
    try {
        console.log('📋 Testing API call...');
        const response = await fetch('http://localhost:5000/api/products');
        const data = await response.json();
        
        console.log('✅ API Response:', data);
        
        if (data.success && data.products) {
            console.log(`📊 Total products: ${data.products.length}`);
            
            // Check for featured products
            const featured = data.products.filter(p => p.featured);
            console.log(`⭐ Featured products: ${featured.length}`);
            
            // Check for products with discounts
            const withDiscounts = data.products.filter(p => p.hasDiscount);
            console.log(`🎯 Products with discounts: ${withDiscounts.length}`);
            
            // Check for featured products with discounts
            const featuredWithDiscounts = data.products.filter(p => p.featured && p.hasDiscount);
            console.log(`🎯⭐ Featured products with discounts: ${featuredWithDiscounts.length}`);
            
            if (featuredWithDiscounts.length > 0) {
                console.log('\n🎯 Featured products with discounts:');
                featuredWithDiscounts.forEach(product => {
                    console.log(`- ${product.name}:`);
                    console.log(`  Original: ₱${product.price}`);
                    console.log(`  Discounted: ₱${product.discountedPrice}`);
                    console.log(`  Discount Info:`, product.discountInfo);
                });
            }
            
            // Show first few products for debugging
            console.log('\n📊 First 3 products:');
            data.products.slice(0, 3).forEach((product, index) => {
                console.log(`${index + 1}. ${product.name}:`);
                console.log(`   Featured: ${product.featured}`);
                console.log(`   Has Discount: ${product.hasDiscount}`);
                console.log(`   Price: ₱${product.price}`);
                console.log(`   Discounted Price: ₱${product.discountedPrice}`);
            });
        }
        
    } catch (error) {
        console.error('❌ API call failed:', error);
    }
}

// Test 2: Check if React components are receiving the right data
function checkReactState() {
    console.log('\n📋 Checking React component state...');
    
    // Try to find the Home component or any product cards
    const productCards = document.querySelectorAll('.product-card');
    console.log(`📊 Found ${productCards.length} product cards on page`);
    
    if (productCards.length > 0) {
        console.log('📊 First product card HTML:');
        console.log(productCards[0].outerHTML);
    }
    
    // Check for any price elements
    const priceElements = document.querySelectorAll('[class*="price"]');
    console.log(`📊 Found ${priceElements.length} price-related elements`);
    
    priceElements.forEach((el, index) => {
        if (index < 5) { // Show first 5
            console.log(`Price element ${index + 1}:`, el.textContent, el.className);
        }
    });
}

// Test 3: Check for any JavaScript errors
function checkForErrors() {
    console.log('\n📋 Checking for JavaScript errors...');
    
    // Override console.error to catch errors
    const originalError = console.error;
    console.error = function(...args) {
        console.log('🚨 JavaScript Error detected:', ...args);
        originalError.apply(console, args);
    };
    
    console.log('✅ Error monitoring enabled');
}

// Run all tests
async function runAllTests() {
    await testApiCall();
    checkReactState();
    checkForErrors();
    
    console.log('\n✅ Debug tests completed!');
    console.log('\n📝 Next steps:');
    console.log('1. Check if the API is returning discount data');
    console.log('2. Verify products are marked as featured');
    console.log('3. Check if React components are receiving the data');
    console.log('4. Look for any JavaScript errors in the console');
}

// Start the debug
runAllTests();
