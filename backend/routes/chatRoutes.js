const express = require('express');
const router = express.Router();
const {
  sendMessage,
  getChatHistory,
  clearChatHistory,
  proposeAction,
  guestMessage
} = require('../controllers/chatController');
const { protect } = require('../middlewares/authMiddleware');

// Public: advice-only chat for visitors who are not signed in
router.post('/guest-message', guestMessage);

router.use(protect);

router.post('/message', sendMessage);
router.post('/action', proposeAction);
router.get('/history', getChatHistory);
router.delete('/history', clearChatHistory);

module.exports = router;
