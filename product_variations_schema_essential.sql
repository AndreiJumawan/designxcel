-- Product Variations Database Schema - ESSENTIAL VERSION
-- This schema removes MaterialType field and includes only essential components

-- Create ProductVariations table
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='ProductVariations' AND xtype='U')
BEGIN
    CREATE TABLE ProductVariations
    (
        VariationID INT IDENTITY(1,1) PRIMARY KEY,
        ProductID INT NOT NULL,
        VariationName NVARCHAR(255) NOT NULL,
        Color NVARCHAR(100) NULL,
        Quantity INT NOT NULL DEFAULT 1,
        VariationImageURL NVARCHAR(500) NULL,
        CreatedAt DATETIME2 DEFAULT GETDATE(),
        UpdatedAt DATETIME2 DEFAULT GETDATE(),
        IsActive BIT NOT NULL DEFAULT(1),
        CreatedBy INT NULL,

        FOREIGN KEY (ProductID) REFERENCES Products(ProductID) ON DELETE CASCADE,
        FOREIGN KEY (CreatedBy) REFERENCES Users(UserID) ON DELETE SET NULL
    );

    PRINT 'ProductVariations table created successfully.';
END
ELSE
BEGIN
    -- Remove MaterialType column if it exists
    IF EXISTS (SELECT *
    FROM sys.columns
    WHERE object_id = OBJECT_ID('ProductVariations') AND name = 'MaterialType')
    BEGIN
        ALTER TABLE ProductVariations DROP COLUMN MaterialType;
        PRINT 'MaterialType column removed from ProductVariations table.';
    END
    ELSE
    BEGIN
        PRINT 'ProductVariations table already exists without MaterialType column.';
    END
END
GO

-- Essential indexes only
IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariations_ProductID' AND object_id = OBJECT_ID('ProductVariations'))
    CREATE INDEX IX_ProductVariations_ProductID ON ProductVariations(ProductID);
GO

IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariations_IsActive' AND object_id = OBJECT_ID('ProductVariations'))
    CREATE INDEX IX_ProductVariations_IsActive ON ProductVariations(IsActive);
GO

-- Remove MaterialType index if it exists
IF EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariations_MaterialType' AND object_id = OBJECT_ID('ProductVariations'))
BEGIN
    DROP INDEX IX_ProductVariations_MaterialType ON ProductVariations;
    PRINT 'MaterialType index removed.';
END
GO

-- Essential stored procedure for adding variations
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_AddProductVariation' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_AddProductVariation
        @ProductID INT,
        @VariationName NVARCHAR(255),
        @Color NVARCHAR(100) = NULL,
        @Quantity INT = 1,
        @VariationImageURL NVARCHAR(500) = NULL,
        @CreatedBy INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedBy)
        VALUES (@ProductID, @VariationName, @Color, @Quantity, @VariationImageURL, @CreatedBy);
        
        SELECT SCOPE_IDENTITY() as NewVariationID;
    END');

    PRINT 'Stored procedure sp_AddProductVariation created successfully.';
END
ELSE
BEGIN
    -- Update existing procedure to remove MaterialType
    DROP PROCEDURE sp_AddProductVariation;
    EXEC('CREATE PROCEDURE sp_AddProductVariation
        @ProductID INT,
        @VariationName NVARCHAR(255),
        @Color NVARCHAR(100) = NULL,
        @Quantity INT = 1,
        @VariationImageURL NVARCHAR(500) = NULL,
        @CreatedBy INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        INSERT INTO ProductVariations (ProductID, VariationName, Color, Quantity, VariationImageURL, CreatedBy)
        VALUES (@ProductID, @VariationName, @Color, @Quantity, @VariationImageURL, @CreatedBy);
        
        SELECT SCOPE_IDENTITY() as NewVariationID;
    END');

    PRINT 'Stored procedure sp_AddProductVariation updated successfully.';
END
GO

-- Essential stored procedure for getting variations
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_GetProductVariations' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_GetProductVariations
        @ProductID INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        IF @ProductID IS NULL OR @ProductID <= 0
        BEGIN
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
            WHERE pv.IsActive = 1 AND p.IsActive = 1
            ORDER BY p.Name, pv.CreatedAt DESC;
        END
        ELSE
        BEGIN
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
            WHERE pv.ProductID = @ProductID 
            AND pv.IsActive = 1 
            AND p.IsActive = 1
            ORDER BY pv.CreatedAt DESC;
        END
    END');

    PRINT 'Stored procedure sp_GetProductVariations created successfully.';
END
ELSE
BEGIN
    -- Update existing procedure to remove MaterialType
    DROP PROCEDURE sp_GetProductVariations;
    EXEC('CREATE PROCEDURE sp_GetProductVariations
        @ProductID INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        IF @ProductID IS NULL OR @ProductID <= 0
        BEGIN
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
            WHERE pv.IsActive = 1 AND p.IsActive = 1
            ORDER BY p.Name, pv.CreatedAt DESC;
        END
        ELSE
        BEGIN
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
            WHERE pv.ProductID = @ProductID 
            AND pv.IsActive = 1 
            AND p.IsActive = 1
            ORDER BY pv.CreatedAt DESC;
        END
    END');

    PRINT 'Stored procedure sp_GetProductVariations updated successfully.';
END
GO

PRINT 'Product Variations schema setup completed successfully!';
PRINT 'MaterialType field has been removed from all components.';
