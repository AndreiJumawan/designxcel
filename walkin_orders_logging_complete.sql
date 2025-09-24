-- Complete WalkInOrders Logging Setup
-- This script ensures the WalkInOrders table has the correct structure and creates logging triggers

USE DesignXcelDB;
GO

-- Step 1: Ensure WalkInOrders table has the correct structure
-- Check if the table exists and has the correct primary key
IF NOT EXISTS (SELECT *
FROM sys.tables
WHERE name = 'WalkInOrders')
BEGIN
    -- Create WalkInOrders table if it doesn't exist
    CREATE TABLE WalkInOrders
    (
        WalkInOrderID INT IDENTITY(1,1) PRIMARY KEY,
        CustomerName NVARCHAR(255) NOT NULL,
        Address NVARCHAR(MAX) NULL,
        ContactNumber NVARCHAR(100) NULL,
        ContactEmail NVARCHAR(255) NULL,
        OrderedProducts NVARCHAR(MAX) NULL,
        Discount DECIMAL(10,2) NULL DEFAULT(0),
        TotalAmount DECIMAL(10,2) NOT NULL,
        Status NVARCHAR(50) NOT NULL DEFAULT('Processing'),
        ExpectedArrival DATETIME NULL,
        CompletedAt DATETIME NULL,
        CreatedAt DATETIME NOT NULL DEFAULT(GETDATE()),
        DeliveryType NVARCHAR(20) NOT NULL DEFAULT('pickup')
    );

    PRINT 'WalkInOrders table created successfully.';
END
ELSE
BEGIN
    -- Check if the primary key is correct
    IF NOT EXISTS (SELECT *
    FROM sys.columns
    WHERE object_id = OBJECT_ID('WalkInOrders') AND name = 'WalkInOrderID')
    BEGIN
        -- If the table exists but has wrong primary key name, we need to handle this carefully
        PRINT 'Warning: WalkInOrders table exists but may have incorrect primary key name.';
        PRINT 'Please verify the table structure before proceeding.';
    END
    ELSE
    BEGIN
        PRINT 'WalkInOrders table structure verified.';
    END
END
GO

-- Step 2: Add DeliveryType column if it doesn't exist
IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('WalkInOrders') AND name = 'DeliveryType')
BEGIN
    ALTER TABLE WalkInOrders ADD DeliveryType NVARCHAR(20) NOT NULL DEFAULT('pickup');
    PRINT 'Added DeliveryType column to WalkInOrders table.';
END
ELSE
BEGIN
    PRINT 'DeliveryType column already exists in WalkInOrders table.';
END
GO

-- Step 3: Add constraints if they don't exist
IF NOT EXISTS (SELECT 1
FROM sys.check_constraints
WHERE name = 'CHK_WalkInOrders_Status' AND parent_object_id = OBJECT_ID('WalkInOrders'))
BEGIN
    ALTER TABLE WalkInOrders WITH NOCHECK
    ADD CONSTRAINT CHK_WalkInOrders_Status
    CHECK (Status IN ('Processing', 'On delivery', 'Completed'));
    PRINT 'Added status constraint to WalkInOrders table.';
END
ELSE
BEGIN
    PRINT 'Status constraint already exists on WalkInOrders table.';
END
GO

IF NOT EXISTS (SELECT 1
FROM sys.check_constraints
WHERE name = 'CHK_WalkInOrders_DeliveryType' AND parent_object_id = OBJECT_ID('WalkInOrders'))
BEGIN
    ALTER TABLE WalkInOrders WITH NOCHECK
    ADD CONSTRAINT CHK_WalkInOrders_DeliveryType
    CHECK (DeliveryType IN ('pickup', 'delivery'));
    PRINT 'Added delivery type constraint to WalkInOrders table.';
END
ELSE
BEGIN
    PRINT 'Delivery type constraint already exists on WalkInOrders table.';
END
GO

-- Step 4: Ensure ActivityLogs table has required columns
IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('ActivityLogs') AND name = 'NewValues')
BEGIN
    ALTER TABLE ActivityLogs ADD NewValues NVARCHAR(MAX) NULL;
    PRINT 'Added NewValues column to ActivityLogs table.';
END
ELSE
BEGIN
    PRINT 'NewValues column already exists in ActivityLogs table.';
END
GO

IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('ActivityLogs') AND name = 'OldValues')
BEGIN
    ALTER TABLE ActivityLogs ADD OldValues NVARCHAR(MAX) NULL;
    PRINT 'Added OldValues column to ActivityLogs table.';
END
ELSE
BEGIN
    PRINT 'OldValues column already exists in ActivityLogs table.';
END
GO

