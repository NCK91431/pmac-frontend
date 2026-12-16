# 27 年签约指导 · 设计文档

日期：2026-11-24
前端工程：`/Users/guansiyu/Desktop/frontend-code`
后端工程：`/Users/guansiyu/Desktop/backend-code`
计算口径来源：`新需求文档/27年签约指导/27年签约指导-产品逻辑与计算关系说明.md`
交互原型参考：`新需求文档/27年签约指导/27年签约指导原型/sign.html`
本期原型图：`docs/27-signing-guidance-prototype.html`

## 1. 目标与范围

在「辅助电力交易」下新增一级分组「27 年签约指导」，本期只实现两个子页：

| 子页 | 路由 | 作用 |
|---|---|---|
| 签约指导 | `/signing-guidance` | 选择客户 → 配置套餐与成本参数 → 输出零售 / 成本 / 毛利三类测算结果 |
| 参数配置 | `/signing-guidance/market-config` | 同步日前电价原始数据、维护月度市场参数（月度基准价、结算均价、分月权重、典型曲线） |

侧边栏只暴露已实现的两个子项；总览、日前电价、月度电价、市场曲线、客户用电、公式说明等子页留待后续版本，本期不做，也不在菜单中占位。

本期不做：

- 2027 年价格 / 电量预测（全部测算以 2026 年历史事实为输入）。
- 配置的多人协同与审批（配置存 Pinia + localStorage，第二版再落库）。
- 客户套餐的导出 / 导入。
- 履约保函、公式说明等独立页面。

## 2. 关键口径（先对齐再实现）

1. **基准年 2026，签约年 2027**。测算对象是「用 2026 年的用电与市场数据，指导 2027 年签约」，因此不需要任何 2027 年预测值，输入侧只允许出现 2026 年数据。
2. **数据库只存两类东西**：原始数据（日前电价逐日 24 点）与人工配置（月度参数、客户套餐、成本参数）。月均价、24 点月价、覆盖天数、综合价、电费、毛利等全部为派生值，**不入库**。
3. **计算在前端完成**。后端只做事实聚合（客户月度电量与 24 点电量、市场月度均价与覆盖情况）和配置读写；所有业务规则（外推、套餐、封顶、峰谷、成本、毛利）由前端纯函数引擎实现。
4. **单位约定**：电价 元/MWh，电量 MWh，金额展示万元（元 ÷ 10000），峰谷时段为内置常量。所有输出按 `fmt(v,d)` 先四舍五入再补零。
5. **逐客户、逐月测算后再汇总**，每个客户可有独立套餐参数。

## 3. 数据模型

### 3.1 `market_daily_price`（日前电价原始日表）

```sql
CREATE TABLE IF NOT EXISTS market_daily_price (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    price_date DATE NOT NULL COMMENT '电价日期',
    day_ahead_prices JSON NOT NULL COMMENT '24 点日前价，单位元/MWh，数组下标 0-23 对应 00:00-01:00 … 23:00-24:00',
    source VARCHAR(32) NOT NULL DEFAULT 'third_party' COMMENT '来源：third_party / manual',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_market_daily_date (price_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='日前电价逐日原始数据';
```

- 一天一条，JSON 存 24 个点；不存日均价、峰谷价差、月均价等任何派生值。
- `price_date` 唯一，拉取时以「已存在即跳过」为幂等规则。

### 3.2 `market_monthly_param`（月度市场参数配置表）

```sql
CREATE TABLE IF NOT EXISTS market_monthly_param (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    year SMALLINT UNSIGNED NOT NULL COMMENT '基准年，本期固定 2026',
    month TINYINT UNSIGNED NOT NULL COMMENT '月份 1-12',
    month_base_price DECIMAL(12,4) NULL COMMENT '月度集中竞争典型曲线综合价（月基准价）',
    settle_price DECIMAL(12,4) NULL COMMENT '结算月批发电能量结算均价',
    month_weight DECIMAL(8,4) NULL COMMENT '年分月电量权重（%），12 个月合计应为 100',
    typical_curve JSON NULL COMMENT '月度典型曲线 24 点标幺系数，均值 1、合计 24',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_market_month (year, month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='月度市场参数（仅人工配置）';
```

四个字段都可为 NULL，支持分批录入；保存时按 `(year, month)` upsert。

### 3.3 为什么没有「月度快照表」

这是本期明确的设计决定，回答「月表保存什么参数」：

