//config\db.js

const mysql = require('mysql2/promise');
require('dotenv').config();

// Create connection pool using credentials from .env
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER ,
    password: process.env.DB_PASSWORD, //แก้ใน .env file ตรง DB_PASSWORD เป็น Psswordของคุณ
    database: process.env.DB_NAME, //แก้ใน .env file ตรง DB_NAME
    waitForConnections: true,
    connectionLimit: 10, // Max 10 active connections at once
    queueLimit: 0
});

// Test the connection immediately when the server boots
pool.getConnection()
    .then((connection) => {
        console.log('✅ Connected to MySQL database successfully!');
        connection.release(); // Put connection back in the pool
    })
    .catch((err) => {
        console.error('❌ Failed to connect to MySQL database:');
        console.error(err.message);
    });

module.exports = pool;