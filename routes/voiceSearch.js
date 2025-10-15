const express = require('express');
const router = express.Router();
const voiceSearchController = require('../controllers/voiceSearchController');
const { optionalAuth } = require('../middleware/auth');
const { body, query } = require('express-validator');

/**
 * @route POST /api/voice-search
 * @desc 自然语言搜索车辆
 * @access Public (支持可选身份验证)
 */
router.post('/',
  optionalAuth,
  [
    body('query')
      .trim()
      .notEmpty()
      .withMessage('搜索查询不能为空')
      .isLength({ min: 2, max: 200 })
      .withMessage('搜索查询长度应在2-200字符之间'),
    body('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('每页数量应在1-50之间'),
    body('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码应大于0')
  ],
  (req, res) => voiceSearchController.naturalLanguageSearch(req, res)
);

/**
 * @route GET /api/voice-search/suggestions
 * @desc 获取搜索建议
 * @access Public
 */
router.get('/suggestions',
  [
    query('query')
      .trim()
      .notEmpty()
      .withMessage('查询关键词不能为空')
      .isLength({ min: 2, max: 50 })
      .withMessage('查询关键词长度应在2-50字符之间')
  ],
  (req, res) => voiceSearchController.getSearchSuggestions(req, res)
);

/**
 * @route GET /api/voice-search/stats
 * @desc 获取语音搜索统计信息
 * @access Public
 */
router.get('/stats', (req, res) => voiceSearchController.getSearchStats(req, res));

module.exports = router;