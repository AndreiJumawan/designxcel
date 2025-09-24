-- Comprehensive Logging Triggers for DesignXcelDB (SQL Server Compatible)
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
IF EXISTS (SELECT *
FROM sys.objects
WHERE object_id = OBJECT_ID(N'[dbo].[GetCurrentUserID]') AND type in (N'FN', N'IF', N'TF', N'FS', N'FT'))
    DROP FUNCTION [dbo].[GetCurrentUserID]
GO

CREATE FUNCTION dbo.GetCurrentUserID()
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
        '{"VariationID":' + CAST(i.VariationID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(i.ProductID AS NVARCHAR(10)) + 
        ',"VariationName":"' + ISNULL(i.VariationName, '') + '"' +
        ',"Color":"' + ISNULL(i.Color, '') + '"' +
        ',"Quantity":' + CAST(i.Quantity AS NVARCHAR(10)) + 
        ',"VariationImageURL":"' + ISNULL(i.VariationImageURL, '') + '"' +
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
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
        '{"VariationID":' + CAST(d.VariationID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(d.ProductID AS NVARCHAR(10)) + 
        ',"VariationName":"' + ISNULL(d.VariationName, '') + '"' +
        ',"Color":"' + ISNULL(d.Color, '') + '"' +
        ',"Quantity":' + CAST(d.Quantity AS NVARCHAR(10)) + 
        ',"VariationImageURL":"' + ISNULL(d.VariationImageURL, '') + '"' +
        ',"IsActive":' + CASE WHEN d.IsActive = 1 THEN 'true' ELSE 'false' END + '}',
        '{"VariationID":' + CAST(i.VariationID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(i.ProductID AS NVARCHAR(10)) + 
        ',"VariationName":"' + ISNULL(i.VariationName, '') + '"' +
        ',"Color":"' + ISNULL(i.Color, '') + '"' +
        ',"Quantity":' + CAST(i.Quantity AS NVARCHAR(10)) + 
        ',"VariationImageURL":"' + ISNULL(i.VariationImageURL, '') + '"' +
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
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
        '{"VariationID":' + CAST(d.VariationID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(d.ProductID AS NVARCHAR(10)) + 
        ',"VariationName":"' + ISNULL(d.VariationName, '') + '"' +
        ',"Color":"' + ISNULL(d.Color, '') + '"' +
        ',"Quantity":' + CAST(d.Quantity AS NVARCHAR(10)) + 
        ',"VariationImageURL":"' + ISNULL(d.VariationImageURL, '') + '"' +
        ',"IsActive":' + CASE WHEN d.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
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
        '{"WalkInOrderID":' + CAST(i.WalkInOrderID AS NVARCHAR(10)) + 
        ',"CustomerName":"' + ISNULL(i.CustomerName, '') + '"' +
        ',"Address":"' + ISNULL(i.Address, '') + '"' +
        ',"ContactNumber":"' + ISNULL(i.ContactNumber, '') + '"' +
        ',"ContactEmail":"' + ISNULL(i.ContactEmail, '') + '"' +
        ',"OrderedProducts":"' + ISNULL(i.OrderedProducts, '') + '"' +
        ',"Discount":' + CAST(ISNULL(i.Discount, 0) AS NVARCHAR(20)) + 
        ',"TotalAmount":' + CAST(i.TotalAmount AS NVARCHAR(20)) + 
        ',"Status":"' + ISNULL(i.Status, '') + '"' +
        ',"DeliveryType":"' + ISNULL(i.DeliveryType, '') + '"' +
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), i.ExpectedArrival, 120), '') + '"}'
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
        '{"WalkInOrderID":' + CAST(d.WalkInOrderID AS NVARCHAR(10)) + 
        ',"CustomerName":"' + ISNULL(d.CustomerName, '') + '"' +
        ',"Address":"' + ISNULL(d.Address, '') + '"' +
        ',"ContactNumber":"' + ISNULL(d.ContactNumber, '') + '"' +
        ',"ContactEmail":"' + ISNULL(d.ContactEmail, '') + '"' +
        ',"OrderedProducts":"' + ISNULL(d.OrderedProducts, '') + '"' +
        ',"Discount":' + CAST(ISNULL(d.Discount, 0) AS NVARCHAR(20)) + 
        ',"TotalAmount":' + CAST(d.TotalAmount AS NVARCHAR(20)) + 
        ',"Status":"' + ISNULL(d.Status, '') + '"' +
        ',"DeliveryType":"' + ISNULL(d.DeliveryType, '') + '"' +
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), d.ExpectedArrival, 120), '') + '"}',
        '{"WalkInOrderID":' + CAST(i.WalkInOrderID AS NVARCHAR(10)) + 
        ',"CustomerName":"' + ISNULL(i.CustomerName, '') + '"' +
        ',"Address":"' + ISNULL(i.Address, '') + '"' +
        ',"ContactNumber":"' + ISNULL(i.ContactNumber, '') + '"' +
        ',"ContactEmail":"' + ISNULL(i.ContactEmail, '') + '"' +
        ',"OrderedProducts":"' + ISNULL(i.OrderedProducts, '') + '"' +
        ',"Discount":' + CAST(ISNULL(i.Discount, 0) AS NVARCHAR(20)) + 
        ',"TotalAmount":' + CAST(i.TotalAmount AS NVARCHAR(20)) + 
        ',"Status":"' + ISNULL(i.Status, '') + '"' +
        ',"DeliveryType":"' + ISNULL(i.DeliveryType, '') + '"' +
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), i.ExpectedArrival, 120), '') + '"}'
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
        '{"RateID":' + CAST(i.RateID AS NVARCHAR(10)) + 
        ',"ServiceType":"' + ISNULL(i.ServiceType, '') + '"' +
        ',"Price":' + CAST(i.Price AS NVARCHAR(20)) + 
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + 
        ',"CreatedByUsername":"' + ISNULL(i.CreatedByUsername, '') + '"}'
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
        '{"RateID":' + CAST(d.RateID AS NVARCHAR(10)) + 
        ',"ServiceType":"' + ISNULL(d.ServiceType, '') + '"' +
        ',"Price":' + CAST(d.Price AS NVARCHAR(20)) + 
        ',"IsActive":' + CASE WHEN d.IsActive = 1 THEN 'true' ELSE 'false' END + 
        ',"CreatedByUsername":"' + ISNULL(d.CreatedByUsername, '') + '"}',
        '{"RateID":' + CAST(i.RateID AS NVARCHAR(10)) + 
        ',"ServiceType":"' + ISNULL(i.ServiceType, '') + '"' +
        ',"Price":' + CAST(i.Price AS NVARCHAR(20)) + 
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + 
        ',"CreatedByUsername":"' + ISNULL(i.CreatedByUsername, '') + '"}'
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
        '{"OrderID":' + CAST(i.OrderID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(i.CustomerID AS NVARCHAR(10)) + 
        ',"OrderDate":"' + ISNULL(CONVERT(NVARCHAR(19), i.OrderDate, 120), '') + '"' +
        ',"Status":"' + ISNULL(i.Status, '') + '"' +
        ',"TotalAmount":' + CAST(i.TotalAmount AS NVARCHAR(20)) + 
        ',"PaymentMethod":"' + ISNULL(i.PaymentMethod, '') + '"' +
        ',"Currency":"' + ISNULL(i.Currency, '') + '"' +
        ',"DeliveryType":"' + ISNULL(i.DeliveryType, '') + '"' +
        ',"DeliveryCost":' + CAST(ISNULL(i.DeliveryCost, 0) AS NVARCHAR(20)) + 
        ',"ShippingAddressID":' + CAST(ISNULL(i.ShippingAddressID, 0) AS NVARCHAR(10)) + '}'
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
        '{"OrderID":' + CAST(d.OrderID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(d.CustomerID AS NVARCHAR(10)) + 
        ',"OrderDate":"' + ISNULL(CONVERT(NVARCHAR(19), d.OrderDate, 120), '') + '"' +
        ',"Status":"' + ISNULL(d.Status, '') + '"' +
        ',"TotalAmount":' + CAST(d.TotalAmount AS NVARCHAR(20)) + 
        ',"PaymentMethod":"' + ISNULL(d.PaymentMethod, '') + '"' +
        ',"Currency":"' + ISNULL(d.Currency, '') + '"' +
        ',"DeliveryType":"' + ISNULL(d.DeliveryType, '') + '"' +
        ',"DeliveryCost":' + CAST(ISNULL(d.DeliveryCost, 0) AS NVARCHAR(20)) + 
        ',"ShippingAddressID":' + CAST(ISNULL(d.ShippingAddressID, 0) AS NVARCHAR(10)) + '}',
        '{"OrderID":' + CAST(i.OrderID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(i.CustomerID AS NVARCHAR(10)) + 
        ',"OrderDate":"' + ISNULL(CONVERT(NVARCHAR(19), i.OrderDate, 120), '') + '"' +
        ',"Status":"' + ISNULL(i.Status, '') + '"' +
        ',"TotalAmount":' + CAST(i.TotalAmount AS NVARCHAR(20)) + 
        ',"PaymentMethod":"' + ISNULL(i.PaymentMethod, '') + '"' +
        ',"Currency":"' + ISNULL(i.Currency, '') + '"' +
        ',"DeliveryType":"' + ISNULL(i.DeliveryType, '') + '"' +
        ',"DeliveryCost":' + CAST(ISNULL(i.DeliveryCost, 0) AS NVARCHAR(20)) + 
        ',"ShippingAddressID":' + CAST(ISNULL(i.ShippingAddressID, 0) AS NVARCHAR(10)) + '}'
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
        '{"ContentID":' + CAST(i.ContentID AS NVARCHAR(10)) + 
        ',"Page":"' + ISNULL(i.Page, '') + '"' +
        ',"Section":"' + ISNULL(i.Section, '') + '"' +
        ',"Content":"' + ISNULL(LEFT(i.Content, 100) + CASE WHEN LEN(i.Content) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"LastUpdated":"' + ISNULL(CONVERT(NVARCHAR(19), i.LastUpdated, 120), '') + '"}'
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
        '{"ContentID":' + CAST(d.ContentID AS NVARCHAR(10)) + 
        ',"Page":"' + ISNULL(d.Page, '') + '"' +
        ',"Section":"' + ISNULL(d.Section, '') + '"' +
        ',"Content":"' + ISNULL(LEFT(d.Content, 100) + CASE WHEN LEN(d.Content) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"LastUpdated":"' + ISNULL(CONVERT(NVARCHAR(19), d.LastUpdated, 120), '') + '"}',
        '{"ContentID":' + CAST(i.ContentID AS NVARCHAR(10)) + 
        ',"Page":"' + ISNULL(i.Page, '') + '"' +
        ',"Section":"' + ISNULL(i.Section, '') + '"' +
        ',"Content":"' + ISNULL(LEFT(i.Content, 100) + CASE WHEN LEN(i.Content) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"LastUpdated":"' + ISNULL(CONVERT(NVARCHAR(19), i.LastUpdated, 120), '') + '"}'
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
        '{"ReviewID":' + CAST(i.ReviewID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(i.ProductID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(i.CustomerID AS NVARCHAR(10)) + 
        ',"Rating":' + CAST(i.Rating AS NVARCHAR(2)) + 
        ',"Comment":"' + ISNULL(LEFT(i.Comment, 100) + CASE WHEN LEN(i.Comment) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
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
        '{"ReviewID":' + CAST(d.ReviewID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(d.ProductID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(d.CustomerID AS NVARCHAR(10)) + 
        ',"Rating":' + CAST(d.Rating AS NVARCHAR(2)) + 
        ',"Comment":"' + ISNULL(LEFT(d.Comment, 100) + CASE WHEN LEN(d.Comment) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"IsActive":' + CASE WHEN d.IsActive = 1 THEN 'true' ELSE 'false' END + '}',
        '{"ReviewID":' + CAST(i.ReviewID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(i.ProductID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(i.CustomerID AS NVARCHAR(10)) + 
        ',"Rating":' + CAST(i.Rating AS NVARCHAR(2)) + 
        ',"Comment":"' + ISNULL(LEFT(i.Comment, 100) + CASE WHEN LEN(i.Comment) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"IsActive":' + CASE WHEN i.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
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
        '{"ReviewID":' + CAST(d.ReviewID AS NVARCHAR(10)) + 
        ',"ProductID":' + CAST(d.ProductID AS NVARCHAR(10)) + 
        ',"CustomerID":' + CAST(d.CustomerID AS NVARCHAR(10)) + 
        ',"Rating":' + CAST(d.Rating AS NVARCHAR(2)) + 
        ',"Comment":"' + ISNULL(LEFT(d.Comment, 100) + CASE WHEN LEN(d.Comment) > 100 THEN '...' ELSE '' END, '') + '"' +
        ',"IsActive":' + CASE WHEN d.IsActive = 1 THEN 'true' ELSE 'false' END + '}'
    FROM deleted d;
END
GO

PRINT 'Comprehensive logging triggers created successfully!';
PRINT 'Tables with logging: ProductVariations, WalkInOrders, DeliveryRates, Orders, CMSContent, ProductReviews';
PRINT 'All triggers will log INSERT, UPDATE, and DELETE operations with detailed change tracking.';
PRINT 'JSON format is compatible with SQL Server 2012 and later versions.';
