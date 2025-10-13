const { CarBrand, CarModel, Vehicle, sequelize } = require('../models');
const { Op } = require('sequelize');
const { cacheUtils } = require('../utils/cache');

class BrandModelController {
  /**
   * 获取所有品牌列表
   * GET /api/brands
   */
  async getAllBrands(req, res) {
    try {
      const cacheKey = 'brands:all';
      
      // 尝试从缓存获取
      const cachedData = cacheUtils.get(cacheKey);
      if (cachedData) {
        return res.json({
          code: 200,
          message: '获取品牌列表成功',
          data: cachedData,
          cached: true
        });
      }

      // 从数据库查询（按车辆数量降序排序）
      const brands = await CarBrand.findAll({
        where: {
          is_active: 1
        },
        attributes: ['id', 'brand_name', 'brand_name_en', 'vehicle_count'],
        order: [
          ['vehicle_count', 'DESC'], // 按车辆数量降序 - 热门品牌优先
          ['brand_name', 'ASC']      // 数量相同时按品牌名升序
        ]
      });

      const result = {
        total_brands: brands.length,
        brands: brands.map(brand => ({
          id: brand.id,
          brand_name: brand.brand_name,
          brand_name_en: brand.brand_name_en,
          vehicle_count: brand.vehicle_count,
          label: `${brand.brand_name} (${brand.vehicle_count}辆)`
        }))
      };

      // 缓存结果（缓存1小时）
      cacheUtils.set(cacheKey, result, 3600);

      res.json({
        code: 200,
        message: '获取品牌列表成功',
        data: result
      });

    } catch (error) {
      console.error('获取品牌列表失败:', error);
      res.status(500).json({
        code: 500,
        message: '获取品牌列表失败',
        error: error.message
      });
    }
  }

  /**
   * 获取指定品牌下的所有车型
   * GET /api/brands/:brandId/models
   */
  async getBrandModels(req, res) {
    try {
      const { brandId } = req.params;
      const cacheKey = `brands:${brandId}:models`;

      // 尝试从缓存获取
      const cachedData = cacheUtils.get(cacheKey);
      if (cachedData) {
        return res.json({
          code: 200,
          message: '获取车型列表成功',
          data: cachedData,
          cached: true
        });
      }

      // 验证品牌是否存在
      const brand = await CarBrand.findOne({
        where: {
          id: brandId,
          is_active: 1
        }
      });

      if (!brand) {
        return res.status(404).json({
          code: 404,
          message: '品牌不存在或已禁用'
        });
      }

      // 查询该品牌下的所有车型
      const models = await CarModel.findAll({
        where: {
          brand_id: brandId,
          is_active: 1
        },
        attributes: ['id', 'model_name', 'vehicle_count'],
        order: [
          ['vehicle_count', 'DESC'], // 按车辆数量降序
          ['model_name', 'ASC']      // 数量相同时按车型名升序
        ]
      });

      const result = {
        brand: {
          id: brand.id,
          brand_name: brand.brand_name,
          brand_name_en: brand.brand_name_en,
          vehicle_count: brand.vehicle_count
        },
        total_models: models.length,
        models: models.map(model => ({
          id: model.id,
          model_name: model.model_name,
          vehicle_count: model.vehicle_count,
          label: `${model.model_name} (${model.vehicle_count}辆)`
        }))
      };

      // 缓存结果（缓存1小时）
      cacheUtils.set(cacheKey, result, 3600);

      res.json({
        code: 200,
        message: '获取车型列表成功',
        data: result
      });

    } catch (error) {
      console.error('获取车型列表失败:', error);
      res.status(500).json({
        code: 500,
        message: '获取车型列表失败',
        error: error.message
      });
    }
  }

