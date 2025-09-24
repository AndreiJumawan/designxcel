// Script to add test reviews to the database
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

async function addTestReviews() {
    let pool;
    
    try {
        console.log('📝 Adding Test Reviews to Database...\n');
        
        // Connect to database
        pool = await sql.connect(config);
        console.log('✅ Connected to database successfully');
        
        // Check if ProductReviews table exists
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
        
        // Check if there are any customers
        const customersResult = await pool.request().query(`
            SELECT CustomerID, FullName FROM Customers LIMIT 5
        `);
        
        if (customersResult.recordset.length === 0) {
            console.log('❌ No customers found! Cannot add reviews without customers.');
            console.log('   Please add some customers to the database first.');
            return;
        }
        
        console.log(`✅ Found ${customersResult.recordset.length} customers`);
        
        // Check if there are any products
        const productsResult = await pool.request().query(`
            SELECT ProductID, Name FROM Products WHERE IsActive = 1 LIMIT 5
        `);
        
        if (productsResult.recordset.length === 0) {
            console.log('❌ No active products found! Cannot add reviews without products.');
            return;
        }
        
        console.log(`✅ Found ${productsResult.recordset.length} active products`);
        
        // Check existing reviews
        const existingReviews = await pool.request().query(`
            SELECT COUNT(*) as reviewCount FROM ProductReviews
        `);
        
        const reviewCount = existingReviews.recordset[0].reviewCount;
        console.log(`📊 Current reviews in database: ${reviewCount}`);
        
        if (reviewCount > 0) {
            console.log('✅ Reviews already exist in database');
            return;
        }
        
        // Add test reviews
        console.log('\n📝 Adding test reviews...');
        
        const testReviews = [
            {
                productId: productsResult.recordset[0].ProductID,
                customerId: customersResult.recordset[0].CustomerID,
                rating: 5,
                comment: 'Excellent quality and craftsmanship. The desk is exactly what I was looking for.',
                customerName: customersResult.recordset[0].FullName
            },
            {
                productId: productsResult.recordset[0].ProductID,
                customerId: customersResult.recordset[Math.min(1, customersResult.recordset.length - 1)].CustomerID,
                rating: 4,
                comment: 'Great desk, very sturdy. The only minor issue is the drawer alignment.',
                customerName: customersResult.recordset[Math.min(1, customersResult.recordset.length - 1)].FullName
            }
        ];
        
        // Add reviews for multiple products if available
        if (productsResult.recordset.length > 1) {
            testReviews.push({
                productId: productsResult.recordset[1].ProductID,
                customerId: customersResult.recordset[0].CustomerID,
                rating: 5,
                comment: 'Beautiful modern design. The glass top is perfect for my office.',
                customerName: customersResult.recordset[0].FullName
            });
        }
        
        if (productsResult.recordset.length > 2) {
            testReviews.push({
                productId: productsResult.recordset[2].ProductID,
                customerId: customersResult.recordset[0].CustomerID,
                rating: 5,
                comment: 'Most comfortable office chair I\'ve ever owned. Worth every penny!',
                customerName: customersResult.recordset[0].FullName
            });
        }
        
        // Insert reviews
        for (const review of testReviews) {
            try {
                const insertResult = await pool.request()
                    .input('productId', sql.Int, review.productId)
                    .input('customerId', sql.Int, review.customerId)
                    .input('rating', sql.Int, review.rating)
                    .input('comment', sql.NVarChar, review.comment)
                    .query(`
                        INSERT INTO ProductReviews (ProductID, CustomerID, Rating, Comment, CreatedAt, UpdatedAt, IsActive)
                        VALUES (@productId, @customerId, @rating, @comment, GETDATE(), GETDATE(), 1)
                    `);
                
                console.log(`✅ Added review for product ${review.productId} by ${review.customerName} (${review.rating} stars)`);
            } catch (error) {
                console.log(`❌ Failed to add review for product ${review.productId}:`, error.message);
            }
        }
        
        // Verify reviews were added
        const finalCount = await pool.request().query(`
            SELECT COUNT(*) as reviewCount FROM ProductReviews
        `);
        
        console.log(`\n📊 Total reviews in database after adding: ${finalCount.recordset[0].reviewCount}`);
        
        // Show sample reviews
        const sampleReviews = await pool.request().query(`
            SELECT TOP 3 
                pr.ReviewID,
                pr.ProductID,
                p.Name as ProductName,
                c.FullName as CustomerName,
                pr.Rating,
                pr.Comment,
                pr.CreatedAt
            FROM ProductReviews pr
            INNER JOIN Products p ON pr.ProductID = p.ProductID
            INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
            ORDER BY pr.CreatedAt DESC
        `);
        
        console.log('\n📝 Sample reviews added:');
        sampleReviews.recordset.forEach((review, index) => {
            console.log(`${index + 1}. ${review.ProductName} - ${review.CustomerName} (${review.Rating} stars)`);
            console.log(`   "${review.Comment}"`);
            console.log(`   Date: ${review.CreatedAt}`);
        });
        
        console.log('\n✅ Test reviews added successfully!');
        console.log('\n🚀 Next steps:');
        console.log('1. Restart your backend server');
        console.log('2. Refresh your frontend application');
        console.log('3. Check the product detail pages for reviews');
        
    } catch (error) {
        console.error('❌ Error adding test reviews:', error.message);
    } finally {
        if (pool) {
            await pool.close();
            console.log('\n🔌 Database connection closed');
        }
    }
}

// Run the script
addTestReviews(); 