
require('dotenv').config({ quiet: true });
if (Buffer.byteLength(process.env.JWT_SECRET || '') < 32) {
    throw new Error('JWT_SECRET absent ou trop court');
}
const { authenticate, identify } = require('./middleware/authMiddleware');
const neo4jRoutes = require('./routes/neo4jRoutes');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const studentsRoutes = require('./routes/studentsRoutes');
const mysqlPool = require('./config/mysql');
const { connectMongoDB } = require('./config/mongodb');
const { driver, connectNeo4j } = require('./config/neo4j');
const announcementsRoutes = require('./routes/announcementsRoutes');
const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/staff', identify, require('./routes/staffRoutes'));
app.use('/api', require('./routes/academicRoutes'));
app.use('/api/students', authenticate, studentsRoutes);
app.use('/api/announcements', identify, announcementsRoutes);
app.use('/api/notifications', authenticate, require('./routes/notificationsRoutes'));
app.use('/api/neo4j', authenticate, neo4jRoutes);
app.get('/', (req, res) => {
    res.json({
        message: 'StudentHub API is running'
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK'
    });
});

app.use((req, res) => res.status(404).json({ success: false, message: 'Route inconnue' }));
app.use((err, req, res, next) => {
    const status = [400, 413, 415].includes(err.status) ? err.status : 500;
    res.status(status).json({ success: false, message: status === 500 ? 'Erreur interne' : 'Requête invalide' });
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
        console.error('Database connection error:');

        await mysqlPool.end().catch(() => {});
        await driver.close().catch(() => {});

        process.exit(1);
    }
}

if (require.main === module) startServer();
module.exports = app;
