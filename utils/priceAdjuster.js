/**
 * 价格调整工具
 * 根据配置的百分比调整价格，并进位到整数
 */

/**
 * 调整单个价格
 * @param {number|string} price - 原始价格
 * @param {number} adjustmentPercent - 调整百分比（如10表示增加10%）
 * @returns {number|null} 调整后的价格（进位到整数），如果输入无效则返回null
 */
function adjustPrice(price, adjustmentPercent = 0) {
  // 验证输入
  if (price === null || price === undefined || price === '') {
    return null;
  }

  // 转换为数字
  const numPrice = parseFloat(price);
  if (isNaN(numPrice) || numPrice < 0) {
    return null;
  }

  // 如果调整百分比为0或无效，直接返回原价格（转为整数）
  const numAdjustment = parseFloat(adjustmentPercent);
  if (isNaN(numAdjustment) || numAdjustment <= 0) {
    return Math.ceil(numPrice);
  }

  // 计算调整后的价格
  const adjustedPrice = numPrice * (1 + numAdjustment / 100);
  
  // 进位到整数
  return Math.ceil(adjustedPrice);
}

/**
 * 调整车辆对象中的价格字段
 * @param {Object} vehicle - 车辆对象
 * @param {number} adjustmentPercent - 调整百分比
 * @returns {Object} 调整后的车辆对象
 */
function adjustVehiclePrices(vehicle, adjustmentPercent = 0) {
  if (!vehicle || typeof vehicle !== 'object') {
    return vehicle;
  }

  // 创建副本避免修改原对象
  const adjustedVehicle = { ...vehicle };

  // 调整数字价格字段
  if (adjustedVehicle.current_price !== undefined) {
    adjustedVehicle.current_price = adjustPrice(adjustedVehicle.current_price, adjustmentPercent);
  }

  if (adjustedVehicle.original_price !== undefined) {
    adjustedVehicle.original_price = adjustPrice(adjustedVehicle.original_price, adjustmentPercent);
  }

  // price字段是格式化字符串，不需要调整，前端会根据current_price和original_price重新格式化

  return adjustedVehicle;
}

/**
 * 批量调整车辆列表中的价格
 * @param {Array} vehicles - 车辆列表
 * @param {number} adjustmentPercent - 调整百分比
 * @returns {Array} 调整后的车辆列表
 */
function adjustVehicleListPrices(vehicles, adjustmentPercent = 0) {
  if (!Array.isArray(vehicles)) {
    return vehicles;
  }

  return vehicles.map(vehicle => adjustVehiclePrices(vehicle, adjustmentPercent));
}

/**
 * 从环境变量获取价格调整百分比
 * @returns {number} 价格调整百分比
 */
function getPriceAdjustmentPercent() {
  const percent = process.env.PRICE_ADJUSTMENT_PERCENT;
  const numPercent = parseFloat(percent);
  
  // 如果配置无效或为负数，返回0（不调整）
  if (isNaN(numPercent) || numPercent < 0) {
    return 0;
  }
  
  return numPercent;
}

module.exports = {
  adjustPrice,
  adjustVehiclePrices,
  adjustVehicleListPrices,
  getPriceAdjustmentPercent
};