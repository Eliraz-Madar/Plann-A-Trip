const express = require('express');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { loginLimiter, registerLimiter } = require('../../middleware/rateLimiters');
const asyncHandler = require('../../utils/asyncHandler');
const { registerBody, loginBody } = require('./auth.schemas');
const authController = require('./auth.controller');

const router = express.Router();

router.post('/register', registerLimiter, validate({ body: registerBody }), asyncHandler(authController.register));
router.post('/login', loginLimiter, validate({ body: loginBody }), asyncHandler(authController.login));
// /me and /logout are only covered by the app-wide apiLimiter.
router.get('/me', auth, asyncHandler(authController.me));
router.post('/logout', asyncHandler(authController.logout));

module.exports = router;
