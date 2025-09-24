require('dotenv').config();
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const sql = require('mssql');
const path = require('path');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const bodyParser = require('body-parser');

const app = express();

// --- Stripe webhook route: must come BEFORE express.json() and express.urlencoded() ---
app.post('/api/stripe/webhook', bodyParser.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
        console.error('[STRIPE WEBHOOK] Signature verification failed:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }
    
    console.log('[STRIPE WEBHOOK] Received event type:', event.type);
    
    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const email = session.customer_email;
        let cart = [];
        // Parse cart from metadata
        try {
            if (session.metadata && session.metadata.cart) {
                cart = JSON.parse(session.metadata.cart);
                console.log('[STRIPE WEBHOOK] Successfully parsed cart from metadata:', cart);
            } else {
                console.error('[STRIPE WEBHOOK] No cart metadata found in session:', session.metadata);
            }
        } catch (e) {
            console.error('[STRIPE WEBHOOK] Failed to parse cart metadata:', e);
        }
        // Log received data
        console.log('[STRIPE WEBHOOK] Received checkout.session.completed:', {
            email,
            cart,
            sessionId: session.id,
            amount_total: session.amount_total,
            currency: session.currency
        });
        // Save order to database
        try {
            await pool.connect();
            console.log('[STRIPE WEBHOOK] Database connected successfully');
            // Find customer by email
            if (!email) {
                console.error('[STRIPE WEBHOOK] No customer email provided. Order not saved.');
                return res.status(200).send('No customer email, order not saved');
            }
            console.log('[STRIPE WEBHOOK] Looking up customer with email:', email);
            const customerResult = await pool.request()
                .input('email', sql.NVarChar, email)
                .query('SELECT CustomerID, FullName FROM Customers WHERE Email = @email');
            console.log('[STRIPE WEBHOOK] Customer lookup result:', customerResult.recordset);
            const customer = customerResult.recordset[0];
            if (!customer) {
                console.error('[STRIPE WEBHOOK] Customer not found for email:', email);
                return res.status(200).send('Customer not found, order not saved');
            }
            console.log('[STRIPE WEBHOOK] Found customer:', customer);
            if (!Array.isArray(cart) || cart.length === 0) {
                console.error('[STRIPE WEBHOOK] Cart is empty or malformed. Order not saved.');
                return res.status(200).send('Cart is empty or malformed, order not saved');
            }
            // Get customer's default shipping address
            console.log('[STRIPE WEBHOOK] Looking up customer default address for CustomerID:', customer.CustomerID);
            const addressResult = await pool.request()
                .input('customerId', sql.Int, customer.CustomerID)
                .query('SELECT AddressID FROM CustomerAddresses WHERE CustomerID = @customerId AND IsDefault = 1');
            
            let shippingAddressId = null;
            if (addressResult.recordset.length > 0) {
                shippingAddressId = addressResult.recordset[0].AddressID;
                console.log('[STRIPE WEBHOOK] Found default shipping address ID:', shippingAddressId);
            } else {
                console.log('[STRIPE WEBHOOK] No default shipping address found for customer');
            }
            
            // Insert order
            const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            console.log('[STRIPE WEBHOOK] Calculating total amount:', totalAmount, 'for cart items:', cart);
            
            // Extract delivery information from cart metadata if available
            let deliveryType = 'pickup';
            let deliveryCost = 0;
            let pickupDateToSave = null;
            
            // Check if there's a shipping item in the cart
            const shippingItem = cart.find(item => item.id === 'shipping');
            if (shippingItem) {
                deliveryCost = shippingItem.price;
                deliveryType = shippingItem.name.includes('Pick up') ? 'pickup' : 'rate_1'; // Default to rate_1 for delivery
            }
            
            // Pull delivery info from session metadata if provided
            if (session && session.metadata) {
                if (session.metadata.deliveryType) {
                    deliveryType = session.metadata.deliveryType;
                }
                if (session.metadata.shippingCost) {
                    const parsedCost = Number(session.metadata.shippingCost);
                    if (!isNaN(parsedCost)) {
                        deliveryCost = parsedCost;
                    }
                }
                if (deliveryType === 'pickup' && session.metadata.pickupDate) {
                    const pd = new Date(session.metadata.pickupDate);
                    if (!isNaN(pd.getTime())) {
                        pickupDateToSave = pd;
                    }
                }
            }

            // Get Manila timezone date
            const manilaTime = getManilaTime();
            
            // Determine payment method from Stripe metadata
            const webhookPaymentMethod = (session && session.metadata && session.metadata.paymentMethod) ? session.metadata.paymentMethod : 'E-Wallet';
            // Map UI label to DB allowed values
            const paymentMethodToSave = webhookPaymentMethod === 'Online banking' ? 'Bank Transfer' : webhookPaymentMethod;

            const orderResult = await pool.request()
                .input('customerId', sql.Int, customer.CustomerID)
                .input('status', sql.NVarChar, 'Pending')
                .input('totalAmount', sql.Decimal(10,2), totalAmount)
                .input('paymentMethod', sql.NVarChar, paymentMethodToSave)
                .input('currency', sql.NVarChar, 'PHP')
                .input('orderDate', sql.DateTime, manilaTime)
                .input('paymentDate', sql.DateTime, manilaTime)
                .input('shippingAddressId', sql.Int, shippingAddressId)
                .input('deliveryType', sql.NVarChar, deliveryType)
                .input('deliveryCost', sql.Decimal(10,2), deliveryCost)
                .input('pickupDate', sql.DateTime, pickupDateToSave)
                .query(`INSERT INTO Orders (CustomerID, Status, TotalAmount, PaymentMethod, Currency, OrderDate, PaymentDate, ShippingAddressID, DeliveryType, DeliveryCost, PickupDate)
                        VALUES (@customerId, @status, @totalAmount, @paymentMethod, @currency, @orderDate, @paymentDate, @shippingAddressId, @deliveryType, @deliveryCost, @pickupDate);
                        SELECT SCOPE_IDENTITY() AS OrderID;`);
            const orderId = orderResult.recordset[0].OrderID;
            console.log('[STRIPE WEBHOOK] Order inserted successfully with OrderID:', orderId, 'DeliveryType:', deliveryType, 'DeliveryCost:', deliveryCost);
            // Insert order items (skip shipping items)
            for (const item of cart) {
                // Skip shipping items as they're not real products
                if (item.id === 'shipping') {
                    console.log('[STRIPE WEBHOOK] Skipping shipping item:', item);
                    continue;
                }
                
                console.log('[STRIPE WEBHOOK] Processing order item:', item);
                // Find product by name (or use item.id if available)
                let productResult;
                if (item.id) {
                    console.log('[STRIPE WEBHOOK] Looking up product by ID:', item.id);
                    productResult = await pool.request()
                        .input('id', sql.Int, item.id)
                        .query('SELECT ProductID, Name FROM Products WHERE ProductID = @id');
                } else {
                    console.log('[STRIPE WEBHOOK] Looking up product by name:', item.name);
                    productResult = await pool.request()
                        .input('name', sql.NVarChar, item.name)
                        .query('SELECT ProductID, Name FROM Products WHERE Name = @name');
                }
                console.log('[STRIPE WEBHOOK] Product lookup result:', productResult.recordset);
                const product = productResult.recordset[0];
                if (!product) {
                    console.error('[STRIPE WEBHOOK] Product not found for:', item);
                    continue;
                }
                
                // Check if this item has variant information
                const variationId = item.variationId || null;
                const variationName = item.variationName || null;
                const useOriginalProduct = item.useOriginalProduct || false;
                
                console.log('[STRIPE WEBHOOK] Inserting order item for product:', product.Name, 'with variation:', variationName);
                
                // Use the new stored procedure to insert order item with variant support
                await pool.request()
                    .input('orderId', sql.Int, orderId)
                    .input('productId', sql.Int, product.ProductID)
                    .input('variationId', sql.Int, variationId)
                    .input('quantity', sql.Int, item.quantity)
                    .input('priceAtPurchase', sql.Decimal(10,2), item.price)
                    .execute('sp_InsertOrderItem');
                console.log('[STRIPE WEBHOOK] Order item inserted successfully');
            }
            console.log('[STRIPE WEBHOOK] Order saved successfully for customer:', email, 'OrderID:', orderId);
        } catch (err) {
            console.error('[STRIPE WEBHOOK] Error saving order:', err);
            console.error('[STRIPE WEBHOOK] Error stack:', err.stack);
        }
    }
    res.status(200).send('Webhook received');
});

// --- All other middleware/routes ---
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002', 'http://localhost:5000'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'your_session_secret_key_here',
    resave: false,
    saveUninitialized: false
}));

app.use(flash());

// Force UTF-8 encoding for all HTML responses
app.use((req, res, next) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    next();
});

// Database configuration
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

// Helper function to get Manila timezone date
function getManilaTime() {
    const now = new Date();
    // Get Manila time by adding 8 hours to UTC (Philippines is UTC+8)
    return new Date(now.getTime() + (8 * 60 * 60 * 1000));
}

// Database connection pool
const pool = new sql.ConnectionPool(dbConfig);
const poolConnect = pool.connect()
    .then(() => {
        console.log('Connected to MSSQL database successfully');
    })
    .catch(err => {
        console.error('Database Connection Failed! Bad Config: ', err);
    });

// Middleware to make user available to all views
app.use((req, res, next) => {
    res.locals.user = req.session.user;
    res.locals.error = req.flash('error');
    res.locals.success = req.flash('success');
    next();
});

// Routes
app.get('/', (req, res) => {
    res.redirect('/login');
});

app.get('/login', (req, res) => {
    res.render('EmpLogin/EmpLogin');
});

