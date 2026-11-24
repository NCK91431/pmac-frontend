# 微电网收益测算 · 第三方算法对接说明

> 返回体字段以算法侧 `api-contract.md`（schema `1.0.0`）为准，本文只记录我方调用方式与请求体。

## 1. 调用方式（异步任务）

| 步骤 | 请求 | 说明 |
|---|---|---|
| 创建任务 | `POST {BASE}/tasks` | `BASE` 形如 `https://<域名>/service/v1` |
| 查询状态 | `GET {BASE}/tasks/{task_id}` | 成功态为 `completed`，失败态 `failed / cancelled / interrupted` |
| 取结果 | `GET {BASE}/tasks/{task_id}/result` | 返回契约报告 JSON |

- 鉴权：`Authorization: Bearer {KEY}`，另有 IP 白名单
- 幂等：`Idempotency-Key: microgrid-{id}-v1`
- 轮询：3 秒/次，总预算 40 分钟；`429/503` 按 `Retry-After` 重试
- 注意：异步失败时状态接口仍返回 HTTP 200，必须读取 `status=failed` 与 `error`

## 2. 请求体

```json
{
  "request_id": 12,
  "params": {
    "power_kw": 1300,
    "energy_kwh": 2610,
    "grid_limit_kw": 1800,
    "efficiency": 0.88,
    "initial_soc": 0,
    "soc_min": 0,
    "soc_max": 1,
    "user_flat": 0.56,
    "balance_flat": 0.375,
    "annual_price": 0.37214,
    "max_gap_minutes": 5,
    "limit_mode": "charging",
    "allow_pooling": true,
    "daily_terminal": false,
    "export_price_yuan_per_kwh": 0
  },
  "zip_url": "https://<域名>/user_uploads/12/data.zip",
  "settlement_price_url": "https://<域名>/settlement-price/settlement-price.xlsx",
  "image_url": "https://<域名>/user_uploads/12/bill.png",
  "data_confirmations": {
    "allow_interpolation": false,
    "keep_negative_load_points": false,
    "use_common_date_range": false
  }
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| request_id | number | 是 | 任务号，原样带回 |
| params | object | 是 | 见下表 |
| zip_url | string | 是 | 负荷数据包直链，算法自行下载，我方不解压 |
| settlement_price_url | string | 是 | 现货结算电价 XLSX 直链；缺省/为空算法返回 422 `INVALID_SETTLEMENT_PRICE_URL` |
| image_url | string / null | 否 | 电费单图片直链，仅归档，不做 OCR |
| data_confirmations | object | 否 | 三项默认 `false`；为 false 且数据异常时算法返回 422 |

### params

| 字段 | 单位 | 说明 |
|---|---|---|
| power_kw | kW | 储能额定功率 |
| energy_kwh | kWh | 储能额定容量 |
| grid_limit_kw | kW | 市电功率上限 |
| efficiency | 0~1 | 往返效率 |
| initial_soc / soc_min / soc_max | 0~1 | 初始 SOC 与上下限 |
| user_flat | 元/kWh | 用户平段电价 |
| balance_flat | 元/kWh | 峰谷平衡平段基准价 |
| annual_price | 元/kWh | 年度交易均价 |
| max_gap_minutes | 分钟 | 允许线性补齐的最长空缺 |
| limit_mode | `charging` / `always` | 市电上限适用范围（算法侧映射为 `all_day`） |
| allow_pooling | boolean | 多路市电共同结算且允许功率汇用 |
| daily_terminal | boolean | 每日末 SOC 回到日初 |
| export_price_yuan_per_kwh | 元/kWh | 上网电价，≥0，缺省 0；按 number 传入，不换算 |

## 3. 结算电价文件要求

- 顶层字段，必须算法可直接 `GET` 的 HTTPS 直链；不接受本地路径、预览页、目录地址
- 首期无额外鉴权；若需鉴权须另行约定
- 须在任务开始前长期有效；有时效签名需说明续期方式
- XLSX：第一列日期 + 96 个时段（00:00~23:45）；单位 元/MWh，算法按 ÷1000 换算
- 必须完整覆盖实际运行日期；缺失/重复/非数值将导致任务 `failed`
- 我方通过环境变量 `MICROGRID_SETTLEMENT_PRICE_URL` 下发；改动价格需新 `request_id` 版本

## 4. 错误码

| code | 时机 | 含义 |
|---|---|---|
| INVALID_SETTLEMENT_PRICE_URL | 受理前 422 | 电价链接缺失或不可下载 |
| INVALID_EXPORT_PRICE | 受理前 422 | 上网电价类型/范围无效 |
| SETTLEMENT_PRICE_DOWNLOAD_FAILED | 任务 failed | 电价下载失败 |
| SETTLEMENT_PRICE_FORMAT_UNSUPPORTED | 任务 failed | 表头/格式不支持 |
| SETTLEMENT_PRICE_COVERAGE_MISSING | 任务 failed | 缺少测算日期或时段价格 |
| SETTLEMENT_PRICE_DUPLICATE | 任务 failed | 同日期重复或冲突 |
| CONFIRMATION_REQUIRED | 受理前 422 | 数据需用户确认 |

## 5. 报告展示约定

- 上网抵减已计入零售侧与合计收益，前端不得再次累加
- 新增度电日收益 `increment_yuan_per_kwh_day` 按 4 位小数展示，不乘 100
- 金额按 2 位小数展示，JSON 保留原值
- 建议回显：`config.export_price_yuan_per_kwh`、`metrics.actual/optimized_export_kwh`、`metrics.actual/optimized_retail_export_cost_reduction_yuan`
