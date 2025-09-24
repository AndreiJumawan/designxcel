-- Product Variations Database Schema Update for Material Requirements
-- This schema adds material tracking capabilities to product variations

-- First, let's check if we need to add any new columns to ProductVariations table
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

-- Create view for variations with their material requirements
IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='vw_VariationsWithMaterials' AND xtype='V')
BEGIN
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

    PRINT 'View vw_VariationsWithMaterials created successfully.';
END
ELSE
BEGIN
    PRINT 'View vw_VariationsWithMaterials already exists.';
END
GO

PRINT 'Product Variations Material Requirements schema setup completed successfully!';
PRINT 'New Tables: ProductVariationMaterials';
PRINT 'New Columns: MaterialRequirements in ProductVariations';
PRINT 'New Stored Procedures: sp_AddVariationMaterial, sp_GetVariationMaterials, sp_CalculateVariationMaterialRequirements';
PRINT 'New Views: vw_VariationsWithMaterials';
PRINT 'New Triggers: TR_ProductVariationMaterials_UpdateTimestamp';
