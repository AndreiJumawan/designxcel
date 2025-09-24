-- Product Variations Database Schema - CORRECTED VERSION
-- This schema removes MaterialType field completely and includes material requirements tracking

USE DesignXcelDB;
GO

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

-- Add MaterialRequirements column to track required materials for variations
IF NOT EXISTS (SELECT *
FROM sys.columns
WHERE object_id = OBJECT_ID('ProductVariations') AND name = 'MaterialRequirements')
BEGIN
    ALTER TABLE ProductVariations 
    ADD MaterialRequirements NVARCHAR(MAX) NULL;

    PRINT 'Added MaterialRequirements column to ProductVariations table.';
END
ELSE
BEGIN
    PRINT 'MaterialRequirements column already exists in ProductVariations table.';
END
GO

-- Create ProductVariationMaterials table to track materials required for each variation
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='ProductVariationMaterials' AND xtype='U')
BEGIN
    CREATE TABLE ProductVariationMaterials
    (
        VariationMaterialID INT IDENTITY(1,1) PRIMARY KEY,
        VariationID INT NOT NULL,
        MaterialID INT NOT NULL,
        QuantityRequired DECIMAL(10,2) NOT NULL DEFAULT 1.0,
        CreatedAt DATETIME2 DEFAULT GETDATE(),
        UpdatedAt DATETIME2 DEFAULT GETDATE(),
        IsActive BIT NOT NULL DEFAULT(1),

        -- Foreign key constraints
        FOREIGN KEY (VariationID) REFERENCES ProductVariations(VariationID) ON DELETE CASCADE,
        FOREIGN KEY (MaterialID) REFERENCES RawMaterials(MaterialID) ON DELETE CASCADE,

        -- Unique constraint to prevent duplicate material assignments
        UNIQUE(VariationID, MaterialID)
    );

    PRINT 'ProductVariationMaterials table created successfully.';
END
ELSE
BEGIN
    PRINT 'ProductVariationMaterials table already exists.';
END
GO

-- Create indexes for better performance
IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariationMaterials_VariationID' AND object_id = OBJECT_ID('ProductVariationMaterials'))
    CREATE INDEX IX_ProductVariationMaterials_VariationID ON ProductVariationMaterials(VariationID);
GO

IF NOT EXISTS (SELECT *
FROM sys.indexes
WHERE name='IX_ProductVariationMaterials_MaterialID' AND object_id = OBJECT_ID('ProductVariationMaterials'))
    CREATE INDEX IX_ProductVariationMaterials_MaterialID ON ProductVariationMaterials(MaterialID);
GO

-- Update stored procedure for adding variations (remove MaterialType)
IF EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_AddProductVariation' AND xtype='P')
BEGIN
    DROP PROCEDURE sp_AddProductVariation;
END
GO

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
GO

-- Update stored procedure for getting variations (remove MaterialType)
IF EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_GetProductVariations' AND xtype='P')
BEGIN
    DROP PROCEDURE sp_GetProductVariations;
END
GO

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
GO

