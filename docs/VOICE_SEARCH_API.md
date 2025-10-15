# 语音搜索 API 文档

## 📋 概述

语音搜索API基于AI技术，将用户的自然语言查询转换为结构化的数据库查询，提供智能化的车辆搜索体验。用户可以使用自然语言描述需求，系统会自动解析并返回匹配的车辆信息。

## 🚀 主要功能

### 1. 自然语言搜索
- 支持中文自然语言查询
- 智能解析品牌、车型、年份、价格、座位数等条件
- 自动处理简繁体品牌名转换
- 支持复杂查询条件组合

### 2. 搜索建议
- 实时提供品牌和车型建议
- 基于数据热度的智能推荐
- 快速补全功能

### 3. 性能优化
- 智能缓存机制
- 降级查询策略
- 响应时间监控

## 🔧 API 接口

### 1. 自然语言搜索

**接口地址**: `POST /api/voice-search`

**请求头**:
```
Content-Type: application/json
Authorization: Bearer <token> (可选，用于获取完整手机号)
```

**请求参数**:
```json
{
  "query": "找一辆5座的丰田车，价格不超过10万",
  "limit": 20,        // 可选，每页数量，默认20，最大50
  "page": 1           // 可选，页码，默认1
}
```

**响应示例**:
```json
{
  "code": 200,
  "message": "语音搜索成功",
  "data": {
    "query": "找一辆5座的丰田车，价格不超过10万",
    "parsed_params": {
      "car_brand": "豐田",
      "seats": "5",
      "max_price": 100000
    },
    "vehicles": [
      {
        "id": 1,
        "vehicle_id": "V12345",
        "car_brand": "豐田 TOYOTA",
        "car_model": "CAMRY",
        "year": "2020",
        "seats": "5座位",
        "current_price": 95000,
        "original_price": 120000,
        "contact_name": "张先生",
        "phone_number": "13******00", // 未登录用户显示脱敏
        "images": [
          {
            "id": 1,
            "image_url": "https://example.com/image1.jpg",
            "image_order": 1
          }
        ]
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 3,
      "total_count": 45,
      "limit": 20,
      "has_next": true,
      "has_prev": false
    },
    "performance": {
      "execution_time_ms": 245,
      "ai_parse_time_ms": "N/A",
      "db_query_time_ms": 245
    }
  }
}
```

### 2. 搜索建议

**接口地址**: `GET /api/voice-search/suggestions`

**请求参数**:
```
query=丰田    // 搜索关键词，最少2个字符
```

**响应示例**:
```json
{
  "code": 200,
  "message": "获取搜索建议成功",
  "data": {
    "query": "丰田",
    "suggestions": [
      {
        "type": "brand",
        "text": "豐田 TOYOTA",
        "count": 1250
      },
      {
        "type": "model",
        "text": "CAMRY",
        "count": 180
      }
    ]
  }
}
```

### 3. 搜索统计

**接口地址**: `GET /api/voice-search/stats`

**响应示例**:
```json
{
  "code": 200,
  "message": "获取搜索统计成功",
  "data": {
    "total_searches": 1250,
    "popular_queries": [
      "丰田5座车",
      "本田7座",
      "10万以下SUV"
    ],
    "success_rate": 0.95,
    "avg_response_time": 320
  }
}
```

## 🎯 支持的查询类型

### 1. 品牌查询
```
"丰田车"
"本田"
"宝马BMW"
```

### 2. 座位数查询
```
"5座车"
"7座SUV"
"5座或7座"
```

### 3. 价格查询
```
"10万以下"
"5-10万"
"不超过15万"
"20万以上"
```

### 4. 年份查询
```
"2020年"
"近3年"
"2018年以后"
```

### 5. 组合查询
```
"找一辆5座的丰田车，价格不超过10万"
"2020年的本田SUV，7座，15万左右"
"宝马或奔驰，5座，价格20万以内"
```

## 🔒 隐私保护

- **手机号脱敏**: 未登录用户显示脱敏手机号 (`13******00`)
- **登录用户**: 显示完整联系信息
- **安全机制**: 所有查询都经过安全验证

## ⚡ 性能特性

### 1. 缓存机制
- 搜索结果缓存5分钟
- 相同查询快速响应
- 智能缓存键生成

### 2. 降级策略
- AI解析失败时使用关键词匹配
- 确保服务可用性
- 基础功能始终可用

### 3. 监控指标
- 查询响应时间
- AI解析成功率
- 缓存命中率

## 🛠️ 配置说明

### 环境变量
```bash
# AI配置
DEEPSEEK_API_URL=https://api.deepseek.com/chat/completions
DEEPSEEK_API_KEY=your_api_key
DEEPSEEK_MODEL=deepseek-chat

# 语音转文本配置（可选）
SPEECH_TO_TEXT_ENABLED=false
SPEECH_TO_TEXT_PROVIDER=whisper
SPEECH_TO_TEXT_API_KEY=your_speech_api_key
```

## 🧪 测试示例

### 1. 基础搜索
```bash
curl -X POST http://localhost:3000/api/voice-search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "丰田5座车",
    "limit": 10
  }'
```

### 2. 复杂查询
```bash
curl -X POST http://localhost:3000/api/voice-search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "找一辆7座的SUV，价格不超过15万，2020年以后",
    "limit": 5
  }'
```

### 3. 搜索建议
```bash
curl -X GET "http://localhost:3000/api/voice-search/suggestions?query=丰田"
```

## 🚨 错误处理

### 常见错误码
- `400`: 请求参数错误
- `401`: 未授权访问
- `429`: 请求过于频繁
- `500`: 服务器内部错误

### 错误响应示例
```json
{
  "code": 400,
  "message": "搜索查询不能为空",
  "data": null
}
```

## 🔮 未来规划

### 1. 语音输入支持
- 集成语音转文本API
- 支持方言识别
- 实时语音流处理

### 2. 智能对话
- 多轮对话支持
- 上下文理解
- 查询 refinements

### 3. 个性化推荐
- 用户偏好学习
- 历史搜索分析
- 智能推荐算法

## 📞 技术支持

如有问题或建议，请联系开发团队或查看项目文档。