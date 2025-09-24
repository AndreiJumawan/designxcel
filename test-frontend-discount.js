// Simple test to check if frontend API returns discount information
const fetch = require('node-fetch');

async function testFrontendDiscountAPI() {
    try {
        console.log('🔍 Testing Frontend Discount API...\n');
        
        const response = await fetch('http://localhost:5000/api/products');
        const data = await response.json();
        
        if (data.success && data.products) {
            console.log(`✅ API responded with ${data.products.length} products`);
            
            // Check for products with discounts
            const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
            console.log(`🎯 Products with discounts: ${productsWithDiscounts.length}`);
            
            if (productsWithDiscounts.length > 0) {
                console.log('\n📋 Products with discounts:');
                productsWithDiscounts.forEach((product, index) => {
                    console.log(`${index + 1}. ${product.name} (ID: ${product.id})`);
                    console.log(`   - Original Price: ₱${product.price}`);
                    console.log(`   - Has Discount: ${product.hasDiscount}`);
                    if (product.discountInfo) {
                        console.log(`   - Discount Info:`, {
                            type: product.discountInfo.discountType,
                            value: product.discountInfo.discountValue,
                            discountedPrice: product.discountInfo.discountedPrice,
                            discountAmount: product.discountInfo.discountAmount
                        });
                    }
                    console.log('');
                });
            } else {
                console.log('❌ No products with discounts found');
                
                // Show sample product structure
                if (data.products.length > 0) {
                    const sampleProduct = data.products[0];
                    console.log('\n📋 Sample product structure:');
                    console.log(`   - ID: ${sampleProduct.id}`);
                    console.log(`   - Name: ${sampleProduct.name}`);
                    console.log(`   - Price: ${sampleProduct.price}`);
                    console.log(`   - Has Discount: ${sampleProduct.hasDiscount}`);
                    console.log(`   - Discount Info: ${sampleProduct.discountInfo ? 'Present' : 'Missing'}`);
                    console.log(`   - All fields:`, Object.keys(sampleProduct));
                }
            }
        } else {
            console.log('❌ API response format error:', data);
        }
        
    } catch (error) {
        console.error('❌ Error testing API:', error.message);
    }
}

testFrontendDiscountAPI(); 