-- Contact Submissions Table
-- This table stores contact form submissions from the website

IF NOT EXISTS (SELECT *
FROM sysobjects
WHERE name='ContactSubmissions' AND xtype='U')
BEGIN
    CREATE TABLE ContactSubmissions
    (
        ID INT PRIMARY KEY IDENTITY(1,1),
        Name NVARCHAR(255) NOT NULL,
        Email NVARCHAR(255) NOT NULL,
        Message NVARCHAR(MAX) NOT NULL,
        CreatedAt DATETIME DEFAULT GETDATE(),
        Status NVARCHAR(50) DEFAULT 'new',
        UpdatedAt DATETIME DEFAULT GETDATE(),
        Response NVARCHAR(MAX) NULL,
        RespondedAt DATETIME NULL,
        RespondedBy NVARCHAR(255) NULL
    );

    -- Create indexes for better performance
    CREATE INDEX IX_ContactSubmissions_Email ON ContactSubmissions(Email);
    CREATE INDEX IX_ContactSubmissions_CreatedAt ON ContactSubmissions(CreatedAt);
    CREATE INDEX IX_ContactSubmissions_Status ON ContactSubmissions(Status);

    PRINT 'ContactSubmissions table created successfully.';
END
ELSE
BEGIN
    PRINT 'ContactSubmissions table already exists.';
END
