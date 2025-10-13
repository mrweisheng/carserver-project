const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CarBrand = sequelize.define('CarBrand', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
    comment: '品牌ID'
  },
  brand_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    comment: '品牌名称'
  },
  brand_name_en: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '品牌英文名'
  },
  vehicle_count: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0,
    comment: '该品牌车辆数量'
  },
  is_active: {
    type: DataTypes.TINYINT,
    allowNull: true,
    defaultValue: 1,
    comment: '是否启用：1=启用, 0=禁用'
  }
}, {
  tableName: 'car_brands',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  comment: '汽车品牌表'
});

module.exports = CarBrand;