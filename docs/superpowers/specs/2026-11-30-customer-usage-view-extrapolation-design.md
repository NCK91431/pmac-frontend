# 客户用电数据表 · 年份/月份视图与外推展示设计

- 日期：2026-11-30
- 状态：待评审
- 范围：客户列表 / 客户详情中的「该客户已上传的用电数据」表；外推年份配置；签约指导客户数据的同口径外推
- 关键决策：外推只在后端只读计算，不落库；表格与签约测算共用同一套结果

## 1. 目标

1. 客户用电数据表改为「年份下拉 + 12 个月按钮」，点击月份只展示该月数据，去掉分页。
2. 对签约基准年缺失的 11/12 月，在前端可查看外推负荷，但不写入 `retail_customer_usage_hourly`。
3. 外推月按钮、外推行都要有「外推」标识；每行显示来源日期。
4. 参数配置页增加唯一的外推年份配置，日前电价、月度电价、客户负荷三处统一读取，不再写死 2026。
5. 客户表格与签约指导使用同一套外推结果，避免两处数字不一致。

## 2. 非目标

- 不做 2027 年负荷预测；2027 电量仍为基准年实测 × `qtyScale`。
- 不对 1—10 月缺失整月做外推；只外推配置年份的 11/12 月。
- 不对外推数据提供编辑、删除、导出落库；删除只作用于真实上传数据。
- 不修改数据库表结构。

## 3. 配置设计

### 3.1 复用唯一字段

复用现有 `signing_params.data.baseYear`（现「测算基准年」）作为唯一的外推年份，不新增第二个年份字段，避免两个年份配置冲突。

- 默认值保持 `2026`。
- 校验范围保持 2000—2100。
- 语义统一为：**只对 `baseYear` 的 11/12 月做外推**。

### 3.2 参数配置页

文件：`src/pages/MarketConfigPage/components/SigningParamsCard.vue`

在「签约指导参数」顶部新增「外推设置」区块，把原「校验与数据规则」中的 4 项移到该区块：

- 外推年份：`el-select`，只能选一个年份（选项 2020—2035），绑定 `form.data.baseYear`
- 缺月外推系数：`form.data.extrapolateFactor`
- 外推判定方式：`form.data.extMode`
- 基准曲线是否含外推月：`form.data.includeExtInBase`

提示文案：

> 仅该年份的 11/12 月做外推；日前电价、月度电价、客户负荷统一使用该年份。

保存仍走现有 `saveSigningParams`，后端字段不变。

## 4. 后端外推统一口径

### 4.1 负荷外推规则

沿用甲方 `usage-import.js` 原逻辑：

- 缺失日按「最近 3 个同日期类型（工作日 / 周六 / 周日）真实日」的 24 点逐时均值补全。
- 12 月补全日再乘该客户「上一年 11→12 月」同日期类型增长系数；无上一年数据时系数为 1.0。
- 补全日只能以真实日为来源，不得用其他补全日作为来源。
- 真实日优先保留；11/12 月已有的真实日不覆盖。

### 4.2 扩展补全函数

文件：`backend-code/services/signingUsageFill.js`

`fillCustomerTimeline(inputDays, options)` 增加两个可选参数：

```js
options.extendMonths: number[] // 默认 []，如 [11, 12]
options.growthDays: Array<{ date: string, values: number[] }> | null // 默认 null
```

行为：

- 对 `extendMonths` 中的每个月，把该月**尚未出现在 inputDays 中**的日期加入补全目标。
- 已存在的真实日不加入目标；已有 4—12 点缺失的真实日仍按原逻辑转整日补全。
- 计算 12 月增长系数时，优先使用 `options.growthDays`（上一年 11/12 月真实日）；未传时沿用现有 `inputDays` 中上一年数据的行为。
- 导入路径不传 `extendMonths`、不传 `growthDays`，行为完全不变。
- 返回的补全日对象保留 `fillSources`（来源日期数组）和 `growthRatio`。

### 4.3 新增只读视图服务

文件：`backend-code/services/retailUsageView.js`（新建）

导出：

- `getUsageYears(customerId)`：该客户有真实数据的年份列表。
- `loadYearDays(customerId, year)`：该年逐日 24 点真实数据。
- `loadGrowthDays(customerId, year)`：上一年 11/12 月真实数据，用于 12 月增长系数。
- `buildYearView(customerId, year, targetYear)`：返回该年 12 个月状态与逐日行，11/12 月按规则外推，不写库。路由先读取配置 `baseYear` 作为 `targetYear`。
- `buildExtrapolatedMonths(days, growthDays, targetYear)`：给 `buildOverview` 复用的月度聚合结果；`days` 为目标年真实日，`growthDays` 为上一年 11/12 月真实日。

`buildYearView` 输出结构（字段统一 snake_case，与现有用电接口一致）：

