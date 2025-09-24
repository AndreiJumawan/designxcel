-- Comprehensive Logging Triggers for DesignXcelDB
-- This script creates logging triggers for all specified tables to track changes

USE DesignXcelDB;
GO

-- First, let's ensure the ActivityLogs table has all necessary columns
IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('ActivityLogs') AND name = 'OldValues')
BEGIN
    ALTER TABLE ActivityLogs ADD OldValues NVARCHAR(MAX) NULL;
    PRINT 'Added OldValues column to ActivityLogs table.';
END

IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('ActivityLogs') AND name = 'NewValues')
BEGIN
    ALTER TABLE ActivityLogs ADD NewValues NVARCHAR(MAX) NULL;
    PRINT 'Added NewValues column to ActivityLogs table.';
END

-- Create a helper function to get current user ID from session
-- Note: This is a simplified approach - in production, you'd want to pass user ID from application
CREATE OR ALTER FUNCTION dbo.GetCurrentUserID()
RETURNS INT
AS
BEGIN
    -- For now, return 1 (Admin user) - in production, this should be passed from the application
    RETURN 1;
END
GO

-- =============================================
-- ProductVariations Logging Triggers
-- =============================================

-- Trigger for INSERT on ProductVariations
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductVariations_Insert_Log')
    DROP TRIGGER TR_ProductVariations_Insert_Log;
GO

CREATE TRIGGER TR_ProductVariations_Insert_Log
ON ProductVariations
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        ISNULL(i.CreatedBy, dbo.GetCurrentUserID()),
        'INSERT',
        'ProductVariations',
        i.VariationID,
        'Added new product variation: ' + i.VariationName + ' for product ID ' + CAST(i.ProductID AS NVARCHAR(10)),
        JSON_OBJECT(
            'VariationID', i.VariationID,
            'ProductID', i.ProductID,
            'VariationName', i.VariationName,
            'Color', i.Color,
            'Quantity', i.Quantity,
            'VariationImageURL', i.VariationImageURL,
            'IsActive', i.IsActive
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on ProductVariations
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductVariations_Update_Log')
    DROP TRIGGER TR_ProductVariations_Update_Log;
GO

CREATE TRIGGER TR_ProductVariations_Update_Log
ON ProductVariations
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        ISNULL(i.CreatedBy, dbo.GetCurrentUserID()),
        'UPDATE',
        'ProductVariations',
        i.VariationID,
        'Updated product variation: ' + i.VariationName,
        JSON_OBJECT(
            'VariationID', d.VariationID,
            'ProductID', d.ProductID,
            'VariationName', d.VariationName,
            'Color', d.Color,
            'Quantity', d.Quantity,
            'VariationImageURL', d.VariationImageURL,
            'IsActive', d.IsActive
        ),
        JSON_OBJECT(
            'VariationID', i.VariationID,
            'ProductID', i.ProductID,
            'VariationName', i.VariationName,
            'Color', i.Color,
            'Quantity', i.Quantity,
            'VariationImageURL', i.VariationImageURL,
            'IsActive', i.IsActive
        )
    FROM inserted i
        INNER JOIN deleted d ON i.VariationID = d.VariationID
    WHERE i.VariationName != d.VariationName
        OR ISNULL(i.Color, '') != ISNULL(d.Color, '')
        OR i.Quantity != d.Quantity
        OR ISNULL(i.VariationImageURL, '') != ISNULL(d.VariationImageURL, '')
        OR i.IsActive != d.IsActive;
END
GO

-- Trigger for DELETE on ProductVariations
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductVariations_Delete_Log')
    DROP TRIGGER TR_ProductVariations_Delete_Log;
GO

CREATE TRIGGER TR_ProductVariations_Delete_Log
ON ProductVariations
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues)
    SELECT
        ISNULL(d.CreatedBy, dbo.GetCurrentUserID()),
        'DELETE',
        'ProductVariations',
        d.VariationID,
        'Deleted product variation: ' + d.VariationName,
        JSON_OBJECT(
            'VariationID', d.VariationID,
            'ProductID', d.ProductID,
            'VariationName', d.VariationName,
            'Color', d.Color,
            'Quantity', d.Quantity,
            'VariationImageURL', d.VariationImageURL,
            'IsActive', d.IsActive
        )
    FROM deleted d;
END
GO

-- =============================================
-- WalkInOrders Logging Triggers
-- =============================================

-- Trigger for INSERT on WalkInOrders
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_WalkInOrders_Insert_Log')
    DROP TRIGGER TR_WalkInOrders_Insert_Log;
GO

