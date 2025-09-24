// Check if the discount schema is properly set up
// Run this with: node check-discount-schema.js

const sql = require('mssql');

// Database configuration - UPDATE THESE VALUES
const config = {
    user: 'sa',
    password: 'your_password_here', // ⚠️ UPDATE THIS WITH YOUR ACTUAL PASSWORD
    server: 'localhost',
    database: 'DesignXcelDB',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function checkDiscountSchema() {
    try {
        console.log('🔍 Checking Discount Schema Setup...\n');
        
        // Connect to database
        const pool = await sql.connect(config);
        console.log('✅ Connected to database successfully\n');
        
        // Check 1: Verify ProductDiscounts table exists
        console.log('📋 Check 1: Verifying ProductDiscounts table...');
        const tableCheck = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = 'ProductDiscounts'
        `);
        
        if (tableCheck.recordset.length > 0) {
            console.log('✅ ProductDiscounts table exists');
        } else {
            console.log('❌ ProductDiscounts table does not exist');
            console.log('💡 You need to run the product_discounts_schema_fixed.sql script');
            return;
        }
        
        // Check 2: Verify table structure
        console.log('\n📋 Check 2: Verifying table structure...');
        const columnsCheck = await pool.request().query(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'ProductDiscounts'
            ORDER BY ORDINAL_POSITION
        `);
        
        console.log('📊 ProductDiscounts table columns:');
        columnsCheck.recordset.forEach(col => {
            console.log(`   - ${col.COLUMN_NAME}: ${col.DATA_TYPE} (${col.IS_NULLABLE === 'YES' ? 'nullable' : 'not null'})`);
        });
        
        // Check 3: Verify stored procedures exist
        console.log('\n📋 Check 3: Verifying stored procedures...');
        const proceduresCheck = await pool.request().query(`
            SELECT ROUTINE_NAME 
            FROM INFORMATION_SCHEMA.ROUTINES 
            WHERE ROUTINE_TYPE = 'PROCEDURE' 
            AND ROUTINE_NAME IN ('sp_AddProductDiscount', 'sp_RemoveProductDiscount', 'sp_GetProductDiscount')
        `);
        
        console.log('📊 Stored procedures found:');
        proceduresCheck.recordset.forEach(proc => {
            console.log(`   ✅ ${proc.ROUTINE_NAME}`);
        });
        
        if (proceduresCheck.recordset.length < 3) {
            console.log('❌ Some stored procedures are missing');
            console.log('💡 You need to run the product_discounts_schema_fixed.sql script');
        }
        
        // Check 4: Verify view exists
        console.log('\n📋 Check 4: Verifying view...');
        const viewCheck = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.VIEWS 
            WHERE TABLE_NAME = 'vw_ProductsWithDiscounts'
        `);
        
        if (viewCheck.recordset.length > 0) {
            console.log('✅ vw_ProductsWithDiscounts view exists');
        } else {
            console.log('❌ vw_ProductsWithDiscounts view does not exist');
            console.log('💡 You need to run the product_discounts_schema_fixed.sql script');
        }
        
        // Check 5: Check if there are any products
        console.log('\n📋 Check 5: Checking products...');
        const productsCheck = await pool.request().query(`
            SELECT COUNT(*) as totalProducts,
                   SUM(CASE WHEN IsFeatured = 1 THEN 1 ELSE 0 END) as featuredProducts
            FROM Products 
            WHERE IsActive = 1
        `);
        
        const productStats = productsCheck.recordset[0];
        console.log(`📊 Total active products: ${productStats.totalProducts}`);
        console.log(`📊 Featured products: ${productStats.featuredProducts}`);
        
        if (productStats.totalProducts === 0) {
            console.log('❌ No active products found');
            console.log('💡 You need to add some products first');
        }
        
        if (productStats.featuredProducts === 0) {
            console.log('❌ No featured products found');
            console.log('💡 You need to mark some products as featured');
        }
        
        // Check 6: Check if there are any discounts
        console.log('\n📋 Check 6: Checking existing discounts...');
        const discountsCheck = await pool.request().query(`
            SELECT COUNT(*) as totalDiscounts,
                   SUM(CASE WHEN IsActive = 1 THEN 1 ELSE 0 END) as activeDiscounts
            FROM ProductDiscounts
        `);
        
        const discountStats = discountsCheck.recordset[0];
        console.log(`📊 Total discounts: ${discountStats.totalDiscounts}`);
        console.log(`📊 Active discounts: ${discountStats.activeDiscounts}`);
        
        if (discountStats.totalDiscounts > 0) {
            // Show existing discounts
            const existingDiscounts = await pool.request().query(`
                SELECT pd.*, p.Name as ProductName
                FROM ProductDiscounts pd
                INNER JOIN Products p ON pd.ProductID = p.ProductID
                ORDER BY pd.CreatedAt DESC
            `);
            
            console.log('\n📊 Existing discounts:');
            existingDiscounts.recordset.forEach((discount, index) => {
                console.log(`${index + 1}. ${discount.ProductName} (ID: ${discount.ProductID})`);
                console.log(`   - Type: ${discount.DiscountType}`);
                console.log(`   - Value: ${discount.DiscountValue}`);
                console.log(`   - Start: ${discount.StartDate}`);
                console.log(`   - End: ${discount.EndDate}`);
                console.log(`   - Active: ${discount.IsActive}`);
            });
        }
        
        console.log('\n✅ Schema check completed!');
        
        // Summary
        console.log('\n📝 Summary:');
        if (tableCheck.recordset.length > 0 && proceduresCheck.recordset.length >= 3 && viewCheck.recordset.length > 0) {
            console.log('✅ Database schema is properly set up');
        } else {
            console.log('❌ Database schema needs to be set up');
            console.log('💡 Run the product_discounts_schema_fixed.sql script');
        }
        
        if (productStats.featuredProducts > 0) {
            console.log('✅ You have featured products to test with');
        } else {
            console.log('❌ No featured products - mark some products as featured');
        }
        
    } catch (error) {
        console.error('❌ Schema check failed:', error.message);
        console.log('\n💡 Make sure to:');
        console.log('1. Update the database password in this script');
        console.log('2. Ensure SQL Server is running');
        console.log('3. Verify the database name is correct');
    } finally {
        await sql.close();
        console.log('\n🔌 Database connection closed');
    }
}

// Run the check
checkDiscountSchema().catch(console.error);
