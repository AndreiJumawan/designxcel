// Debug script to test image and review issues
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:5000';

async function testImages() {
    console.log('🔍 Testing Image Display Issues...\n');
    
    try {
        // Test 1: Get all products
        console.log('1. Fetching all products...');
        const productsResponse = await fetch(`${BASE_URL}/api/products`);
        const productsData = await productsResponse.json();
        
        if (productsData.success) {
            console.log(`✅ Found ${productsData.products.length} products`);
            
            // Check first product's image structure
            if (productsData.products.length > 0) {
                const firstProduct = productsData.products[0];
                console.log('\n📸 First product image structure:');
                console.log('   Product ID:', firstProduct.id);
                console.log('   Product Name:', firstProduct.name);
                console.log('   Images field:', firstProduct.images);
                console.log('   Images type:', typeof firstProduct.images);
                console.log('   Images length:', firstProduct.images ? firstProduct.images.length : 'N/A');
                
                if (firstProduct.images && firstProduct.images.length > 0) {
                    console.log('   First image URL:', firstProduct.images[0]);
                    console.log('   Image URL type:', typeof firstProduct.images[0]);
                }
            }
        } else {
            console.log('❌ Failed to fetch products:', productsData.error);
        }
        
        // Test 2: Get specific product
        console.log('\n2. Fetching specific product (ID: 1)...');
        const productResponse = await fetch(`${BASE_URL}/api/products/1`);
        const productData = await productResponse.json();
        
        if (productData.success) {
            console.log('✅ Product fetched successfully');
            console.log('   Product ID:', productData.product.id);
            console.log('   Product Name:', productData.product.name);
            console.log('   Images:', productData.product.images);
        } else {
            console.log('❌ Failed to fetch product:', productData.error);
        }
        
    } catch (error) {
        console.log('❌ Error testing images:', error.message);
    }
}

async function testReviews() {
    console.log('\n🔍 Testing Review Display Issues...\n');
    
    try {
        // Test 1: Get reviews for product 1
        console.log('1. Fetching reviews for product 1...');
        const reviewsResponse = await fetch(`${BASE_URL}/api/products/1/reviews`);
        const reviewsData = await reviewsResponse.json();
        
        if (reviewsData.success) {
            console.log(`✅ Found ${reviewsData.reviews.length} reviews`);
            
            if (reviewsData.reviews.length > 0) {
                console.log('\n📝 Sample review structure:');
                const firstReview = reviewsData.reviews[0];
                console.log('   Review ID:', firstReview.ReviewID);
                console.log('   Product ID:', firstReview.ProductID);
                console.log('   Customer Name:', firstReview.CustomerName);
                console.log('   Rating:', firstReview.Rating);
                console.log('   Comment:', firstReview.Comment);
                console.log('   Created At:', firstReview.CreatedAt);
            }
        } else {
            console.log('❌ Failed to fetch reviews:', reviewsData.error);
        }
        
        // Test 2: Get review statistics
        console.log('\n2. Fetching review statistics for product 1...');
        const statsResponse = await fetch(`${BASE_URL}/api/products/1/reviews/stats`);
        const statsData = await statsResponse.json();
        
        if (statsData.success) {
            console.log('✅ Review statistics fetched successfully');
            console.log('   Total Reviews:', statsData.stats.totalReviews);
            console.log('   Average Rating:', statsData.stats.averageRating);
            console.log('   Rating Distribution:', statsData.stats.ratingDistribution);
        } else {
            console.log('❌ Failed to fetch review statistics:', statsData.error);
        }
        
        // Test 3: Submit a test review
        console.log('\n3. Submitting a test review...');
        const testReview = {
            rating: 5,
            comment: 'Test review from debug script',
            customerId: 1
        };
        
        const submitResponse = await fetch(`${BASE_URL}/api/products/1/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(testReview)
        });
        
        const submitData = await submitResponse.json();
        
        if (submitData.success) {
            console.log('✅ Test review submitted successfully');
            console.log('   Review ID:', submitData.review.ReviewID);
            console.log('   Comment:', submitData.review.Comment);
        } else {
            console.log('❌ Failed to submit test review:', submitData.error);
        }
        
    } catch (error) {
        console.log('❌ Error testing reviews:', error.message);
    }
}

async function runTests() {
    console.log('🚀 Starting Debug Tests...\n');
    
    await testImages();
    await testReviews();
    
    console.log('\n✅ Debug tests completed!');
    console.log('\n📋 Next steps:');
    console.log('1. Check the console output above for any errors');
    console.log('2. If images are not showing, check the image URLs in the database');
    console.log('3. If reviews are not showing, check if the database schema was executed');
    console.log('4. Check browser console for any JavaScript errors');
}

// Run the tests
runTests().catch(console.error); 