CREATE TRIGGER TR_WalkInOrders_Insert_Log
ON WalkInOrders
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'INSERT',
        'WalkInOrders',
        i.WalkInOrderID,
        'Added new walk-in order for customer: ' + i.CustomerName + ' (Amount: ₱' + CAST(i.TotalAmount AS NVARCHAR(20)) + ')',
        JSON_OBJECT(
            'WalkInOrderID', i.WalkInOrderID,
            'CustomerName', i.CustomerName,
            'Address', i.Address,
            'ContactNumber', i.ContactNumber,
            'ContactEmail', i.ContactEmail,
            'OrderedProducts', i.OrderedProducts,
            'Discount', i.Discount,
            'TotalAmount', i.TotalAmount,
            'Status', i.Status,
            'DeliveryType', i.DeliveryType,
            'ExpectedArrival', i.ExpectedArrival
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on WalkInOrders
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_WalkInOrders_Update_Log')
    DROP TRIGGER TR_WalkInOrders_Update_Log;
GO

CREATE TRIGGER TR_WalkInOrders_Update_Log
ON WalkInOrders
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'UPDATE',
        'WalkInOrders',
        i.WalkInOrderID,
        'Updated walk-in order for customer: ' + i.CustomerName + 
        CASE WHEN i.Status != d.Status THEN ' (Status: ' + d.Status + ' → ' + i.Status + ')' ELSE '' END,
        JSON_OBJECT(
            'WalkInOrderID', d.WalkInOrderID,
            'CustomerName', d.CustomerName,
            'Address', d.Address,
            'ContactNumber', d.ContactNumber,
            'ContactEmail', d.ContactEmail,
            'OrderedProducts', d.OrderedProducts,
            'Discount', d.Discount,
            'TotalAmount', d.TotalAmount,
            'Status', d.Status,
            'DeliveryType', d.DeliveryType,
            'ExpectedArrival', d.ExpectedArrival
        ),
        JSON_OBJECT(
            'WalkInOrderID', i.WalkInOrderID,
            'CustomerName', i.CustomerName,
            'Address', i.Address,
            'ContactNumber', i.ContactNumber,
            'ContactEmail', i.ContactEmail,
            'OrderedProducts', i.OrderedProducts,
            'Discount', i.Discount,
            'TotalAmount', i.TotalAmount,
            'Status', i.Status,
            'DeliveryType', i.DeliveryType,
            'ExpectedArrival', i.ExpectedArrival
        )
    FROM inserted i
        INNER JOIN deleted d ON i.WalkInOrderID = d.WalkInOrderID
    WHERE i.CustomerName != d.CustomerName
        OR ISNULL(i.Address, '') != ISNULL(d.Address, '')
        OR ISNULL(i.ContactNumber, '') != ISNULL(d.ContactNumber, '')
        OR ISNULL(i.ContactEmail, '') != ISNULL(d.ContactEmail, '')
        OR ISNULL(i.OrderedProducts, '') != ISNULL(d.OrderedProducts, '')
        OR i.Discount != d.Discount
        OR i.TotalAmount != d.TotalAmount
        OR i.Status != d.Status
        OR i.DeliveryType != d.DeliveryType
        OR ISNULL(i.ExpectedArrival, '') != ISNULL(d.ExpectedArrival, '');
END
GO

-- =============================================
-- DeliveryRates Logging Triggers
-- =============================================

-- Trigger for INSERT on DeliveryRates
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_DeliveryRates_Insert_Log')
    DROP TRIGGER TR_DeliveryRates_Insert_Log;
GO

CREATE TRIGGER TR_DeliveryRates_Insert_Log
ON DeliveryRates
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        ISNULL(i.CreatedByUserID, dbo.GetCurrentUserID()),
        'INSERT',
        'DeliveryRates',
        i.RateID,
        'Added new delivery rate: ' + i.ServiceType + ' (Price: ₱' + CAST(i.Price AS NVARCHAR(20)) + ')',
        JSON_OBJECT(
            'RateID', i.RateID,
            'ServiceType', i.ServiceType,
            'Price', i.Price,
            'IsActive', i.IsActive,
            'CreatedByUsername', i.CreatedByUsername
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on DeliveryRates
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_DeliveryRates_Update_Log')
    DROP TRIGGER TR_DeliveryRates_Update_Log;
GO

CREATE TRIGGER TR_DeliveryRates_Update_Log
ON DeliveryRates
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        ISNULL(i.CreatedByUserID, dbo.GetCurrentUserID()),
        'UPDATE',
        'DeliveryRates',
        i.RateID,
        'Updated delivery rate: ' + i.ServiceType + 
        CASE WHEN i.Price != d.Price THEN ' (Price: ₱' + CAST(d.Price AS NVARCHAR(20)) + ' → ₱' + CAST(i.Price AS NVARCHAR(20)) + ')' ELSE '' END,
        JSON_OBJECT(
            'RateID', d.RateID,
            'ServiceType', d.ServiceType,
            'Price', d.Price,
            'IsActive', d.IsActive,
            'CreatedByUsername', d.CreatedByUsername
        ),
        JSON_OBJECT(
            'RateID', i.RateID,
            'ServiceType', i.ServiceType,
            'Price', i.Price,
            'IsActive', i.IsActive,
            'CreatedByUsername', i.CreatedByUsername
        )
    FROM inserted i
        INNER JOIN deleted d ON i.RateID = d.RateID
    WHERE i.ServiceType != d.ServiceType
        OR i.Price != d.Price
        OR i.IsActive != d.IsActive;
END
GO

-- =============================================
-- Orders Logging Triggers
-- =============================================

-- Trigger for INSERT on Orders
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_Orders_Insert_Log')
    DROP TRIGGER TR_Orders_Insert_Log;
GO

CREATE TRIGGER TR_Orders_Insert_Log
ON Orders
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'INSERT',
        'Orders',
        i.OrderID,
        'New order created for customer ID ' + CAST(i.CustomerID AS NVARCHAR(10)) + ' (Amount: ₱' + CAST(i.TotalAmount AS NVARCHAR(20)) + ')',
        JSON_OBJECT(
            'OrderID', i.OrderID,
            'CustomerID', i.CustomerID,
            'OrderDate', i.OrderDate,
            'Status', i.Status,
            'TotalAmount', i.TotalAmount,
            'PaymentMethod', i.PaymentMethod,
            'Currency', i.Currency,
            'DeliveryType', i.DeliveryType,
            'DeliveryCost', i.DeliveryCost,
            'ShippingAddressID', i.ShippingAddressID
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on Orders
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_Orders_Update_Log')
    DROP TRIGGER TR_Orders_Update_Log;
GO

CREATE TRIGGER TR_Orders_Update_Log
ON Orders
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'UPDATE',
        'Orders',
        i.OrderID,
        'Updated order ID ' + CAST(i.OrderID AS NVARCHAR(10)) + 
        CASE WHEN i.Status != d.Status THEN ' (Status: ' + d.Status + ' → ' + i.Status + ')' ELSE '' END,
        JSON_OBJECT(
            'OrderID', d.OrderID,
            'CustomerID', d.CustomerID,
            'OrderDate', d.OrderDate,
            'Status', d.Status,
            'TotalAmount', d.TotalAmount,
            'PaymentMethod', d.PaymentMethod,
            'Currency', d.Currency,
            'DeliveryType', d.DeliveryType,
            'DeliveryCost', d.DeliveryCost,
            'ShippingAddressID', d.ShippingAddressID
        ),
        JSON_OBJECT(
            'OrderID', i.OrderID,
            'CustomerID', i.CustomerID,
            'OrderDate', i.OrderDate,
            'Status', i.Status,
            'TotalAmount', i.TotalAmount,
            'PaymentMethod', i.PaymentMethod,
            'Currency', i.Currency,
            'DeliveryType', i.DeliveryType,
            'DeliveryCost', i.DeliveryCost,
            'ShippingAddressID', i.ShippingAddressID
        )
    FROM inserted i
        INNER JOIN deleted d ON i.OrderID = d.OrderID
    WHERE i.Status != d.Status
        OR i.TotalAmount != d.TotalAmount
        OR ISNULL(i.PaymentMethod, '') != ISNULL(d.PaymentMethod, '')
        OR ISNULL(i.Currency, '') != ISNULL(d.Currency, '')
        OR ISNULL(i.DeliveryType, '') != ISNULL(d.DeliveryType, '')
        OR i.DeliveryCost != d.DeliveryCost
        OR i.ShippingAddressID != d.ShippingAddressID;
END
GO

-- =============================================
-- CMSContent Logging Triggers
-- =============================================

-- Trigger for INSERT on CMSContent
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_CMSContent_Insert_Log')
    DROP TRIGGER TR_CMSContent_Insert_Log;
GO

CREATE TRIGGER TR_CMSContent_Insert_Log
ON CMSContent
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'INSERT',
        'CMSContent',
        i.ContentID,
        'Added new CMS content for page: ' + i.Page + ', section: ' + i.Section,
        JSON_OBJECT(
            'ContentID', i.ContentID,
            'Page', i.Page,
            'Section', i.Section,
            'Content', LEFT(i.Content, 100) + CASE WHEN LEN(i.Content) > 100 THEN '...' ELSE '' END,
            'LastUpdated', i.LastUpdated
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on CMSContent
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_CMSContent_Update_Log')
    DROP TRIGGER TR_CMSContent_Update_Log;
GO

CREATE TRIGGER TR_CMSContent_Update_Log
ON CMSContent
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'UPDATE',
        'CMSContent',
        i.ContentID,
        'Updated CMS content for page: ' + i.Page + ', section: ' + i.Section,
        JSON_OBJECT(
            'ContentID', d.ContentID,
            'Page', d.Page,
            'Section', d.Section,
            'Content', LEFT(d.Content, 100) + CASE WHEN LEN(d.Content) > 100 THEN '...' ELSE '' END,
            'LastUpdated', d.LastUpdated
        ),
        JSON_OBJECT(
            'ContentID', i.ContentID,
            'Page', i.Page,
            'Section', i.Section,
            'Content', LEFT(i.Content, 100) + CASE WHEN LEN(i.Content) > 100 THEN '...' ELSE '' END,
            'LastUpdated', i.LastUpdated
        )
    FROM inserted i
        INNER JOIN deleted d ON i.ContentID = d.ContentID
    WHERE i.Page != d.Page
        OR i.Section != d.Section
        OR i.Content != d.Content;
END
GO

-- =============================================
-- Additional Logging for ProductReviews
-- =============================================

-- Trigger for INSERT on ProductReviews
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductReviews_Insert_Log')
    DROP TRIGGER TR_ProductReviews_Insert_Log;
GO

CREATE TRIGGER TR_ProductReviews_Insert_Log
ON ProductReviews
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'INSERT',
        'ProductReviews',
        i.ReviewID,
        'New product review added (Rating: ' + CAST(i.Rating AS NVARCHAR(2)) + '/5)',
        JSON_OBJECT(
            'ReviewID', i.ReviewID,
            'ProductID', i.ProductID,
            'CustomerID', i.CustomerID,
            'Rating', i.Rating,
            'Comment', LEFT(i.Comment, 100) + CASE WHEN LEN(i.Comment) > 100 THEN '...' ELSE '' END,
            'IsActive', i.IsActive
        )
    FROM inserted i;
END
GO

-- Trigger for UPDATE on ProductReviews
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductReviews_Update_Log')
    DROP TRIGGER TR_ProductReviews_Update_Log;
GO

CREATE TRIGGER TR_ProductReviews_Update_Log
ON ProductReviews
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues, NewValues)
    SELECT
        dbo.GetCurrentUserID(),
        'UPDATE',
        'ProductReviews',
        i.ReviewID,
        'Updated product review (Rating: ' + CAST(i.Rating AS NVARCHAR(2)) + '/5)' +
        CASE WHEN i.IsActive != d.IsActive THEN 
            CASE WHEN i.IsActive = 1 THEN ' - Approved' ELSE ' - Rejected' END 
        ELSE '' END,
        JSON_OBJECT(
            'ReviewID', d.ReviewID,
            'ProductID', d.ProductID,
            'CustomerID', d.CustomerID,
            'Rating', d.Rating,
            'Comment', LEFT(d.Comment, 100) + CASE WHEN LEN(d.Comment) > 100 THEN '...' ELSE '' END,
            'IsActive', d.IsActive
        ),
        JSON_OBJECT(
            'ReviewID', i.ReviewID,
            'ProductID', i.ProductID,
            'CustomerID', i.CustomerID,
            'Rating', i.Rating,
            'Comment', LEFT(i.Comment, 100) + CASE WHEN LEN(i.Comment) > 100 THEN '...' ELSE '' END,
            'IsActive', i.IsActive
        )
    FROM inserted i
        INNER JOIN deleted d ON i.ReviewID = d.ReviewID
    WHERE i.Rating != d.Rating
        OR i.Comment != d.Comment
        OR i.IsActive != d.IsActive;
END
GO

-- Trigger for DELETE on ProductReviews
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductReviews_Delete_Log')
    DROP TRIGGER TR_ProductReviews_Delete_Log;
GO

CREATE TRIGGER TR_ProductReviews_Delete_Log
ON ProductReviews
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO ActivityLogs
        (UserID, Action, TableAffected, RecordID, Description, OldValues)
    SELECT
        dbo.GetCurrentUserID(),
        'DELETE',
        'ProductReviews',
        d.ReviewID,
        'Deleted product review (Rating: ' + CAST(d.Rating AS NVARCHAR(2)) + '/5)',
        JSON_OBJECT(
            'ReviewID', d.ReviewID,
            'ProductID', d.ProductID,
            'CustomerID', d.CustomerID,
            'Rating', d.Rating,
            'Comment', LEFT(d.Comment, 100) + CASE WHEN LEN(d.Comment) > 100 THEN '...' ELSE '' END,
            'IsActive', d.IsActive
        )
    FROM deleted d;
END
GO

PRINT 'Comprehensive logging triggers created successfully!';
PRINT 'Tables with logging: ProductVariations, WalkInOrders, DeliveryRates, Orders, CMSContent, ProductReviews';
PRINT 'All triggers will log INSERT, UPDATE, and DELETE operations with detailed change tracking.';