| 数据 | 是否入库 | 说明 |
|---|---|---|
| 月度基准价 `month_base_price` | ✅ 存 | 人工配置，无法从日前价推导 |
| 结算均价 `settle_price` | ✅ 存 | 人工配置 |
| 年分月权重 `month_weight` | ✅ 存 | 人工配置 |
| 典型曲线 `typical_curve` | ✅ 存 | 人工配置（24 点标幺系数） |
| 月均价（24 点算术均值） | ❌ 不存 | 由 `market_daily_price` 该月 24 点均价实时计算 |
| 24 点月价 | ❌ 不存 | 同上 |
| 峰谷价差、峰/平/谷均价 | ❌ 不存 | 实时计算 |
| 覆盖天数、缺失日期 | ❌ 不存 | 实时由日期范围与已存行数计算 |
| 月度电量、综合价、电费 | ❌ 不存 | 前端引擎实时计算 |

即：**月表只保存 4 个手工配置字段，其余全是算出来的**。这样避免「原始电价变了但快照没刷新」的口径不一致问题。

### 3.4 与现有表的关系

- 客户用电直接复用 `retail_customer` 与 `retail_customer_usage_hourly`（本次不改表结构）。
- 测算总览接口按 `customer_id + 月份` 聚合小时长表，返回 24 点电量与合计，不做任何业务加工。

## 4. 后端 API

统一响应沿用现有风格：成功 `{ success: true, data }`，失败 `{ success: false, error }`。
新增两个路由文件，在 `app.js` 注册：

```js
app.use("/api/market-price", require("./routes/marketPrice"));
app.use("/api/signing-guidance", require("./routes/signingGuidance"));
```

### 4.1 日前电价同步

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/market-price/status?year=2026` | 已存最新日期、已存天数、当年应有天数 |
| GET | `/api/market-price/coverage?year=2026` | 按月返回 `{ month, expected_days, stored_days, missing_dates[] }` |
| POST | `/api/market-price/pull` | body `{ start_date, end_date }`，只补缺失日期 |

`status` 返回示例：

```json
{
  "success": true,
  "data": { "year": 2026, "latest_date": "2026-06-30", "stored_days": 181, "expected_days": 365 }
}
```

`pull` 返回示例：

```json
{
  "success": true,
  "data": {
    "requested": 31, "inserted": 28, "skipped": 3, "failed": 0,
    "latest_date": "2026-07-31",
    "failures": [{ "date": "2026-07-04", "reason": "第三方无数据" }]
  }
}
```

### 4.2 月度参数配置

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/market-config/:year` | 返回 12 个月配置 + 每月实际日均价（派生，只读展示） |
| PUT | `/api/market-config/:year` | body `{ months: [{ month, month_base_price, settle_price, month_weight, typical_curve }] }`，仅保存配置字段 |

`GET` 返回的派生字段只用于页面回显，不参与保存：

```json
{
  "success": true,
  "data": {
    "year": 2026,
    "months": [
      {
        "month": 1,
        "month_base_price": 431.2,
        "settle_price": 420.5,
        "month_weight": 8.4,
        "typical_curve": [0.92, 0.88, "... 24 个点"],
        "daily_avg_price": 428.77,
        "stored_days": 31,
        "expected_days": 31
      }
    ]
  }
}
```

### 4.3 测算总览聚合

`GET /api/signing-guidance/overview?year=2026`

后端只做事实聚合，返回：

```json
{
  "success": true,
  "data": {
    "year": 2026,
    "customers": [
      {
        "customer_id": 1,
        "customer_code": "CF49",
        "customer_name": "珠海派诺",
        "user_type": "commercial",
        "is_peak_valley": 1,
        "months": {
          "1": { "q_mwh": 812.4, "hours": ["24 个点"], "days": 31, "expected_days": 31, "hour_rows": 744, "complete": true }
        }
      }
    ],
    "market": {
      "1": { "avg_24": ["24 个点"], "avg_price": 428.77, "days": 31, "expected_days": 31, "complete": true }
    },
    "monthly_params": [
      { "month": 1, "month_base_price": 431.2, "settle_price": 420.5, "month_weight": 8.4, "typical_curve": ["24 个点"] }
    ]
  }
}
```

- `hours[h]` 为该月所有天该小时电量之和（MWh），不是均值。
- `complete` 判定：`hour_rows === expected_days * 24`。
- 市场侧 `avg_24[h]` 为该月已存日 24 点均价；`avg_price` 为 24 点均值。
- 11 / 12 月按实际已存数据返回，缺的部分由前端外推，后端不补。

## 5. 日前电价拉取逻辑

### 5.1 数据源

复用现有 `services/thirdPartyAuthService.js` 的 `fetchWithAuth`，调用：

```
GET https://ems.pmac.com.cn/api/vpp-manage/v1/data/electricity/price/page
  ?regionPkId=440000&startTime=YYYY-MM-DD&endTime=YYYY-MM-DD&dataType=2
```

