const { CarBrand, CarModel, Vehicle, sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * 初始化品牌车型数据
 * 从vehicles表提取数据并填充到car_brands和car_models表
 */
async function initBrandModels() {
  try {
    console.log('🚀 开始初始化品牌车型数据...');

    // 检查是否已有数据（定时任务模式下总是执行同步）
    const existingBrands = await CarBrand.count();
    const isScheduledTask = process.env.NODE_ENV === 'production' || existingBrands > 0;
    
    if (existingBrands > 0 && !isScheduledTask) {
      console.log(`✅ 品牌表已有 ${existingBrands} 条数据，跳过初始化`);
      return;
    }
    
    if (existingBrands > 0) {
      console.log(`🔄 定时同步模式：更新现有的 ${existingBrands} 个品牌数据`);
    }

    // 标准化车型名称的函数
    const normalizeModelName = (modelName) => {
      if (!modelName) return '';
      return modelName
        .trim()                    // 去除首尾空格
        .replace(/\s+/g, ' ')      // 多个空格合并为一个
        .toLowerCase();            // 转小写
    };

    // 1. 从vehicles表提取品牌数据
    console.log('📊 正在提取品牌数据...');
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

    console.log(`找到 ${brandData.length} 个不同品牌`);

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
    
    console.log(`✅ 成功处理 ${brandCount} 个品牌`);

    // 3. 从vehicles表提取车型数据
    console.log('🚗 正在提取车型数据...');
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

    console.log(`找到 ${modelData.length} 个不同车型`);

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

    console.log(`✅ 成功处理 ${modelCount} 个车型`);
    console.log('🎉 品牌车型数据同步完成！');
    console.log(`📈 统计: ${brandCount} 个品牌, ${modelCount} 个车型`);

  } catch (error) {
    console.error('❌ 初始化品牌车型数据失败:', error);
    throw error;
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  initBrandModels()
    .then(() => {
      console.log('✅ 初始化完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ 初始化失败:', error);
      process.exit(1);
    });
}

module.exports = { initBrandModels };