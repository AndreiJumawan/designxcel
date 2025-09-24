// API Routes for Frontend
const express = require('express');
const sql = require('mssql');

module.exports = function(sql, pool) {
    const router = express.Router();

    // --- Product Reviews API Endpoints ---
    // Get reviews for a specific product
    router.get('/api/products/:productId/reviews', async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);
            console.log('Backend: Fetching reviews for product ID:', productId);
            
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .execute('GetProductReviews');
            
            console.log('Backend: Reviews query result:', result.recordset);
            
            res.json({
                success: true,
                reviews: result.recordset
            });
        } catch (err) {
            console.error('Backend: Error fetching product reviews:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch reviews', 
                details: err.message 
            });
        }
    });

    // Add a new review for a product
    router.post('/api/products/:productId/reviews', async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);
            const { rating, comment, customerId } = req.body;
            
            console.log('Backend: Adding review for product ID:', productId, 'Data:', { rating, comment, customerId });
            
            // Validate input
            if (!rating || rating < 1 || rating > 5) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Rating must be between 1 and 5' 
                });
            }
            
            if (!comment || comment.trim().length === 0) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Comment is required' 
                });
            }
            
            if (!customerId) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Customer ID is required' 
                });
            }
            
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .input('customerId', sql.Int, customerId)
                .input('rating', sql.Int, rating)
                .input('comment', sql.NVarChar, comment.trim())
                .execute('AddProductReview');
            
            console.log('Backend: Review added successfully:', result.recordset[0]);
            
            res.json({
                success: true,
                review: result.recordset[0]
            });
        } catch (err) {
            console.error('Backend: Error adding product review:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to add review', 
                details: err.message 
            });
        }
    });

    // Get review statistics for a product
    router.get('/api/products/:productId/reviews/stats', async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);
            
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .execute('GetProductReviewStats');
            
            const stats = result.recordset[0];
            
            // Format the response
            const response = {
                success: true,
                stats: {
                    averageRating: stats.AverageRating ? Math.round(stats.AverageRating * 10) / 10 : 0,
                    totalReviews: stats.TotalReviews || 0,
                    ratingDistribution: {
                        5: stats.FiveStarCount || 0,
                        4: stats.FourStarCount || 0,
                        3: stats.ThreeStarCount || 0,
                        2: stats.TwoStarCount || 0,
                        1: stats.OneStarCount || 0
                    }
                }
            };
            
            res.json(response);
        } catch (err) {
            console.error('Error fetching review statistics:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch review statistics', 
                details: err.message 
            });
        }
    });

    // --- Products API for Frontend ---
    // Get all products
    router.get('/api/products', async (req, res) => {
        try {
            // First check if ProductReviews table exists
            const tableCheck = await pool.request().query(`
                SELECT TABLE_NAME 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'ProductReviews'
            `);
            
            // Also check if ProductDiscounts table exists
            const discountTableCheck = await pool.request().query(`
                SELECT TABLE_NAME 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'ProductDiscounts'
            `);
            
            console.log('ProductReviews table exists:', tableCheck.recordset.length > 0);
            console.log('ProductDiscounts table exists:', discountTableCheck.recordset.length > 0);
            
            let query;
            if (tableCheck.recordset.length > 0) {
                // ProductReviews table exists, use the full query with ratings and discounts
                query = `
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
                        p.IsFeatured as featured,
                        COALESCE(AVG(CAST(pr.Rating AS FLOAT)), 0) as averageRating,
                        COUNT(pr.ReviewID) as reviewCount,
                        pd.DiscountID,
                        pd.DiscountType,
                        pd.DiscountValue,
                        pd.StartDate as discountStartDate,
                        pd.EndDate as discountEndDate,
                        CASE 
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'percentage' THEN 
                                p.Price - (p.Price * pd.DiscountValue / 100)
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'fixed' THEN 
                                CASE WHEN p.Price - pd.DiscountValue < 0 THEN 0 ELSE p.Price - pd.DiscountValue END
                            ELSE p.Price
                        END as discountedPrice,
                        CASE 
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'percentage' THEN 
                                p.Price * pd.DiscountValue / 100
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'fixed' THEN 
                                CASE WHEN pd.DiscountValue > p.Price THEN p.Price ELSE pd.DiscountValue END
                            ELSE 0
                        END as discountAmount
                    FROM Products p
                    LEFT JOIN ProductReviews pr ON p.ProductID = pr.ProductID AND pr.IsActive = 1
                    LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                        AND pd.IsActive = 1 
                        AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                    WHERE p.IsActive = 1
                    GROUP BY 
                        p.ProductID, p.Name, p.Description, p.Price, p.StockQuantity, 
                        p.Category, p.ImageURL, p.DateAdded, p.IsActive, p.IsFeatured,
                        pd.DiscountID, pd.DiscountType, pd.DiscountValue, pd.StartDate, pd.EndDate
                    ORDER BY p.IsFeatured DESC, p.DateAdded DESC
                `;
            } else {
                // ProductReviews table doesn't exist, use basic query with discounts
                query = `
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
                        p.IsFeatured as featured,
                        0 as averageRating,
                        0 as reviewCount,
                        pd.DiscountID,
                        pd.DiscountType,
                        pd.DiscountValue,
                        pd.StartDate as discountStartDate,
                        pd.EndDate as discountEndDate,
                        CASE 
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'percentage' THEN 
                                p.Price - (p.Price * pd.DiscountValue / 100)
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'fixed' THEN 
                                CASE WHEN p.Price - pd.DiscountValue < 0 THEN 0 ELSE p.Price - pd.DiscountValue END
                            ELSE p.Price
                        END as discountedPrice,
                        CASE 
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'percentage' THEN 
                                p.Price * pd.DiscountValue / 100
                            WHEN pd.DiscountID IS NOT NULL AND pd.DiscountType = 'fixed' THEN 
                                CASE WHEN pd.DiscountValue > p.Price THEN p.Price ELSE pd.DiscountValue END
                            ELSE 0
                        END as discountAmount
                    FROM Products p
                    LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                        AND pd.IsActive = 1 
                        AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                    WHERE p.IsActive = 1
                    ORDER BY p.IsFeatured DESC, p.DateAdded DESC
                `;
            }
            
            console.log('Executing query:', query.substring(0, 100) + '...');
            
            let result;
            try {
                result = await pool.request().query(query);
                console.log('Query executed successfully. Records returned:', result.recordset.length);
            } catch (queryError) {
                console.error('Complex query failed, trying simple fallback:', queryError.message);
                
                // Fallback to simple query without discounts
                const fallbackQuery = `
                    SELECT 
                        ProductID as id,
                        Name as name,
                        Description as description,
                        Price as price,
                        StockQuantity as stockQuantity,
                        Category as categoryName,
                        ImageURL as images,
                        DateAdded as dateAdded,
                        IsActive as isActive,
                        IsFeatured as featured,
                        0 as averageRating,
                        0 as reviewCount,
                        NULL as DiscountID,
                        NULL as DiscountType,
                        NULL as DiscountValue,
                        NULL as discountStartDate,
                        NULL as discountEndDate,
                        Price as discountedPrice,
                        0 as discountAmount
                    FROM Products 
                    WHERE IsActive = 1
                    ORDER BY IsFeatured DESC, DateAdded DESC
                `;
                
                console.log('Executing fallback query...');
                result = await pool.request().query(fallbackQuery);
                console.log('Fallback query executed. Records returned:', result.recordset.length);
            }
            
            // Process images - convert single image URL to array
            const products = result.recordset.map(product => {
                const specifications = {};

                // Process discount information
                const hasDiscount = product.DiscountID && product.DiscountType && product.DiscountValue;
                const discountInfo = hasDiscount ? {
                    discountId: product.DiscountID,
                    discountType: product.DiscountType,
                    discountValue: product.DiscountValue,
                    startDate: product.discountStartDate,
                    endDate: product.discountEndDate,
                    discountedPrice: product.discountedPrice,
                    discountAmount: product.discountAmount
                } : null;

                return {
                    ...product,
                    images: product.images ? [product.images] : [],
                    specifications,
                    rating: Math.round(product.averageRating * 10) / 10,
                    reviews: product.reviewCount || 0,
                    hasDiscount: !!hasDiscount,
                    discountInfo: discountInfo
                };
            });
            
            console.log('Products processed successfully. Final count:', products.length);
            
            res.json({
                success: true,
                products: products
            });
        } catch (err) {
            console.error('Error fetching products:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch products', 
                details: err.message 
            });
        }
    });

    // Simple test endpoint to check basic products
    router.get('/api/products/test', async (req, res) => {
        try {
            console.log('Testing basic products query...');
            
            // Simple query to check if Products table has data
            const result = await pool.request().query(`
                SELECT TOP 5
                    ProductID as id,
                    Name as name,
                    Price as price,
                    Category as categoryName,
                    IsActive as isActive
                FROM Products
            `);
            
            console.log('Basic test query returned:', result.recordset.length, 'records');
            
            res.json({
                success: true,
                message: 'Basic products test successful',
                count: result.recordset.length,
                sample: result.recordset[0] || null
            });
        } catch (err) {
            console.error('Basic products test failed:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Basic products test failed', 
                details: err.message 
            });
        }
    });

    // Get product by ID
    router.get('/api/products/:id', async (req, res) => {
        try {
            const productId = parseInt(req.params.id);
            
            // First check if ProductReviews table exists
            const tableCheck = await pool.request().query(`
                SELECT TABLE_NAME 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'ProductReviews'
            `);
            
            let query;
            if (tableCheck.recordset.length > 0) {
                // ProductReviews table exists, use the full query with ratings
                query = `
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
                        NULL as specifications,
                        p.IsFeatured as featured,
                        COALESCE(AVG(CAST(pr.Rating AS FLOAT)), 0) as averageRating,
                        COUNT(pr.ReviewID) as reviewCount,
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
                    LEFT JOIN ProductReviews pr ON p.ProductID = pr.ProductID AND pr.IsActive = 1
                    LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID AND pd.IsActive = 1
                    WHERE p.ProductID = @productId AND p.IsActive = 1
                    GROUP BY 
                        p.ProductID, p.Name, p.Description, p.Price, p.StockQuantity, 
                        p.Category, p.ImageURL, p.DateAdded, p.IsActive, p.IsFeatured,
                        pd.DiscountID, pd.DiscountType, pd.DiscountValue, pd.StartDate, pd.EndDate
                `;
            } else {
                // ProductReviews table doesn't exist, use basic query
                query = `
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
                        NULL as specifications,
                        p.IsFeatured as featured,
                        0 as averageRating,
                        0 as reviewCount,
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
                    LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID AND pd.IsActive = 1
                    WHERE p.ProductID = @productId AND p.IsActive = 1
                `;
            }
            
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .query(query);
            
            if (result.recordset.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: 'Product not found'
                });
            }
            
            const product = result.recordset[0];
            
            // Process images - convert single image URL to array
            product.images = product.images ? [product.images] : [];
            
            // Safely parse specifications JSON
            let specifications = {};
            if (product.specifications && product.specifications.trim()) {
                try {
                    specifications = JSON.parse(product.specifications);
                } catch (parseError) {
                    console.warn(`Failed to parse specifications for product ${product.id}:`, parseError.message);
                    // If JSON parsing fails, try to create a basic specification object
                    specifications = {
                        dimensions: product.specifications,
                        note: 'Specifications data may be incomplete'
                    };
                }
            }
            product.specifications = specifications;
            
            // Add rating and review data
            product.rating = Math.round(product.averageRating * 10) / 10;
            product.reviews = product.reviewCount || 0;
            
            // Add discount information
            product.hasDiscount = !!product.DiscountID;
            product.discountInfo = product.DiscountID ? {
                discountType: product.DiscountType,
                discountValue: product.DiscountValue,
                discountStartDate: product.discountStartDate,
                discountEndDate: product.discountEndDate,
                discountedPrice: product.discountedPrice,
                discountAmount: product.discountAmount
            } : null;
            
            res.json({
                success: true,
                product: product
            });
        } catch (err) {
            console.error('Error fetching product:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch product', 
                details: err.message 
            });
        }
    });

    // --- Product Variations API Endpoints ---
    // Get variations for a specific product
    router.get('/api/products/:productId/variations', async (req, res) => {
        try {
            const productId = parseInt(req.params.productId);
            console.log('Backend: Fetching variations for product ID:', productId);
            
            // Check if ProductVariations table exists
            const tableCheck = await pool.request().query(`
                SELECT TABLE_NAME 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'ProductVariations'
            `);
            
            if (tableCheck.recordset.length === 0) {
                console.log('ProductVariations table does not exist');
                return res.json({
                    success: true,
                    variations: []
                });
            }
            
            const result = await pool.request()
                .input('productID', sql.Int, productId)
                .query(`
                    SELECT 
                        pv.VariationID as id,
                        pv.ProductID as productId,
                        pv.VariationName as name,
                        pv.Color as color,
                        pv.Quantity as quantity,
                        pv.VariationImageURL as imageUrl,
                        pv.CreatedAt as createdAt,
                        pv.UpdatedAt as updatedAt,
                        pv.IsActive as isActive
                    FROM ProductVariations pv
                    INNER JOIN Products p ON pv.ProductID = p.ProductID
                    WHERE pv.ProductID = @productID 
                    AND pv.IsActive = 1 
                    AND p.IsActive = 1
                    ORDER BY pv.CreatedAt DESC
                `);
            
            console.log('Backend: Variations query result:', result.recordset.length, 'variations found');
            
            // Process variations data
            const variations = result.recordset.map(variation => ({
                ...variation,
                imageUrl: variation.imageUrl ? `http://localhost:5000${variation.imageUrl}` : null
            }));
            
            res.json({
                success: true,
                variations: variations
            });
        } catch (err) {
            console.error('Backend: Error fetching product variations:', err);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to fetch variations', 
                details: err.message 
            });
        }
    });

    // --- Simple Checkout endpoint (deducts stock) ---
    router.post('/api/checkout', async (req, res) => {
        const { productId, quantity, variationId } = req.body || {};
        try {
            if (!productId || !quantity || quantity <= 0) {
                return res.status(400).json({ success: false, message: 'Invalid checkout payload.' });
            }

            await pool.connect();
            const tx = new sql.Transaction(pool);
            await tx.begin();
            try {
                const reqTx = new sql.Request(tx);
                const qty = parseInt(quantity);

                if (variationId) {
                    // Deduct from variation stock only
                    const varRow = await reqTx
                        .input('variationID', sql.Int, parseInt(variationId))
                        .query('SELECT VariationID, ProductID, Quantity FROM ProductVariations WITH (ROWLOCK, UPDLOCK) WHERE VariationID = @variationID AND IsActive = 1');
                    if (varRow.recordset.length === 0) {
                        await tx.rollback();
                        return res.status(404).json({ success: false, message: 'Variation not found.' });
                    }
                    const currentVarQty = parseInt(varRow.recordset[0].Quantity) || 0;
                    if (currentVarQty < qty) {
                        await tx.rollback();
                        return res.status(400).json({ success: false, message: 'Insufficient variation stock.' });
                    }
                    await reqTx
                        .input('qty', sql.Int, qty)
                        .input('variationID2', sql.Int, parseInt(variationId))
                        .query('UPDATE ProductVariations SET Quantity = Quantity - @qty, UpdatedAt = GETDATE() WHERE VariationID = @variationID2');

                    await tx.commit();
                    return res.json({ success: true, message: 'Checkout successful.', deductedFrom: 'variation', remaining: currentVarQty - qty });
                } else {
                    // Deduct from product stock
                    const prodRow = await reqTx
                        .input('productID', sql.Int, parseInt(productId))
                        .query('SELECT ProductID, StockQuantity FROM Products WITH (ROWLOCK, UPDLOCK) WHERE ProductID = @productID AND IsActive = 1');
                    if (prodRow.recordset.length === 0) {
                        await tx.rollback();
                        return res.status(404).json({ success: false, message: 'Product not found.' });
                    }
                    const currentStock = parseInt(prodRow.recordset[0].StockQuantity) || 0;
                    if (currentStock < qty) {
                        await tx.rollback();
                        return res.status(400).json({ success: false, message: 'Insufficient product stock.' });
                    }
                    await reqTx
                        .input('qty', sql.Int, qty)
                        .input('productID2', sql.Int, parseInt(productId))
                        .query('UPDATE Products SET StockQuantity = StockQuantity - @qty WHERE ProductID = @productID2');

                    await tx.commit();
                    return res.json({ success: true, message: 'Checkout successful.', deductedFrom: 'product', remaining: currentStock - qty });
                }
            } catch (innerErr) {
                try { await tx.rollback(); } catch (_) {}
                console.error('Checkout transaction failed:', innerErr);
                return res.status(500).json({ success: false, message: 'Checkout failed', details: innerErr.message });
            }
        } catch (err) {
            console.error('Checkout error:', err);
            return res.status(500).json({ success: false, message: 'Checkout error', details: err.message });
        }
    });

    return router;
};