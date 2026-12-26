const express = require('express');
const api = require('./server');
const preview = express();
const port = 5050;

preview.use(require('helmet')({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
preview.use(express.static(require('node:path').join(__dirname, 'preview')));
preview.use(api);

async function start() {
    await require('./config/mysql').query('SELECT 1');
    await require('./config/mongodb').connectMongoDB();
    await require('./config/neo4j').connectNeo4j();
    preview.listen(port, '127.0.0.1', () => console.log('StudentHub http://127.0.0.1:5050'));
}
start().catch(() => {
    console.error('Vérifier les bases StudentHub et le fichier .env.');
    process.exit(1);
});
