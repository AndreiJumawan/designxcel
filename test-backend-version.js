// Test to check if backend is running updated code
const fetch = require('node-fetch');

async function testBackendVersion() {
    try {
        console.log('🔍 Testing Backend Version...\n');
        
        const response = await fetch('http://localhost:5000/api/products');
        const data = await response.json();
        
        if (data.success && data.products && data.products.length > 0) {
            console.log(`✅ API responded with ${data.products.length} products`);
            
            // Check if the response has the new discount fields
            const product = data.products[0];
            const hasDiscountField = 'hasDiscount' in product;
            const hasDiscountInfoField = 'discountInfo' in product;
            
            console.log('\n📋 Backend Version Check:');
            console.log(`   - hasDiscount field present: ${hasDiscountField}`);
            console.log(`   - discountInfo field present: ${hasDiscountInfoField}`);
            
            if (hasDiscountField && hasDiscountInfoField) {
                console.log('✅ Backend is running UPDATED code with discount support');
                
                // Check if any products actually have discounts
                const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
                console.log(`🎯 Products with hasDiscount=true: ${productsWithDiscounts.length}`);
                
                if (productsWithDiscounts.length > 0) {
                    console.log('\n📋 Products with discounts:');
                    productsWithDiscounts.forEach((p, index) => {
                        console.log(`${index + 1}. ${p.name} (ID: ${p.id})`);
                        console.log(`   - hasDiscount: ${p.hasDiscount}`);
                        console.log(`   - discountInfo: ${p.discountInfo ? 'Present' : 'Missing'}`);
                        if (p.discountInfo) {
                            console.log(`   - discountInfo fields: ${Object.keys(p.discountInfo).join(', ')}`);
                        }
                        console.log('');
                    });
                } else {
                    console.log('❌ No products have discounts (this might be correct if no discounts exist)');
                }
                
            } else {
                console.log('❌ Backend is running OLD code without discount support');
                console.log('💡 You need to restart the backend server to pick up the changes');
            }
            
        } else {
            console.log('❌ API response format error:', data);
        }
        
    } catch (error) {
        console.error('❌ Error testing API:', error.message);
    }
}

testBackendVersion(); 