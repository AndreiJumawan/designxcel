const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
    server: process.env.DB_SERVER,
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function checkSchema() {
    let pool;
    try {
        pool = await sql.connect(dbConfig);
        console.log('Connected to database');

        const result = await pool.request().query(`
            SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'Products' 
            ORDER BY ORDINAL_POSITION
        `);
        
        console.log('\nProducts table columns:');
        result.recordset.forEach(col => {
            console.log(`- ${col.COLUMN_NAME}: ${col.DATA_TYPE} (${col.IS_NULLABLE === 'YES' ? 'nullable' : 'not null'})`);
        });

    } catch (err) {
        console.error('Database error:', err);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

checkSchema(); 