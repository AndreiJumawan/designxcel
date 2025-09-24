// Test script to verify reviews API and date handling
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:5000';

async function testReviewsAPI() {
    console.log('🧪 Testing Reviews API and Date Handling...\n');
    
    try {
        // Test 1: Check if backend is running
        console.log('1. Testing backend connection...');
        try {
            const response = await fetch(`${BASE_URL}/api/products`);
            if (response.ok) {
                console.log('✅ Backend is running');
            } else {
                console.log('❌ Backend returned error:', response.status);
                return;
            }
        } catch (error) {
            console.log('❌ Backend is not running. Please start the backend server first.');
            console.log('   Run: cd backend && npm start');
            return;
        }
        
        // Test 2: Get products to find one with reviews
        console.log('\n2. Getting products...');
        const productsResponse = await fetch(`${BASE_URL}/api/products`);
        const productsData = await productsResponse.json();
        
        if (!productsData.success || productsData.products.length === 0) {
            console.log('❌ No products found');
            return;
        }
        
        console.log(`✅ Found ${productsData.products.length} products`);
        
        // Find a product with reviews
        const productWithReviews = productsData.products.find(p => p.reviewCount > 0);
        const testProductId = productWithReviews ? productWithReviews.id : productsData.products[0].id;
        
        console.log(`   Testing with product ID: ${testProductId}`);
        
        // Test 3: Get reviews for the product
        console.log('\n3. Getting reviews...');
        const reviewsResponse = await fetch(`${BASE_URL}/api/products/${testProductId}/reviews`);
        const reviewsData = await reviewsResponse.json();
        
        if (!reviewsData.success) {
            console.log('❌ Failed to get reviews:', reviewsData.error);
            return;
        }
        
        console.log(`✅ Found ${reviewsData.reviews.length} reviews`);
        
        if (reviewsData.reviews.length === 0) {
            console.log('   No reviews found for this product');
            console.log('   This explains why you see "Date not available"');
            console.log('\n💡 To fix this:');
            console.log('   1. Run the fix-reviews-date-issue.js script');
            console.log('   2. Or manually add some reviews to the database');
            return;
        }
        
        // Test 4: Check date formatting for each review
        console.log('\n4. Checking date formatting...');
        
        for (let i = 0; i < reviewsData.reviews.length; i++) {
            const review = reviewsData.reviews[i];
            console.log(`\n   Review ${i + 1}:`);
            console.log(`     ID: ${review.ReviewID}`);
            console.log(`     Rating: ${review.Rating} stars`);
            console.log(`     Comment: ${review.Comment}`);
            console.log(`     Created At (raw): ${review.CreatedAt}`);
            console.log(`     Created At type: ${typeof review.CreatedAt}`);
            
            // Test date parsing
            if (review.CreatedAt) {
                try {
                    const testDate = new Date(review.CreatedAt);
                    if (!isNaN(testDate.getTime())) {
                        const formattedDate = testDate.toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                        });
                        console.log(`     ✅ Formatted Date: ${formattedDate}`);
                    } else {
                        console.log(`     ❌ Invalid date format`);
                    }
                } catch (error) {
                    console.log(`     ❌ Error parsing date: ${error.message}`);
                }
            } else {
                console.log(`     ❌ CreatedAt is null/empty`);
            }
        }
        
        // Test 5: Test review submission (if we have a customer)
        console.log('\n5. Testing review submission...');
        console.log('   (This would require authentication - skipping for now)');
        
        console.log('\n🎯 Summary:');
        if (reviewsData.reviews.length > 0) {
            const hasValidDates = reviewsData.reviews.every(review => {
                if (!review.CreatedAt) return false;
                const testDate = new Date(review.CreatedAt);
                return !isNaN(testDate.getTime());
            });
            
            if (hasValidDates) {
                console.log('✅ All reviews have valid dates');
                console.log('✅ The date formatting should work correctly');
            } else {
                console.log('❌ Some reviews have invalid dates');
                console.log('   This is causing the "Date not available" issue');
            }
        } else {
            console.log('❌ No reviews found');
            console.log('   This is why you see "Date not available"');
        }
        
    } catch (error) {
        console.error('❌ Error testing API:', error.message);
    }
}

// Run the test
testReviewsAPI(); 