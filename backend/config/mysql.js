
const mysql = require('mysql2/promise');
const fs = require('node:fs');
const path = require('node:path');

const pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,

    serverPublicKey: fs.readFileSync(
        path.join(__dirname, 'mysql-public-key.pem'),
        'utf8'
    ),
    allowPublicKeyRetrieval: false,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    supportBigNumbers: true,
    bigNumberStrings: true,
    dateStrings: true
});

module.exports = pool;
;