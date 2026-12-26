require('dotenv').config({ quiet: true });
if (Buffer.byteLength(process.env.JWT_SECRET || '') < 32) {
    throw new Error('JWT_SECRET absent ou trop court');
}

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const { isIPv4 } = require('node:net');
const { X509Certificate } = require('node:crypto');
const { authenticate } = require('./middleware/authMiddleware');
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
app.use('/api', require('./routes/academicRoutes'));
app.use('/api/students', authenticate, studentsRoutes);
app.use('/api/announcements', authenticate, announcementsRoutes);
app.use('/api/notifications', authenticate, require('./routes/notificationsRoutes'));
app.use('/api/neo4j', authenticate, neo4jRoutes);
app.get('/', (req, res) => {
    res.json({ message: 'StudentHub API is running' });
});
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK' });
});
app.use((req, res) => res.status(404).json({ success: false, message: 'Route inconnue' }));
app.use((err, req, res, next) => {
    const status = [400, 413, 415].includes(err.status) ? err.status : 500;
    res.status(status).json({ success: false, message: status === 500 ? 'Erreur interne' : 'Requête invalide' });
});

// HTTPS facultatif sur une seule interface privée. Aucune clé dans le dépôt.
function createMobileServer(ip) {
    if (!isIPv4(ip) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) {
        throw new Error('STUDYHUB_HTTPS_IP doit être une adresse IPv4 privée du PC.');
    }
    const dir = process.env.STUDYHUB_CERT_DIR ||
        (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'StudyHub', 'certs'));
    if (!dir) throw new Error('Définir STUDYHUB_CERT_DIR pour activer HTTPS.');
    const cert = fs.readFileSync(path.join(dir, 'server.pem'));
    const key = fs.readFileSync(path.join(dir, 'server-key.pem'));
    const certificate = new X509Certificate(cert);
    if (!certificate.checkIP(ip)) throw new Error('Adresse IP absente du certificat. Vérifier le Wi-Fi et mkcert.');
    if (Date.now() < Date.parse(certificate.validFrom) || Date.now() >= Date.parse(certificate.validTo)) {
        throw new Error('Certificat hors période de validité.');
    }
    return https.createServer({ cert, key, minVersion: 'TLSv1.2' }, app);
}

function listen(server, port, host) {
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
            server.removeListener('error', reject);
            resolve();
        });
    });
}

async function startServer() {
    const ip = process.env.STUDYHUB_HTTPS_IP?.trim();
    const port = Number(process.env.PORT || 5000);
    let mobile, local;
    let stage = 'Configuration';
    try {
        if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT invalide.');
        if (ip) mobile = createMobileServer(ip);
        stage = 'MySQL';
        await mysqlPool.query('SELECT 1');
        console.log('MySQL connected successfully');
        stage = 'MongoDB';
        await connectMongoDB();
        stage = 'Neo4j';
        await connectNeo4j();

        stage = 'HTTP local';
        local = require('node:http').createServer(app);
        await listen(local, port, '127.0.0.1');
        console.log('API locale : http://127.0.0.1:' + port + '/api/health');
        if (mobile) {
            stage = 'HTTPS mobile';
            await listen(mobile, 5443, ip);
            console.log('API mobile : https://' + ip + ':5443/api/health');
        } else {
            console.log('HTTPS désactivé. Définir STUDYHUB_HTTPS_IP pour les essais sur téléphone.');
        }
    } catch (error) {
        const detail = stage === 'Configuration' ? error.message : (error.code || 'échec');
        console.error('Démarrage impossible (' + stage + ') : ' + detail);
        mobile?.close();
        local?.close();
        await mysqlPool.end().catch(() => {});
        await driver.close().catch(() => {});
        process.exit(1);
    }
}

if (require.main === module) startServer();
module.exports = app;
