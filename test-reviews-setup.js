// Test script for Reviews Setup
// Run this after executing the reviews_schema.sql file

const sql = require('mssql');

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'your_password',
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'DesignXcelDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function testReviewsSetup() {
    let pool;
    
    try {
        console.log('🔗 Connecting to database...');
        pool = await sql.connect(config);
        console.log('✅ Database connected successfully');
        
        // Test 1: Check if ProductReviews table exists
        console.log('\n📋 Test 1: Checking ProductReviews table...');
        const tableResult = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = 'ProductReviews'
        `);
        
        if (tableResult.recordset.length > 0) {
            console.log('✅ ProductReviews table exists');
        } else {
            console.log('❌ ProductReviews table not found');
            return;
        }
        
        // Test 2: Check if stored procedures exist
        console.log('\n📋 Test 2: Checking stored procedures...');
        const spResult = await pool.request().query(`
            SELECT ROUTINE_NAME 
            FROM INFORMATION_SCHEMA.ROUTINES 
            WHERE ROUTINE_TYPE = 'PROCEDURE' 
            AND ROUTINE_NAME IN ('GetProductReviews', 'AddProductReview', 'GetProductReviewStats')
        `);
        
        const existingSPs = spResult.recordset.map(r => r.ROUTINE_NAME);
        console.log('Found stored procedures:', existingSPs);
        
        if (existingSPs.length === 3) {
            console.log('✅ All stored procedures exist');
        } else {
            console.log('❌ Some stored procedures are missing');
        }
        
        // Test 3: Check if sample reviews exist
        console.log('\n📋 Test 3: Checking sample reviews...');
        const reviewsResult = await pool.request().query(`
            SELECT COUNT(*) as reviewCount 
            FROM ProductReviews
        `);
        
        const reviewCount = reviewsResult.recordset[0].reviewCount;
        console.log(`Found ${reviewCount} reviews in database`);
        
        if (reviewCount > 0) {
            console.log('✅ Sample reviews exist');
            
            // Show some sample reviews
            const sampleReviews = await pool.request().query(`
                SELECT TOP 3 
                    pr.ReviewID,
                    pr.ProductID,
                    c.FullName as CustomerName,
                    pr.Rating,
                    pr.Comment,
                    pr.CreatedAt
                FROM ProductReviews pr
                INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
                ORDER BY pr.CreatedAt DESC
            `);
            
            console.log('\n📝 Sample Reviews:');
            sampleReviews.recordset.forEach((review, index) => {
                console.log(`${index + 1}. Product ${review.ProductID} - ${review.CustomerName} (${review.Rating} stars)`);
                console.log(`   "${review.Comment}"`);
                console.log(`   Date: ${review.CreatedAt}`);
            });
        } else {
            console.log('❌ No reviews found');
        }
        
        // Test 4: Test GetProductReviews stored procedure
        console.log('\n📋 Test 4: Testing GetProductReviews stored procedure...');
        try {
            const testProductId = 1; // Assuming product ID 1 exists
            const spResult = await pool.request()
                .input('ProductID', sql.Int, testProductId)
                .execute('GetProductReviews');
            
            console.log(`✅ GetProductReviews works - found ${spResult.recordset.length} reviews for product ${testProductId}`);
        } catch (error) {
            console.log('❌ GetProductReviews failed:', error.message);
        }
        
        // Test 5: Test GetProductReviewStats stored procedure
        console.log('\n📋 Test 5: Testing GetProductReviewStats stored procedure...');
        try {
            const testProductId = 1; // Assuming product ID 1 exists
            const statsResult = await pool.request()
                .input('ProductID', sql.Int, testProductId)
                .execute('GetProductReviewStats');
            
            if (statsResult.recordset.length > 0) {
                const stats = statsResult.recordset[0];
                console.log('✅ GetProductReviewStats works');
                console.log(`   Product: ${stats.ProductName}`);
                console.log(`   Total Reviews: ${stats.TotalReviews}`);
                console.log(`   Average Rating: ${stats.AverageRating}`);
            } else {
                console.log('⚠️  No stats found for product 1');
            }
        } catch (error) {
            console.log('❌ GetProductReviewStats failed:', error.message);
        }
        
        // Test 6: Check if products exist
        console.log('\n📋 Test 6: Checking products...');
        const productsResult = await pool.request().query(`
            SELECT COUNT(*) as productCount 
            FROM Products 
            WHERE IsActive = 1
        `);
        
        const productCount = productsResult.recordset[0].productCount;
        console.log(`Found ${productCount} active products`);
        
        if (productCount > 0) {
            console.log('✅ Products exist for testing');
        } else {
            console.log('❌ No active products found');
        }
        
        console.log('\n🎉 Reviews setup test completed!');
        console.log('\n📝 Next steps:');
        console.log('1. Start the backend server: cd backend && npm start');
        console.log('2. Start the frontend: cd frontend && npm start');
        console.log('3. Navigate to a product detail page to test reviews');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        if (pool) {
            await pool.close();
            console.log('\n🔌 Database connection closed');
        }
    }
}

// Run the test
testReviewsSetup(); 