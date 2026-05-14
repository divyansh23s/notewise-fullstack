const express = require('express');
const { protect } = require('../middleware/auth');
const {
  getNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  generateSummary,
  shareNote,
  unshareNote,
} = require('../controllers/notesController');

const router = express.Router();

// All note routes are protected
router.use(protect);

router.route('/').get(getNotes).post(createNote);

router.route('/:id').get(getNoteById).patch(updateNote).delete(deleteNote);

router.post('/:id/generate-summary', generateSummary);
router.post('/:id/share', shareNote);
router.delete('/:id/share', unshareNote);

module.exports = router;
