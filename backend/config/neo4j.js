
const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    process.env.NEO4J_URI,
    neo4j.auth.basic(
        process.env.NEO4J_USER,
        process.env.NEO4J_PASSWORD
    ),
    {
        maxConnectionPoolSize: 10
    }
);

async function connectNeo4j() {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE
    });

    try {
        await session.run('RETURN 1 AS result');
        console.log('Neo4j connected successfully');
    } finally {
        await session.close();
    }
}

module.exports = { driver, connectNeo4j };
