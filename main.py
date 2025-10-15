#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
车辆搜索API - 自然语言转SQL查询服务
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict
import mysql.connector
import requests
import os
from datetime import datetime

app = FastAPI(
    title="车辆搜索API",
    description="基于自然语言的车辆信息查询API",
    version="2.0.0"
)

# 允许跨域请求
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 配置
CONFIG = {
    "database": {
        "host": os.getenv("DB_HOST", "103.117.122.192"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "database": os.getenv("DB_NAME", "car_info_db"),
        "user": os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", "1qaz!QAZ2wsx@WSX"),
        "charset": "utf8mb4"
    },
    "deepseek": {
        "api_url": "https://api.deepseek.com/chat/completions",
        "api_key": os.getenv("DEEPSEEK_API_KEY", "sk-417f8015dc914f14844d796d2296d80d"),
        "model": "deepseek-chat"
    }
}

# 数据模型
class SearchRequest(BaseModel):
    query: str
    limit: Optional[int] = 20

class VehicleResponse(BaseModel):
    vehicle_id: str
    car_brand: str
    car_model: Optional[str] = None
    year: Optional[str] = None
    current_price: Optional[float] = None
    original_price: Optional[float] = None
    seats: Optional[str] = None
    fuel_type: Optional[str] = None
    transmission: Optional[str] = None
    car_category: Optional[str] = None
    description: Optional[str] = None
    contact_name: Optional[str] = None
    phone_number: Optional[str] = None
    car_url: Optional[str] = None

class SearchResponse(BaseModel):
    success: bool
    message: str
    data: List[VehicleResponse]
    total: int
    sql_query: str
    execution_time: float

# 数据库连接
def get_db_connection():
    """获取数据库连接"""
    try:
        conn = mysql.connector.connect(**CONFIG["database"])
        return conn
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"数据库连接失败: {str(e)}")

# 核心功能：自然语言转SQL
def generate_sql_from_natural_language(query: str) -> str:
    """使用DeepSeek API将自然语言转换为SQL查询"""
    
    prompt = f"""你是专业的MySQL查询生成器。根据用户查询生成SQL语句。

数据库信息:
- vehicles表结构:
  * vehicle_id (车辆编号)
  * car_brand (繁体品牌名，如"豐田 TOYOTA")
  * car_model (车型)
  * year (年份)
  * current_price (现价，数字类型)
  * original_price (原价，数字类型)
  * seats (座位数，格式如"5 座位")
  * fuel_type (燃料类型)
  * transmission (变速箱)
  * car_category (车型类别)
  * vehicle_status (车辆状态: 1=未售, 2=已售)
  * description (描述)
  * contact_name (联系人)
  * phone_number (电话)
  * car_url (详情链接)

重要规则:
1. 品牌名都是繁体中文，使用LIKE匹配: car_brand LIKE '%豐田%'
2. 座位数格式"5 座位"，提取数字: CAST(SUBSTRING_INDEX(seats, ' ', 1) AS UNSIGNED)
3. 年份是字符串，需要转换: CAST(year AS UNSIGNED)
4. 只查询未售车辆: vehicle_status = 1
5. 价格字段current_price是数字类型，直接比较
6. 总是添加LIMIT限制

用户查询: "{query}"

请只返回纯SQL语句，不要任何解释或格式标记:"""

    headers = {
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {CONFIG["deepseek"]["api_key"]}'
    }

    data = {
        'model': CONFIG["deepseek"]["model"],
        'messages': [
            {'role': 'system', 'content': '你是专业的SQL查询生成器。'},
            {'role': 'user', 'content': prompt}
        ],
        'temperature': 0.1,
        'max_tokens': 500
    }

    try:
        response = requests.post(
            CONFIG["deepseek"]["api_url"],
            headers=headers,
            json=data,
            timeout=30
        )

        if response.status_code == 200:
            raw_sql = response.json()['choices'][0]['message']['content'].strip()
            
            # 清理SQL格式
            sql_query = raw_sql
            if sql_query.startswith('```sql'):
                sql_query = sql_query[6:]
            if sql_query.startswith('```'):
                sql_query = sql_query[3:]
            if sql_query.endswith('```'):
                sql_query = sql_query[:-3]
            sql_query = sql_query.strip()
            
            # 安全检查：确保是SELECT语句
            if not sql_query.upper().startswith('SELECT'):
                raise ValueError("生成的SQL不是SELECT语句")
            
            return sql_query
        else:
            raise Exception(f"API调用失败: {response.status_code}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SQL生成失败: {str(e)}")

# 执行SQL查询
def execute_sql_query(sql_query: str) -> List[Dict]:
    """执行SQL查询并返回结果"""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    
    try:
        cursor.execute(sql_query)
        results = cursor.fetchall()
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"查询执行失败: {str(e)}")
    finally:
        cursor.close()
        conn.close()

# API端点
@app.get("/")
async def root():
    """API根路径"""
    return {
        "message": "车辆搜索API",
        "version": "2.0.0",
        "description": "基于自然语言的车辆信息查询API",
        "endpoints": {
            "health": "/api/health",
            "search": "/api/search"
        }
    }

@app.get("/api/health")
async def health_check():
    """健康检查"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.close()
        conn.close()
        return {"status": "healthy", "database": "connected"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"健康检查失败: {str(e)}")

@app.post("/api/search", response_model=SearchResponse)
async def search_vehicles(request: SearchRequest):
    """车辆搜索API - 核心功能"""
    start_time = datetime.now()
    
    try:
        # 1. 自然语言转SQL
        sql_query = generate_sql_from_natural_language(request.query)
        
        # 2. 添加LIMIT限制
        if "LIMIT" not in sql_query.upper():
            sql_query += f" LIMIT {request.limit}"
        
        # 3. 执行查询
        results = execute_sql_query(sql_query)
        
        # 4. 转换数据格式
        vehicles = []
        for row in results:
            vehicle = VehicleResponse(
                vehicle_id=row.get('vehicle_id', ''),
                car_brand=row.get('car_brand', ''),
                car_model=row.get('car_model'),
                year=row.get('year'),
                current_price=float(row.get('current_price', 0)) if row.get('current_price') else None,
                original_price=float(row.get('original_price', 0)) if row.get('original_price') else None,
                seats=row.get('seats'),
                fuel_type=row.get('fuel_type'),
                transmission=row.get('transmission'),
                car_category=row.get('car_category'),
                description=row.get('description'),
                contact_name=row.get('contact_name'),
                phone_number=row.get('phone_number'),
                car_url=row.get('car_url')
            )
            vehicles.append(vehicle)
        
        execution_time = (datetime.now() - start_time).total_seconds()
        
        return SearchResponse(
            success=True,
            message="查询成功",
            data=vehicles,
            total=len(vehicles),
            sql_query=sql_query,
            execution_time=execution_time
        )
    
    except HTTPException:
        raise
    except Exception as e:
        return SearchResponse(
            success=False,
            message=f"查询失败: {str(e)}",
            data=[],
            total=0,
            sql_query="",
            execution_time=0
        )

if __name__ == "__main__":
    import uvicorn
    print("启动车辆搜索API服务...")
    print("服务地址: http://localhost:8000")
    print("API文档: http://localhost:8000/docs")
    uvicorn.run(app, host="0.0.0.0", port=8000)