- `dataType=2` 日前，`4` 实时；本期只用 `2`。
- 返回每天一条 `{ dataTime, dataValues: [{ time: "00:00", value } … 24 条] }`。
- 接口不支持跨月，按自然月切段请求（参考 `routes/nodePrice.js` 的 `splitDateRangeByMonth`）。

### 5.2 拉取规则

1. 先查目标区间内已存在的日期，**已存在即跳过**，只把缺失日期拼成请求段。
2. 按月分段请求；段内仍可能含已存日期，请求后按日期过滤，只写入缺失日期。
3. 单日 24 点必须齐全才写入；不足 24 点记为该日失败，不落库。
4. 单次请求超时 20s；单月失败不影响其他月，最终汇总失败清单。
5. 写入使用 `INSERT ... ON DUPLICATE KEY UPDATE` 也不必要——已跳过，直接批量 `INSERT`；同时写 `source='third_party'`。
6. 拉取完成后返回最新已存日期，前端刷新状态与覆盖表。

### 5.3 页面展示

配置页顶部「日前电价同步」卡片：

- 已存最新日期（如「已同步至 2026-06-30」）、已存天数 / 应存天数、缺失天数。
- 拉取方式：起止日期选择（默认「上次最新日期的次日」至「今天」），按钮「拉取缺失日期」。
- 按月覆盖表：月份、应有天数、已存天数、缺失日期（最多展示 5 个，超出折叠）。
- 11 / 12 月徽标「可外推」，1~10 月缺失标红。

## 6. 数据完整性与外推

### 6.1 校验规则

| 对象 | 1~10 月 | 11~12 月 |
|---|---|---|
| 客户用电 | 每天必须有 24 点，缺一天 → 该客户该月不可测算，区间测算阻断并提示 | 允许按 10 月形态外推，页面标「外推」 |
| 日前电价 | 每天必须有 24 点，缺一天 → 该月测算阻断 | 允许按 10 月形态外推，页面标「外推」 |
| 月度参数 | 月基准价、结算均价缺失 → 该月阻断 | 同左 |

- 全年测算：任一 1~10 月存在阻断项即不允许出结果，页面列出阻断明细（客户 + 月份 + 缺失日期）。
- 单月测算：只校验所选月份。
- 客户默认勾选「1~10 月全部完整」的客户；不完整客户展示但默认不勾选，勾选时提示影响。

### 6.2 外推算法（派生，不落库）

**客户用电（11 / 12 月）**：取该客户 10 月同一日期类型（工作日 / 周六 / 周日）最近 3 天的 24 点电量均值作为日形态，乘以该月天数；12 月再乘增长系数（本期固定 1.0，作为常量放在 `engine/constants.js`，不提供配置项）。若 10 月也不完整，则不允许外推并阻断。

**日前电价（11 / 12 月）**：`外推 24 点价 = 10 月对应日期类型的 24 点均价 × 月涨幅系数`，其中 `月涨幅系数 = 该月 month_base_price ÷ 10 月 month_base_price`（缺省为 1）。该系数完全由人工配置的两月基准价推导，不额外存储。

外推结果在页面上统一加「外推」徽标，且不写回数据库。

## 7. 计算引擎

### 7.1 输入

- 客户：配置组成员及其套餐参数、每客户 12 个月 24 点电量与完整性；未锁定组与未配置客户不参与。
- 市场：每月 24 点均价、每月配置（基准价 / 结算均价 / 权重 / 典型曲线）、月电量权重。
- 全局参数：测算周期（全年 / 单月）、电量整体调整、价差、批发分摊单价、成本参数。

### 7.2 预处理

1. 24 点月电量归一化：`q[h] / Σq`；月电量 `Q = Σq[h]`。
2. 典型曲线归一化：`bOff[h] = typical_curve[h] / Σ typical_curve`（Σ = 24 时即除以 24）。
3. 价格曲线标幺：`spotCurve[h] = spot[h] / avg(spot)`，用于标准平价月度模式的比例。
4. 外推：按 6.2 补齐 11 / 12 月。

### 7.3 零售测算

**标准平价（std）**

- 月度：`stdEnergy[h] = month_base_price × spotCurve[h] × 80% + spot[h] × 20%`
- 年度：`stdEnergy[h] = settle_price × spotCurve[h]`
- `stdEnergyPrice = Σ(q[h] × stdEnergy[h]) / Σq`

**竞价（bid）**

