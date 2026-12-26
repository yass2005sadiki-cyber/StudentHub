const mongo = require('../config/mongodb');
const { ObjectId } = require('mongodb');

const projection = { title: 1, content: 1, createdAt: 1, active: 1 };

async function getAllAnnouncements(req, res) {
    const data = await mongo.getMongoDB().collection('announcements')
        .find({ active: true }, { projection })
        .sort({ createdAt: -1, _id: -1 }).toArray();
    res.json({ success: true, count: data.length, data });
}

async function getAnnouncementById(req, res) {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
        return res.status(400).json({ success: false, message: 'Identifiant invalide' });
    }
    const data = await mongo.getMongoDB().collection('announcements')
        .findOne({ _id: new ObjectId(id), active: true }, { projection });
    if (!data) return res.status(404).json({ success: false, message: 'Annonce introuvable' });
    res.json({ success: true, data });
}

module.exports = { getAllAnnouncements, getAnnouncementById };