app.post('/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        await poolConnect;
        
        // Query to get user with role information
        const result = await pool.request()
            .input('email', sql.NVarChar, email)
            .query(`
                SELECT u.*, r.RoleName 
                FROM Users u 
                JOIN Roles r ON u.RoleID = r.RoleID 
                WHERE u.Email = @email AND u.IsActive = 1
            `);

        const user = result.recordset[0];

        if (!user) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/login');
        }

        // In a real application, you should use bcrypt to compare hashed passwords
        // For now, we'll do a direct comparison since the passwords are stored as plain text
        if (password !== user.PasswordHash) {
            req.flash('error', 'Invalid email or password');
            return res.redirect('/login');
        }

        // Store user in session
        req.session.user = {
            id: user.UserID,
            username: user.Username,
            fullName: user.FullName,
            email: user.Email,
            role: user.RoleName
        };

        // Redirect based on role
        switch (user.RoleName) {
            case 'Admin':
                res.redirect('/Employee/AdminIndex');
                break;
            case 'TransactionManager':
                res.redirect('/Employee/TransactionManager');
                break;
            case 'InventoryManager':
                res.redirect('/Employee/InventoryManager');
                break;
            case 'UserManager':
                res.redirect('/Employee/UserManager');
                break;
            case 'OrderSupport':
                res.redirect('/Employee/OrderSupport');
                break;
            default:
                res.redirect('/login');
        }
    } catch (err) {
        console.error('Login error:', err);
        req.flash('error', 'An error occurred during login');
        res.redirect('/login');
    }
});

// Customer login endpoint for frontend
app.post('/api/auth/customer/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        await poolConnect;
        
        // First, check if customer exists (regardless of active status)
        const customerCheckResult = await pool.request()
            .input('email', sql.NVarChar, email)
            .query(`
                SELECT CustomerID, Email, IsActive FROM Customers 
                WHERE Email = @email
            `);

        const customerCheck = customerCheckResult.recordset[0];

        if (!customerCheck) {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid email or password' 
            });
        }

        // Check if customer account is inactive
        if (!customerCheck.IsActive) {
            return res.status(403).json({ 
                success: false, 
                message: 'Your account has been deactivated. Please contact customer support for assistance.',
                code: 'ACCOUNT_INACTIVE'
            });
        }

        // Now get full customer data for active customers
        const result = await pool.request()
            .input('email', sql.NVarChar, email)
            .query(`
                SELECT * FROM Customers 
                WHERE Email = @email AND IsActive = 1
            `);

        const customer = result.recordset[0];

        // Compare password (in real app, use bcrypt)
        const passwordMatch = await bcrypt.compare(password, customer.PasswordHash);
        if (!passwordMatch) {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid email or password' 
            });
        }

        // Create customer session data
        const customerData = {
            id: customer.CustomerID,
            fullName: customer.FullName,
            email: customer.Email,
            phoneNumber: customer.PhoneNumber,
            role: 'Customer',
            type: 'customer'
        };

        // Store in session
        req.session.user = customerData;

        // Return success response for frontend
        res.json({
            success: true,
            message: 'Login successful',
            user: customerData,
            token: 'customer-token-' + customer.CustomerID // Simple token for demo
        });

    } catch (err) {
        console.error('Customer login error:', err);
        res.status(500).json({ 
            success: false, 
            message: 'An error occurred during login' 
        });
    }
});

// Customer registration endpoint
app.post('/api/auth/customer/register', async (req, res) => {
    try {
        const { fullName, email, phoneNumber, password } = req.body;
        if (!fullName || !email || !password) {
            return res.status(400).json({ success: false, message: 'Full name, email, and password are required.' });
        }
        await poolConnect;
        // Check for duplicate email
        const existing = await pool.request()
            .input('email', sql.NVarChar, email)
            .query('SELECT CustomerID FROM Customers WHERE Email = @email');
        if (existing.recordset.length > 0) {
            return res.status(409).json({ success: false, message: 'Email already registered.' });
        }
        // Hash password
        const hash = await bcrypt.hash(password, 10);
        // Insert new customer
        await pool.request()
            .input('fullName', sql.NVarChar, fullName)
            .input('email', sql.NVarChar, email)
            .input('phoneNumber', sql.NVarChar, phoneNumber || null)
            .input('passwordHash', sql.NVarChar, hash)
            .query('INSERT INTO Customers (FullName, Email, PhoneNumber, PasswordHash) VALUES (@fullName, @email, @phoneNumber, @passwordHash)');
        res.json({ success: true, message: 'Registration successful.' });
    } catch (err) {
        console.error('Customer registration error:', err);
        res.status(500).json({ success: false, message: 'An error occurred during registration.' });
    }
});

// --- OTP EMAIL ENDPOINTS ---
const nodemailer = require('nodemailer');
const otpStore = {};

// Helper to generate 6-digit OTP
function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send OTP endpoint
app.post('/api/auth/send-otp', async (req, res) => {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
        return res.status(400).json({ success: false, message: 'Invalid email.' });
    }
    const otp = generateOTP();
    otpStore[email] = { otp, expires: Date.now() + 10 * 60 * 1000 }; // 10 min expiry
    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.OTP_EMAIL_USER,
                pass: process.env.OTP_EMAIL_PASS
            }
        });
        await transporter.sendMail({
            from: process.env.OTP_EMAIL_USER,
            to: email,
            subject: 'Your DesignXcel OTP Code',
            text: `Your OTP code is: ${otp}. It is valid for 10 minutes.`
        });
        res.json({ success: true, message: 'OTP sent to email.' });
    } catch (err) {
        console.error('Error sending OTP email:', err);
        res.status(500).json({ success: false, message: 'Failed to send OTP.' });
    }
});

// Verify OTP endpoint
app.post('/api/auth/verify-otp', (req, res) => {
    const { email, otp } = req.body;
    if (!email || !otp) {
        return res.status(400).json({ success: false, message: 'Email and OTP required.' });
    }
    const record = otpStore[email];
    if (!record || record.otp !== otp) {
        return res.status(400).json({ success: false, message: 'Invalid OTP.' });
    }
    if (Date.now() > record.expires) {
        delete otpStore[email];
        return res.status(400).json({ success: false, message: 'OTP expired.' });
    }
    delete otpStore[email];
    res.json({ success: true, message: 'OTP verified.' });
});

// Customer profile API endpoints
app.get('/api/customer/profile', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        await poolConnect;
        const customerId = req.session.user.id;
        const result = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query('SELECT CustomerID, FullName, Email, PhoneNumber FROM Customers WHERE CustomerID = @customerId');
        const customer = result.recordset[0];
        res.json({ success: true, customer });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch profile', error: err.message });
    }
});

// Get all orders for the currently logged-in customer
app.get('/api/customer/orders', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        await poolConnect;
        const customerId = req.session.user.id;
        const result = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query(`SELECT OrderID, Status, TotalAmount, OrderDate, PaymentMethod FROM Orders WHERE CustomerID = @customerId ORDER BY OrderDate DESC`);
        res.json({ success: true, orders: result.recordset });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch orders', error: err.message });
    }
});

// Cancel an order for the currently logged-in customer
app.put('/api/customer/orders/:orderId/cancel', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        await poolConnect;
        const customerId = req.session.user.id;
        const orderId = parseInt(req.params.orderId);
        // Only allow cancelling if the order belongs to the customer and is not already cancelled
        const orderResult = await pool.request()
            .input('orderId', sql.Int, orderId)
            .input('customerId', sql.Int, customerId)
            .query('SELECT Status FROM Orders WHERE OrderID = @orderId AND CustomerID = @customerId');
        if (!orderResult.recordset.length) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        const order = orderResult.recordset[0];
        if (order.Status === 'Cancelled') {
            return res.json({ success: true, message: 'Order already cancelled.' });
        }
        await pool.request()
            .input('orderId', sql.Int, orderId)
            .query(`UPDATE Orders SET Status = 'Cancelled' WHERE OrderID = @orderId`);
        res.json({ success: true, message: 'Order cancelled successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to cancel order', error: err.message });
    }
});

// Get all orders with items for the currently logged-in customer
app.get('/api/customer/orders-with-items', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        await poolConnect;
        const customerId = req.session.user.id;
        // Get user info
        const customerResult = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query('SELECT CustomerID, FullName, Email, PhoneNumber FROM Customers WHERE CustomerID = @customerId');
        const customer = customerResult.recordset[0];
        // Get default address
        const addressResult = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query('SELECT TOP 1 * FROM CustomerAddresses WHERE CustomerID = @customerId AND IsDefault = 1');
        const address = addressResult.recordset[0] || null;
        // Get all orders with delivery rate information
        const ordersResult = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query(`
                SELECT o.OrderID, o.Status, o.TotalAmount, o.OrderDate, o.PaymentMethod, o.DeliveryType, o.DeliveryCost, o.PickupDate,
                       CASE 
                           WHEN o.DeliveryType = 'pickup' THEN 'Pick up'
                           WHEN o.DeliveryType LIKE 'rate_%' THEN dr.ServiceType
                           ELSE o.DeliveryType
                       END as DeliveryTypeName
                FROM Orders o
                LEFT JOIN DeliveryRates dr ON o.DeliveryType = 'rate_' + CAST(dr.RateID AS NVARCHAR) AND dr.IsActive = 1
                WHERE o.CustomerID = @customerId 
                ORDER BY o.OrderDate DESC
            `);
        const orders = ordersResult.recordset;
        if (!orders.length) return res.json({ success: true, orders: [] });
        // Get all order items for these orders (with product image)
        const orderIds = orders.map(o => o.OrderID);
        if (!orderIds.length) return res.json({ success: true, orders: [] });
        const orderItemsResult = await pool.request()
            .query(`SELECT * FROM vw_OrderItemsWithVariants WHERE OrderID IN (${orderIds.join(',')})`);
        const itemsByOrder = {};
        for (const item of orderItemsResult.recordset) {
            if (!itemsByOrder[item.OrderID]) itemsByOrder[item.OrderID] = [];
            itemsByOrder[item.OrderID].push({
                name: item.DisplayName,
                quantity: item.Quantity,
                price: item.PriceAtPurchase,
                image: item.DisplayImageURL || null
            });
        }
        // Attach items, user, and address to orders
        const ordersWithItems = orders.map(order => ({
            ...order,
            items: itemsByOrder[order.OrderID] || [],
            user: {
                fullName: customer.FullName,
                email: customer.Email,
                phoneNumber: customer.PhoneNumber
            },
            address: address
        }));
        res.json({ success: true, orders: ordersWithItems });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch orders with items', error: err.message });
    }
});

