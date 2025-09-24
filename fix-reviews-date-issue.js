// Comprehensive script to fix the reviews date issue
const sql = require('mssql');

// Database configuration - update these values
const config = {
    user: 'sa', // Update with your SQL Server username
    password: 'your_password', // Update with your SQL Server password
    server: 'localhost', // Update with your SQL Server instance
    database: 'DesignXcelDB', // Update with your database name
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function fixReviewsDateIssue() {
    let pool;
    
    try {
        console.log('🔧 Fixing Reviews Date Issue...\n');
        
        // Step 1: Test database connection
        console.log('1. Testing database connection...');
        pool = await sql.connect(config);
        console.log('✅ Database connection successful\n');
        
        // Step 2: Check if ProductReviews table exists
        console.log('2. Checking ProductReviews table...');
        const tableCheck = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = 'ProductReviews'
        `);
        
        if (tableCheck.recordset.length === 0) {
            console.log('❌ ProductReviews table does not exist');
            console.log('   Please run the reviews_schema.sql file in your database');
            return;
        }
        console.log('✅ ProductReviews table exists\n');
        
        // Step 3: Check if there are any reviews
        console.log('3. Checking existing reviews...');
        const reviewsCheck = await pool.request().query(`
            SELECT COUNT(*) as reviewCount FROM ProductReviews
        `);
        
        const reviewCount = reviewsCheck.recordset[0].reviewCount;
        console.log(`   Found ${reviewCount} reviews in database`);
        
        if (reviewCount === 0) {
            console.log('   No reviews found - this is why you see "Date not available"');
            console.log('   Let\'s add some test reviews...\n');
            
            // Step 4: Check if customers exist
            console.log('4. Checking customers...');
            const customersCheck = await pool.request().query(`
                SELECT COUNT(*) as customerCount FROM Customers
            `);
            
            const customerCount = customersCheck.recordset[0].customerCount;
            console.log(`   Found ${customerCount} customers`);
            
            if (customerCount === 0) {
                console.log('❌ No customers found. Please add some customers first.');
                return;
            }
            
            // Step 5: Check if products exist
            console.log('5. Checking products...');
            const productsCheck = await pool.request().query(`
                SELECT COUNT(*) as productCount FROM Products WHERE IsActive = 1
            `);
            
            const productCount = productsCheck.recordset[0].productCount;
            console.log(`   Found ${productCount} active products`);
            
            if (productCount === 0) {
                console.log('❌ No active products found. Please add some products first.');
                return;
            }
            
            // Step 6: Add test reviews
            console.log('6. Adding test reviews...');
            
            // Get first customer and product
            const customerResult = await pool.request().query(`
                SELECT TOP 1 CustomerID, FullName FROM Customers
            `);
            const productResult = await pool.request().query(`
                SELECT TOP 1 ProductID, Name FROM Products WHERE IsActive = 1
            `);
            
            if (customerResult.recordset.length === 0 || productResult.recordset.length === 0) {
                console.log('❌ No customers or products found');
                return;
            }
            
            const customer = customerResult.recordset[0];
            const product = productResult.recordset[0];
            
            console.log(`   Using customer: ${customer.FullName} (ID: ${customer.CustomerID})`);
            console.log(`   Using product: ${product.Name} (ID: ${product.ProductID})`);
            
            // Add test reviews with proper dates
            const testReviews = [
                {
                    productId: product.ProductID,
                    customerId: customer.CustomerID,
                    rating: 5,
                    comment: 'Excellent quality! This product exceeded my expectations.',
                    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days ago
                },
                {
                    productId: product.ProductID,
                    customerId: customer.CustomerID,
                    rating: 4,
                    comment: 'Great product, very satisfied with the purchase.',
                    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) // 3 days ago
                },
                {
                    productId: product.ProductID,
                    customerId: customer.CustomerID,
                    rating: 5,
                    comment: 'Perfect! Would definitely recommend to others.',
                    createdAt: new Date() // Today
                }
            ];
            
            for (const review of testReviews) {
                await pool.request()
                    .input('productId', sql.Int, review.productId)
                    .input('customerId', sql.Int, review.customerId)
                    .input('rating', sql.Int, review.rating)
                    .input('comment', sql.NVarChar, review.comment)
                    .input('createdAt', sql.DateTime, review.createdAt)
                    .query(`
                        INSERT INTO ProductReviews (ProductID, CustomerID, Rating, Comment, CreatedAt, IsActive)
                        VALUES (@productId, @customerId, @rating, @comment, @createdAt, 1)
                    `);
                
                console.log(`   ✅ Added review: ${review.rating} stars - "${review.comment}"`);
            }
            
            console.log('\n✅ Test reviews added successfully!\n');
        }
        
        // Step 7: Verify reviews with dates
        console.log('7. Verifying reviews with dates...');
        const reviewsResult = await pool.request().query(`
            SELECT TOP 3
                ReviewID,
                ProductID,
                CustomerID,
                Rating,
                Comment,
                CreatedAt,
                IsActive
            FROM ProductReviews
            ORDER BY CreatedAt DESC
        `);
        
        console.log(`   Found ${reviewsResult.recordset.length} recent reviews:`);
        
        for (const review of reviewsResult.recordset) {
            console.log(`   - Review ID: ${review.ReviewID}`);
            console.log(`     Rating: ${review.Rating} stars`);
            console.log(`     Comment: ${review.Comment}`);
            console.log(`     Created At: ${review.CreatedAt}`);
            console.log(`     Created At Type: ${typeof review.CreatedAt}`);
            
            // Test date formatting
            if (review.CreatedAt) {
                const testDate = new Date(review.CreatedAt);
                if (!isNaN(testDate.getTime())) {
                    const formattedDate = testDate.toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    });
                    console.log(`     Formatted Date: ${formattedDate}`);
                } else {
                    console.log(`     ❌ Invalid date format`);
                }
            } else {
                console.log(`     ❌ CreatedAt is null`);
            }
            console.log('');
        }
        
        console.log('🎉 Reviews date issue should now be fixed!');
        console.log('\n📋 Next steps:');
        console.log('1. Restart your backend server');
        console.log('2. Refresh your frontend application');
        console.log('3. Go to a product detail page');
        console.log('4. Check if reviews are displaying with proper dates');
        console.log('5. Try submitting a new review');
        
    } catch (err) {
        console.error('❌ Error:', err.message);
        console.log('\n🔧 Troubleshooting:');
        console.log('1. Make sure SQL Server is running');
        console.log('2. Update the database configuration in this script');
        console.log('3. Ensure the database and tables exist');
        console.log('4. Check your SQL Server credentials');
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

// Run the fix
fixReviewsDateIssue(); 