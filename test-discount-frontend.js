// Test script to verify discount functionality on frontend
// Run this in the browser console on the frontend

console.log('Testing discount functionality...');

// Test 1: Check if products API returns discount information
async function testProductsAPI() {
    try {
        console.log('Testing /api/products endpoint...');
        const response = await fetch('/api/products');
        const data = await response.json();
        
        if (data.success && data.products) {
            console.log('✅ Products API working');
            console.log('Total products:', data.products.length);
            
            // Check for products with discounts
            const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
            console.log('Products with discounts:', productsWithDiscounts.length);
            
            if (productsWithDiscounts.length > 0) {
                console.log('Sample product with discount:', productsWithDiscounts[0]);
                console.log('Discount info:', productsWithDiscounts[0].discountInfo);
            } else {
                console.log('⚠️ No products with discounts found');
            }
            
            // Check product structure
            if (data.products.length > 0) {
                const sampleProduct = data.products[0];
                console.log('Sample product structure:', {
                    id: sampleProduct.id,
                    name: sampleProduct.name,
                    price: sampleProduct.price,
                    hasDiscount: sampleProduct.hasDiscount,
                    discountInfo: sampleProduct.discountInfo
                });
            }
        } else {
            console.log('❌ Products API failed:', data);
        }
    } catch (error) {
        console.log('❌ Error testing products API:', error);
    }
}

// Test 2: Check if search API returns discount information
async function testSearchAPI() {
    try {
        console.log('Testing /api/products/search endpoint...');
        const response = await fetch('/api/products/search?q=desk');
        const data = await response.json();
        
        if (data.success && data.products) {
            console.log('✅ Search API working');
            console.log('Search results:', data.products.length);
            
            // Check for products with discounts in search results
            const productsWithDiscounts = data.products.filter(p => p.hasDiscount);
            console.log('Search results with discounts:', productsWithDiscounts.length);
            
            if (productsWithDiscounts.length > 0) {
                console.log('Sample search result with discount:', productsWithDiscounts[0]);
            }
        } else {
            console.log('❌ Search API failed:', data);
        }
    } catch (error) {
        console.log('❌ Error testing search API:', error);
    }
}

// Test 3: Check if individual product API returns discount information
async function testProductByIdAPI() {
    try {
        console.log('Testing /api/products/:id endpoint...');
        // Try to get the first product
        const productsResponse = await fetch('/api/products');
        const productsData = await productsResponse.json();
        
        if (productsData.success && productsData.products.length > 0) {
            const firstProductId = productsData.products[0].id;
            const response = await fetch(`/api/products/${firstProductId}`);
            const data = await response.json();
            
            if (data.success && data.product) {
                console.log('✅ Product by ID API working');
                console.log('Product discount info:', {
                    hasDiscount: data.product.hasDiscount,
                    discountInfo: data.product.discountInfo
                });
            } else {
                console.log('❌ Product by ID API failed:', data);
            }
        }
    } catch (error) {
        console.log('❌ Error testing product by ID API:', error);
    }
}

// Test 4: Check if discount information is properly displayed in UI
function testUIDiscountDisplay() {
    console.log('Testing UI discount display...');
    
    // Check if ProductCard components are rendering discounts
    const productCards = document.querySelectorAll('.product-card');
    console.log('Product cards found:', productCards.length);
    
    if (productCards.length > 0) {
        productCards.forEach((card, index) => {
            const priceElement = card.querySelector('.product-price');
            const originalPriceElement = card.querySelector('[style*="text-decoration: line-through"]');
            const discountBadge = card.querySelector('[style*="background: #dc3545"]');
            
            if (priceElement) {
                console.log(`Product ${index + 1} price:`, priceElement.textContent);
            }
            
            if (originalPriceElement) {
                console.log(`Product ${index + 1} has original price:`, originalPriceElement.textContent);
            }
            
            if (discountBadge) {
                console.log(`Product ${index + 1} has discount badge:`, discountBadge.textContent);
            }
        });
    }
    
    // Check if featured products section shows discounts
    const featuredSection = document.querySelector('[data-testid="featured-products"]') || 
                           document.querySelector('.featured-products') ||
                           document.querySelector('.featured-section');
    
    if (featuredSection) {
        console.log('Featured products section found');
        const featuredCards = featuredSection.querySelectorAll('.product-card');
        console.log('Featured product cards:', featuredCards.length);
    }
}

// Run all tests
async function runAllTests() {
    console.log('🚀 Starting discount functionality tests...\n');
    
    await testProductsAPI();
    console.log('');
    
    await testSearchAPI();
    console.log('');
    
    await testProductByIdAPI();
    console.log('');
    
    testUIDiscountDisplay();
    console.log('');
    
    console.log('✅ All tests completed!');
}

// Run tests when page is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAllTests);
} else {
    runAllTests();
}

// Export for manual testing
window.testDiscountFunctionality = runAllTests; 