// Test script for CMS discount functionality
// Run this with: node test-discount-cms.js

const fetch = require('node-fetch');

async function testDiscountCMS() {
    try {
        console.log('🔍 Testing CMS Discount Functionality...\n');
        
        // Test 1: Check if we can get products from admin API
        console.log('📋 Test 1: Getting products from admin API...');
        const productsResponse = await fetch('http://localhost:5000/api/admin/products');
        
        if (!productsResponse.ok) {
            console.log('❌ Admin API not responding:', productsResponse.status, productsResponse.statusText);
            return;
        }
        
        const productsData = await productsResponse.json();
        console.log('✅ Admin API responded successfully');
        console.log(`📊 Found ${productsData.products ? productsData.products.length : 0} products`);
        
        if (productsData.products && productsData.products.length > 0) {
            // Find a featured product to test with
            const featuredProduct = productsData.products.find(p => p.featured);
            
            if (featuredProduct) {
                console.log(`\n🎯 Testing with featured product: ${featuredProduct.name} (ID: ${featuredProduct.id})`);
                
                // Test 2: Check if product already has a discount
                console.log('\n📋 Test 2: Checking existing discount...');
                const discountResponse = await fetch(`http://localhost:5000/api/admin/products/${featuredProduct.id}/discount`);
                
                if (discountResponse.ok) {
                    const discountData = await discountResponse.json();
                    console.log('✅ Discount API responded successfully');
                    
                    if (discountData.success && discountData.discount) {
                        console.log('📊 Product already has a discount:');
                        console.log(`   - Type: ${discountData.discount.discountType}`);
                        console.log(`   - Value: ${discountData.discount.discountValue}`);
                        console.log(`   - Start Date: ${discountData.discount.startDate}`);
                        console.log(`   - End Date: ${discountData.discount.endDate}`);
                        console.log(`   - Active: ${discountData.discount.IsActive}`);
                    } else {
                        console.log('📊 Product has no active discount');
                        
                        // Test 3: Add a test discount
                        console.log('\n📋 Test 3: Adding test discount...');
                        const testDiscount = {
                            discountType: 'percentage',
                            discountValue: 20,
                            startDate: new Date().toISOString().slice(0, 16), // Today
                            endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16) // 30 days from now
                        };
                        
                        console.log('📊 Test discount data:', testDiscount);
                        
                        const addDiscountResponse = await fetch(`http://localhost:5000/api/admin/products/${featuredProduct.id}/discount`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify(testDiscount)
                        });
                        
                        if (addDiscountResponse.ok) {
                            const addResult = await addDiscountResponse.json();
                            console.log('✅ Discount added successfully:', addResult);
                        } else {
                            const errorData = await addDiscountResponse.json();
                            console.log('❌ Failed to add discount:', errorData);
                        }
                    }
                } else {
                    console.log('❌ Discount API not responding:', discountResponse.status, discountResponse.statusText);
                }
                
                // Test 4: Check frontend API to see if discount appears
                console.log('\n📋 Test 4: Checking frontend API...');
                const frontendResponse = await fetch('http://localhost:5000/api/products');
                
                if (frontendResponse.ok) {
                    const frontendData = await frontendResponse.json();
                    if (frontendData.success && frontendData.products) {
                        const productInFrontend = frontendData.products.find(p => p.id === featuredProduct.id);
                        
                        if (productInFrontend) {
                            console.log('📊 Product in frontend API:');
                            console.log(`   - Name: ${productInFrontend.name}`);
                            console.log(`   - Original Price: ₱${productInFrontend.price}`);
                            console.log(`   - Discounted Price: ₱${productInFrontend.discountedPrice}`);
                            console.log(`   - Has Discount: ${productInFrontend.hasDiscount}`);
                            console.log(`   - Featured: ${productInFrontend.featured}`);
                            
                            if (productInFrontend.hasDiscount && productInFrontend.discountInfo) {
                                console.log('   - Discount Info:', productInFrontend.discountInfo);
                            }
                        }
                    }
                }
                
            } else {
                console.log('❌ No featured products found to test with');
            }
        }
        
        console.log('\n✅ CMS discount testing completed!');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testDiscountCMS().catch(console.error);
