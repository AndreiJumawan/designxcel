-- Corrected WalkInOrders Insert Logging Trigger
-- This trigger uses the correct column name: BulkOrderID (not WalkInOrderID)

USE DesignXcelDB;
GO

-- Drop the existing trigger if it exists
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_WalkInOrders_Insert_Log')
    DROP TRIGGER TR_WalkInOrders_Insert_Log;
GO

-- Create the corrected trigger with BulkOrderID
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
        i.BulkOrderID,
        'Added new walk-in order for customer: ' + i.CustomerName + ' (Amount: ₱' + CAST(i.TotalAmount AS NVARCHAR(20)) + ')',
        '{"BulkOrderID":' + CAST(i.BulkOrderID AS NVARCHAR(10)) + 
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

PRINT 'WalkInOrders Insert Logging Trigger created successfully with BulkOrderID!';
