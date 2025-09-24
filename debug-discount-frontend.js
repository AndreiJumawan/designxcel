// Debug script to test discount functionality
// Run this with: node debug-discount-frontend.js

const fetch = require('node-fetch');

async function debugDiscountFrontend() {
    try {
        console.log('🔍 Debugging Discount Frontend Issue...\n');
        
        // Test 1: Check if backend API returns discount data
        console.log('📋 Test 1: Checking backend API response...');
        const response = await fetch('http://localhost:5000/api/products');
        
        if (!response.ok) {
            console.log('❌ Backend API not responding:', response.status, response.statusText);
            return;
        }
        
        const data = await response.json();
        console.log('✅ Backend API responded successfully');
        console.log('📊 Response structure:', {
            success: data.success,
            productsCount: data.products ? data.products.length : 0
        });
        
        // Test 2: Check if any products have discounts
        console.log('\n📋 Test 2: Checking for products with discounts...');
        if (data.products && data.products.length > 0) {
            const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
            console.log(`📊 Found ${productsWithDiscounts.length} products with discounts out of ${data.products.length} total products`);
            
            if (productsWithDiscounts.length > 0) {
                console.log('\n🎯 Products with discounts:');
                productsWithDiscounts.forEach((product, index) => {
                    console.log(`\n${index + 1}. ${product.name}`);
                    console.log(`   - Original Price: ₱${product.price}`);
                    console.log(`   - Discounted Price: ₱${product.discountedPrice}`);
                    console.log(`   - Discount Type: ${product.discountInfo?.discountType}`);
                    console.log(`   - Discount Value: ${product.discountInfo?.discountValue}`);
                    console.log(`   - Featured: ${product.featured}`);
                    console.log(`   - Has Discount: ${product.hasDiscount}`);
                    console.log(`   - Discount Info:`, product.discountInfo);
                });
            } else {
                console.log('❌ No products found with discounts');
            }
        } else {
            console.log('❌ No products returned from API');
        }
        
        // Test 3: Check featured products specifically
        console.log('\n📋 Test 3: Checking featured products...');
        if (data.products && data.products.length > 0) {
            const featuredProducts = data.products.filter(p => p.featured);
            console.log(`📊 Found ${featuredProducts.length} featured products`);
            
            if (featuredProducts.length > 0) {
                console.log('\n⭐ Featured products:');
                featuredProducts.forEach((product, index) => {
                    console.log(`\n${index + 1}. ${product.name}`);
                    console.log(`   - Price: ₱${product.price}`);
                    console.log(`   - Discounted Price: ₱${product.discountedPrice}`);
                    console.log(`   - Has Discount: ${product.hasDiscount}`);
                    console.log(`   - Discount Info:`, product.discountInfo);
                });
            }
        }
        
        // Test 4: Check specific product structure
        console.log('\n📋 Test 4: Checking product data structure...');
        if (data.products && data.products.length > 0) {
            const firstProduct = data.products[0];
            console.log('📊 First product structure:');
            console.log(JSON.stringify(firstProduct, null, 2));
        }
        
        // Test 5: Test frontend API endpoint directly
        console.log('\n📋 Test 5: Testing frontend API endpoint...');
        const frontendResponse = await fetch('http://localhost:5000/api/products');
        const frontendData = await frontendResponse.json();
        
        if (frontendData.success && frontendData.products) {
            const featuredWithDiscounts = frontendData.products.filter(p => p.featured && p.hasDiscount);
            console.log(`📊 Featured products with discounts: ${featuredWithDiscounts.length}`);
            
            if (featuredWithDiscounts.length > 0) {
                console.log('\n🎯 Featured products with discounts:');
                featuredWithDiscounts.forEach(product => {
                    console.log(`- ${product.name}: ₱${product.price} → ₱${product.discountedPrice}`);
                });
            }
        }
        
        console.log('\n✅ Debug completed!');
        console.log('\n📝 Summary:');
        console.log('- Check if backend API is returning discount data');
        console.log('- Verify products are marked as featured');
        console.log('- Confirm discount information is properly structured');
        console.log('- Check browser console for any JavaScript errors');
        
    } catch (error) {
        console.error('❌ Debug failed:', error.message);
    }
}

// Run the debug
debugDiscountFrontend().catch(console.error);
