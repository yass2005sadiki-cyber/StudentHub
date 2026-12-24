const { driver } = require('../config/neo4j');

async function getStudentGraph(req, res) {
    const session = driver.session({
        database: process.env.NEO4J_DATABASE
    });

    try {
        const result = await session.run(`
            MATCH (s:Student)
            OPTIONAL MATCH (s)-[r]-(related)
            RETURN s, r, related
        `);

        const students = result.records.map(record => {
            const student = record.get('s');
            const relationship = record.get('r');
            const related = record.get('related');

            return {
                student: student.properties,
                relationship: relationship
                    ? relationship.type
                    : null,
                related: related
                    ? {
                        labels: related.labels,
                        properties: related.properties
                    }
                    : null
            };
        });

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        console.error('Neo4j graph error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error retrieving student graph'
        });

    } finally {
        await session.close();
    }
}

module.exports = {
    getStudentGraph
};