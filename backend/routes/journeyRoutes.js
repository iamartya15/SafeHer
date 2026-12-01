const express = require('express');
const router = express.Router();
const {
  startJourney,
  updateLocation,
  arrived,
  extend,
  cancel,
  myActive,
  guardianActive,
  trackPublic
} = require('../controllers/journeyController');
const { protect } = require('../middlewares/authMiddleware');

// Public tracking page data — the share token IS the credential.
router.get('/track/:token', trackPublic);

router.use(protect);

router.post('/start', startJourney);
router.get('/my-active', myActive);
router.get('/guardian-active', guardianActive);
router.post('/:id/location', updateLocation);
router.post('/:id/arrived', arrived);
router.post('/:id/extend', extend);
router.post('/:id/cancel', cancel);

module.exports = router;