```js
{
  years: [2025, 2026],
  year: 2026,
  default_month: 10,
  months: [
    {
      month: 1,
      expected_days: 31,       // 该月应有天数
      real_days: 31,           // 真实上传天数
      extrapolated_days: 0,    // 外推天数
      available: true,         // 有真实或外推数据
      extrapolated: false      // 是否含外推行
    }
  ],
  summary: {
    uploaded_days: 304,
    uploaded_mwh: 23003.86,
    extrapolated_days: 0,
    extrapolated_mwh: 0
  },
  warning: null,
  items: [
    {
      usage_date: "2026-11-01",
      hours: [24 个数],
      hour_complete: 24,
      day_total_mwh: 75.23,
      data_source: null,
      created_at: null,
      is_extrapolated: true,
      source_dates: ["2026-10-29", "2026-10-30", "2026-10-31"]
    }
  ]
}
```

规则：

- 只对 `year === targetYear` 生成 11/12 外推；其他年份只返回真实数据。
- 11/12 月如果已有部分真实日，只补缺失日，真实日保留。
- 外推行 `is_extrapolated: true`，`source_dates` 为补全来源日期（最多 3 个）。
- 真实行 `is_extrapolated: false`，`source_dates: []`。
- 外推月 `months[].extrapolated: true`，`extrapolated_days > 0`。
- `warning` 仅在同类型真实日不足、无法完整外推时返回说明；正常为 `null`。

### 4.4 签约指导客户数据复用

文件：`backend-code/services/marketDataService.js`

`usageByMonth(year)` 改为：

1. 保留现有真实月度聚合。
2. 读取当前配置 `SigningGuidanceConfig.getSigningParams()` 得到 `targetYear`。
3. 仅当 `year === targetYear` 时，对缺少 11/12 月的客户调用 `retailUsageView` 的同一套补全逻辑。
4. 把外推月的 `q_mwh`、`hours`、`days`、`hour_rows`、`complete` 合并进月份结果，并标记 `extrapolated: true`。
5. 重新计算 `annual_q`，确保包含外推月。

`buildOverview(year)` 返回结构不变，只增加 `months[].extrapolated` 字段。

前端 `src/store/signingGuidance.js` 的 `resolveCustomerMonths`：

- 改为保留接口返回的 `extrapolated` 标记：`{ ...m, extrapolated: Boolean(m.extrapolated) }`。
- 仅当 11/12 月仍无数据时，才保留现有 `extrapolateMonth` 作为兜底。

### 4.5 价格外推年份统一

文件与改动：

- `backend-code/services/monthlyPriceSource.js`
  - `buildMonthlyPriceView(actualMonths, targetYear)` 只对 `year === targetYear` 外推；其他年份只返回真实值。
  - `getMonthlyPriceRange(startText, endText, targetYear)` 透传目标年份。
  - 调用方 `routes/signingGuidance.js` 与 `services/signingPeakValleySummary.js` 读取配置后传入 `targetYear`。
- `backend-code/services/signingSpotSource.js`
  - 删除 `year === 2026` 写死，改为读取 `SigningGuidanceConfig.getSigningParams().data.baseYear`。
- `backend-code/services/spotPriceForecast.js`
  - 保持按传入年份计算，由调用方按 `baseYear` 决定是否调用。
- `backend-code/routes/signingGuidance.js`
  - `end_month` 默认值由 `2026-12` 改为 `baseYear-12`。
- `backend-code/routes/marketData.js`
  - 只调整会触发外推的接口兜底：月度电价概览、日前电价概览；其他纯查询接口保持原有年份参数不变。
- `backend-code/services/signingDataImport.js`
  - 增加 `options.defaultBaseYear`；导入包未显式提供 `baseYear` 时使用配置的 `baseYear`，不再默认 2026。

## 5. 接口

新增：

`GET /api/retail-customers/:id/usage/view?year=2026`

- `year` 可省略；省略时取该客户最新有数据的年份。
- 一次返回该年全部月份状态与逐日行；月份切换在前端完成，不再请求后端。
- 不分页。

响应：

```json
{
  "success": true,
  "data": {
    "years": [2025, 2026],
    "year": 2026,
    "default_month": 10,
    "months": [
      { "month": 1, "expected_days": 31, "real_days": 31, "extrapolated_days": 0, "available": true, "extrapolated": false }
    ],
    "summary": {
      "uploaded_days": 304,
      "uploaded_mwh": 23003.86,
      "extrapolated_days": 0,
      "extrapolated_mwh": 0
    },
    "warning": null,
    "items": [
      {
        "usage_date": "2026-11-01",
        "hours": [24],
        "hour_complete": 24,
        "day_total_mwh": 75.23,
        "data_source": null,
        "created_at": null,
        "is_extrapolated": true,
        "source_dates": ["2026-10-29", "2026-10-30", "2026-10-31"]
      }
    ]
  }
}
```

错误：

- 客户不存在：404 `CUSTOMER_NOT_FOUND`。
- 年份非法：400 `INVALID_PARAM`。
- 无任何数据：`years: []`、`items: []`，前端显示空态。

