// Test script to verify frontend reviews display with proper dates
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:5000';
const FRONTEND_URL = 'http://localhost:3000';

async function testFrontendReviews() {
    console.log('🧪 Testing Frontend Reviews Display...\n');
    
    try {
        // Test 1: Get reviews from backend API
        console.log('1. Getting reviews from backend API...');
        const reviewsResponse = await fetch(`${BASE_URL}/api/products/10/reviews`);
        const reviewsData = await reviewsResponse.json();
        
        if (!reviewsData.success) {
            console.log('❌ Failed to get reviews from backend');
            return;
        }
        
        console.log(`✅ Found ${reviewsData.reviews.length} reviews from backend`);
        
        // Test 2: Simulate the data transformation that happens in the frontend
        console.log('\n2. Testing data transformation...');
        const transformedReviews = (reviewsData.reviews || []).map(review => ({
            id: review.ReviewID,
            productId: review.ProductID,
            userId: review.CustomerID,
            userName: review.CustomerName,
            rating: review.Rating,
            comment: review.Comment,
            createdAt: review.CreatedAt,
            helpful: review.HelpfulCount || 0
        }));
        
        console.log('✅ Data transformation completed');
        console.log('   Transformed reviews:', transformedReviews);
        
        // Test 3: Test date formatting for each transformed review
        console.log('\n3. Testing date formatting for transformed data...');
        
        for (let i = 0; i < transformedReviews.length; i++) {
            const review = transformedReviews[i];
            console.log(`\n   Review ${i + 1}:`);
            console.log(`     ID: ${review.id}`);
            console.log(`     User: ${review.userName}`);
            console.log(`     Rating: ${review.rating} stars`);
            console.log(`     Comment: ${review.comment}`);
            console.log(`     Created At (raw): ${review.createdAt}`);
            console.log(`     Created At type: ${typeof review.createdAt}`);
            
            // Test the same date formatting logic used in the frontend
            if (review.createdAt) {
                try {
                    const testDate = new Date(review.createdAt);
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
        
        // Test 4: Check if frontend is accessible
        console.log('\n4. Checking frontend accessibility...');
        try {
            const frontendResponse = await fetch(FRONTEND_URL);
            if (frontendResponse.ok) {
                console.log('✅ Frontend is running and accessible');
            } else {
                console.log('❌ Frontend returned error:', frontendResponse.status);
            }
        } catch (error) {
            console.log('❌ Frontend is not running. Please start it with: cd frontend && npm start');
        }
        
        console.log('\n🎯 Summary:');
        if (transformedReviews.length > 0) {
            const hasValidDates = transformedReviews.every(review => {
                if (!review.createdAt) return false;
                const testDate = new Date(review.createdAt);
                return !isNaN(testDate.getTime());
            });
            
            if (hasValidDates) {
                console.log('✅ All reviews have valid dates after transformation');
                console.log('✅ The frontend should now display proper dates');
                console.log('✅ The "Date not available" issue should be fixed');
            } else {
                console.log('❌ Some reviews still have invalid dates');
            }
        } else {
            console.log('❌ No reviews found to test');
        }
        
        console.log('\n📋 Next steps:');
        console.log('1. Make sure both backend and frontend are running');
        console.log('2. Open your browser and go to http://localhost:3000');
        console.log('3. Navigate to a product detail page');
        console.log('4. Check if reviews are displaying with proper dates');
        console.log('5. Try submitting a new review');
        
    } catch (error) {
        console.error('❌ Error testing frontend reviews:', error.message);
    }
}

// Run the test
testFrontendReviews(); 