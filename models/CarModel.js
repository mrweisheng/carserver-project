const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CarModel = sequelize.define('CarModel', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
    comment: '车型ID'
  },
  brand_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '品牌ID'
  },
  model_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '车型名称'
  },
  model_name_normalized: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '标准化车型名称（去空格、统一大小写）'
  },
  vehicle_count: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0,
    comment: '该车型车辆数量'
  },
  is_active: {
    type: DataTypes.TINYINT,
    allowNull: true,
    defaultValue: 1,
    comment: '是否启用：1=启用, 0=禁用'
  }
}, {
  tableName: 'car_models',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  comment: '汽车车型表',
  indexes: [
    {
      unique: true,
      fields: ['brand_id', 'model_name_normalized'],
      name: 'uk_brand_model'
    }
  ]
});

module.exports = CarModel;