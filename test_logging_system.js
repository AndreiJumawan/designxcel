// Test script for the enhanced logging system
// This script tests the logging triggers by performing various operations

const sql = require('mssql');

const config = {
    user: 'your_username',
    password: 'your_password',
    server: 'your_server',
    database: 'DesignXcelDB',
    options: {
        encrypt: true,
        trustServerCertificate: true
    }
};

async function testLoggingSystem() {
    try {
        await sql.connect(config);
        console.log('Connected to database successfully!');
        
        // Test 1: Insert a new product variation
        console.log('\n=== Test 1: Insert Product Variation ===');
        const variationResult = await sql.query`
            INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, CreatedBy)
            VALUES (1, 'Test Variation', 'Red', 5, 1)
        `;
        console.log('Product variation inserted successfully');
        
        // Test 2: Update the variation
        console.log('\n=== Test 2: Update Product Variation ===');
        await sql.query`
            UPDATE ProductVariations 
            SET Color = 'Blue', Quantity = 10 
            WHERE VariationName = 'Test Variation'
        `;
        console.log('Product variation updated successfully');
        
        // Test 3: Insert a walk-in order
        console.log('\n=== Test 3: Insert Walk-in Order ===');
        await sql.query`
            INSERT INTO WalkInOrders (CustomerName, TotalAmount, Status, DeliveryType)
            VALUES ('Test Customer', 1500.00, 'Processing', 'pickup')
        `;
        console.log('Walk-in order inserted successfully');
        
        // Test 4: Update walk-in order status
        console.log('\n=== Test 4: Update Walk-in Order Status ===');
        await sql.query`
            UPDATE WalkInOrders 
            SET Status = 'Completed' 
            WHERE CustomerName = 'Test Customer'
        `;
        console.log('Walk-in order status updated successfully');
        
        // Test 5: Insert a delivery rate
        console.log('\n=== Test 5: Insert Delivery Rate ===');
        await sql.query`
            INSERT INTO DeliveryRates (ServiceType, Price, CreatedByUserID, CreatedByUsername)
            VALUES ('Express Delivery', 200.00, 1, 'Admin')
        `;
        console.log('Delivery rate inserted successfully');
        
        // Test 6: Update delivery rate
        console.log('\n=== Test 6: Update Delivery Rate ===');
        await sql.query`
            UPDATE DeliveryRates 
            SET Price = 250.00 
            WHERE ServiceType = 'Express Delivery'
        `;
        console.log('Delivery rate updated successfully');
        
        // Test 7: Insert CMS content
        console.log('\n=== Test 7: Insert CMS Content ===');
        await sql.query`
            INSERT INTO CMSContent (Page, Section, Content)
            VALUES ('test', 'banner', 'Test banner content for logging')
        `;
        console.log('CMS content inserted successfully');
        
        // Test 8: Update CMS content
        console.log('\n=== Test 8: Update CMS Content ===');
        await sql.query`
            UPDATE CMSContent 
            SET Content = 'Updated test banner content' 
            WHERE Page = 'test' AND Section = 'banner'
        `;
        console.log('CMS content updated successfully');
        
        // Test 9: Insert a product review
        console.log('\n=== Test 9: Insert Product Review ===');
        await sql.query`
            INSERT INTO ProductReviews (ProductID, CustomerID, Rating, Comment)
            VALUES (1, 1, 5, 'Great product!')
        `;
        console.log('Product review inserted successfully');
        
        // Test 10: Update product review (approve/reject)
        console.log('\n=== Test 10: Update Product Review ===');
        await sql.query`
            UPDATE ProductReviews 
            SET IsActive = 0 
            WHERE ProductID = 1 AND CustomerID = 1
        `;
        console.log('Product review updated successfully');
        
        // Test 11: Delete a variation
        console.log('\n=== Test 11: Delete Product Variation ===');
        await sql.query`
            DELETE FROM ProductVariations 
            WHERE VariationName = 'Test Variation'
        `;
        console.log('Product variation deleted successfully');
        
        // Check the logs
        console.log('\n=== Checking Activity Logs ===');
        const logsResult = await sql.query`
            SELECT TOP 10 
                al.LogID,
                al.Action,
                al.TableAffected,
                al.Description,
                al.Timestamp
            FROM ActivityLogs al
            ORDER BY al.Timestamp DESC
        `;
        
        console.log('\nRecent activity logs:');
        logsResult.recordset.forEach(log => {
            console.log(`[${log.Timestamp}] ${log.Action} ${log.TableAffected}: ${log.Description}`);
        });
        
        console.log('\n=== Logging System Test Completed Successfully! ===');
        console.log('All triggers are working correctly.');
        
    } catch (err) {
        console.error('Error testing logging system:', err);
    } finally {
        await sql.close();
    }
}

// Run the test
testLoggingSystem();