删除接口不变：`DELETE /api/retail-customers/:id/usage`，前端只提交真实行的日期。

## 6. 前端交互

文件：`src/pages/RetailCustomerPage/components/UsageTable.vue`
调用：`src/pages/RetailCustomerPage/api.js` 增加 `getUsageView(customerId, { year })`

### 6.1 顶部控件

- 年份下拉：选项来自接口 `years`，默认 `year`。
- 12 个月按钮：
  - 有真实或外推数据：可点击。
  - 无数据且不可外推：禁用。
  - 含外推行：按钮右上角显示「外推」小标签。
  - 当前选中月：高亮。
- 去掉分页条。

### 6.2 汇总条

保留全局汇总：

- 已上传天数、日期区间、已上传合计、完整性。

增加当月汇总：

- 本月真实 X 天 / 外推 Y 天，合计 Z 兆瓦时。

### 6.3 表格

列：

| 列 | 真实行 | 外推行 |
|---|---|---|
| 勾选 | 可勾选 | 禁用 |
| 用电日期 | 日期 | 日期 |
| 类型 | 真实 | 外推 |
| 数据来源 | 小程序 / 交易中心 | 外推 |
| 来源日期 | — | `10-29 / 10-30 / 10-31` |
| 小时完整性 | 24/24 | 24/24 |
| 明细 | 可展开 | 可展开 |
| 日合计 | 数值 | 数值 |
| 操作 | 删除 | 不可删除 |

- 按日期升序，固定排序，去掉排序按钮。
- 表头全选只选真实行。
- 「删除选中日期」只提交真实行日期。
- 外推行使用浅色底或「外推」标签区分。
- 保留现有明细展开（0—23 点）。

### 6.4 默认选中

- 年份：接口返回的最新真实数据年份。
- 月份：该年最新有真实数据的月份（例如 2026-10），避免默认落在合成数据上；该年没有真实数据时取第一个可用月份，都没有则显示空态。
- 用户切到 11/12 月时，按钮和行都显示外推标识。

## 7. 边界与错误处理

- 客户没有任何真实数据：年份下拉为空，表格显示「暂无历史用电数据」。
- 11/12 只有部分真实日：只补缺失日；真实日保留，不覆盖。
- 找不到同类型真实日：该日不生成，月份标记为部分可用；页面提示「数据不足，无法完整外推」。
- 上一年 11/12 无数据：12 月增长系数按 1.0。
- 外推年份配置为非最新年：其他年份只显示真实数据，不生成外推。
- 外推计算失败：接口返回空外推并带 `warning`，页面只显示真实数据，不报 500。
- 删除真实日期后：重新拉取该年视图，外推结果按剩余真实数据重算。

## 8. 一致性与验证

1. 2026 年只上传 1—10 月：
   - 表格 11/12 月按钮显示「外推」。
   - 11 月 30 行、12 月 31 行，全部标记外推并有来源日期。
   - 11/12 月电量合计与签约指导页 11/12 月电量一致。
2. 参数配置把外推年份改为 2025（且 2025 年有 10 月及以前数据）：
   - 2025 年 11/12 月生成外推。
   - 2026 年不再生成外推。
   - 日前电价、月度电价同步只对 2025 外推。
3. 客户只有 2025-12 数据：
   - 2025 年 12 月正常展示；1—11 月禁用；2026 年无数据不生成外推。
4. 删除某一天真实数据后，外推来源日期与合计随之更新。
5. 页面无 NaN、无空表；分页已移除。
6. `vite build` 通过；后端 `node --check` 通过。

## 9. 文件清单

新建：

- `backend-code/services/retailUsageView.js`
- `docs/superpowers/specs/2026-11-30-customer-usage-view-extrapolation-design.md`

修改：

- `backend-code/services/signingUsageFill.js`
- `backend-code/services/marketDataService.js`
- `backend-code/services/monthlyPriceSource.js`
- `backend-code/services/signingSpotSource.js`
- `backend-code/services/signingPeakValleySummary.js`
- `backend-code/services/signingDataImport.js`
- `backend-code/controllers/retailCustomerUsage.js`
- `backend-code/routes/retailCustomer.js`
- `backend-code/routes/signingGuidance.js`
- `backend-code/routes/marketData.js`
- `frontend-code/src/pages/RetailCustomerPage/components/UsageTable.vue`
- `frontend-code/src/pages/RetailCustomerPage/api.js`
- `frontend-code/src/pages/MarketConfigPage/components/SigningParamsCard.vue`
- `frontend-code/src/store/signingGuidance.js`

## 10. 明确不做

- 不写字库、不新增 `is_extrapolated` 字段。
- 不对 1—10 月缺月做外推。
- 不对非外推年份做 11/12 外推。
- 不把外推行计入「已上传天数」。
- 不允许删除、编辑外推行。
- 不做 2027 负荷预测。
