-- WalkInOrders Update Logging Trigger
-- This trigger logs updates to WalkInOrders table

USE DesignXcelDB;
GO

-- Drop the existing trigger if it exists
IF EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_WalkInOrders_Update_Log')
    DROP TRIGGER TR_WalkInOrders_Update_Log;
GO

-- Create the update trigger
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

PRINT 'WalkInOrders Update Logging Trigger created successfully!';