-- Create stored procedure for adding materials to a variation
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_AddVariationMaterial' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_AddVariationMaterial
        @VariationID INT,
        @MaterialID INT,
        @QuantityRequired DECIMAL(10,2) = 1.0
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
            
            IF @MaterialID IS NULL OR @MaterialID <= 0
            BEGIN
                RAISERROR(''MaterialID is required and must be greater than 0'', 16, 1);
                RETURN;
            END
            
            IF @QuantityRequired IS NULL OR @QuantityRequired <= 0
            BEGIN
                RAISERROR(''QuantityRequired must be greater than 0'', 16, 1);
                RETURN;
            END
            
            -- Check if variation exists and is active
            IF NOT EXISTS (SELECT 1 FROM ProductVariations WHERE VariationID = @VariationID AND IsActive = 1)
            BEGIN
                RAISERROR(''Variation not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Check if material exists and is active
            IF NOT EXISTS (SELECT 1 FROM RawMaterials WHERE MaterialID = @MaterialID AND IsActive = 1)
            BEGIN
                RAISERROR(''Material not found or inactive'', 16, 1);
                RETURN;
            END
            
            -- Insert or update material requirement
            IF EXISTS (SELECT 1 FROM ProductVariationMaterials WHERE VariationID = @VariationID AND MaterialID = @MaterialID)
            BEGIN
                UPDATE ProductVariationMaterials 
                SET QuantityRequired = @QuantityRequired, UpdatedAt = GETDATE()
                WHERE VariationID = @VariationID AND MaterialID = @MaterialID;
            END
            ELSE
            BEGIN
                INSERT INTO ProductVariationMaterials (VariationID, MaterialID, QuantityRequired)
                VALUES (@VariationID, @MaterialID, @QuantityRequired);
            END
            
            COMMIT TRANSACTION;
            
            SELECT @@ROWCOUNT as RowsAffected;
            
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;
            
            THROW;
        END CATCH
    END');

    PRINT 'Stored procedure sp_AddVariationMaterial created successfully.';
END
ELSE
BEGIN
    PRINT 'Stored procedure sp_AddVariationMaterial already exists.';
END
GO

-- Create stored procedure for getting materials required for a variation
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_GetVariationMaterials' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_GetVariationMaterials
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
        
        -- Get materials required for the variation
        SELECT 
            pvm.VariationMaterialID,
            pvm.VariationID,
            pvm.MaterialID,
            rm.Name as MaterialName,
            rm.Unit as MaterialUnit,
            rm.QuantityAvailable as MaterialStock,
            pvm.QuantityRequired,
            pvm.CreatedAt,
            pvm.UpdatedAt,
            pvm.IsActive
        FROM ProductVariationMaterials pvm
        INNER JOIN RawMaterials rm ON pvm.MaterialID = rm.MaterialID
        WHERE pvm.VariationID = @VariationID 
        AND pvm.IsActive = 1 
        AND rm.IsActive = 1
        ORDER BY rm.Name;
    END');

    PRINT 'Stored procedure sp_GetVariationMaterials created successfully.';
END
ELSE
BEGIN
    PRINT 'Stored procedure sp_GetVariationMaterials already exists.';
END
GO

-- Create stored procedure for calculating material requirements when adding quantity to variation
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='sp_CalculateVariationMaterialRequirements' AND xtype='P')
BEGIN
    EXEC('CREATE PROCEDURE sp_CalculateVariationMaterialRequirements
        @VariationID INT,
        @AdditionalQuantity INT
    AS
    BEGIN
        SET NOCOUNT ON;
        
        -- Validate inputs
        IF @VariationID IS NULL OR @VariationID <= 0
        BEGIN
            RAISERROR(''VariationID is required and must be greater than 0'', 16, 1);
            RETURN;
        END
        
        IF @AdditionalQuantity IS NULL OR @AdditionalQuantity <= 0
        BEGIN
            RAISERROR(''AdditionalQuantity must be greater than 0'', 16, 1);
            RETURN;
        END
        
        -- Get current variation details
        DECLARE @ProductID INT;
        SELECT @ProductID = ProductID FROM ProductVariations WHERE VariationID = @VariationID AND IsActive = 1;
        
        IF @ProductID IS NULL
        BEGIN
            RAISERROR(''Variation not found or inactive'', 16, 1);
            RETURN;
        END
        
        -- Get materials required for the original product
        SELECT 
            pm.MaterialID,
            rm.Name as MaterialName,
            rm.Unit as MaterialUnit,
            rm.QuantityAvailable as MaterialStock,
            pm.QuantityRequired as BaseQuantityRequired,
            (pm.QuantityRequired * @AdditionalQuantity) as TotalQuantityRequired,
            CASE 
                WHEN rm.QuantityAvailable >= (pm.QuantityRequired * @AdditionalQuantity) 
                THEN ''Available'' 
                ELSE ''Insufficient Stock'' 
            END as StockStatus
        FROM ProductMaterials pm
        INNER JOIN RawMaterials rm ON pm.MaterialID = rm.MaterialID
        WHERE pm.ProductID = @ProductID 
        AND pm.IsActive = 1 
        AND rm.IsActive = 1
        ORDER BY rm.Name;
    END');

    PRINT 'Stored procedure sp_CalculateVariationMaterialRequirements created successfully.';
END
ELSE
BEGIN
    PRINT 'Stored procedure sp_CalculateVariationMaterialRequirements already exists.';
END
GO

-- Create trigger to update UpdatedAt timestamp for ProductVariationMaterials
IF NOT EXISTS (SELECT *
FROM sys.triggers
WHERE name = 'TR_ProductVariationMaterials_UpdateTimestamp')
BEGIN
    EXEC('CREATE TRIGGER TR_ProductVariationMaterials_UpdateTimestamp
    ON ProductVariationMaterials
    AFTER UPDATE
    AS
    BEGIN
        UPDATE ProductVariationMaterials 
        SET UpdatedAt = GETDATE()
        FROM ProductVariationMaterials pvm
        INNER JOIN inserted i ON pvm.VariationMaterialID = i.VariationMaterialID;
    END');

    PRINT 'Trigger TR_ProductVariationMaterials_UpdateTimestamp created successfully.';
END
ELSE
BEGIN
    PRINT 'Trigger TR_ProductVariationMaterials_UpdateTimestamp already exists.';
END
GO

-- Update view for variations with their material requirements (remove MaterialType)
IF EXISTS (SELECT *
FROM sysobjects
WHERE name='vw_VariationsWithMaterials' AND xtype='V')
BEGIN
    DROP VIEW vw_VariationsWithMaterials;
END
GO

EXEC('CREATE VIEW vw_VariationsWithMaterials AS
SELECT 
    pv.VariationID,
    pv.ProductID,
    p.Name as ProductName,
    pv.VariationName,
    pv.Color,
    pv.Quantity as VariationQuantity,
    pv.VariationImageURL,
    pv.CreatedAt as VariationCreatedAt,
    pv.UpdatedAt as VariationUpdatedAt,
    pv.IsActive as VariationIsActive,
    u.FullName as CreatedByUser,
    -- Material requirements summary
    STUFF((
        SELECT '', '' + rm.Name + '' ('' + CAST(pvm.QuantityRequired as VARCHAR(10)) + '' '' + ISNULL(rm.Unit, '''') + '')''
        FROM ProductVariationMaterials pvm
        INNER JOIN RawMaterials rm ON pvm.MaterialID = rm.MaterialID
        WHERE pvm.VariationID = pv.VariationID 
        AND pvm.IsActive = 1 
        AND rm.IsActive = 1
        FOR XML PATH('''')
    ), 1, 2, '''') as MaterialRequirements
FROM ProductVariations pv
INNER JOIN Products p ON pv.ProductID = p.ProductID
LEFT JOIN Users u ON pv.CreatedBy = u.UserID
WHERE pv.IsActive = 1 AND p.IsActive = 1');
GO

PRINT 'Product Variations Material Requirements schema setup completed successfully!';
PRINT 'MaterialType field has been completely removed from all components.';
PRINT 'New Tables: ProductVariationMaterials';
PRINT 'New Columns: MaterialRequirements in ProductVariations';
PRINT 'Updated Stored Procedures: sp_AddProductVariation, sp_GetProductVariations';
PRINT 'New Stored Procedures: sp_AddVariationMaterial, sp_GetVariationMaterials, sp_CalculateVariationMaterialRequirements';
PRINT 'Updated Views: vw_VariationsWithMaterials';
PRINT 'New Triggers: TR_ProductVariationMaterials_UpdateTimestamp';

