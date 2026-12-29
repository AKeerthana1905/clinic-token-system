
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';

// Load the backend .env file
dotenv.config({
    path: fileURLToPath(new URL('../.env', import.meta.url))
});

// Check required configuration
const required = [
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_NAME'
];

for (const key of required) {
    if (process.env[key] === undefined || process.env[key] === '') {
        throw new Error(`Missing environment variable: ${key}`);
    }
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    allowPublicKeyRetrieval: true
});

// Verify MySQL connection
try {
    const connection = await pool.getConnection();
    console.log('MySQL connected successfully!');
    connection.release();
} catch (error) {
    console.error('MySQL connection failed:', error.message);
    process.exit(1);
}

export default pool;
