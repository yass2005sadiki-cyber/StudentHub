
const { MongoClient } = require('mongodb');

const uri = `mongodb://${encodeURIComponent(process.env.MONGO_USER)}:${encodeURIComponent(process.env.MONGO_PASSWORD)}@${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DATABASE}?authSource=${process.env.MONGO_AUTH_DATABASE}`;

const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000
});

let database;

async function connectMongoDB() {
    await client.connect();
    database = client.db(process.env.MONGO_DATABASE);

    await database.command({ ping: 1 });

    console.log('MongoDB connected successfully');
    return database;
}

function getMongoDB() {
    if (!database) {
        throw new Error('MongoDB is not connected');
    }

    return database;
}

module.exports = { connectMongoDB, getMongoDB, closeMongoDB: () => client.close() };
