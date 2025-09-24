// Script to check reviews in the database directly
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

async function checkReviewsDatabase() {
    let pool;
    
    try {
        console.log('🔍 Checking Reviews Database...\n');
        
        // Connect to database
        pool = await sql.connect(config);
        console.log('✅ Connected to database successfully');
        
        // Check if ProductReviews table exists
        console.log('\n1. Checking if ProductReviews table exists...');
        const tableCheck = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = 'ProductReviews'
        `);
        
        if (tableCheck.recordset.length === 0) {
            console.log('❌ ProductReviews table does not exist!');
            console.log('   Please run the reviews_schema.sql file first.');
            return;
        }
        
        console.log('✅ ProductReviews table exists');
        
        // Check total number of reviews
        console.log('\n2. Checking total reviews...');
        const countResult = await pool.request().query(`
            SELECT COUNT(*) as totalReviews FROM ProductReviews
        `);
        
        const totalReviews = countResult.recordset[0].totalReviews;
        console.log(`   Total reviews in database: ${totalReviews}`);
        
        if (totalReviews === 0) {
            console.log('❌ No reviews found in database!');
            console.log('   This might be why reviews are not showing.');
            return;
        }
        
        // Check reviews for product 1
        console.log('\n3. Checking reviews for Product ID 1...');
        const productReviews = await pool.request().query(`
            SELECT 
                ReviewID,
                ProductID,
                CustomerID,
                Rating,
                Comment,
                CreatedAt,
                UpdatedAt,
                IsActive
            FROM ProductReviews 
            WHERE ProductID = 1
            ORDER BY CreatedAt DESC
        `);
        
        console.log(`   Found ${productReviews.recordset.length} reviews for Product 1`);
        
        if (productReviews.recordset.length > 0) {
            console.log('\n📝 Sample review data:');
            const sampleReview = productReviews.recordset[0];
            console.log(`   Review ID: ${sampleReview.ReviewID}`);
            console.log(`   Product ID: ${sampleReview.ProductID}`);
            console.log(`   Customer ID: ${sampleReview.CustomerID}`);
            console.log(`   Rating: ${sampleReview.Rating}`);
            console.log(`   Comment: ${sampleReview.Comment}`);
            console.log(`   Created At: ${sampleReview.CreatedAt}`);
            console.log(`   Created At Type: ${typeof sampleReview.CreatedAt}`);
            console.log(`   Is Active: ${sampleReview.IsActive}`);
            
            // Test date formatting
            console.log('\n4. Testing date formatting...');
            const testDate = new Date(sampleReview.CreatedAt);
            console.log(`   Raw date from DB: ${sampleReview.CreatedAt}`);
            console.log(`   Parsed date: ${testDate}`);
            console.log(`   Is valid date: ${!isNaN(testDate.getTime())}`);
            
            if (!isNaN(testDate.getTime())) {
                const formattedDate = testDate.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
                console.log(`   Formatted date: ${formattedDate}`);
            }
        }
        
        // Test the stored procedure
        console.log('\n5. Testing GetProductReviews stored procedure...');
        try {
            const spResult = await pool.request()
                .input('ProductID', sql.Int, 1)
                .execute('GetProductReviews');
            
            console.log(`   Stored procedure returned ${spResult.recordset.length} reviews`);
            
            if (spResult.recordset.length > 0) {
                const spReview = spResult.recordset[0];
                console.log('\n📝 Stored procedure review data:');
                console.log(`   Review ID: ${spReview.ReviewID}`);
                console.log(`   Product ID: ${spReview.ProductID}`);
                console.log(`   Customer Name: ${spReview.CustomerName}`);
                console.log(`   Rating: ${spReview.Rating}`);
                console.log(`   Comment: ${spReview.Comment}`);
                console.log(`   Created At: ${spReview.CreatedAt}`);
                console.log(`   Created At Type: ${typeof spReview.CreatedAt}`);
            }
        } catch (error) {
            console.log('❌ Error running stored procedure:', error.message);
        }
        
        // Check if there are any customers
        console.log('\n6. Checking if customers exist...');
        const customersResult = await pool.request().query(`
            SELECT COUNT(*) as customerCount FROM Customers
        `);
        
        const customerCount = customersResult.recordset[0].customerCount;
        console.log(`   Total customers: ${customerCount}`);
        
        if (customerCount === 0) {
            console.log('❌ No customers found! This might cause issues with reviews.');
        }
        
        console.log('\n✅ Database check completed!');
        
    } catch (error) {
        console.error('❌ Error checking database:', error.message);
    } finally {
        if (pool) {
            await pool.close();
            console.log('\n🔌 Database connection closed');
        }
    }
}

// Run the check
checkReviewsDatabase(); 