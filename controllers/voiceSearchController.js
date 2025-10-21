const { Vehicle, VehicleImage, sequelize } = require('../models');
const { Op } = require('sequelize');
const { processPhoneNumber } = require('../utils/phoneMask');
const { cacheUtils } = require('../utils/cache');
const aiQueryParser = require('../utils/aiQueryParser');
const { adjustVehicleListPrices, getPriceAdjustmentPercent } = require('../utils/priceAdjuster');

/**
 * 语音搜索控制器
 */
class VoiceSearchController {
  /**
   * 自然语言搜索车辆
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async naturalLanguageSearch(req, res) {
    try {
      const startTime = Date.now();
      const { query, limit = 20, page = 1 } = req.body;

      // 参数验证
      if (!query || typeof query !== 'string' || query.trim().length === 0) {
        return res.status(400).json({
          code: 400,
          message: '搜索查询不能为空',
          data: null
        });
      }

      // 检查用户登录状态
      const isLoggedIn = req.user && req.user.id;

      // 验证和规范化分页参数
      const pageNum = Math.max(1, parseInt(page) || 1);
      const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));

      // 生成缓存键
      const cacheKey = cacheUtils.generateKey('voice:search', {
        query: query.trim(),
        page: pageNum,
        limit: limitNum,
        isLoggedIn: isLoggedIn ? '1' : '0'
      });

      // 尝试从缓存获取数据
      const cachedData = cacheUtils.get(cacheKey);
      if (cachedData) {
        return res.json(cachedData);
      }

      // 使用AI解析自然语言查询
      console.log('🔍 [语音搜索] 开始解析查询:', query);
      const queryParams = await aiQueryParser.parseNaturalLanguageQuery(query.trim());
      console.log('🔍 [语音搜索] AI解析结果:', queryParams);

      // 构建数据库查询条件
      const where = this.buildWhereClause(queryParams);
      console.log('🔍 [语音搜索] 数据库查询条件:', where);

      // 构建排序条件
      const order = this.buildOrderClause(queryParams);

      // 执行查询
      const offset = (pageNum - 1) * limitNum;

      let count, vehicles;
      try {
        const result = await Vehicle.findAndCountAll({
          where,
          order,
          limit: limitNum,
          offset,
          attributes: [
            'id', 'vehicle_id', 'vehicle_type', 'vehicle_status', 'car_brand',
            'car_model', 'year', 'fuel_type', 'seats', 'engine_volume',
            'transmission', 'description', 'price', 'current_price', 'original_price',
            'contact_name', 'phone_number', 'contact_info', 'is_special_offer', 'created_at'
          ],
          include: [
            {
              model: VehicleImage,
              as: 'images',
              attributes: ['id', 'image_url', 'image_order'],
              required: false,
              order: [['image_order', 'ASC']]
            }
          ],
          // 添加重试和超时配置
          retry: {
            max: 3,
            timeout: 10000
          }
        });
        count = result.count;
        vehicles = result.rows;
      } catch (dbError) {
        console.error('数据库查询失败:', dbError);

        // 如果是连接问题，尝试重新连接
        if (dbError.message.includes('ECONNRESET') || dbError.message.includes('connection')) {
          console.log('🔄 检测到连接问题，尝试重新执行查询...');

          try {
            const result = await Vehicle.findAndCountAll({
              where,
              order,
              limit: limitNum,
              offset,
              attributes: [
                'id', 'vehicle_id', 'vehicle_type', 'vehicle_status', 'car_brand',
                'car_model', 'year', 'fuel_type', 'seats', 'engine_volume',
                'transmission', 'description', 'price', 'current_price', 'original_price',
                'contact_name', 'phone_number', 'contact_info', 'is_special_offer', 'created_at'
              ],
              include: [
                {
                  model: VehicleImage,
                  as: 'images',
                  attributes: ['id', 'image_url', 'image_order'],
                  required: false,
                  order: [['image_order', 'ASC']]
                }
              ]
            });
            count = result.count;
            vehicles = result.rows;
          } catch (retryError) {
            console.error('重试查询仍然失败:', retryError);
            throw new Error('数据库连接异常，请稍后重试');
          }
        } else {
          throw dbError;
        }
      }

      // 处理车辆数据（联系信息提取和手机号脱敏）
      const processedVehicles = vehicles.map(vehicle => {
        const vehicleData = vehicle.toJSON();
        
        // 如果contact_name或phone_number为null，尝试从contact_info中提取
        if (!vehicleData.contact_name || !vehicleData.phone_number) {
          if (vehicleData.contact_info) {
            // 提取联系人姓名
            if (!vehicleData.contact_name) {
              const nameMatch = vehicleData.contact_info.match(/^([^\s]+(?:\s+[^\s]+)*?)(?:\s|電|电|郵|邮|Tel|tel|電話|电话|手機|手机|WhatsApp|微信|:|：)/i);
              if (nameMatch) {
                vehicleData.contact_name = nameMatch[1].trim();
              }
            }
            
            // 提取电话号码
            if (!vehicleData.phone_number) {
              const phoneMatch = vehicleData.contact_info.match(/(?:電話|电话|Tel|tel|手機|手机|WhatsApp|微信|Phone|phone)[：:]?\s*([\d\s\-\+\(\)]{8,15})|\b(\d{8})\b/);
              if (phoneMatch) {
                vehicleData.phone_number = (phoneMatch[1] || phoneMatch[2]).replace(/[\s\-\(\)]/g, '');
              }
            }
          }
        }
        
        // 处理手机号脱敏
        if (vehicleData.phone_number) {
          vehicleData.phone_number = processPhoneNumber(vehicleData.phone_number, isLoggedIn);
        }
        
        return vehicleData;
      });

      // 应用价格调整
      const adjustmentPercent = getPriceAdjustmentPercent();
      const finalVehicles = adjustVehicleListPrices(processedVehicles, adjustmentPercent);

      // 计算分页信息
      const totalPages = Math.ceil(count / limitNum);
      const hasNext = pageNum < totalPages;
      const hasPrev = pageNum > 1;

      const executionTime = Date.now() - startTime;

      const responseData = {
        code: 200,
        message: '语音搜索成功',
        data: {
          query: query.trim(),
          parsed_params: queryParams,
          vehicles: finalVehicles,
          pagination: {
            current_page: pageNum,
            total_pages: totalPages,
            total_count: count,
            limit: limitNum,
            has_next: hasNext,
            has_prev: hasPrev
          },
          performance: {
            execution_time_ms: executionTime,
            ai_parse_time_ms: 'N/A', // 可以在AI解析器中添加计时
            db_query_time_ms: executionTime
          }
        }
      };

      // 设置缓存（5分钟过期）
      cacheUtils.set(cacheKey, responseData, 300);

      res.json(responseData);

    } catch (error) {
      console.error('语音搜索失败:', error);
      res.status(500).json({
        code: 500,
        message: '语音搜索失败',
        data: {
          error: error.message,
          query: req.body.query
        }
      });
    }
  }

  /**
   * 构建数据库查询条件
   * @param {Object} queryParams - AI解析的查询参数
   * @returns {Object} Sequelize查询条件
   */
  buildWhereClause(queryParams) {
    const where = {
      vehicle_status: 1 // 只查询未售车辆
    };

    // 品牌查询
    if (queryParams.car_brand) {
      where.car_brand = {
        [Op.like]: `%${queryParams.car_brand}%`
      };
    }

    // 车型查询 - 支持智能匹配
    if (queryParams.car_model) {
      // 如果有多个匹配结果，使用OR查询
      if (queryParams.car_model_matches && queryParams.car_model_matches.length > 0) {
        const modelNames = queryParams.car_model_matches.map(match => match.name);
        where.car_model = {
          [Op.or]: modelNames.map(name => ({
            [Op.like]: `%${name}%`
          }))
        };
      } else {
        // 单个车型匹配
        where.car_model = {
          [Op.like]: `%${queryParams.car_model}%`
        };
      }
    }

    // 年份查询
    if (queryParams.year) {
      where.year = {
        [Op.like]: `%${queryParams.year}%`
      };
    }

    // 座位数查询
    if (queryParams.seats) {
      where.seats = {
        [Op.or]: [
          { [Op.eq]: `${queryParams.seats}座位` },
          { [Op.eq]: `${queryParams.seats} 座位` },
          { [Op.eq]: queryParams.seats },
          { [Op.like]: `${queryParams.seats}座` },
          { [Op.like]: `${queryParams.seats} 座` }
        ]
      };
    }

    // 价格范围查询
    if (queryParams.min_price || queryParams.max_price) {
      where.current_price = {};
      
      if (queryParams.min_price && !isNaN(queryParams.min_price)) {
        where.current_price[Op.gte] = parseFloat(queryParams.min_price);
      }
      
      if (queryParams.max_price && !isNaN(queryParams.max_price)) {
        where.current_price[Op.lte] = parseFloat(queryParams.max_price);
      }
    }

    // 燃料类型查询
    if (queryParams.fuel_type) {
      where.fuel_type = {
        [Op.like]: `%${queryParams.fuel_type}%`
      };
    }

    // 变速箱查询
    if (queryParams.transmission) {
      where.transmission = {
        [Op.like]: `%${queryParams.transmission}%`
      };
    }

    // 车辆类型查询
    if (queryParams.vehicle_type) {
      where.vehicle_type = queryParams.vehicle_type;
    }

    return where;
  }