// Cash on Delivery Order Creation
app.post('/api/orders/cash-on-delivery', async (req, res) => {
    try {
        const { items, email, totalAmount, paymentMethod, deliveryType, deliveryCost } = req.body;
        
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, error: 'No items provided' });
        }
        
        if (!email) {
            return res.status(400).json({ success: false, error: 'Customer email is required' });
        }
        
        if (!totalAmount || totalAmount <= 0) {
            return res.status(400).json({ success: false, error: 'Invalid total amount' });
        }
        
        await poolConnect;
        
        // Get customer ID by email
        const customerResult = await pool.request()
            .input('email', sql.NVarChar, email)
            .query('SELECT CustomerID FROM Customers WHERE Email = @email');
        
        if (!customerResult.recordset.length) {
            return res.status(404).json({ success: false, error: 'Customer not found' });
        }
        
        const customerId = customerResult.recordset[0].CustomerID;
        
        // Get default shipping address for the customer
        const addressResult = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query('SELECT TOP 1 AddressID FROM CustomerAddresses WHERE CustomerID = @customerId ORDER BY IsDefault DESC, CreatedAt ASC');
        
        const shippingAddressId = addressResult.recordset.length > 0 ? addressResult.recordset[0].AddressID : null;
        
        // Create Manila time
        const manilaTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Manila"}));
        
        // Insert order with delivery information
        const orderResult = await pool.request()
            .input('customerId', sql.Int, customerId)
            .input('status', sql.NVarChar, 'Pending')
            .input('totalAmount', sql.Decimal(10,2), totalAmount)
            .input('paymentMethod', sql.NVarChar, 'Cash on Delivery')
            .input('currency', sql.NVarChar, 'PHP')
            .input('orderDate', sql.DateTime, manilaTime)
            .input('paymentDate', sql.DateTime, null) // No payment date for COD
            .input('shippingAddressId', sql.Int, shippingAddressId)
            .input('deliveryType', sql.NVarChar, deliveryType || 'pickup')
            .input('deliveryCost', sql.Decimal(10,2), deliveryCost || 0)
            .query(`INSERT INTO Orders (CustomerID, Status, TotalAmount, PaymentMethod, Currency, OrderDate, PaymentDate, ShippingAddressID, DeliveryType, DeliveryCost)
                    VALUES (@customerId, @status, @totalAmount, @paymentMethod, @currency, @orderDate, @paymentDate, @shippingAddressId, @deliveryType, @deliveryCost);
                    SELECT SCOPE_IDENTITY() AS OrderID;`);
        
        const orderId = orderResult.recordset[0].OrderID;
        console.log('[CASH ON DELIVERY] Order created successfully with OrderID:', orderId, 'DeliveryType:', deliveryType, 'DeliveryCost:', deliveryCost);
        
        // Insert order items
        for (const item of items) {
            console.log('[CASH ON DELIVERY] Processing order item:', item);
            
            // Find product by ID or name
            let productResult;
            if (item.productId) {
                console.log('[CASH ON DELIVERY] Looking up product by ID:', item.productId);
                productResult = await pool.request()
                    .input('id', sql.Int, item.productId)
                    .query('SELECT ProductID, Name FROM Products WHERE ProductID = @id');
            } else {
                console.log('[CASH ON DELIVERY] Looking up product by name:', item.name);
                productResult = await pool.request()
                    .input('name', sql.NVarChar, item.name)
                    .query('SELECT ProductID, Name FROM Products WHERE Name = @name');
            }
            
            console.log('[CASH ON DELIVERY] Product lookup result:', productResult.recordset);
            const product = productResult.recordset[0];
            
            if (!product) {
                console.error('[CASH ON DELIVERY] Product not found for:', item);
                continue;
            }
            
            // Check if this item has variant information
            const variationId = item.variationId || null;
            const variationName = item.variationName || null;
            const useOriginalProduct = item.useOriginalProduct || false;
            
            console.log('[CASH ON DELIVERY] Inserting order item for product:', product.Name, 'with variation:', variationName);
            
            // Use the new stored procedure to insert order item with variant support
            await pool.request()
                .input('orderId', sql.Int, orderId)
                .input('productId', sql.Int, product.ProductID)
                .input('variationId', sql.Int, variationId)
                .input('quantity', sql.Int, item.quantity)
                .input('priceAtPurchase', sql.Decimal(10,2), item.price)
                .execute('sp_InsertOrderItem');
            
            console.log('[CASH ON DELIVERY] Order item inserted successfully');
        }
        
        console.log('[CASH ON DELIVERY] Order saved successfully for customer:', email, 'OrderID:', orderId);
        
        res.json({ 
            success: true, 
            orderId: orderId,
            message: 'Cash on Delivery order created successfully',
            totalAmount: totalAmount,
            paymentMethod: 'Cash on Delivery'
        });
        
    } catch (err) {
        console.error('[CASH ON DELIVERY] Error creating order:', err);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to create order', 
            details: err.message 
        });
    }
});
app.put('/api/customer/profile', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const { fullName, email, phoneNumber } = req.body;
        const customerId = req.session.user.id;
        await poolConnect;
        await pool.request()
            .input('customerId', sql.Int, customerId)
            .input('fullName', sql.NVarChar, fullName)
            .input('email', sql.NVarChar, email)
            .input('phoneNumber', sql.NVarChar, phoneNumber)
            .query('UPDATE Customers SET FullName = @fullName, Email = @email, PhoneNumber = @phoneNumber WHERE CustomerID = @customerId');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update profile', error: err.message });
    }
});

// Customer addresses API endpoints
app.get('/api/customer/addresses', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        await poolConnect;
        const customerId = req.session.user.id;
        const result = await pool.request()
            .input('customerId', sql.Int, customerId)
            .query('SELECT * FROM CustomerAddresses WHERE CustomerID = @customerId');
        res.json({ success: true, addresses: result.recordset });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch addresses', error: err.message });
    }
});

app.post('/api/customer/addresses', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const customerId = req.session.user.id;
        const { label, houseNumber, street, barangay, city, province, region, postalCode, country, isDefault } = req.body;
        await poolConnect;
        
        // If setting as default, first set all existing addresses to non-default
        if (isDefault) {
            await pool.request()
                .input('customerId', sql.Int, customerId)
                .query('UPDATE CustomerAddresses SET IsDefault = 0 WHERE CustomerID = @customerId');
        }
        
        await pool.request()
            .input('customerId', sql.Int, customerId)
            .input('label', sql.NVarChar, label)
            .input('houseNumber', sql.NVarChar, houseNumber)
            .input('street', sql.NVarChar, street)
            .input('barangay', sql.NVarChar, barangay)
            .input('city', sql.NVarChar, city)
            .input('province', sql.NVarChar, province)
            .input('region', sql.NVarChar, region)
            .input('postalCode', sql.NVarChar, postalCode)
            .input('country', sql.NVarChar, country || 'Philippines')
            .input('isDefault', sql.Bit, isDefault ? 1 : 0)
            .query(`INSERT INTO CustomerAddresses (CustomerID, Label, HouseNumber, Street, Barangay, City, Province, Region, PostalCode, Country, IsDefault)
                    VALUES (@customerId, @label, @houseNumber, @street, @barangay, @city, @province, @region, @postalCode, @country, @isDefault)`);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to add address', error: err.message });
    }
});

app.put('/api/customer/addresses/:addressId', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const customerId = req.session.user.id;
        const addressId = req.params.addressId;
        const { label, houseNumber, street, barangay, city, province, region, postalCode, country, isDefault } = req.body;
        await poolConnect;
        
        // If setting as default, first set all existing addresses to non-default
        if (isDefault) {
            await pool.request()
                .input('customerId', sql.Int, customerId)
                .query('UPDATE CustomerAddresses SET IsDefault = 0 WHERE CustomerID = @customerId');
        }
        
        await pool.request()
            .input('addressId', sql.Int, addressId)
            .input('customerId', sql.Int, customerId)
            .input('label', sql.NVarChar, label)
            .input('houseNumber', sql.NVarChar, houseNumber)
            .input('street', sql.NVarChar, street)
            .input('barangay', sql.NVarChar, barangay)
            .input('city', sql.NVarChar, city)
            .input('province', sql.NVarChar, province)
            .input('region', sql.NVarChar, region)
            .input('postalCode', sql.NVarChar, postalCode)
            .input('country', sql.NVarChar, country || 'Philippines')
            .input('isDefault', sql.Bit, isDefault ? 1 : 0)
            .query(`UPDATE CustomerAddresses SET Label=@label, HouseNumber=@houseNumber, Street=@street, Barangay=@barangay, City=@city, Province=@province, Region=@region, PostalCode=@postalCode, Country=@country, IsDefault=@isDefault WHERE AddressID=@addressId AND CustomerID=@customerId`);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update address', error: err.message });
    }
});

