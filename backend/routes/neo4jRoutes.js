const express = require('express');
const router = express.Router();

const {
    getStudentGraph
} = require('../controllers/neo4jController');

router.get('/students/graph', getStudentGraph);

module.exports = router;