const axios = require('axios');
const brandMapper = require('./brandMapper');
const modelMatcher = require('./modelMatcher');

/**
 * AI查询解析器 - 将自然语言转换为结构化查询参数
 */
class AIQueryParser {
  constructor() {
    this.deepseekConfig = {
      apiUrl: process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/chat/completions',
      apiKey: process.env.DEEPSEEK_API_KEY || 'sk-417f8015dc914f14844d796d2296d80d',
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat'
    };
  }

  /**
   * 将自然语言查询转换为结构化查询参数
   * @param {string} query - 用户的自然语言查询
   * @returns {Object} 结构化查询参数
   */
  async parseNaturalLanguageQuery(query) {
    try {
      const prompt = this.buildPrompt(query);
      const response = await this.callAI(prompt);
      const parsedParams = this.parseAIResponse(response);

      // 增强车型匹配
      return await this.enhanceModelMatching(parsedParams, query);
    } catch (error) {
      console.error('AI查询解析失败:', error);
      // 返回基础查询参数作为降级方案
      return this.getFallbackQuery(query);
    }
  }

  /**
   * 构建AI提示词
   * @param {string} query - 用户查询
   * @returns {string} 提示词
   */
  buildPrompt(query) {
    return `你是专业的车辆查询解析器。将用户的自然语言查询转换为结构化的JSON查询参数。

数据库字段信息:
- car_brand: 车辆品牌（繁体中文，如"豐田 TOYOTA"、"本田 HONDA"）
- car_model: 车型名称
- year: 年份（字符串格式，如"2020"）
- seats: 座位数（格式如"5座位"、"7座位"）
- current_price: 现价（数字类型）
- original_price: 原价（数字类型）
- fuel_type: 燃料类型（汽油、柴油、电动、混合动力等）
- transmission: 变速箱（手动、自动、CVT等）
- vehicle_type: 车辆类型（1=私家车, 2=客货车, 3=货车, 4=电单车, 5=经典车）
- vehicle_status: 车辆状态（1=未售, 2=已售）

重要规则:
1. 品牌名都是繁体中文，需要转换简体到繁体
2. 价格单位是港币，不需要转换
3. 年份是4位数字字符串
4. 座位数提取数字部分
5. 只查询未售车辆（vehicle_status = 1）
6. 如果无法识别的参数，设为null

用户查询: "${query}"

请返回JSON格式的查询参数，格式如下:
{
  "car_brand": "品牌名或null",
  "car_model": "车型或null", 
  "year": "年份或null",
  "seats": "座位数或null",
  "min_price": 最低价格数字或null,
  "max_price": 最高价格数字或null,
  "fuel_type": "燃料类型或null",
  "transmission": "变速箱类型或null",
  "vehicle_type": 车辆类型数字或null,
  "sort_by": "排序字段或null",
  "sort_order": "ASC或DESC或null"
}

只返回JSON，不要任何解释:`;
  }

