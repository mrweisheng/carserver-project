const express = require('express');
const router = express.Router();
const brandModelController = require('../controllers/brandModelController');
const { authenticateToken } = require('../middleware/auth');

/**
 * @route GET /api/brands
 * @desc 获取所有品牌列表
 */
router.get('/', brandModelController.getAllBrands);

/**
 * @route GET /api/brands/:brandId/models
 * @desc 获取指定品牌下的所有车型
 */
router.get('/:brandId/models', brandModelController.getBrandModels);

/**
 * @route GET /api/brands/search
 * @desc 品牌车型模糊搜索
 * @query brand - 品牌名（中文或英文）
 * @query model - 车型关键词
 */
router.get('/search', brandModelController.searchBrandModels);

/**
 * @route POST /api/brand-models/sync
 * @desc 手动同步品牌车型数据（需要认证）
 */
router.post('/sync', authenticateToken, brandModelController.syncBrandModels);

module.exports = router;