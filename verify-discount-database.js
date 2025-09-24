const sql = require('mssql');

// Database configuration
const config = {
    user: 'sa',
    password: 'your_password_here', // Update with your actual password
    server: 'localhost',
    database: 'DesignXcelDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function verifyDiscountDatabase() {
    try {
        console.log('🔍 Verifying Discount Database Setup...\n');
        
        // Connect to database
        const pool = await sql.connect(config);
        console.log('✅ Connected to database successfully\n');
        
        // Test 1: Check if ProductDiscounts table exists and has data
        console.log('📋 Test 1: Checking ProductDiscounts table...');
        const discountCheck = await pool.request().query(`
            SELECT COUNT(*) as totalDiscounts,
                   SUM(CASE WHEN IsActive = 1 THEN 1 ELSE 0 END) as activeDiscounts
            FROM ProductDiscounts
        `);
        
        const discountStats = discountCheck.recordset[0];
        console.log(`📊 Total discounts: ${discountStats.totalDiscounts}`);
        console.log(`📊 Active discounts: ${discountStats.activeDiscounts}\n`);
        
        if (discountStats.totalDiscounts > 0) {
            // Show all discounts
            const allDiscounts = await pool.request().query(`
                SELECT pd.*, p.Name as ProductName, p.Price as OriginalPrice
                FROM ProductDiscounts pd
                INNER JOIN Products p ON pd.ProductID = p.ProductID
                ORDER BY pd.CreatedAt DESC
            `);
            
            console.log('📊 All discounts:');
            allDiscounts.recordset.forEach((discount, index) => {
                console.log(`${index + 1}. ${discount.ProductName} (ID: ${discount.ProductID})`);
                console.log(`   - Type: ${discount.DiscountType}`);
                console.log(`   - Value: ${discount.DiscountValue}`);
                console.log(`   - Start: ${discount.StartDate}`);
                console.log(`   - End: ${discount.EndDate}`);
                console.log(`   - Active: ${discount.IsActive}`);
                console.log(`   - Original Price: ₱${discount.OriginalPrice}`);
            });
            console.log('');
        }
        
        // Test 2: Check products with their discount information
        console.log('📋 Test 2: Checking products with discount information...');
        const productsWithDiscounts = await pool.request().query(`
            SELECT 
                p.ProductID,
                p.Name,
                p.Price as OriginalPrice,
                p.IsFeatured,
                pd.DiscountID,
                pd.DiscountType,
                pd.DiscountValue,
                pd.StartDate,
                pd.EndDate,
                pd.IsActive as DiscountIsActive,
                CASE 
                    WHEN pd.DiscountType = 'percentage' THEN 
                        p.Price - (p.Price * pd.DiscountValue / 100)
                    WHEN pd.DiscountType = 'fixed' THEN 
                        CASE WHEN p.Price - pd.DiscountValue < 0 THEN 0 ELSE p.Price - pd.DiscountValue END
                    ELSE p.Price
                END as DiscountedPrice
            FROM Products p
            LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                AND pd.IsActive = 1 
                AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
            WHERE p.IsActive = 1
            ORDER BY p.IsFeatured DESC, p.ProductID
        `);
        
        console.log(`📊 Products with discount info: ${productsWithDiscounts.recordset.length}`);
        
        const featuredWithDiscounts = productsWithDiscounts.recordset.filter(p => p.IsFeatured && p.DiscountID);
        console.log(`⭐ Featured products with active discounts: ${featuredWithDiscounts.length}\n`);
        
        if (featuredWithDiscounts.length > 0) {
            console.log('🎯 Featured products with active discounts:');
            featuredWithDiscounts.forEach((product, index) => {
                console.log(`${index + 1}. ${product.Name} (ID: ${product.ProductID})`);
                console.log(`   - Original Price: ₱${product.OriginalPrice}`);
                console.log(`   - Discounted Price: ₱${product.DiscountedPrice}`);
                console.log(`   - Discount Type: ${product.DiscountType}`);
                console.log(`   - Discount Value: ${product.DiscountValue}`);
                console.log(`   - Featured: ${product.IsFeatured}`);
                console.log(`   - Discount Active: ${product.DiscountIsActive}`);
            });
            console.log('');
        } else {
            console.log('❌ No featured products with active discounts found');
            
            // Check if there are any featured products at all
            const featuredProducts = productsWithDiscounts.recordset.filter(p => p.IsFeatured);
            console.log(`📊 Total featured products: ${featuredProducts.length}`);
            
            if (featuredProducts.length > 0) {
                console.log('📊 Featured products (without discounts):');
                featuredProducts.forEach((product, index) => {
                    console.log(`${index + 1}. ${product.Name} (ID: ${product.ProductID}) - ₱${product.OriginalPrice}`);
                });
            }
        }
        
        // Test 3: Test the exact query used by the frontend API
        console.log('📋 Test 3: Testing frontend API query...');
        const frontendQuery = await pool.request().query(`
            SELECT 
                p.ProductID as id,
                p.Name as name,
                p.Description as description,
                p.Price as price,
                p.StockQuantity as stockQuantity,
                p.Category as categoryName,
                p.ImageURL as images,
                p.DateAdded as dateAdded,
                p.IsActive as isActive,
                p.Dimensions as specifications,
                p.IsFeatured as featured,
                pd.DiscountID,
                pd.DiscountType,
                pd.DiscountValue,
                pd.StartDate as discountStartDate,
                pd.EndDate as discountEndDate,
                CASE 
                    WHEN pd.DiscountType = 'percentage' THEN 
                        p.Price - (p.Price * pd.DiscountValue / 100)
                    WHEN pd.DiscountType = 'fixed' THEN 
                        CASE WHEN p.Price - pd.DiscountValue < 0 THEN 0 ELSE p.Price - pd.DiscountValue END
                    ELSE p.Price
                END as discountedPrice,
                CASE 
                    WHEN pd.DiscountType = 'percentage' THEN 
                        p.Price * pd.DiscountValue / 100
                    WHEN pd.DiscountType = 'fixed' THEN 
                        CASE WHEN pd.DiscountValue > p.Price THEN p.Price ELSE pd.DiscountValue END
                    ELSE 0
                END as discountAmount
            FROM Products p
            LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                AND pd.IsActive = 1 
                AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
            WHERE p.IsActive = 1
            ORDER BY p.IsFeatured DESC, p.DateAdded DESC
        `);
        
        console.log(`📊 Frontend query returned: ${frontendQuery.recordset.length} products`);
        
        const frontendFeaturedWithDiscounts = frontendQuery.recordset.filter(p => p.featured && p.DiscountID);
        console.log(`⭐ Featured products with discounts (frontend query): ${frontendFeaturedWithDiscounts.length}\n`);
        
        if (frontendFeaturedWithDiscounts.length > 0) {
            console.log('🎯 Frontend query results for featured products with discounts:');
            frontendFeaturedWithDiscounts.forEach((product, index) => {
                console.log(`${index + 1}. ${product.name} (ID: ${product.id})`);
                console.log(`   - Original Price: ₱${product.price}`);
                console.log(`   - Discounted Price: ₱${product.discountedPrice}`);
                console.log(`   - Has Discount: ${!!product.DiscountID}`);
                console.log(`   - Featured: ${product.featured}`);
                console.log(`   - Discount Info:`, {
                    discountType: product.DiscountType,
                    discountValue: product.DiscountValue,
                    discountStartDate: product.discountStartDate,
                    discountEndDate: product.discountEndDate
                });
            });
        }
        
        console.log('\n✅ Database verification completed!');
        
    } catch (error) {
        console.error('❌ Database verification failed:', error.message);
    } finally {
        await sql.close();
        console.log('\n🔌 Database connection closed');
    }
}

// Run the verification
verifyDiscountDatabase().catch(console.error);