```
coalAdj  = trunc((ceciSettle - ceciSign) / 100) × coalUnit
fixBase  = fixPrices[m-1]                         // 逐月
         = fixPrice × 当月日前均价 / 全年基准       // 批量标幺，全年基准 = 412.4733
effFix   = clamp(fixBase + coalAdj, 317, 544)
bidEnergy[h] = fixRatio × effFix × bcurve[h]
             + bidMonRatio × month_base_price × bcurve[h]
             + spotRatio × spot[h]
bidEnergyPrice = Σ(q[h] × bidEnergy[h]) / Σq
```

`bcurve` 为关联曲线：本月日前比例曲线 / 上月日前比例曲线 / 自定义 24 点曲线（合计 24）。

**封顶**：`cap = stdEnergyPrice × 1.10 + 批发分摊单价`；`refPer = max(bidEnergyPrice − cap, 0)`。

**峰谷调节**（可开关）：

```
实际峰比价 = avg(spot[峰时段]) / avg(spot)
实际谷比价 = avg(spot[谷时段]) / avg(spot)
高峰加价   = 峰电量 × (目标峰比价 − 实际峰比价) × settle_price
低谷返还   = 谷电量 × (目标谷比价 − 实际谷比价) × settle_price
单位净额   = (高峰加价 − 低谷返还) / Q
```

峰时段 `[10,11,12,14,15,16,17,18,19]`，谷时段 `[0..8]`，其余平段。比价目标：广东 `1.7:1:0.38`、深圳 `1.53:1:0.32`、深圳低压 `1.3553:1:0.2894`、冰蓄冷 `1.65:1:0.25`。峰谷净额独立叠加到电费，不进入封顶计算。

**费用与取用**

```
fStd = Q × (stdEnergyPrice + 批发 + 价差 + 单位净额)
fBid = Q × (bidEnergyPrice + 批发 + 价差 − refPer + 单位净额)
plan = std → fStd；bid → fBid；follow → max(fStd, fBid)
```

**年度汇总**：逐月累加电量与费用；年度综合价 = 总费用 / 总电量；年度封顶单独一次性比较：`yearCap = 年度标平综合价 × 1.10 + 批发`，`yearRefundPer = max(年度竞价综合价 − yearCap, 0)`。

### 7.4 成本测算

对每客户每月：

```
年合约总量 = 全年用电 × covAnnual
年度双边量 = 年合约总量 × bilShare        → 费用 = 年度双边量 × priceBil
年度集中量 = 年合约总量 × (1 − bilShare)  → 费用 = 年度集中量 × priceCent
分月权重   = month_weight / 100
本月双边量 = 年度双边量 × 分月权重
本月集中量 = 年度集中量 × 分月权重
月度集中量 = 当月用电 × covMonth          → 费用 = 月度集中量 × month_base_price
d[h] = q[h] − (本月双边量 × bBil[h] + 本月集中量 × bOff[h] + 月度集中量 × bOff[h])
现货费用 = Σ d[h] × spot[h]
综合单价 = 总成本 / 总用电量
```

- 默认 `covAnnual 60%`、`covMonth 20%`、`bilShare 40%`、`priceBil 411`、`priceCent 436`、双边曲线「统调」（`bBil = bOff`）。
- 双边曲线「剩余贴近」：`bBil = 归一化(max(0, q[h] − 本月集中量 × bOff[h]))`。
- `covAnnual + covMonth > 100%` 告警；分月双边电量 / 当月用电 > 40% 告警。

### 7.5 毛利测算

```
毛利 gross = 零售收入 income − 购电成本 cost   （万元）
毛利率 rate = gross / income × 100
单位毛利 unit = gross / 总电量 Q
```

零售收入强制按年度口径重算（不受当前「单月 / 全年」视图影响）；成本按同口径算法重算。逐月收入按各月原始收入比例分摊，保证逐月之和等于年度收入。

### 7.6 数值约定

- 中间计算使用 `decimal.js`（`Decimal`），保留 20 位精度，最终展示才舍入。
- 展示统一 `fmt(v, d)`：先四舍五入再 `toFixed`。
- 电价 1 位小数，电量 1 位小数，万元 2 位小数，比率 2 位小数。

### 7.7 引擎输出结构

```
{
  period: "year" | "month",
  retail: {
    rows: [{ customer_id, month, plan, Q, stdPrice, bidPrice, bidCapped, refundPer, pvNet, fee, stdFee, bidFee }],
    year: { Q, fee, avgPrice, stdFee, bidFee, refundPer }
  },
  cost: { rows: [{ customer_id, month, cost, ... }], year: { cost, unitPrice } },
  margin: { rows: [{ customer_id, Q, income, cost, gross, rate, unit }], year: { income, cost, gross, rate, unit } },
  warnings: [],
  blocked: []
}
```

## 8. 前端结构

### 8.1 路由与侧边栏

