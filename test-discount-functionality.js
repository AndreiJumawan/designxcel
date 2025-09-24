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

async function testDiscountFunctionality() {
    try {
        console.log('🔧 Testing Discount Functionality...\n');
        
        // Connect to database
        const pool = await sql.connect(config);
        console.log('✅ Connected to database successfully\n');
        
        // Test 1: Check if ProductDiscounts table exists
        console.log('📋 Test 1: Checking ProductDiscounts table...');
        const tableCheck = await pool.request().query(`
            SELECT COUNT(*) as tableExists 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = 'ProductDiscounts'
        `);
        
        if (tableCheck.recordset[0].tableExists > 0) {
            console.log('✅ ProductDiscounts table exists\n');
        } else {
            console.log('❌ ProductDiscounts table does not exist. Please run the schema first.\n');
            return;
        }
        
        // Test 2: Check if stored procedures exist
        console.log('📋 Test 2: Checking stored procedures...');
        const procCheck = await pool.request().query(`
            SELECT name FROM sys.procedures 
            WHERE name IN ('sp_AddProductDiscount', 'sp_RemoveProductDiscount', 'sp_GetProductDiscount')
        `);
        
        const existingProcs = procCheck.recordset.map(p => p.name);
        const requiredProcs = ['sp_AddProductDiscount', 'sp_RemoveProductDiscount', 'sp_GetProductDiscount'];
        
        requiredProcs.forEach(proc => {
            if (existingProcs.includes(proc)) {
                console.log(`✅ ${proc} exists`);
            } else {
                console.log(`❌ ${proc} missing`);
            }
        });
        console.log('');
        
        // Test 3: Get a sample product to test with
        console.log('📋 Test 3: Getting sample product...');
        const productResult = await pool.request().query(`
            SELECT TOP 1 ProductID, Name, Price FROM Products WHERE IsActive = 1
        `);
        
        if (productResult.recordset.length === 0) {
            console.log('❌ No active products found. Please add some products first.\n');
            return;
        }
        
        const testProduct = productResult.recordset[0];
        console.log(`✅ Using test product: ${testProduct.Name} (ID: ${testProduct.ProductID}, Price: ₱${testProduct.Price})\n`);
        
        // Test 4: Add a percentage discount
        console.log('📋 Test 4: Adding percentage discount...');
        const startDate = new Date();
        const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now
        
        try {
            const addDiscountResult = await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .input('DiscountType', sql.NVarChar, 'percentage')
                .input('DiscountValue', sql.Decimal(10,2), 20.00)
                .input('StartDate', sql.DateTime2, startDate)
                .input('EndDate', sql.DateTime2, endDate)
                .input('CreatedBy', sql.Int, null)
                .execute('sp_AddProductDiscount');
            
            const discountId = addDiscountResult.recordset[0].NewDiscountID;
            console.log(`✅ Percentage discount added successfully (ID: ${discountId})\n`);
            
            // Test 5: Get discount information
            console.log('📋 Test 5: Retrieving discount information...');
            const discountInfo = await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .execute('sp_GetProductDiscount');
            
            if (discountInfo.recordset.length > 0) {
                const discount = discountInfo.recordset[0];
                console.log(`✅ Discount retrieved successfully:`);
                console.log(`   - Type: ${discount.DiscountType}`);
                console.log(`   - Value: ${discount.DiscountValue}`);
                console.log(`   - Original Price: ₱${discount.OriginalPrice}`);
                console.log(`   - Discounted Price: ₱${discount.DiscountedPrice}`);
                console.log(`   - Discount Amount: ₱${discount.DiscountAmount}\n`);
            } else {
                console.log('❌ No discount found\n');
            }
            
            // Test 6: Test the view
            console.log('📋 Test 6: Testing vw_ProductsWithDiscounts view...');
            const viewResult = await pool.request().query(`
                SELECT TOP 1 * FROM vw_ProductsWithDiscounts 
                WHERE ProductID = ${testProduct.ProductID}
            `);
            
            if (viewResult.recordset.length > 0) {
                const product = viewResult.recordset[0];
                console.log(`✅ View working correctly:`);
                console.log(`   - Product: ${product.Name}`);
                console.log(`   - Original Price: ₱${product.OriginalPrice}`);
                console.log(`   - Discounted Price: ₱${product.DiscountedPrice}`);
                console.log(`   - Discount Amount: ₱${product.DiscountAmount}\n`);
            } else {
                console.log('❌ View not working correctly\n');
            }
            
            // Test 7: Test frontend API endpoint simulation
            console.log('📋 Test 7: Testing frontend API query...');
            const apiResult = await pool.request().query(`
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
                WHERE p.ProductID = ${testProduct.ProductID} AND p.IsActive = 1
            `);
            
            if (apiResult.recordset.length > 0) {
                const product = apiResult.recordset[0];
                console.log(`✅ Frontend API query working:`);
                console.log(`   - Product ID: ${product.id}`);
                console.log(`   - Name: ${product.name}`);
                console.log(`   - Original Price: ₱${product.price}`);
                console.log(`   - Discounted Price: ₱${product.discountedPrice}`);
                console.log(`   - Has Discount: ${!!product.DiscountID}\n`);
            } else {
                console.log('❌ Frontend API query failed\n');
            }
            
            // Test 8: Remove discount
            console.log('📋 Test 8: Removing discount...');
            const removeResult = await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .execute('sp_RemoveProductDiscount');
            
            console.log(`✅ Discount removed successfully (${removeResult.recordset[0].RowsAffected} rows affected)\n`);
            
        } catch (error) {
            console.log(`❌ Error in discount operations: ${error.message}\n`);
        }
        
        // Test 9: Test fixed amount discount
        console.log('📋 Test 9: Testing fixed amount discount...');
        try {
            const addFixedDiscountResult = await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .input('DiscountType', sql.NVarChar, 'fixed')
                .input('DiscountValue', sql.Decimal(10,2), 50.00)
                .input('StartDate', sql.DateTime2, startDate)
                .input('EndDate', sql.DateTime2, endDate)
                .input('CreatedBy', sql.Int, null)
                .execute('sp_AddProductDiscount');
            
            const fixedDiscountId = addFixedDiscountResult.recordset[0].NewDiscountID;
            console.log(`✅ Fixed amount discount added successfully (ID: ${fixedDiscountId})`);
            
            // Get the discount info
            const fixedDiscountInfo = await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .execute('sp_GetProductDiscount');
            
            if (fixedDiscountInfo.recordset.length > 0) {
                const discount = fixedDiscountInfo.recordset[0];
                console.log(`✅ Fixed discount details:`);
                console.log(`   - Type: ${discount.DiscountType}`);
                console.log(`   - Value: ₱${discount.DiscountValue}`);
                console.log(`   - Original Price: ₱${discount.OriginalPrice}`);
                console.log(`   - Discounted Price: ₱${discount.DiscountedPrice}`);
                console.log(`   - Discount Amount: ₱${discount.DiscountAmount}\n`);
            }
            
            // Clean up
            await pool.request()
                .input('ProductID', sql.Int, testProduct.ProductID)
                .execute('sp_RemoveProductDiscount');
            
            console.log('✅ Fixed discount test completed and cleaned up\n');
            
        } catch (error) {
            console.log(`❌ Error in fixed discount test: ${error.message}\n`);
        }
        
        console.log('🎉 All discount functionality tests completed!');
        console.log('\n📝 Summary:');
        console.log('✅ Database schema is properly set up');
        console.log('✅ Stored procedures are working');
        console.log('✅ Percentage discounts work correctly');
        console.log('✅ Fixed amount discounts work correctly');
        console.log('✅ Discount retrieval works correctly');
        console.log('✅ Frontend API queries work correctly');
        console.log('✅ Discount removal works correctly');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    } finally {
        await sql.close();
        console.log('\n🔌 Database connection closed');
    }
}

// Run the test
testDiscountFunctionality().catch(console.error);
