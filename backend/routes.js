const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sql = require('mssql');
const nodemailer = require('nodemailer');

module.exports = function(sql, pool) {
    const router = express.Router();

    // Middleware to check if user is logged in
    function isAuthenticated(req, res, next) {
        if (req.session.user) {
            return next();
        }
        req.flash('error', 'Please log in to access this page.');
        res.redirect('/login');
    }

    // Middleware to check user role
    function hasRole(role) {
        return function(req, res, next) {
            if (req.session.user && req.session.user.role === role) {
                return next();
            }
            req.flash('error', 'You do not have permission to access this page.');
            res.redirect('/login'); // Or a different unauthorized page
        };
    }

    // Multer storage config
    const uploadDir = path.join(__dirname, 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
        console.log('Created uploads directory:', uploadDir);
    }
    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadDir);
        },
        filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, uniqueSuffix + '-' + file.originalname);
        }
    });
    const upload = multer({ storage: storage });

    // Admin route
    router.get('/Employee/AdminIndex', isAuthenticated, hasRole('Admin'), (req, res) => {
        res.render('Employee/Admin/AdminIndex', { user: req.session.user });
    });

    // Transaction Manager route
    router.get('/Employee/TransactionManager', isAuthenticated, hasRole('TransactionManager'), (req, res) => {
        res.render('Employee/Transaction/TransactionManager', { user: req.session.user });
    });

    // Inventory Manager route
    router.get('/Employee/InventoryManager', isAuthenticated, hasRole('InventoryManager'), (req, res) => {
        res.render('Employee/Inventory/InventoryManager', { user: req.session.user });
    });

    // User Manager route
    router.get('/Employee/UserManager', isAuthenticated, hasRole('UserManager'), (req, res) => {
        res.render('Employee/UserManager/UserManager', { user: req.session.user });
    });

    // User Manager API endpoints
    router.get('/api/user-count', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM Users WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching user count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve user count.', error: err.message });
        }
    });

    // User Manager API endpoints
    router.get('/api/user/categories', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT DISTINCT Category FROM Products WHERE Category IS NOT NULL AND Category != \'\' ORDER BY Category');
            const categories = result.recordset.map(row => row.Category);
            res.json({ success: true, categories });
        } catch (err) {
            console.error('Error fetching categories:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve categories.', error: err.message });
        }
    });

    router.get('/api/user/rawmaterials', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT MaterialID, Name FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching raw materials for API:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve raw materials.', error: err.message });
        }
    });

    router.get('/api/user/products/:productId/materials', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const productId = parseInt(req.params.productId);
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .query(`
                    SELECT pm.ProductID, pm.MaterialID, pm.QuantityRequired, rm.Name
                    FROM ProductMaterials pm
                    JOIN RawMaterials rm ON pm.MaterialID = rm.MaterialID
                    WHERE pm.ProductID = @productId
                `);
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching product materials:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve product materials.', error: err.message });
        }
    });

    router.get('/api/product-count', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching product count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve product count.', error: err.message });
        }
    });

    router.get('/api/material-count', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching material count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve material count.', error: err.message });
        }
    });

    router.get('/api/recent-logs-count', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query("SELECT COUNT(*) as count FROM ActivityLogs WHERE Timestamp >= DATEADD(day, -1, GETDATE())");
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching recent logs count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve recent logs count.', error: err.message });
        }
    });

    router.get('/api/recent-logs', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 10 al.Action, al.TableAffected, al.Timestamp, u.FullName, r.RoleName
                FROM ActivityLogs al
                LEFT JOIN Users u ON al.UserID = u.UserID
                LEFT JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            res.json({ success: true, logs: result.recordset });
        } catch (err) {
            console.error('Error fetching recent logs:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve recent logs.', error: err.message });
        }
    });

    router.get('/Employee/UserManager/UserManAlerts/Data', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query(`
                SELECT ProductID, Name, StockQuantity
                FROM Products
                WHERE StockQuantity <= 15 AND IsActive = 1
                ORDER BY StockQuantity ASC
            `);
            const lowStockProducts = productsResult.recordset;
            const materialsResult = await pool.request().query(`
                SELECT MaterialID, Name, QuantityAvailable, Unit
                FROM RawMaterials
                WHERE QuantityAvailable <= 15 AND IsActive = 1
                ORDER BY QuantityAvailable ASC
            `);
            const lowStockMaterials = materialsResult.recordset;
            res.json({ success: true, products: lowStockProducts, rawMaterials: lowStockMaterials });
        } catch (err) {
            console.error('Error fetching alerts data:', err);
            res.json({ success: false, message: 'Failed to fetch alerts data.' });
        }
    });

    // User Manager sub-page routes
    router.get('/Employee/UserManager/UserManProducts', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;
            
            // Get total count
            const countResult = await pool.request().query('SELECT COUNT(*) as total FROM Products WHERE IsActive = 1');
            const totalProducts = countResult.recordset[0].total;
            const totalPages = Math.ceil(totalProducts / limit);
            
            // Get products with pagination
            const result = await pool.request()
                .input('offset', sql.Int, offset)
                .input('limit', sql.Int, limit)
                .query(`
                    SELECT 
                        p.*,
                        pd.DiscountID,
                        pd.DiscountType,
                        pd.DiscountValue,
                        pd.StartDate as DiscountStartDate,
                        pd.EndDate as DiscountEndDate,
                        pd.IsActive as DiscountIsActive,
                        CASE 
                            WHEN pd.DiscountType = 'percentage' THEN 
                                p.Price - (p.Price * pd.DiscountValue / 100)
                            WHEN pd.DiscountType = 'fixed' THEN 
                                CASE WHEN p.Price - pd.DiscountValue < 0 THEN 0 ELSE p.Price - pd.DiscountValue END
                            ELSE p.Price
                        END as DiscountedPrice,
                        CASE 
                            WHEN pd.DiscountType = 'percentage' THEN 
                                p.Price * pd.DiscountValue / 100
                            WHEN pd.DiscountType = 'fixed' THEN 
                                CASE WHEN pd.DiscountValue > p.Price THEN p.Price ELSE pd.DiscountValue END
                            ELSE 0
                        END as DiscountAmount
                    FROM Products p
                    LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                        AND pd.IsActive = 1 
                        AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                    WHERE p.IsActive = 1
                    ORDER BY p.ProductID DESC
                    OFFSET @offset ROWS
                    FETCH NEXT @limit ROWS ONLY
                `);
            const products = result.recordset;
            res.render('Employee/UserManager/UserManProducts', { user: req.session.user, products, page, totalPages });
        } catch (err) {
            console.error('Error fetching products:', err);
            req.flash('error', 'Could not fetch products.');
            res.render('Employee/UserManager/UserManProducts', { user: req.session.user, products: [], page: 1, totalPages: 1 });
        }
    });

    router.get('/Employee/UserManager/UserManMaterials', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 1');
            const materials = result.recordset;
            res.render('Employee/UserManager/UserManMaterials', { user: req.session.user, materials: materials });
        } catch (err) {
            console.error('Error fetching raw materials:', err);
            req.flash('error', 'Could not fetch raw materials.');
            res.render('Employee/UserManager/UserManMaterials', { user: req.session.user, materials: [] });
        }
    });

    router.get('/Employee/UserManager/UserManAlerts', isAuthenticated, hasRole('UserManager'), (req, res) => {
        res.render('Employee/UserManager/UserManAlerts', { user: req.session.user });
    });

    router.get('/Employee/UserManager/UserManArchived', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT * FROM Products WHERE IsActive = 0');
            const materialsResult = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 0');
            res.render('Employee/UserManager/UserManArchived', {
                user: req.session.user,
                archivedProducts: productsResult.recordset,
                archivedMaterials: materialsResult.recordset
            });
        } catch (err) {
            console.error('Error fetching archived items:', err);
            res.render('Employee/UserManager/UserManArchived', {
                user: req.session.user,
                archivedProducts: [],
                archivedMaterials: []
            });
        }
    });

    router.get('/Employee/UserManager/UserManManUsers', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.*, r.RoleName 
                FROM Users u 
                LEFT JOIN Roles r ON u.RoleID = r.RoleID 
                WHERE u.IsActive = 1
                ORDER BY u.UserID DESC
            `);
            const users = result.recordset;
            res.render('Employee/UserManager/UserManManUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('Error fetching users:', err);
            req.flash('error', 'Could not fetch user data.');
            res.render('Employee/UserManager/UserManManUsers', { user: req.session.user, users: [] });
        }
    });


    router.get('/Employee/UserManager/UserManCMS', isAuthenticated, hasRole('UserManager'), (req, res) => {
        res.render('Employee/UserManager/UserManCMS', { user: req.session.user });
    });

    // User Manager Variations route
    router.get('/Employee/UserManager/UserManVariations', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT * FROM Products WHERE IsActive = 1 ORDER BY ProductID DESC');
            const products = result.recordset;
            res.render('Employee/UserManager/UserManVariations', { user: req.session.user, products });
        } catch (err) {
            console.error('Error fetching products for variations:', err);
            req.flash('error', 'Could not fetch products.');
            res.render('Employee/UserManager/UserManVariations', { user: req.session.user, products: [] });
        }
    });

    // User Manager Alerts route
    router.get('/Employee/UserManager/UserManAlerts', isAuthenticated, hasRole('UserManager'), (req, res) => {
        res.render('Employee/UserManager/UserManAlerts', { user: req.session.user });
    });

    // User Manager Archived route
    router.get('/Employee/UserManager/UserManArchived', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT * FROM Products WHERE IsActive = 0 ORDER BY ProductID DESC');
            const materialsResult = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 0 ORDER BY MaterialID DESC');
            const archivedProducts = productsResult.recordset;
            const archivedMaterials = materialsResult.recordset;
            res.render('Employee/UserManager/UserManArchived', { user: req.session.user, archivedProducts, archivedMaterials });
        } catch (err) {
            console.error('Error fetching archived items:', err);
            req.flash('error', 'Could not fetch archived items.');
            res.render('Employee/UserManager/UserManArchived', { user: req.session.user, archivedProducts: [], archivedMaterials: [] });
        }
    });

    // User Manager Products POST routes
    router.post('/Employee/UserManager/UserManProducts/Add', isAuthenticated, hasRole('UserManager'), upload.single('image'), async (req, res) => {
        console.log('Received add product request');
        console.log('Request body:', req.body);
        try {
            const { name, description, price, stockquantity, category, dimensions, requiredMaterials } = req.body;
            await pool.connect();
            
            // Insert product
            const productResult = await pool.request()
                .input('name', sql.NVarChar, name)
                .input('description', sql.NVarChar, description)
                .input('price', sql.Decimal(10, 2), parseFloat(price))
                .input('stockquantity', sql.Int, parseInt(stockquantity))
                .input('category', sql.NVarChar, category)
                .input('dimensions', sql.NVarChar, dimensions || null)
                .input('imageurl', sql.NVarChar, req.file ? `/uploads/${req.file.filename}` : null)
                .query(`
                    INSERT INTO Products (Name, Description, Price, StockQuantity, Category, Dimensions, ImageURL, IsActive, DateAdded)
                    VALUES (@name, @description, @price, @stockquantity, @category, @dimensions, @imageurl, 1, GETDATE())
                `);
            
            // Get the inserted product ID
            const productIdResult = await pool.request().query('SELECT SCOPE_IDENTITY() as ProductID');
            const productId = productIdResult.recordset[0].ProductID;
            
            // Handle required materials if provided
            if (requiredMaterials) {
                try {
                    const materials = JSON.parse(requiredMaterials);
                    for (const material of materials) {
                        if (material.materialId && material.quantityRequired > 0) {
                            await pool.request()
                                .input('productId', sql.Int, productId)
                                .input('materialId', sql.Int, material.materialId)
                                .input('quantityRequired', sql.Int, material.quantityRequired)
                                .query(`
                                    INSERT INTO ProductMaterials (ProductID, MaterialID, QuantityRequired)
                                    VALUES (@productId, @materialId, @quantityRequired)
                                `);
                        }
                    }
                } catch (materialErr) {
                    console.error('Error adding materials:', materialErr);
                }
            }
            
            req.flash('success', 'Product added successfully!');
            res.json({ success: true, message: 'Product added successfully!' });
        } catch (err) {
            console.error('Error adding product:', err);
            req.flash('error', 'Failed to add product.');
            res.json({ success: false, message: 'Failed to add product.' });
        }
    });

    router.post('/Employee/UserManager/UserManProducts/Edit', isAuthenticated, hasRole('UserManager'), upload.single('image'), async (req, res) => {
        try {
            const { productid, name, description, price, stockquantity, category, dimensions, currentImageURL } = req.body;
            await pool.connect();
            
            let imageUrl = currentImageURL;
            if (req.file) {
                imageUrl = `/uploads/${req.file.filename}`;
            }
            
            await pool.request()
                .input('productid', sql.Int, productid)
                .input('name', sql.NVarChar, name)
                .input('description', sql.NVarChar, description)
                .input('price', sql.Decimal(10, 2), parseFloat(price))
                .input('stockquantity', sql.Int, parseInt(stockquantity))
                .input('category', sql.NVarChar, category)
                .input('dimensions', sql.NVarChar, dimensions || null)
                .input('imageurl', sql.NVarChar, imageUrl)
                .query(`
                    UPDATE Products 
                    SET Name = @name, Description = @description, Price = @price, 
                        StockQuantity = @stockquantity, Category = @category, 
                        Dimensions = @dimensions, ImageURL = @imageurl
                    WHERE ProductID = @productid
                `);
            
            req.flash('success', 'Product updated successfully!');
            res.json({ success: true, message: 'Product updated successfully!' });
        } catch (err) {
            console.error('Error updating product:', err);
            req.flash('error', 'Failed to update product.');
            res.json({ success: false, message: 'Failed to update product.' });
        }
    });

    router.post('/Employee/UserManager/UserManProducts/Delete/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            await pool.request()
                .input('productid', sql.Int, productId)
                .query('UPDATE Products SET IsActive = 0 WHERE ProductID = @productid');
            
            req.flash('success', 'Product deleted successfully!');
            res.redirect('/Employee/UserManager/UserManProducts');
        } catch (err) {
            console.error('Error deleting product:', err);
            req.flash('error', 'Failed to delete product.');
            res.redirect('/Employee/UserManager/UserManProducts');
        }
    });

    // User Manager Materials POST routes
    router.post('/Employee/UserManager/UserManMaterials/Add', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const { name, quantityavailable, unit } = req.body;
            await pool.connect();
            
            await pool.request()
                .input('name', sql.NVarChar, name)
                .input('quantityavailable', sql.Int, parseInt(quantityavailable))
                .input('unit', sql.NVarChar, unit)
                .query(`
                    INSERT INTO RawMaterials (Name, QuantityAvailable, Unit, IsActive, LastUpdated)
                    VALUES (@name, @quantityavailable, @unit, 1, GETDATE())
                `);
            
            req.flash('success', 'Raw material added successfully!');
            res.redirect('/Employee/UserManager/UserManMaterials');
        } catch (err) {
            console.error('Error adding raw material:', err);
            req.flash('error', 'Failed to add raw material.');
            res.redirect('/Employee/UserManager/UserManMaterials');
        }
    });

    router.post('/Employee/UserManager/UserManMaterials/Edit', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const { materialid, name, quantityavailable, unit } = req.body;
            await pool.connect();
            
            await pool.request()
                .input('materialid', sql.Int, materialid)
                .input('name', sql.NVarChar, name)
                .input('quantityavailable', sql.Int, parseInt(quantityavailable))
                .input('unit', sql.NVarChar, unit)
                .query(`
                    UPDATE RawMaterials 
                    SET Name = @name, QuantityAvailable = @quantityavailable, 
                        Unit = @unit, LastUpdated = GETDATE()
                    WHERE MaterialID = @materialid
                `);
            
            req.flash('success', 'Raw material updated successfully!');
            res.redirect('/Employee/UserManager/UserManMaterials');
        } catch (err) {
            console.error('Error updating raw material:', err);
            req.flash('error', 'Failed to update raw material.');
            res.redirect('/Employee/UserManager/UserManMaterials');
        }
    });

    router.post('/Employee/UserManager/UserManMaterials/Delete/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            await pool.request()
                .input('materialid', sql.Int, materialId)
                .query('UPDATE RawMaterials SET IsActive = 0 WHERE MaterialID = @materialid');
            
            req.flash('success', 'Raw material deleted successfully!');
            res.redirect('/Employee/UserManager/UserManMaterials');
        } catch (err) {
            console.error('Error deleting raw material:', err);
            req.flash('error', 'Failed to delete raw material.');
            res.redirect('/Employee/UserManager/UserManMaterials');
        }
    });

    // User Manager Variations POST routes
    router.post('/Employee/UserManager/UserManVariations/Add', isAuthenticated, hasRole('UserManager'), upload.single('variationImage'), async (req, res) => {
        try {
            const { productID, variationName, color, quantity } = req.body;
            await pool.connect();
            
            let imageUrl = null;
            if (req.file) {
                imageUrl = `/uploads/${req.file.filename}`;
            }
            
            await pool.request()
                .input('productID', sql.Int, productID)
                .input('variationName', sql.NVarChar, variationName)
                .input('color', sql.NVarChar, color || null)
                .input('quantity', sql.Int, quantity)
                .input('imageUrl', sql.NVarChar, imageUrl)
                .input('createdBy', sql.Int, req.session.user.UserID)
                .query(`
                    INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedBy, CreatedAt, IsActive)
                    VALUES (@productID, @variationName, @color, @quantity, @imageUrl, @createdBy, GETDATE(), 1)
                `);
            
            res.json({ success: true, message: 'Variation added successfully!' });
        } catch (err) {
            console.error('Error adding variation:', err);
            res.json({ success: false, message: 'Failed to add variation.' });
        }
    });

    router.get('/Employee/UserManager/UserManVariations/Get/:productId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const productId = req.params.productId;
            await pool.connect();
            
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .query(`
                    SELECT v.*, p.Name as ProductName, u.Username as CreatedByUser
                    FROM ProductVariations v
                    LEFT JOIN Products p ON v.ProductID = p.ProductID
                    LEFT JOIN Users u ON v.CreatedBy = u.UserID
                    WHERE v.ProductID = @productId AND v.IsActive = 1
                    ORDER BY v.CreatedAt DESC
                `);
            
            res.json({ success: true, variations: result.recordset });
        } catch (err) {
            console.error('Error fetching variations:', err);
            res.json({ success: false, message: 'Failed to fetch variations.' });
        }
    });

    router.post('/Employee/UserManager/UserManVariations/Edit', isAuthenticated, hasRole('UserManager'), upload.single('variationImage'), async (req, res) => {
        try {
            const { variationID, variationName, color, quantity, isActive } = req.body;
            await pool.connect();
            
            let updateQuery = `
                UPDATE ProductVariations 
                SET VariationName = @variationName, 
                    Color = @color, 
                    Quantity = @quantity, 
                    IsActive = @isActive
            `;
            
            if (req.file) {
                const imageUrl = `/uploads/${req.file.filename}`;
                updateQuery += `, VariationImageURL = @imageUrl`;
                await pool.request()
                    .input('variationID', sql.Int, variationID)
                    .input('variationName', sql.NVarChar, variationName)
                    .input('color', sql.NVarChar, color || null)
                    .input('quantity', sql.Int, quantity)
                    .input('isActive', sql.Bit, isActive === '1')
                    .input('imageUrl', sql.NVarChar, imageUrl)
                    .query(updateQuery + ' WHERE VariationID = @variationID');
            } else {
                await pool.request()
                    .input('variationID', sql.Int, variationID)
                    .input('variationName', sql.NVarChar, variationName)
                    .input('color', sql.NVarChar, color || null)
                    .input('quantity', sql.Int, quantity)
                    .input('isActive', sql.Bit, isActive === '1')
                    .query(updateQuery + ' WHERE VariationID = @variationID');
            }
            
            res.json({ success: true, message: 'Variation updated successfully!' });
        } catch (err) {
            console.error('Error updating variation:', err);
            res.json({ success: false, message: 'Failed to update variation.' });
        }
    });

    // User Manager Archived POST routes
    router.post('/Employee/UserManager/UserManArchived/ReactivateProduct/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            await pool.request()
                .input('productid', sql.Int, productId)
                .query('UPDATE Products SET IsActive = 1 WHERE ProductID = @productid');
            
            req.flash('success', 'Product reactivated successfully!');
            res.redirect('/Employee/UserManager/UserManArchived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating product:', err);
            req.flash('error', 'Failed to reactivate product.');
            res.redirect('/Employee/UserManager/UserManArchived');
        }
    });

    router.post('/Employee/UserManager/UserManArchived/ReactivateMaterial/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            await pool.request()
                .input('materialid', sql.Int, materialId)
                .query('UPDATE RawMaterials SET IsActive = 1 WHERE MaterialID = @materialid');
            
            req.flash('success', 'Material reactivated successfully!');
            res.redirect('/Employee/UserManager/UserManArchived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating material:', err);
            req.flash('error', 'Failed to reactivate material.');
            res.redirect('/Employee/UserManager/UserManArchived');
        }
    });

    // User Manager Walk In page (list)
    router.get('/Employee/UserManager/WalkIn', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            const result = await pool.request().query(`SELECT BulkOrderID, * FROM WalkInOrders ORDER BY CreatedAt DESC`);
            res.render('Employee/UserManager/UserManWalkIn', { user: req.session.user, bulkOrders: result.recordset });
        } catch (err) {
            console.error('Error rendering User Manager Walk In:', err);
            res.render('Employee/UserManager/UserManWalkIn', { user: req.session.user, bulkOrders: [], error: 'Failed to load walk in orders.' });
        }
    });

    // User Manager Walk In: Create
    router.post('/Employee/UserManager/WalkIn/Add', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const { customerName, contactNumber, contactEmail, address, orderedProducts, discount, totalAmount, deliveryType, expectedArrival } = req.body;
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            
            await pool.request()
                .input('customerName', sql.NVarChar, customerName)
                .input('contactNumber', sql.NVarChar, contactNumber || null)
                .input('contactEmail', sql.NVarChar, contactEmail || null)
                .input('address', sql.NVarChar, address || null)
                .input('orderedProducts', sql.NVarChar, orderedProducts)
                .input('discount', sql.Decimal(10,2), parseFloat(discount) || 0)
                .input('totalAmount', sql.Decimal(10,2), parseFloat(totalAmount))
                .input('deliveryType', sql.NVarChar, deliveryType || 'pickup')
                .input('expectedArrival', sql.DateTime, expectedArrival ? new Date(expectedArrival) : null)
                .query(`
                    INSERT INTO WalkInOrders (CustomerName, ContactNumber, ContactEmail, Address, OrderedProducts, Discount, TotalAmount, DeliveryType, ExpectedArrival, Status, CreatedAt)
                    VALUES (@customerName, @contactNumber, @contactEmail, @address, @orderedProducts, @discount, @totalAmount, @deliveryType, @expectedArrival, 'Processing', GETDATE())
                `);
            
            res.json({ success: true, message: 'Walk-in order created successfully!' });
        } catch (err) {
            console.error('Error creating walk-in order:', err);
            res.json({ success: false, message: 'Failed to create walk-in order.' });
        }
    });

    // User Manager Walk In: Proceed to Delivery
    router.post('/Employee/UserManager/WalkIn/ProceedToDelivery/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const orderId = req.params.id;
            await pool.connect();
            
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE WalkInOrders SET Status = \'On delivery\' WHERE BulkOrderID = @orderId');
            
            res.json({ success: true, message: 'Order status updated to On delivery!' });
        } catch (err) {
            console.error('Error updating walk-in order status:', err);
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });

    // User Manager Walk In: Complete
    router.post('/Employee/UserManager/WalkIn/Complete/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const orderId = req.params.id;
            await pool.connect();
            
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE WalkInOrders SET Status = \'Completed\', CompletedAt = GETDATE() WHERE BulkOrderID = @orderId');
            
            res.json({ success: true, message: 'Order completed successfully!' });
        } catch (err) {
            console.error('Error completing walk-in order:', err);
            res.json({ success: false, message: 'Failed to complete order.' });
        }
    });

    // User Manager Orders Pending page
    router.get('/Employee/UserManager/UserManOrdersPending', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all pending orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Pending'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManOrdersPending', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching pending orders:', err);
            res.render('Employee/UserManager/UserManOrdersPending', { user: req.session.user, orders: [], error: 'Failed to load pending orders.' });
        }
    });

    // User Manager Orders Pending: Proceed to Processing
    router.post('/Employee/UserManager/UserManOrdersPending/Proceed/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const orderId = req.params.id;
            await pool.connect();
            
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Processing\' WHERE OrderID = @orderId');
            
            res.json({ success: true, message: 'Order proceeded to Processing!' });
        } catch (err) {
            console.error('Error updating order status:', err);
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });

    // User Manager Orders Pending: Cancel Order
    router.post('/Employee/UserManager/UserManOrdersPending/Cancel/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            const orderId = req.params.id;
            await pool.connect();
            
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Cancelled\' WHERE OrderID = @orderId');
            
            res.json({ success: true, message: 'Order cancelled successfully!' });
        } catch (err) {
            console.error('Error cancelling order:', err);
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // User Manager: Delivery Rates page
    router.get('/Employee/UserManager/DeliveryRates', isAuthenticated, hasRole('UserManager'), (req, res) => {
        res.render('Employee/UserManager/UserManRates', { user: req.session.user });
    });

    // User Manager: Delivery Rates API - list active
    router.get('/api/user/delivery-rates', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                BEGIN
                    SELECT CAST(0 AS BIT) AS success, 'DeliveryRates table missing' AS message;
                    RETURN;
                END
                SELECT RateID, ServiceType, Price, CreatedAt, CreatedByUserID, CreatedByUsername, IsActive
                FROM dbo.DeliveryRates
                ORDER BY CreatedAt DESC;
            `);
            const rows = result.recordset || [];
            if (rows.length && rows[0].success === false) {
                return res.json({ success: false, message: rows[0].message });
            }
            res.json({ success: true, rates: rows });
        } catch (err) {
            console.error('Error fetching delivery rates:', err);
            res.json({ success: false, message: 'Failed to list delivery rates' });
        }
    });

    // User Manager: Add Delivery Rate
    router.post('/Employee/UserManager/DeliveryRates/Add', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const { serviceType, price } = req.body || {};
            const user = req.session.user || {};
            if (!serviceType || !price) {
                return res.json({ success: false, message: 'Missing fields' });
            }
            await pool.request()
                .input('ServiceType', sql.NVarChar(150), serviceType)
                .input('Price', sql.Decimal(18, 2), Number(price))
                .input('CreatedByUserID', sql.Int, user.UserID || 1)
                .query(`
                    IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                    BEGIN
                        CREATE TABLE DeliveryRates (
                            RateID INT IDENTITY(1,1) PRIMARY KEY,
                            ServiceType NVARCHAR(150) NOT NULL,
                            Price DECIMAL(18,2) NOT NULL,
                            CreatedAt DATETIME2 DEFAULT GETDATE(),
                            CreatedByUserID INT,
                            IsActive BIT DEFAULT 1
                        );
                    END
                    INSERT INTO DeliveryRates (ServiceType, Price, CreatedByUserID)
                    VALUES (@ServiceType, @Price, @CreatedByUserID);
                `);
            res.json({ success: true, message: 'Delivery rate added successfully' });
        } catch (err) {
            console.error('Error adding delivery rate:', err);
            res.json({ success: false, message: 'Failed to add delivery rate' });
        }
    });

    // User Manager: Update Delivery Rate
    router.post('/Employee/UserManager/DeliveryRates/Update/:rateId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const rateId = parseInt(req.params.rateId);
            const { serviceType, price, isActive } = req.body || {};
            if (!rateId) return res.json({ success: false, message: 'Invalid id' });
            const request = pool.request().input('RateID', sql.Int, rateId);
            let setClauses = [];
            if (serviceType !== undefined) {
                request.input('ServiceType', sql.NVarChar(150), serviceType);
                setClauses.push('ServiceType = @ServiceType');
            }
            if (price !== undefined) {
                request.input('Price', sql.Decimal(18, 2), Number(price));
                setClauses.push('Price = @Price');
            }
            if (isActive !== undefined) {
                request.input('IsActive', sql.Bit, Boolean(isActive));
                setClauses.push('IsActive = @IsActive');
            }
            if (setClauses.length === 0) {
                return res.json({ success: false, message: 'No fields to update' });
            }
            await request.query(`
                UPDATE DeliveryRates 
                SET ${setClauses.join(', ')}
                WHERE RateID = @RateID
            `);
            res.json({ success: true, message: 'Delivery rate updated successfully' });
        } catch (err) {
            console.error('Error updating delivery rate:', err);
            res.json({ success: false, message: 'Failed to update delivery rate' });
        }
    });

    // User Manager: Orders Processing page
    router.get('/Employee/UserManager/UserManOrdersProcessing', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all processing orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Processing'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManOrdersProcessing', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching processing orders:', err);
            res.render('Employee/UserManager/UserManOrdersProcessing', { user: req.session.user, orders: [], error: 'Failed to load processing orders.' });
        }
    });

    // User Manager: Orders Shipping page
    router.get('/Employee/UserManager/UserManOrdersShipping', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all shipping orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Shipping'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManOrdersShipping', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching shipping orders:', err);
            res.render('Employee/UserManager/UserManOrdersShipping', { user: req.session.user, orders: [], error: 'Failed to load shipping orders.' });
        }
    });

    // User Manager: Orders Delivery page
    router.get('/Employee/UserManager/UserManOrdersDelivery', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all delivery orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Delivery'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManOrdersDelivery', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching delivery orders:', err);
            res.render('Employee/UserManager/UserManOrdersDelivery', { user: req.session.user, orders: [], error: 'Failed to load delivery orders.' });
        }
    });

    // User Manager: Proceed to Shipping from Processing
    router.post('/Employee/UserManager/UserManOrdersProcessing/Proceed/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Shipping\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order proceeded to Shipping!' });
        } catch (err) {
            console.error('Error updating order status:', err);
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });

    // User Manager: Cancel order from Processing
    router.post('/Employee/UserManager/UserManOrdersProcessing/Cancel/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Cancelled\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order cancelled successfully!' });
        } catch (err) {
            console.error('Error cancelling order:', err);
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // User Manager: Proceed to Delivery from Shipping
    router.post('/Employee/UserManager/UserManOrdersShipping/Proceed/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Delivery\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order proceeded to Delivery!' });
        } catch (err) {
            console.error('Error updating order status:', err);
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });

    // User Manager: Cancel order from Shipping
    router.post('/Employee/UserManager/UserManOrdersShipping/Cancel/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Cancelled\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order cancelled successfully!' });
        } catch (err) {
            console.error('Error cancelling order:', err);
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // User Manager: Proceed to Receive from Delivery
    router.post('/Employee/UserManager/UserManOrdersDelivery/Proceed/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Receive\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order proceeded to Receive!' });
        } catch (err) {
            console.error('Error updating order status:', err);
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });

    // User Manager: Cancel order from Delivery
    router.post('/Employee/UserManager/UserManOrdersDelivery/Cancel/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Cancelled\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order cancelled successfully!' });
        } catch (err) {
            console.error('Error cancelling order:', err);
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // User Manager: Orders Receive page
    router.get('/Employee/UserManager/UserManOrdersReceive', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all receive orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Receive'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManOrdersReceive', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching receive orders:', err);
            res.render('Employee/UserManager/UserManOrdersReceive', { user: req.session.user, orders: [], error: 'Failed to load receive orders.' });
        }
    });

    // User Manager: Orders Cancelled page
    router.get('/Employee/UserManager/UserManCancelledOrders', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all cancelled orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Cancelled'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManCancelledOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching cancelled orders:', err);
            res.render('Employee/UserManager/UserManCancelledOrders', { user: req.session.user, orders: [], error: 'Failed to load cancelled orders.' });
        }
    });

    // User Manager: Orders Completed page
    router.get('/Employee/UserManager/UserManCompletedOrders', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all completed orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Completed'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/UserManager/UserManCompletedOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching completed orders:', err);
            res.render('Employee/UserManager/UserManCompletedOrders', { user: req.session.user, orders: [], error: 'Failed to load completed orders.' });
        }
    });

    // User Manager: Cancel order from Receive
    router.post('/Employee/UserManager/UserManOrdersReceive/Cancel/:orderId', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query('UPDATE Orders SET Status = \'Cancelled\' WHERE OrderID = @orderId');
            res.json({ success: true, message: 'Order cancelled successfully!' });
        } catch (err) {
            console.error('Error cancelling order:', err);
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // User Manager: Manage Users page
    router.get('/Employee/UserManager/UserManManUsers', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.UserID, u.Username, u.FullName, u.Email, r.RoleName, u.IsActive, u.CreatedAt
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
            `);
            const users = result.recordset;
            res.render('Employee/UserManager/UserManManUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('Error fetching users:', err);
            req.flash('error', 'Could not fetch user data.');
            res.render('Employee/UserManager/UserManManUsers', { user: req.session.user, users: [] });
        }
    });

    // User Manager: Reviews page
    router.get('/Employee/UserManager/UserManReviews', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    pr.ReviewID,
                    pr.Rating,
                    pr.Comment,
                    pr.IsActive,
                    pr.CreatedAt,
                    c.FullName AS CustomerName,
                    p.Name AS ProductName
                FROM ProductReviews pr
                JOIN Customers c ON pr.CustomerID = c.CustomerID
                JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `);
            const reviews = result.recordset;
            res.render('Employee/UserManager/UserManReviews', { user: req.session.user, reviews: reviews });
        } catch (err) {
            console.error('Error fetching reviews:', err);
            req.flash('error', 'Could not fetch reviews data.');
            res.render('Employee/UserManager/UserManReviews', { user: req.session.user, reviews: [] });
        }
    });

    // User Manager: Chat Support page
    router.get('/Employee/UserManager/UserManChatSupport', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            // Get all chat threads (customers with messages)
            const threadsResult = await pool.request().query(`
                SELECT DISTINCT c.CustomerID, c.FullName, c.Email,
                       (SELECT TOP 1 MessageText FROM SupportMessages WHERE CustomerID=c.CustomerID ORDER BY CreatedAt DESC) AS LastMessageText,
                       0 AS UnreadCount
                FROM Customers c
                ORDER BY c.FullName
            `);
            const threads = threadsResult.recordset;
            res.render('Employee/UserManager/UserManChatSupport', { user: req.session.user, threads, selectedThread: null, messages: [] });
        } catch (err) {
            res.render('Employee/UserManager/UserManChatSupport', { user: req.session.user, threads: [], selectedThread: null, messages: [] });
        }
    });

    // Order Support route
    router.get('/Employee/OrderSupport', isAuthenticated, hasRole('OrderSupport'), (req, res) => {
        res.render('Employee/Support/OrderSupport', { user: req.session.user });
    });

    // Admin Products route
    router.get('/Employee/Admin/Products', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;
            // Get total count
            const countResult = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            const total = countResult.recordset[0].count;
            const totalPages = Math.ceil(total / limit);
            // Get paginated products with discount information
            const result = await pool.request().query(`
                SELECT 
                    p.*,
                    pd.DiscountID,
                    pd.DiscountType,
                    pd.DiscountValue,
                    pd.StartDate as DiscountStartDate,
                    pd.EndDate as DiscountEndDate,
                    pd.IsActive as DiscountIsActive,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price - (p.Price * pd.DiscountValue / 100)
                        WHEN pd.DiscountType = 'fixed' THEN 
                            GREATEST(p.Price - pd.DiscountValue, 0)
                        ELSE p.Price
                    END as DiscountedPrice,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price * pd.DiscountValue / 100
                        WHEN pd.DiscountType = 'fixed' THEN 
                            LEAST(pd.DiscountValue, p.Price)
                        ELSE 0
                    END as DiscountAmount
                FROM Products p
                LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                    AND pd.IsActive = 1 
                    AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                WHERE p.IsActive = 1
                ORDER BY p.ProductID DESC
                OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
            `);
            const products = result.recordset;
            res.render('Employee/Admin/AdminProducts', { user: req.session.user, products, page, totalPages });
        } catch (err) {
            console.error('Error fetching products:', err);
            req.flash('error', 'Could not fetch products.');
            res.render('Employee/Admin/AdminProducts', { user: req.session.user, products: [], page: 1, totalPages: 1 });
        }
    });

    // Admin Raw Materials route
    router.get('/Employee/Admin/RawMaterials', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect(); // Ensure pool is connected
            const result = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 1');
            const materials = result.recordset;
            res.render('Employee/Admin/AdminMaterials', { user: req.session.user, materials: materials });
        } catch (err) {
            console.error('Error fetching raw materials:', err);
            req.flash('error', 'Could not fetch raw materials.');
            res.render('Employee/Admin/AdminMaterials', { user: req.session.user, materials: [] });
        }
    });

    // API endpoint to get all raw materials for frontend dropdowns
    router.get('/api/rawmaterials', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT MaterialID, Name FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching raw materials for API:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve raw materials.', error: err.message });
        }
    });

    // Dashboard API endpoints
    router.get('/api/dashboard/products-count', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching products count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve products count.', error: err.message });
        }
    });

    router.get('/api/dashboard/materials-count', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching materials count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve materials count.', error: err.message });
        }
    });

    // Add Product POST route
    router.post('/Employee/Admin/Products/Add', isAuthenticated, hasRole('Admin'), upload.single('image'), async (req, res) => {
        console.log('Received add product request');
        console.log('Request body:', req.body);
        console.log('File:', req.file);
        try {
            const { name, description, price, stockquantity, category, dimensions, requiredMaterials } = req.body;
            let imageUrl = null;
            if (req.file) {
                imageUrl = '/uploads/' + req.file.filename;
                console.log('Image saved at:', imageUrl);
            } else {
                console.log('No image uploaded.');
            }

            // More detailed validation logging
            console.log('Validation check:', {
                name: name,
                price: price,
                stockquantity: stockquantity,
                hasName: !!name,
                hasPrice: !!price,
                hasStockQuantity: !!stockquantity
            });

            // Basic validation
            if (!name || !price || !stockquantity) {
                console.log('Validation failed:', { name, price, stockquantity });
                req.flash('error', 'Name, Price, and Stock Quantity are required.');
                return res.json({ success: false, message: 'Name, Price, and Stock Quantity are required.' });
            }

            await pool.connect();
            let transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                const request = new sql.Request(transaction);

                request.input('name', sql.NVarChar, name);
                request.input('description', sql.NVarChar, description || null);
                request.input('price', sql.Decimal(10, 2), parseFloat(price));
                request.input('stockquantity', sql.Int, parseInt(stockquantity));
                request.input('category', sql.NVarChar, category || null);
                request.input('dimensions', sql.NVarChar, dimensions || null);
                request.input('imageurl', sql.NVarChar, imageUrl);

                const productResult = await request.query(`
                    INSERT INTO Products (Name, Description, Price, StockQuantity, Category, Dimensions, ImageURL)
                    OUTPUT INSERTED.ProductID
                    VALUES (@name, @description, @price, @stockquantity, @category, @dimensions, @imageurl)
                `);

                const newProductID = productResult.recordset[0].ProductID;

                // Insert required materials
                const materials = JSON.parse(requiredMaterials || '[]');
                for (const material of materials) {
                    const materialRequest = new sql.Request(transaction);
                    materialRequest.input('productid', sql.Int, newProductID);
                    materialRequest.input('materialid', sql.Int, material.materialId);
                    materialRequest.input('quantityrequired', sql.Int, material.quantityRequired);
                    await materialRequest.query(`
                        INSERT INTO ProductMaterials (ProductID, MaterialID, QuantityRequired)
                        VALUES (@productid, @materialid, @quantityrequired)
                    `);
                }

                // Log the activity
                const activityRequest = new sql.Request(transaction);
                activityRequest.input('userid', sql.Int, req.session.user.id);
                activityRequest.input('action', sql.NVarChar, 'INSERT');
                activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                activityRequest.input('description', sql.NVarChar,
                    `Added new product "${name}" with initial stock of ${stockquantity}`
                );
                
                await activityRequest.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);

                await transaction.commit();
                req.flash('success', 'Product added successfully!');
                res.json({ success: true, message: 'Product added successfully!' }); // Send JSON response
            } catch (innerErr) {
                await transaction.rollback();
                console.error('Transaction failed:', innerErr);
                req.flash('error', 'An error occurred while adding the product: ' + innerErr.message);
                res.status(500).json({ success: false, message: 'Failed to add product.', error: innerErr.message }); // Send JSON response
            }
        } catch (err) {
            console.error('Error adding product to database (outer catch):', err);
            req.flash('error', 'An unexpected error occurred: ' + err.message);
            res.status(500).json({ success: false, message: 'An unexpected error occurred.', error: err.message }); // Send JSON response
        }
    });

    // Add Raw Material POST route
    router.post('/Employee/Admin/RawMaterials/Add', isAuthenticated, hasRole('Admin'), async (req, res) => {
        console.log('Received add raw material request');
        console.log('Request body:', req.body);
        try {
            const { name, quantity, unit } = req.body;

            // More detailed validation logging
            console.log('Validation check:', {
                name: name,
                quantity: quantity,
                unit: unit,
                hasName: !!name,
                hasQuantity: !!quantity,
                hasUnit: !!unit
            });

            // Basic validation
            if (!name || !quantity || !unit) {
                console.log('Validation failed:', { name, quantity, unit });
                req.flash('error', 'Name, Quantity, and Unit are required.');
                return res.redirect('/Employee/Admin/RawMaterials');
            }

            await pool.connect(); // Ensure pool is connected
            const request = pool.request();

            // Log the values being inserted
            console.log('Inserting values:', {
                name,
                quantity: parseInt(quantity),
                unit
            });

            request.input('name', sql.NVarChar, name);
            request.input('quantity', sql.Int, parseInt(quantity));
            request.input('unit', sql.NVarChar, unit);

            const result = await request.query(`
                INSERT INTO RawMaterials (Name, QuantityAvailable, Unit)
                OUTPUT INSERTED.*
                VALUES (@name, @quantity, @unit)
            `);

            console.log('Insert result:', result);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                request.input('userid', sql.Int, req.session.user.id);
                request.input('action', sql.NVarChar, 'INSERT');
                request.input('tableaffected', sql.NVarChar, 'RawMaterials');
                request.input('description', sql.NVarChar,
                    `Added new raw material "${name}" with initial quantity ${quantity} ${unit}`
                );
                
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);

                req.flash('success', 'Raw material added successfully!');
            } else {
                req.flash('error', 'Failed to add raw material. Please try again.');
            }
            res.redirect('/Employee/Admin/RawMaterials');
        } catch (err) {
            console.error('Error adding raw material to database:', err);
            req.flash('error', 'An error occurred while adding the raw material. Details: ' + err.message);
            res.redirect('/Employee/Admin/RawMaterials');
        }
    });

    // Edit Raw Material POST route
    router.post('/Employee/Admin/RawMaterials/Edit', isAuthenticated, hasRole('Admin'), async (req, res) => {
        console.log('Received edit raw material request');
        console.log('Request body:', req.body);
        try {
            const { materialid, name, quantity, unit } = req.body;

            // Basic validation
            if (!materialid || !name || !quantity || !unit) {
                req.flash('error', 'All fields are required for editing raw material.');
                return res.redirect('/Employee/Admin/RawMaterials');
            }

            await pool.connect();
            const request = pool.request();

            request.input('materialid', sql.Int, materialid);
            request.input('name', sql.NVarChar, name);
            request.input('quantity', sql.Int, parseInt(quantity));
            request.input('unit', sql.NVarChar, unit);

            const result = await request.query(`
                UPDATE RawMaterials
                SET Name = @name,
                    QuantityAvailable = @quantity,
                    Unit = @unit,
                    LastUpdated = GETDATE()
                WHERE MaterialID = @materialid
            `);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                request.input('userid', sql.Int, req.session.user.id);
                request.input('action', sql.NVarChar, 'UPDATE');
                request.input('tableaffected', sql.NVarChar, 'RawMaterials');
                request.input('description', sql.NVarChar,
                    `Updated raw material "${name}" (ID: ${materialid}) to quantity ${quantity} ${unit}`
                );
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);
                req.flash('success', 'Raw material updated successfully!');
            } else {
                req.flash('error', 'Failed to update raw material. Material not found or no changes made.');
            }
            res.redirect('/Employee/Admin/RawMaterials');
        } catch (err) {
            console.error('Error updating raw material:', err);
            req.flash('error', 'An error occurred while updating the raw material. Details: ' + err.message);
            res.redirect('/Employee/Admin/RawMaterials');
        }
    });

    // Delete Raw Material POST route
    router.post('/Employee/Admin/RawMaterials/Delete/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            const request = pool.request();
            request.input('materialid', sql.Int, materialId);

            // Fetch material name for logging
            const materialResult = await request.query('SELECT Name FROM RawMaterials WHERE MaterialID = @materialid');
            const materialName = materialResult.recordset[0]?.Name || '';

            const result = await request.query(`
                UPDATE RawMaterials
                SET IsActive = 0
                WHERE MaterialID = @materialid
            `);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                request.input('userid', sql.Int, req.session.user.id);
                request.input('action', sql.NVarChar, 'DELETE');
                request.input('tableaffected', sql.NVarChar, 'RawMaterials');
                request.input('recordid', sql.Int, materialId);
                request.input('description', sql.NVarChar, `Deactivated raw material "${materialName}" (ID: ${materialId})`);
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description)
                    VALUES (@userid, @action, @tableaffected, @recordid, @description)
                `);
                req.flash('success', 'Raw material deactivated successfully!');
            } else {
                req.flash('error', 'Failed to deactivate raw material. Material not found.');
            }
            res.redirect('/Employee/Admin/RawMaterials');
        } catch (err) {
            console.error('Error deactivating raw material:', err);
            req.flash('error', 'An error occurred while deactivating the raw material. Details: ' + err.message);
            res.redirect('/Employee/Admin/RawMaterials');
        }
    });

    // Edit Product POST route
    router.post('/Employee/Admin/Products/Edit', isAuthenticated, hasRole('Admin'), upload.single('image'), async (req, res) => {
        console.log('Received edit product request');
        console.log('Request body:', req.body);
        console.log('File:', req.file);
        try {
            const { productid, name, description, price, stockquantity, category, dimensions, requiredMaterials } = req.body;
            let imageUrl = req.body.currentImageURL; // Assuming you send current image URL from frontend

            // Fetch old product data for comparison
            await pool.connect();
            const oldProductResult = await pool.request()
                .input('productid', sql.Int, productid)
                .query('SELECT * FROM Products WHERE ProductID = @productid');
            const oldProduct = oldProductResult.recordset[0];

            if (req.file) {
                // Delete old image if it exists and is not a default/placeholder
                if (imageUrl && !imageUrl.startsWith('/uploads/placeholder_')) {
                    const oldImagePath = path.join(__dirname, '..', 'public', imageUrl); // Correct path to public folder
                    fs.unlink(oldImagePath, (err) => {
                        if (err) console.error('Error deleting old image:', err);
                    });
                }
                imageUrl = '/uploads/' + req.file.filename;
                console.log('New image saved at:', imageUrl);
            }

            // Basic validation
            if (!productid || !name || !price || !stockquantity) {
                req.flash('error', 'Product ID, Name, Price, and Stock Quantity are required.');
                return res.json({ success: false, message: 'Product ID, Name, Price, and Stock Quantity are required.' });
            }

            let transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                const request = new sql.Request(transaction);

                request.input('productid', sql.Int, productid);
                request.input('name', sql.NVarChar, name);
                request.input('description', sql.NVarChar, description || null);
                request.input('price', sql.Decimal(10, 2), parseFloat(price));
                request.input('stockquantity', sql.Int, parseInt(stockquantity));
                request.input('category', sql.NVarChar, category || null);
                request.input('dimensions', sql.NVarChar, dimensions || null);
                request.input('imageurl', sql.NVarChar, imageUrl);

                await request.query(`
                    UPDATE Products
                    SET Name = @name,
                        Description = @description,
                        Price = @price,
                        StockQuantity = @stockquantity,
                        Category = @category,
                        Dimensions = @dimensions,
                        ImageURL = @imageurl
                    WHERE ProductID = @productid
                `);

                // Delete existing ProductMaterials
                const deleteMaterialsRequest = new sql.Request(transaction);
                deleteMaterialsRequest.input('productid', sql.Int, productid);
                await deleteMaterialsRequest.query(`
                    DELETE FROM ProductMaterials WHERE ProductID = @productid
                `);

                // Insert new required materials
                const materials = JSON.parse(requiredMaterials || '[]');
                for (const material of materials) {
                    const materialRequest = new sql.Request(transaction);
                    materialRequest.input('productid', sql.Int, productid);
                    materialRequest.input('materialid', sql.Int, material.materialId);
                    materialRequest.input('quantityrequired', sql.Int, material.quantityRequired);
                    await materialRequest.query(`
                        INSERT INTO ProductMaterials (ProductID, MaterialID, QuantityRequired)
                        VALUES (@productid, @materialid, @quantityrequired)
                    `);
                }

                // Compare old and new values for logging
                let changes = [];
                if (oldProduct.Name !== name) changes.push(`Name: "${oldProduct.Name}" â†' '${name}"`);
                if ((oldProduct.Description || '') !== (description || '')) changes.push(`Description changed`);
                if (parseFloat(oldProduct.Price) !== parseFloat(price)) changes.push(`Price: ${oldProduct.Price} â†' ${price}`);
                if (parseInt(oldProduct.StockQuantity) !== parseInt(stockquantity)) changes.push(`Stock: ${oldProduct.StockQuantity} â†' ${stockquantity}`);
                if ((oldProduct.Category || '') !== (category || '')) changes.push(`Category: "${oldProduct.Category}" â†' "${category}"`);
                if ((oldProduct.Dimensions || '') !== (dimensions || '')) changes.push(`Dimensions: "${oldProduct.Dimensions}" â†' "${dimensions}"`);
                if ((oldProduct.ImageURL || '') !== (imageUrl || '')) changes.push(`Image changed`);
                // For requiredMaterials, just log if changed (deep compare is complex)
                // Optionally, you could fetch old materials and compare arrays for more detail
                changes.push('Required materials updated');

                let changeSummary = changes.length > 0 ? changes.join('; ') : 'No changes detected';

                // Log activity
                const activityRequest = new sql.Request(transaction);
                activityRequest.input('userid', sql.Int, req.session.user.id);
                activityRequest.input('action', sql.NVarChar, 'UPDATE');
                activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                activityRequest.input('description', sql.NVarChar,
                    `Updated product "${name}" (ID: ${productid}): ${changeSummary}`
                );
                await activityRequest.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);

                await transaction.commit();
                req.flash('success', 'Product updated successfully!');
                res.json({ success: true, message: 'Product updated successfully!' });
            } catch (innerErr) {
                await transaction.rollback();
                console.error('Transaction failed during product edit:', innerErr);
                req.flash('error', 'An error occurred while updating the product: ' + innerErr.message);
                res.status(500).json({ success: false, message: 'Failed to update product.', error: innerErr.message });
            }
        } catch (err) {
            console.error('Error editing product (outer catch):', err);
            req.flash('error', 'An unexpected error occurred during product edit: ' + err.message);
            res.status(500).json({ success: false, message: 'An unexpected error occurred.', error: err.message });
        }
    });

    // Delete Product POST route
    router.post('/Employee/Admin/Products/Delete/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            const request = pool.request();
            request.input('productid', sql.Int, productId);

            // Fetch product name for logging
            const productResult = await request.query('SELECT Name FROM Products WHERE ProductID = @productid');
            const productName = productResult.recordset[0]?.Name || '';

            const result = await request.query(`
                UPDATE Products
                SET IsActive = 0
                WHERE ProductID = @productid
            `);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                request.input('userid', sql.Int, req.session.user.id);
                request.input('action', sql.NVarChar, 'DELETE');
                request.input('tableaffected', sql.NVarChar, 'Products');
                request.input('recordid', sql.Int, productId);
                request.input('description', sql.NVarChar, `Deactivated product "${productName}" (ID: ${productId})`);
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description)
                    VALUES (@userid, @action, @tableaffected, @recordid, @description)
                `);
                req.flash('success', 'Product deactivated successfully!');
            } else {
                req.flash('error', 'Failed to deactivate product. Product not found.');
            }
            res.redirect('/Employee/Admin/Products');
        } catch (err) {
            console.error('Error deactivating product:', err);
            req.flash('error', 'An error occurred while deactivating the product. Details: ' + err.message);
            res.redirect('/Employee/Admin/Products');
        }
    });

    // API endpoint to get materials for a specific product
    router.get('/api/products/:productId/materials', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const { productId } = req.params;
            await pool.connect();
            const result = await pool.request()
                .input('productid', sql.Int, productId)
                .query(`
                    SELECT pm.MaterialID, pm.QuantityRequired, rm.Name as MaterialName
                    FROM ProductMaterials pm
                    JOIN RawMaterials rm ON pm.MaterialID = rm.MaterialID
                    WHERE pm.ProductID = @productid
                `);
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching product materials:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve product materials.', error: err.message });
        }
    });

    // Update Product Stock POST route (now uses stored procedure)
    router.post('/Employee/Admin/Products/UpdateStock', isAuthenticated, hasRole('Admin'), async (req, res) => {
        console.log('Received update stock request');
        console.log('Request body:', req.body);
        const { productId, newStock } = req.body;

        if (!productId || newStock === undefined || newStock < 0) {
            return res.json({ success: false, message: 'Invalid product ID or stock quantity.' });
        }

        try {
            await pool.connect();

            // Get current stock and product name to calculate quantity to add
            const currentProductResult = await pool.request()
                .input('productid', sql.Int, productId)
                .query('SELECT StockQuantity, Name FROM Products WHERE ProductID = @productid');

            if (currentProductResult.recordset.length === 0) {
                return res.json({ success: false, message: 'Product not found.' });
            }
            const oldStockQuantity = currentProductResult.recordset[0].StockQuantity;
            const productName = currentProductResult.recordset[0].Name;
            const quantityToAdd = newStock - oldStockQuantity;

            // Only call stored procedure if stock is increasing
            if (quantityToAdd > 0) {
                const request = pool.request();
                request.input('ProductID', sql.Int, productId);
                request.input('QuantityToAdd', sql.Int, quantityToAdd);
                request.input('PerformedBy', sql.Int, req.session.user.id); // Assuming user ID is in session

                await request.execute('AddProductStock'); // Execute the stored procedure

                // Log the activity for stock increase
                const activityRequest = pool.request();
                activityRequest.input('userid', sql.Int, req.session.user.id);
                activityRequest.input('action', sql.NVarChar, 'UPDATE');
                activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                activityRequest.input('description', sql.NVarChar,
                    `Updated Product: Changed stock for "${productName}" (ID: ${productId}) from ${oldStockQuantity} to ${newStock}`
                );
                await activityRequest.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);

                res.json({ success: true, message: 'Stock updated and materials deducted successfully!' });
            } else if (quantityToAdd < 0) {
                 // Handle stock reduction separately (not via AddProductStock procedure)
                 // For now, directly update if stock is reduced (e.g., manual correction or removal)
                 const updateStockRequest = pool.request();
                 updateStockRequest.input('newStock', sql.Int, newStock);
                 updateStockRequest.input('productid', sql.Int, productId);
                 await updateStockRequest.query('UPDATE Products SET StockQuantity = @newStock WHERE ProductID = @productid');

                 // Log the activity for manual stock reduction
                 const activityRequest = pool.request();
                 activityRequest.input('userid', sql.Int, req.session.user.id);
                 activityRequest.input('action', sql.NVarChar, 'UPDATE');
                 activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                 activityRequest.input('description', sql.NVarChar,
                     `Updated Product: Changed stock for "${productName}" (ID: ${productId}) from ${oldStockQuantity} to ${newStock}`
                 );
                 await activityRequest.query(`
                     INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                     VALUES (@userid, @action, @tableaffected, @description)
                 `);
                 res.json({ success: true, message: 'Stock reduced successfully.' });
            } else {
                // No change in stock
                res.json({ success: true, message: 'No change in stock quantity.' });
            }
        } catch (err) {
            console.error('Error updating product stock:', err);
            // Check if the error is from the stored procedure (e.g., not enough materials)
            if (err.message.includes('Not enough raw materials available')) {
                res.status(400).json({ success: false, message: err.message, error: err.message });
            } else {
                res.status(500).json({ success: false, message: 'Failed to update stock.', error: err.message });
            }
        }
    });

    // Admin Alerts route
    router.get('/Employee/Admin/Alerts', isAuthenticated, hasRole('Admin'), async (req, res) => {
        res.render('Employee/Admin/AdminAlerts', { user: req.session.user });
    });

    // Admin Manage Users route
    router.get('/Employee/Admin/ManageUsers', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.UserID, u.Username, u.FullName, u.Email, r.RoleName, u.IsActive, u.CreatedAt
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
            `);
            const users = result.recordset;
            res.render('Employee/Admin/AdminManageUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('Error fetching users:', err);
            req.flash('error', 'Could not fetch user data.');
            res.render('Employee/Admin/AdminManageUsers', { user: req.session.user, users: [] });
        }
    });

    // API endpoint to fetch low stock data
    router.get('/Employee/Admin/Alerts/Data', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();

            // Fetch low stock products (quantity between 1 and 15 or 0)
            const productsResult = await pool.request().query(`
                SELECT ProductID, Name, StockQuantity
                FROM Products
                WHERE StockQuantity <= 15
                ORDER BY StockQuantity ASC
            `);
            const lowStockProducts = productsResult.recordset;

            // Fetch low stock raw materials (quantity between 1 and 15 or 0) and only active ones
            const materialsResult = await pool.request().query(`
                SELECT MaterialID, Name, QuantityAvailable, Unit
                FROM RawMaterials
                WHERE QuantityAvailable <= 15 AND IsActive = 1
                ORDER BY QuantityAvailable ASC
            `);
            const lowStockMaterials = materialsResult.recordset;

            res.json({ success: true, products: lowStockProducts, rawMaterials: lowStockMaterials });
        } catch (err) {
            console.error('Error fetching low stock data:', err);
            res.json({ success: false, message: 'Failed to fetch alerts data.' });
        }
    });

    // API to fetch all employee accounts for AdminManageUsers.js
    router.get('/Employee/Admin/Users/EmployeesData', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT U.UserID, U.Username, U.FullName, U.Email, R.RoleName, U.IsActive, U.CreatedAt
                FROM Users U
                JOIN Roles R ON U.RoleID = R.RoleID
            `);
            res.json({ success: true, employees: result.recordset });
        } catch (err) {
            console.error('Error fetching employee accounts:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch employee accounts.', error: err.message });
        }
    });

    // API to fetch all customer accounts for AdminManageUsers.js
    router.get('/Employee/Admin/Users/CustomersData', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT CustomerID, FullName, Email, PhoneNumber, IsActive, CreatedAt
                FROM Customers
            `);
            res.json({ success: true, customers: result.recordset });
        } catch (err) {
            console.error('Error fetching customer accounts:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch customer accounts.', error: err.message });
        }
    });

    // Admin Logs route
    router.get('/Employee/Admin/Logs', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            const logs = result.recordset;
            res.render('Employee/Admin/AdminLogs', { user: req.session.user, logs: logs });
        } catch (err) {
            console.error('Error fetching activity logs:', err);
            req.flash('error', 'Could not fetch activity logs.');
            res.render('Employee/Admin/AdminLogs', { user: req.session.user, logs: [] });
        }
    });

    // API endpoint for Activity Logs data
    router.get('/Employee/Admin/Logs/Data', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            const logs = result.recordset;
            res.json({ success: true, logs: logs });
        } catch (err) {
            console.error('Error fetching activity logs data:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve activity logs data.', error: err.message });
        }
    });

    // --- Terms and Conditions API Routes ---
    // GET /api/admin/terms - Fetch terms and conditions
    router.get('/api/admin/terms', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            
            // Check if terms table exists
            try {
                const query = 'SELECT TOP 1 * FROM terms_and_conditions ORDER BY id DESC';
                const result = await pool.request().query(query);
                
                if (result.recordset.length === 0) {
                    return res.json({
                        signupTermsTitle: 'Terms & Conditions',
                        signupTermsContent: 'By creating an account, you agree to:\n• Our Terms of Service and Privacy Policy\n• Receive communications about your account and orders\n• Provide accurate and complete information\n• Maintain the security of your account credentials',
                        signupTermsCheckboxText: 'I agree to the Terms and Conditions',
                        checkoutTermsTitle: 'Terms and Conditions',
                        checkoutTermsContent: 'By proceeding with this payment, you agree to our Terms and Conditions. Please read them carefully before confirming your order.\n\n• All sales are final unless otherwise stated.\n• Shipping and delivery times are estimates and may vary.\n• You are responsible for providing accurate shipping information.\n• For full details, please visit our Terms and Conditions page.',
                        checkoutTermsCheckboxText: 'I have read and agree to the Terms and Conditions',
                        termsLastUpdated: '',
                        termsVersion: '1.0',
                        requireAgreement: true
                    });
                }
                
                const terms = result.recordset[0];
                res.json({
                    signupTermsTitle: terms.signup_terms_title,
                    signupTermsContent: terms.signup_terms_content,
                    signupTermsCheckboxText: terms.signup_terms_checkbox_text,
                    checkoutTermsTitle: terms.checkout_terms_title,
                    checkoutTermsContent: terms.checkout_terms_content,
                    checkoutTermsCheckboxText: terms.checkout_terms_checkbox_text,
                    termsLastUpdated: terms.terms_last_updated,
                    termsVersion: terms.terms_version,
                    requireAgreement: terms.require_agreement
                });
            } catch (tableError) {
                // Table doesn't exist, return default values
                console.log('Terms table does not exist, returning default values');
                res.json({
                    signupTermsTitle: 'Terms & Conditions',
                    signupTermsContent: 'By creating an account, you agree to:\n• Our Terms of Service and Privacy Policy\n• Receive communications about your account and orders\n• Provide accurate and complete information\n• Maintain the security of your account credentials',
                    signupTermsCheckboxText: 'I agree to the Terms and Conditions',
                    checkoutTermsTitle: 'Terms and Conditions',
                    checkoutTermsContent: 'By proceeding with this payment, you agree to our Terms and Conditions. Please read them carefully before confirming your order.\n\n• All sales are final unless otherwise stated.\n• Shipping and delivery times are estimates and may vary.\n• You are responsible for providing accurate shipping information.\n• For full details, please visit our Terms and Conditions page.',
                    checkoutTermsCheckboxText: 'I have read and agree to the Terms and Conditions',
                    termsLastUpdated: '',
                    termsVersion: '1.0',
                    requireAgreement: true
                });
            }
        } catch (error) {
            console.error('Error fetching terms and conditions:', error);
            res.status(500).json({ error: 'Failed to fetch terms and conditions' });
        }
    });

    // POST /api/admin/terms - Save terms and conditions
    router.post('/api/admin/terms', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            console.log('Received terms save request:', req.body);
            
            const {
                signupTermsTitle,
                signupTermsContent,
                signupTermsCheckboxText,
                checkoutTermsTitle,
                checkoutTermsContent,
                checkoutTermsCheckboxText,
                termsLastUpdated,
                termsVersion,
                requireAgreement
            } = req.body;
            
            // Validate required fields
            if (!signupTermsTitle || !checkoutTermsTitle) {
                return res.status(400).json({ 
                    success: false, 
                    error: 'Sign-up and checkout titles are required' 
                });
            }
            
            await pool.connect();
            
            // Check if terms table exists, if not create it
            try {
                await pool.request().query('SELECT TOP 1 * FROM terms_and_conditions');
            } catch (tableError) {
                console.log('Terms table does not exist, creating it...');
                const createTableQuery = `
                    CREATE TABLE terms_and_conditions (
                        id INT IDENTITY(1,1) PRIMARY KEY,
                        signup_terms_title NVARCHAR(255) DEFAULT 'Terms & Conditions',
                        signup_terms_content NTEXT,
                        signup_terms_checkbox_text NVARCHAR(255) DEFAULT 'I agree to the Terms and Conditions',
                        checkout_terms_title NVARCHAR(255) DEFAULT 'Terms and Conditions',
                        checkout_terms_content NTEXT,
                        checkout_terms_checkbox_text NVARCHAR(255) DEFAULT 'I have read and agree to the Terms and Conditions',
                        terms_last_updated DATE,
                        terms_version NVARCHAR(50) DEFAULT '1.0',
                        require_agreement BIT DEFAULT 1,
                        created_at DATETIME2 DEFAULT GETDATE(),
                        updated_at DATETIME2 DEFAULT GETDATE()
                    )
                `;
                await pool.request().query(createTableQuery);
                console.log('Terms table created successfully');
            }
            
            // Check if terms already exist
            const checkQuery = 'SELECT TOP 1 id FROM terms_and_conditions ORDER BY id DESC';
            const checkResult = await pool.request().query(checkQuery);
            
            if (checkResult.recordset.length > 0) {
                // Update existing terms
                const updateQuery = `
                    UPDATE terms_and_conditions SET
                        signup_terms_title = @signupTermsTitle,
                        signup_terms_content = @signupTermsContent,
                        signup_terms_checkbox_text = @signupTermsCheckboxText,
                        checkout_terms_title = @checkoutTermsTitle,
                        checkout_terms_content = @checkoutTermsContent,
                        checkout_terms_checkbox_text = @checkoutTermsCheckboxText,
                        terms_last_updated = @termsLastUpdated,
                        terms_version = @termsVersion,
                        require_agreement = @requireAgreement,
                        updated_at = GETDATE()
                    WHERE id = @id
                `;
                
                await pool.request()
                    .input('signupTermsTitle', sql.NVarChar, signupTermsTitle || 'Terms & Conditions')
                    .input('signupTermsContent', sql.NText, signupTermsContent || '')
                    .input('signupTermsCheckboxText', sql.NVarChar, signupTermsCheckboxText || 'I agree to the Terms and Conditions')
                    .input('checkoutTermsTitle', sql.NVarChar, checkoutTermsTitle || 'Terms and Conditions')
                    .input('checkoutTermsContent', sql.NText, checkoutTermsContent || '')
                    .input('checkoutTermsCheckboxText', sql.NVarChar, checkoutTermsCheckboxText || 'I have read and agree to the Terms and Conditions')
                    .input('termsLastUpdated', sql.Date, termsLastUpdated || new Date().toISOString().split('T')[0])
                    .input('termsVersion', sql.NVarChar, termsVersion || '1.0')
                    .input('requireAgreement', sql.Bit, requireAgreement !== undefined ? requireAgreement : true)
                    .input('id', sql.Int, checkResult.recordset[0].id)
                    .query(updateQuery);
                    
                console.log('Terms updated successfully');
            } else {
                // Insert new terms
                const insertQuery = `
                    INSERT INTO terms_and_conditions (
                        signup_terms_title,
                        signup_terms_content,
                        signup_terms_checkbox_text,
                        checkout_terms_title,
                        checkout_terms_content,
                        checkout_terms_checkbox_text,
                        terms_last_updated,
                        terms_version,
                        require_agreement
                    ) VALUES (
                        @signupTermsTitle,
                        @signupTermsContent,
                        @signupTermsCheckboxText,
                        @checkoutTermsTitle,
                        @checkoutTermsContent,
                        @checkoutTermsCheckboxText,
                        @termsLastUpdated,
                        @termsVersion,
                        @requireAgreement
                    )
                `;
                
                await pool.request()
                    .input('signupTermsTitle', sql.NVarChar, signupTermsTitle || 'Terms & Conditions')
                    .input('signupTermsContent', sql.NText, signupTermsContent || '')
                    .input('signupTermsCheckboxText', sql.NVarChar, signupTermsCheckboxText || 'I agree to the Terms and Conditions')
                    .input('checkoutTermsTitle', sql.NVarChar, checkoutTermsTitle || 'Terms and Conditions')
                    .input('checkoutTermsContent', sql.NText, checkoutTermsContent || '')
                    .input('checkoutTermsCheckboxText', sql.NVarChar, checkoutTermsCheckboxText || 'I have read and agree to the Terms and Conditions')
                    .input('termsLastUpdated', sql.Date, termsLastUpdated || new Date().toISOString().split('T')[0])
                    .input('termsVersion', sql.NVarChar, termsVersion || '1.0')
                    .input('requireAgreement', sql.Bit, requireAgreement !== undefined ? requireAgreement : true)
                    .query(insertQuery);
                    
                console.log('Terms inserted successfully');
            }
            
            res.json({ success: true, message: 'Terms and conditions saved successfully' });
        } catch (error) {
            console.error('Error saving terms and conditions:', error);
            res.status(500).json({ 
                success: false,
                error: 'Failed to save terms and conditions',
                details: error.message 
            });
        }
    });

    // GET /api/terms - Public endpoint to fetch terms for frontend
    router.get('/api/terms', async (req, res) => {
        try {
            await pool.connect();
            
            // Check if terms table exists
            try {
                const query = 'SELECT TOP 1 * FROM terms_and_conditions ORDER BY id DESC';
                const result = await pool.request().query(query);
                
                if (result.recordset.length === 0) {
                    return res.json({
                        signupTerms: {
                            title: 'Terms & Conditions',
                            content: 'By creating an account, you agree to:\n• Our Terms of Service and Privacy Policy\n• Receive communications about your account and orders\n• Provide accurate and complete information\n• Maintain the security of your account credentials',
                            checkboxText: 'I agree to the Terms and Conditions'
                        },
                        checkoutTerms: {
                            title: 'Terms and Conditions',
                            content: 'By proceeding with this payment, you agree to our Terms and Conditions. Please read them carefully before confirming your order.\n\n• All sales are final unless otherwise stated.\n• Shipping and delivery times are estimates and may vary.\n• You are responsible for providing accurate shipping information.\n• For full details, please visit our Terms and Conditions page.',
                            checkboxText: 'I have read and agree to the Terms and Conditions'
                        },
                        requireAgreement: true
                    });
                }
                
                const terms = result.recordset[0];
                res.json({
                    signupTerms: {
                        title: terms.signup_terms_title,
                        content: terms.signup_terms_content,
                        checkboxText: terms.signup_terms_checkbox_text
                    },
                    checkoutTerms: {
                        title: terms.checkout_terms_title,
                        content: terms.checkout_terms_content,
                        checkboxText: terms.checkout_terms_checkbox_text
                    },
                    requireAgreement: terms.require_agreement,
                    lastUpdated: terms.terms_last_updated,
                    version: terms.terms_version
                });
            } catch (tableError) {
                // Table doesn't exist, return default values
                console.log('Terms table does not exist, returning default values for public API');
                res.json({
                    signupTerms: {
                        title: 'Terms & Conditions',
                        content: 'By creating an account, you agree to:\n• Our Terms of Service and Privacy Policy\n• Receive communications about your account and orders\n• Provide accurate and complete information\n• Maintain the security of your account credentials',
                        checkboxText: 'I agree to the Terms and Conditions'
                    },
                    checkoutTerms: {
                        title: 'Terms and Conditions',
                        content: 'By proceeding with this payment, you agree to our Terms and Conditions. Please read them carefully before confirming your order.\n\n• All sales are final unless otherwise stated.\n• Shipping and delivery times are estimates and may vary.\n• You are responsible for providing accurate shipping information.\n• For full details, please visit our Terms and Conditions page.',
                        checkboxText: 'I have read and agree to the Terms and Conditions'
                    },
                    requireAgreement: true
                });
            }
        } catch (error) {
            console.error('Error fetching public terms:', error);
            res.status(500).json({ error: 'Failed to fetch terms and conditions' });
        }
    });

    // Other routes will go here
    // Example: User Management routes
    router.get('/Employee/Admin/ManageUsers', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.UserID, u.Username, u.FullName, u.Email, r.RoleName, u.IsActive, u.CreatedAt
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
            `);
            const users = result.recordset;
            res.render('Employee/Admin/AdminManageUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('Error fetching users:', err);
            req.flash('error', 'Could not fetch user data.');
            res.render('Employee/Admin/AdminManageUsers', { user: req.session.user, users: [] });
        }
    });

    router.post('/Employee/Admin/ManageUsers/ToggleActive/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const userId = req.params.id;
        try {
            await pool.connect();
            const request = pool.request();
            request.input('userid', sql.Int, userId);

            const userResult = await request.query('SELECT IsActive, FullName FROM Users WHERE UserID = @userid');
            if (userResult.recordset.length === 0) {
                req.flash('error', 'User not found.');
                return res.redirect('/Employee/Admin/ManageUsers');
            }
            const currentIsActive = userResult.recordset[0].IsActive;
            const newIsActive = !currentIsActive;
            const fullName = userResult.recordset[0].FullName;

            const result = await request.query(`
                UPDATE Users
                SET IsActive = @newIsActive
                WHERE UserID = @userid
            `);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                const action = newIsActive ? 'Activated' : 'Deactivated';
                request.input('action', sql.NVarChar, 'UPDATE');
                request.input('tableaffected', sql.NVarChar, 'Users');
                request.input('recordid', sql.Int, userId);
                request.input('description', sql.NVarChar, `${action} user: ${fullName} (ID: ${userId})`);
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description)
                    VALUES (@userid, @action, @tableaffected, @recordid, @description)
                `);
                req.flash('success', `User ${fullName} successfully ${action.toLowerCase()}.`);
            } else {
                req.flash('error', 'Failed to toggle user status. User not found.');
            }
            res.redirect('/Employee/Admin/ManageUsers');
        } catch (err) {
            console.error('Error toggling user active status:', err);
            req.flash('error', 'An error occurred while toggling user status. Details: ' + err.message);
            res.redirect('/Employee/Admin/ManageUsers');
        }
    });

    router.post('/Employee/Admin/ManageUsers/Delete/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const userId = req.params.id;
        try {
            await pool.connect();
            const request = pool.request();
            request.input('userid', sql.Int, userId);

            const userResult = await request.query('SELECT FullName FROM Users WHERE UserID = @userid');
            if (userResult.recordset.length === 0) {
                req.flash('error', 'User not found.');
                return res.redirect('/Employee/Admin/ManageUsers');
            }
            const fullName = userResult.recordset[0].FullName;

            const result = await request.query(`
                DELETE FROM Users
                WHERE UserID = @userid
            `);

            if (result.rowsAffected[0] > 0) {
                // Log the activity
                request.input('userid', sql.Int, req.session.user.id);
                request.input('action', sql.NVarChar, 'DELETE');
                request.input('tableaffected', sql.NVarChar, 'Users');
                request.input('recordid', sql.Int, userId);
                request.input('description', sql.NVarChar, `Deleted user: ${fullName} (ID: ${userId})`);
                await request.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description)
                    VALUES (@userid, @action, @tableaffected, @recordid, @description)
                `);
                req.flash('success', `User ${fullName} successfully deleted.`);
            } else {
                req.flash('error', 'Failed to delete user. User not found.');
            }
            res.redirect('/Employee/Admin/ManageUsers');
        } catch (err) {
            console.error('Error deleting user:', err);
            req.flash('error', 'An error occurred while deleting the user. Details: ' + err.message);
            res.redirect('/Employee/Admin/ManageUsers');
        }
    });

    // Edit User (Admin)
    router.post('/Employee/Admin/Users/Edit', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const { userId, username, fullName, email, roleId, isActive } = req.body;
        try {
            await pool.connect();
            const request = pool.request();
            request.input('userId', sql.Int, userId);
            request.input('username', sql.NVarChar, username);
            request.input('fullName', sql.NVarChar, fullName);
            request.input('email', sql.NVarChar, email);
            request.input('roleId', sql.Int, roleId);
            request.input('isActive', sql.Bit, isActive);

            // Get old user info for logging
            const oldUserResult = await request.query('SELECT * FROM Users WHERE UserID = @userId');
            const oldUser = oldUserResult.recordset[0];

            // Update user
            await request.query(`
                UPDATE Users
                SET Username = @username, FullName = @fullName, Email = @email, RoleID = @roleId, IsActive = @isActive
                WHERE UserID = @userId
            `);

            // Log the update
            const changes = [];
            if (oldUser.Username !== username) changes.push(`Username: '${oldUser.Username}' â†' '${username}'`);
            if (oldUser.FullName !== fullName) changes.push(`FullName: '${oldUser.FullName}' â†' '${fullName}'`);
            if (oldUser.Email !== email) changes.push(`Email: '${oldUser.Email}' â†' '${email}'`);
            if (oldUser.RoleID !== parseInt(roleId)) changes.push(`RoleID: '${oldUser.RoleID}' â†' '${roleId}'`);
            if (oldUser.IsActive !== (isActive === '1' || isActive === 1 || isActive === true)) changes.push(`IsActive: '${oldUser.IsActive}' â†' '${isActive}'`);
            const description = changes.length > 0 ? `Updated user (ID: ${userId}): ` + changes.join('; ') : `Updated user (ID: ${userId})`;

            const logRequest = pool.request();
            logRequest.input('userid', sql.Int, req.session.user.id);
            logRequest.input('action', sql.NVarChar, 'UPDATE');
            logRequest.input('tableaffected', sql.NVarChar, 'Users');
            logRequest.input('recordid', sql.Int, userId);
            logRequest.input('description', sql.NVarChar, description);
            await logRequest.query(`
                INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description)
                VALUES (@userid, @action, @tableaffected, @recordid, @description)
            `);

            req.flash('success', 'User updated successfully.');
            res.redirect('/Employee/Admin/ManageUsers');
        } catch (err) {
            console.error('Error updating user:', err);
            req.flash('error', 'Failed to update user. ' + err.message);
            res.redirect('/Employee/Admin/ManageUsers');
        }
    });

    // Customer Management API endpoints for Admin
    router.get('/Employee/Admin/Users/CustomerDetails/:customerId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const customerId = req.params.customerId;
            await pool.connect();
            
            // Get customer details
            const customerResult = await pool.request()
                .input('customerId', sql.Int, customerId)
                .query(`
                    SELECT CustomerID, FullName, Email, PhoneNumber, IsActive, CreatedAt
                    FROM Customers 
                    WHERE CustomerID = @customerId
                `);
            
            if (customerResult.recordset.length === 0) {
                return res.status(404).json({ success: false, message: 'Customer not found' });
            }
            
            const customer = customerResult.recordset[0];
            
            // Get customer addresses
            const addressesResult = await pool.request()
                .input('customerId', sql.Int, customerId)
                .query(`
                    SELECT AddressID, Label, HouseNumber, Street, Barangay, City, Province, Region, PostalCode, Country, IsDefault, CreatedAt
                    FROM CustomerAddresses 
                    WHERE CustomerID = @customerId
                    ORDER BY IsDefault DESC, CreatedAt ASC
                `);
            
            res.json({ 
                success: true, 
                customer: customer,
                addresses: addressesResult.recordset
            });
        } catch (err) {
            console.error('Error fetching customer details:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch customer details', error: err.message });
        }
    });

    router.post('/Employee/Admin/Users/CustomerEdit', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const { customerId, fullName, email, phoneNumber, isActive } = req.body;
            await pool.connect();
            
            // Convert isActive to proper boolean value
            const isActiveBool = isActive === '1' || isActive === 1 || isActive === true;
            
            console.log('Customer Edit Request:', {
                customerId,
                fullName,
                email,
                phoneNumber,
                isActive: isActive,
                isActiveBool: isActiveBool
            });
            
            // Update customer
            const result = await pool.request()
                .input('customerId', sql.Int, customerId)
                .input('fullName', sql.NVarChar, fullName)
                .input('email', sql.NVarChar, email)
                .input('phoneNumber', sql.NVarChar, phoneNumber)
                .input('isActive', sql.Bit, isActiveBool)
                .query(`
                    UPDATE Customers 
                    SET FullName = @fullName, Email = @email, PhoneNumber = @phoneNumber, IsActive = @isActive
                    WHERE CustomerID = @customerId
                `);
            
            console.log('Update result:', result);
            console.log('Rows affected:', result.rowsAffected);
            
            // Verify the update by querying the customer again
            const verifyResult = await pool.request()
                .input('customerId', sql.Int, customerId)
                .query(`
                    SELECT CustomerID, FullName, Email, PhoneNumber, IsActive 
                    FROM Customers 
                    WHERE CustomerID = @customerId
                `);
            
            console.log('Verification query result:', verifyResult.recordset[0]);
            
            res.json({ success: true, message: 'Customer updated successfully' });
        } catch (err) {
            console.error('Error updating customer:', err);
            res.status(500).json({ success: false, message: 'Failed to update customer', error: err.message });
        }
    });

    // EmpLogin routes
    router.get('/EmpLogin', (req, res) => {
        res.render('EmpLogin/EmpLogin', { message: req.flash('error') });
    });

    router.post('/login', async (req, res) => {
        const { username, password } = req.body;

        try {
            await pool.connect();
            const request = pool.request();
            request.input('username', sql.NVarChar, username);
            const result = await request.query(`
                SELECT u.UserID, u.Username, u.PasswordHash, u.FullName, r.RoleName
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
                WHERE u.Username = @username AND u.IsActive = 1
            `);

            const user = result.recordset[0];

            if (user && user.PasswordHash === password) { // Simple password check, use bcrypt in production
                req.session.user = {
                    id: user.UserID,
                    username: user.Username,
                    fullName: user.FullName,
                    role: user.RoleName
                };
                req.flash('success', 'Logged in successfully!');

                switch (user.RoleName) {
                    case 'Admin':
                        res.redirect('/Employee/AdminIndex');
                        break;
                    case 'InventoryManager':
                        res.redirect('/Employee/InventoryManager');
                        break;
                    case 'TransactionManager':
                        res.redirect('/Employee/TransactionManager');
                        break;
                    case 'UserManager':
                        res.redirect('/Employee/UserManager');
                        break;
                    case 'OrderSupport':
                        res.redirect('/Employee/OrderSupport');
                        break;
                    default:
                        req.flash('error', 'Unknown role.');
                        res.redirect('/EmpLogin');
                }
            } else {
                req.flash('error', 'Invalid username or password, or account is inactive.');
                res.redirect('/EmpLogin');
            }
        } catch (err) {
            console.error('Login error:', err);
            req.flash('error', 'An error occurred during login. Please try again.');
            res.redirect('/EmpLogin');
        }
    });

    router.get('/logout', (req, res) => {
        req.session.destroy(err => {
            if (err) {
                console.error('Error destroying session:', err);
                return res.redirect('/');
            }
            res.clearCookie('connect.sid'); // Clear session cookie
            req.flash('success', 'You have been logged out.');
            res.redirect('/EmpLogin');
        });
    });

    // Admin Archived Items route
    router.get('/Employee/Admin/Archived', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT * FROM Products WHERE IsActive = 0');
            const materialsResult = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 0');
            res.render('Employee/Admin/AdminArchived', {
                user: req.session.user,
                archivedProducts: productsResult.recordset,
                archivedMaterials: materialsResult.recordset
            });
        } catch (err) {
            console.error('Error fetching archived items:', err);
            res.render('Employee/Admin/AdminArchived', {
                user: req.session.user,
                archivedProducts: [],
                archivedMaterials: [],
                error: 'Failed to load archived items.'
            });
        }
    });

    // Reactivate archived product
    router.post('/Employee/Admin/Archived/ReactivateProduct/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            // Fetch product name for logging
            const productResult = await pool.request().input('productId', sql.Int, productId).query('SELECT Name FROM Products WHERE ProductID = @productId');
            const productName = productResult.recordset[0]?.Name || '';
            await pool.request()
                .input('productId', sql.Int, productId)
                .query('UPDATE Products SET IsActive = 1 WHERE ProductID = @productId');
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'REACTIVATE')
                .input('tableaffected', sql.NVarChar, 'Products')
                .input('recordid', sql.Int, productId)
                .input('description', sql.NVarChar, `Reactivated product "${productName}" (ID: ${productId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            res.redirect('/Employee/Admin/Archived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating product:', err);
            res.redirect('/Employee/Admin/Archived');
        }
    });

    // Reactivate archived raw material
    router.post('/Employee/Admin/Archived/ReactivateMaterial/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            // Fetch material name for logging
            const materialResult = await pool.request().input('materialId', sql.Int, materialId).query('SELECT Name FROM RawMaterials WHERE MaterialID = @materialId');
            const materialName = materialResult.recordset[0]?.Name || '';
            await pool.request()
                .input('materialId', sql.Int, materialId)
                .query('UPDATE RawMaterials SET IsActive = 1 WHERE MaterialID = @materialId');
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'REACTIVATE')
                .input('tableaffected', sql.NVarChar, 'RawMaterials')
                .input('recordid', sql.Int, materialId)
                .input('description', sql.NVarChar, `Reactivated raw material "${materialName}" (ID: ${materialId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            res.redirect('/Employee/Admin/Archived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating material:', err);
            res.redirect('/Employee/Admin/Archived');
        }
    });

    // Inventory Manager routes (duplicated from Admin, but for InventoryManager role)
    router.get('/Employee/Inventory/InvManagerProducts', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;
            // Get total count
            const countResult = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            const total = countResult.recordset[0].count;
            const totalPages = Math.ceil(total / limit);
            // Get paginated products with discount information
            const result = await pool.request().query(`
                SELECT 
                    p.*,
                    pd.DiscountID,
                    pd.DiscountType,
                    pd.DiscountValue,
                    pd.StartDate as DiscountStartDate,
                    pd.EndDate as DiscountEndDate,
                    pd.IsActive as DiscountIsActive,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price - (p.Price * pd.DiscountValue / 100)
                        WHEN pd.DiscountType = 'fixed' THEN 
                            GREATEST(p.Price - pd.DiscountValue, 0)
                        ELSE p.Price
                    END as DiscountedPrice,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price * pd.DiscountValue / 100
                        WHEN pd.DiscountType = 'fixed' THEN 
                            LEAST(pd.DiscountValue, p.Price)
                        ELSE 0
                    END as DiscountAmount
                FROM Products p
                LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                    AND pd.IsActive = 1 
                    AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                WHERE p.IsActive = 1
                ORDER BY p.ProductID DESC
                OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
            `);
            const products = result.recordset;
            res.render('Employee/Inventory/InvManagerProducts', { user: req.session.user, products, page, totalPages });
        } catch (err) {
            console.error('Error fetching products:', err);
            req.flash('error', 'Could not fetch products.');
            res.render('Employee/Inventory/InvManagerProducts', { user: req.session.user, products: [], page: 1, totalPages: 1 });
        }
    });

    router.get('/Employee/Inventory/InvManagerMaterials', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 1');
            const materials = result.recordset;
            res.render('Employee/Inventory/InvManagerMaterials', { user: req.session.user, materials: materials });
        } catch (err) {
            console.error('Error fetching raw materials:', err);
            req.flash('error', 'Could not fetch raw materials.');
            res.render('Employee/Inventory/InvManagerMaterials', { user: req.session.user, materials: [] });
        }
    });

    router.get('/Employee/Inventory/InvManagerAlerts', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), (req, res) => {
        res.render('Employee/Inventory/InvManagerAlerts', { user: req.session.user });
    });

    router.get('/Employee/Inventory/InvManagerArchived', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT * FROM Products WHERE IsActive = 0');
            const materialsResult = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 0');
            res.render('Employee/Inventory/InvManagerArchived', {
                user: req.session.user,
                archivedProducts: productsResult.recordset,
                archivedMaterials: materialsResult.recordset
            });
        } catch (err) {
            console.error('Error fetching archived items:', err);
            res.render('Employee/Inventory/InvManagerArchived', {
                user: req.session.user,
                archivedProducts: [],
                archivedMaterials: [],
                error: 'Failed to load archived items.'
            });
        }
    });

    router.get('/Employee/Inventory/InvManagerLogs', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('logs'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            const logs = result.recordset;
            res.render('Employee/Inventory/InvManagerLogs', { user: req.session.user, logs: logs });
        } catch (err) {
            console.error('Error fetching activity logs:', err);
            req.flash('error', 'Could not fetch activity logs.');
            res.render('Employee/Inventory/InvManagerLogs', { user: req.session.user, logs: [] });
        }
    });

    // Transaction Manager routes (mirrors Inventory Manager, but different role & views)
    router.get('/Employee/Transaction/TransacProducts', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const page = parseInt(req.query.page) || 1;
            const limit = 10;
            const offset = (page - 1) * limit;
            const countResult = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            const total = countResult.recordset[0].count;
            const totalPages = Math.ceil(total / limit);
            const result = await pool.request().query(`
                SELECT 
                    p.*,
                    pd.DiscountID,
                    pd.DiscountType,
                    pd.DiscountValue,
                    pd.StartDate as DiscountStartDate,
                    pd.EndDate as DiscountEndDate,
                    pd.IsActive as DiscountIsActive,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price - (p.Price * pd.DiscountValue / 100)
                        WHEN pd.DiscountType = 'fixed' THEN 
                            GREATEST(p.Price - pd.DiscountValue, 0)
                        ELSE p.Price
                    END as DiscountedPrice,
                    CASE 
                        WHEN pd.DiscountType = 'percentage' THEN 
                            p.Price * pd.DiscountValue / 100
                        WHEN pd.DiscountType = 'fixed' THEN 
                            LEAST(pd.DiscountValue, p.Price)
                        ELSE 0
                    END as DiscountAmount
                FROM Products p
                LEFT JOIN ProductDiscounts pd ON p.ProductID = pd.ProductID 
                    AND pd.IsActive = 1 
                    AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
                WHERE p.IsActive = 1
                ORDER BY p.ProductID DESC
                OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
            `);
            const products = result.recordset;
            res.render('Employee/Transaction/TransacProducts', { user: req.session.user, products, page, totalPages });
        } catch (err) {
            console.error('Error fetching transaction products:', err);
            req.flash('error', 'Could not fetch products.');
            res.render('Employee/Transaction/TransacProducts', { user: req.session.user, products: [], page: 1, totalPages: 1 });
        }
    });

    router.post('/Employee/Transaction/TransacProducts/Add', isAuthenticated, hasRole('TransactionManager'), upload.single('image'), async (req, res) => {
        try {
            const { name, description, price, stockquantity, category, dimensions, requiredMaterials } = req.body;
            let imageUrl = null;
            if (req.file) imageUrl = '/uploads/' + req.file.filename;

            await pool.connect();
            const tx = new sql.Transaction(pool);
            await tx.begin();
            try {
                const reqTx = new sql.Request(tx);
                reqTx.input('name', sql.NVarChar, name);
                reqTx.input('description', sql.NVarChar, description || null);
                reqTx.input('price', sql.Decimal(10, 2), parseFloat(price));
                reqTx.input('stockquantity', sql.Int, parseInt(stockquantity));
                reqTx.input('category', sql.NVarChar, category || null);
                reqTx.input('dimensions', sql.NVarChar, dimensions || null);
                reqTx.input('imageurl', sql.NVarChar, imageUrl);
                const productResult = await reqTx.query(`
                    INSERT INTO Products (Name, Description, Price, StockQuantity, Category, Dimensions, ImageURL)
                    OUTPUT INSERTED.ProductID
                    VALUES (@name, @description, @price, @stockquantity, @category, @dimensions, @imageurl)
                `);
                const newProductID = productResult.recordset[0].ProductID;
                const materials = JSON.parse(requiredMaterials || '[]');
                for (const material of materials) {
                    await new sql.Request(tx)
                        .input('productid', sql.Int, newProductID)
                        .input('materialid', sql.Int, material.materialId)
                        .input('quantityrequired', sql.Int, material.quantityRequired)
                        .query('INSERT INTO ProductMaterials (ProductID, MaterialID, QuantityRequired) VALUES (@productid, @materialid, @quantityrequired)');
                }
                await tx.commit();
                res.json({ success: true, message: 'Product added successfully!' });
            } catch (e) {
                try { await tx.rollback(); } catch (_) {}
                throw e;
            }
        } catch (err) {
            console.error('Transac add product failed:', err);
            res.json({ success: false, message: 'Failed to add product.' });
        }
    });

    router.post('/Employee/Transaction/TransacProducts/Edit', isAuthenticated, hasRole('TransactionManager'), upload.single('image'), async (req, res) => {
        try {
            const { productid, name, description, price, stockquantity, category, dimensions, currentImageURL } = req.body;
            let imageUrl = currentImageURL;
            if (req.file) imageUrl = '/uploads/' + req.file.filename;
            await pool.connect();
            await pool.request()
                .input('productid', sql.Int, productid)
                .input('name', sql.NVarChar, name)
                .input('description', sql.NVarChar, description || null)
                .input('price', sql.Decimal(10, 2), parseFloat(price))
                .input('stockquantity', sql.Int, parseInt(stockquantity))
                .input('category', sql.NVarChar, category || null)
                .input('dimensions', sql.NVarChar, dimensions || null)
                .input('imageurl', sql.NVarChar, imageUrl)
                .query(`UPDATE Products SET Name=@name, Description=@description, Price=@price, StockQuantity=@stockquantity, Category=@category, Dimensions=@dimensions, ImageURL=@imageurl WHERE ProductID=@productid`);
            res.json({ success: true, message: 'Product updated successfully!' });
        } catch (err) {
            console.error('Transac edit product failed:', err);
            res.json({ success: false, message: 'Failed to update product.' });
        }
    });

    router.post('/Employee/Transaction/TransacProducts/Delete/:id', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            await pool.request().input('productId', sql.Int, req.params.id).query('UPDATE Products SET IsActive = 0 WHERE ProductID = @productId');
            req.flash('success', 'Product deleted successfully!');
            res.redirect('/Employee/Transaction/TransacProducts');
        } catch (err) {
            console.error('Transac delete product failed:', err);
            req.flash('error', 'Failed to delete product.');
            res.redirect('/Employee/Transaction/TransacProducts');
        }
    });

    router.post('/Employee/Transaction/TransacProducts/UpdateStock', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        const { productId, newStock } = req.body;
        if (!productId || newStock === undefined || newStock < 0) {
            return res.json({ success: false, message: 'Invalid product ID or stock quantity.' });
        }
        try {
            await pool.connect();
            await pool.request()
                .input('productid', sql.Int, productId)
                .input('newstock', sql.Int, newStock)
                .query('UPDATE Products SET StockQuantity=@newstock WHERE ProductID=@productid');
            res.json({ success: true, message: 'Stock updated successfully!' });
        } catch (err) {
            console.error('Transac update stock failed:', err);
            res.json({ success: false, message: 'Failed to update stock.' });
        }
    });

    router.get('/Employee/Transaction/TransacMaterials', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 1');
            res.render('Employee/Transaction/TransacMaterials', { user: req.session.user, materials: result.recordset });
        } catch (err) {
            console.error('Transac materials list failed:', err);
            res.render('Employee/Transaction/TransacMaterials', { user: req.session.user, materials: [] });
        }
    });

    router.post('/Employee/Transaction/TransacMaterials/Add', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            const { name, quantityavailable, unit } = req.body;
            await pool.connect();
            await pool.request()
                .input('name', sql.NVarChar, name)
                .input('quantity', sql.Int, parseInt(quantityavailable))
                .input('unit', sql.NVarChar, unit)
                .query('INSERT INTO RawMaterials (Name, QuantityAvailable, Unit, IsActive) VALUES (@name, @quantity, @unit, 1)');
            req.flash('success', 'Raw material added successfully!');
            res.redirect('/Employee/Transaction/TransacMaterials');
        } catch (err) {
            console.error('Transac add material failed:', err);
            req.flash('error', 'Failed to add raw material.');
            res.redirect('/Employee/Transaction/TransacMaterials');
        }
    });

    router.post('/Employee/Transaction/TransacMaterials/Edit', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            const { materialid, name, quantityavailable, unit } = req.body;
            await pool.connect();
            await pool.request()
                .input('id', sql.Int, materialid)
                .input('name', sql.NVarChar, name)
                .input('quantity', sql.Int, parseInt(quantityavailable))
                .input('unit', sql.NVarChar, unit)
                .query('UPDATE RawMaterials SET Name=@name, QuantityAvailable=@quantity, Unit=@unit WHERE MaterialID=@id');
            req.flash('success', 'Raw material updated successfully!');
            res.redirect('/Employee/Transaction/TransacMaterials');
        } catch (err) {
            console.error('Transac edit material failed:', err);
            req.flash('error', 'Failed to update raw material.');
            res.redirect('/Employee/Transaction/TransacMaterials');
        }
    });

    router.post('/Employee/Transaction/TransacMaterials/Delete/:id', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            await pool.request().input('id', sql.Int, req.params.id).query('UPDATE RawMaterials SET IsActive = 0 WHERE MaterialID=@id');
            req.flash('success', 'Raw material deleted successfully!');
            res.redirect('/Employee/Transaction/TransacMaterials');
        } catch (err) {
            console.error('Transac delete material failed:', err);
            req.flash('error', 'Failed to delete raw material.');
            res.redirect('/Employee/Transaction/TransacMaterials');
        }
    });

    // Variations pages for Transaction Manager
    router.get('/Employee/Transaction/TransacVariations', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT ProductID, Name, Price, ImageURL FROM Products WHERE IsActive = 1 ORDER BY ProductID DESC');
            res.render('Employee/Transaction/TransacVariations', { user: req.session.user, products: productsResult.recordset });
        } catch (error) {
            console.error('Transac variations list failed:', error);
            res.render('Employee/Transaction/TransacVariations', { user: req.session.user, products: [], error: 'Failed to load products.' });
        }
    });

    router.post('/Employee/Transaction/TransacVariations/Add', isAuthenticated, hasRole('TransactionManager'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { productID, variationName, color, quantity } = req.body;
            const imageUrl = req.file ? '/uploads/' + req.file.filename : null;
            await pool.request()
                .input('productID', sql.Int, parseInt(productID))
                .input('variationName', sql.NVarChar, variationName)
                .input('color', sql.NVarChar, color || null)
                .input('quantity', sql.Int, parseInt(quantity || '0'))
                .input('imageUrl', sql.NVarChar, imageUrl)
                .query(`INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedAt, IsActive) VALUES (@productID, @variationName, @color, @quantity, @imageUrl, GETDATE(), 1)`);
            res.json({ success: true, message: 'Variation added successfully!' });
        } catch (e) {
            console.error('Transac add variation failed:', e);
            res.json({ success: false, message: 'Failed to add variation' });
        }
    });

    router.get('/Employee/Transaction/TransacVariations/Get/:productId', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request()
                .input('productID', sql.Int, parseInt(req.params.productId))
                .query('SELECT VariationID, ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedAt, IsActive FROM ProductVariations WHERE ProductID=@productID AND IsActive=1 ORDER BY CreatedAt DESC');
            res.json({ success: true, variations: result.recordset });
        } catch (e) {
            console.error('Transac get variations failed:', e);
            res.json({ success: false, variations: [] });
        }
    });

    router.post('/Employee/Transaction/TransacVariations/Edit', isAuthenticated, hasRole('TransactionManager'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { variationID, variationName, color, quantity, isActive } = req.body;
            const imageUrl = req.file ? '/uploads/' + req.file.filename : null;
            let query = 'UPDATE ProductVariations SET VariationName=@variationName, Color=@color, Quantity=@quantity, IsActive=@isActive';
            if (imageUrl) query += ', VariationImageURL=@imageUrl';
            query += ' WHERE VariationID=@variationID';
            await pool.request()
                .input('variationID', sql.Int, parseInt(variationID))
                .input('variationName', sql.NVarChar, variationName)
                .input('color', sql.NVarChar, color || null)
                .input('quantity', sql.Int, parseInt(quantity || '0'))
                .input('isActive', sql.Int, parseInt(isActive ?? '1'))
                .input('imageUrl', sql.NVarChar, imageUrl)
                .query(query);
            res.json({ success: true, message: 'Variation updated successfully!' });
        } catch (e) {
            console.error('Transac edit variation failed:', e);
            res.json({ success: false, message: 'Failed to update variation' });
        }
    });

    // Transaction Manager Alerts page
    router.get('/Employee/Transaction/TransacAlerts', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('inventory'), (req, res) => {
        res.render('Employee/Transaction/TransacAlerts', { user: req.session.user });
    });

    // Alerts/Logs data for Transaction Manager
    router.get('/Employee/Transaction/TransacAlerts/Data', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const products = await pool.request().query('SELECT ProductID, Name, StockQuantity FROM Products WHERE IsActive = 1 AND StockQuantity <= 20');
            const rawMaterials = await pool.request().query('SELECT MaterialID, Name, QuantityAvailable, Unit FROM RawMaterials WHERE IsActive = 1 AND QuantityAvailable <= 20');
            res.json({ success: true, products: products.recordset, rawMaterials: rawMaterials.recordset });
        } catch (err) {
            console.error('Transac Alerts/Data failed:', err);
            res.json({ success: false, products: [], rawMaterials: [] });
        }
    });

    router.get('/Employee/Transaction/TransacLogs/Data', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 20
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            res.json({ success: true, logs: result.recordset });
        } catch (err) {
            console.error('Transac Logs/Data failed:', err);
            res.json({ success: false, logs: [] });
        }
    });

    // Transaction Manager dashboard metrics
    router.get('/api/transaction/dashboard/products-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (e) {
            res.json({ success: false, count: 0 });
        }
    });

    router.get('/api/transaction/dashboard/materials-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (e) {
            res.json({ success: false, count: 0 });
        }
    });

    router.get('/api/transaction/dashboard/alerts-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const prod = await pool.request().query('SELECT COUNT(*) as cnt FROM Products WHERE IsActive = 1 AND StockQuantity <= 20');
            const mats = await pool.request().query('SELECT COUNT(*) as cnt FROM RawMaterials WHERE IsActive = 1 AND QuantityAvailable <= 20');
            res.json({ success: true, count: (prod.recordset[0].cnt || 0) + (mats.recordset[0].cnt || 0) });
        } catch (e) {
            res.json({ success: false, count: 0 });
        }
    });

    router.get('/api/transaction/dashboard/logs-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query("SELECT COUNT(*) as count FROM ActivityLogs WHERE Timestamp >= DATEADD(day, -1, GETDATE())");
            res.json({ success: true, count: result.recordset[0].count });
        } catch (e) {
            res.json({ success: false, count: 0 });
        }
    });

    // Transaction Manager APIs used by JS
    router.get('/api/transaction/rawmaterials', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT MaterialID, Name, QuantityAvailable, Unit FROM RawMaterials WHERE IsActive = 1 ORDER BY Name');
            res.json({ success: true, materials: result.recordset });
        } catch (e) {
            res.json({ success: false, materials: [] });
        }
    });

    router.get('/api/transaction/products/:productId/materials', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const productId = parseInt(req.params.productId);
            const result = await pool.request()
                .input('productId', sql.Int, productId)
                .query(`
                    SELECT pm.ProductID, pm.MaterialID, pm.QuantityRequired, rm.Name
                    FROM ProductMaterials pm
                    JOIN RawMaterials rm ON pm.MaterialID = rm.MaterialID
                    WHERE pm.ProductID = @productId
                `);
            res.json({ success: true, materials: result.recordset });
        } catch (e) {
            res.json({ success: false, materials: [] });
        }
    });

    // Transac Archived routes
    router.get('/Employee/Transaction/TransacArchived', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT * FROM Products WHERE IsActive = 0');
            const materialsResult = await pool.request().query('SELECT * FROM RawMaterials WHERE IsActive = 0');
            res.render('Employee/Transaction/TransacArchived', {
                user: req.session.user,
                archivedProducts: productsResult.recordset,
                archivedMaterials: materialsResult.recordset
            });
        } catch (err) {
            console.error('TransacArchived load failed:', err);
            res.render('Employee/Transaction/TransacArchived', {
                user: req.session.user,
                archivedProducts: [],
                archivedMaterials: [],
                error: 'Failed to load archived items.'
            });
        }
    });

    router.post('/Employee/Transaction/TransacArchived/ReactivateProduct/:id', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            await pool.request().input('productId', sql.Int, req.params.id).query('UPDATE Products SET IsActive = 1 WHERE ProductID = @productId');
            res.redirect('/Employee/Transaction/TransacArchived?reactivated=1');
        } catch (err) {
            console.error('Transac Reactivate Product failed:', err);
            res.redirect('/Employee/Transaction/TransacArchived');
        }
    });

    router.post('/Employee/Transaction/TransacArchived/ReactivateMaterial/:id', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            await pool.request().input('materialId', sql.Int, req.params.id).query('UPDATE RawMaterials SET IsActive = 1 WHERE MaterialID = @materialId');
            res.redirect('/Employee/Transaction/TransacArchived?reactivated=1');
        } catch (err) {
            console.error('Transac Reactivate Material failed:', err);
            res.redirect('/Employee/Transaction/TransacArchived');
        }
    });

    router.get('/Employee/Inventory/InvManagerManUsers', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.UserID, u.Username, u.FullName, u.Email, r.RoleName, u.IsActive, u.CreatedAt
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
            `);
            const users = result.recordset;
            res.render('Employee/Inventory/InvManagerManUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('Error fetching users:', err);
            req.flash('error', 'Could not fetch user data.');
            res.render('Employee/Inventory/InvManagerManUsers', { user: req.session.user, users: [] });
        }
    });

    // Transaction Manager: Manage Users page
    router.get('/Employee/Transaction/TransacManUsers', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT u.UserID, u.Username, u.FullName, u.Email, r.RoleName, u.RoleID, u.IsActive, u.CreatedAt
                FROM Users u
                JOIN Roles r ON u.RoleID = r.RoleID
            `);
            const users = result.recordset;
            res.render('Employee/Transaction/TransacManUsers', { user: req.session.user, users: users });
        } catch (err) {
            console.error('TransacManUsers load failed:', err);
            res.render('Employee/Transaction/TransacManUsers', { user: req.session.user, users: [], error: 'Failed to load users.' });
        }
    });

    // Transaction Manager: Users data APIs
    router.get('/Employee/Transaction/Users/EmployeesData', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT U.UserID, U.Username, U.FullName, U.Email, R.RoleName, R.RoleID, U.IsActive, U.CreatedAt
                FROM Users U
                JOIN Roles R ON U.RoleID = R.RoleID
            `);
            res.json({ success: true, employees: result.recordset });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to fetch employee accounts.', error: err.message });
        }
    });
    router.get('/Employee/Transaction/Users/CustomersData', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT CustomerID, FullName, Email, PhoneNumber, IsActive, CreatedAt
                FROM Customers
            `);
            res.json({ success: true, customers: result.recordset });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to fetch customer accounts.', error: err.message });
        }
    });
    router.get('/Employee/Transaction/Users/CustomerDetails/:customerId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const customerId = parseInt(req.params.customerId);
            const customer = (await pool.request().input('customerId', sql.Int, customerId).query(`SELECT * FROM Customers WHERE CustomerID = @customerId`)).recordset[0];
            const addresses = (await pool.request().input('customerId', sql.Int, customerId).query(`SELECT * FROM CustomerAddresses WHERE CustomerID = @customerId ORDER BY IsDefault DESC, CreatedAt DESC`)).recordset;
            res.json({ success: true, customer, addresses });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to fetch customer details.', error: err.message });
        }
    });
    router.post('/Employee/Transaction/Users/CustomerEdit', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('users'), async (req, res) => {
        try {
            await pool.connect();
            const { customerId, fullName, email, phoneNumber, isActive } = req.body || {};
            await pool.request()
                .input('customerId', sql.Int, parseInt(customerId))
                .input('fullName', sql.NVarChar, fullName)
                .input('email', sql.NVarChar, email)
                .input('phoneNumber', sql.NVarChar, phoneNumber || null)
                .input('isActive', sql.Bit, parseInt(isActive) === 1 ? 1 : 0)
                .query(`UPDATE Customers SET FullName=@fullName, Email=@email, PhoneNumber=@phoneNumber, IsActive=@isActive WHERE CustomerID=@customerId`);
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to update customer.', error: err.message });
        }
    });

    // API endpoints for Inventory Manager (copy of Admin, but for InventoryManager role)
    router.get('/Employee/Inventory/InvManagerAlerts/Data', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query(`
                SELECT ProductID, Name, StockQuantity
                FROM Products
                WHERE StockQuantity <= 15
                ORDER BY StockQuantity ASC
            `);
            const lowStockProducts = productsResult.recordset;
            const materialsResult = await pool.request().query(`
                SELECT MaterialID, Name, QuantityAvailable, Unit
                FROM RawMaterials
                WHERE QuantityAvailable <= 15 AND IsActive = 1
                ORDER BY QuantityAvailable ASC
            `);
            const lowStockMaterials = materialsResult.recordset;
            res.json({ success: true, products: lowStockProducts, rawMaterials: lowStockMaterials });
        } catch (err) {
            console.error('Error fetching low stock data:', err);
            res.json({ success: false, message: 'Failed to fetch alerts data.' });
        }
    });

    // Dashboard API endpoints for Inventory Manager
    router.get('/api/inventory/dashboard/products-count', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching products count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve products count.', error: err.message });
        }
    });

    router.get('/api/inventory/dashboard/materials-count', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT COUNT(*) as count FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching materials count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve materials count.', error: err.message });
        }
    });

    router.get('/api/inventory/dashboard/alerts-count', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const productsResult = await pool.request().query('SELECT COUNT(*) as count FROM Products WHERE StockQuantity <= 15 AND IsActive = 1');
            const materialsResult = await pool.request().query('SELECT COUNT(*) as count FROM RawMaterials WHERE QuantityAvailable <= 15 AND IsActive = 1');
            const totalAlerts = productsResult.recordset[0].count + materialsResult.recordset[0].count;
            res.json({ success: true, count: totalAlerts });
        } catch (err) {
            console.error('Error fetching alerts count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve alerts count.', error: err.message });
        }
    });

    router.get('/api/inventory/dashboard/logs-count', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT COUNT(*) as count 
                FROM ActivityLogs 
                WHERE Timestamp >= DATEADD(day, -1, GETDATE())
            `);
            res.json({ success: true, count: result.recordset[0].count });
        } catch (err) {
            console.error('Error fetching logs count:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve logs count.', error: err.message });
        }
    });

    // API endpoint to get all raw materials for frontend dropdowns (Inventory Manager)
    router.get('/api/inventory/rawmaterials', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query('SELECT MaterialID, Name FROM RawMaterials WHERE IsActive = 1');
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching raw materials for API:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve raw materials.', error: err.message });
        }
    });

    // Shared API: Products for Walk In Orders (Admin + InventoryManager)
    router.get('/api/walkin/products', isAuthenticated, async (req, res) => {
        try {
            const role = req.session?.user?.role || req.session?.user?.roleName || req.session?.user?.RoleName;
            if (!['Admin', 'InventoryManager'].includes(role)) {
                return res.status(403).json({ success: false, message: 'Forbidden' });
            }
            await pool.connect();
            const products = await pool.request().query(`
                SELECT ProductID, Name, Price, StockQuantity, IsActive
                FROM Products
                WHERE IsActive = 1
                ORDER BY Name ASC
            `);
            res.json({ success: true, products: products.recordset });
        } catch (err) {
            console.error('Error fetching products for walk in orders:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch products' });
        }
    });

    router.get('/Employee/Inventory/InvManagerLogs/Data', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            const logs = result.recordset;
            res.json({ success: true, logs: logs });
        } catch (err) {
            console.error('Error fetching activity logs data:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve activity logs data.', error: err.message });
        }
    });

    // Add, Edit, Delete, Reactivate, and User Management POST routes for Inventory Manager
    // (Repeat the same logic as Admin, but change the role and EJS paths)
    // ... (For brevity, you would repeat all Admin POST/PUT/DELETE routes here, changing paths and role to InventoryManager)

    // Add Product POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerProducts/Add', isAuthenticated, hasRole('InventoryManager'), upload.single('image'), async (req, res) => {
        console.log('Received add product request');
        console.log('Request body:', req.body);
        console.log('File:', req.file);
        try {
            const { name, description, price, stockquantity, category, dimensions, requiredMaterials } = req.body;
            let imageUrl = null;
            if (req.file) {
                imageUrl = '/uploads/' + req.file.filename;
                console.log('Image saved at:', imageUrl);
            } else {
                console.log('No image uploaded.');
            }

            // Basic validation
            if (!name || !price || !stockquantity) {
                console.log('Validation failed:', { name, price, stockquantity });
                req.flash('error', 'Name, Price, and Stock Quantity are required.');
                return res.json({ success: false, message: 'Name, Price, and Stock Quantity are required.' });
            }

            await pool.connect();
            let transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                const request = new sql.Request(transaction);

                request.input('name', sql.NVarChar, name);
                request.input('description', sql.NVarChar, description || null);
                request.input('price', sql.Decimal(10, 2), parseFloat(price));
                request.input('stockquantity', sql.Int, parseInt(stockquantity));
                request.input('category', sql.NVarChar, category || null);
                request.input('dimensions', sql.NVarChar, dimensions || null);
                request.input('imageurl', sql.NVarChar, imageUrl);

                const productResult = await request.query(`
                    INSERT INTO Products (Name, Description, Price, StockQuantity, Category, Dimensions, ImageURL)
                    OUTPUT INSERTED.ProductID
                    VALUES (@name, @description, @price, @stockquantity, @category, @dimensions, @imageurl)
                `);

                const newProductID = productResult.recordset[0].ProductID;

                // Insert required materials
                const materials = JSON.parse(requiredMaterials || '[]');
                for (const material of materials) {
                    const materialRequest = new sql.Request(transaction);
                    materialRequest.input('productid', sql.Int, newProductID);
                    materialRequest.input('materialid', sql.Int, material.materialId);
                    materialRequest.input('quantityrequired', sql.Int, material.quantityRequired);
                    await materialRequest.query(`
                        INSERT INTO ProductMaterials (ProductID, MaterialID, QuantityRequired)
                        VALUES (@productid, @materialid, @quantityrequired)
                    `);
                }

                await transaction.commit();

                // Log the activity
                await pool.request()
                    .input('userid', sql.Int, req.session.user.id)
                    .input('action', sql.NVarChar, 'CREATE')
                    .input('tableaffected', sql.NVarChar, 'Products')
                    .input('recordid', sql.Int, newProductID)
                    .input('description', sql.NVarChar, `Added new product "${name}" (ID: ${newProductID})`)
                    .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');

                req.flash('success', 'Product added successfully!');
                res.json({ success: true, message: 'Product added successfully!' });
            } catch (err) {
                await transaction.rollback();
                throw err;
            }
        } catch (err) {
            console.error('Error adding product:', err);
            req.flash('error', 'Failed to add product.');
            res.json({ success: false, message: 'Failed to add product.' });
        }
    });

    // Edit Product POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerProducts/Edit', isAuthenticated, hasRole('InventoryManager'), upload.single('image'), async (req, res) => {
        try {
            const { productid, name, description, price, stockquantity, category, dimensions, currentImageURL } = req.body;
            let imageUrl = currentImageURL;
            
            if (req.file) {
                imageUrl = '/uploads/' + req.file.filename;
            }

            await pool.connect();
            let transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                const request = new sql.Request(transaction);
                request.input('productid', sql.Int, productid);
                request.input('name', sql.NVarChar, name);
                request.input('description', sql.NVarChar, description || null);
                request.input('price', sql.Decimal(10, 2), parseFloat(price));
                request.input('stockquantity', sql.Int, parseInt(stockquantity));
                request.input('category', sql.NVarChar, category || null);
                request.input('dimensions', sql.NVarChar, dimensions || null);
                request.input('imageurl', sql.NVarChar, imageUrl);

                await request.query(`
                    UPDATE Products 
                    SET Name = @name, Description = @description, Price = @price, 
                        StockQuantity = @stockquantity, Category = @category, 
                        Dimensions = @dimensions, ImageURL = @imageurl
                    WHERE ProductID = @productid
                `);

                await transaction.commit();

                // Log the activity
                await pool.request()
                    .input('userid', sql.Int, req.session.user.id)
                    .input('action', sql.NVarChar, 'UPDATE')
                    .input('tableaffected', sql.NVarChar, 'Products')
                    .input('recordid', sql.Int, productid)
                    .input('description', sql.NVarChar, `Updated product "${name}" (ID: ${productid})`)
                    .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');

                req.flash('success', 'Product updated successfully!');
                res.json({ success: true, message: 'Product updated successfully!' });
            } catch (err) {
                await transaction.rollback();
                throw err;
            }
        } catch (err) {
            console.error('Error updating product:', err);
            req.flash('error', 'Failed to update product.');
            res.json({ success: false, message: 'Failed to update product.' });
        }
    });

    // Delete Product POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerProducts/Delete/:id', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            // Fetch product name for logging
            const productResult = await pool.request().input('productId', sql.Int, productId).query('SELECT Name FROM Products WHERE ProductID = @productId');
            const productName = productResult.recordset[0]?.Name || '';
            
            await pool.request()
                .input('productId', sql.Int, productId)
                .query('UPDATE Products SET IsActive = 0 WHERE ProductID = @productId');
            
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'DELETE')
                .input('tableaffected', sql.NVarChar, 'Products')
                .input('recordid', sql.Int, productId)
                .input('description', sql.NVarChar, `Deleted product "${productName}" (ID: ${productId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            
            req.flash('success', 'Product deleted successfully!');
            res.redirect('/Employee/Inventory/InvManagerProducts');
        } catch (err) {
            console.error('Error deleting product:', err);
            req.flash('error', 'Failed to delete product.');
            res.redirect('/Employee/Inventory/InvManagerProducts');
        }
    });

    // Update Stock POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerProducts/UpdateStock', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        console.log('Received update stock request');
        console.log('Request body:', req.body);
            const { productId, newStock } = req.body;

        if (!productId || newStock === undefined || newStock < 0) {
            return res.json({ success: false, message: 'Invalid product ID or stock quantity.' });
        }

        try {
            await pool.connect();
            
            // Get current stock and product name to calculate quantity to add
            const currentProductResult = await pool.request()
                .input('productid', sql.Int, productId)
                .query('SELECT StockQuantity, Name FROM Products WHERE ProductID = @productid');

            if (currentProductResult.recordset.length === 0) {
                return res.json({ success: false, message: 'Product not found.' });
            }
            const oldStockQuantity = currentProductResult.recordset[0].StockQuantity;
            const productName = currentProductResult.recordset[0].Name;
            const quantityToAdd = newStock - oldStockQuantity;

            // Only call stored procedure if stock is increasing
            if (quantityToAdd > 0) {
                const request = pool.request();
                request.input('ProductID', sql.Int, productId);
                request.input('QuantityToAdd', sql.Int, quantityToAdd);
                request.input('PerformedBy', sql.Int, req.session.user.id); // Assuming user ID is in session

                await request.execute('AddProductStock'); // Execute the stored procedure

                // Log the activity for stock increase
                const activityRequest = pool.request();
                activityRequest.input('userid', sql.Int, req.session.user.id);
                activityRequest.input('action', sql.NVarChar, 'UPDATE');
                activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                activityRequest.input('description', sql.NVarChar,
                    `Updated Product: Changed stock for "${productName}" (ID: ${productId}) from ${oldStockQuantity} to ${newStock}`
                );
                await activityRequest.query(`
                    INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                    VALUES (@userid, @action, @tableaffected, @description)
                `);

                res.json({ success: true, message: 'Stock updated and materials deducted successfully!' });
            } else if (quantityToAdd < 0) {
                 // Handle stock reduction separately (not via AddProductStock procedure)
                 // For now, directly update if stock is reduced (e.g., manual correction or removal)
                 const updateStockRequest = pool.request();
                 updateStockRequest.input('newStock', sql.Int, newStock);
                 updateStockRequest.input('productid', sql.Int, productId);
                 await updateStockRequest.query('UPDATE Products SET StockQuantity = @newStock WHERE ProductID = @productid');

                 // Log the activity for manual stock reduction
                 const activityRequest = pool.request();
                 activityRequest.input('userid', sql.Int, req.session.user.id);
                 activityRequest.input('action', sql.NVarChar, 'UPDATE');
                 activityRequest.input('tableaffected', sql.NVarChar, 'Products');
                 activityRequest.input('description', sql.NVarChar,
                     `Updated Product: Changed stock for "${productName}" (ID: ${productId}) from ${oldStockQuantity} to ${newStock}`
                 );
                 await activityRequest.query(`
                     INSERT INTO ActivityLogs (UserID, Action, TableAffected, Description)
                     VALUES (@userid, @action, @tableaffected, @description)
                 `);
                 res.json({ success: true, message: 'Stock reduced successfully.' });
            } else {
                // No change in stock
                res.json({ success: true, message: 'No change in stock quantity.' });
            }
        } catch (err) {
            console.error('Error updating product stock:', err);
            // Check if the error is from the stored procedure (e.g., not enough materials)
            if (err.message.includes('Not enough raw materials available')) {
                res.status(400).json({ success: false, message: err.message, error: err.message });
            } else {
                res.status(500).json({ success: false, message: 'Failed to update stock.', error: err.message });
            }
        }
    });

    // Add Material POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerMaterials/Add', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            const { name, description, quantityavailable, unit, supplier, costperunit } = req.body;
            
            await pool.connect();
            const request = new sql.Request(pool);
            request.input('name', sql.NVarChar, name);
            request.input('description', sql.NVarChar, description || null);
            request.input('quantityavailable', sql.Int, parseInt(quantityavailable));
            request.input('unit', sql.NVarChar, unit || null);
            request.input('supplier', sql.NVarChar, supplier || null);
            request.input('costperunit', sql.Decimal(10, 2), parseFloat(costperunit) || 0);

            const result = await request.query(`
                INSERT INTO RawMaterials (Name, Description, QuantityAvailable, Unit, Supplier, CostPerUnit)
                OUTPUT INSERTED.MaterialID
                VALUES (@name, @description, @quantityavailable, @unit, @supplier, @costperunit)
            `);

            const newMaterialID = result.recordset[0].MaterialID;

            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'CREATE')
                .input('tableaffected', sql.NVarChar, 'RawMaterials')
                .input('recordid', sql.Int, newMaterialID)
                .input('description', sql.NVarChar, `Added new raw material "${name}" (ID: ${newMaterialID})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');

            req.flash('success', 'Raw material added successfully!');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        } catch (err) {
            console.error('Error adding raw material:', err);
            req.flash('error', 'Failed to add raw material.');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        }
    });

    // Edit Material POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerMaterials/Edit', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            const { materialid, name, quantityavailable, unit } = req.body;
            
            await pool.connect();
            const request = new sql.Request(pool);
            request.input('materialid', sql.Int, materialid);
            request.input('name', sql.NVarChar, name);
            request.input('quantityavailable', sql.Int, parseInt(quantityavailable));
            request.input('unit', sql.NVarChar, unit || null);

            await request.query(`
                UPDATE RawMaterials 
                SET Name = @name, QuantityAvailable = @quantityavailable, Unit = @unit, LastUpdated = GETDATE()
                WHERE MaterialID = @materialid
            `);

            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'UPDATE')
                .input('tableaffected', sql.NVarChar, 'RawMaterials')
                .input('recordid', sql.Int, materialid)
                .input('description', sql.NVarChar, `Updated raw material "${name}" (ID: ${materialid})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');

            req.flash('success', 'Raw material updated successfully!');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        } catch (err) {
            console.error('Error updating raw material:', err);
            req.flash('error', 'Failed to update raw material.');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        }
    });

    // Delete Material POST route for Inventory Manager
    router.post('/Employee/Inventory/InvManagerMaterials/Delete/:id', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            // Fetch material name for logging
            const materialResult = await pool.request().input('materialId', sql.Int, materialId).query('SELECT Name FROM RawMaterials WHERE MaterialID = @materialId');
            const materialName = materialResult.recordset[0]?.Name || '';
            
            await pool.request()
                .input('materialId', sql.Int, materialId)
                .query('UPDATE RawMaterials SET IsActive = 0 WHERE MaterialID = @materialId');
            
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'DELETE')
                .input('tableaffected', sql.NVarChar, 'RawMaterials')
                .input('recordid', sql.Int, materialId)
                .input('description', sql.NVarChar, `Deleted raw material "${materialName}" (ID: ${materialId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            
            req.flash('success', 'Raw material deleted successfully!');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        } catch (err) {
            console.error('Error deleting raw material:', err);
            req.flash('error', 'Failed to delete raw material.');
            res.redirect('/Employee/Inventory/InvManagerMaterials');
        }
    });

    // API endpoint to get product materials for Inventory Manager
    router.get('/api/inventory/products/:productId/materials', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request()
                .input('productId', sql.Int, req.params.productId)
                .query(`
                    SELECT pm.MaterialID, pm.QuantityRequired, rm.Name
                    FROM ProductMaterials pm
                    JOIN RawMaterials rm ON pm.MaterialID = rm.MaterialID
                    WHERE pm.ProductID = @productId
                `);
            res.json({ success: true, materials: result.recordset });
        } catch (err) {
            console.error('Error fetching product materials:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve product materials.', error: err.message });
        }
    });

    // API endpoint to calculate material requirements for variation quantity addition (Admin)
    router.get('/api/admin/variations/:variationId/materials', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const { variationId } = req.params;
            const { quantity } = req.query;
            
            if (!variationId || !quantity || quantity <= 0) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Variation ID and valid quantity are required' 
                });
            }
            
            await pool.connect();
            
            // Use the stored procedure to calculate material requirements
            const result = await pool.request()
                .input('VariationID', sql.Int, parseInt(variationId))
                .input('AdditionalQuantity', sql.Int, parseInt(quantity))
                .execute('sp_CalculateVariationMaterialRequirements');
            
            res.json({ 
                success: true, 
                materials: result.recordset 
            });
        } catch (error) {
            console.error('Error calculating variation material requirements:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to calculate material requirements: ' + error.message 
            });
        }
    });

    // API endpoint to get all distinct product categories (Admin)
    router.get('/api/categories', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query("SELECT DISTINCT Category FROM Products WHERE Category IS NOT NULL AND Category <> ''");
            res.json({ success: true, categories: result.recordset.map(row => row.Category) });
        } catch (err) {
            console.error('Error fetching categories:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
        }
    });

    // API endpoint to calculate material requirements for variation quantity addition
    router.get('/api/inventory/variations/:variationId/materials', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            const { variationId } = req.params;
            const { quantity } = req.query;
            
            if (!variationId || !quantity || quantity <= 0) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Variation ID and valid quantity are required' 
                });
            }
            
            await pool.connect();
            
            // Use the stored procedure to calculate material requirements
            const result = await pool.request()
                .input('VariationID', sql.Int, parseInt(variationId))
                .input('AdditionalQuantity', sql.Int, parseInt(quantity))
                .execute('sp_CalculateVariationMaterialRequirements');
            
            res.json({ 
                success: true, 
                materials: result.recordset 
            });
        } catch (error) {
            console.error('Error calculating variation material requirements:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Failed to calculate material requirements: ' + error.message 
            });
        }
    });

    // API endpoint to get all distinct product categories (Inventory Manager)
    router.get('/api/inventory/categories', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query("SELECT DISTINCT Category FROM Products WHERE Category IS NOT NULL AND Category <> ''");
            res.json({ success: true, categories: result.recordset.map(row => row.Category) });
        } catch (err) {
            console.error('Error fetching categories:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
        }
    });

    // Ensure SafetySettings table exists and has a row
    async function ensureSafetySettings(pool) {
        await pool.connect();
        await pool.request().query(`
            IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'SafetySettings')
            BEGIN
                CREATE TABLE SafetySettings (
                    ID INT PRIMARY KEY IDENTITY(1,1),
                    SafetyStockValue INT NOT NULL DEFAULT 10
                );
                INSERT INTO SafetySettings (SafetyStockValue) VALUES (10);
            END
        `);
    }

    // Get current safety stock value (Admin only)
    router.get('/api/safety-stock-value', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await ensureSafetySettings(pool);
            const result = await pool.request().query('SELECT TOP 1 SafetyStockValue FROM SafetySettings');
            const value = result.recordset[0]?.SafetyStockValue || 10;
            res.json({ success: true, value });
        } catch (err) {
            res.status(500).json({ success: false, value: 10, error: err.message });
        }
    });

    // Set new safety stock value (Admin only)
    router.post('/api/safety-stock-value', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const { value } = req.body;
        if (!value || isNaN(value) || value < 1) {
            return res.status(400).json({ success: false, message: 'Invalid value' });
        }
        try {
            await ensureSafetySettings(pool);
            await pool.request().query('UPDATE SafetySettings SET SafetyStockValue = ' + parseInt(value));
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    });

    // Safety Stock Alert API (Admin only, uses adjustable value)
    router.get('/api/safety-stock-alert', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await ensureSafetySettings(pool);
            const valueResult = await pool.request().query('SELECT TOP 1 SafetyStockValue FROM SafetySettings');
            const safetyStock = valueResult.recordset[0]?.SafetyStockValue || 10;
            // Products at or below safety stock
            const productsResult = await pool.request().query(
                'SELECT ProductID, Name, StockQuantity FROM Products WHERE StockQuantity <= ' + safetyStock + ' AND IsActive = 1'
            );
            // Raw materials at or below safety stock
            const materialsResult = await pool.request().query(
                'SELECT MaterialID, Name, QuantityAvailable FROM RawMaterials WHERE QuantityAvailable <= ' + safetyStock + ' AND IsActive = 1'
            );
            const products = productsResult.recordset;
            const materials = materialsResult.recordset;
            const hasAlert = products.length > 0 || materials.length > 0;
            res.json({ hasAlert, products, materials, safetyStock });
        } catch (err) {
            res.status(500).json({ hasAlert: false, products: [], materials: [], error: err.message });
        }
    });

    // Admin Orders and Other Pages (Blank)
    router.get('/Employee/Admin/OrdersPending', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all pending orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Pending'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminOrdersPending', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching pending orders:', err);
            res.render('Employee/Admin/AdminOrdersPending', { user: req.session.user, orders: [], error: 'Failed to load pending orders.' });
        }
    });

    // Helper to ensure WalkInOrders table exists
    async function ensureWalkInOrdersTable(pool) {
        await pool.request().query(`
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'WalkInOrders')
            BEGIN
                CREATE TABLE WalkInOrders (
                    BulkOrderID INT IDENTITY(1,1) PRIMARY KEY,
                    CustomerName NVARCHAR(255) NOT NULL,
                    Address NVARCHAR(MAX) NULL,
                    ContactNumber NVARCHAR(100) NULL,
                    ContactEmail NVARCHAR(255) NULL,
                    OrderedProducts NVARCHAR(MAX) NULL, -- JSON or text description
                    Discount DECIMAL(10,2) NULL DEFAULT(0),
                    TotalAmount DECIMAL(10,2) NOT NULL,
                    Status NVARCHAR(50) NOT NULL DEFAULT('Processing'),
                    ExpectedArrival DATETIME NULL,
                    CompletedAt DATETIME NULL,
                    CreatedAt DATETIME NOT NULL DEFAULT(GETDATE()),
                    DeliveryType NVARCHAR(20) NOT NULL DEFAULT('pickup')
                )
            END

            IF NOT EXISTS (
                SELECT 1 FROM sys.check_constraints 
                WHERE name = 'CHK_WalkInOrders_Status' AND parent_object_id = OBJECT_ID('WalkInOrders')
            )
            BEGIN
                ALTER TABLE WalkInOrders WITH NOCHECK
                ADD CONSTRAINT CHK_WalkInOrders_Status
                CHECK (Status IN ('Processing', 'On delivery', 'Completed'));
            END

            IF NOT EXISTS (
                SELECT 1 FROM sys.check_constraints 
                WHERE name = 'CHK_WalkInOrders_DeliveryType' AND parent_object_id = OBJECT_ID('WalkInOrders')
            )
            BEGIN
                ALTER TABLE WalkInOrders WITH NOCHECK
                ADD CONSTRAINT CHK_WalkInOrders_DeliveryType
                CHECK (DeliveryType IN ('pickup', 'delivery'));
            END
        `);
    }

    // Admin Walk In page (list)
    router.get('/Employee/Admin/WalkIn', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            const result = await pool.request().query(`SELECT BulkOrderID, * FROM WalkInOrders ORDER BY CreatedAt DESC`);
            res.render('Employee/Admin/AdminWalkIn', { user: req.session.user, bulkOrders: result.recordset });
        } catch (err) {
            console.error('Error rendering Admin Walk In:', err);
            res.render('Employee/Admin/AdminWalkIn', { user: req.session.user, bulkOrders: [], error: 'Failed to load walk in orders.' });
        }
    });

    // Admin Walk In: Create
    router.post('/Employee/Admin/WalkIn/Add', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            const { customerName, address, contactNumber, contactEmail, orderedProducts, discount, totalAmount, expectedArrival, deliveryType } = req.body;
            const ordered = JSON.parse(orderedProducts || '[]');
            // Insert bulk order with ETA
            await pool.request()
                .input('CustomerName', customerName || '')
                .input('Address', address || '')
                .input('ContactNumber', contactNumber || '')
                .input('ContactEmail', contactEmail || '')
                .input('OrderedProducts', orderedProducts || '')
                .input('Discount', Number(discount || 0))
                .input('TotalAmount', Number(totalAmount || 0))
                .input('ExpectedArrival', expectedArrival ? new Date(expectedArrival) : null)
                .input('DeliveryType', deliveryType || 'pickup')
                .query(`INSERT INTO WalkInOrders (CustomerName, Address, ContactNumber, ContactEmail, OrderedProducts, Discount, TotalAmount, Status, ExpectedArrival, DeliveryType)
                        VALUES (@CustomerName, @Address, @ContactNumber, @ContactEmail, @OrderedProducts, @Discount, @TotalAmount, 'Processing', @ExpectedArrival, @DeliveryType)`);
            // Deduct stock quantities
            for (const item of ordered) {
                const pid = parseInt(item.productId || item.ProductID);
                const qty = parseInt(item.quantity || 0);
                if (pid && qty > 0) {
                    await pool.request().query(`UPDATE Products SET StockQuantity = CASE WHEN StockQuantity >= ${qty} THEN StockQuantity - ${qty} ELSE 0 END WHERE ProductID = ${pid}`);
                }
            }
            res.redirect('/Employee/Admin/WalkIn');
        } catch (err) {
            console.error('Error adding admin walk in order:', err);
            res.status(500).send('Failed to add walk in order');
        }
    });

    // Admin Walk In: Proceed to On delivery
    router.post('/Employee/Admin/WalkIn/ProceedToDelivery/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const id = parseInt(req.params.id);
            await pool.request().query(`UPDATE WalkInOrders SET Status = 'On delivery' WHERE BulkOrderID = ${id}`);
            res.json({ success: true });
        } catch (err) {
            console.error('Error updating bulk order to delivery:', err);
            res.json({ success: false, message: 'Update failed' });
        }
    });

    // Admin Bulk Order: Complete
    router.post('/Employee/Admin/WalkIn/Complete/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const id = parseInt(req.params.id);
            await pool.request().query(`UPDATE WalkInOrders SET Status = 'Completed', CompletedAt = GETDATE() WHERE BulkOrderID = ${id}`);
            res.json({ success: true });
        } catch (err) {
            console.error('Error completing bulk order:', err);
            res.json({ success: false, message: 'Update failed' });
        }
    });

    router.get('/Employee/Inventory/InvManOrdersPending', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all pending orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Pending'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManOrdersPending', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching pending orders:', err);
            res.render('Employee/Inventory/InvManOrdersPending', { user: req.session.user, orders: [], error: 'Failed to load pending orders.' });
        }
    });

    // Inventory Manager Walk In page (list)
    router.get('/Employee/Inventory/WalkIn', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            const result = await pool.request().query(`SELECT BulkOrderID, * FROM WalkInOrders ORDER BY CreatedAt DESC`);
            res.render('Employee/Inventory/InvManagerWalkIn', { user: req.session.user, bulkOrders: result.recordset });
        } catch (err) {
            console.error('Error rendering Inventory Manager Walk In:', err);
            res.render('Employee/Inventory/InvManagerWalkIn', { user: req.session.user, bulkOrders: [], error: 'Failed to load walk in orders.' });
        }
    });

    // Inventory Manager Walk In: Create
    router.post('/Employee/Inventory/WalkIn/Add', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            await ensureWalkInOrdersTable(pool);
            const { customerName, address, contactNumber, contactEmail, orderedProducts, discount, totalAmount, expectedArrival, deliveryType } = req.body;
            const ordered = JSON.parse(orderedProducts || '[]');
            await pool.request()
                .input('CustomerName', customerName || '')
                .input('Address', address || '')
                .input('ContactNumber', contactNumber || '')
                .input('ContactEmail', contactEmail || '')
                .input('OrderedProducts', orderedProducts || '')
                .input('Discount', Number(discount || 0))
                .input('TotalAmount', Number(totalAmount || 0))
                .input('ExpectedArrival', expectedArrival ? new Date(expectedArrival) : null)
                .input('DeliveryType', deliveryType || 'pickup')
                .query(`INSERT INTO WalkInOrders (CustomerName, Address, ContactNumber, ContactEmail, OrderedProducts, Discount, TotalAmount, Status, ExpectedArrival, DeliveryType)
                        VALUES (@CustomerName, @Address, @ContactNumber, @ContactEmail, @OrderedProducts, @Discount, @TotalAmount, 'Processing', @ExpectedArrival, @DeliveryType)`);
            for (const item of ordered) {
                const pid = parseInt(item.productId || item.ProductID);
                const qty = parseInt(item.quantity || 0);
                if (pid && qty > 0) {
                    await pool.request().query(`UPDATE Products SET StockQuantity = CASE WHEN StockQuantity >= ${qty} THEN StockQuantity - ${qty} ELSE 0 END WHERE ProductID = ${pid}`);
                }
            }
            res.redirect('/Employee/Inventory/WalkIn');
        } catch (err) {
            console.error('Error adding inventory walk in order:', err);
            res.status(500).send('Failed to add walk in order');
        }
    });

    // Inventory Manager Bulk Order: Proceed to On delivery
    router.post('/Employee/Inventory/WalkIn/ProceedToDelivery/:id', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const id = parseInt(req.params.id);
            await pool.request().query(`UPDATE WalkInOrders SET Status = 'On delivery' WHERE BulkOrderID = ${id}`);
            res.json({ success: true });
        } catch (err) {
            console.error('Error updating bulk order to delivery (inv):', err);
            res.json({ success: false, message: 'Update failed' });
        }
    });

    // Inventory Manager Bulk Order: Complete
    router.post('/Employee/Inventory/WalkIn/Complete/:id', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const id = parseInt(req.params.id);
            await pool.request().query(`UPDATE WalkInOrders SET Status = 'Completed', CompletedAt = GETDATE() WHERE BulkOrderID = ${id}`);
            res.json({ success: true });
        } catch (err) {
            console.error('Error completing bulk order (inv):', err);
            res.json({ success: false, message: 'Update failed' });
        }
    });

    router.get('/Employee/Admin/OrdersProcessing', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all processing orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Processing'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminOrdersProcessing', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching processing orders:', err);
            res.render('Employee/Admin/AdminOrdersProcessing', { user: req.session.user, orders: [], error: 'Failed to load processing orders.' });
        }
    });
    router.get('/Employee/Admin/OrdersShipping', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all shipping orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Shipping'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminOrdersShipping', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching shipping orders:', err);
            res.render('Employee/Admin/AdminOrdersShipping', { user: req.session.user, orders: [], error: 'Failed to load shipping orders.' });
        }
    });
    router.get('/Employee/Admin/OrdersDelivery', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all delivery orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Delivery'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminOrdersDelivery', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching delivery orders:', err);
            res.render('Employee/Admin/AdminOrdersDelivery', { user: req.session.user, orders: [], error: 'Failed to load delivery orders.' });
        }
    });
    router.get('/Employee/Admin/OrdersReceive', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all receive orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Receive'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminOrdersReceive', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching receive orders:', err);
            res.render('Employee/Admin/AdminOrdersReceive', { user: req.session.user, orders: [], error: 'Failed to load receive orders.' });
        }
    });
    router.get('/Employee/Admin/CancelledOrders', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all cancelled orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Cancelled'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminCancelledOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching cancelled orders:', err);
            res.render('Employee/Admin/AdminCancelledOrders', { user: req.session.user, orders: [], error: 'Failed to load cancelled orders.' });
        }
    });
    router.get('/Employee/Admin/CompletedOrders', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all completed orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Completed'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Admin/AdminCompletedOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching completed orders:', err);
            res.render('Employee/Admin/AdminCompletedOrders', { user: req.session.user, orders: [], error: 'Failed to load completed orders.' });
        }
    });
    router.get('/Employee/Admin/ChatSupport', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all threads
            const threadsResult = await pool.request().query(`
                SELECT c.CustomerID, c.FullName, c.Email,
                    MAX(m.SentAt) AS LastMessageAt,
                    (SELECT TOP 1 MessageText FROM ChatMessages WHERE CustomerID = c.CustomerID ORDER BY SentAt DESC) AS LastMessageText,
                    SUM(CASE WHEN m.SenderType = 'customer' AND m.IsRead = 0 THEN 1 ELSE 0 END) AS UnreadCount
                FROM Customers c
                LEFT JOIN ChatMessages m ON c.CustomerID = m.CustomerID
                WHERE EXISTS (SELECT 1 FROM ChatMessages WHERE CustomerID = c.CustomerID)
                GROUP BY c.CustomerID, c.FullName, c.Email
                ORDER BY LastMessageAt DESC
            `);
            const threads = threadsResult.recordset;
            // Select first thread by default
            const selectedThread = threads.length > 0 ? threads[0] : null;
            let messages = [];
            if (selectedThread) {
                const messagesResult = await pool.request()
                    .input('customerId', sql.Int, selectedThread.CustomerID)
                    .query('SELECT * FROM ChatMessages WHERE CustomerID = @customerId ORDER BY SentAt ASC');
                messages = messagesResult.recordset;
            }
            res.render('Employee/Admin/AdminChatSupport', {
                threads,
                selectedThread,
                messages
            });
        } catch (err) {
            res.render('Employee/Admin/AdminChatSupport', {
                threads: [],
                selectedThread: null,
                messages: [],
                error: err.message
            });
        }
    });
    router.get('/Employee/Admin/CMS', isAuthenticated, hasRole('Admin'), (req, res) => {
        res.render('Employee/Admin/AdminCMS', { user: req.session.user });
    });

    // Admin: Delivery Rates page
    router.get('/Employee/Admin/DeliveryRates', isAuthenticated, hasRole('Admin'), (req, res) => {
        res.render('Employee/Admin/AdminRates', { user: req.session.user });
    });

    // Admin: Variations page
    router.get('/Employee/Admin/Variations', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            
            // Fetch products (ID, Name, Image, Price only)
            const productsResult = await pool.request().query(`
                SELECT 
                    ProductID,
                    Name,
                    ImageURL,
                    Price
                FROM Products 
                WHERE IsActive = 1 
                ORDER BY DateAdded DESC
            `);
            const products = productsResult.recordset;
            
            res.render('Employee/Admin/AdminVariations', { 
                user: req.session.user, 
                products: products
            });
        } catch (error) {
            console.error('Error fetching products:', error);
            res.render('Employee/Admin/AdminVariations', { 
                user: req.session.user, 
                products: [],
                error: 'Failed to load products' 
            });
        }
    });

    // Admin: Add Variation
    router.post('/Employee/Admin/Variations/Add', isAuthenticated, hasRole('Admin'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { productID, variationName, color, quantity } = req.body;
            const parsedProductId = parseInt(productID);
            const parsedQuantity = parseInt(quantity);

            if (!parsedProductId || !variationName || isNaN(parsedQuantity) || parsedQuantity <= 0) {
                return res.json({ success: false, message: 'Invalid input for creating variation.' });
            }
            
            let variationImageURL = null;
            if (req.file) {
                variationImageURL = '/uploads/' + req.file.filename;
            }
            
            const transaction = new sql.Transaction(pool);
            await transaction.begin();
            try {
                const txRequest = new sql.Request(transaction);

                // Lock the product row and get current stock
                const stockResult = await txRequest
                    .input('productID', sql.Int, parsedProductId)
                    .query('SELECT StockQuantity, Name FROM Products WITH (ROWLOCK, UPDLOCK) WHERE ProductID = @productID');

                if (stockResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Product not found.' });
                }

                const currentStock = parseInt(stockResult.recordset[0].StockQuantity) || 0;
                if (currentStock < parsedQuantity) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Not enough product stock to allocate to the new variation.' });
                }

                // Insert variation
                await txRequest
                .input('variationName', sql.NVarChar, variationName)
                .input('color', sql.NVarChar, color || null)
                    .input('quantity', sql.Int, parsedQuantity)
                .input('variationImageURL', sql.NVarChar, variationImageURL)
                .input('createdBy', sql.Int, req.session.user.id)
                .query(`
                    INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedBy)
                    VALUES (@productID, @variationName, @color, @quantity, @variationImageURL, @createdBy)
                `);
            
                // Decrement product stock
                await txRequest
                    .query('UPDATE Products SET StockQuantity = StockQuantity - @quantity WHERE ProductID = @productID');

                await transaction.commit();
                return res.json({ success: true, message: 'Variation added and product stock updated.' });
            } catch (innerErr) {
                try { await transaction.rollback(); } catch (_) {}
                throw innerErr;
            }
        } catch (error) {
            console.error('Error adding variation:', error);
            res.json({ success: false, message: 'Failed to add variation: ' + error.message });
        }
    });

    // Admin: Get Variations for a specific product
    router.get('/Employee/Admin/Variations/Get/:productId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const productId = parseInt(req.params.productId);
            
            const result = await pool.request()
                .input('productID', sql.Int, productId)
                .query(`
                    SELECT 
                        pv.VariationID,
                        pv.ProductID,
                        p.Name as ProductName,
                        pv.VariationName,
                        pv.Color,
                        pv.Quantity,
                        pv.VariationImageURL,
                        pv.CreatedAt,
                        pv.UpdatedAt,
                        pv.IsActive,
                        u.FullName as CreatedByUser
                    FROM ProductVariations pv
                    INNER JOIN Products p ON pv.ProductID = p.ProductID
                    LEFT JOIN Users u ON pv.CreatedBy = u.UserID
                    WHERE pv.ProductID = @productID 
                    AND pv.IsActive = 1 
                    AND p.IsActive = 1
                    ORDER BY pv.CreatedAt DESC
                `);
            
            res.json({ 
                success: true, 
                variations: result.recordset 
            });
        } catch (error) {
            console.error('Error fetching variations:', error);
            res.json({ 
                success: false, 
                message: 'Failed to fetch variations: ' + error.message,
                variations: []
            });
        }
    });

    // Admin: Edit Variation
    router.post('/Employee/Admin/Variations/Edit', isAuthenticated, hasRole('Admin'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { variationID, variationName, color, quantity, isActive } = req.body;
            const parsedVariationId = parseInt(variationID);
            const newQuantity = Math.max(0, parseInt(quantity) || 0);

            if (!parsedVariationId || !variationName) {
                return res.json({ success: false, message: 'Invalid input for updating variation.' });
            }
            
            // Handle file upload for variation image
            let variationImageURL = null;
            if (req.file) {
                variationImageURL = '/uploads/' + req.file.filename;
            }
            
            const transaction = new sql.Transaction(pool);
            await transaction.begin();
            try {
                const tx = new sql.Request(transaction);

                // Get current variation and its product
                const varResult = await tx
                    .input('variationID', sql.Int, parsedVariationId)
                    .query('SELECT VariationID, ProductID, Quantity FROM ProductVariations WITH (ROWLOCK, UPDLOCK) WHERE VariationID = @variationID');
                if (varResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Variation not found.' });
                }
                const productId = varResult.recordset[0].ProductID;
                const currentVarQty = parseInt(varResult.recordset[0].Quantity) || 0;

                // Lock product and read stock
                const prodResult = await tx
                    .input('productID', sql.Int, productId)
                    .query('SELECT StockQuantity FROM Products WITH (ROWLOCK, UPDLOCK) WHERE ProductID = @productID');
                if (prodResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Parent product not found.' });
                }
                const currentProductStock = parseInt(prodResult.recordset[0].StockQuantity) || 0;

                // Determine delta and enforce limit: cannot increase variation beyond available product stock
                const delta = newQuantity - currentVarQty; // positive means allocating more from product
                if (delta > 0 && currentProductStock < delta) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Not enough product stock to set this variation quantity.' });
                }

                // Update variation
                const baseUpdate = [
                { name: 'variationName', type: sql.NVarChar, value: variationName },
                { name: 'color', type: sql.NVarChar, value: color || null },
                    { name: 'quantity', type: sql.Int, value: newQuantity },
                    { name: 'isActive', type: sql.Bit, value: isActive === '1' ? 1 : 0 },
                    { name: 'variationID', type: sql.Int, value: parsedVariationId }
            ];
            if (variationImageURL) {
                    baseUpdate.push({ name: 'variationImageURL', type: sql.NVarChar, value: variationImageURL });
                }

                const txUpdate = new sql.Request(transaction);
                baseUpdate.forEach(i => txUpdate.input(i.name, i.type, i.value));
                let updateSql = `UPDATE ProductVariations SET VariationName = @variationName, Color = @color, Quantity = @quantity, IsActive = @isActive, UpdatedAt = GETDATE()`;
                if (variationImageURL) updateSql += ', VariationImageURL = @variationImageURL';
                updateSql += ' WHERE VariationID = @variationID';
                await txUpdate.query(updateSql);

                // Update product stock according to delta
                if (delta !== 0) {
                    const prodUpdate = new sql.Request(transaction);
                    prodUpdate.input('productID', sql.Int, productId);
                    prodUpdate.input('delta', sql.Int, Math.abs(delta));
                    const stockSql = delta > 0
                        ? 'UPDATE Products SET StockQuantity = StockQuantity - @delta WHERE ProductID = @productID'
                        : 'UPDATE Products SET StockQuantity = StockQuantity + @delta WHERE ProductID = @productID';
                    await prodUpdate.query(stockSql);
                }

                await transaction.commit();
                return res.json({ success: true, message: 'Variation updated successfully!' });
            } catch (innerErr) {
                try { await transaction.rollback(); } catch (_) {}
                throw innerErr;
            }
        } catch (error) {
            console.error('Error updating variation:', error);
            res.json({ success: false, message: 'Failed to update variation: ' + error.message });
        }
    });

    // Admin: Delete Variation
    router.post('/Employee/Admin/Variations/Delete/:id', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const variationId = req.params.id;
            
            const result = await pool.request()
                .input('variationID', sql.Int, variationId)
                .query('UPDATE ProductVariations SET IsActive = 0 WHERE VariationID = @variationID');
            
            res.json({ success: true, message: 'Variation deleted successfully!' });
        } catch (error) {
            console.error('Error deleting variation:', error);
            res.json({ success: false, message: 'Failed to delete variation' });
        }
    });

    // Inventory Manager: Delivery Rates page
    router.get('/Employee/Inventory/DeliveryRates', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), (req, res) => {
        res.render('Employee/Inventory/InvManagerRates', { user: req.session.user });
    });

    // Inventory Manager: Variations page
    router.get('/Employee/Inventory/InvManagerVariations', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            
            // Fetch products (ID, Name, Image, Price only)
            const productsResult = await pool.request().query(`
                SELECT 
                    ProductID,
                    Name,
                    ImageURL,
                    Price
                FROM Products 
                WHERE IsActive = 1 
                ORDER BY DateAdded DESC
            `);
            const products = productsResult.recordset;
            
            res.render('Employee/Inventory/InvManagerVariations', { 
                user: req.session.user, 
                products: products
            });
        } catch (error) {
            console.error('Error fetching products:', error);
            res.render('Employee/Inventory/InvManagerVariations', { 
                user: req.session.user, 
                products: [],
                error: 'Failed to load products' 
            });
        }
    });

    // Inventory Manager: Add Variation
    router.post('/Employee/Inventory/InvManagerVariations/Add', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { productID, variationName, color, quantity } = req.body;
            const parsedProductId = parseInt(productID);
            const parsedQuantity = parseInt(quantity);

            if (!parsedProductId || !variationName || isNaN(parsedQuantity) || parsedQuantity <= 0) {
                return res.json({ success: false, message: 'Invalid input for creating variation.' });
            }
            
            let variationImageURL = null;
            if (req.file) {
                variationImageURL = '/uploads/' + req.file.filename;
            }
            
            const transaction = new sql.Transaction(pool);
            await transaction.begin();
            try {
                const txRequest = new sql.Request(transaction);

                // Lock the product row and get current stock
                const stockResult = await txRequest
                    .input('productID', sql.Int, parsedProductId)
                    .query('SELECT StockQuantity, Name FROM Products WITH (ROWLOCK, UPDLOCK) WHERE ProductID = @productID');

                if (stockResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Product not found.' });
                }

                const currentStock = parseInt(stockResult.recordset[0].StockQuantity) || 0;
                if (currentStock < parsedQuantity) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Not enough product stock to allocate to the new variation.' });
                }

                // Insert variation
                await txRequest
                .input('variationName', sql.NVarChar, variationName)
                .input('color', sql.NVarChar, color || null)
                    .input('quantity', sql.Int, parsedQuantity)
                .input('variationImageURL', sql.NVarChar, variationImageURL)
                .input('createdBy', sql.Int, req.session.user.id)
                .query(`
                    INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedBy)
                    VALUES (@productID, @variationName, @color, @quantity, @variationImageURL, @createdBy)
                `);
            
                // Decrement product stock
                await txRequest
                    .query('UPDATE Products SET StockQuantity = StockQuantity - @quantity WHERE ProductID = @productID');

                await transaction.commit();
                return res.json({ success: true, message: 'Variation added and product stock updated.' });
            } catch (innerErr) {
                try { await transaction.rollback(); } catch (_) {}
                throw innerErr;
            }
        } catch (error) {
            console.error('Error adding variation:', error);
            res.json({ success: false, message: 'Failed to add variation: ' + error.message });
        }
    });

    // Inventory Manager: Get Variations for a specific product
    router.get('/Employee/Inventory/InvManagerVariations/Get/:productId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const productId = parseInt(req.params.productId);
            
            const result = await pool.request()
                .input('productID', sql.Int, productId)
                .query(`
                    SELECT 
                        pv.VariationID,
                        pv.ProductID,
                        p.Name as ProductName,
                        pv.VariationName,
                        pv.Color,
                        pv.Quantity,
                        pv.VariationImageURL,
                        pv.CreatedAt,
                        pv.UpdatedAt,
                        pv.IsActive,
                        u.FullName as CreatedByUser
                    FROM ProductVariations pv
                    INNER JOIN Products p ON pv.ProductID = p.ProductID
                    LEFT JOIN Users u ON pv.CreatedBy = u.UserID
                    WHERE pv.ProductID = @productID 
                    AND pv.IsActive = 1 
                    AND p.IsActive = 1
                    ORDER BY pv.CreatedAt DESC
                `);
            
            res.json({ 
                success: true, 
                variations: result.recordset 
            });
        } catch (error) {
            console.error('Error fetching variations:', error);
            res.json({ 
                success: false, 
                message: 'Failed to fetch variations: ' + error.message,
                variations: []
            });
        }
    });

    // Inventory Manager: Edit Variation
    router.post('/Employee/Inventory/InvManagerVariations/Edit', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), upload.single('variationImage'), async (req, res) => {
        try {
            await pool.connect();
            const { variationID, variationName, color, quantity, isActive } = req.body;
            const parsedVariationId = parseInt(variationID);
            const newQuantity = Math.max(0, parseInt(quantity) || 0);

            if (!parsedVariationId || !variationName) {
                return res.json({ success: false, message: 'Invalid input for updating variation.' });
            }
            
            // Handle file upload for variation image
            let variationImageURL = null;
            if (req.file) {
                variationImageURL = '/uploads/' + req.file.filename;
            }
            
            const transaction = new sql.Transaction(pool);
            await transaction.begin();
            try {
                const tx = new sql.Request(transaction);

                // Get current variation and its product
                const varResult = await tx
                    .input('variationID', sql.Int, parsedVariationId)
                    .query('SELECT VariationID, ProductID, Quantity FROM ProductVariations WITH (ROWLOCK, UPDLOCK) WHERE VariationID = @variationID');
                if (varResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Variation not found.' });
                }
                const productId = varResult.recordset[0].ProductID;
                const currentVarQty = parseInt(varResult.recordset[0].Quantity) || 0;

                // Lock product and read stock
                const prodResult = await tx
                    .input('productID', sql.Int, productId)
                    .query('SELECT StockQuantity FROM Products WITH (ROWLOCK, UPDLOCK) WHERE ProductID = @productID');
                if (prodResult.recordset.length === 0) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Parent product not found.' });
                }
                const currentProductStock = parseInt(prodResult.recordset[0].StockQuantity) || 0;

                // Determine delta and enforce limit
                const delta = newQuantity - currentVarQty;
                if (delta > 0 && currentProductStock < delta) {
                    await transaction.rollback();
                    return res.json({ success: false, message: 'Not enough product stock to set this variation quantity.' });
                }

                // Update variation
                const baseUpdate = [
                { name: 'variationName', type: sql.NVarChar, value: variationName },
                { name: 'color', type: sql.NVarChar, value: color || null },
                    { name: 'quantity', type: sql.Int, value: newQuantity },
                    { name: 'isActive', type: sql.Bit, value: isActive === '1' ? 1 : 0 },
                    { name: 'variationID', type: sql.Int, value: parsedVariationId }
            ];
            if (variationImageURL) {
                    baseUpdate.push({ name: 'variationImageURL', type: sql.NVarChar, value: variationImageURL });
                }

                const txUpdate = new sql.Request(transaction);
                baseUpdate.forEach(i => txUpdate.input(i.name, i.type, i.value));
                let updateSql = `UPDATE ProductVariations SET VariationName = @variationName, Color = @color, Quantity = @quantity, IsActive = @isActive, UpdatedAt = GETDATE()`;
                if (variationImageURL) updateSql += ', VariationImageURL = @variationImageURL';
                updateSql += ' WHERE VariationID = @variationID';
                await txUpdate.query(updateSql);

                // Update product stock according to delta
                if (delta !== 0) {
                    const prodUpdate = new sql.Request(transaction);
                    prodUpdate.input('productID', sql.Int, productId);
                    prodUpdate.input('delta', sql.Int, Math.abs(delta));
                    const stockSql = delta > 0
                        ? 'UPDATE Products SET StockQuantity = StockQuantity - @delta WHERE ProductID = @productID'
                        : 'UPDATE Products SET StockQuantity = StockQuantity + @delta WHERE ProductID = @productID';
                    await prodUpdate.query(stockSql);
                }

                await transaction.commit();
                return res.json({ success: true, message: 'Variation updated successfully!' });
            } catch (innerErr) {
                try { await transaction.rollback(); } catch (_) {}
                throw innerErr;
            }
        } catch (error) {
            console.error('Error updating variation:', error);
            res.json({ success: false, message: 'Failed to update variation: ' + error.message });
        }
    });

    // Inventory Manager: Delete Variation
    router.post('/Employee/Inventory/InvManagerVariations/Delete/:id', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        try {
            await pool.connect();
            const variationId = req.params.id;
            
            const result = await pool.request()
                .input('variationID', sql.Int, variationId)
                .query('UPDATE ProductVariations SET IsActive = 0 WHERE VariationID = @variationID');
            
            res.json({ success: true, message: 'Variation deleted successfully!' });
        } catch (error) {
            console.error('Error deleting variation:', error);
            res.json({ success: false, message: 'Failed to delete variation' });
        }
    });

    // Inventory Manager: New Transaction and Utility Pages
    router.get('/Employee/Inventory/InvManOrdersProcessing', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all processing orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Processing'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManOrdersProcessing', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching processing orders:', err);
            res.render('Employee/Inventory/InvManOrdersProcessing', { user: req.session.user, orders: [], error: 'Failed to load processing orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManOrdersShipping', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all shipping orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Shipping'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManOrdersShipping', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching shipping orders:', err);
            res.render('Employee/Inventory/InvManOrdersShipping', { user: req.session.user, orders: [], error: 'Failed to load shipping orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManOrdersDelivery', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all delivery orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Delivery'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManOrdersDelivery', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching delivery orders:', err);
            res.render('Employee/Inventory/InvManOrdersDelivery', { user: req.session.user, orders: [], error: 'Failed to load delivery orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManOrdersReceive', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all receive orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Receive'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManOrdersReceive', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching receive orders:', err);
            res.render('Employee/Inventory/InvManOrdersReceive', { user: req.session.user, orders: [], error: 'Failed to load receive orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManCancelledOrders', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all cancelled orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Cancelled'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManCancelledOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching cancelled orders:', err);
            res.render('Employee/Inventory/InvManCancelledOrders', { user: req.session.user, orders: [], error: 'Failed to load cancelled orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManCompletedOrders', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            // Fetch all completed orders with customer, address, and items
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate, 
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Completed'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            // Fetch items for each order
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`
                        SELECT * FROM vw_OrderItemsWithVariants
                        WHERE OrderID = @orderId
                    `);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Inventory/InvManCompletedOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching completed orders:', err);
            res.render('Employee/Inventory/InvManCompletedOrders', { user: req.session.user, orders: [], error: 'Failed to load completed orders.' });
        }
    });
    router.get('/Employee/Inventory/InvManChatSupport', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('chat'), (req, res) => {
        res.render('Employee/Inventory/InvManChatSupport', { user: req.session.user });
    });
    router.get('/Employee/Inventory/InvManagerCMS', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('content'), (req, res) => {
        res.render('Employee/Inventory/InvManagerCMS', { user: req.session.user });
    });

    // Transaction Manager: Content Management System
    router.get('/Employee/Transaction/TransacCMS', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('content'), (req, res) => {
        res.render('Employee/Transaction/TransacCMS', { user: req.session.user });
    });

    // Transaction Manager: Delivery Rates
    router.get('/Employee/Transaction/TransacRates', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), (req, res) => {
        res.render('Employee/Transaction/TransacRates', { user: req.session.user });
    });

    // Transaction Manager: Walk In
    router.get('/Employee/Transaction/TransacWalkIn', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), (req, res) => {
        res.render('Employee/Transaction/TransacWalkIn', { user: req.session.user });
    });

    // --- USER PERMISSIONS ENDPOINTS ---
    router.post('/Employee/Admin/Users/SetPermissions', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const { userId, permissions } = req.body; // permissions: { inventory: true/false, ... }
        try {
            await pool.connect();
            for (const section of Object.keys(permissions)) {
                const canAccess = permissions[section] ? 1 : 0;
                await pool.request()
                    .input('userId', sql.Int, userId)
                    .input('section', sql.NVarChar, section)
                    .input('canAccess', sql.Bit, canAccess)
                    .query(`
                        IF EXISTS (SELECT 1 FROM UserPermissions WHERE UserID = @userId AND Section = @section)
                            UPDATE UserPermissions SET CanAccess = @canAccess WHERE UserID = @userId AND Section = @section
                        ELSE
                            INSERT INTO UserPermissions (UserID, Section, CanAccess) VALUES (@userId, @section, @canAccess)
                    `);
            }
            res.json({ success: true });
        } catch (err) {
            console.error('Error saving permissions:', err);
            res.status(500).json({ success: false, message: 'Failed to save permissions.' });
        }
    });

    router.get('/Employee/Admin/Users/GetPermissions/:userId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        const userId = req.params.userId;
        try {
            await pool.connect();
            const result = await pool.request()
                .input('userId', sql.Int, userId)
                .query('SELECT Section, CanAccess FROM UserPermissions WHERE UserID = @userId');
            const permissions = {};
            result.recordset.forEach(row => {
                permissions[row.Section] = !!row.CanAccess;
            });
            res.json({ success: true, permissions });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to fetch permissions.' });
        }
    });

    // Helper for route protection
    async function hasSectionAccess(userId, section) {
        await pool.connect();
        const result = await pool.request()
            .input('userId', sql.Int, userId)
            .input('section', sql.NVarChar, section)
            .query('SELECT CanAccess FROM UserPermissions WHERE UserID = @userId AND Section = @section');
        return result.recordset[0]?.CanAccess === true;
    }
    module.exports.hasSectionAccess = hasSectionAccess;

    // Helper for section access middleware
    function requireSectionAccess(section) {
        return async function(req, res, next) {
            const userId = req.session.user && req.session.user.id;
            if (!userId) return res.redirect('/login');
            const allowed = await hasSectionAccess(userId, section);
            if (!allowed) {
                // Render forbidden page for InventoryManager
                if (req.session.user && req.session.user.role === 'InventoryManager') {
                    return res.status(403).render('Employee/Inventory/Forbidden');
                }
                // Default: plain 403
                return res.status(403).send('Forbidden: No access to this section');
            }
            next();
        };
    }

    // Reactivate archived product for InventoryManager
    router.post('/Employee/Inventory/InvManagerArchived/ReactivateProduct/:id', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        const productId = req.params.id;
        try {
            await pool.connect();
            // Fetch product name for logging
            const productResult = await pool.request().input('productId', sql.Int, productId).query('SELECT Name FROM Products WHERE ProductID = @productId');
            const productName = productResult.recordset[0]?.Name || '';
            await pool.request()
                .input('productId', sql.Int, productId)
                .query('UPDATE Products SET IsActive = 1 WHERE ProductID = @productId');
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'REACTIVATE')
                .input('tableaffected', sql.NVarChar, 'Products')
                .input('recordid', sql.Int, productId)
                .input('description', sql.NVarChar, `Reactivated product "${productName}" (ID: ${productId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            res.redirect('/Employee/Inventory/InvManagerArchived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating product:', err);
            res.redirect('/Employee/Inventory/InvManagerArchived');
        }
    });
    // Reactivate archived material for InventoryManager
    router.post('/Employee/Inventory/InvManagerArchived/ReactivateMaterial/:id', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('inventory'), async (req, res) => {
        const materialId = req.params.id;
        try {
            await pool.connect();
            // Fetch material name for logging
            const materialResult = await pool.request().input('materialId', sql.Int, materialId).query('SELECT Name FROM RawMaterials WHERE MaterialID = @materialId');
            const materialName = materialResult.recordset[0]?.Name || '';
            await pool.request()
                .input('materialId', sql.Int, materialId)
                .query('UPDATE RawMaterials SET IsActive = 1 WHERE MaterialID = @materialId');
            // Log the activity
            await pool.request()
                .input('userid', sql.Int, req.session.user.id)
                .input('action', sql.NVarChar, 'REACTIVATE')
                .input('tableaffected', sql.NVarChar, 'RawMaterials')
                .input('recordid', sql.Int, materialId)
                .input('description', sql.NVarChar, `Reactivated raw material "${materialName}" (ID: ${materialId})`)
                .query('INSERT INTO ActivityLogs (UserID, Action, TableAffected, RecordID, Description) VALUES (@userid, @action, @tableaffected, @recordid, @description)');
            res.redirect('/Employee/Inventory/InvManagerArchived?reactivated=1');
        } catch (err) {
            console.error('Error reactivating material:', err);
            res.redirect('/Employee/Inventory/InvManagerArchived');
        }
    });

    // Public API endpoint to get all active products for the frontend
    router.get('/api/products', async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    p.ProductID,
                    p.Name,
                    p.Description,
                    p.Price,
                    p.StockQuantity,
                    p.Category,
                    p.ImageURL,
                    p.DateAdded,
                    p.IsActive,
                    p.IsFeatured,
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
            
            const products = result.recordset.map(product => {
                // Process discount information
                const hasDiscount = !!product.DiscountID;
                const discountInfo = hasDiscount ? {
                    discountType: product.DiscountType,
                    discountValue: product.DiscountValue,
                    discountStartDate: product.discountStartDate,
                    discountEndDate: product.discountEndDate,
                    discountedPrice: product.discountedPrice,
                    discountAmount: product.discountAmount
                } : null;
                
                return {
                    id: product.ProductID,
                    name: product.Name,
                    description: product.Description,
                    price: product.Price,
                    stockQuantity: product.StockQuantity,
                    categoryName: product.Category,
                    images: product.ImageURL ? [product.ImageURL] : [],
                    specifications: {},
                    dateAdded: product.DateAdded,
                    isActive: product.IsActive,
                    featured: product.IsFeatured,
                    hasDiscount: hasDiscount,
                    discountInfo: discountInfo
                };
            });
            res.json({ success: true, products });
        } catch (err) {
            console.error('Error fetching products for frontend:', err);
            res.status(500).json({ success: false, message: 'Failed to retrieve products.', error: err.message });
        }
    });

    // Admin: Proceed to next process
    router.post('/Employee/Admin/OrdersPending/Proceed/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Processing' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Admin: Cancel order
    router.post('/Employee/Admin/OrdersPending/Cancel/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });
    // Inventory Manager: Proceed to next process
    router.post('/Employee/Inventory/InvManOrdersPending/Proceed/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Processing' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Inventory Manager: Cancel order
    router.post('/Employee/Inventory/InvManOrdersPending/Cancel/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Admin: Proceed to Shipping from Processing
    router.post('/Employee/Admin/OrdersProcessing/Proceed/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Shipping' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Admin: Cancel order from Processing
    router.post('/Employee/Admin/OrdersProcessing/Cancel/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Inventory Manager: Proceed to Shipping from Processing
    router.post('/Employee/Inventory/InvManOrdersProcessing/Proceed/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Shipping' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Inventory Manager: Cancel order from Processing
    router.post('/Employee/Inventory/InvManOrdersProcessing/Cancel/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Admin: Proceed to Delivery from Shipping
    router.post('/Employee/Admin/OrdersShipping/Proceed/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Delivery' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Admin: Cancel order from Shipping
    router.post('/Employee/Admin/OrdersShipping/Cancel/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });
    // Inventory Manager: Proceed to Delivery from Shipping
    router.post('/Employee/Inventory/InvManOrdersShipping/Proceed/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Delivery' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Inventory Manager: Cancel order from Shipping
    router.post('/Employee/Inventory/InvManOrdersShipping/Cancel/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Admin: Proceed to Receive from Delivery
    router.post('/Employee/Admin/OrdersDelivery/Proceed/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Receive' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Admin: Cancel order from Delivery
    router.post('/Employee/Admin/OrdersDelivery/Cancel/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });
    // Inventory Manager: Proceed to Receive from Delivery
    router.post('/Employee/Inventory/InvManOrdersDelivery/Proceed/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Receive' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    // Inventory Manager: Cancel order from Delivery
    router.post('/Employee/Inventory/InvManOrdersDelivery/Cancel/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Admin: Cancel order from Receive
    router.post('/Employee/Admin/OrdersReceive/Cancel/:orderId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });
    // Inventory Manager: Cancel order from Receive
    router.post('/Employee/Inventory/InvManOrdersReceive/Cancel/:orderId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    // Mark order as received (customer confirms receipt)
    router.put('/api/customer/orders/:orderId/receive', isAuthenticated, async (req, res) => {
        const orderId = req.params.orderId;
        const customerId = req.session.user && req.session.user.id;
        if (!customerId) {
            return res.status(401).json({ success: false, message: 'Not authenticated.' });
        }
        try {
            await pool.connect();
            // Only allow if the order belongs to this customer and is in 'Receive' status
            const result = await pool.request()
                .input('orderId', sql.Int, orderId)
                .input('customerId', sql.Int, customerId)
                .query(`SELECT Status FROM Orders WHERE OrderID = @orderId AND CustomerID = @customerId`);
            if (!result.recordset.length) {
                return res.status(404).json({ success: false, message: 'Order not found.' });
            }
            const status = result.recordset[0].Status;
            if (status !== 'Receive') {
                return res.status(400).json({ success: false, message: 'Order is not in a receivable state.' });
            }
            // Update status to Completed
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Completed' WHERE OrderID = @orderId`);
            return res.json({ success: true, message: 'Order marked as completed.' });
        } catch (err) {
            console.error('Error marking order as completed:', err);
            return res.status(500).json({ success: false, message: 'Failed to mark order as completed.' });
        }
    });

    // --- Header Offer Bar API Endpoints ---
    
    // GET: Fetch header offer bar settings
    router.get('/api/admin/header-offer-bar', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    OfferText, 
                    ButtonText, 
                    StartDate, 
                    EndDate, 
                    Status, 
                    BackgroundColor, 
                    TextColor,
                    CreatedAt,
                    UpdatedAt
                FROM HeaderOfferBar 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                // Format dates for frontend
                settings.startDate = settings.StartDate.toISOString().split('T')[0];
                settings.endDate = settings.EndDate.toISOString().split('T')[0];
                res.json(settings);
            } else {
                // Return default settings if no record exists
                res.json({
                    offerText: 'SPECIAL OFFER Get 25% off premium office furniture collections - Limited time offer ending soon!',
                    buttonText: 'Shop Now',
                    startDate: new Date().toISOString().split('T')[0],
                    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
                    status: 'active',
                    backgroundColor: '#ffc107',
                    textColor: '#ffffff'
                });
            }
        } catch (err) {
            console.error('Error fetching header offer bar settings:', err);
            res.status(500).json({ error: 'Failed to fetch header offer bar settings' });
        }
    });

    // POST: Save header offer bar settings
    router.post('/api/admin/header-offer-bar', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const { offerText, buttonText, startDate, endDate, status, backgroundColor, textColor } = req.body;
            
            // Validate required fields
            if (!offerText || !buttonText || !startDate || !endDate || !status) {
                return res.status(400).json({ error: 'Missing required fields' });
            }
            
            // Check if a record already exists
            const existingResult = await pool.request().query('SELECT TOP 1 ID FROM HeaderOfferBar');
            
            if (existingResult.recordset.length > 0) {
                // Update existing record
                await pool.request()
                    .input('offerText', sql.NVarChar, offerText)
                    .input('buttonText', sql.NVarChar, buttonText)
                    .input('startDate', sql.Date, new Date(startDate))
                    .input('endDate', sql.Date, new Date(endDate))
                    .input('status', sql.NVarChar, status)
                    .input('backgroundColor', sql.NVarChar, backgroundColor || '#ffc107')
                    .input('textColor', sql.NVarChar, textColor || '#ffffff')
                    .input('updatedAt', sql.DateTime2, new Date())
                    .query(`
                        UPDATE HeaderOfferBar 
                        SET OfferText = @offerText,
                            ButtonText = @buttonText,
                            StartDate = @startDate,
                            EndDate = @endDate,
                            Status = @status,
                            BackgroundColor = @backgroundColor,
                            TextColor = @textColor,
                            UpdatedAt = @updatedAt
                        WHERE ID = (SELECT TOP 1 ID FROM HeaderOfferBar ORDER BY ID DESC)
                    `);
            } else {
                // Insert new record
                await pool.request()
                    .input('offerText', sql.NVarChar, offerText)
                    .input('buttonText', sql.NVarChar, buttonText)
                    .input('startDate', sql.Date, new Date(startDate))
                    .input('endDate', sql.Date, new Date(endDate))
                    .input('status', sql.NVarChar, status)
                    .input('backgroundColor', sql.NVarChar, backgroundColor || '#ffc107')
                    .input('textColor', sql.NVarChar, textColor || '#ffffff')
                    .query(`
                        INSERT INTO HeaderOfferBar (OfferText, ButtonText, StartDate, EndDate, Status, BackgroundColor, TextColor)
                        VALUES (@offerText, @buttonText, @startDate, @endDate, @status, @backgroundColor, @textColor)
                    `);
            }
            
            res.json({ success: true, message: 'Header offer bar settings saved successfully' });
        } catch (err) {
            console.error('Error saving header offer bar settings:', err);
            res.status(500).json({ error: 'Failed to save header offer bar settings' });
        }
    });

    // --- Gallery Management API Endpoints ---
    
    // GET: Fetch all gallery items with thumbnails
    router.get('/api/admin/gallery', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            
            // Check if gallery tables exist, if not return empty array
            const tableCheck = await pool.request().query(`
                SELECT COUNT(*) as count 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'gallery_items'
            `);
            
            if (tableCheck.recordset[0].count === 0) {
                return res.json([]);
            }
            
            const result = await pool.request().query(`
                SELECT 
                    gi.id,
                    gi.title,
                    gi.category,
                    gi.tags,
                    gi.description,
                    gi.main_image_url,
                    gi.created_at,
                    gi.updated_at,
                    gi.is_active,
                    gi.sort_order,
                    STRING_AGG(gt.image_url, ',') as thumbnail_urls
                FROM gallery_items gi
                LEFT JOIN gallery_thumbnails gt ON gi.id = gt.gallery_item_id
                WHERE gi.is_active = 1
                GROUP BY gi.id, gi.title, gi.category, gi.tags, gi.description, 
                         gi.main_image_url, gi.created_at, gi.updated_at, gi.is_active, gi.sort_order
                ORDER BY gi.sort_order ASC, gi.created_at DESC
            `);
            
            const galleryItems = result.recordset.map(item => ({
                id: item.id,
                title: item.title,
                category: item.category,
                tags: item.tags ? item.tags.split(',').map(tag => tag.trim()) : [],
                description: item.description,
                mainImageUrl: item.main_image_url,
                thumbnailUrls: item.thumbnail_urls ? item.thumbnail_urls.split(',').map(url => url.trim()) : [],
                createdAt: item.created_at,
                updatedAt: item.updated_at,
                isActive: item.is_active,
                sortOrder: item.sort_order
            }));
            
            res.json(galleryItems);
        } catch (err) {
            console.error('Error fetching gallery items:', err);
            res.status(500).json({ error: 'Failed to fetch gallery items' });
        }
    });
    
    // POST: Add new gallery item
    router.post('/api/admin/gallery', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, upload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'thumbnails', maxCount: 8 }
    ]), async (req, res) => {
        try {
            await pool.connect();
            
            const { title, category, tags, description } = req.body;
            const mainImage = req.files['mainImage'] ? req.files['mainImage'][0] : null;
            const thumbnailFiles = req.files['thumbnails'] || [];
            
            // Validate required fields
            if (!title || !category || !mainImage) {
                return res.status(400).json({ error: 'Title, category, and main image are required' });
            }
            
            // Check if gallery tables exist, if not create them
            await createGalleryTablesIfNotExist(pool);
            
            // Insert main gallery item
            const insertResult = await pool.request()
                .input('title', sql.NVarChar, title)
                .input('category', sql.NVarChar, category)
                .input('tags', sql.NVarChar, tags || '')
                .input('description', sql.NVarChar, description || '')
                .input('mainImageUrl', sql.NVarChar, `/uploads/${mainImage.filename}`)
                .input('createdAt', sql.DateTime2, new Date())
                .input('updatedAt', sql.DateTime2, new Date())
                .query(`
                    INSERT INTO gallery_items (title, category, tags, description, main_image_url, created_at, updated_at, is_active, sort_order)
                    OUTPUT INSERTED.id
                    VALUES (@title, @category, @tags, @description, @mainImageUrl, @createdAt, @updatedAt, 1, 0)
                `);
            
            const galleryItemId = insertResult.recordset[0].id;
            
            // Insert thumbnails if provided
            if (thumbnailFiles.length > 0) {
                for (let i = 0; i < thumbnailFiles.length; i++) {
                    const thumbnail = thumbnailFiles[i];
                    await pool.request()
                        .input('galleryItemId', sql.Int, galleryItemId)
                        .input('imageUrl', sql.NVarChar, `/uploads/${thumbnail.filename}`)
                        .input('sortOrder', sql.Int, i + 1)
                        .query(`
                            INSERT INTO gallery_thumbnails (gallery_item_id, image_url, sort_order)
                            VALUES (@galleryItemId, @imageUrl, @sortOrder)
                        `);
                }
            }
            
            res.json({ 
                success: true, 
                message: 'Gallery item added successfully',
                id: galleryItemId
            });
        } catch (err) {
            console.error('Error adding gallery item:', err);
            res.status(500).json({ error: 'Failed to add gallery item' });
        }
    });
    
    // PUT: Update gallery item
    router.put('/api/admin/gallery/:id', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, upload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'thumbnails', maxCount: 8 }
    ]), async (req, res) => {
        try {
            await pool.connect();
            
            const { id } = req.params;
            const { title, category, tags, description } = req.body;
            const mainImage = req.files['mainImage'] ? req.files['mainImage'][0] : null;
            const thumbnailFiles = req.files['thumbnails'] || [];
            
            // Validate required fields
            if (!title || !category) {
                return res.status(400).json({ error: 'Title and category are required' });
            }
            
            // Update main gallery item
            let updateQuery = `
                UPDATE gallery_items 
                SET title = @title, 
                    category = @category, 
                    tags = @tags, 
                    description = @description,
                    updated_at = @updatedAt
            `;
            
            const inputs = {
                title: sql.NVarChar,
                category: sql.NVarChar,
                tags: sql.NVarChar,
                description: sql.NVarChar,
                updatedAt: sql.DateTime2
            };
            
            const values = {
                title: title,
                category: category,
                tags: tags || '',
                description: description || '',
                updatedAt: new Date()
            };
            
            // Add main image update if new image provided
            if (mainImage) {
                updateQuery += ', main_image_url = @mainImageUrl';
                inputs.mainImageUrl = sql.NVarChar;
                values.mainImageUrl = `/uploads/${mainImage.filename}`;
            }
            
            updateQuery += ' WHERE id = @id';
            inputs.id = sql.Int;
            values.id = parseInt(id);
            
            const request = pool.request();
            Object.keys(inputs).forEach(key => {
                request.input(key, inputs[key], values[key]);
            });
            
            await request.query(updateQuery);
            
            // Update thumbnails if new ones provided
            if (thumbnailFiles.length > 0) {
                // Delete existing thumbnails
                await pool.request()
                    .input('galleryItemId', sql.Int, id)
                    .query('DELETE FROM gallery_thumbnails WHERE gallery_item_id = @galleryItemId');
                
                // Insert new thumbnails
                for (let i = 0; i < thumbnailFiles.length; i++) {
                    const thumbnail = thumbnailFiles[i];
                    await pool.request()
                        .input('galleryItemId', sql.Int, id)
                        .input('imageUrl', sql.NVarChar, `/uploads/${thumbnail.filename}`)
                        .input('sortOrder', sql.Int, i + 1)
                        .query(`
                            INSERT INTO gallery_thumbnails (gallery_item_id, image_url, sort_order)
                            VALUES (@galleryItemId, @imageUrl, @sortOrder)
                        `);
                }
            }
            
            res.json({ success: true, message: 'Gallery item updated successfully' });
        } catch (err) {
            console.error('Error updating gallery item:', err);
            res.status(500).json({ error: 'Failed to update gallery item' });
        }
    });
    
    // DELETE: Delete gallery item
    router.delete('/api/admin/gallery/:id', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            
            const { id } = req.params;
            
            // Delete thumbnails first
            await pool.request()
                .input('galleryItemId', sql.Int, id)
                .query('DELETE FROM gallery_thumbnails WHERE gallery_item_id = @galleryItemId');
            
            // Delete main gallery item
            await pool.request()
                .input('id', sql.Int, id)
                .query('DELETE FROM gallery_items WHERE id = @id');
            
            res.json({ success: true, message: 'Gallery item deleted successfully' });
        } catch (err) {
            console.error('Error deleting gallery item:', err);
            res.status(500).json({ error: 'Failed to delete gallery item' });
        }
    });
    
    // --- Public Gallery API Endpoint ---
    
    // GET: Fetch all active gallery items for frontend
    router.get('/api/gallery', async (req, res) => {
        try {
            await pool.connect();
            
            // Check if gallery tables exist, if not return empty array
            const tableCheck = await pool.request().query(`
                SELECT COUNT(*) as count 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = 'gallery_items'
            `);
            
            if (tableCheck.recordset[0].count === 0) {
                return res.json([]);
            }
            
            const result = await pool.request().query(`
                SELECT 
                    gi.id,
                    gi.title,
                    gi.category,
                    gi.tags,
                    gi.description,
                    gi.main_image_url,
                    gi.created_at,
                    gi.updated_at,
                    gi.is_active,
                    gi.sort_order,
                    STRING_AGG(gt.image_url, ',') as thumbnail_urls
                FROM gallery_items gi
                LEFT JOIN gallery_thumbnails gt ON gi.id = gt.gallery_item_id
                WHERE gi.is_active = 1
                GROUP BY gi.id, gi.title, gi.category, gi.tags, gi.description, 
                         gi.main_image_url, gi.created_at, gi.updated_at, gi.is_active, gi.sort_order
                ORDER BY gi.sort_order ASC, gi.created_at DESC
            `);
            
            const galleryItems = result.recordset.map(item => ({
                id: item.id,
                title: item.title,
                category: item.category,
                tags: item.tags ? item.tags.split(',').map(tag => tag.trim()) : [],
                description: item.description,
                mainImageUrl: item.main_image_url,
                thumbnailUrls: item.thumbnail_urls ? item.thumbnail_urls.split(',').map(url => url.trim()) : [],
                createdAt: item.created_at,
                updatedAt: item.updated_at,
                isActive: item.is_active,
                sortOrder: item.sort_order
            }));
            
            res.json(galleryItems);
        } catch (err) {
            console.error('Error fetching gallery items:', err);
            res.status(500).json({ error: 'Failed to fetch gallery items' });
        }
    });

    // Helper function to create gallery tables if they don't exist
    async function createGalleryTablesIfNotExist(pool) {
        try {
            // Create gallery_items table
            await pool.request().query(`
                IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='gallery_items' AND xtype='U')
                BEGIN
                    CREATE TABLE gallery_items (
                        id INT IDENTITY(1,1) PRIMARY KEY,
                        title NVARCHAR(255) NOT NULL,
                        category NVARCHAR(100) NOT NULL,
                        tags NVARCHAR(MAX),
                        description NVARCHAR(MAX),
                        main_image_url NVARCHAR(500) NOT NULL,
                        created_at DATETIME2 DEFAULT GETDATE(),
                        updated_at DATETIME2 DEFAULT GETDATE(),
                        is_active BIT DEFAULT 1,
                        sort_order INT DEFAULT 0
                    );
                END
            `);
            
            // Create gallery_thumbnails table
            await pool.request().query(`
                IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='gallery_thumbnails' AND xtype='U')
                BEGIN
                    CREATE TABLE gallery_thumbnails (
                        id INT IDENTITY(1,1) PRIMARY KEY,
                        gallery_item_id INT NOT NULL,
                        image_url NVARCHAR(500) NOT NULL,
                        sort_order INT DEFAULT 0,
                        created_at DATETIME2 DEFAULT GETDATE(),
                        FOREIGN KEY (gallery_item_id) REFERENCES gallery_items(id) ON DELETE CASCADE
                    );
                END
            `);
            
            // Create indexes
            await pool.request().query(`
                IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='IX_gallery_items_category' AND object_id = OBJECT_ID('gallery_items'))
                    CREATE INDEX IX_gallery_items_category ON gallery_items(category);
                
                IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='IX_gallery_items_active' AND object_id = OBJECT_ID('gallery_items'))
                    CREATE INDEX IX_gallery_items_active ON gallery_items(is_active);
                
                IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='IX_gallery_thumbnails_item' AND object_id = OBJECT_ID('gallery_thumbnails'))
                    CREATE INDEX IX_gallery_thumbnails_item ON gallery_thumbnails(gallery_item_id);
            `);
            
        } catch (err) {
            console.error('Error creating gallery tables:', err);
            throw err;
        }
    }

    // GET: Fetch active header offer bar for frontend (public endpoint)
    router.get('/api/header-offer-bar', async (req, res) => {
        try {
            await pool.connect();
            const currentDate = new Date().toISOString().split('T')[0];
            
            const result = await pool.request()
                .input('currentDate', sql.Date, currentDate)
                .query(`
                    SELECT TOP 1 
                        OfferText, 
                        ButtonText, 
                        BackgroundColor, 
                        TextColor
                    FROM HeaderOfferBar 
                    WHERE Status = 'active' 
                    AND StartDate <= @currentDate 
                    AND EndDate >= @currentDate
                    ORDER BY ID DESC
                `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    isActive: true,
                    offerText: settings.OfferText,
                    buttonText: settings.ButtonText,
                    backgroundColor: settings.BackgroundColor,
                    textColor: settings.TextColor
                });
            } else {
                res.json({ isActive: false });
            }
        } catch (err) {
            console.error('Error fetching active header offer bar:', err);
            res.json({ isActive: false });
        }
    });

    // --- Hero Banner API Endpoints ---

// GET: Fetch hero banner settings (admin only)
router.get('/api/admin/hero-banner', isAuthenticated, hasRole('Admin'), async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 1 
                MainHeading, DescriptionLine1, DescriptionLine2, ButtonText, ButtonLink,
                TextColor, ButtonBgColor, ButtonTextColor, HeroBannerImages, CreatedAt, UpdatedAt
            FROM HeroBanner
            ORDER BY UpdatedAt DESC
        `);
        
        if (result.recordset.length > 0) {
            const settings = result.recordset[0];
            res.json({
                mainHeading: settings.MainHeading,
                descriptionLine1: settings.DescriptionLine1,
                descriptionLine2: settings.DescriptionLine2,
                buttonText: settings.ButtonText,
                buttonLink: settings.ButtonLink,
                textColor: settings.TextColor,
                buttonBgColor: settings.ButtonBgColor,
                buttonTextColor: settings.ButtonTextColor,
                heroBannerImages: settings.HeroBannerImages ? JSON.parse(settings.HeroBannerImages) : [],
                createdAt: settings.CreatedAt,
                updatedAt: settings.UpdatedAt
            });
        } else {
            // Return default values if no record exists
            res.json({
                mainHeading: 'Premium Office Furniture Solutions',
                descriptionLine1: 'Transform your workspace with our premium collection of office furniture',
                descriptionLine2: 'Discover our premium collection of office furniture designed for modern professionals',
                buttonText: 'SHOP NOW',
                buttonLink: '/products',
                textColor: '#ffffff',
                buttonBgColor: '#ffc107',
                buttonTextColor: '#333333',
                heroBannerImages: [],
                createdAt: null,
                updatedAt: null
            });
        }
    } catch (err) {
        console.error('Error fetching hero banner settings:', err);
        res.status(500).json({ error: 'Failed to fetch hero banner settings' });
    }
});

// POST: Save hero banner settings (admin only)
router.post('/api/admin/hero-banner', isAuthenticated, hasRole('Admin'), upload.array('heroBannerImages', 3), async (req, res) => {
    try {
        const {
            mainHeading, descriptionLine1, descriptionLine2, buttonText, buttonLink,
            textColor, buttonBgColor, buttonTextColor
        } = req.body;
        
        let heroBannerImages = [];
        if (req.files && req.files.length > 0) {
            heroBannerImages = req.files.map(file => `/uploads/${file.filename}`);
        }
        
        // Check if record exists
        const existingResult = await pool.request().query('SELECT TOP 1 ID FROM HeroBanner');
        
                if (existingResult.recordset.length > 0) {
            // Update existing record
            if (heroBannerImages.length > 0) {
                await pool.request()
                    .input('mainHeading', sql.NVarChar, mainHeading)
                    .input('descriptionLine1', sql.NVarChar, descriptionLine1)
                    .input('descriptionLine2', sql.NVarChar, descriptionLine2)
                    .input('buttonText', sql.NVarChar, buttonText)
                    .input('buttonLink', sql.NVarChar, buttonLink)
                    .input('textColor', sql.NVarChar, textColor)
                    .input('buttonBgColor', sql.NVarChar, buttonBgColor)
                    .input('buttonTextColor', sql.NVarChar, buttonTextColor)
                    .input('heroBannerImages', sql.NVarChar, JSON.stringify(heroBannerImages))
                    .query(`
                        UPDATE HeroBanner
                        SET MainHeading = @mainHeading, DescriptionLine1 = @descriptionLine1, 
                            DescriptionLine2 = @descriptionLine2, ButtonText = @buttonText, ButtonLink = @buttonLink,
                            TextColor = @textColor, ButtonBgColor = @buttonBgColor, ButtonTextColor = @buttonTextColor,
                            HeroBannerImages = @heroBannerImages, UpdatedAt = GETDATE()
                        WHERE ID = (SELECT TOP 1 ID FROM HeroBanner)
                    `);
            } else {
                await pool.request()
                    .input('mainHeading', sql.NVarChar, mainHeading)
                    .input('descriptionLine1', sql.NVarChar, descriptionLine1)
                    .input('descriptionLine2', sql.NVarChar, descriptionLine2)
                    .input('buttonText', sql.NVarChar, buttonText)
                    .input('buttonLink', sql.NVarChar, buttonLink)
                    .input('textColor', sql.NVarChar, textColor)
                    .input('buttonBgColor', sql.NVarChar, buttonBgColor)
                    .input('buttonTextColor', sql.NVarChar, buttonTextColor)
                    .query(`
                        UPDATE HeroBanner
                        SET MainHeading = @mainHeading, DescriptionLine1 = @descriptionLine1, 
                            DescriptionLine2 = @descriptionLine2, ButtonText = @buttonText, ButtonLink = @buttonLink,
                            TextColor = @textColor, ButtonBgColor = @buttonBgColor, ButtonTextColor = @buttonTextColor,
                            UpdatedAt = GETDATE()
                    WHERE ID = (SELECT TOP 1 ID FROM HeroBanner)
                `);
            }
        } else {
            // Insert new record
            await pool.request()
                .input('mainHeading', sql.NVarChar, mainHeading)
                .input('descriptionLine1', sql.NVarChar, descriptionLine1)
                .input('descriptionLine2', sql.NVarChar, descriptionLine2)
                .input('buttonText', sql.NVarChar, buttonText)
                .input('buttonLink', sql.NVarChar, buttonLink)
                .input('textColor', sql.NVarChar, textColor)
                .input('buttonBgColor', sql.NVarChar, buttonBgColor)
                .input('buttonTextColor', sql.NVarChar, buttonTextColor)
                .input('heroBannerImages', sql.NVarChar, JSON.stringify(heroBannerImages))
                .query(`
                    INSERT INTO HeroBanner (
                        MainHeading, DescriptionLine1, DescriptionLine2, ButtonText, ButtonLink,
                        TextColor, ButtonBgColor, ButtonTextColor, HeroBannerImages, CreatedAt, UpdatedAt
                    ) VALUES (
                        @mainHeading, @descriptionLine1, @descriptionLine2, @buttonText, @buttonLink,
                        @textColor, @buttonBgColor, @buttonTextColor, @heroBannerImages, GETDATE(), GETDATE()
                    )
                `);
        }
        
        res.json({ 
            success: true, 
            message: 'Hero banner settings saved successfully',
            heroBannerImages: heroBannerImages
        });
    } catch (err) {
        console.error('Error saving hero banner settings:', err);
        res.status(500).json({ error: 'Failed to save hero banner settings' });
    }
});

// DELETE: Remove hero banner images (admin only)
router.delete('/api/admin/hero-banner', isAuthenticated, hasRole('Admin'), async (req, res) => {
    try {
        await pool.request().query(`
            UPDATE HeroBanner
            SET HeroBannerImages = NULL, UpdatedAt = GETDATE()
            WHERE ID = (SELECT TOP 1 ID FROM HeroBanner)
        `);
        
        res.json({ success: true, message: 'Hero banner images removed successfully' });
    } catch (err) {
        console.error('Error removing hero banner images:', err);
        res.status(500).json({ error: 'Failed to remove hero banner images' });
    }
});

// GET: Fetch hero banner settings for frontend (public endpoint)
router.get('/api/hero-banner', async (req, res) => {
    try {
        const result = await pool.request().query(`
            SELECT TOP 1 
                MainHeading, DescriptionLine1, DescriptionLine2, ButtonText, ButtonLink,
                TextColor, ButtonBgColor, ButtonTextColor, HeroBannerImages, CreatedAt, UpdatedAt
            FROM HeroBanner
            ORDER BY UpdatedAt DESC
        `);
        
        if (result.recordset.length > 0) {
            const settings = result.recordset[0];
            res.json({
                mainHeading: settings.MainHeading,
                descriptionLine1: settings.DescriptionLine1,
                descriptionLine2: settings.DescriptionLine2,
                buttonText: settings.ButtonText,
                buttonLink: settings.ButtonLink,
                textColor: settings.TextColor,
                buttonBgColor: settings.ButtonBgColor,
                buttonTextColor: settings.ButtonTextColor,
                heroBannerImages: settings.HeroBannerImages ? JSON.parse(settings.HeroBannerImages) : [],
                createdAt: settings.CreatedAt,
                updatedAt: settings.UpdatedAt
            });
        } else {
            // Return default values if no record exists
            res.json({
                mainHeading: 'Premium Office Furniture Solutions',
                descriptionLine1: 'Transform your workspace with our premium collection of office furniture',
                descriptionLine2: 'Discover our premium collection of office furniture designed for modern professionals',
                buttonText: 'SHOP NOW',
                buttonLink: '/products',
                textColor: '#ffffff',
                buttonBgColor: '#ffc107',
                buttonTextColor: '#333333',
                heroBannerImages: [],
                createdAt: null,
                updatedAt: null
            });
        }
    } catch (err) {
        console.error('Error fetching hero banner settings:', err);
        // Return default values on error
        res.json({
            mainHeading: 'Premium Office Furniture Solutions',
            descriptionLine1: 'Transform your workspace with our premium collection of office furniture',
            descriptionLine2: 'Discover our premium collection of office furniture designed for modern professionals',
            buttonText: 'SHOP NOW',
            buttonLink: '/products',
            textColor: '#ffffff',
            buttonBgColor: '#ffc107',
            buttonTextColor: '#333333',
            heroBannerImages: [],
            createdAt: null,
            updatedAt: null
        });
    }
});

// --- Testimonials Design API Endpoints ---

// GET: Fetch testimonials design settings (admin and transaction manager)
    router.get('/api/admin/testimonials-design', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    Theme, Layout, PerRow, Animation, BgColor, TextColor, 
                    AccentColor, BorderRadius, ShowRating, ShowImage, ShowTitle, TextAlign,
                    CreatedAt, UpdatedAt
                FROM TestimonialsDesign 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    theme: settings.Theme || 'default',
                    layout: settings.Layout || 'grid',
                    perRow: settings.PerRow || '3',
                    animation: settings.Animation || 'none',
                    bgColor: settings.BgColor || '#ffffff',
                    textColor: settings.TextColor || '#333333',
                    accentColor: settings.AccentColor || '#ffc107',
                    borderRadius: settings.BorderRadius || '8',
                    showRating: settings.ShowRating !== false,
                    showImage: settings.ShowImage !== false,
                    showTitle: settings.ShowTitle !== false,
                    textAlign: settings.TextAlign || 'left'
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    theme: 'default',
                    layout: 'grid',
                    perRow: '3',
                    animation: 'none',
                    bgColor: '#ffffff',
                    textColor: '#333333',
                    accentColor: '#ffc107',
                    borderRadius: '8',
                    showRating: true,
                    showImage: true,
                    showTitle: true,
                    textAlign: 'left'
                });
            }
        } catch (err) {
            console.error('Error fetching testimonials design settings:', err);
            res.status(500).json({ error: 'Failed to fetch testimonials design settings' });
        }
    });

    // POST: Save testimonials design settings (admin and transaction manager)
    router.post('/api/admin/testimonials-design', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const {
                theme, layout, perRow, animation, bgColor, textColor, 
                accentColor, borderRadius, showRating, showImage, showTitle,
                textAlign
            } = req.body;
            
            // Check if a record already exists
            const existingResult = await pool.request().query('SELECT TOP 1 ID FROM TestimonialsDesign');
            
            if (existingResult.recordset.length > 0) {
                // Update existing record
                await pool.request()
                    .input('theme', sql.NVarChar, theme)
                    .input('layout', sql.NVarChar, layout)
                    .input('perRow', sql.NVarChar, perRow)
                    .input('animation', sql.NVarChar, animation)
                    .input('bgColor', sql.NVarChar, bgColor)
                    .input('textColor', sql.NVarChar, textColor)
                    .input('accentColor', sql.NVarChar, accentColor)
                    .input('borderRadius', sql.NVarChar, borderRadius)
                    .input('showRating', sql.Bit, showRating)
                    .input('showImage', sql.Bit, showImage)
                    .input('showTitle', sql.Bit, showTitle)
                    .input('textAlign', sql.NVarChar, textAlign)
                    .input('updatedAt', sql.DateTime2, new Date())
                    .query(`
                        UPDATE TestimonialsDesign 
                        SET Theme = @theme, Layout = @layout, PerRow = @perRow, Animation = @animation,
                            BgColor = @bgColor, TextColor = @textColor, AccentColor = @accentColor,
                            BorderRadius = @borderRadius, ShowRating = @showRating, ShowImage = @showImage,
                            ShowTitle = @showTitle, TextAlign = @textAlign, UpdatedAt = @updatedAt
                        WHERE ID = (SELECT TOP 1 ID FROM TestimonialsDesign)
                    `);
            } else {
                // Insert new record
                await pool.request()
                    .input('theme', sql.NVarChar, theme)
                    .input('layout', sql.NVarChar, layout)
                    .input('perRow', sql.NVarChar, perRow)
                    .input('animation', sql.NVarChar, animation)
                    .input('bgColor', sql.NVarChar, bgColor)
                    .input('textColor', sql.NVarChar, textColor)
                    .input('accentColor', sql.NVarChar, accentColor)
                    .input('borderRadius', sql.NVarChar, borderRadius)
                    .input('showRating', sql.Bit, showRating)
                    .input('showImage', sql.Bit, showImage)
                    .input('showTitle', sql.Bit, showTitle)
                    .input('textAlign', sql.NVarChar, textAlign)
                    .input('createdAt', sql.DateTime2, new Date())
                    .input('updatedAt', sql.DateTime2, new Date())
                    .query(`
                        INSERT INTO TestimonialsDesign (
                            Theme, Layout, PerRow, Animation, BgColor, TextColor, AccentColor,
                            BorderRadius, ShowRating, ShowImage, ShowTitle, TextAlign, CreatedAt, UpdatedAt
                        ) VALUES (
                            @theme, @layout, @perRow, @animation, @bgColor, @textColor, @accentColor,
                            @borderRadius, @showRating, @showImage, @showTitle, @textAlign, @createdAt, @updatedAt
                        )
                    `);
            }
            
            res.json({ success: true, message: 'Testimonials design settings saved successfully' });
        } catch (err) {
            console.error('Error saving testimonials design settings:', err);
            res.status(500).json({ error: 'Failed to save testimonials design settings' });
        }
    });

    // GET: Fetch testimonials design settings for frontend (public endpoint)
    router.get('/api/testimonials-design', async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    Theme, Layout, PerRow, Animation, BgColor, TextColor, 
                    AccentColor, BorderRadius, ShowRating, ShowImage, ShowTitle, TextAlign
                FROM TestimonialsDesign 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    theme: settings.Theme || 'default',
                    layout: settings.Layout || 'grid',
                    perRow: settings.PerRow || '3',
                    animation: settings.Animation || 'none',
                    bgColor: settings.BgColor || '#ffffff',
                    textColor: settings.TextColor || '#333333',
                    accentColor: settings.AccentColor || '#ffc107',
                    borderRadius: settings.BorderRadius || '8',
                    showRating: settings.ShowRating !== false,
                    showImage: settings.ShowImage !== false,
                    showTitle: settings.ShowTitle !== false,
                    textAlign: settings.TextAlign || 'left'
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    theme: 'default',
                    layout: 'grid',
                    perRow: '3',
                    animation: 'none',
                    bgColor: '#ffffff',
                    textColor: '#333333',
                    accentColor: '#ffc107',
                    borderRadius: '8',
                    showRating: true,
                    showImage: true,
                    showTitle: true,
                    textAlign: 'left'
                });
            }
        } catch (err) {
            console.error('Error fetching testimonials design settings:', err);
            // Return default values on error
            res.json({
                theme: 'default',
                layout: 'grid',
                perRow: '3',
                animation: 'none',
                bgColor: '#ffffff',
                textColor: '#333333',
                accentColor: '#ffc107',
                borderRadius: '8',
                showRating: true,
                showImage: true,
                showTitle: true,
                textAlign: 'left'
            });
        }
    });

    // --- Header Banner API Endpoints ---
    
    // GET: Fetch header banner settings (admin and transaction manager)
    router.get('/api/admin/header-banner', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    ContactBgColor, 
                    ContactTextColor, 
                    MainBgColor, 
                    MainTextColor, 
                    NavBgColor, 
                    NavTextColor, 
                    NavHoverColor, 
                    SearchBorderColor, 
                    SearchBtnColor,
                    CreatedAt,
                    UpdatedAt
                FROM HeaderBanner 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    contactBgColor: settings.ContactBgColor || '#f8f9fa',
                    contactTextColor: settings.ContactTextColor || '#6c757d',
                    mainBgColor: settings.MainBgColor || '#ffffff',
                    mainTextColor: settings.MainTextColor || '#333333',
                    navBgColor: settings.NavBgColor || '#343a40',
                    navTextColor: settings.NavTextColor || '#ffffff',
                    navHoverColor: settings.NavHoverColor || '#007bff',
                    searchBorderColor: settings.SearchBorderColor || '#ffc107',
                    searchBtnColor: settings.SearchBtnColor || '#ffc107'
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    contactBgColor: '#f8f9fa',
                    contactTextColor: '#6c757d',
                    mainBgColor: '#ffffff',
                    mainTextColor: '#333333',
                    navBgColor: '#343a40',
                    navTextColor: '#ffffff',
                    navHoverColor: '#007bff',
                    searchBorderColor: '#ffc107',
                    searchBtnColor: '#ffc107'
                });
            }
        } catch (err) {
            console.error('Error fetching header banner settings:', err);
            res.status(500).json({ error: 'Failed to fetch header banner settings' });
        }
    });

    // POST: Save header banner settings (admin and transaction manager)
    router.post('/api/admin/header-banner', isAuthenticated, (req, res, next) => {
        if (req.session.user.role === 'Admin' || req.session.user.role === 'TransactionManager') {
            return next();
        }
        return res.status(403).json({ error: 'Access denied' });
    }, async (req, res) => {
        try {
            await pool.connect();
            const { 
                contactBgColor, contactTextColor, 
                mainBgColor, mainTextColor, 
                navBgColor, navTextColor, navHoverColor, 
                searchBorderColor, searchBtnColor 
            } = req.body;
            
            // Check if a record already exists
            const existingResult = await pool.request().query('SELECT TOP 1 ID FROM HeaderBanner');
            
            if (existingResult.recordset.length > 0) {
                // Update existing record
                await pool.request()
                    .input('contactBgColor', sql.NVarChar, contactBgColor)
                    .input('contactTextColor', sql.NVarChar, contactTextColor)
                    .input('mainBgColor', sql.NVarChar, mainBgColor)
                    .input('mainTextColor', sql.NVarChar, mainTextColor)
                    .input('navBgColor', sql.NVarChar, navBgColor)
                    .input('navTextColor', sql.NVarChar, navTextColor)
                    .input('navHoverColor', sql.NVarChar, navHoverColor)
                    .input('searchBorderColor', sql.NVarChar, searchBorderColor)
                    .input('searchBtnColor', sql.NVarChar, searchBtnColor)
                    .input('updatedAt', sql.DateTime2, new Date())
                    .query(`
                        UPDATE HeaderBanner 
                        SET ContactBgColor = @contactBgColor,
                            ContactTextColor = @contactTextColor,
                            MainBgColor = @mainBgColor,
                            MainTextColor = @mainTextColor,
                            NavBgColor = @navBgColor,
                            NavTextColor = @navTextColor,
                            NavHoverColor = @navHoverColor,
                            SearchBorderColor = @searchBorderColor,
                            SearchBtnColor = @searchBtnColor,
                            UpdatedAt = @updatedAt
                        WHERE ID = (SELECT TOP 1 ID FROM HeaderBanner ORDER BY ID DESC)
                    `);
            } else {
                // Insert new record
                await pool.request()
                    .input('contactBgColor', sql.NVarChar, contactBgColor)
                    .input('contactTextColor', sql.NVarChar, contactTextColor)
                    .input('mainBgColor', sql.NVarChar, mainBgColor)
                    .input('mainTextColor', sql.NVarChar, mainTextColor)
                    .input('navBgColor', sql.NVarChar, navBgColor)
                    .input('navTextColor', sql.NVarChar, navTextColor)
                    .input('navHoverColor', sql.NVarChar, navHoverColor)
                    .input('searchBorderColor', sql.NVarChar, searchBorderColor)
                    .input('searchBtnColor', sql.NVarChar, searchBtnColor)
                    .query(`
                        INSERT INTO HeaderBanner (
                            ContactBgColor, ContactTextColor, MainBgColor, MainTextColor, 
                            NavBgColor, NavTextColor, NavHoverColor, SearchBorderColor, SearchBtnColor
                        ) VALUES (
                            @contactBgColor, @contactTextColor, @mainBgColor, @mainTextColor, 
                            @navBgColor, @navTextColor, @navHoverColor, @searchBorderColor, @searchBtnColor
                        )
                    `);
            }
            
            res.json({ success: true, message: 'Header banner settings saved successfully' });
        } catch (err) {
            console.error('Error saving header banner settings:', err);
            res.status(500).json({ error: 'Failed to save header banner settings' });
        }
    });

    // GET: Fetch header banner settings for frontend (public endpoint)
    router.get('/api/header-banner', async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    ContactBgColor, 
                    ContactTextColor, 
                    MainBgColor, 
                    MainTextColor, 
                    NavBgColor, 
                    NavTextColor, 
                    NavHoverColor, 
                    SearchBorderColor, 
                    SearchBtnColor
                FROM HeaderBanner 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    contactBgColor: settings.ContactBgColor || '#f8f9fa',
                    contactTextColor: settings.ContactTextColor || '#6c757d',
                    mainBgColor: settings.MainBgColor || '#ffffff',
                    mainTextColor: settings.MainTextColor || '#333333',
                    navBgColor: settings.NavBgColor || '#343a40',
                    navTextColor: settings.NavTextColor || '#ffffff',
                    navHoverColor: settings.NavHoverColor || '#007bff',
                    searchBorderColor: settings.SearchBorderColor || '#ffc107',
                    searchBtnColor: settings.SearchBtnColor || '#ffc107'
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    contactBgColor: '#f8f9fa',
                    contactTextColor: '#6c757d',
                    mainBgColor: '#ffffff',
                    mainTextColor: '#333333',
                    navBgColor: '#343a40',
                    navTextColor: '#ffffff',
                    navHoverColor: '#007bff',
                    searchBorderColor: '#ffc107',
                    searchBtnColor: '#ffc107'
                });
            }
        } catch (err) {
            console.error('Error fetching header banner settings:', err);
            // Return default settings on error
            res.json({
                contactBgColor: '#f8f9fa',
                contactTextColor: '#6c757d',
                mainBgColor: '#ffffff',
                mainTextColor: '#333333',
                navBgColor: '#343a40',
                navTextColor: '#ffffff',
                navHoverColor: '#007bff',
                searchBorderColor: '#ffc107',
                searchBtnColor: '#ffc107'
            });
        }
    });

    // Admin: Delivery Rates API - list active
    router.get('/api/admin/delivery-rates', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                BEGIN
                    SELECT CAST(0 AS BIT) AS success, 'DeliveryRates table missing' AS message;
                    RETURN;
                END
                SELECT RateID, ServiceType, Price, CreatedAt, CreatedByUserID, CreatedByUsername, IsActive
                FROM dbo.DeliveryRates
                WHERE IsActive = 1
                ORDER BY CreatedAt DESC;
            `);
            const rows = result.recordset || [];
            if (rows.length && rows[0].success === false) {
                return res.json({ success: false, message: rows[0].message });
            }
            res.json({ success: true, rates: rows });
        } catch (err) {
            console.error('Error listing admin delivery rates:', err);
            res.json({ success: false, message: 'Failed to list delivery rates' });
        }
    });

    // Admin: Add Delivery Rate
    router.post('/Employee/Admin/DeliveryRates/Add', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const { serviceType, price } = req.body || {};
            const user = req.session.user || {};
            if (!serviceType || !price) {
                return res.json({ success: false, message: 'Missing fields' });
            }
            await pool.request()
                .input('ServiceType', sql.NVarChar(150), serviceType)
                .input('Price', sql.Decimal(18, 2), Number(price))
                .input('CreatedByUserID', sql.Int, user.userId || null)
                .input('CreatedByUsername', sql.NVarChar(150), user.username || null)
                .query(`
                    IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                    BEGIN
                        CREATE TABLE dbo.DeliveryRates (
                            RateID INT IDENTITY(1,1) PRIMARY KEY,
                            ServiceType NVARCHAR(150) NOT NULL,
                            Price DECIMAL(18,2) NOT NULL,
                            CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_DeliveryRates_CreatedAt DEFAULT (SYSUTCDATETIME()),
                            CreatedByUserID INT NULL,
                            CreatedByUsername NVARCHAR(150) NULL,
                            IsActive BIT NOT NULL CONSTRAINT DF_DeliveryRates_IsActive DEFAULT (1)
                        );
                        CREATE UNIQUE INDEX UX_DeliveryRates_ServiceType_Active
                            ON dbo.DeliveryRates (ServiceType)
                            WHERE IsActive = 1;
                    END
                    IF EXISTS (SELECT 1 FROM dbo.DeliveryRates WHERE ServiceType = @ServiceType AND IsActive = 1)
                    BEGIN
                        SELECT CAST(0 AS BIT) AS success, 'Service type already exists' AS message;
                        RETURN;
                    END
                    INSERT INTO dbo.DeliveryRates (ServiceType, Price, CreatedByUserID, CreatedByUsername)
                    VALUES (@ServiceType, @Price, @CreatedByUserID, @CreatedByUsername);
                    SELECT CAST(1 AS BIT) AS success;
                `);
            res.json({ success: true });
        } catch (err) {
            console.error('Error adding admin delivery rate:', err);
            res.json({ success: false, message: 'Failed to add delivery rate' });
        }
    });

    // Admin: Update Delivery Rate (price, name, active flag)
    router.post('/Employee/Admin/DeliveryRates/Update/:rateId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const rateId = parseInt(req.params.rateId);
            const { serviceType, price, isActive } = req.body || {};
            if (!rateId) return res.json({ success: false, message: 'Invalid id' });
            const request = pool.request().input('RateID', sql.Int, rateId);
            let setClauses = [];
            if (serviceType !== undefined) {
                request.input('ServiceType', sql.NVarChar(150), serviceType);
                setClauses.push('ServiceType = @ServiceType');
            }
            if (price !== undefined) {
                request.input('Price', sql.Decimal(18, 2), Number(price));
                setClauses.push('Price = @Price');
            }
            if (isActive !== undefined) {
                request.input('IsActive', sql.Bit, Boolean(isActive));
                setClauses.push('IsActive = @IsActive');
            }
            if (!setClauses.length) return res.json({ success: false, message: 'Nothing to update' });
            const setSql = setClauses.join(', ');
            await request.query(`
                IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                BEGIN
                    SELECT CAST(0 AS BIT) AS success, 'DeliveryRates table missing' AS message;
                    RETURN;
                END
                UPDATE dbo.DeliveryRates SET ${setSql} WHERE RateID = @RateID;
                SELECT CAST(1 AS BIT) AS success;
            `);
            res.json({ success: true });
        } catch (err) {
            console.error('Error updating admin delivery rate:', err);
            res.json({ success: false, message: 'Failed to update delivery rate' });
        }
    });

    // Inventory: Delivery Rates API - list active
    router.get('/api/inventory/delivery-rates', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                BEGIN
                    SELECT CAST(0 AS BIT) AS success, 'DeliveryRates table missing' AS message;
                    RETURN;
                END
                SELECT RateID, ServiceType, Price, CreatedAt, CreatedByUserID, CreatedByUsername, IsActive
                FROM dbo.DeliveryRates
                WHERE IsActive = 1
                ORDER BY CreatedAt DESC;
            `);
            const rows = result.recordset || [];
            if (rows.length && rows[0].success === false) {
                return res.json({ success: false, message: rows[0].message });
            }
            res.json({ success: true, rates: rows });
        } catch (err) {
            console.error('Error listing inventory delivery rates:', err);
            res.json({ success: false, message: 'Failed to list delivery rates' });
        }
    });

    // Inventory: Add Delivery Rate
    router.post('/Employee/Inventory/DeliveryRates/Add', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const { serviceType, price } = req.body || {};
            const user = req.session.user || {};
            if (!serviceType || !price) {
                return res.json({ success: false, message: 'Missing fields' });
            }
            await pool.request()
                .input('ServiceType', sql.NVarChar(150), serviceType)
                .input('Price', sql.Decimal(18, 2), Number(price))
                .input('CreatedByUserID', sql.Int, user.userId || null)
                .input('CreatedByUsername', sql.NVarChar(150), user.username || null)
                .query(`
                    IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                    BEGIN
                        CREATE TABLE dbo.DeliveryRates (
                            RateID INT IDENTITY(1,1) PRIMARY KEY,
                            ServiceType NVARCHAR(150) NOT NULL,
                            Price DECIMAL(18,2) NOT NULL,
                            CreatedAt DATETIME2(0) NOT NULL CONSTRAINT DF_DeliveryRates_CreatedAt DEFAULT (SYSUTCDATETIME()),
                            CreatedByUserID INT NULL,
                            CreatedByUsername NVARCHAR(150) NULL,
                            IsActive BIT NOT NULL CONSTRAINT DF_DeliveryRates_IsActive DEFAULT (1)
                        );
                        CREATE UNIQUE INDEX UX_DeliveryRates_ServiceType_Active
                            ON dbo.DeliveryRates (ServiceType)
                            WHERE IsActive = 1;
                    END
                    IF EXISTS (SELECT 1 FROM dbo.DeliveryRates WHERE ServiceType = @ServiceType AND IsActive = 1)
                    BEGIN
                        SELECT CAST(0 AS BIT) AS success, 'Service type already exists' AS message;
                        RETURN;
                    END
                    INSERT INTO dbo.DeliveryRates (ServiceType, Price, CreatedByUserID, CreatedByUsername)
                    VALUES (@ServiceType, @Price, @CreatedByUserID, @CreatedByUsername);
                    SELECT CAST(1 AS BIT) AS success;
                `);
            res.json({ success: true });
        } catch (err) {
            console.error('Error adding inventory delivery rate:', err);
            res.json({ success: false, message: 'Failed to add delivery rate' });
        }
    });

    // Inventory: Update Delivery Rate
    router.post('/Employee/Inventory/DeliveryRates/Update/:rateId', isAuthenticated, hasRole('InventoryManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const rateId = parseInt(req.params.rateId);
            const { serviceType, price, isActive } = req.body || {};
            if (!rateId) return res.json({ success: false, message: 'Invalid id' });
            const request = pool.request().input('RateID', sql.Int, rateId);
            let setClauses = [];
            if (serviceType !== undefined) {
                request.input('ServiceType', sql.NVarChar(150), serviceType);
                setClauses.push('ServiceType = @ServiceType');
            }
            if (price !== undefined) {
                request.input('Price', sql.Decimal(18, 2), Number(price));
                setClauses.push('Price = @Price');
            }
            if (isActive !== undefined) {
                request.input('IsActive', sql.Bit, Boolean(isActive));
                setClauses.push('IsActive = @IsActive');
            }
            if (!setClauses.length) return res.json({ success: false, message: 'Nothing to update' });
            const setSql = setClauses.join(', ');
            await request.query(`
                IF OBJECT_ID('dbo.DeliveryRates','U') IS NULL
                BEGIN
                    SELECT CAST(0 AS BIT) AS success, 'DeliveryRates table missing' AS message;
                    RETURN;
                END
                UPDATE dbo.DeliveryRates SET ${setSql} WHERE RateID = @RateID;
                SELECT CAST(1 AS BIT) AS success;
            `);
            res.json({ success: true });
        } catch (err) {
            console.error('Error updating inventory delivery rate:', err);
            res.json({ success: false, message: 'Failed to update delivery rate' });
        }
    });

    // Admin Reviews route
    router.get('/Employee/Admin/Reviews', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    pr.ReviewID,
                    pr.ProductID,
                    pr.CustomerID,
                    c.FullName AS CustomerName,
                    c.Email AS CustomerEmail,
                    p.Name AS ProductName,
                    pr.Rating,
                    pr.Comment,
                    pr.HelpfulCount,
                    pr.CreatedAt,
                    pr.UpdatedAt,
                    pr.IsActive
                FROM ProductReviews pr
                INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
                INNER JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `);
            const reviews = result.recordset;
            res.render('Employee/Admin/AdminReviews', { user: req.session.user, reviews: reviews });
        } catch (err) {
            console.error('Error fetching reviews:', err);
            req.flash('error', 'Could not fetch reviews data.');
            res.render('Employee/Admin/AdminReviews', { user: req.session.user, reviews: [] });
        }
    });

    // Inventory Manager Reviews route
    router.get('/Employee/Inventory/InvManagerReviews', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    pr.ReviewID,
                    pr.ProductID,
                    pr.CustomerID,
                    c.FullName AS CustomerName,
                    c.Email AS CustomerEmail,
                    p.Name AS ProductName,
                    pr.Rating,
                    pr.Comment,
                    pr.HelpfulCount,
                    pr.CreatedAt,
                    pr.UpdatedAt,
                    pr.IsActive
                FROM ProductReviews pr
                INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
                INNER JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `);
            const reviews = result.recordset;
            res.render('Employee/Inventory/InvManagerReviews', { user: req.session.user, reviews: reviews });
        } catch (err) {
            console.error('Error fetching reviews:', err);
            req.flash('error', 'Could not fetch reviews data.');
            res.render('Employee/Inventory/InvManagerReviews', { user: req.session.user, reviews: [] });
        }
    });

    // Transaction Manager: Reviews page
    router.get('/Employee/Transaction/TransacReviews', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('reviews'), async (req, res) => {
        try {
            await pool.connect();
            const reviews = (await pool.request().query(`
                SELECT pr.ReviewID, pr.CustomerID, c.FullName AS CustomerName, pr.ProductID, p.Name AS ProductName,
                       pr.Rating, pr.Comment, pr.CreatedAt, pr.IsActive
                FROM ProductReviews pr
                JOIN Customers c ON pr.CustomerID = c.CustomerID
                JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `)).recordset;
            res.render('Employee/Transaction/TransacReviews', { user: req.session.user, reviews });
        } catch (err) {
            console.error('TransacReviews load failed:', err);
            res.render('Employee/Transaction/TransacReviews', { user: req.session.user, reviews: [] });
        }
    });

    // Transaction Manager: Reviews APIs
    router.put('/api/transaction/reviews/:reviewId/status', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('reviews'), async (req, res) => {
        try {
            await pool.connect();
            const reviewId = parseInt(req.params.reviewId);
            const isActive = !!req.body?.isActive;
            await pool.request()
                .input('reviewId', sql.Int, reviewId)
                .input('isActive', sql.Bit, isActive ? 1 : 0)
                .query('UPDATE ProductReviews SET IsActive=@isActive WHERE ReviewID=@reviewId');
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to update review status.' });
        }
    });
    router.delete('/api/transaction/reviews/:reviewId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('reviews'), async (req, res) => {
        try {
            await pool.connect();
            const reviewId = parseInt(req.params.reviewId);
            await pool.request().input('reviewId', sql.Int, reviewId).query('DELETE FROM ProductReviews WHERE ReviewID=@reviewId');
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, message: 'Failed to delete review.' });
        }
    });

    // Transaction Manager: Chat Support page
    router.get('/Employee/Transaction/TransacChatSupport', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('chat'), async (req, res) => {
        try {
            await pool.connect();
            const threads = (await pool.request().query(`
                SELECT c.CustomerID, c.FullName, c.Email,
                       (SELECT TOP 1 MessageText FROM SupportMessages WHERE CustomerID=c.CustomerID ORDER BY CreatedAt DESC) AS LastMessageText,
                       0 AS UnreadCount
                FROM Customers c
                ORDER BY c.FullName
            `)).recordset;
            res.render('Employee/Transaction/TransacChatSupport', { user: req.session.user, threads, selectedThread: null, messages: [] });
        } catch (err) {
            res.render('Employee/Transaction/TransacChatSupport', { user: req.session.user, threads: [], selectedThread: null, messages: [] });
        }
    });

    // API endpoint to get all reviews for admin/inventory management
    router.get('/api/admin/reviews', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    pr.ReviewID,
                    pr.ProductID,
                    pr.CustomerID,
                    c.FullName AS CustomerName,
                    c.Email AS CustomerEmail,
                    p.Name AS ProductName,
                    pr.Rating,
                    pr.Comment,
                    pr.HelpfulCount,
                    pr.CreatedAt,
                    pr.UpdatedAt,
                    pr.IsActive
                FROM ProductReviews pr
                INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
                INNER JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `);
            res.json({ success: true, reviews: result.recordset });
        } catch (err) {
            console.error('Error fetching reviews:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch reviews.' });
        }
    });

    // API endpoint to get all reviews for inventory management
    router.get('/api/inventory/reviews', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    pr.ReviewID,
                    pr.ProductID,
                    pr.CustomerID,
                    c.FullName AS CustomerName,
                    c.Email AS CustomerEmail,
                    p.Name AS ProductName,
                    pr.Rating,
                    pr.Comment,
                    pr.HelpfulCount,
                    pr.CreatedAt,
                    pr.UpdatedAt,
                    pr.IsActive
                FROM ProductReviews pr
                INNER JOIN Customers c ON pr.CustomerID = c.CustomerID
                INNER JOIN Products p ON pr.ProductID = p.ProductID
                ORDER BY pr.CreatedAt DESC
            `);
            res.json({ success: true, reviews: result.recordset });
        } catch (err) {
            console.error('Error fetching reviews:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch reviews.' });
        }
    });

    // API endpoint to update review status (approve/reject)
    router.put('/api/admin/reviews/:reviewId/status', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const { reviewId } = req.params;
            const { isActive } = req.body;
            
            await pool.connect();
            await pool.request()
                .input('reviewId', sql.Int, reviewId)
                .input('isActive', sql.Bit, isActive)
                .query('UPDATE ProductReviews SET IsActive = @isActive WHERE ReviewID = @reviewId');
            
            res.json({ success: true, message: 'Review status updated successfully' });
        } catch (err) {
            console.error('Error updating review status:', err);
            res.status(500).json({ success: false, message: 'Failed to update review status.' });
        }
    });

    // API endpoint to delete a review
    router.delete('/api/admin/reviews/:reviewId', isAuthenticated, hasRole('Admin'), async (req, res) => {
        try {
            const { reviewId } = req.params;
            
            await pool.connect();
            await pool.request()
                .input('reviewId', sql.Int, reviewId)
                .query('DELETE FROM ProductReviews WHERE ReviewID = @reviewId');
            
            res.json({ success: true, message: 'Review deleted successfully' });
        } catch (err) {
            console.error('Error deleting review:', err);
            res.status(500).json({ success: false, message: 'Failed to delete review.' });
        }
    });

    // API endpoint to update review status for inventory manager (approve/reject)
    router.put('/api/inventory/reviews/:reviewId/status', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            const { reviewId } = req.params;
            const { isActive } = req.body;
            
            await pool.connect();
            await pool.request()
                .input('reviewId', sql.Int, reviewId)
                .input('isActive', sql.Bit, isActive)
                .query('UPDATE ProductReviews SET IsActive = @isActive WHERE ReviewID = @reviewId');
            
            res.json({ success: true, message: 'Review status updated successfully' });
        } catch (err) {
            console.error('Error updating review status:', err);
            res.status(500).json({ success: false, message: 'Failed to update review status.' });
        }
    });

    // API endpoint to delete a review for inventory manager
    router.delete('/api/inventory/reviews/:reviewId', isAuthenticated, hasRole('InventoryManager'), async (req, res) => {
        try {
            const { reviewId } = req.params;
            
            await pool.connect();
            await pool.request()
                .input('reviewId', sql.Int, reviewId)
                .query('DELETE FROM ProductReviews WHERE ReviewID = @reviewId');
            
            res.json({ success: true, message: 'Review deleted successfully' });
        } catch (err) {
            console.error('Error deleting review:', err);
            res.status(500).json({ success: false, message: 'Failed to delete review.' });
        }
    });

    // Transaction Manager dashboard
    router.get('/Employee/TransactionManager', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            res.render('Employee/Transaction/TransactionManager', { user: req.session.user });
        } catch (err) {
            console.error('Error rendering TransactionManager:', err);
            res.render('Employee/Transaction/TransactionManager', { user: req.session.user, error: 'Failed to load dashboard.' });
        }
    });

    // Transaction Manager: Orders pages (Pending/Processing/Shipping/Delivery/Receive/Cancelled/Completed)
    router.get('/Employee/Transaction/OrdersPending', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Pending'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacOrdersPending', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Pending orders:', err);
            res.render('Employee/Transaction/TransacOrdersPending', { user: req.session.user, orders: [], error: 'Failed to load pending orders.' });
        }
    });

    // Transaction Manager: Pending -> Proceed/Cancel
    router.post('/Employee/Transaction/OrdersPending/Proceed/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Processing' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    router.post('/Employee/Transaction/OrdersPending/Cancel/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    router.get('/Employee/Transaction/OrdersProcessing', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Processing'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacOrdersProcessing', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Processing orders:', err);
            res.render('Employee/Transaction/TransacOrdersProcessing', { user: req.session.user, orders: [], error: 'Failed to load processing orders.' });
        }
    });

    // Transaction Manager: Processing -> Proceed/Cancel
    router.post('/Employee/Transaction/OrdersProcessing/Proceed/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Shipping' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    router.post('/Employee/Transaction/OrdersProcessing/Cancel/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    router.get('/Employee/Transaction/OrdersShipping', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Shipping'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacOrdersShipping', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Shipping orders:', err);
            res.render('Employee/Transaction/TransacOrdersShipping', { user: req.session.user, orders: [], error: 'Failed to load shipping orders.' });
        }
    });

    // Transaction Manager: Shipping -> Proceed/Cancel
    router.post('/Employee/Transaction/OrdersShipping/Proceed/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Delivery' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    router.post('/Employee/Transaction/OrdersShipping/Cancel/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    router.get('/Employee/Transaction/OrdersDelivery', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Delivery'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacOrdersDelivery', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Delivery orders:', err);
            res.render('Employee/Transaction/TransacOrdersDelivery', { user: req.session.user, orders: [], error: 'Failed to load delivery orders.' });
        }
    });

    // Transaction Manager: Delivery -> Proceed/Cancel
    router.post('/Employee/Transaction/OrdersDelivery/Proceed/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Receive' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to update order status.' });
        }
    });
    router.post('/Employee/Transaction/OrdersDelivery/Cancel/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    router.get('/Employee/Transaction/OrdersReceive', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Receive'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacOrdersReceive', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Receive orders:', err);
            res.render('Employee/Transaction/TransacOrdersReceive', { user: req.session.user, orders: [], error: 'Failed to load receive orders.' });
        }
    });

    // Transaction Manager: Receive -> Cancel
    router.post('/Employee/Transaction/OrdersReceive/Cancel/:orderId', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('transactions'), async (req, res) => {
        try {
            await pool.connect();
            const orderId = parseInt(req.params.orderId);
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
            res.json({ success: true });
        } catch (err) {
            res.json({ success: false, message: 'Failed to cancel order.' });
        }
    });

    router.get('/Employee/Transaction/CancelledOrders', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Cancelled'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacCancelledOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Cancelled orders:', err);
            res.render('Employee/Transaction/TransacCancelledOrders', { user: req.session.user, orders: [], error: 'Failed to load cancelled orders.' });
        }
    });

    router.get('/Employee/Transaction/CompletedOrders', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const ordersResult = await pool.request().query(`
                SELECT o.OrderID, o.OrderDate,
                       FORMAT(o.OrderDate, 'MMM dd, yyyy hh:mm tt') AS FormattedOrderDate,
                       o.Status, o.TotalAmount, o.PaymentMethod, o.Currency, o.PaymentDate,
                       o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName,
                       c.FullName AS CustomerName, c.Email AS CustomerEmail, c.PhoneNumber AS CustomerPhone,
                       a.Label AS AddressLabel, a.HouseNumber, a.Street, a.Barangay, a.City, a.Province, a.Region, a.PostalCode, a.Country
                FROM Orders o
                JOIN Customers c ON o.CustomerID = c.CustomerID
                LEFT JOIN CustomerAddresses a ON o.ShippingAddressID = a.AddressID
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR(10))
                WHERE o.Status = 'Completed'
                ORDER BY o.OrderDate ASC
            `);
            const orders = ordersResult.recordset;
            for (let order of orders) {
                const itemsResult = await pool.request()
                    .input('orderId', sql.Int, order.OrderID)
                    .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID = @orderId`);
                order.items = itemsResult.recordset;
            }
            res.render('Employee/Transaction/TransacCompletedOrders', { user: req.session.user, orders });
        } catch (err) {
            console.error('Error fetching Transaction Completed orders:', err);
            res.render('Employee/Transaction/TransacCompletedOrders', { user: req.session.user, orders: [], error: 'Failed to load completed orders.' });
        }
    });

    // TransactionManager Dashboard APIs (lightweight JSON to power UI)
    router.get('/api/transaction/dashboard/products-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`SELECT COUNT(*) AS Cnt FROM Products`);
            res.json({ success: true, count: result.recordset[0]?.Cnt || 0 });
        } catch (err) {
            res.json({ success: false, count: 0 });
        }
    });
    router.get('/api/transaction/dashboard/materials-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`IF OBJECT_ID('RawMaterials','U') IS NULL SELECT 0 AS Cnt ELSE SELECT COUNT(*) AS Cnt FROM RawMaterials`);
            res.json({ success: true, count: result.recordset[0]?.Cnt || 0 });
        } catch (err) {
            res.json({ success: false, count: 0 });
        }
    });
    router.get('/api/transaction/dashboard/alerts-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const safetyRes = await pool.request().query(`IF OBJECT_ID('Settings','U') IS NULL SELECT 10 AS SafetyStock ELSE SELECT TOP 1 TRY_CAST(Value AS INT) AS SafetyStock FROM Settings WHERE [Key] = 'SafetyStock' ORDER BY UpdatedAt DESC`);
            const safety = safetyRes.recordset[0]?.SafetyStock || 10;
            const prodRes = await pool.request().query(`SELECT COUNT(*) AS Cnt FROM Products WHERE ISNULL(StockQuantity,0) <= ${safety}`);
            const matRes = await pool.request().query(`IF OBJECT_ID('RawMaterials','U') IS NULL SELECT 0 AS Cnt ELSE SELECT COUNT(*) AS Cnt FROM RawMaterials WHERE ISNULL(QuantityAvailable,0) <= ${safety}`);
            res.json({ success: true, count: (prodRes.recordset[0]?.Cnt || 0) + (matRes.recordset[0]?.Cnt || 0) });
        } catch (err) {
            res.json({ success: false, count: 0 });
        }
    });
    router.get('/api/transaction/dashboard/logs-count', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const resLogs = await pool.request().query(`IF OBJECT_ID('ActivityLogs','U') IS NULL SELECT 0 AS Cnt ELSE SELECT COUNT(*) AS Cnt FROM ActivityLogs WHERE Timestamp >= DATEADD(DAY,-1,GETDATE())`);
            res.json({ success: true, count: resLogs.recordset[0]?.Cnt || 0 });
        } catch (err) {
            res.json({ success: false, count: 0 });
        }
    });

    // Transaction Manager: Logs page and data
    router.get('/Employee/Transaction/TransacLogs', isAuthenticated, hasRole('TransactionManager'), requireSectionAccess('logs'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            const logs = result.recordset;
            res.render('Employee/Transaction/TransacLogs', { user: req.session.user, logs });
        } catch (err) {
            res.render('Employee/Transaction/TransacLogs', { user: req.session.user, logs: [] });
        }
    });
    router.get('/Employee/Transaction/TransacLogs/Data', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    al.LogID,
                    al.UserID,
                    u.FullName,
                    r.RoleName,
                    al.Action,
                    al.TableAffected,
                    al.RecordID,
                    al.Description,
                    al.OldValues,
                    al.NewValues,
                    al.Timestamp
                FROM ActivityLogs al
                JOIN Users u ON al.UserID = u.UserID
                JOIN Roles r ON u.RoleID = r.RoleID
                ORDER BY al.Timestamp DESC
            `);
            res.json({ success: true, logs: result.recordset });
        } catch (err) {
            res.json({ success: false, message: 'Failed to load logs.' });
        }
    });

    // TransactionManager: Alerts data
    router.get('/Employee/Transaction/TransacAlerts/Data', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const safetyRes = await pool.request().query(`IF OBJECT_ID('Settings','U') IS NULL SELECT 10 AS SafetyStock ELSE SELECT TOP 1 TRY_CAST(Value AS INT) AS SafetyStock FROM Settings WHERE [Key] = 'SafetyStock' ORDER BY UpdatedAt DESC`);
            const safety = safetyRes.recordset[0]?.SafetyStock || 10;
            const products = (await pool.request().query(`SELECT ProductID, Name, ISNULL(StockQuantity,0) AS StockQuantity FROM Products WHERE ISNULL(StockQuantity,0) <= ${safety}`)).recordset;
            const rawMaterials = (await pool.request().query(`IF OBJECT_ID('RawMaterials','U') IS NULL SELECT CAST(NULL AS INT) AS MaterialID, CAST(NULL AS NVARCHAR(255)) AS Name, CAST(NULL AS INT) AS QuantityAvailable, CAST(NULL AS NVARCHAR(50)) AS Unit WHERE 1=0 ELSE SELECT MaterialID, Name, ISNULL(QuantityAvailable,0) AS QuantityAvailable, Unit FROM RawMaterials WHERE ISNULL(QuantityAvailable,0) <= ${safety}`)).recordset;
            res.json({ success: true, products, rawMaterials });
        } catch (err) {
            res.json({ success: true, products: [], rawMaterials: [] });
        }
    });

    // TransactionManager: Recent logs data
    router.get('/Employee/Transaction/TransacLogs/Data', isAuthenticated, hasRole('TransactionManager'), async (req, res) => {
        try {
            await pool.connect();
            const logs = (await pool.request().query(`IF OBJECT_ID('ActivityLogs','U') IS NULL SELECT TOP 0 1 AS Dummy WHERE 1=0 ELSE SELECT TOP 20 Action, TableAffected, FullName, RoleName, Timestamp FROM ActivityLogs ORDER BY Timestamp DESC`)).recordset;
            res.json({ success: true, logs });
        } catch (err) {
            res.json({ success: true, logs: [] });
        }
    });

    // --- User Manager CMS API Endpoints ---
    
    // GET: Fetch about us content for User Manager
    router.get('/api/user-manager/about', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    StoryTitle, StorySubtitle, StoryDescription, ProjectsCount, ClientsCount, StoryImageUrl,
                    MissionTitle, MissionDescription, Feature1, Feature2, Feature3, MissionImageUrl,
                    ValuesTitle, Value1Title, Value1Description, Value2Title, Value2Description,
                    Value3Title, Value3Description, Value4Title, Value4Description,
                    PhilosophyTitle, PhilosophySubtitle, PhilosophyDescription,
                    Typo1Title, Typo1Description, Typo2Title, Typo2Description,
                    Typo3Title, Typo3Description, Layout, CreatedAt, UpdatedAt
                FROM AboutUsContent
                ORDER BY UpdatedAt DESC
            `);
            
            if (result.recordset.length > 0) {
                const content = result.recordset[0];
                res.json({
                    StoryTitle: content.StoryTitle,
                    StorySubtitle: content.StorySubtitle,
                    StoryDescription: content.StoryDescription,
                    ProjectsCount: content.ProjectsCount,
                    ClientsCount: content.ClientsCount,
                    StoryImageUrl: content.StoryImageUrl,
                    MissionTitle: content.MissionTitle,
                    MissionDescription: content.MissionDescription,
                    Feature1: content.Feature1,
                    Feature2: content.Feature2,
                    Feature3: content.Feature3,
                    MissionImageUrl: content.MissionImageUrl,
                    ValuesTitle: content.ValuesTitle,
                    Value1Title: content.Value1Title,
                    Value1Description: content.Value1Description,
                    Value2Title: content.Value2Title,
                    Value2Description: content.Value2Description,
                    Value3Title: content.Value3Title,
                    Value3Description: content.Value3Description,
                    Value4Title: content.Value4Title,
                    Value4Description: content.Value4Description,
                    PhilosophyTitle: content.PhilosophyTitle,
                    PhilosophySubtitle: content.PhilosophySubtitle,
                    PhilosophyDescription: content.PhilosophyDescription,
                    Typo1Title: content.Typo1Title,
                    Typo1Description: content.Typo1Description,
                    Typo2Title: content.Typo2Title,
                    Typo2Description: content.Typo2Description,
                    Typo3Title: content.Typo3Title,
                    Typo3Description: content.Typo3Description,
                    Layout: content.Layout || 'default',
                    createdAt: content.CreatedAt,
                    updatedAt: content.UpdatedAt
                });
            } else {
                // Return default values if no record exists
                res.json({
                    StoryTitle: 'Our Story',
                    StorySubtitle: 'Crafting Excellence Since 2000',
                    StoryDescription: 'What began as a small workshop has grown into a leading provider of premium office furniture solutions...',
                    ProjectsCount: '2000+',
                    ClientsCount: '500+',
                    StoryImageUrl: null,
                    MissionTitle: 'Our Mission',
                    MissionDescription: 'We strive to transform workspaces into inspiring environments...',
                    Feature1: 'Premium Materials',
                    Feature2: 'Ergonomic Design',
                    Feature3: 'Sustainable Practices',
                    MissionImageUrl: null,
                    ValuesTitle: 'Our Values',
                    Value1Title: 'Innovation',
                    Value1Description: 'Pushing boundaries in design and functionality',
                    Value2Title: 'Quality',
                    Value2Description: 'Uncompromising commitment to excellence',
                    Value3Title: 'Service',
                    Value3Description: 'Dedicated to exceeding expectations',
                    Value4Title: 'Sustainability',
                    Value4Description: 'Committed to environmental responsibility',
                    PhilosophyTitle: 'Design Philosophy',
                    PhilosophySubtitle: 'Every element of our brand reflects our commitment to clean, modern design',
                    PhilosophyDescription: 'Our design language embraces simplicity and clarity...',
                    Typo1Title: 'Clean & Modern',
                    Typo1Description: 'Sans-serif fonts that provide excellent readability',
                    Typo2Title: 'Consistent Hierarchy',
                    Typo2Description: 'Well-defined text sizes and weights',
                    Typo3Title: 'Accessible Design',
                    Typo3Description: 'High contrast ratios and legible font sizes',
                    Layout: 'default',
                    createdAt: null,
                    updatedAt: null
                });
            }
        } catch (err) {
            console.error('Error fetching about us content:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch about us content.', error: err.message });
        }
    });

    // POST: Save about us content for User Manager
    router.post('/api/user-manager/about', isAuthenticated, hasRole('UserManager'), upload.fields([
        { name: 'storyImage', maxCount: 1 },
        { name: 'missionImage', maxCount: 1 }
    ]), async (req, res) => {
        try {
            await pool.connect();
            
            // Handle file uploads
            const storyImageUrl = req.files && req.files.storyImage ? `/uploads/${req.files.storyImage[0].filename}` : null;
            const missionImageUrl = req.files && req.files.missionImage ? `/uploads/${req.files.missionImage[0].filename}` : null;
            
            const {
                storyTitle, storySubtitle, storyDescription, projectsCount, clientsCount,
                missionTitle, missionDescription, feature1, feature2, feature3,
                valuesTitle, value1Title, value1Description, value2Title, value2Description,
                value3Title, value3Description, value4Title, value4Description,
                philosophyTitle, philosophySubtitle, philosophyDescription,
                typo1Title, typo1Description, typo2Title, typo2Description,
                typo3Title, typo3Description, layout
            } = req.body;

            // First, try to update existing record
            const updateResult = await pool.request()
                .input('storyTitle', sql.NVarChar, storyTitle)
                .input('storySubtitle', sql.NVarChar, storySubtitle)
                .input('storyDescription', sql.NVarChar, storyDescription)
                .input('projectsCount', sql.NVarChar, projectsCount)
                .input('clientsCount', sql.NVarChar, clientsCount)
                .input('storyImageUrl', sql.NVarChar, storyImageUrl)
                .input('missionTitle', sql.NVarChar, missionTitle)
                .input('missionDescription', sql.NVarChar, missionDescription)
                .input('feature1', sql.NVarChar, feature1)
                .input('feature2', sql.NVarChar, feature2)
                .input('feature3', sql.NVarChar, feature3)
                .input('missionImageUrl', sql.NVarChar, missionImageUrl)
                .input('valuesTitle', sql.NVarChar, valuesTitle)
                .input('value1Title', sql.NVarChar, value1Title)
                .input('value1Description', sql.NVarChar, value1Description)
                .input('value2Title', sql.NVarChar, value2Title)
                .input('value2Description', sql.NVarChar, value2Description)
                .input('value3Title', sql.NVarChar, value3Title)
                .input('value3Description', sql.NVarChar, value3Description)
                .input('value4Title', sql.NVarChar, value4Title)
                .input('value4Description', sql.NVarChar, value4Description)
                .input('philosophyTitle', sql.NVarChar, philosophyTitle)
                .input('philosophySubtitle', sql.NVarChar, philosophySubtitle)
                .input('philosophyDescription', sql.NVarChar, philosophyDescription)
                .input('typo1Title', sql.NVarChar, typo1Title)
                .input('typo1Description', sql.NVarChar, typo1Description)
                .input('typo2Title', sql.NVarChar, typo2Title)
                .input('typo2Description', sql.NVarChar, typo2Description)
                .input('typo3Title', sql.NVarChar, typo3Title)
                .input('typo3Description', sql.NVarChar, typo3Description)
                .input('layout', sql.NVarChar, layout || 'default')
                .query(`
                    UPDATE TOP (1) AboutUsContent SET
                        StoryTitle = @storyTitle,
                        StorySubtitle = @storySubtitle,
                        StoryDescription = @storyDescription,
                        ProjectsCount = @projectsCount,
                        ClientsCount = @clientsCount,
                        StoryImageUrl = CASE WHEN @storyImageUrl IS NOT NULL THEN @storyImageUrl ELSE StoryImageUrl END,
                        MissionTitle = @missionTitle,
                        MissionDescription = @missionDescription,
                        Feature1 = @feature1,
                        Feature2 = @feature2,
                        Feature3 = @feature3,
                        MissionImageUrl = CASE WHEN @missionImageUrl IS NOT NULL THEN @missionImageUrl ELSE MissionImageUrl END,
                        ValuesTitle = @valuesTitle,
                        Value1Title = @value1Title,
                        Value1Description = @value1Description,
                        Value2Title = @value2Title,
                        Value2Description = @value2Description,
                        Value3Title = @value3Title,
                        Value3Description = @value3Description,
                        Value4Title = @value4Title,
                        Value4Description = @value4Description,
                        PhilosophyTitle = @philosophyTitle,
                        PhilosophySubtitle = @philosophySubtitle,
                        PhilosophyDescription = @philosophyDescription,
                        Typo1Title = @typo1Title,
                        Typo1Description = @typo1Description,
                        Typo2Title = @typo2Title,
                        Typo2Description = @typo2Description,
                        Typo3Title = @typo3Title,
                        Typo3Description = @typo3Description,
                        Layout = @layout,
                        UpdatedAt = GETDATE()
                    WHERE ID = (SELECT TOP 1 ID FROM AboutUsContent ORDER BY UpdatedAt DESC)
                `);

            // If no rows were updated, insert a new record
            if (updateResult.rowsAffected[0] === 0) {
                await pool.request()
                    .input('storyTitle', sql.NVarChar, storyTitle)
                    .input('storySubtitle', sql.NVarChar, storySubtitle)
                    .input('storyDescription', sql.NVarChar, storyDescription)
                    .input('projectsCount', sql.NVarChar, projectsCount)
                    .input('clientsCount', sql.NVarChar, clientsCount)
                    .input('storyImageUrl', sql.NVarChar, storyImageUrl)
                    .input('missionTitle', sql.NVarChar, missionTitle)
                    .input('missionDescription', sql.NVarChar, missionDescription)
                    .input('feature1', sql.NVarChar, feature1)
                    .input('feature2', sql.NVarChar, feature2)
                    .input('feature3', sql.NVarChar, feature3)
                    .input('missionImageUrl', sql.NVarChar, missionImageUrl)
                    .input('valuesTitle', sql.NVarChar, valuesTitle)
                    .input('value1Title', sql.NVarChar, value1Title)
                    .input('value1Description', sql.NVarChar, value1Description)
                    .input('value2Title', sql.NVarChar, value2Title)
                    .input('value2Description', sql.NVarChar, value2Description)
                    .input('value3Title', sql.NVarChar, value3Title)
                    .input('value3Description', sql.NVarChar, value3Description)
                    .input('value4Title', sql.NVarChar, value4Title)
                    .input('value4Description', sql.NVarChar, value4Description)
                    .input('philosophyTitle', sql.NVarChar, philosophyTitle)
                    .input('philosophySubtitle', sql.NVarChar, philosophySubtitle)
                    .input('philosophyDescription', sql.NVarChar, philosophyDescription)
                    .input('typo1Title', sql.NVarChar, typo1Title)
                    .input('typo1Description', sql.NVarChar, typo1Description)
                    .input('typo2Title', sql.NVarChar, typo2Title)
                    .input('typo2Description', sql.NVarChar, typo2Description)
                    .input('typo3Title', sql.NVarChar, typo3Title)
                    .input('typo3Description', sql.NVarChar, typo3Description)
                    .input('layout', sql.NVarChar, layout || 'default')
                    .query(`
                        INSERT INTO AboutUsContent (
                            StoryTitle, StorySubtitle, StoryDescription, ProjectsCount, ClientsCount, StoryImageUrl,
                            MissionTitle, MissionDescription, Feature1, Feature2, Feature3, MissionImageUrl,
                            ValuesTitle, Value1Title, Value1Description, Value2Title, Value2Description,
                            Value3Title, Value3Description, Value4Title, Value4Description,
                            PhilosophyTitle, PhilosophySubtitle, PhilosophyDescription,
                            Typo1Title, Typo1Description, Typo2Title, Typo2Description,
                            Typo3Title, Typo3Description, Layout, CreatedAt, UpdatedAt
                        ) VALUES (
                            @storyTitle, @storySubtitle, @storyDescription, @projectsCount, @clientsCount, @storyImageUrl,
                            @missionTitle, @missionDescription, @feature1, @feature2, @feature3, @missionImageUrl,
                            @valuesTitle, @value1Title, @value1Description, @value2Title, @value2Description,
                            @value3Title, @value3Description, @value4Title, @value4Description,
                            @philosophyTitle, @philosophySubtitle, @philosophyDescription,
                            @typo1Title, @typo1Description, @typo2Title, @typo2Description,
                            @typo3Title, @typo3Description, @layout, GETDATE(), GETDATE()
                        )
                    `);
            }

            res.json({ success: true, message: 'About Us content saved successfully!' });
        } catch (err) {
            console.error('Error saving about us content:', err);
            res.status(500).json({ success: false, message: 'Failed to save about us content.', error: err.message });
        }
    });

    // GET: Fetch header offer bar settings for User Manager
    router.get('/api/user-manager/header-offer-bar', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    OfferText, 
                    ButtonText, 
                    StartDate, 
                    EndDate, 
                    Status, 
                    BackgroundColor, 
                    TextColor,
                    CreatedAt,
                    UpdatedAt
                FROM HeaderOfferBar 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                // Format dates for frontend
                settings.startDate = settings.StartDate.toISOString().split('T')[0];
                settings.endDate = settings.EndDate.toISOString().split('T')[0];
                res.json(settings);
            } else {
                // Return default settings if no record exists
                res.json({
                    offerText: 'SPECIAL OFFER Get 25% off premium office furniture collections - Limited time offer ending soon!',
                    buttonText: 'Shop Now',
                    startDate: new Date().toISOString().split('T')[0],
                    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
                    status: 'active',
                    backgroundColor: '#ffc107',
                    textColor: '#ffffff'
                });
            }
        } catch (err) {
            console.error('Error fetching header offer bar settings:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch header offer bar settings.', error: err.message });
        }
    });

    // POST: Save header offer bar settings for User Manager
    router.post('/api/user-manager/header-offer-bar', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const {
                offerText, buttonText, startDate, endDate, status, backgroundColor, textColor
            } = req.body;

            // First, try to update existing record
            const updateResult = await pool.request()
                .input('offerText', sql.NVarChar, offerText)
                .input('buttonText', sql.NVarChar, buttonText)
                .input('startDate', sql.Date, startDate)
                .input('endDate', sql.Date, endDate)
                .input('status', sql.NVarChar, status)
                .input('backgroundColor', sql.NVarChar, backgroundColor)
                .input('textColor', sql.NVarChar, textColor)
                .query(`
                    UPDATE TOP (1) HeaderOfferBar SET
                        OfferText = @offerText,
                        ButtonText = @buttonText,
                        StartDate = @startDate,
                        EndDate = @endDate,
                        Status = @status,
                        BackgroundColor = @backgroundColor,
                        TextColor = @textColor,
                        UpdatedAt = GETDATE()
                    WHERE ID = (SELECT TOP 1 ID FROM HeaderOfferBar ORDER BY UpdatedAt DESC)
                `);

            // If no rows were updated, insert a new record
            if (updateResult.rowsAffected[0] === 0) {
                await pool.request()
                    .input('offerText', sql.NVarChar, offerText)
                    .input('buttonText', sql.NVarChar, buttonText)
                    .input('startDate', sql.Date, startDate)
                    .input('endDate', sql.Date, endDate)
                    .input('status', sql.NVarChar, status)
                    .input('backgroundColor', sql.NVarChar, backgroundColor)
                    .input('textColor', sql.NVarChar, textColor)
                    .query(`
                        INSERT INTO HeaderOfferBar (
                            OfferText, ButtonText, StartDate, EndDate, Status, 
                            BackgroundColor, TextColor, CreatedAt, UpdatedAt
                        ) VALUES (
                            @offerText, @buttonText, @startDate, @endDate, @status,
                            @backgroundColor, @textColor, GETDATE(), GETDATE()
                        )
                    `);
            }

            res.json({ success: true, message: 'Header offer bar settings saved successfully!' });
        } catch (err) {
            console.error('Error saving header offer bar settings:', err);
            res.status(500).json({ success: false, message: 'Failed to save header offer bar settings.', error: err.message });
        }
    });

    // GET: Fetch header banner settings for User Manager
    router.get('/api/user-manager/header-banner', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    ContactBgColor, ContactTextColor, MainBgColor, MainTextColor,
                    NavBgColor, NavTextColor, NavHoverColor, SearchBorderColor, SearchBtnColor,
                    CreatedAt, UpdatedAt
                FROM HeaderBanner 
                ORDER BY ID DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    contactBgColor: settings.ContactBgColor,
                    contactTextColor: settings.ContactTextColor,
                    mainBgColor: settings.MainBgColor,
                    mainTextColor: settings.MainTextColor,
                    navBgColor: settings.NavBgColor,
                    navTextColor: settings.NavTextColor,
                    navHoverColor: settings.NavHoverColor,
                    searchBorderColor: settings.SearchBorderColor,
                    searchBtnColor: settings.SearchBtnColor,
                    createdAt: settings.CreatedAt,
                    updatedAt: settings.UpdatedAt
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    contactBgColor: '#f8f9fa',
                    contactTextColor: '#6c757d',
                    mainBgColor: '#ffffff',
                    mainTextColor: '#333333',
                    navBgColor: '#343a40',
                    navTextColor: '#ffffff',
                    navHoverColor: '#007bff',
                    searchBorderColor: '#ffc107',
                    searchBtnColor: '#ffc107'
                });
            }
        } catch (err) {
            console.error('Error fetching header banner settings:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch header banner settings.', error: err.message });
        }
    });

    // POST: Save header banner settings for User Manager
    router.post('/api/user-manager/header-banner', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const {
                contactBgColor, contactTextColor, mainBgColor, mainTextColor,
                navBgColor, navTextColor, navHoverColor, searchBorderColor, searchBtnColor
            } = req.body;

            // First, try to update existing record
            const updateResult = await pool.request()
                .input('contactBgColor', sql.NVarChar, contactBgColor)
                .input('contactTextColor', sql.NVarChar, contactTextColor)
                .input('mainBgColor', sql.NVarChar, mainBgColor)
                .input('mainTextColor', sql.NVarChar, mainTextColor)
                .input('navBgColor', sql.NVarChar, navBgColor)
                .input('navTextColor', sql.NVarChar, navTextColor)
                .input('navHoverColor', sql.NVarChar, navHoverColor)
                .input('searchBorderColor', sql.NVarChar, searchBorderColor)
                .input('searchBtnColor', sql.NVarChar, searchBtnColor)
                .query(`
                    UPDATE TOP (1) HeaderBanner SET
                        ContactBgColor = @contactBgColor,
                        ContactTextColor = @contactTextColor,
                        MainBgColor = @mainBgColor,
                        MainTextColor = @mainTextColor,
                        NavBgColor = @navBgColor,
                        NavTextColor = @navTextColor,
                        NavHoverColor = @navHoverColor,
                        SearchBorderColor = @searchBorderColor,
                        SearchBtnColor = @searchBtnColor,
                        UpdatedAt = GETDATE()
                    WHERE ID = (SELECT TOP 1 ID FROM HeaderBanner ORDER BY UpdatedAt DESC)
                `);

            // If no rows were updated, insert a new record
            if (updateResult.rowsAffected[0] === 0) {
                await pool.request()
                    .input('contactBgColor', sql.NVarChar, contactBgColor)
                    .input('contactTextColor', sql.NVarChar, contactTextColor)
                    .input('mainBgColor', sql.NVarChar, mainBgColor)
                    .input('mainTextColor', sql.NVarChar, mainTextColor)
                    .input('navBgColor', sql.NVarChar, navBgColor)
                    .input('navTextColor', sql.NVarChar, navTextColor)
                    .input('navHoverColor', sql.NVarChar, navHoverColor)
                    .input('searchBorderColor', sql.NVarChar, searchBorderColor)
                    .input('searchBtnColor', sql.NVarChar, searchBtnColor)
                    .query(`
                        INSERT INTO HeaderBanner (
                            ContactBgColor, ContactTextColor, MainBgColor, MainTextColor,
                            NavBgColor, NavTextColor, NavHoverColor, SearchBorderColor, SearchBtnColor,
                            CreatedAt, UpdatedAt
                        ) VALUES (
                            @contactBgColor, @contactTextColor, @mainBgColor, @mainTextColor,
                            @navBgColor, @navTextColor, @navHoverColor, @searchBorderColor, @searchBtnColor,
                            GETDATE(), GETDATE()
                        )
                    `);
            }

            res.json({ success: true, message: 'Header banner settings saved successfully!' });
        } catch (err) {
            console.error('Error saving header banner settings:', err);
            res.status(500).json({ success: false, message: 'Failed to save header banner settings.', error: err.message });
        }
    });

    // GET: Fetch testimonials design settings for User Manager
    router.get('/api/user-manager/testimonials-design', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT TOP 1 
                    Theme, Layout, PerRow, Animation, BgColor, TextColor, AccentColor, BorderRadius,
                    ShowRating, ShowImage, ShowTitle, TextAlign, CreatedAt, UpdatedAt
                FROM TestimonialsDesign 
                ORDER BY UpdatedAt DESC
            `);
            
            if (result.recordset.length > 0) {
                const settings = result.recordset[0];
                res.json({
                    theme: settings.Theme,
                    layout: settings.Layout,
                    perRow: settings.PerRow,
                    animation: settings.Animation,
                    bgColor: settings.BgColor,
                    textColor: settings.TextColor,
                    accentColor: settings.AccentColor,
                    borderRadius: settings.BorderRadius,
                    showRating: settings.ShowRating,
                    showImage: settings.ShowImage,
                    showTitle: settings.ShowTitle,
                    textAlign: settings.TextAlign,
                    createdAt: settings.CreatedAt,
                    updatedAt: settings.UpdatedAt
                });
            } else {
                // Return default settings if no record exists
                res.json({
                    theme: 'default',
                    layout: 'grid',
                    perRow: '3',
                    animation: 'none',
                    bgColor: '#ffffff',
                    textColor: '#333333',
                    accentColor: '#ffc107',
                    borderRadius: '8',
                    showRating: true,
                    showImage: true,
                    showTitle: true,
                    textAlign: 'left'
                });
            }
        } catch (err) {
            console.error('Error fetching testimonials design settings:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch testimonials design settings.', error: err.message });
        }
    });

    // POST: Save testimonials design settings for User Manager
    router.post('/api/user-manager/testimonials-design', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const {
                theme, layout, perRow, animation, bgColor, textColor, accentColor, borderRadius,
                showRating, showImage, showTitle, textAlign
            } = req.body;

            // First, try to update existing record
            const updateResult = await pool.request()
                .input('theme', sql.NVarChar, theme)
                .input('layout', sql.NVarChar, layout)
                .input('perRow', sql.NVarChar, perRow)
                .input('animation', sql.NVarChar, animation)
                .input('bgColor', sql.NVarChar, bgColor)
                .input('textColor', sql.NVarChar, textColor)
                .input('accentColor', sql.NVarChar, accentColor)
                .input('borderRadius', sql.NVarChar, borderRadius)
                .input('showRating', sql.Bit, showRating)
                .input('showImage', sql.Bit, showImage)
                .input('showTitle', sql.Bit, showTitle)
                .input('textAlign', sql.NVarChar, textAlign)
                .query(`
                    UPDATE TOP (1) TestimonialsDesign SET
                        Theme = @theme,
                        Layout = @layout,
                        PerRow = @perRow,
                        Animation = @animation,
                        BgColor = @bgColor,
                        TextColor = @textColor,
                        AccentColor = @accentColor,
                        BorderRadius = @borderRadius,
                        ShowRating = @showRating,
                        ShowImage = @showImage,
                        ShowTitle = @showTitle,
                        TextAlign = @textAlign,
                        UpdatedAt = GETDATE()
                    WHERE ID = (SELECT TOP 1 ID FROM TestimonialsDesign ORDER BY UpdatedAt DESC)
                `);

            // If no rows were updated, insert a new record
            if (updateResult.rowsAffected[0] === 0) {
                await pool.request()
                    .input('theme', sql.NVarChar, theme)
                    .input('layout', sql.NVarChar, layout)
                    .input('perRow', sql.NVarChar, perRow)
                    .input('animation', sql.NVarChar, animation)
                    .input('bgColor', sql.NVarChar, bgColor)
                    .input('textColor', sql.NVarChar, textColor)
                    .input('accentColor', sql.NVarChar, accentColor)
                    .input('borderRadius', sql.NVarChar, borderRadius)
                    .input('showRating', sql.Bit, showRating)
                    .input('showImage', sql.Bit, showImage)
                    .input('showTitle', sql.Bit, showTitle)
                    .input('textAlign', sql.NVarChar, textAlign)
                    .query(`
                        INSERT INTO TestimonialsDesign (
                            Theme, Layout, PerRow, Animation, BgColor, TextColor, AccentColor, BorderRadius,
                            ShowRating, ShowImage, ShowTitle, TextAlign, CreatedAt, UpdatedAt
                        ) VALUES (
                            @theme, @layout, @perRow, @animation, @bgColor, @textColor, @accentColor, @borderRadius,
                            @showRating, @showImage, @showTitle, @textAlign, GETDATE(), GETDATE()
                        )
                    `);
            }

            res.json({ success: true, message: 'Testimonials design settings saved successfully!' });
        } catch (err) {
            console.error('Error saving testimonials design settings:', err);
            res.status(500).json({ success: false, message: 'Failed to save testimonials design settings.', error: err.message });
        }
    });

    // GET: Fetch gallery images for User Manager
    router.get('/api/user-manager/gallery', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            const result = await pool.request().query(`
                SELECT 
                    ID as id, Title as title, Category as category, Tags as tags, Description as description,
                    MainImageUrl as mainImageUrl, ThumbnailUrls as thumbnailUrls, CreatedAt, UpdatedAt
                FROM Gallery 
                ORDER BY CreatedAt DESC
            `);
            
            const images = result.recordset.map(img => ({
                id: img.id,
                title: img.title,
                category: img.category,
                tags: img.tags ? JSON.parse(img.tags) : [],
                description: img.description,
                mainImageUrl: img.mainImageUrl,
                thumbnailUrls: img.thumbnailUrls ? JSON.parse(img.thumbnailUrls) : [],
                createdAt: img.CreatedAt,
                updatedAt: img.UpdatedAt
            }));
            
            res.json(images);
        } catch (err) {
            console.error('Error fetching gallery images:', err);
            res.status(500).json({ success: false, message: 'Failed to fetch gallery images.', error: err.message });
        }
    });

    // POST: Add gallery image for User Manager
    router.post('/api/user-manager/gallery', isAuthenticated, hasRole('UserManager'), upload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'thumbnails', maxCount: 8 }
    ]), async (req, res) => {
        try {
            await pool.connect();
            
            const { title, category, tags, description } = req.body;
            
            // Handle main image upload
            const mainImageUrl = req.files && req.files.mainImage ? `/uploads/${req.files.mainImage[0].filename}` : null;
            
            // Handle thumbnail uploads
            let thumbnailUrls = [];
            if (req.files && req.files.thumbnails) {
                thumbnailUrls = req.files.thumbnails.map(file => `/uploads/${file.filename}`);
            }
            
            await pool.request()
                .input('title', sql.NVarChar, title)
                .input('category', sql.NVarChar, category)
                .input('tags', sql.NVarChar, JSON.stringify(tags ? tags.split(',').map(tag => tag.trim()) : []))
                .input('description', sql.NVarChar, description)
                .input('mainImageUrl', sql.NVarChar, mainImageUrl)
                .input('thumbnailUrls', sql.NVarChar, JSON.stringify(thumbnailUrls))
                .query(`
                    INSERT INTO Gallery (Title, Category, Tags, Description, MainImageUrl, ThumbnailUrls, CreatedAt, UpdatedAt)
                    VALUES (@title, @category, @tags, @description, @mainImageUrl, @thumbnailUrls, GETDATE(), GETDATE())
                `);

            res.json({ success: true, message: 'Gallery item added successfully!' });
        } catch (err) {
            console.error('Error adding gallery image:', err);
            res.status(500).json({ success: false, message: 'Failed to add gallery image.', error: err.message });
        }
    });

    // PUT: Update gallery image for User Manager
    router.put('/api/user-manager/gallery/:id', isAuthenticated, hasRole('UserManager'), upload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'thumbnails', maxCount: 8 }
    ]), async (req, res) => {
        try {
            await pool.connect();
            
            const { id } = req.params;
            const { title, category, tags, description } = req.body;
            
            // Handle main image upload
            const mainImageUrl = req.files && req.files.mainImage ? `/uploads/${req.files.mainImage[0].filename}` : null;
            
            // Handle thumbnail uploads
            let thumbnailUrls = [];
            if (req.files && req.files.thumbnails) {
                thumbnailUrls = req.files.thumbnails.map(file => `/uploads/${file.filename}`);
            }
            
            await pool.request()
                .input('id', sql.Int, id)
                .input('title', sql.NVarChar, title)
                .input('category', sql.NVarChar, category)
                .input('tags', sql.NVarChar, JSON.stringify(tags ? tags.split(',').map(tag => tag.trim()) : []))
                .input('description', sql.NVarChar, description)
                .input('mainImageUrl', sql.NVarChar, mainImageUrl)
                .input('thumbnailUrls', sql.NVarChar, JSON.stringify(thumbnailUrls))
                .query(`
                    UPDATE Gallery SET
                        Title = @title,
                        Category = @category,
                        Tags = @tags,
                        Description = @description,
                        MainImageUrl = CASE WHEN @mainImageUrl IS NOT NULL THEN @mainImageUrl ELSE MainImageUrl END,
                        ThumbnailUrls = CASE WHEN @thumbnailUrls IS NOT NULL THEN @thumbnailUrls ELSE ThumbnailUrls END,
                        UpdatedAt = GETDATE()
                    WHERE ID = @id
                `);

            res.json({ success: true, message: 'Gallery item updated successfully!' });
        } catch (err) {
            console.error('Error updating gallery image:', err);
            res.status(500).json({ success: false, message: 'Failed to update gallery image.', error: err.message });
        }
    });

    // DELETE: Delete gallery image for User Manager
    router.delete('/api/user-manager/gallery/:id', isAuthenticated, hasRole('UserManager'), async (req, res) => {
        try {
            await pool.connect();
            
            const { id } = req.params;
            
            await pool.request()
                .input('id', sql.Int, id)
                .query('DELETE FROM Gallery WHERE ID = @id');

            res.json({ success: true, message: 'Gallery item deleted successfully!' });
        } catch (err) {
            console.error('Error deleting gallery image:', err);
            res.status(500).json({ success: false, message: 'Failed to delete gallery image.', error: err.message });
        }
    });

    // --- Contact Form API Endpoints ---
    
    // POST: Submit contact form
    router.post('/api/contact', async (req, res) => {
        try {
            const { name, email, message } = req.body;
            
            // Validate required fields
            if (!name || !email || !message) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'All fields are required.' 
                });
            }
            
            // Email validation regex
            const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
            
            if (!emailRegex.test(email)) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Please enter a valid email address.' 
                });
            }
            
            // Additional email validation - check for common invalid patterns
            if (email.includes('..') || email.startsWith('.') || email.endsWith('.')) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Please enter a valid email address.' 
                });
            }
            
            // Check email domain validity (basic check)
            const domain = email.split('@')[1];
            if (!domain || domain.length < 3 || !domain.includes('.')) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Please enter a valid email address.' 
                });
            }
            
            // Store contact form submission in database
            await pool.connect();
            await pool.request()
                .input('name', sql.NVarChar, name)
                .input('email', sql.NVarChar, email)
                .input('message', sql.NVarChar, message)
                .query(`
                    INSERT INTO ContactSubmissions (Name, Email, Message, CreatedAt, Status)
                    VALUES (@name, @email, @message, GETDATE(), 'new')
                `);
            
            // Send email notification
            // Create transporter (using Gmail SMTP)
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                host: 'smtp.gmail.com',
                port: 587,
                secure: false, // true for 465, false for other ports
                auth: {
                    user: process.env.EMAIL_USER || 'design.xcel01@gmail.com',
                    pass: process.env.EMAIL_PASS || 'your-app-password' // You'll need to set this
                },
                tls: {
                    rejectUnauthorized: false
                }
            });
            
            // Email content
            const mailOptions = {
                from: process.env.EMAIL_USER || 'design.xcel01@gmail.com',
                to: 'design.xcel01@gmail.com',
                subject: `New Contact Form Submission from ${name}`,
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2 style="color: #F0B21B; border-bottom: 2px solid #F0B21B; padding-bottom: 10px;">
                            New Contact Form Submission
                        </h2>
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <p><strong>Name:</strong> ${name}</p>
                            <p><strong>Email:</strong> ${email}</p>
                            <p><strong>Message:</strong></p>
                            <div style="background: white; padding: 15px; border-radius: 4px; border-left: 4px solid #F0B21B;">
                                ${message.replace(/\n/g, '<br>')}
                            </div>
                        </div>
                        <div style="background: #e9ecef; padding: 15px; border-radius: 4px; font-size: 14px; color: #6c757d;">
                            <p><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
                            <p><strong>Source:</strong> Design Excellence Website Contact Form</p>
                        </div>
                    </div>
                `
            };
            
            // Send email
            try {
                await transporter.sendMail(mailOptions);
                console.log('Contact form email sent successfully');
            } catch (emailError) {
                console.error('Error sending email:', emailError);
                // Don't fail the request if email fails, just log it
            }
            
            res.json({ 
                success: true, 
                message: 'Thank you for your message! We will get back to you soon.' 
            });
            
        } catch (err) {
            console.error('Error processing contact form:', err);
            res.status(500).json({ 
                success: false, 
                message: 'Sorry, there was an error sending your message. Please try again later.' 
            });
        }
    });

    // Test email endpoint
    router.get('/api/test-email', async (req, res) => {
        try {
            console.log('Testing email configuration...');
            
            // Create transporter
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                host: 'smtp.gmail.com',
                port: 587,
                secure: false,
                auth: {
                    user: process.env.EMAIL_USER || 'design.xcel01@gmail.com',
                    pass: process.env.EMAIL_PASS || 'your-app-password'
                },
                tls: {
                    rejectUnauthorized: false
                }
            });

            // Test email
            const mailOptions = {
                from: process.env.EMAIL_USER || 'design.xcel01@gmail.com',
                to: 'design.xcel01@gmail.com',
                subject: 'Test Email from Contact Form System',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2 style="color: #F0B21B;">Email Test Successful!</h2>
                        <p>This is a test email to verify that the contact form email system is working correctly.</p>
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <p><strong>Test Time:</strong> ${new Date().toLocaleString()}</p>
                            <p><strong>System:</strong> Design Excellence Contact Form</p>
                        </div>
                        <p>If you receive this email, the contact form email system is working properly!</p>
                    </div>
                `
            };

            await transporter.sendMail(mailOptions);
            console.log('Test email sent successfully');
            
            res.json({ 
                success: true, 
                message: 'Test email sent successfully! Check design.xcel01@gmail.com' 
            });
            
        } catch (err) {
            console.error('Test email failed:', err);
            res.json({ 
                success: false, 
                message: 'Test email failed: ' + err.message,
                error: err.code || 'UNKNOWN_ERROR'
            });
        }
    });

    return router; 
} 