app.delete('/api/customer/addresses/:addressId', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role !== 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const customerId = req.session.user.id;
        const addressId = req.params.addressId;
        await poolConnect;
        
        // Check if this is the default address
        const checkResult = await pool.request()
            .input('addressId', sql.Int, addressId)
            .input('customerId', sql.Int, customerId)
            .query('SELECT IsDefault FROM CustomerAddresses WHERE AddressID = @addressId AND CustomerID = @customerId');
        
        if (checkResult.recordset.length === 0) {
            return res.status(404).json({ success: false, message: 'Address not found' });
        }
        
        const isDefault = checkResult.recordset[0].IsDefault;
        
        // Delete the address
        await pool.request()
            .input('addressId', sql.Int, addressId)
            .input('customerId', sql.Int, customerId)
            .query('DELETE FROM CustomerAddresses WHERE AddressID = @addressId AND CustomerID = @customerId');
        
        // If this was the default address, set another address as default if available
        if (isDefault) {
            const remainingAddresses = await pool.request()
                .input('customerId', sql.Int, customerId)
                .query('SELECT TOP 1 AddressID FROM CustomerAddresses WHERE CustomerID = @customerId ORDER BY CreatedAt ASC');
            
            if (remainingAddresses.recordset.length > 0) {
                await pool.request()
                    .input('addressId', sql.Int, remainingAddresses.recordset[0].AddressID)
                    .input('customerId', sql.Int, customerId)
                    .query('UPDATE CustomerAddresses SET IsDefault = 1 WHERE AddressID = @addressId AND CustomerID = @customerId');
            }
        }
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete address', error: err.message });
    }
});

// Employee/Admin profile API endpoints
app.get('/api/user/profile', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role === 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        // For demo, just return session user info
        const { id, username, fullName, email, role } = req.session.user;
        res.json({ success: true, user: { id, username, fullName, email, role } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch profile', error: err.message });
    }
});

app.put('/api/user/profile', async (req, res) => {
    try {
        if (!req.session.user || req.session.user.role === 'Customer') {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const { fullName, email } = req.body;
        const userId = req.session.user.id;
        await poolConnect;
        await pool.request()
            .input('userId', sql.Int, userId)
            .input('fullName', sql.NVarChar, fullName)
            .input('email', sql.NVarChar, email)
            .query('UPDATE Users SET FullName = @fullName, Email = @email WHERE UserID = @userId');
        // Update session
        req.session.user.fullName = fullName;
        req.session.user.email = email;
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update profile', error: err.message });
    }
});

// --- Testimonials API ---
const multer = require('multer');
const fs = require('fs');

// Set up multer for image uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = path.join(__dirname, 'public', 'uploads');
        if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath, { recursive: true });
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// GET all testimonials (add rating)
app.get('/api/admin/testimonials', async (req, res) => {
    try {
        await poolConnect;
        const result = await pool.request().query('SELECT * FROM Testimonials ORDER BY createdAt DESC');
        res.json(result.recordset.map(t => ({
            id: t.ID,
            name: t.Name,
            title: t.Title,
            text: t.Text,
            imageUrl: t.ImageUrl,
            rating: t.Rating,
            createdAt: t.CreatedAt
        })));
    } catch (err) {
        console.error('Testimonials GET error:', err);
        res.status(500).json({ error: 'Failed to fetch testimonials.', details: err.message });
    }
});

// POST new testimonial (accept rating)
app.post('/api/admin/testimonials', upload.single('image'), async (req, res) => {
    try {
        const { name, title, text, rating } = req.body;
        let imageUrl = '';
        if (req.file) {
            imageUrl = '/uploads/' + req.file.filename;
        }
        await poolConnect;
        const result = await pool.request()
            .input('Name', sql.NVarChar, name)
            .input('Title', sql.NVarChar, title)
            .input('Text', sql.NVarChar, text)
            .input('ImageUrl', sql.NVarChar, imageUrl)
            .input('Rating', sql.Int, rating)
            .query('INSERT INTO Testimonials (Name, Title, Text, ImageUrl, Rating, CreatedAt) OUTPUT INSERTED.ID VALUES (@Name, @Title, @Text, @ImageUrl, @Rating, GETDATE())');
        res.json({ success: true, id: result.recordset[0].ID });
    } catch (err) {
        console.error('Testimonials POST error:', err);
        res.status(500).json({ error: 'Failed to add testimonial.', details: err.message });
    }
});

// DELETE testimonial
app.delete('/api/admin/testimonials/:id', async (req, res) => {
    try {
        const id = req.params.id;
        await poolConnect;
        // Get image path to delete file
        const imgResult = await pool.request().input('ID', sql.Int, id).query('SELECT ImageUrl FROM Testimonials WHERE ID = @ID');
        if (imgResult.recordset.length && imgResult.recordset[0].ImageUrl) {
            const imgPath = path.join(__dirname, 'public', imgResult.recordset[0].ImageUrl);
            if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
        }
        await pool.request().input('ID', sql.Int, id).query('DELETE FROM Testimonials WHERE ID = @ID');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete testimonial.' });
    }
});

