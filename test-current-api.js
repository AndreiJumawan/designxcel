// Simple test to check current frontend API response
const fetch = require('node-fetch');

async function testCurrentAPI() {
    try {
        console.log('🔍 Testing Current Frontend API...\n');
        
        const response = await fetch('http://localhost:5000/api/products');
        const data = await response.json();
        
        if (data.success && data.products && data.products.length > 0) {
            console.log(`✅ API responded with ${data.products.length} products`);
            
            // Check the first product for all fields
            const product = data.products[0];
            console.log('\n📋 First product all fields:');
            console.log(JSON.stringify(product, null, 2));
            
            // Check for discount-related fields
            const discountFields = Object.keys(product).filter(key => 
                key.toLowerCase().includes('discount') || 
                key.toLowerCase().includes('discounted')
            );
            
            if (discountFields.length > 0) {
                console.log('\n🎯 Found discount-related fields:');
                discountFields.forEach(field => {
                    console.log(`   - ${field}: ${product[field]}`);
                });
            } else {
                console.log('\n❌ No discount-related fields found');
            }
            
            // Check if the product has the expected structure
            const expectedFields = ['id', 'name', 'price', 'hasDiscount', 'discountInfo'];
            const missingFields = expectedFields.filter(field => !(field in product));
            
            if (missingFields.length > 0) {
                console.log('\n❌ Missing expected fields:');
                missingFields.forEach(field => console.log(`   - ${field}`));
            } else {
                console.log('\n✅ All expected fields are present');
            }
            
            // Check if any products have discounts
            const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
            console.log(`\n🎯 Products with hasDiscount=true: ${productsWithDiscounts.length}`);
            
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
            }
            
        } else {
            console.log('❌ API response format error:', data);
        }
        
    } catch (error) {
        console.error('❌ Error testing API:', error.message);
    }
}

testCurrentAPI(); 