-- Step 5: Ensure GetCurrentUserID function exists
IF NOT EXISTS (SELECT *
FROM sys.objects
WHERE object_id = OBJECT_ID(N'[dbo].[GetCurrentUserID]') AND type in (N'FN', N'IF', N'TF', N'FS', N'FT'))
BEGIN
    EXEC('CREATE FUNCTION dbo.GetCurrentUserID()
    RETURNS INT
    AS
    BEGIN
        -- For now, return 1 (Admin user) - in production, this should be passed from the application
        RETURN 1;
    END');
    PRINT 'Created GetCurrentUserID function.';
END
ELSE
BEGIN
    PRINT 'GetCurrentUserID function already exists.';
END
GO

-- Step 6: Create INSERT trigger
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
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), i.ExpectedArrival, 120), '') + '"' +
        ',"CompletedAt":"' + ISNULL(CONVERT(NVARCHAR(19), i.CompletedAt, 120), '') + '"' +
        ',"CreatedAt":"' + ISNULL(CONVERT(NVARCHAR(19), i.CreatedAt, 120), '') + '"}'
    FROM inserted i;
END
GO

PRINT 'WalkInOrders INSERT trigger created successfully!';

-- Step 7: Create UPDATE trigger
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
        CASE 
            WHEN d.Status != i.Status THEN ' (Status changed from ' + d.Status + ' to ' + i.Status + ')'
            WHEN d.TotalAmount != i.TotalAmount THEN ' (Amount changed from ₱' + CAST(d.TotalAmount AS NVARCHAR(20)) + ' to ₱' + CAST(i.TotalAmount AS NVARCHAR(20)) + ')'
            ELSE ' (Order details updated)'
        END,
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
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), d.ExpectedArrival, 120), '') + '"' +
        ',"CompletedAt":"' + ISNULL(CONVERT(NVARCHAR(19), d.CompletedAt, 120), '') + '"' +
        ',"CreatedAt":"' + ISNULL(CONVERT(NVARCHAR(19), d.CreatedAt, 120), '') + '"}',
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
        ',"ExpectedArrival":"' + ISNULL(CONVERT(NVARCHAR(19), i.ExpectedArrival, 120), '') + '"' +
        ',"CompletedAt":"' + ISNULL(CONVERT(NVARCHAR(19), i.CompletedAt, 120), '') + '"' +
        ',"CreatedAt":"' + ISNULL(CONVERT(NVARCHAR(19), i.CreatedAt, 120), '') + '"}'
    FROM inserted i
        INNER JOIN deleted d ON i.WalkInOrderID = d.WalkInOrderID
    WHERE 
        -- Only log if there are actual changes
        d.CustomerName != i.CustomerName OR
        d.Address != i.Address OR
        d.ContactNumber != i.ContactNumber OR
        d.ContactEmail != i.ContactEmail OR
        d.OrderedProducts != i.OrderedProducts OR
        d.Discount != i.Discount OR
        d.TotalAmount != i.TotalAmount OR
        d.Status != i.Status OR
        d.DeliveryType != i.DeliveryType OR
        d.ExpectedArrival != i.ExpectedArrival OR
        d.CompletedAt != i.CompletedAt;
END
GO

PRINT 'WalkInOrders UPDATE trigger created successfully!';

-- Step 8: Create indexes for better performance
IF NOT EXISTS (SELECT 1
FROM sys.indexes
WHERE name = 'IX_WalkInOrders_Status' AND object_id = OBJECT_ID('WalkInOrders'))
BEGIN
    CREATE INDEX IX_WalkInOrders_Status ON WalkInOrders(Status);
    PRINT 'Created index on Status column.';
END
ELSE
BEGIN
    PRINT 'Index on Status column already exists.';
END
GO

IF NOT EXISTS (SELECT 1
FROM sys.indexes
WHERE name = 'IX_WalkInOrders_CreatedAt' AND object_id = OBJECT_ID('WalkInOrders'))
BEGIN
    CREATE INDEX IX_WalkInOrders_CreatedAt ON WalkInOrders(CreatedAt DESC);
    PRINT 'Created index on CreatedAt column.';
END
ELSE
BEGIN
    PRINT 'Index on CreatedAt column already exists.';
END
GO

IF NOT EXISTS (SELECT 1
FROM sys.indexes
WHERE name = 'IX_WalkInOrders_DeliveryType' AND object_id = OBJECT_ID('WalkInOrders'))
BEGIN
    CREATE INDEX IX_WalkInOrders_DeliveryType ON WalkInOrders(DeliveryType);
    PRINT 'Created index on DeliveryType column.';
END
ELSE
BEGIN
    PRINT 'Index on DeliveryType column already exists.';
END
GO

PRINT '';
PRINT 'WalkInOrders logging setup completed successfully!';
PRINT 'Summary:';
PRINT '1. WalkInOrders table structure verified/created';
PRINT '2. Required constraints added';
PRINT '3. ActivityLogs table updated with NewValues and OldValues columns';
PRINT '4. GetCurrentUserID function created/verified';
PRINT '5. INSERT trigger created for WalkInOrders';
PRINT '6. UPDATE trigger created for WalkInOrders';
PRINT '7. Performance indexes created';
PRINT '';
PRINT 'The triggers will now log all INSERT and UPDATE operations on the WalkInOrders table.';