// --- Products API for AdminCMS ---
// Get all products
app.get('/api/admin/products', async (req, res) => {
    try {
        await poolConnect;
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
        `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch products', details: err.message });
    }
});
// Set/unset featured
app.post('/api/admin/products/:id/feature', async (req, res) => {
    try {
        const { isFeatured } = req.body;
        const productId = req.params.id;
        await poolConnect;
        await pool.request()
            .input('isFeatured', sql.Bit, isFeatured ? 1 : 0)
            .input('productId', sql.Int, productId)
            .query('UPDATE Products SET IsFeatured = @isFeatured WHERE ProductID = @productId');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update featured status', details: err.message });
    }
});

// --- Product Discount API Endpoints ---
// Get product discount
app.get('/api/admin/products/:id/discount', async (req, res) => {
    try {
        const productId = req.params.id;
        await poolConnect;
        const result = await pool.request()
            .input('productId', sql.Int, productId)
            .query(`
                SELECT 
                    pd.DiscountID,
                    pd.ProductID,
                    pd.DiscountType,
                    pd.DiscountValue,
                    pd.StartDate,
                    pd.EndDate,
                    pd.IsActive,
                    pd.CreatedAt,
                    pd.UpdatedAt,
                    p.Price as OriginalPrice,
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
                FROM ProductDiscounts pd
                INNER JOIN Products p ON pd.ProductID = p.ProductID
                WHERE pd.ProductID = @productId 
                AND pd.IsActive = 1 
                AND GETDATE() BETWEEN pd.StartDate AND pd.EndDate
            `);
        
        if (result.recordset.length > 0) {
            const discount = result.recordset[0];
            // Create a clean discount object without duplicate fields
            const cleanDiscount = {
                DiscountID: discount.DiscountID,
                ProductID: discount.ProductID,
                DiscountType: discount.DiscountType,
                DiscountValue: discount.DiscountValue,
                StartDate: discount.StartDate ? new Date(discount.StartDate).toISOString() : null,
                EndDate: discount.EndDate ? new Date(discount.EndDate).toISOString() : null,
                IsActive: discount.IsActive,
                CreatedAt: discount.CreatedAt ? new Date(discount.CreatedAt).toISOString() : null,
                UpdatedAt: discount.UpdatedAt ? new Date(discount.UpdatedAt).toISOString() : null,
                OriginalPrice: discount.OriginalPrice,
                DiscountedPrice: discount.DiscountedPrice,
                DiscountAmount: discount.DiscountAmount
            };
            
            res.json({ success: true, discount: cleanDiscount });
        } else {
            res.json({ success: true, discount: null });
        }
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch product discount', details: err.message });
    }
});

// Add/Update product discount
app.post('/api/admin/products/:id/discount', async (req, res) => {
    try {
        const productId = req.params.id;
        const { discountType, discountValue, startDate, endDate } = req.body;
        
        // Validate inputs
        if (!discountType || !discountValue || !startDate || !endDate) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        
        if (discountValue <= 0) {
            return res.status(400).json({ error: 'Discount value must be greater than 0' });
        }
        
        if (discountType === 'percentage' && discountValue > 100) {
            return res.status(400).json({ error: 'Percentage discount cannot exceed 100%' });
        }
        
        if (new Date(startDate) >= new Date(endDate)) {
            return res.status(400).json({ error: 'Start date must be before end date' });
        }
        
        await poolConnect;
        
        // Use stored procedure to add discount
        const result = await pool.request()
            .input('ProductID', sql.Int, productId)
            .input('DiscountType', sql.NVarChar, discountType)
            .input('DiscountValue', sql.Decimal(10,2), discountValue)
            .input('StartDate', sql.DateTime2, new Date(startDate))
            .input('EndDate', sql.DateTime2, new Date(endDate))
            .input('CreatedBy', sql.Int, null) // TODO: Get from session/auth
            .execute('sp_AddProductDiscount');
        
        res.json({ success: true, discountId: result.recordset[0].NewDiscountID });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add product discount', details: err.message });
    }
});

// Remove product discount
app.delete('/api/admin/products/:id/discount', async (req, res) => {
    try {
        const productId = req.params.id;
        await poolConnect;
        
        // Use stored procedure to remove discount
        const result = await pool.request()
            .input('ProductID', sql.Int, productId)
            .execute('sp_RemoveProductDiscount');
        
        res.json({ success: true, rowsAffected: result.recordset[0].RowsAffected });
    } catch (err) {
        res.status(500).json({ error: 'Failed to remove product discount', details: err.message });
    }
});

// --- Product Reviews API Endpoints ---
// Get reviews for a specific product
app.get('/api/products/:productId/reviews', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);
        await poolConnect;
        
        const result = await pool.request()
            .input('productId', sql.Int, productId)
            .execute('GetProductReviews');
        
        res.json({
            success: true,
            reviews: result.recordset
        });
    } catch (err) {
        console.error('Error fetching product reviews:', err);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to fetch reviews', 
            details: err.message 
        });
    }
});

// Add a new review for a product
app.post('/api/products/:productId/reviews', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);
        const { rating, comment, customerId } = req.body;
        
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
        
        await poolConnect;
        
        const result = await pool.request()
            .input('productId', sql.Int, productId)
            .input('customerId', sql.Int, customerId)
            .input('rating', sql.Int, rating)
            .input('comment', sql.NVarChar, comment.trim())
            .execute('AddProductReview');
        
        res.json({
            success: true,
            review: result.recordset[0]
        });
    } catch (err) {
        console.error('Error adding product review:', err);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to add review', 
            details: err.message 
        });
    }
});

// Get review statistics for a product
app.get('/api/products/:productId/reviews/stats', async (req, res) => {
    try {
        const productId = parseInt(req.params.productId);
        await poolConnect;
        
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

// Mount the routes from routes.js
const employeeRoutes = require('./routes')(sql, pool);
const apiRoutes = require('./api-routes')(sql, pool);

app.use('/', apiRoutes);
app.use('/', employeeRoutes);

// Test endpoint to simulate webhook locally (for development only)
app.post('/api/test-webhook', async (req, res) => {
    console.log('[TEST WEBHOOK] Simulating webhook call');
    
    // Simulate the webhook event data
    const mockEvent = {
        type: 'checkout.session.completed',
        data: {
            object: {
                id: 'cs_test_' + Date.now(),
                customer_email: req.body.email || 'andreijumaw@gmail.com',
                metadata: {
                    cart: JSON.stringify(req.body.items || [])
                },
                amount_total: req.body.total || 2000,
                currency: 'php'
            }
        }
    };
    
    console.log('[TEST WEBHOOK] Mock event data:', mockEvent);
    
    // Process the mock event
    if (mockEvent.type === 'checkout.session.completed') {
        const session = mockEvent.data.object;
        const email = session.customer_email;
        let cart = [];
        
        // Parse cart from metadata
        try {
            if (session.metadata && session.metadata.cart) {
                cart = JSON.parse(session.metadata.cart);
                console.log('[TEST WEBHOOK] Successfully parsed cart from metadata:', cart);
            } else {
                console.error('[TEST WEBHOOK] No cart metadata found in session:', session.metadata);
            }
        } catch (e) {
            console.error('[TEST WEBHOOK] Failed to parse cart metadata:', e);
        }
        
        // Log received data
        console.log('[TEST WEBHOOK] Received checkout.session.completed:', {
            email,
            cart,
            sessionId: session.id,
            amount_total: session.amount_total,
            currency: session.currency
        });
        
        // Save order to database
        try {
            await poolConnect;
            console.log('[TEST WEBHOOK] Database connected successfully');
            
            // Find customer by email
            if (!email) {
                console.error('[TEST WEBHOOK] No customer email provided. Order not saved.');
                return res.status(400).json({ error: 'No customer email provided' });
            }
            
            console.log('[TEST WEBHOOK] Looking up customer with email:', email);
            const customerResult = await pool.request()
                .input('email', sql.NVarChar, email)
                .query('SELECT CustomerID, FullName FROM Customers WHERE Email = @email');
            
            console.log('[TEST WEBHOOK] Customer lookup result:', customerResult.recordset);
            
            const customer = customerResult.recordset[0];
            if (!customer) {
                console.error('[TEST WEBHOOK] Customer not found for email:', email);
                return res.status(400).json({ error: 'Customer not found' });
            }
            
            console.log('[TEST WEBHOOK] Found customer:', customer);
            
            if (!Array.isArray(cart) || cart.length === 0) {
                console.error('[TEST WEBHOOK] Cart is empty or malformed. Order not saved.');
                return res.status(400).json({ error: 'Cart is empty or malformed' });
            }
            
            // Get customer's default shipping address
            console.log('[TEST WEBHOOK] Looking up customer default address for CustomerID:', customer.CustomerID);
            const addressResult = await pool.request()
                .input('customerId', sql.Int, customer.CustomerID)
                .query('SELECT AddressID FROM CustomerAddresses WHERE CustomerID = @customerId AND IsDefault = 1');
            
            let shippingAddressId = null;
            if (addressResult.recordset.length > 0) {
                shippingAddressId = addressResult.recordset[0].AddressID;
                console.log('[TEST WEBHOOK] Found default shipping address ID:', shippingAddressId);
            } else {
                console.log('[TEST WEBHOOK] No default shipping address found for customer');
            }
            
            // Insert order
            const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            console.log('[TEST WEBHOOK] Calculating total amount:', totalAmount, 'for cart items:', cart);
            
            // Extract delivery information from cart metadata if available
            let deliveryType = 'pickup';
            let deliveryCost = 0;
            
            // Check if there's a shipping item in the cart
            const shippingItem = cart.find(item => item.id === 'shipping');
            if (shippingItem) {
                deliveryCost = shippingItem.price;
                deliveryType = shippingItem.name.includes('Pick up') ? 'pickup' : 'rate_1'; // Default to rate_1 for delivery
            }
            
            // Get Manila timezone date
            const manilaTime = getManilaTime();
            
            const orderResult = await pool.request()
                .input('customerId', sql.Int, customer.CustomerID)
                .input('status', sql.NVarChar, 'Pending')
                .input('totalAmount', sql.Decimal(10,2), totalAmount)
                .input('paymentMethod', sql.NVarChar, 'E-Wallet')
                .input('currency', sql.NVarChar, 'PHP')
                .input('orderDate', sql.DateTime, manilaTime)
                .input('paymentDate', sql.DateTime, manilaTime)
                .input('shippingAddressId', sql.Int, shippingAddressId)
                .input('deliveryType', sql.NVarChar, deliveryType)
                .input('deliveryCost', sql.Decimal(10,2), deliveryCost)
                .query(`INSERT INTO Orders (CustomerID, Status, TotalAmount, PaymentMethod, Currency, OrderDate, PaymentDate, ShippingAddressID, DeliveryType, DeliveryCost)
                        VALUES (@customerId, @status, @totalAmount, @paymentMethod, @currency, @orderDate, @paymentDate, @shippingAddressId, @deliveryType, @deliveryCost);
                        SELECT SCOPE_IDENTITY() AS OrderID;`);
            
            const orderId = orderResult.recordset[0].OrderID;
            console.log('[TEST WEBHOOK] Order inserted successfully with OrderID:', orderId, 'DeliveryType:', deliveryType, 'DeliveryCost:', deliveryCost);
            
            // Insert order items (skip shipping items)
            for (const item of cart) {
                // Skip shipping items as they're not real products
                if (item.id === 'shipping') {
                    console.log('[TEST WEBHOOK] Skipping shipping item:', item);
                    continue;
                }
                
                console.log('[TEST WEBHOOK] Processing order item:', item);
                
                // Find product by name (or use item.id if available)
                let productResult;
                if (item.id) {
                    console.log('[TEST WEBHOOK] Looking up product by ID:', item.id);
                    productResult = await pool.request()
                        .input('id', sql.Int, item.id)
                        .query('SELECT ProductID, Name FROM Products WHERE ProductID = @id');
                } else {
                    console.log('[TEST WEBHOOK] Looking up product by name:', item.name);
                    productResult = await pool.request()
                        .input('name', sql.NVarChar, item.name)
                        .query('SELECT ProductID, Name FROM Products WHERE Name = @name');
                }
                
                console.log('[TEST WEBHOOK] Product lookup result:', productResult.recordset);
                
                const product = productResult.recordset[0];
                if (!product) {
                    console.error('[TEST WEBHOOK] Product not found for:', item);
                    continue;
                }
                
                // Check if this item has variant information
                const variationId = item.variationId || null;
                const variationName = item.variationName || null;
                const useOriginalProduct = item.useOriginalProduct || false;
                
                console.log('[TEST WEBHOOK] Inserting order item for product:', product.Name, 'with variation:', variationName);
                
                // Use the new stored procedure to insert order item with variant support
                await pool.request()
                    .input('orderId', sql.Int, orderId)
                    .input('productId', sql.Int, product.ProductID)
                    .input('variationId', sql.Int, variationId)
                    .input('quantity', sql.Int, item.quantity)
                    .input('priceAtPurchase', sql.Decimal(10,2), item.price)
                    .execute('sp_InsertOrderItem');
                
                console.log('[TEST WEBHOOK] Order item inserted successfully');
            }
            
            console.log('[TEST WEBHOOK] Order saved successfully for customer:', email, 'OrderID:', orderId);
            res.json({ success: true, orderId, message: 'Order saved successfully' });
            
        } catch (err) {
            console.error('[TEST WEBHOOK] Error saving order:', err);
            console.error('[TEST WEBHOOK] Error stack:', err.stack);
            res.status(500).json({ error: 'Failed to save order', details: err.message });
        }
    }
});

// Stripe Payment Routes
app.post('/api/create-checkout-session', async (req, res) => {
    try {
        console.log('Received checkout session request:', {
            body: req.body,
            items: req.body.items,
            email: req.body.email
        });
        
        const { items, email, paymentMethod, deliveryType, pickupDate, shippingCost } = req.body; // items: [{ name, quantity, price, id }], email: string
        if (!items || !Array.isArray(items) || items.length === 0) {
            console.error('No items provided in request');
            return res.status(400).json({ error: 'No items provided' });
        }
        
        const line_items = items.map(item => ({
            price_data: {
                currency: 'php',
                product_data: {
                    name: item.name,
                },
                unit_amount: Math.round(item.price * 100),
            },
            quantity: item.quantity,
        }));
        
        console.log('Created line items for Stripe:', line_items);
        
        // Build session params
        const sessionParams = {
            payment_method_types: ['card'],
            line_items,
            mode: 'payment',
            success_url: `${req.headers.origin || 'http://localhost:3000'}/order-success`,
            cancel_url: `${req.headers.origin || 'http://localhost:3000'}/payment`,
            metadata: {
                cart: JSON.stringify(items),
                paymentMethod: paymentMethod || 'E-Wallet',
                deliveryType: deliveryType || 'pickup',
                pickupDate: pickupDate || '',
                shippingCost: String(typeof shippingCost === 'number' ? shippingCost : 0)
            },
        };
        
        if (email && typeof email === 'string' && email.includes('@')) {
            sessionParams.customer_email = email;
            console.log('Adding customer email to session:', email);
        } else {
            console.log('No valid email provided, session will not have customer_email');
        }
        
        console.log('Creating Stripe session with params:', sessionParams);
        
        const session = await stripe.checkout.sessions.create(sessionParams);
        console.log('Stripe session created successfully:', session.id);
        
        res.json({ sessionId: session.id });
    } catch (error) {
        console.error('Error creating checkout session:', error);
        res.status(500).json({ error: 'Failed to create checkout session', message: error.message });
    }
});

app.post('/api/confirm-payment', async (req, res) => {
    try {
        const { paymentIntentId } = req.body;
        
        // Retrieve the payment intent to confirm it was successful
        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
        
        if (paymentIntent.status === 'succeeded') {
            // Here you would typically save the order to your database
            res.json({ 
                success: true, 
                message: 'Payment successful',
                paymentIntent: paymentIntent
            });
        } else {
            res.status(400).json({ 
                success: false, 
                message: 'Payment failed',
                status: paymentIntent.status
            });
        }
    } catch (error) {
        console.error('Error confirming payment:', error);
        res.status(500).json({ 
            error: 'Failed to confirm payment',
            message: error.message 
        });
    }
});

// Public: List active delivery rates for checkout
app.get('/api/public/delivery-rates', async (req, res) => {
    try {
        await poolConnect;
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
            return res.json({ success: false, message: rows[0].message, rates: [] });
        }
        res.json({ success: true, rates: rows });
    } catch (err) {
        console.error('Error listing public delivery rates:', err);
        res.status(500).json({ success: false, message: 'Failed to list delivery rates' });
    }
});

// --- Theme Settings API ---
// GET current active theme
app.get('/api/theme/active', async (req, res) => {
    try {
        await poolConnect;
        // Ensure table exists with background image support
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ThemeSettings' and xtype='U')
            CREATE TABLE ThemeSettings (
                ID INT PRIMARY KEY IDENTITY,
                ActiveTheme NVARCHAR(50) NOT NULL DEFAULT 'default',
                BackgroundImage NVARCHAR(500) NULL
            );`);
        
        // Add BackgroundImage column if it doesn't exist
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('ThemeSettings') AND name = 'BackgroundImage')
            ALTER TABLE ThemeSettings ADD BackgroundImage NVARCHAR(500) NULL;`);
        
        // Ensure at least one row exists
        const result = await pool.request().query('SELECT TOP 1 * FROM ThemeSettings');
        let activeTheme = 'default';
        let backgroundImage = null;
        if (result.recordset.length === 0) {
            await pool.request().query(`INSERT INTO ThemeSettings (ActiveTheme, BackgroundImage) VALUES ('default', NULL)`);
        } else {
            activeTheme = result.recordset[0].ActiveTheme;
            backgroundImage = result.recordset[0].BackgroundImage;
        }
        res.json({ activeTheme, backgroundImage });
    } catch (err) {
        console.error('Theme GET error:', err);
        res.status(500).json({ error: 'Failed to fetch theme.', details: err.message });
    }
});

// POST set active theme
app.post('/api/theme/active', async (req, res) => {
    try {
        const { activeTheme, backgroundImage } = req.body;
        if (!activeTheme) return res.status(400).json({ error: 'activeTheme is required.' });
        await poolConnect;
        
        // Ensure table exists with background image support
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ThemeSettings' and xtype='U')
            CREATE TABLE ThemeSettings (
                ID INT PRIMARY KEY IDENTITY,
                ActiveTheme NVARCHAR(50) NOT NULL DEFAULT 'default',
                BackgroundImage NVARCHAR(500) NULL
            );`);
        
        // Add BackgroundImage column if it doesn't exist
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('ThemeSettings') AND name = 'BackgroundImage')
            ALTER TABLE ThemeSettings ADD BackgroundImage NVARCHAR(500) NULL;`);
        
        // Ensure at least one row exists
        const result = await pool.request().query('SELECT TOP 1 * FROM ThemeSettings');
        if (result.recordset.length === 0) {
            await pool.request()
                .input('activeTheme', sql.NVarChar, activeTheme)
                .input('backgroundImage', sql.NVarChar, backgroundImage || null)
                .query(`INSERT INTO ThemeSettings (ActiveTheme, BackgroundImage) VALUES (@activeTheme, @backgroundImage)`);
        } else {
            await pool.request()
                .input('activeTheme', sql.NVarChar, activeTheme)
                .input('backgroundImage', sql.NVarChar, backgroundImage || null)
                .input('id', result.recordset[0].ID)
                .query(`UPDATE ThemeSettings SET ActiveTheme = @activeTheme, BackgroundImage = @backgroundImage WHERE ID = @id`);
        }
        res.json({ success: true, activeTheme, backgroundImage });
    } catch (err) {
        console.error('Theme POST error:', err);
        res.status(500).json({ error: 'Failed to set theme.', details: err.message });
    }
});

// POST upload theme background image
app.post('/api/theme/background-image', upload.single('backgroundImage'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image file uploaded.' });
        }
        
        const imageUrl = '/uploads/' + req.file.filename;
        
        await poolConnect;
        
        // Ensure table exists
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ThemeSettings' and xtype='U')
            CREATE TABLE ThemeSettings (
                ID INT PRIMARY KEY IDENTITY,
                ActiveTheme NVARCHAR(50) NOT NULL DEFAULT 'default',
                BackgroundImage NVARCHAR(500) NULL
            );`);
        
        // Add BackgroundImage column if it doesn't exist
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('ThemeSettings') AND name = 'BackgroundImage')
            ALTER TABLE ThemeSettings ADD BackgroundImage NVARCHAR(500) NULL;`);
        
        // Update the background image
        const result = await pool.request().query('SELECT TOP 1 * FROM ThemeSettings');
        if (result.recordset.length === 0) {
            await pool.request()
                .input('backgroundImage', sql.NVarChar, imageUrl)
                .query(`INSERT INTO ThemeSettings (ActiveTheme, BackgroundImage) VALUES ('default', @backgroundImage)`);
        } else {
            await pool.request()
                .input('backgroundImage', sql.NVarChar, imageUrl)
                .input('id', result.recordset[0].ID)
                .query(`UPDATE ThemeSettings SET BackgroundImage = @backgroundImage WHERE ID = @id`);
        }
        
        res.json({ success: true, backgroundImage: imageUrl });
    } catch (err) {
        console.error('Background image upload error:', err);
        res.status(500).json({ error: 'Failed to upload background image.', details: err.message });
    }
});

// --- About Us Content Management API ---

// GET about us content
app.get('/api/admin/about', async (req, res) => {
    try {
        await poolConnect;
        
        // Ensure table exists
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='AboutUsContent' and xtype='U')
            CREATE TABLE AboutUsContent (
                ID INT PRIMARY KEY IDENTITY,
                StoryTitle NVARCHAR(200) NULL,
                StorySubtitle NVARCHAR(200) NULL,
                StoryDescription NVARCHAR(MAX) NULL,
                ProjectsCount NVARCHAR(50) NULL,
                ClientsCount NVARCHAR(50) NULL,
                StoryImageUrl NVARCHAR(500) NULL,
                MissionTitle NVARCHAR(200) NULL,
                MissionDescription NVARCHAR(MAX) NULL,
                Feature1 NVARCHAR(100) NULL,
                Feature2 NVARCHAR(100) NULL,
                Feature3 NVARCHAR(100) NULL,
                MissionImageUrl NVARCHAR(500) NULL,
                ValuesTitle NVARCHAR(200) NULL,
                Value1Title NVARCHAR(100) NULL,
                Value1Description NVARCHAR(MAX) NULL,
                Value2Title NVARCHAR(100) NULL,
                Value2Description NVARCHAR(MAX) NULL,
                Value3Title NVARCHAR(100) NULL,
                Value3Description NVARCHAR(MAX) NULL,
                Value4Title NVARCHAR(100) NULL,
                Value4Description NVARCHAR(MAX) NULL,
                PhilosophyTitle NVARCHAR(200) NULL,
                PhilosophySubtitle NVARCHAR(500) NULL,
                PhilosophyDescription NVARCHAR(MAX) NULL,
                Typo1Title NVARCHAR(100) NULL,
                Typo1Description NVARCHAR(MAX) NULL,
                Typo2Title NVARCHAR(100) NULL,
                Typo2Description NVARCHAR(MAX) NULL,
                Typo3Title NVARCHAR(100) NULL,
                Typo3Description NVARCHAR(MAX) NULL,
                CreatedAt DATETIME DEFAULT GETDATE(),
                UpdatedAt DATETIME DEFAULT GETDATE()
            );`);
        // Ensure Layout column exists
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('AboutUsContent') AND name = 'Layout')
            ALTER TABLE AboutUsContent ADD Layout NVARCHAR(50) NULL;`);
        
        // Get the content
        const result = await pool.request().query('SELECT TOP 1 * FROM AboutUsContent ORDER BY ID DESC');
        
        if (result.recordset.length > 0) {
            const row = result.recordset[0];
            // Fallback to default layout if null
            if (!row.Layout) row.Layout = 'default';
            res.json(row);
        } else {
            // Return default content if none exists
            res.json({
                StoryTitle: 'Our Story',
                StorySubtitle: 'Crafting Excellence Since 2000',
                StoryDescription: 'What began as a small workshop has grown into a leading provider of premium office furniture solutions. Our commitment to quality, innovation and customer satisfaction has been our guiding principle.',
                ProjectsCount: '2000+',
                ClientsCount: '500+',
                StoryImageUrl: null,
                MissionTitle: 'Our Mission',
                MissionDescription: 'We strive to transform workspaces into inspiring environments where creativity flourishes and productivity soars. Through innovative design and unwavering attention to detail, we create furniture solutions that perfectly balance form and function.',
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
                PhilosophyDescription: 'Our design language embraces simplicity and clarity. We use clean, modern typography that enhances readability and creates a professional, approachable aesthetic. Every font choice is carefully considered to reflect our values of innovation and quality.',
                Typo1Title: 'Clean & Modern',
                Typo1Description: 'Sans-serif fonts that provide excellent readability across all devices',
                Typo2Title: 'Consistent Hierarchy',
                Typo2Description: 'Well-defined text sizes and weights that guide user attention',
                Typo3Title: 'Accessible Design',
                Typo3Description: 'High contrast ratios and legible font sizes for all users',
                Layout: 'default'
            });
        }
    } catch (err) {
        console.error('About us GET error:', err);
        res.status(500).json({ error: 'Failed to fetch about us content.', details: err.message });
    }
});

// POST save about us content
app.post('/api/admin/about', upload.fields([
    { name: 'storyImage', maxCount: 1 },
    { name: 'missionImage', maxCount: 1 }
]), async (req, res) => {
    try {
        await poolConnect;
        
        // Ensure table exists
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='AboutUsContent' and xtype='U')
            CREATE TABLE AboutUsContent (
                ID INT PRIMARY KEY IDENTITY,
                StoryTitle NVARCHAR(200) NULL,
                StorySubtitle NVARCHAR(200) NULL,
                StoryDescription NVARCHAR(MAX) NULL,
                ProjectsCount NVARCHAR(50) NULL,
                ClientsCount NVARCHAR(50) NULL,
                StoryImageUrl NVARCHAR(500) NULL,
                MissionTitle NVARCHAR(200) NULL,
                MissionDescription NVARCHAR(MAX) NULL,
                Feature1 NVARCHAR(100) NULL,
                Feature2 NVARCHAR(100) NULL,
                Feature3 NVARCHAR(100) NULL,
                MissionImageUrl NVARCHAR(500) NULL,
                ValuesTitle NVARCHAR(200) NULL,
                Value1Title NVARCHAR(100) NULL,
                Value1Description NVARCHAR(MAX) NULL,
                Value2Title NVARCHAR(100) NULL,
                Value2Description NVARCHAR(MAX) NULL,
                Value3Title NVARCHAR(100) NULL,
                Value3Description NVARCHAR(MAX) NULL,
                Value4Title NVARCHAR(100) NULL,
                Value4Description NVARCHAR(MAX) NULL,
                PhilosophyTitle NVARCHAR(200) NULL,
                PhilosophySubtitle NVARCHAR(500) NULL,
                PhilosophyDescription NVARCHAR(MAX) NULL,
                Typo1Title NVARCHAR(100) NULL,
                Typo1Description NVARCHAR(MAX) NULL,
                Typo2Title NVARCHAR(100) NULL,
                Typo2Description NVARCHAR(MAX) NULL,
                Typo3Title NVARCHAR(100) NULL,
                Typo3Description NVARCHAR(MAX) NULL,
                CreatedAt DATETIME DEFAULT GETDATE(),
                UpdatedAt DATETIME DEFAULT GETDATE()
            );`);
        // Ensure Layout column exists
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('AboutUsContent') AND name = 'Layout')
            ALTER TABLE AboutUsContent ADD Layout NVARCHAR(50) NULL;`);
        
        // Handle uploaded images
        let storyImageUrl = null;
        let missionImageUrl = null;
        
        if (req.files && req.files.storyImage) {
            storyImageUrl = '/uploads/' + req.files.storyImage[0].filename;
        }
        
        if (req.files && req.files.missionImage) {
            missionImageUrl = '/uploads/' + req.files.missionImage[0].filename;
        }
        
        // Insert new content
        await pool.request()
            .input('storyTitle', sql.NVarChar, req.body.storyTitle)
            .input('storySubtitle', sql.NVarChar, req.body.storySubtitle)
            .input('storyDescription', sql.NVarChar, req.body.storyDescription)
            .input('projectsCount', sql.NVarChar, req.body.projectsCount)
            .input('clientsCount', sql.NVarChar, req.body.clientsCount)
            .input('storyImageUrl', sql.NVarChar, storyImageUrl)
            .input('missionTitle', sql.NVarChar, req.body.missionTitle)
            .input('missionDescription', sql.NVarChar, req.body.missionDescription)
            .input('feature1', sql.NVarChar, req.body.feature1)
            .input('feature2', sql.NVarChar, req.body.feature2)
            .input('feature3', sql.NVarChar, req.body.feature3)
            .input('missionImageUrl', sql.NVarChar, missionImageUrl)
            .input('valuesTitle', sql.NVarChar, req.body.valuesTitle)
            .input('value1Title', sql.NVarChar, req.body.value1Title)
            .input('value1Description', sql.NVarChar, req.body.value1Description)
            .input('value2Title', sql.NVarChar, req.body.value2Title)
            .input('value2Description', sql.NVarChar, req.body.value2Description)
            .input('value3Title', sql.NVarChar, req.body.value3Title)
            .input('value3Description', sql.NVarChar, req.body.value3Description)
            .input('value4Title', sql.NVarChar, req.body.value4Title)
            .input('value4Description', sql.NVarChar, req.body.value4Description)
            .input('philosophyTitle', sql.NVarChar, req.body.philosophyTitle)
            .input('philosophySubtitle', sql.NVarChar, req.body.philosophySubtitle)
            .input('philosophyDescription', sql.NVarChar, req.body.philosophyDescription)
            .input('typo1Title', sql.NVarChar, req.body.typo1Title)
            .input('typo1Description', sql.NVarChar, req.body.typo1Description)
            .input('typo2Title', sql.NVarChar, req.body.typo2Title)
            .input('typo2Description', sql.NVarChar, req.body.typo2Description)
            .input('typo3Title', sql.NVarChar, req.body.typo3Title)
            .input('typo3Description', sql.NVarChar, req.body.typo3Description)
            .input('layout', sql.NVarChar, (req.body.layout || 'default'))
            .query(`
                INSERT INTO AboutUsContent (
                    StoryTitle, StorySubtitle, StoryDescription, ProjectsCount, ClientsCount, StoryImageUrl,
                    MissionTitle, MissionDescription, Feature1, Feature2, Feature3, MissionImageUrl,
                    ValuesTitle, Value1Title, Value1Description, Value2Title, Value2Description,
                    Value3Title, Value3Description, Value4Title, Value4Description,
                    PhilosophyTitle, PhilosophySubtitle, PhilosophyDescription,
                    Typo1Title, Typo1Description, Typo2Title, Typo2Description, Typo3Title, Typo3Description,
                    Layout
                ) VALUES (
                    @storyTitle, @storySubtitle, @storyDescription, @projectsCount, @clientsCount, @storyImageUrl,
                    @missionTitle, @missionDescription, @feature1, @feature2, @feature3, @missionImageUrl,
                    @valuesTitle, @value1Title, @value1Description, @value2Title, @value2Description,
                    @value3Title, @value3Description, @value4Title, @value4Description,
                    @philosophyTitle, @philosophySubtitle, @philosophyDescription,
                    @typo1Title, @typo1Description, @typo2Title, @typo2Description, @typo3Title, @typo3Description,
                    @layout
                )
            `);
        
        res.json({ success: true, message: 'About us content saved successfully!' });
    } catch (err) {
        console.error('About us POST error:', err);
        res.status(500).json({ error: 'Failed to save about us content.', details: err.message });
    }
});

// --- Customer-to-Support Chat API ---
app.get('/api/chat/messages', async (req, res) => {
	if (!req.session.user || req.session.user.role !== 'Customer') {
		return res.status(401).json({ success: false, message: 'Login required' });
	}
	await poolConnect;
	const customerId = req.session.user.id;
	try {
		const result = await pool.request()
			.input('customerId', sql.Int, customerId)
			.query(`
				SELECT * FROM ChatMessages
				WHERE CustomerID = @customerId
				ORDER BY SentAt ASC
			`);
		res.json({ success: true, messages: result.recordset });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to fetch messages', error: err.message });
	}
});

// --- Automated Messages (FAQs) APIs ---
// Public: Get active automated messages for chat suggestions
app.get('/api/auto-messages', async (req, res) => {
	try {
		await poolConnect;
		const result = await pool.request().query(`
			SELECT ID, Question, Answer, Keywords, IsActive, CreatedAt, UpdatedAt
			FROM AutoMessages
			WHERE IsActive = 1
			ORDER BY CreatedAt DESC
		`);
		res.json({ success: true, items: result.recordset });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to fetch automated messages', error: err.message });
	}
});

function isAdmin(req) {
	return req.session.user && req.session.user.role === 'Admin';
}

// Admin: List automated messages
app.get('/api/admin/auto-messages', async (req, res) => {
	if (!isAdmin(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
	try {
		await poolConnect;
		const result = await pool.request().query(`
			SELECT ID, Question, Answer, Keywords, IsActive, CreatedAt, UpdatedAt
			FROM AutoMessages
			ORDER BY CreatedAt DESC
		`);
		res.json({ success: true, items: result.recordset });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to fetch automated messages', error: err.message });
	}
});

// Admin: Create automated message
app.post('/api/admin/auto-messages', async (req, res) => {
	if (!isAdmin(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
	const { question, answer, keywords, isActive } = req.body || {};
	if (!question || !answer) return res.status(400).json({ success: false, message: 'Question and Answer are required' });
	try {
		await poolConnect;
		const result = await pool.request()
			.input('Question', sql.NVarChar, question)
			.input('Answer', sql.NVarChar, answer)
			.input('Keywords', sql.NVarChar, keywords || null)
			.input('IsActive', sql.Bit, isActive === false ? 0 : 1)
			.query(`
				INSERT INTO AutoMessages (Question, Answer, Keywords, IsActive, CreatedAt, UpdatedAt)
				OUTPUT INSERTED.ID
				VALUES (@Question, @Answer, @Keywords, @IsActive, GETDATE(), GETDATE())
			`);
		res.json({ success: true, id: result.recordset[0].ID });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to create automated message', error: err.message });
	}
});

// Admin: Update automated message
app.put('/api/admin/auto-messages/:id', async (req, res) => {
	if (!isAdmin(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
	const id = parseInt(req.params.id);
	const { question, answer, keywords, isActive } = req.body || {};
	if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });
	try {
		await poolConnect;
		await pool.request()
			.input('ID', sql.Int, id)
			.input('Question', sql.NVarChar, question || null)
			.input('Answer', sql.NVarChar, answer || null)
			.input('Keywords', sql.NVarChar, keywords || null)
			.input('IsActive', sql.Bit, isActive === false ? 0 : 1)
			.query(`
				UPDATE AutoMessages
				SET Question = COALESCE(@Question, Question),
					Answer = COALESCE(@Answer, Answer),
					Keywords = @Keywords,
					IsActive = @IsActive,
					UpdatedAt = GETDATE()
				WHERE ID = @ID
			`);
		res.json({ success: true });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to update automated message', error: err.message });
	}
});

// Admin: Delete automated message
app.delete('/api/admin/auto-messages/:id', async (req, res) => {
	if (!isAdmin(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
	const id = parseInt(req.params.id);
	if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });
	try {
		await poolConnect;
		await pool.request()
			.input('ID', sql.Int, id)
			.query('DELETE FROM AutoMessages WHERE ID = @ID');
		res.json({ success: true });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to delete automated message', error: err.message });
	}
});

app.post('/api/chat/messages', async (req, res) => {
	if (!req.session.user || req.session.user.role !== 'Customer') {
		return res.status(401).json({ success: false, message: 'Login required' });
	}
	const { message } = req.body;
	if (!message || !message.trim()) {
		return res.status(400).json({ success: false, message: 'Message required' });
	}
	await poolConnect;
	const customerId = req.session.user.id;
	try {
		await pool.request()
			.input('customerId', sql.Int, customerId)
			.input('SenderType', sql.NVarChar, 'customer')
			.input('MessageText', sql.NVarChar, message)
			.query(`
				INSERT INTO ChatMessages (CustomerID, SenderType, MessageText)
				VALUES (@customerId, @SenderType, @MessageText)
			`);

		// Auto-reply using Automated Messages (FAQs)
		try {
			const autoRes = await pool.request().query(`
				SELECT TOP 50 ID, Question, Answer, Keywords
				FROM AutoMessages
				WHERE IsActive = 1
				ORDER BY UpdatedAt DESC
			`);
			const items = autoRes.recordset || [];
			let best = null;
			let bestScore = 0;
			const lower = message.toLowerCase();
			for (const it of items) {
				let score = 0;
				// Match on question
				if (it.Question && lower.includes(String(it.Question).toLowerCase())) score += 3;
				// Match on keywords (comma-separated)
				if (it.Keywords) {
					const parts = String(it.Keywords).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
					for (const p of parts) {
						if (p && lower.includes(p)) score += 1;
					}
				}
				if (score > bestScore) { bestScore = score; best = it; }
			}
			if (best && best.Answer && bestScore > 0) {
				await pool.request()
					.input('customerId', sql.Int, customerId)
					.input('SenderType', sql.NVarChar, 'support')
					.input('MessageText', sql.NVarChar, best.Answer)
					.query(`
						INSERT INTO ChatMessages (CustomerID, SenderType, MessageText, IsRead)
						VALUES (@customerId, @SenderType, @MessageText, 1)
					`);
			}
		} catch (autoErr) {
			console.error('Auto-reply error:', autoErr.message);
		}

		res.json({ success: true });
	} catch (err) {
		res.status(500).json({ success: false, message: 'Failed to send message', error: err.message });
	}
});

// --- Support Chat API for Admin/Employee ---
function isSupportUser(req) {
  return req.session.user && [
    'Admin', 'OrderSupport', 'InventoryManager', 'TransactionManager', 'UserManager'
  ].includes(req.session.user.role);
}

// Get all chat threads (one per customer, most recent at top)
app.get('/api/support/chat/threads', async (req, res) => {
  if (!isSupportUser(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  await poolConnect;
  try {
    const result = await pool.request().query(`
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
    res.json({ success: true, threads: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch threads', error: err.message });
  }
});