  /**
   * 调用AI API
   * @param {string} prompt - 提示词
   * @returns {string} AI响应
   */
  async callAI(prompt) {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.deepseekConfig.apiKey}`
    };

    const data = {
      model: this.deepseekConfig.model,
      messages: [
        { role: 'system', content: '你是专业的车辆查询解析器，只返回JSON格式的结果。' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      max_tokens: 500
    };

    try {
      const response = await axios.post(
        this.deepseekConfig.apiUrl,
        data,
        { 
          headers,
          timeout: 30000
        }
      );

      if (response.status === 200) {
        return response.data.choices[0].message.content.trim();
      } else {
        throw new Error(`API调用失败: ${response.status}`);
      }
    } catch (error) {
      console.error('AI API调用错误:', error.message);
      throw error;
    }
  }

  /**
   * 解析AI响应
   * @param {string} response - AI响应
   * @returns {Object} 解析后的查询参数
   */
  parseAIResponse(response) {
    try {
      // 清理响应格式
      let cleanedResponse = response;
      if (cleanedResponse.startsWith('```json')) {
        cleanedResponse = cleanedResponse.slice(7);
      }
      if (cleanedResponse.startsWith('```')) {
        cleanedResponse = cleanedResponse.slice(3);
      }
      if (cleanedResponse.endsWith('```')) {
        cleanedResponse = cleanedResponse.slice(0, -3);
      }
      cleanedResponse = cleanedResponse.trim();

      // 解析JSON
      const queryParams = JSON.parse(cleanedResponse);
      
      // 数据验证和清理
      return this.validateQueryParams(queryParams);
    } catch (error) {
      console.error('AI响应解析失败:', error);
      throw new Error('AI响应格式错误');
    }
  }

  /**
   * 验证和清理查询参数
   * @param {Object} params - 查询参数
   * @returns {Object} 验证后的查询参数
   */
  validateQueryParams(params) {
    const validatedParams = {};

    // 品牌名映射：使用品牌映射系统
    if (params.car_brand) {
      validatedParams.car_brand = brandMapper.mapBrand(params.car_brand);
    }

    // 车型 - 使用智能车型匹配
    if (params.car_model && typeof params.car_model === 'string') {
      validatedParams.car_model = params.car_model;
    }

    // 年份
    if (params.year) {
      const year = String(params.year).match(/\d{4}/);
      if (year) {
        validatedParams.year = year[0];
      }
    }

    // 座位数
    if (params.seats) {
      const seats = String(params.seats).match(/\d+/);
      if (seats) {
        validatedParams.seats = seats[0];
      }
    }

    // 价格范围
    if (params.min_price && !isNaN(params.min_price)) {
      validatedParams.min_price = parseFloat(params.min_price);
    }
    if (params.max_price && !isNaN(params.max_price)) {
      validatedParams.max_price = parseFloat(params.max_price);
    }

    // 燃料类型
    if (params.fuel_type && typeof params.fuel_type === 'string') {
      validatedParams.fuel_type = params.fuel_type;
    }

    // 变速箱
    if (params.transmission && typeof params.transmission === 'string') {
      validatedParams.transmission = params.transmission;
    }

    // 车辆类型
    if (params.vehicle_type && !isNaN(params.vehicle_type)) {
      const vehicleType = parseInt(params.vehicle_type);
      if (vehicleType >= 1 && vehicleType <= 5) {
        validatedParams.vehicle_type = vehicleType;
      }
    }

    // 排序
    if (params.sort_by && ['created_at', 'updated_at', 'current_price', 'year'].includes(params.sort_by)) {
      validatedParams.sort_by = params.sort_by;
      validatedParams.sort_order = params.sort_order === 'ASC' ? 'ASC' : 'DESC';
    }

    return validatedParams;
  }

  /**
   * 增强车型匹配
   * @param {Object} parsedParams - AI解析的参数
   * @param {string} originalQuery - 原始查询
   * @returns {Object} 增强后的查询参数
   */
  async enhanceModelMatching(parsedParams, originalQuery) {
    const enhancedParams = { ...parsedParams };

    // 如果没有识别出车型，尝试从原始查询中提取
    if (!parsedParams.car_model && parsedParams.car_brand) {
      try {
        // 从查询中提取可能的车型关键词
        const modelKeywords = this.extractModelKeywords(originalQuery);

        if (modelKeywords.length > 0) {
          console.log('🔍 [车型匹配] 尝试匹配车型关键词:', modelKeywords);

          // 使用车型匹配器进行匹配
          for (const keyword of modelKeywords) {
            const matchedModels = await modelMatcher.findModels(keyword, parsedParams.car_brand);

            if (matchedModels.length > 0) {
              // 选择匹配度最高的车型
              const bestMatch = matchedModels[0];
              enhancedParams.car_model = bestMatch.name;
              enhancedParams.car_model_matches = matchedModels.slice(0, 5); // 保存前5个匹配结果

              console.log(`🎯 [车型匹配] 成功匹配: "${keyword}" -> "${bestMatch.name}" (分数: ${bestMatch.score})`);
              break;
            }
          }
        }
      } catch (error) {
        console.error('车型匹配增强失败:', error);
        // 继续使用原有结果，不影响主要功能
      }
    }

    return enhancedParams;
  }

  /**
   * 从查询中提取可能的车型关键词
   * @param {string} query - 原始查询
   * @returns {Array} 提取的车型关键词
   */
  extractModelKeywords(query) {
    const keywords = [];

    // 移除品牌名称和常见词汇
    const excludeWords = [
      '丰田', '本田', '奔驰', '宝马', '奥迪', '大众', '现代', '起亚', '特斯拉',
      '豐田', '平治', '寶馬', '奧迪', '福士', '現代', '起亞',
      'TOYOTA', 'HONDA', 'MERCEDES', 'BMW', 'AUDI', 'VOLKSWAGEN', 'HYUNDAI', 'KIA', 'TESLA',
      '万', '以下', '以上', '不超过', '价格', '块', '钱', '的', '在', '和', '或'
    ];

    let cleanedQuery = query;

    // 移除排除词汇
    for (const word of excludeWords) {
      cleanedQuery = cleanedQuery.replace(new RegExp(word, 'gi'), '');
    }

    // 提取可能的车型词汇（通常是英文字母组合）
    const modelPatterns = cleanedQuery.match(/[a-zA-Z]+(?:\s+[a-zA-Z0-9]+)*/g) || [];

    // 过滤掉太短或太常见的词
    const commonWords = ['car', 'auto', 'new', 'old', 'big', 'small', 'good', 'best'];

    for (const pattern of modelPatterns) {
      const trimmed = pattern.trim();
      if (trimmed.length >= 2 && !commonWords.includes(trimmed.toLowerCase())) {
        keywords.push(trimmed);
      }
    }

    return keywords;
  }


  /**
   * 降级查询方案
   * @param {string} query - 用户查询
   * @returns {Object} 基础查询参数
   */
  getFallbackQuery(query) {
    const fallbackParams = {};
    
    // 简单的关键词提取
    const lowerQuery = query.toLowerCase();
    
    // 提取品牌（使用品牌映射系统）
    const commonBrands = ['丰田', '本田', '日产', '大众', '宝马', '奔驰', '奥迪', '奔驰', '路虎', '保时捷', '比亚迪', '现代', '起亚', '特斯拉'];
    for (const brand of commonBrands) {
      if (query.includes(brand)) {
        fallbackParams.car_brand = brandMapper.mapBrand(brand);
        break;
      }
    }

    // 提取座位数
    const seatsMatch = query.match(/(\d+)\s*座/);
    if (seatsMatch) {
      fallbackParams.seats = seatsMatch[1];
    }

    // 提取年份
    const yearMatch = query.match(/(20\d{2})/);
    if (yearMatch) {
      fallbackParams.year = yearMatch[1];
    }

    // 提取价格范围
    const priceMatches = query.match(/(\d+)\s*万?/g);
    if (priceMatches) {
      const prices = priceMatches.map(p => parseInt(p.replace('万', '')) * (p.includes('万') ? 10000 : 1));
      if (prices.length === 1) {
        if (query.includes('以下') || query.includes('不超过')) {
          fallbackParams.max_price = prices[0];
        } else if (query.includes('以上') || query.includes('超过')) {
          fallbackParams.min_price = prices[0];
        }
      } else if (prices.length === 2) {
        fallbackParams.min_price = Math.min(...prices);
        fallbackParams.max_price = Math.max(...prices);
      }
    }

    console.log('使用降级查询方案:', fallbackParams);
    return fallbackParams;
  }
}

module.exports = new AIQueryParser();