  /**
   * 从vehicles表同步品牌车型数据
   * POST /api/brand-models/sync
   */
  async syncBrandModels(req, res) {
    try {
      console.log('开始同步品牌车型数据...');

      // 标准化车型名称的函数
      const normalizeModelName = (modelName) => {
        if (!modelName) return '';
        return modelName
          .trim()                    // 去除首尾空格
          .replace(/\s+/g, ' ')      // 多个空格合并为一个
          .toLowerCase();            // 转小写
      };

      // 1. 从vehicles表提取品牌数据
      const brandData = await Vehicle.findAll({
        attributes: [
          'car_brand',
          [sequelize.fn('COUNT', sequelize.col('id')), 'vehicle_count']
        ],
        where: {
          car_brand: {
            [Op.not]: null,
            [Op.ne]: ''
          }
        },
        group: ['car_brand'],
        raw: true
      });

      console.log(`找到 ${brandData.length} 个品牌`);

      // 2. 插入或更新品牌数据
      let brandCount = 0;
      const brandMap = new Map(); // 用于存储品牌名称到ID的映射

      for (const brand of brandData) {
        const [brandRecord, created] = await CarBrand.findOrCreate({
          where: { brand_name: brand.car_brand },
          defaults: {
            brand_name: brand.car_brand,
            vehicle_count: parseInt(brand.vehicle_count),
            is_active: 1
          }
        });

        if (!created) {
          // 更新车辆数量
          await brandRecord.update({
            vehicle_count: parseInt(brand.vehicle_count)
          });
        }

        brandMap.set(brand.car_brand, brandRecord.id);
        brandCount++;
      }

      // 3. 从vehicles表提取车型数据
      const modelData = await Vehicle.findAll({
        attributes: [
          'car_brand',
          'car_model',
          [sequelize.fn('COUNT', sequelize.col('id')), 'vehicle_count']
        ],
        where: {
          car_brand: {
            [Op.not]: null,
            [Op.ne]: ''
          },
          car_model: {
            [Op.not]: null,
            [Op.ne]: ''
          }
        },
        group: ['car_brand', 'car_model'],
        raw: true
      });

      console.log(`找到 ${modelData.length} 个车型`);

      // 4. 插入或更新车型数据
      let modelCount = 0;

      for (const model of modelData) {
        const brandId = brandMap.get(model.car_brand);
        if (!brandId) continue;

        const normalizedModelName = normalizeModelName(model.car_model);
        if (!normalizedModelName) continue;

        const [modelRecord, created] = await CarModel.findOrCreate({
          where: {
            brand_id: brandId,
            model_name_normalized: normalizedModelName
          },
          defaults: {
            brand_id: brandId,
            model_name: model.car_model,
            model_name_normalized: normalizedModelName,
            vehicle_count: parseInt(model.vehicle_count),
            is_active: 1
          }
        });

        if (!created) {
          // 更新车辆数量和原始车型名称（保持最新的格式）
          await modelRecord.update({
            model_name: model.car_model,
            vehicle_count: parseInt(model.vehicle_count)
          });
        }

        modelCount++;
      }

      // 清除相关缓存
      cacheUtils.deletePattern('brands:*');

      console.log(`同步完成: ${brandCount} 个品牌, ${modelCount} 个车型`);

      res.json({
        code: 200,
        message: '品牌车型数据同步成功',
        data: {
          brands_synced: brandCount,
          models_synced: modelCount,
          sync_time: new Date().toISOString()
        }
      });

    } catch (error) {
      console.error('同步品牌车型数据失败:', error);
      res.status(500).json({
        code: 500,
        message: '同步品牌车型数据失败',
        error: error.message
      });
    }
  }