`src/router/index.js` 的 `trading.children` 在「售电用户管理」之后新增：

```js
{
    title: "27年签约指导",
    icon: "bi-calendar2-check",
    children: [
        { title: "签约指导", route: "/signing-guidance" },
        { title: "参数配置", route: "/signing-guidance/market-config" },
    ],
}
```

路由：

| 路径 | name | 组件 | meta |
|---|---|---|---|
| `/signing-guidance` | `SigningGuidance` | `@/pages/SigningGuidance/index.vue` | `module: "trading"`, `permission: "internal"` |
| `/signing-guidance/market-config` | `SigningGuidanceMarketConfig` | `@/pages/SigningGuidance/MarketConfig.vue` | 同上 |

`GlobalSidebar.vue` 已支持三级菜单（售电用户管理已使用），无需改动。

### 8.2 目录

```
src/pages/SigningGuidance/
├── index.vue                 # 签约指导页：客户三态卡片 + 配置组 + 三结果页签
├── MarketConfig.vue          # 参数配置页：日前电价同步 + 月度参数
├── components/
│   ├── CustomerSelector.vue  # 客户三态卡片、勾选、完整性徽标
│   ├── ConfigGroupCard.vue   # 配置组：卡头/成员/锁定状态/套餐参数/卡脚
│   ├── PlanConfig.vue        # 标准平价 / 竞价 / 通用三项 / 峰谷（组内复用）
│   ├── CostConfig.vue        # 成本参数（全局）
│   ├── ResultRetail.vue      # 零售测算结果
│   ├── ResultCost.vue        # 成本测算结果
│   ├── ResultMargin.vue      # 毛利测算结果
│   └── CurveEditor.vue       # 24 点曲线编辑（参数配置与自定义曲线共用）
├── engine/
│   ├── constants.js          # 峰谷时段、目标比价、默认参数、全年基准价
│   ├── normalize.js          # 曲线归一化、加权均价、外推
│   ├── retail.js             # 标准平价 / 竞价 / 封顶 / 峰谷 / 取用 / 年度
│   ├── cost.js               # 成本测算
│   ├── margin.js             # 毛利测算
│   └── index.js              # computeAll 入口
└── store/signingGuidance.js  # Pinia：配置组、客户归属、localStorage 持久化
```

### 8.3 Pinia Store

`useSigningGuidanceStore`（`src/store/signingGuidance.js`）：

| 状态 | 类型 | 说明 |
|---|---|---|
| `version` | number | 本地存储版本号，升级时丢弃旧数据 |
| `groups` | `Group[]` | 配置组列表，见下 |
| `period` | object | `{ mode: 'year' \| 'month', month: 10 }` |
| `selection` | number[] | 当前勾选、尚未建组的客户（不持久化） |

```ts
interface Group {
  id: string
  name: string                      // 「配置组 N」，可改
  memberIds: number[]               // 客户 id，全局唯一
  status: 'draft' | 'locked'
  config: RetailConfig              // 通用三项 + 标准平价 + 竞价 + 峰谷 + 成本参数（每个组一份）
}
```

- **归属约束**：`memberIds` 在所有组之间全局唯一，一个客户只能属于一个组；客户端通过 `customerGroupMap` 派生，不单独存。
- **getters**：`customerGroupMap`（客户 → 组）、`lockedGroups`、`scopeStats`（已锁定组数 / 已锁客户数 / 草稿客户数 / 未配置客户数）。
- **actions**：`createGroup(memberIds)`、`renameGroup(id, name)`、`updateGroupConfig(id, patch)`、`lockGroup(id)`、`unlockGroup(id)`、`deleteGroup(id)`、`assignMember(groupId, customerId)`、`releaseMember(groupId, customerId)`。
- 持久化：`localStorage` 键 `signing_guidance_v1`，`watch` 深度订阅后写入；`selection` 不持久化。
- 不持久化测算结果，结果由 `computed` 实时计算。
- 市场配置不入此 store，由参数配置页单独拉取与保存（页面级状态）。

### 8.4 签约指导页布局

左列配置、右列结果，各占一半宽度（≤1100px 时回落单列）：

