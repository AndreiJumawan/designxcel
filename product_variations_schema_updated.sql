-- Product Variations Database Schema for Microsoft SQL Server (MSSQL) - UPDATED
-- This schema supports product variations with images, colors, and quantities (MaterialType removed)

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
        -- UserID who created the variation

        -- Foreign key constraints
        FOREIGN KEY (ProductID) REFERENCES Products(ProductID) ON DELETE CASCADE,
        FOREIGN KEY (CreatedBy) REFERENCES Users(UserID) ON DELETE SET NULL
    );

    PRINT 'ProductVariations table created successfully.';
END
ELSE
BEGIN
    -- If table exists, check if MaterialType column exists and remove it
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

-- Create indexes for better performance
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

IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariations_CreatedAt' AND object_id = OBJECT_ID('ProductVariations'))
    CREATE INDEX IX_ProductVariations_CreatedAt ON ProductVariations(CreatedAt DESC);
GO

IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariations_Color' AND object_id = OBJECT_ID('ProductVariations'))
    CREATE INDEX IX_ProductVariations_Color ON ProductVariations(Color);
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

-- Create a view for products with their variations
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='vw_ProductsWithVariations' AND xtype='V')
BEGIN
    EXEC('CREATE VIEW vw_ProductsWithVariations AS
    SELECT 
        p.ProductID,
        p.Name as ProductName,
        p.Description,
        p.Price,
        p.StockQuantity,
        p.Category,
        p.ImageURL as ProductImageURL,
        p.DateAdded,
        p.IsActive as ProductIsActive,
        p.Dimensions,
        pv.VariationID,
        pv.VariationName,
        pv.Color,
        pv.Quantity as VariationQuantity,
        pv.VariationImageURL,
        pv.CreatedAt as VariationCreatedAt,
        pv.UpdatedAt as VariationUpdatedAt,
        pv.IsActive as VariationIsActive,
        u.FullName as CreatedByUser
    FROM Products p
    LEFT JOIN ProductVariations pv ON p.ProductID = pv.ProductID AND pv.IsActive = 1
    LEFT JOIN Users u ON pv.CreatedBy = u.UserID
    WHERE p.IsActive = 1');

    PRINT 'View vw_ProductsWithVariations created successfully.';
END
ELSE
BEGIN
    -- Drop and recreate view to remove MaterialType reference
    DROP VIEW vw_ProductsWithVariations;
    EXEC('CREATE VIEW vw_ProductsWithVariations AS
    SELECT 
        p.ProductID,
        p.Name as ProductName,
        p.Description,
        p.Price,
        p.StockQuantity,
        p.Category,
        p.ImageURL as ProductImageURL,
        p.DateAdded,
        p.IsActive as ProductIsActive,
        p.Dimensions,
        pv.VariationID,
        pv.VariationName,
        pv.Color,
        pv.Quantity as VariationQuantity,
        pv.VariationImageURL,
        pv.CreatedAt as VariationCreatedAt,
        pv.UpdatedAt as VariationUpdatedAt,
        pv.IsActive as VariationIsActive,
        u.FullName as CreatedByUser
    FROM Products p
    LEFT JOIN ProductVariations pv ON p.ProductID = pv.ProductID AND pv.IsActive = 1
    LEFT JOIN Users u ON pv.CreatedBy = u.UserID
    WHERE p.IsActive = 1');

    PRINT 'View vw_ProductsWithVariations updated successfully (MaterialType removed).';
END
GO

-- Create stored procedure for adding a product variation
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
        
        BEGIN TRY
            BEGIN TRANSACTION;
            
            -- Validate inputs
            IF @ProductID IS NULL OR @ProductID <= 0
            BEGIN
                RAISERROR(''ProductID is required and must be greater than 0'', 16, 1);
                RETURN;
            END
            
            IF @VariationName IS NULL OR LEN(TRIM(@VariationName)) = 0
            BEGIN
                RAISERROR(''VariationName is required'', 16, 1);
                RETURN;
            END
            
            IF @Quantity IS NULL OR @Quantity <= 0
            BEGIN
                RAISERROR(''Quantity must be greater than 0'', 16, 1);
                RETURN;
            END
            
            -- Check if product exists and is active
            IF NOT EXISTS (SELECT 1 FROM Products WHERE ProductID = @ProductID AND IsActive = 1)
            BEGIN
                RAISERROR(''Product not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Insert new variation
            INSERT INTO ProductVariations (
                ProductID, VariationName, Color, 
                Quantity, VariationImageURL, CreatedBy
            )
            VALUES (
                @ProductID, @VariationName, @Color, 
                @Quantity, @VariationImageURL, @CreatedBy
            );
            
            COMMIT TRANSACTION;
            
            SELECT SCOPE_IDENTITY() as NewVariationID;
            
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;
            
            THROW;
        END CATCH
    END');

    PRINT 'Stored procedure sp_AddProductVariation created successfully.';
END
ELSE
BEGIN
    -- Drop and recreate procedure to remove MaterialType parameter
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
        
        BEGIN TRY
            BEGIN TRANSACTION;
            
            -- Validate inputs
            IF @ProductID IS NULL OR @ProductID <= 0
            BEGIN
                RAISERROR(''ProductID is required and must be greater than 0'', 16, 1);
                RETURN;
            END
            
            IF @VariationName IS NULL OR LEN(TRIM(@VariationName)) = 0
            BEGIN
                RAISERROR(''VariationName is required'', 16, 1);
                RETURN;
            END
            
            IF @Quantity IS NULL OR @Quantity <= 0
            BEGIN
                RAISERROR(''Quantity must be greater than 0'', 16, 1);
                RETURN;
            END
            
            -- Check if product exists and is active
            IF NOT EXISTS (SELECT 1 FROM Products WHERE ProductID = @ProductID AND IsActive = 1)
            BEGIN
                RAISERROR(''Product not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Insert new variation
            INSERT INTO ProductVariations (
                ProductID, VariationName, Color, 
                Quantity, VariationImageURL, CreatedBy
            )
            VALUES (
                @ProductID, @VariationName, @Color, 
                @Quantity, @VariationImageURL, @CreatedBy
            );
            
            COMMIT TRANSACTION;
            
            SELECT SCOPE_IDENTITY() as NewVariationID;
            
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;
            
            THROW;
        END CATCH
    END');

    PRINT 'Stored procedure sp_AddProductVariation updated successfully (MaterialType removed).';
END
GO

-- Create stored procedure for updating a product variation
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_UpdateProductVariation' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_UpdateProductVariation
        @VariationID INT,
        @VariationName NVARCHAR(255),
        @Color NVARCHAR(100) = NULL,
        @Quantity INT = 1,
        @VariationImageURL NVARCHAR(500) = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        BEGIN TRY
            BEGIN TRANSACTION;
            
            -- Validate inputs
            IF @VariationID IS NULL OR @VariationID <= 0
            BEGIN
                RAISERROR(''VariationID is required and must be greater than 0'', 16, 1);
                RETURN;
            END
            
            IF @VariationName IS NULL OR LEN(TRIM(@VariationName)) = 0
            BEGIN
                RAISERROR(''VariationName is required'', 16, 1);
                RETURN;
            END
            
            IF @Quantity IS NULL OR @Quantity <= 0
            BEGIN
                RAISERROR(''Quantity must be greater than 0'', 16, 1);
                RETURN;
            END
            
            -- Check if variation exists and is active
            IF NOT EXISTS (SELECT 1 FROM ProductVariations WHERE VariationID = @VariationID AND IsActive = 1)
            BEGIN
                RAISERROR(''Variation not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Update variation
            UPDATE ProductVariations 
            SET VariationName = @VariationName,
                Color = @Color,
                Quantity = @Quantity,
                VariationImageURL = @VariationImageURL,
                UpdatedAt = GETDATE()
            WHERE VariationID = @VariationID;
            
            COMMIT TRANSACTION;
            
            SELECT @@ROWCOUNT as RowsAffected;
            
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;
            
            THROW;
        END CATCH
    END');

    PRINT 'Stored procedure sp_UpdateProductVariation created successfully.';
END
ELSE
BEGIN
    -- Drop and recreate procedure to remove MaterialType parameter
    DROP PROCEDURE sp_UpdateProductVariation;
    EXEC('CREATE PROCEDURE sp_UpdateProductVariation
        @VariationID INT,
        @VariationName NVARCHAR(255),
        @Color NVARCHAR(100) = NULL,
        @Quantity INT = 1,
        @VariationImageURL NVARCHAR(500) = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        BEGIN TRY
            BEGIN TRANSACTION;
            
            -- Validate inputs
            IF @VariationID IS NULL OR @VariationID <= 0
            BEGIN
                RAISERROR(''VariationID is required and must be greater than 0'', 16, 1);
                RETURN;
            END
            
            IF @VariationName IS NULL OR LEN(TRIM(@VariationName)) = 0
            BEGIN
                RAISERROR(''VariationName is required'', 16, 1);
                RETURN;
            END
            
            IF @Quantity IS NULL OR @Quantity <= 0
            BEGIN
                RAISERROR(''Quantity must be greater than 0'', 16, 1);
                RETURN;
            END
            
            -- Check if variation exists and is active
            IF NOT EXISTS (SELECT 1 FROM ProductVariations WHERE VariationID = @VariationID AND IsActive = 1)
            BEGIN
                RAISERROR(''Variation not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Update variation
            UPDATE ProductVariations 
            SET VariationName = @VariationName,
                Color = @Color,
                Quantity = @Quantity,
                VariationImageURL = @VariationImageURL,
                UpdatedAt = GETDATE()
            WHERE VariationID = @VariationID;
            
            COMMIT TRANSACTION;
            
            SELECT @@ROWCOUNT as RowsAffected;
            
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;
            
            THROW;
        END CATCH
    END');

    PRINT 'Stored procedure sp_UpdateProductVariation updated successfully (MaterialType removed).';
END
GO

-- Create stored procedure for deleting a product variation (soft delete)
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_DeleteProductVariation' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_DeleteProductVariation
        @VariationID INT
    AS
    BEGIN
        SET NOCOUNT ON;
        
        -- Validate inputs
        IF @VariationID IS NULL OR @VariationID <= 0
        BEGIN
            RAISERROR(''VariationID is required and must be greater than 0'', 16, 1);
            RETURN;
        END
        
        -- Soft delete variation
        UPDATE ProductVariations 
        SET IsActive = 0, UpdatedAt = GETDATE()
        WHERE VariationID = @VariationID;
        
        SELECT @@ROWCOUNT as RowsAffected;
    END');

    PRINT 'Stored procedure sp_DeleteProductVariation created successfully.';
END
ELSE
BEGIN
    PRINT 'Stored procedure sp_DeleteProductVariation already exists.';
END
GO

-- Create stored procedure for getting product variations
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
            -- Get all variations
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
            -- Get variations for specific product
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
    -- Drop and recreate procedure to remove MaterialType reference
    DROP PROCEDURE sp_GetProductVariations;
    EXEC('CREATE PROCEDURE sp_GetProductVariations
        @ProductID INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        
        IF @ProductID IS NULL OR @ProductID <= 0
        BEGIN
            -- Get all variations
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
            -- Get variations for specific product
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

    PRINT 'Stored procedure sp_GetProductVariations updated successfully (MaterialType removed).';
END
GO

-- Create trigger to update UpdatedAt timestamp
IF NOT EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductVariations_UpdateTimestamp')
BEGIN
    EXEC('CREATE TRIGGER TR_ProductVariations_UpdateTimestamp
    ON ProductVariations
    AFTER UPDATE
    AS
    BEGIN
        UPDATE ProductVariations 
        SET UpdatedAt = GETDATE()
        FROM ProductVariations pv
        INNER JOIN inserted i ON pv.VariationID = i.VariationID;
    END');

    PRINT 'Trigger TR_ProductVariations_UpdateTimestamp created successfully.';
END
ELSE
BEGIN
    PRINT 'Trigger TR_ProductVariations_UpdateTimestamp already exists.';
END
GO

-- Insert sample data for testing (only if no variations exist)
IF NOT EXISTS (SELECT *
FROM ProductVariations)
BEGIN
    -- Get the first product ID for sample data
    DECLARE @SampleProductID INT;
    SELECT TOP 1
        @SampleProductID = ProductID
    FROM Products
    WHERE IsActive = 1;

    IF @SampleProductID IS NOT NULL
    BEGIN
        INSERT INTO ProductVariations
            (ProductID, VariationName, Color, Quantity, CreatedBy)
        VALUES
            (@SampleProductID, 'Red Variation', 'Red', 5, 1),
            (@SampleProductID, 'Blue Variation', 'Blue', 3, 1),
            (@SampleProductID, 'Black Variation', 'Black', 10, 1);

        PRINT 'Sample product variations inserted successfully.';
    END
END
GO

PRINT 'Product Variations schema setup completed successfully!';
PRINT 'Tables: ProductVariations (MaterialType field removed)';
PRINT 'Views: vw_ProductsWithVariations (MaterialType field removed)';
PRINT 'Stored Procedures: sp_AddProductVariation, sp_UpdateProductVariation, sp_DeleteProductVariation, sp_GetProductVariations (MaterialType removed)';
PRINT 'Triggers: TR_ProductVariations_UpdateTimestamp';
PRINT 'Sample data has been inserted for testing.';