  /**
   * 构建排序条件
   * @param {Object} queryParams - AI解析的查询参数
   * @returns {Array} Sequelize排序条件
   */
  buildOrderClause(queryParams) {
    const order = [];
    
    if (queryParams.sort_by && ['created_at', 'updated_at', 'current_price', 'year'].includes(queryParams.sort_by)) {
      order.push([queryParams.sort_by, queryParams.sort_order === 'ASC' ? 'ASC' : 'DESC']);
    } else {
      // 默认排序：按创建时间降序
      order.push(['created_at', 'DESC']);
    }
    
    return order;
  }

  /**
   * 获取语音搜索建议
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSearchSuggestions(req, res) {
    try {
      const { query } = req.query;

      if (!query || query.length < 2) {
        return res.json({
          code: 200,
          message: '查询成功',
          data: {
            suggestions: []
          }
        });
      }

      // 获取热门品牌建议
      const brandSuggestions = await Vehicle.findAll({
        attributes: [
          'car_brand',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: {
          car_brand: {
            [Op.like]: `%${query}%`
          },
          vehicle_status: 1
        },
        group: ['car_brand'],
        order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
        limit: 5,
        raw: true
      });

      // 获取车型建议
      const modelSuggestions = await Vehicle.findAll({
        attributes: [
          'car_model',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: {
          car_model: {
            [Op.like]: `%${query}%`
          },
          vehicle_status: 1
        },
        group: ['car_model'],
        order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
        limit: 5,
        raw: true
      });

      const suggestions = [
        ...brandSuggestions.map(item => ({
          type: 'brand',
          text: item.car_brand,
          count: parseInt(item.count)
        })),
        ...modelSuggestions.map(item => ({
          type: 'model',
          text: item.car_model,
          count: parseInt(item.count)
        }))
      ].slice(0, 8); // 限制总建议数量

      res.json({
        code: 200,
        message: '获取搜索建议成功',
        data: {
          query,
          suggestions
        }
      });

    } catch (error) {
      console.error('获取搜索建议失败:', error);
      res.status(500).json({
        code: 500,
        message: '获取搜索建议失败',
        data: null
      });
    }
  }

  /**
   * 获取语音搜索统计信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSearchStats(req, res) {
    try {
      // 这里可以添加搜索统计逻辑
      // 例如：热门搜索词、搜索成功率等
      
      res.json({
        code: 200,
        message: '获取搜索统计成功',
        data: {
          total_searches: 0,
          popular_queries: [],
          success_rate: 0,
          avg_response_time: 0
        }
      });

    } catch (error) {
      console.error('获取搜索统计失败:', error);
      res.status(500).json({
        code: 500,
        message: '获取搜索统计失败',
        data: null
      });
    }
  }
}

module.exports = new VoiceSearchController();