1. **顶部工具栏**：测算周期用 `el-radio-button` 分段单选（全年 / 单月）+ 月份下拉（全年时禁用）；不设重置默认与刷新数据按钮。
2. **测算客户卡**：客户类型筛选、全选未配置、清空；客户卡片三态（未配置 / 已选 / 已归属配置组）；底部操作条「已选 N 家」+「对所选客户进行配置（N）」。
3. **配置组卡片 ×N**：卡头为组名、状态徽标、删除组、锁定配置（锁定后变为解锁修改，删除组禁用）；卡体顶部为「组内客户」区（组色小卡：名称 / 编码·类型 / 年电量，草稿态带 `×` 释放）；其下套餐与成本参数改为**五个独立渐变面板，上下堆叠、全部占满卡宽**：标准平价（浅蓝渐变，标题蓝）→ 电量与价格调整（浅灰蓝渐变，标题石板灰）→ 竞价配置（浅青渐变，标题青绿）→ 过渡性峰谷调节（浅紫渐变，标题紫）→ 成本侧参数（浅琥珀渐变，标题琥珀，含年度覆盖率 / 月度覆盖率 / 双边占比 / 双边价 / 集中价 / 双边分解曲线）；每个面板 1px 同色系边框 + 12px 圆角 + 14px 内边距，标题色不得使用近黑色。标准平价（套餐类型 50% + 两个占比各 25%，公式提示置于控件下方）→ 电量与价格调整（三项一行）→ 竞价配置（两行各四列：固定价格占比 / 联动现货占比 / 联动月度占比 / 煤电联动；固定价方式 / 编辑 12 个月固定价或批量固定价 / 分时曲线模式 / 自定义 24 点入口）→ 过渡性峰谷调节（三个下拉一行）；条件显隐同第 9 章；不再设置独立卡脚。
4. **结果区（右列）**：顶部口径提示条（纳入的组数与客户数、未纳入的客户数），下方三个页签「零售测算 / 成本测算 / 毛利测算」；每个页签含 Hero 指标、汇总表、逐月明细表、曲线对比图（毛利页签）。
6. **阻断提示区**：若存在阻断项，结果区替换为红色阻断清单。

### 8.5 参数配置页布局

1. **日前电价同步卡**：状态指标、日期范围、拉取按钮、按月覆盖表。
2. **月度参数卡**：12 行表格，列为月份、月度基准价、结算均价、年分月权重、实际日均价（只读）、已存天数、典型曲线（「编辑」打开 24 点弹窗）、状态徽标。
3. **保存条**：底部固定「保存配置」，仅提交 4 个配置字段；权重合计不为 100 时提示但不阻止保存（允许中途保存）。

### 8.6 表单控件规范

- **所有数值型输入统一使用 Element Plus `el-input-number`**：不使用原生 `<input type="number">`，也不用 `el-input` 承载数值。统一写法：

```vue
<el-input-number
  v-model="form.xxx"
  :min="min"
  :max="max"
  controls-position="right"
  size="small"
  @change="handleXxxChange"
/>
```

- `v-model` 直接绑定当前配置字段（配置组参数、月度参数行）；`@change` 用于触发跨字段校验与联动（三项占比合计、权重合计、固定价 clamp、封顶参数联动），结果区仍由 `computed` 自动重算。
- 网格布局下按字段补充 `:step`、`:precision`；表格内统一 `size="small"`，宽度 110~140px。
- 百分比字段以「百分数数值」录入（80 表示 80%），不换算成 0~1。
- 只读派生值（实际日均价、已存天数、覆盖率、单位返还等）用纯文本或 `el-tag` 展示，不用禁用输入框。
- 二选一枚举统一用 `el-radio-button` 分段按钮（套餐类型、固定价方式、分时曲线模式、煤电联动、调节机制、计量点类型），不使用下拉框；四项以上的枚举（如地区比价）保留 `el-select`。
- 三级文字层级：区块标题 14px / 700 / `#0f172a` 且前带 3px 色条；字段标签 12.5px / 600 / `#334155`；输入值 13px，辅助说明 10.5~11px 浅灰。
- 配置组内各区块之间用 1px 虚线分隔（标准平价 → 电量与价格调整 → 竞价配置 → 过渡性峰谷调节）。
- 公式类提示（如「月度模式：月基准价 × 曲线比例 × 80% + 日前价 × 20%」）置于对应控件下方，随套餐类型切换联动更新。
- 输入控件不强制拉满栅格：统一 `max-width: 200px`，仅在窄列内自适应收缩。
- 日期区间使用 `el-date-picker`（`type="daterange"`、`value-format="YYYY-MM-DD"`）。
- 数值字段范围约定：

