
const { getMongoDB } = require('../config/mongodb');
const { ObjectId } = require('mongodb');

async function getAllAnnouncements(req, res) {
    try {
        const database = getMongoDB();

        const announcements = await database
            .collection('announcements')
            .find({})
            .sort({ created_at: -1 })
            .toArray();

        res.status(200).json({
            success: true,
            count: announcements.length,
            data: announcements
        });

    } catch (error) {
        console.error('Get announcements error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error retrieving announcements'
        });
    }
}

async function getAnnouncementById(req, res) {
    try {
        const { id } = req.params;

        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid announcement ID'
            });
        }

        const database = getMongoDB();

        const announcement = await database
            .collection('announcements')
            .findOne({ _id: new ObjectId(id) });

        if (!announcement) {
            return res.status(404).json({
                success: false,
                message: 'Announcement not found'
            });
        }

        res.status(200).json({
            success: true,
            data: announcement
        });

    } catch (error) {
        console.error('Get announcement by ID error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error retrieving announcement'
        });
    }
}

async function createAnnouncement(req, res) {
    try {
        const { title, content, active } = req.body;

        if (!title || !content) {
            return res.status(400).json({
                success: false,
                message: 'Title and content are required'
            });
        }

        const database = getMongoDB();

        const newAnnouncement = {
            title,
            content,
            createdAt: new Date(),
            active: active === undefined ? true : Boolean(active)
        };

        const result = await database
            .collection('announcements')
            .insertOne(newAnnouncement);

        res.status(201).json({
            success: true,
            message: 'Announcement created successfully',
            announcementId: result.insertedId
        });

    } catch (error) {
        console.error('Create announcement error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error creating announcement'
        });
    }
}
async function updateAnnouncement(req, res) {
    try {
        const { id } = req.params;
        const { title, content, active } = req.body;
        const { ObjectId } = require('mongodb');
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid announcement ID'
            });
        }

        const database = getMongoDB();

        const updateData = {};

        if (title !== undefined) updateData.title = title;
        if (content !== undefined) updateData.content = content;
        if (active !== undefined) updateData.active = Boolean(active);

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }

        const result = await database.collection('announcements').updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Announcement not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Announcement updated successfully'
        });

    } catch (error) {
        console.error('Update announcement error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error updating announcement'
        });
    }
}

async function deleteAnnouncement(req, res) {
    try {
        const { id } = req.params;

        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid announcement ID'
            });
        }

        const database = getMongoDB();

        const result = await database
            .collection('announcements')
            .deleteOne({ _id: new ObjectId(id) });

        if (result.deletedCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Announcement not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Announcement deleted successfully'
        });

    } catch (error) {
        console.error('Delete announcement error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error deleting announcement'
        });
    }
}



module.exports = {
    getAllAnnouncements,
    getAnnouncementById,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement
};