// Get all messages for a customer
app.get('/api/support/chat/messages/:customerId', async (req, res) => {
  if (!isSupportUser(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  await poolConnect;
  const customerId = parseInt(req.params.customerId);
  try {
    const result = await pool.request()
      .input('customerId', sql.Int, customerId)
      .query('SELECT * FROM ChatMessages WHERE CustomerID = @customerId ORDER BY SentAt ASC');
    res.json({ success: true, messages: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch messages', error: err.message });
  }
});

// Send a reply as support
app.post('/api/support/chat/messages/:customerId', async (req, res) => {
  if (!isSupportUser(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  const { message } = req.body;
  if (!message || !message.trim()) return res.status(400).json({ success: false, message: 'Message required' });
  await poolConnect;
  const customerId = parseInt(req.params.customerId);
  const supportUserId = req.session.user.id;
  try {
    await pool.request()
      .input('customerId', sql.Int, customerId)
      .input('supportUserId', sql.Int, supportUserId)
      .input('SenderType', sql.NVarChar, 'support')
      .input('MessageText', sql.NVarChar, message)
      .query('INSERT INTO ChatMessages (CustomerID, SupportUserID, SenderType, MessageText, IsRead) VALUES (@customerId, @supportUserId, @SenderType, @MessageText, 1)');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to send message', error: err.message });
  }
});

// Mark all customer messages as read
app.post('/api/support/chat/mark-read/:customerId', async (req, res) => {
  if (!isSupportUser(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  await poolConnect;
  const customerId = parseInt(req.params.customerId);
  try {
    await pool.request()
      .input('customerId', sql.Int, customerId)
      .query("UPDATE ChatMessages SET IsRead = 1 WHERE CustomerID = @customerId AND SenderType = 'customer' AND IsRead = 0");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to mark as read', error: err.message });
  }
});

// Logout routes
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

// --- Products API for Frontend ---
// Note: This endpoint has been moved to routes.js to avoid conflicts
// The /api/products endpoint is now handled by the router in routes.js

// Get product by ID
// Note: This endpoint has been moved to api-routes.js to avoid conflicts
// The /api/products/:id endpoint is now handled by the router in api-routes.js

// Search products
app.get('/api/products/search', async (req, res) => {
    try {
        const { q: query, category, minPrice, maxPrice, featured } = req.query;
        
        if (!query || query.trim().length < 2) {
            return res.json({
                success: true,
                products: []
            });
        }
        
        await poolConnect;
        
        let sqlQuery = `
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
                Dimensions as specifications,
                IsFeatured as featured
            FROM Products 
            WHERE IsActive = 1
        `;
        
        const params = [];
        let paramCount = 1;
        
        // Add search conditions
        sqlQuery += ` AND (Name LIKE @param${paramCount} OR Description LIKE @param${paramCount} OR Category LIKE @param${paramCount})`;
        params.push(`%${query.trim()}%`);
        paramCount++;
        
        // Add category filter
        if (category) {
            sqlQuery += ` AND Category = @param${paramCount}`;
            params.push(category);
            paramCount++;
        }
        
        // Add price range filter
        if (minPrice) {
            sqlQuery += ` AND Price >= @param${paramCount}`;
            params.push(parseFloat(minPrice));
            paramCount++;
        }
        
        if (maxPrice) {
            sqlQuery += ` AND Price <= @param${paramCount}`;
            params.push(parseFloat(maxPrice));
            paramCount++;
        }
        
        // Add featured filter
        if (featured === 'true') {
            sqlQuery += ` AND IsFeatured = 1`;
        }
        
        // Add ordering
        sqlQuery += ` ORDER BY 
            CASE 
                WHEN Name LIKE @param1 THEN 1
                WHEN Name LIKE @param1 + '%' THEN 2
                WHEN Category LIKE @param1 THEN 3
                ELSE 4
            END,
            IsFeatured DESC,
            DateAdded DESC
        `;
        
        // Limit results for search suggestions
        sqlQuery += ` OFFSET 0 ROWS FETCH NEXT 20 ROWS ONLY`;
        
        const request = pool.request(); params.forEach((param, index) => { if (typeof param === "number") { request.input(`param${index + 1}`, sql.Decimal(10, 2), param); } else { request.input(`param${index + 1}`, sql.NVarChar, param); } });
        
        const result = await request.query(sqlQuery);
        
        // Process images - convert single image URL to array
        const products = result.recordset.map(product => ({
            ...product,
            images: product.images ? [product.images] : [],
            specifications: product.specifications ? JSON.parse(product.specifications) : {}
        }));
        
        res.json({
            success: true,
            products: products,
            query: query,
            total: products.length
        });
        
    } catch (err) {
        console.error('Error searching products:', err);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to search products', 
            details: err.message 
        });
    }
});



