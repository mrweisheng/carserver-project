/**
 * 智能车型匹配器
 * 基于完整品牌车型数据库实现高效的车型模糊匹配
 */

const { CarBrand, CarModel } = require('../models');

class ModelMatcher {
  constructor() {
    this.brandMap = new Map(); // 品牌ID -> 品牌信息
    this.modelIndex = new Map(); // 品牌ID -> 车型列表
    this.modelSearchIndex = new Map(); // 车型关键词 -> 车型列表
    this.isInitialized = false;

    // 车型别名映射 (处理常见的中英文别名)
    this.modelAliases = {
      // 丰田车型
      'alphard': ['阿尔法', '埃尔法', '阿尔法德', 'alpha'],
      'camry': ['凯美瑞', '佳美'],
      'corolla': ['卡罗拉', '花冠'],
      'prius': ['普锐斯'],
      'hiace': ['海狮', 'hiace'],
      'crown': ['皇冠'],
      'harrier': ['Harrier', '锐放'],

      // 本田车型
      'accord': ['雅阁'],
      'civic': ['思域'],
      'crv': ['CRV', 'cr-v'],
      'fit': ['飞度'],
      'odyssey': ['奥德赛'],

      // 奔驰车型
      'c class': ['c级', 'c-class'],
      'e class': ['e级', 'e-class'],
      's class': ['s级', 's-class'],
      'glc': ['GLC'],
      'gle': ['GLE'],

      // 宝马车型
      '3 series': ['3系', '3-series'],
      '5 series': ['5系', '5-series'],
      'x1': ['X1'],
      'x3': ['X3'],
      'x5': ['X5'],

      // 奥迪车型
      'a4': ['A4'],
      'a6': ['A6'],
      'q5': ['Q5'],
      'q7': ['Q7'],

      // 其他热门车型
      'tesla model 3': ['model 3', 'model3', 'model 3'],
      'tesla model y': ['model y', 'modely', 'model y'],
      'tiguan': ['途观', 'Tiguan'],
      'golf': ['高尔夫', 'Golf'],
      'passat': ['帕萨特', 'Passat']
    };
  }

  /**
   * 初始化车型匹配器
   * 从数据库加载所有品牌和车型数据
   */
  async initialize() {
    try {
      console.log('🚗 [车型匹配器] 开始初始化...');

      // 加载品牌数据
      const brands = await CarBrand.findAll({
        where: { is_active: 1 },
        attributes: ['id', 'brand_name', 'brand_name_en']
      });

      // 构建品牌映射
      for (const brand of brands) {
        this.brandMap.set(brand.id, {
          id: brand.id,
          name: brand.brand_name,
          nameEn: brand.brand_name_en
        });
      }

      // 加载车型数据
      const models = await CarModel.findAll({
        where: { is_active: 1 },
        attributes: ['id', 'brand_id', 'model_name', 'model_name_normalized', 'vehicle_count'],
        order: [['vehicle_count', 'DESC']]
      });

      // 构建车型索引
      for (const model of models) {
        if (!this.modelIndex.has(model.brand_id)) {
          this.modelIndex.set(model.brand_id, []);
        }

        const modelData = {
          id: model.id,
          name: model.model_name,
          normalized: model.model_name_normalized.toLowerCase(),
          count: model.vehicle_count || 0
        };

        this.modelIndex.get(model.brand_id).push(modelData);
      }

      // 构建搜索关键词索引
      this.buildSearchIndex();

      this.isInitialized = true;
      console.log(`✅ [车型匹配器] 初始化完成: ${brands.length}个品牌, ${models.length}个车型`);

    } catch (error) {
      console.error('❌ [车型匹配器] 初始化失败:', error);
      throw error;
    }
  }

  /**
   * 构建搜索关键词索引
   * 将车型名称拆分为关键词，便于快速搜索
   */
  buildSearchIndex() {
    console.log('🔍 [车型匹配器] 构建搜索索引...');

    for (const [brandId, models] of this.modelIndex) {
      for (const model of models) {
        // 提取关键词
        const keywords = this.extractKeywords(model.name);
        const normalizedKeywords = this.extractKeywords(model.normalized);

        // 合并关键词并去重
        const allKeywords = [...new Set([...keywords, ...normalizedKeywords])];

        for (const keyword of allKeywords) {
          if (keyword.length >= 2) { // 忽略太短的关键词
            if (!this.modelSearchIndex.has(keyword)) {
              this.modelSearchIndex.set(keyword, []);
            }

            // 避免重复添加同一个车型
            const existingModel = this.modelSearchIndex.get(keyword)
              .find(m => m.id === model.id);

            if (!existingModel) {
              this.modelSearchIndex.get(keyword).push({
                ...model,
                brandId
              });
            }
          }
        }
      }
    }

    console.log(`✅ [车型匹配器] 搜索索引构建完成，包含 ${this.modelSearchIndex.size} 个关键词`);
  }

  /**
   * 从车型名称中提取关键词
   */
  extractKeywords(modelName) {
    // 移除特殊字符，分割单词
    const words = modelName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length >= 2);

    const keywords = new Set(words);

    // 添加组合词（如 "ALPHARD 2.5" -> ["alphard", "2.5", "alphard 2.5"]）
    for (let i = 0; i < words.length - 1; i++) {
      keywords.add(`${words[i]} ${words[i + 1]}`);
      if (i < words.length - 2) {
        keywords.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      }
    }

