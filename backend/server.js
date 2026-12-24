
require('dotenv').config();
const neo4jRoutes = require('./routes/neo4jRoutes');
const express = require('express');
const cors = require('cors');
const studentsRoutes = require('./routes/studentsRoutes');
const mysqlPool = require('./config/mysql');
const { connectMongoDB } = require('./config/mongodb');
const { driver, connectNeo4j } = require('./config/neo4j');
const announcementsRoutes = require('./routes/announcementsRoutes');
const app = express();

app.use('/api/neo4j', neo4jRoutes);
app.use('/api/students', studentsRoutes);
app.use(cors());
app.use(express.json());
app.use('/api/students', studentsRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/neo4j', neo4jRoutes);
app.get('/', (req, res) => {
    res.json({
        message: 'StudentHub API is running'
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        databases: {
            mysql: 'Connected',
            mongodb: 'Connected',
            neo4j: 'Connected'
        }
    });
});

async function startServer() {
    try {
        // Test MySQL
        await mysqlPool.query('SELECT 1');
        console.log('MySQL connected successfully');

        // Connect MongoDB
        await connectMongoDB();

        // Connect Neo4j
        await connectNeo4j();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`StudentHub API running on port ${PORT}`);
        });

    } catch (error) {
        console.error('Database connection error:', error.message);

        await mysqlPool.end().catch(() => {});
        await driver.close().catch(() => {});

        process.exit(1);
    }
}

startServer();
