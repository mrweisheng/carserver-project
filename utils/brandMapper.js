/**
 * 品牌名称映射工具
 * 处理用户输入的品牌名称到数据库中实际存储的品牌名称的映射
 * 例如：奔驰 -> 平治 MERCEDES-BENZ, 路虎 -> 越野路華 LAND ROVER
 */

class BrandMapper {
  constructor() {
    // 品牌名称映射表
    this.brandMappings = {
      // 德系品牌
      '奔驰': '平治 MERCEDES-BENZ',
      '平治': '平治 MERCEDES-BENZ',
      'mercedes': '平治 MERCEDES-BENZ',
      'benz': '平治 MERCEDES-BENZ',
      '梅赛德斯': '平治 MERCEDES-BENZ',
      '梅赛德斯奔驰': '平治 MERCEDES-BENZ',

      '宝马': '寶馬 BMW',
      'bmw': '寶馬 BMW',
      '宝馬': '寶馬 BMW',

      '奥迪': '奧迪 AUDI',
      'audi': '奧迪 AUDI',

      '保时捷': '保時捷 PORSCHE',
      'porsche': '保時捷 PORSCHE',
      '波時捷': '保時捷 PORSCHE',

      '大众': '福士 VOLKSWAGEN',
      '福士': '福士 VOLKSWAGEN',
      'volkswagen': '福士 VOLKSWAGEN',
      'vw': '福士 VOLKSWAGEN',

      // 日系品牌
      '丰田': '豐田 TOYOTA',
      '豐田': '豐田 TOYOTA',
      'toyota': '豐田 TOYOTA',

      '本田': '本田 HONDA',
      'honda': '本田 HONDA',

      '日产': '日產 NISSAN',
      '日產': '日產 NISSAN',
      'nissan': '日產 NISSAN',

      '雷克萨斯': '凌志 LEXUS',
      '凌志': '凌志 LEXUS',
      'lexus': '凌志 LEXUS',

      '马自达': '萬事得 MAZDA',
      '萬事得': '萬事得 MAZDA',
      'mazda': '萬事得 MAZDA',

      '铃木': '鈴木 SUZUKI',
      '鈴木': '鈴木 SUZUKI',
      'suzuki': '鈴木 SUZUKI',

      '斯巴鲁': '富士 SUBARU',
      '富士': '富士 SUBARU',
      'subaru': '富士 SUBARU',

      '三菱': '三菱 MITSUBISHI',
      'mitsubishi': '三菱 MITSUBISHI',

      '五十铃': '五十鈴 ISUZU',
      '五十鈴': '五十鈴 ISUZU',
      'isuzu': '五十鈴 ISUZU',

      // 美系品牌
      '特斯拉': '特斯拉 TESLA',
      'tesla': '特斯拉 TESLA',

      '福特': '福特 FORD',
      'ford': '福特 FORD',

      // 韩系品牌
      '现代': '現代 HYUNDAI',
      '現代': '現代 HYUNDAI',
      'hyundai': '現代 HYUNDAI',

      '起亚': '起亞 KIA',
      '起亞': '起亞 KIA',
      'kia': '起亞 KIA',

      // 欧系其他品牌
      '沃尔沃': '富豪 VOLVO',
      '富豪': '富豪 VOLVO',
      'volvo': '富豪 VOLVO',

      '捷豹': '積架 JAGUAR',
      '積架': '積架 JAGUAR',
      'jaguar': '積架 JAGUAR',

      '路虎': '越野路華 LAND ROVER',
      '路华': '越野路華 LAND ROVER',
      'land rover': '越野路華 LAND ROVER',
      '路寶': '越野路華 LAND ROVER',

      'mini': '迷你 MINI',
      '迷你': '迷你 MINI',

      '标致': '標緻 PEUGEOT',
      '標緻': '標緻 PEUGEOT',
      'peugeot': '標緻 PEUGEOT',

      // 意大利品牌
      '法拉利': '法拉利 FERRARI',
      'ferrari': '法拉利 FERRARI',

      '兰博基尼': '林寶堅尼 LAMBORGHINI',
      '林寶堅尼': '林寶堅尼 LAMBORGHINI',
      'lamborghini': '林寶堅尼 LAMBORGHINI',

      '玛莎拉蒂': '瑪莎拉蒂 MASERATI',
      '瑪莎拉蒂': '瑪莎拉蒂 MASERATI',
      'maserati': '瑪莎拉蒂 MASERATI',

      '阿尔法罗密欧': '愛快 ALFAROMEO',
      '愛快': '愛快 ALFAROMEO',
      'alfaromeo': '愛快 ALFAROMEO',

      // 英国品牌
      '宾利': '賓利 BENTLEY',
      '賓利': '賓利 BENTLEY',
      'bentley': '賓利 BENTLEY',

      '劳斯莱斯': '勞斯萊斯 ROLLS ROYCE',
      '勞斯萊斯': '勞斯萊斯 ROLLS ROYCE',
      'rolls royce': '勞斯萊斯 ROLLS ROYCE',

      '迈凯伦': '麥拿倫 MCLAREN',
      '麥拿倫': '麥拿倫 MCLAREN',
      'mclaren': '麥拿倫 MCLAREN',

      '阿斯顿马丁': '阿士頓馬田 ASTON MARTIN',
      '阿士頓馬田': '阿士頓馬田 ASTON MARTIN',
      'aston martin': '阿士頓馬田 ASTON MARTIN',

      '莲花': '蓮花 LOTUS',
      '蓮花': '蓮花 LOTUS',
      'lotus': '蓮花 LOTUS',

      // 中国品牌
      '比亚迪': '比亞迪 BYD',
      '比亞迪': '比亞迪 BYD',
      'byd': '比亞迪 BYD',

      // 其他品牌
      '讴歌': '極品 ACURA',
      '極品': '極品 ACURA',
      'acura': '極品 ACURA',

      'infiniti': 'INFINITI',

      'jeep': 'JEEP',

      '雪铁龙': '先進 CITROEN',
      '先進': '先進 CITROEN',
      'citroen': '先進 CITROEN',

      '雷诺': '雷諾 RENAULT',
      '雷諾': '雷諾 RENAULT',
      'renault': '雷諾 RENAULT',

      '菲亚特': '快意 FIAT',
      '快意': '快意 FIAT',
      'fiat': '快意 FIAT',

      '双龙': '雙龍 SSANGYONG',
      '雙龍': '雙龍 SSANGYONG',
      'ssangyong': '雙龍 SSANGYONG',

      'smart': 'SMART',

      '大发': '大發 DAIHATSU',
      '大發': '大發 DAIHATSU',
      'daihatsu': '大發 DAIHATSU',

      // 商用车品牌
      'scania': 'SCANIA',
      '福田': '福田 FOTON',
      'foton': '福田 FOTON',
      '江淮': '江淮 JAC',
      'jac': '江淮 JAC',
      'man': '猛獅 MAN',
      '猛獅': '猛獅 MAN',
      'sinotruk': '中國重汽 SINOTRUK',
      '中国重汽': '中國重汽 SINOTRUK',
      '中國重汽': '中國重汽 SINOTRUK',
      '欧宝': '歐寶 OPEL',
      '歐寶': '歐寶 OPEL',
      'opel': '歐寶 OPEL',
      '依维柯': '歐霸 IVECO',
      '歐霸': '歐霸 IVECO',
      'iveco': '歐霸 IVECO',
      '萨博': '紳寶 SAAB',
      '紳寶': '紳寶 SAAB',
      'saab': '紳寶 SAAB',
      '日产柴': '大實力 UD',
      '大實力': '大實力 UD',
      'ud': '大實力 UD',
      '日野': '日野 HINO',
      'hino': '日野 HINO'
    };

    // 预编译正则表达式以提高性能
    this.compiledPatterns = new Map();
    this.compilePatterns();
  }