    return Array.from(keywords);
  }

  /**
   * 智能车型匹配
   * @param {string} userInput - 用户输入的车型名称
   * @param {string} brandName - 品牌名称 (可选)
   * @returns {Array} 匹配的车型列表，按相关度排序
   */
  async findModels(userInput, brandName = null) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!userInput || typeof userInput !== 'string') {
      return [];
    }

    const normalizedInput = userInput.toLowerCase().trim();

    // 第一步：别名映射
    const mappedInput = this.applyAliasMapping(normalizedInput);

    // 第二步：确定品牌ID
    let brandId = null;
    if (brandName) {
      brandId = await this.findBrandId(brandName);
    }

    // 第三步：执行匹配
    const matches = await this.performModelSearch(mappedInput, brandId);

    // 第四步：排序和过滤
    return this.rankAndFilterResults(matches, mappedInput);
  }

  /**
   * 应用车型别名映射
   */
  applyAliasMapping(input) {
    for (const [canonical, aliases] of Object.entries(this.modelAliases)) {
      for (const alias of aliases) {
        if (input.includes(alias.toLowerCase())) {
          return input.replace(alias.toLowerCase(), canonical);
        }
      }
    }
    return input;
  }

  /**
   * 根据品牌名称查找品牌ID
   */
  async findBrandId(brandName) {
    const brandMapper = require('./brandMapper');
    const mappedBrand = brandMapper.mapBrand(brandName);

    for (const [id, brand] of this.brandMap) {
      if (brand.name === mappedBrand || brand.nameEn === mappedBrand) {
        return id;
      }
    }

    return null;
  }

  /**
   * 执行车型搜索
   */
  async performModelSearch(input, brandId) {
    const matches = new Map(); // 使用Map去重

    // 1. 精确匹配
    if (brandId && this.modelIndex.has(brandId)) {
      const brandModels = this.modelIndex.get(brandId);
      for (const model of brandModels) {
        if (model.normalized === input || model.name.toLowerCase() === input) {
          matches.set(model.id, { ...model, matchType: 'exact', score: 100 });
        }
      }
    }

    // 2. 关键词匹配
    const keywords = this.extractKeywords(input);
    for (const keyword of keywords) {
      if (this.modelSearchIndex.has(keyword)) {
        for (const model of this.modelSearchIndex.get(keyword)) {
          // 如果指定了品牌，只返回该品牌的车型
          if (!brandId || model.brandId === brandId) {
            const existingMatch = matches.get(model.id);
            if (!existingMatch) {
              matches.set(model.id, {
                ...model,
                matchType: 'keyword',
                score: this.calculateScore(model.normalized, input, keyword)
              });
            } else {
              // 更新更高的分数
              const newScore = this.calculateScore(model.normalized, input, keyword);
              if (newScore > existingMatch.score) {
                existingMatch.score = newScore;
                existingMatch.matchType = 'keyword';
              }
            }
          }
        }
      }
    }

    // 3. 模糊匹配（作为兜底）
    if (matches.size === 0 && brandId && this.modelIndex.has(brandId)) {
      const brandModels = this.modelIndex.get(brandId);
      for (const model of brandModels) {
        const similarity = this.calculateSimilarity(input, model.normalized);
        if (similarity > 0.6) { // 相似度阈值
          matches.set(model.id, {
            ...model,
            matchType: 'fuzzy',
            score: Math.round(similarity * 60)
          });
        }
      }
    }

    return Array.from(matches.values());
  }

  /**
   * 计算匹配分数
   */
  calculateScore(modelName, input, matchedKeyword) {
    let score = 50; // 基础分数

    // 完全匹配加分
    if (modelName === input) {
      score += 50;
    }

    // 关键词长度加分
    score += matchedKeyword.length * 2;

    // 输入长度占车型比例加分
    const ratio = matchedKeyword.length / modelName.length;
    score += Math.round(ratio * 20);

    return Math.min(100, score);
  }

  /**
   * 计算字符串相似度
   */
  calculateSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) {
      return 1.0;
    }

    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * 计算编辑距离
   */
  levenshteinDistance(str1, str2) {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * 对结果进行排序和过滤
   */
  rankAndFilterResults(matches, input) {
    // 按分数排序
    matches.sort((a, b) => {
      // 首先按匹配类型排序
      const typeOrder = { 'exact': 3, 'keyword': 2, 'fuzzy': 1 };
      const typeDiff = typeOrder[b.matchType] - typeOrder[a.matchType];

      if (typeDiff !== 0) return typeDiff;

      // 然后按分数排序
      return b.score - a.score;
    });

    // 返回前20个结果
    return matches.slice(0, 20).map(match => ({
      id: match.id,
      name: match.name,
      score: match.score,
      matchType: match.matchType,
      vehicleCount: match.count
    }));
  }

  /**
   * 获取品牌下的所有车型
   */
  async getModelsByBrand(brandName) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const brandId = await this.findBrandId(brandName);
    if (!brandId || !this.modelIndex.has(brandId)) {
      return [];
    }

    return this.modelIndex.get(brandId).map(model => ({
      id: model.id,
      name: model.name,
      vehicleCount: model.count
    }));
  }

  /**
   * 获取热门车型
   */
  async getPopularModels(limit = 20) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const allModels = [];
    for (const models of this.modelIndex.values()) {
      allModels.push(...models);
    }

    return allModels
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map(model => ({
        id: model.id,
        name: model.name,
        vehicleCount: model.count
      }));
  }
}

module.exports = new ModelMatcher();