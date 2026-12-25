const { ObjectId } = require('mongodb');
const mongo = require('../config/mongodb');
const projection = { title: 1, content: 1, createdAt: 1, read: 1 };

async function list(req, res) {
    const { read } = req.query;
    if (read !== undefined && !['true', 'false'].includes(read)) {
        return res.status(400).json({ success: false, message: 'Filtre read invalide' });
    }
    const filter = { studentId: req.student.id };
    if (read !== undefined) filter.read = read === 'true';
    const data = await mongo.getMongoDB().collection('notifications')
        .find(filter, { projection }).sort({ createdAt: -1, _id: -1 }).toArray();
    res.json({ success: true, count: data.length, data });
}

async function setRead(req, res) {
    const { id } = req.params;
    if (!ObjectId.isValid(id) || typeof req.body?.read !== 'boolean' || Object.keys(req.body).length !== 1) {
        return res.status(400).json({ success: false, message: 'Identifiant ou état invalide' });
    }
    const data = await mongo.getMongoDB().collection('notifications').findOneAndUpdate(
        { _id: new ObjectId(id), studentId: req.student.id },
        { $set: { read: req.body.read } },
        { projection, returnDocument: 'after', upsert: false }
    );
    if (!data) return res.status(404).json({ success: false, message: 'Notification introuvable' });
    res.json({ success: true, data });
}

module.exports = { list, setRead };
