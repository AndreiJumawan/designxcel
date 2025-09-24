// Comprehensive test to check the complete discount flow
const sql = require('mssql');

const config = {
    user: 'sa',
    password: 'Admin123!',
    server: 'localhost',
    database: 'DesignExcellDB', // Note: your schema shows DesignExcellDB, not DesignExcellenceDB
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function testCompleteDiscount() {
    try {
        console.log('🔍 Testing Complete Discount Flow...\n');
        
        // Connect to database
        const pool = await sql.connect(config);
        console.log('✅ Connected to database\n');
        
        // Test 1: Check if ProductDiscounts table exists and has data
        console.log('📋 Test 1: Checking ProductDiscounts table...');
        const discountTableCheck = await pool.request().query(`
            SELECT 
                COUNT(*) as totalDiscounts,
                SUM(CASE WHEN IsActive = 1 THEN 1 ELSE 0 END) as activeDiscounts
            FROM ProductDiscounts
        `);
        
        const discountStats = discountTableCheck.recordset[0];
        console.log(`📊 Total discounts: ${discountStats.totalDiscounts}`);
        console.log(`📊 Active discounts: ${discountStats.activeDiscounts}\n`);
        
        if (discountStats.totalDiscounts > 0) {
            // Show all discounts
            const allDiscounts = await pool.request().query(`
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
                ORDER BY pd.DiscountID DESC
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
                console.log('');
            });
        }
        
        // Test 2: Check the exact query that the frontend API uses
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
                        CASE WHEN pd.DiscountValue > p.Price THEN p.Price ELSE pd.DiscountValue END
                    ELSE 0
                END as discountAmount
            FROM Products p
            LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                AND pd.IsActive = 1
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
                console.log(`   - Original Price: ₱${product.price}`);
                console.log(`   - Discounted Price: ₱${product.discountedPrice}`);
                console.log(`   - Discount Amount: ₱${product.discountAmount}`);
                console.log('');
            });
        } else {
            console.log('❌ No products with discount info found');
            
            // Check what's happening with the JOIN
            console.log('\n📋 Checking JOIN issue...');
            const joinTest = await pool.request().query(`
                SELECT 
                    p.ProductID,
                    p.Name,
                    pd.DiscountID,
                    pd.IsActive as DiscountIsActive
                FROM Products p
                LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                    AND pd.IsActive = 1
                WHERE p.IsActive = 1
                ORDER BY p.ProductID DESC
            `);
            
            console.log(`📊 JOIN test returned: ${joinTest.recordset.length} products`);
            const productsWithJoin = joinTest.recordset.filter(p => p.DiscountID);
            console.log(`🎯 Products with JOIN: ${productsWithJoin.length}`);
            
            if (productsWithJoin.length === 0) {
                console.log('\n❌ JOIN is not working. Checking ProductDiscounts data...');
                const discountData = await pool.request().query(`
                    SELECT TOP 5 * FROM ProductDiscounts ORDER BY DiscountID DESC
                `);
                
                if (discountData.recordset.length > 0) {
                    console.log('\n📋 ProductDiscounts data:');
                    discountData.recordset.forEach((discount, index) => {
                        console.log(`${index + 1}. ProductID: ${discount.ProductID}, IsActive: ${discount.IsActive}, Type: ${discount.DiscountType}, Value: ${discount.DiscountValue}`);
                    });
                } else {
                    console.log('❌ No data in ProductDiscounts table');
                }
            }
        }
        
        // Test 3: Check if there are any date-related issues
        console.log('\n📋 Test 3: Checking date-related issues...');
        const now = new Date();
        console.log(`Current date: ${now.toISOString()}`);
        
        if (discountStats.activeDiscounts > 0) {
            const dateCheck = await pool.request().query(`
                SELECT 
                    pd.ProductID,
                    pd.StartDate,
                    pd.EndDate,
                    p.Name as ProductName,
                    CASE 
                        WHEN GETDATE() BETWEEN pd.StartDate AND pd.EndDate THEN 'Current'
                        WHEN GETDATE() < pd.StartDate THEN 'Future'
                        WHEN GETDATE() > pd.EndDate THEN 'Expired'
                        ELSE 'Unknown'
                    END as DateStatus
                FROM ProductDiscounts pd
                INNER JOIN Products p ON pd.ProductID = p.ProductID
                WHERE pd.IsActive = 1
            `);
            
            console.log('\n📋 Date status for active discounts:');
            dateCheck.recordset.forEach((discount, index) => {
                console.log(`${index + 1}. ${discount.ProductName} (ID: ${discount.ProductID})`);
                console.log(`   - Start: ${discount.StartDate}`);
                console.log(`   - End: ${discount.EndDate}`);
                console.log(`   - Status: ${discount.DateStatus}`);
                console.log('');
            });
        }
        
        console.log('\n✅ Complete discount testing finished!');
        
    } catch (error) {
        console.error('❌ Error during testing:', error);
    } finally {
        await sql.close();
    }
}

// Run the test
testCompleteDiscount(); 