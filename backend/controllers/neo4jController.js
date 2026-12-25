const { driver } = require('../config/neo4j');

async function getStudentGraph(req, res) {
    const session = driver.session({ database: process.env.NEO4J_DATABASE });
    try {
        const result = await session.executeRead(tx => tx.run(`
            MATCH (s:Student {id: toInteger($id), email: $email})
            OPTIONAL MATCH (s)-[r:STUDIES_IN|ENROLLED_IN|STUDIES_WITH]-(n)
            WHERE (type(r) = 'STUDIES_IN' AND n:Program)
               OR (type(r) = 'ENROLLED_IN' AND n:Module)
               OR (type(r) = 'STUDIES_WITH' AND n:Student AND n <> s)
            RETURN DISTINCT type(r) AS relationship, toString(n.id) AS id,
                   n.name AS name, n.code AS code
            ORDER BY relationship, id
        `, { id: req.student.id, email: req.student.email }));
        if (!result.records.length) {
            return res.status(404).json({ success: false, message: 'Profil graphe introuvable' });
        }
        const data = result.records.filter(record => record.get('relationship')).map(record => {
            const { relationship, id, name, code } = record.toObject();
            const related = { id, name };
            if (relationship === 'ENROLLED_IN') related.code = code;
            return { relationship, related };
        });
        res.json({ success: true, count: data.length, data });
    } finally {
        await session.close();
    }
}

module.exports = { getStudentGraph };