  /**
   * 预编译所有品牌的正则表达式模式
   */
  compilePatterns() {
    for (const [userInput, dbValue] of Object.entries(this.brandMappings)) {
      const pattern = new RegExp(userInput, 'i'); // 不区分大小写
      this.compiledPatterns.set(pattern, dbValue);
    }
  }

  /**
   * 映射用户输入的品牌名称到数据库中的品牌名称
   * @param {string} userInput - 用户输入的品牌名称
   * @returns {string} - 数据库中的品牌名称
   */
  mapBrand(userInput) {
    if (!userInput || typeof userInput !== 'string') {
      return userInput;
    }

    const normalizedInput = userInput.trim();

    // 首先尝试精确匹配（不区分大小写）
    for (const [pattern, dbValue] of this.compiledPatterns) {
      if (pattern.test(normalizedInput)) {
        console.log(`🚗 [品牌映射] "${normalizedInput}" -> "${dbValue}"`);
        return dbValue;
      }
    }

    // 如果没有找到匹配，尝试包含匹配
    for (const [userInput, dbValue] of Object.entries(this.brandMappings)) {
      if (normalizedInput.toLowerCase().includes(userInput.toLowerCase()) ||
          userInput.toLowerCase().includes(normalizedInput.toLowerCase())) {
        console.log(`🚗 [品牌映射] "${normalizedInput}" -> "${dbValue}" (包含匹配)`);
        return dbValue;
      }
    }

    // 如果没有找到匹配，返回原始输入
    console.log(`🚗 [品牌映射] "${normalizedInput}" -> 无匹配，返回原值`);
    return normalizedInput;
  }

  /**
   * 批量映射品牌名称
   * @param {Array<string>} brandNames - 品牌名称数组
   * @returns {Array<string>} - 映射后的品牌名称数组
   */
  mapBrands(brandNames) {
    if (!Array.isArray(brandNames)) {
      return brandNames;
    }

    return brandNames.map(brand => this.mapBrand(brand));
  }

  /**
   * 获取所有可用的品牌映射
   * @returns {Object} - 品牌映射对象
   */
  getAllMappings() {
    return { ...this.brandMappings };
  }

  /**
   * 检查是否支持某个品牌的映射
   * @param {string} brand - 品牌名称
   * @returns {boolean} - 是否支持映射
   */
  hasMapping(brand) {
    if (!brand || typeof brand !== 'string') {
      return false;
    }

    const normalizedInput = brand.trim();

    for (const pattern of this.compiledPatterns.keys()) {
      if (pattern.test(normalizedInput)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 获取品牌的所有可能输入形式
   * @param {string} dbBrandName - 数据库中的品牌名称
   * @returns {Array<string>} - 所有可能的输入形式
   */
  getBrandVariations(dbBrandName) {
    const variations = [];

    for (const [userInput, dbValue] of Object.entries(this.brandMappings)) {
      if (dbValue === dbBrandName) {
        variations.push(userInput);
      }
    }

    return variations;
  }
}

module.exports = new BrandMapper();