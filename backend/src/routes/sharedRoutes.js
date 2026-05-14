const express = require('express');
const { getSharedNote } = require('../controllers/notesController');

const router = express.Router();

// Public — no auth required
router.get('/:shareId', getSharedNote);

module.exports = router;
