// Test script to verify frontend API endpoint is working
const fetch = require('node-fetch');

async function testFrontendAPI() {
    try {
        console.log('🔍 Testing Frontend API Endpoint...\n');
        
        const baseURL = 'http://localhost:5000';
        
        // Test 1: Check if backend is running
        console.log('📋 Test 1: Checking backend connectivity...');
        try {
            const healthResponse = await fetch(`${baseURL}/health`);
            if (healthResponse.ok) {
                console.log('✅ Backend is running and accessible');
            } else {
                console.log('⚠️ Backend responded but with status:', healthResponse.status);
            }
        } catch (error) {
            console.log('❌ Backend is not accessible:', error.message);
            console.log('💡 Make sure the backend server is running on port 5000');
            return;
        }
        
        // Test 2: Test products API endpoint
        console.log('\n📋 Test 2: Testing products API endpoint...');
        try {
            const productsResponse = await fetch(`${baseURL}/api/products`);
            
            if (productsResponse.ok) {
                const data = await productsResponse.json();
                console.log('✅ Products API responded successfully');
                console.log(`📊 Response structure:`, {
                    success: data.success,
                    productsCount: data.products ? data.products.length : 'No products array',
                    hasProducts: !!data.products
                });
                
                if (data.products && data.products.length > 0) {
                    const sampleProduct = data.products[0];
                    console.log('\n📋 Sample product structure:');
                    console.log(`   - ID: ${sampleProduct.id}`);
                    console.log(`   - Name: ${sampleProduct.name}`);
                    console.log(`   - Price: ${sampleProduct.price}`);
                    console.log(`   - Has Discount: ${sampleProduct.hasDiscount}`);
                    
                    if (sampleProduct.hasDiscount && sampleProduct.discountInfo) {
                        console.log(`   - Discount Info:`, {
                            type: sampleProduct.discountInfo.discountType,
                            value: sampleProduct.discountInfo.discountValue,
                            discountedPrice: sampleProduct.discountInfo.discountedPrice,
                            discountAmount: sampleProduct.discountInfo.discountAmount
                        });
                    } else {
                        console.log(`   - No discount info`);
                    }
                    
                    // Check for products with discounts
                    const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
                    console.log(`\n🎯 Products with discounts: ${productsWithDiscounts.length} out of ${data.products.length}`);
                    
                    if (productsWithDiscounts.length > 0) {
                        console.log('\n📋 Products with discounts:');
                        productsWithDiscounts.forEach((product, index) => {
                            console.log(`${index + 1}. ${product.name} (ID: ${product.id})`);
                            console.log(`   - Original Price: ₱${product.price}`);
                            console.log(`   - Discounted Price: ₱${product.discountInfo.discountedPrice}`);
                            console.log(`   - Discount Type: ${product.discountInfo.discountType}`);
                            console.log(`   - Discount Value: ${product.discountInfo.discountValue}`);
                            console.log('');
                        });
                    }
                } else {
                    console.log('❌ No products returned from API');
                }
                
            } else {
                console.log('❌ Products API failed with status:', productsResponse.status);
                const errorText = await productsResponse.text();
                console.log('Error response:', errorText);
            }
            
        } catch (error) {
            console.log('❌ Error testing products API:', error.message);
        }
        
        // Test 3: Test specific product endpoint
        console.log('\n📋 Test 3: Testing specific product endpoint...');
        try {
            const productResponse = await fetch(`${baseURL}/api/products/1`);
            
            if (productResponse.ok) {
                const data = await productResponse.json();
                console.log('✅ Single product API responded successfully');
                console.log(`📊 Response structure:`, {
                    success: data.success,
                    hasProduct: !!data.product
                });
                
                if (data.product) {
                    console.log('\n📋 Product details:');
                    console.log(`   - ID: ${data.product.id}`);
                    console.log(`   - Name: ${data.product.name}`);
                    console.log(`   - Price: ${data.product.price}`);
                    console.log(`   - Has Discount: ${data.product.hasDiscount}`);
                    
                    if (data.product.hasDiscount && data.product.discountInfo) {
                        console.log(`   - Discount Info:`, {
                            type: data.product.discountInfo.discountType,
                            value: data.product.discountInfo.discountValue,
                            discountedPrice: data.product.discountInfo.discountedPrice
                        });
                    }
                }
            } else {
                console.log('❌ Single product API failed with status:', productResponse.status);
            }
            
        } catch (error) {
            console.log('❌ Error testing single product API:', error.message);
        }
        
        console.log('\n✅ API testing completed!');
        
    } catch (error) {
        console.error('❌ Error during testing:', error);
    }
}

// Run the test
testFrontendAPI(); 