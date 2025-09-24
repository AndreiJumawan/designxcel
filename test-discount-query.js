// Test script to check discount query directly in database
const sql = require('mssql');

const config = {
    user: 'sa',
    password: 'Admin123!',
    server: 'localhost',
    database: 'DesignExcellenceDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function testDiscountQuery() {
    try {
        console.log('🔍 Testing Discount Query Directly...\n');
        
        // Connect to database
        const pool = await sql.connect(config);
        console.log('✅ Connected to database\n');
        
        // Test 1: Check if there are any active discounts
        console.log('📋 Test 1: Checking for active discounts...');
        const activeDiscounts = await pool.request().query(`
            SELECT 
                pd.DiscountID,
                pd.ProductID,
                pd.DiscountType,
                pd.DiscountValue,
                pd.StartDate,
                pd.EndDate,
                pd.IsActive,
                p.Name as ProductName,
                p.Price as OriginalPrice
            FROM ProductDiscounts pd
            INNER JOIN Products p ON pd.ProductID = p.ProductID
            WHERE pd.IsActive = 1
        `);
        
        console.log(`📊 Found ${activeDiscounts.recordset.length} active discounts`);
        
        if (activeDiscounts.recordset.length > 0) {
            console.log('\n📋 Active discounts:');
            activeDiscounts.recordset.forEach((discount, index) => {
                console.log(`${index + 1}. Product: ${discount.ProductName} (ID: ${discount.ProductID})`);
                console.log(`   - Discount Type: ${discount.DiscountType}`);
                console.log(`   - Discount Value: ${discount.DiscountValue}`);
                console.log(`   - Start Date: ${discount.StartDate}`);
                console.log(`   - End Date: ${discount.EndDate}`);
                console.log(`   - Original Price: ₱${discount.OriginalPrice}`);
                console.log('');
            });
        }
        
        // Test 2: Check the exact query used in frontend API
        console.log('📋 Test 2: Testing frontend API query...');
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
                        CASE WHEN pd.DiscountValue > p.Price ELSE pd.DiscountValue END
                    ELSE 0
                END as discountAmount
            FROM Products p
            LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                AND pd.IsActive = 1 
                AND CAST(GETDATE() AS DATE) BETWEEN CAST(pd.StartDate AS DATE) AND CAST(pd.EndDate AS DATE)
            WHERE p.IsActive = 1
            ORDER BY p.IsFeatured DESC, p.DateAdded DESC
        `);
        
        console.log(`📊 Frontend query returned: ${frontendQuery.recordset.length} products`);
        
        // Check for products with discount information
        const productsWithDiscounts = frontendQuery.recordset.filter(p => p.DiscountID);
        console.log(`🎯 Products with discount info: ${productsWithDiscounts.length}`);
        
        if (productsWithDiscounts.length > 0) {
            console.log('\n📋 Products with discount info:');
            productsWithDiscounts.forEach((product, index) => {
                console.log(`${index + 1}. ${product.name} (ID: ${product.id})`);
                console.log(`   - DiscountID: ${product.DiscountID}`);
                console.log(`   - Discount Type: ${product.DiscountType}`);
                console.log(`   - Discount Value: ${product.DiscountValue}`);
                console.log(`   - Discounted Price: ${product.discountedPrice}`);
                console.log('');
            });
        } else {
            console.log('❌ No products with discount info found');
            
            // Check what the date comparison is doing
            console.log('\n📋 Checking date comparison...');
            const now = new Date();
            console.log(`Current date: ${now.toISOString()}`);
            console.log(`Current date (DATE): ${now.toISOString().split('T')[0]}`);
            
            // Check a specific product's discount dates
            if (activeDiscounts.recordset.length > 0) {
                const sampleDiscount = activeDiscounts.recordset[0];
                console.log(`\n📋 Sample discount dates for ${sampleDiscount.ProductName}:`);
                console.log(`   - Start Date: ${sampleDiscount.StartDate}`);
                console.log(`   - End Date: ${sampleDiscount.EndDate}`);
                console.log(`   - Start Date (DATE): ${sampleDiscount.StartDate.toISOString().split('T')[0]}`);
                console.log(`   - End Date (DATE): ${sampleDiscount.EndDate.toISOString().split('T')[0]}`);
                
                const startDate = new Date(sampleDiscount.StartDate);
                const endDate = new Date(sampleDiscount.EndDate);
                const currentDate = new Date();
                
                console.log(`\n📋 Date comparison test:`);
                console.log(`   - Current date: ${currentDate.toISOString()}`);
                console.log(`   - Start date: ${startDate.toISOString()}`);
                console.log(`   - End date: ${endDate.toISOString()}`);
                console.log(`   - Is current between start and end? ${currentDate >= startDate && currentDate <= endDate}`);
            }
        }
        
        console.log('\n✅ Database testing completed!');
        
    } catch (error) {
        console.error('❌ Error during testing:', error);
    } finally {
        await sql.close();
    }
}

// Run the test
testDiscountQuery(); 