| 字段 | min | max | step | precision |
|---|---|---|---|---|
| 电量整体调整（%） | 0 | 200 | 5 | 2 |
| 约定价差（元/MWh） | −5 | 5 | 0.5 | 2 |
| 批发分摊传导单价（元/MWh） | 0 | 999 | 1 | 2 |
| 年度结算均价（元/MWh） | 0 | 9999 | 5 | 2 |
| 三项竞价占比（%） | 按 45~55 / 15~25 / 25~35 | 同左 | 1 | 2 |
| 固定价 / 逐月固定价（元/MWh） | 317 | 544 | 5 | 2 |
| CECI 指数（点） | 0 | 9999 | 10 | 2 |
| 煤电联动浮动单价（元/MWh） | 0 | 50 | 1 | 2 |
| 覆盖率 / 双边占比（%） | 0 | 100 | 5 | 2 |
| 双边价 / 集中价（元/MWh） | 0 | 9999 | 1 | 2 |
| 月度基准价 / 结算均价（元/MWh） | 0 | 9999 | 0.01 | 4 |
| 年分月权重（%） | 0 | 100 | 0.1 | 2 |
| 典型曲线系数 / 自定义曲线 | 0 | 3 | 0.01 | 4 |

## 9. 交互与状态

**条件显隐（字段必须互斥，不能同时出现）**

| 控件 | 取值 | 显示 | 隐藏 / 禁用 |
|---|---|---|---|
| 标准平价 · 套餐类型 | 月度 | 月度集中竞争价占比、现货价格占比（80 / 20，固定） | 批发电能量结算均价 |
| | 年度 | 批发电能量结算均价 | 月度占比 80 / 20 |
| 竞价 · 固定价方式 | 逐月 | 12 个月固定价编辑入口 | 固定价格（批量套用） |
| | 批量价 · 日前标幺 | 固定价格（批量套用） | 逐月固定价编辑入口 |
| 竞价 · 分时曲线模式 | 标准 | 无 | 自定义曲线编辑入口 |
| | 自定义 24 点 | 自定义曲线编辑入口 | — |
| 竞价 · 煤电联动 | 关闭 | 无 | CECI 签约 / 结算指数、浮动单价 |
| | 开启 | CECI 签约 / 结算指数、浮动单价 | — |
| 峰谷 · 调节机制 | 关闭 | 无 | 计量点类型、地区比价、峰谷 KPI |
| | 启用 | 计量点类型、地区比价、峰谷 KPI | — |
| 峰谷 · 计量点类型 | 非峰谷（仅平段） | 提示文案 | 地区比价（禁用）、峰谷 KPI |
| 测算周期 | 全年 | 12 个月明细 + 合计 | 月份选择（禁用） |
| | 单月 | 仅所选月份明细，Hero 切为当月指标 | 合计行 |

**实时校验**

- 三项竞价占比合计 ≠ 100%：合计标红 + 提示「合计须为 100%」。
- 年分月权重合计 ≠ 100%：合计标红。
- 典型曲线 24 点合计 ≠ 24：弹窗内合计标红。

**客户卡片三态**

| 状态 | 触发 | 样式 | 可勾选 |
|---|---|---|---|
| 未配置 | 不属于任何配置组 | 白底灰边 + 「未配置」灰标 | 是 |
| 已选 | 未配置客户被勾选，等待建组 | 蓝边 + 浅蓝底 + 勾选 | 是（可取消） |
| 草稿组成员 | 所属组 `status='draft'` | 浅黄底黄边 + 「配置组 N · 草稿」 | 否 |
| 锁定组成员 | 所属组 `status='locked'` | 浅绿底绿边 + 「配置组 N」 | 否，点击仅提示所属组 |

**配置组生命周期**

- 建组：勾选 ≥ 1 家未配置客户 → 生成「配置组 N」草稿，成员随即从可选池移除，选择清空。
- 组色：按组创建顺序循环取色（蓝 / 紫 / 青 / 橙 / 玫红 / 天蓝），配置池中同组客户卡使用同一组色（浅底 + 组色边框 + 左侧色条 + 实心组名标签），组卡片头与成员 chip 同色；删除组后按位置重新着色。
- 分配：未配置卡片提供「分配到 ▾」浮层，只列出草稿组（显示组名与成员数）；锁定组不可追加成员。
- 释放：草稿组在表单上方用客户小卡展示成员（名称 / 编码·类型 / 年电量），小卡右上 `×` 点击后弹「释放客户」二次确认，确认后才放回配置池；锁定组不可释放，小卡无 `×` 且改虚线边框。
- 成员清空时卡头提示「暂无成员，请从配置池分配」，并禁用「锁定配置」。
- 编辑：草稿组可自由改参数；条件显隐与实时校验同下表。
- 锁定：校验组名非空且不重名、成员 ≥ 1、参数校验通过 → `locked`；整组只读、成员卡片变绿、纳入测算。
- 解锁：回到 `draft`，成员卡变回草稿态，该组暂不纳入测算。
- 删除：两步确认后删除；草稿组与锁定组均可删，成员回到「未配置」。
- 归属唯一：已建组（含草稿）的客户不能被其他组再次选中。

**其他**

