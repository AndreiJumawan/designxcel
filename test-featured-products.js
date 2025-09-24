const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
    server: process.env.DB_SERVER,
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function testFeaturedProducts() {
    let pool;
    try {
        pool = await sql.connect(dbConfig);
        console.log('Connected to database');

        // Get current featured products
        console.log('\n=== Current Featured Products ===');
        const featuredResult = await pool.request().query('SELECT ProductID, Name, IsFeatured FROM Products WHERE IsFeatured = 1');
        featuredResult.recordset.forEach(product => {
            console.log(`- ${product.Name} (ID: ${product.ProductID})`);
        });

        // Get a product to toggle
        const productResult = await pool.request().query('SELECT TOP 1 ProductID, Name, IsFeatured FROM Products ORDER BY ProductID');
        const testProduct = productResult.recordset[0];
        
        if (!testProduct) {
            console.log('No products found in database');
            return;
        }

        console.log(`\n=== Testing with Product: ${testProduct.Name} (ID: ${testProduct.ProductID}) ===`);
        console.log(`Current featured status: ${testProduct.IsFeatured}`);

        // Toggle the featured status
        const newStatus = !testProduct.IsFeatured;
        await pool.request()
            .input('isFeatured', sql.Bit, newStatus ? 1 : 0)
            .input('productId', sql.Int, testProduct.ProductID)
            .query('UPDATE Products SET IsFeatured = @isFeatured WHERE ProductID = @productId');

        console.log(`Updated featured status to: ${newStatus}`);

        // Verify the change
        const verifyResult = await pool.request()
            .input('productId', sql.Int, testProduct.ProductID)
            .query('SELECT ProductID, Name, IsFeatured FROM Products WHERE ProductID = @productId');
        
        const updatedProduct = verifyResult.recordset[0];
        console.log(`Verified featured status: ${updatedProduct.IsFeatured}`);

        // Show updated featured products list
        console.log('\n=== Updated Featured Products ===');
        const updatedFeaturedResult = await pool.request().query('SELECT ProductID, Name, IsFeatured FROM Products WHERE IsFeatured = 1');
        updatedFeaturedResult.recordset.forEach(product => {
            console.log(`- ${product.Name} (ID: ${product.ProductID})`);
        });

        console.log('\n✅ Test completed successfully!');
        console.log('Now check the frontend homepage to see if the featured products have updated.');

    } catch (err) {
        console.error('Database error:', err);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

testFeaturedProducts(); 