  /**
   * 品牌车型模糊搜索 - 高性能版本
   * GET /api/brands/search?brand=豐田&model=VELLFIRE
   */
  async searchBrandModels(req, res) {
    try {
      const { brand, model } = req.query;

      // 参数验证
      if (!brand || !model) {
        return res.status(400).json({
          code: 400,
          message: '品牌名和车型关键词不能为空',
          data: null
        });
      }

      // 标准化品牌名（去除所有空格包括不间断空格，保持原始大小写用于中文匹配）
      const normalizedBrandOriginal = brand.replace(/[\s\u00A0]+/g, '');
      const normalizedBrandLower = normalizedBrandOriginal.toLowerCase();
      const modelKeyword = model.replace(/[\s\u00A0]+/g, '');

      // 缓存键
      const cacheKey = `search:${normalizedBrandLower}:${modelKeyword}`;
      
      // 尝试从缓存获取
      const cachedData = cacheUtils.get(cacheKey);
      if (cachedData) {
        return res.json({
          code: 200,
          message: '搜索成功',
          data: cachedData,
          cached: true
        });
      }

      // 1. 精准匹配品牌（去空格后比较，支持中英文混合）
      const brandRecord = await CarBrand.findOne({
        where: {
          [Op.or]: [
            // 中文品牌名匹配（去除所有空格包括不间断空格，保持大小写）
            sequelize.where(
              sequelize.fn('REPLACE', 
                sequelize.fn('REPLACE', sequelize.col('brand_name'), ' ', ''), 
                String.fromCharCode(160), ''),
              normalizedBrandOriginal
            ),
            // 中文品牌名匹配（去除所有空格包括不间断空格，忽略大小写）
            sequelize.where(
              sequelize.fn('LOWER', 
                sequelize.fn('REPLACE', 
                  sequelize.fn('REPLACE', sequelize.col('brand_name'), ' ', ''), 
                  String.fromCharCode(160), '')),
              normalizedBrandLower
            ),
            // 英文品牌名匹配（去除所有空格包括不间断空格，忽略大小写）
            sequelize.where(
              sequelize.fn('LOWER', 
                sequelize.fn('REPLACE', 
                  sequelize.fn('REPLACE', 
                    sequelize.fn('COALESCE', sequelize.col('brand_name_en'), ''), ' ', ''), 
                  String.fromCharCode(160), '')),
              normalizedBrandLower
            )
          ],
          is_active: 1
        },
        attributes: ['id', 'brand_name', 'brand_name_en', 'vehicle_count']
      });

      if (!brandRecord) {
        return res.json({
          code: 404,
          message: '未找到匹配的品牌',
          data: {
            brand_searched: brand,
            suggestions: []
          }
        });
      }

      // 2. 在该品牌下模糊匹配车型（兼容空格的高性能查询）
      const models = await CarModel.findAll({
        where: {
          brand_id: brandRecord.id,
          [Op.or]: [
            // 原始车型名模糊匹配
            {
              model_name: {
                [Op.like]: `%${modelKeyword}%`
              }
            },
            // 去除普通空格后匹配
            sequelize.where(
              sequelize.fn('REPLACE', sequelize.col('model_name'), ' ', ''),
              {
                [Op.like]: `%${modelKeyword}%`
              }
            ),
            // 去除不间断空格后匹配
            sequelize.where(
              sequelize.fn('REPLACE', sequelize.col('model_name'), String.fromCharCode(160), ''),
              {
                [Op.like]: `%${modelKeyword}%`
              }
            ),
            // 去除所有空格后匹配（处理复杂空格情况）
            sequelize.where(
              sequelize.fn('REPLACE', 
                sequelize.fn('REPLACE', sequelize.col('model_name'), ' ', ''), 
                String.fromCharCode(160), ''),
              {
                [Op.like]: `%${modelKeyword}%`
              }
            )
          ],
          is_active: 1
        },
        attributes: [
          [sequelize.fn('DISTINCT', sequelize.col('model_name')), 'model_name'],
          'vehicle_count'
        ],
        order: [
          ['vehicle_count', 'DESC'], // 按车辆数量降序，热门车型优先
          ['model_name', 'ASC']
        ],
        limit: 50 // 限制结果数量，提升性能
      });

      // 3. 构建响应数据
      const result = {
        brand: {
          id: brandRecord.id,
          brand_name: brandRecord.brand_name,
          brand_name_en: brandRecord.brand_name_en,
          vehicle_count: brandRecord.vehicle_count
        },
        search_keyword: modelKeyword,
        total_matches: models.length,
        models: models.map(model => ({
          model_name: model.getDataValue('model_name'),
          vehicle_count: model.vehicle_count
        }))
      };

      // 4. 缓存结果（缓存30分钟）
      cacheUtils.set(cacheKey, result, 1800);

      res.json({
        code: 200,
        message: '搜索成功',
        data: result
      });

    } catch (error) {
      console.error('品牌车型搜索失败:', error);
      res.status(500).json({
        code: 500,
        message: '搜索失败',
        error: error.message
      });
    }
  }
}

module.exports = new BrandModelController();