- 修改任一配置 → 结果区实时重算（`computed`），无「计算」按钮。
- 结果区顶部口径提示：`已锁定 X 组 / Y 家客户；未配置 A 家、草稿 B 家未纳入`；没有任何锁定组时追加「请锁定至少一个配置组后再测算」并展示空态。
- 测算周期切「单月」时，零售与成本明细只展示所选月份；毛利按设计恒为年度口径，并给出提示。
- 客户类型筛选按类型过滤客户卡片；「全选未配置」「清空」直接作用于卡片勾选状态。
- 客户未完整时：卡片标「缺 N 天」，勾选弹确认；确认后该客户不参与测算并在结果区列为「已排除」。
- 阻断时结果区不展示任何数字，只展示阻断清单（客户 / 月份 / 缺失日期）。

## 10. 校验与提示

| 场景 | 处理 |
|---|---|
| 三项竞价占比合计 ≠ 100 | 输入框标红 + 禁用结果，提示差额 |
| 配置组名称为空或重名 | 阻止锁定并提示 |
| 配置组未选任何客户 | 「对所选客户进行配置」按钮禁用 |
| 客户已属于某个配置组（含草稿） | 客户卡片不可勾选，点击提示所属组 |
| 锁定组被追加 / 释放成员 | 不允许，操作入口隐藏 |
| 没有任何已锁定配置组 | 结果区空态 + 「请锁定至少一个配置组后再测算」 |
| 固定价超出 317~544 | 自动 clamp 并提示 |
| covAnnual + covMonth > 100 | 黄色告警，仍可测算 |
| 分月双边电量 / 当月用电 > 40% | 黄色告警 |
| 权重合计 ≠ 100 | 参数配置页提示，不阻止保存 |
| 1~10 月缺客户或电价数据 | 阻断 |
| 11/12 月缺数据 | 外推并标「外推」 |
| 未勾选任何客户 | 建组按钮禁用 |
| 没有任何已锁定配置组 | 结果区空状态提示 |

## 11. 验证方案

以原型 22 客户、78,625 MWh 为基准，全年、默认参数、全部客户归入同一锁定配置组（组内自动择优）：

| 指标 | 期望值 |
|---|---|
| 零售全年电费 | 3610.84 万元 |
| 零售综合电价 | 459.2 元/MWh |
| 标准平价电费 | 3609.25 万元 |
| 竞价配置电费 | 3600.35 万元 |
| 购电成本 | 3325.68 万元 |
| 综合购电单价 | 423.0 元/MWh |
| 毛利 | 285.16 万元 |
| 毛利率 | 7.90% |
| 单位毛利 | 36.3 元/MWh |

验证步骤：

1. 后端单测：`market_daily_price` 幂等写入、跳过已存日期、24 点校验、覆盖统计、月度聚合。
2. 引擎纯函数单测：标准平价、竞价、封顶、峰谷、成本、毛利各 1 组固定输入 → 固定输出。
3. 端到端：用真实 `retail_customer_usage_hourly` 数据跑全年，比对上述基准值（差异 > 0.5% 需排查）。
4. 拉取联调：选一个第三方有数据的区间（如 2025-04-01~2025-04-05）验证写入与幂等；选无数据区间验证失败清单。

## 12. 实施顺序

1. 建表 SQL + `models/MarketDailyPrice.js`、`models/MarketMonthlyParam.js`。
2. `services/marketPricePullService.js`（第三方拉取 + 按月分段 + 跳过已有）。
3. `routes/marketPrice.js`、`routes/signingGuidance.js` + `app.js` 注册。
4. 前端引擎（constants / normalize / retail / cost / margin）+ 单测。
5. `src/store/signingGuidance.js`（配置组、客户归属、localStorage）。
6. 参数配置页（同步卡 + 月度参数 + 曲线编辑弹窗）。
7. 签约指导页（客户三态卡片 + 建组/锁定/解锁/删除 + 成本参数 + 三结果页签 + 口径提示）。
8. 路由与侧边栏接入。
9. 基准值回归 + 阻断 / 外推 / 告警场景走查。

## 13. 风险与待定

- **第三方 2026 年数据可得性**：实测 2026-11 无数据、2025 年历史区间正常。若上线时第三方仍未覆盖 2026 年 1~10 月，测算会被完整性校验阻断。需在实施前确认数据源覆盖区间；若确实缺失，需追加「手工导入日前电价」入口（本期先不做，仅在拉取失败清单中暴露）。
- **11/12 月外推系数**：默认 1.0，实际涨幅由人工在参数配置页通过两月基准价间接表达；如需独立系数，二期再加字段。
- **配置落库**：本期 Pinia + localStorage，换设备 / 清缓存会丢配置，二期迁移到数据库。
