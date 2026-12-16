# 客户用电量分析页面设计

- 日期：2026-12-03
- 状态：已确认，进入实现
- 入口：售电用户管理 → 客户用电量分析
- 数据来源：`retail_customer_usage_hourly`（客户用电）、客户档案表、签约指导日前电价、签约指导市场比例曲线（BIL/CENT）、参数配置尖峰平谷时段

## 一、目标与范围

新增只读分析页面，按客户查看：
1. 用电评估：概览、电量日历、峰平谷、日曲线、小时曲线、四类负荷曲线对比、测算小结。
2. 年度分析：客户信息头 + 月度用电量对比（全部真实月份 + 有外推数据的月份）。

不在本期：多客户对比、导出、客户标签/画像。

## 二、时间口径

- 页头选择客户（单选）与月份（默认最新有数据月份）。
- 用电评估：所选月份，**包含 11/12 月外推补全日**（复用 `RetailUsageView.buildYearView` 的 `is_extrapolated`），补全日需在日历/图表中标注。
- 年度分析：扫描客户所有有数据年份的真实月份；签约基准年 11/12 月缺失时按现有外推规则补全，月度柱中橙色标注“含补全”。
- 外推规则沿用 `signingUsageFill.fillCustomerTimeline`：仅 `selectedYear === baseYear` 时对 11/12 月补全。

## 三、指标与公式

P = 日前统一结算点电价（元/MWh），Q = 电量（MWh）；价格指标仅使用同时有电量和电价的日/小时。

### 3.1 概览
- 统计区间：包含日期的首/末日；天数；小时点数 = Σ 每个日期的 24。
- 累计电量 = ΣQ；日均电量 = 累计电量 / 天数。
- 平均负荷（MW）= 累计电量 / (天数 × 24)。
- 最大/最小分时电量：所有小时点中的最大值/最小值，返回日期与小时。

### 3.2 电量日历
- 每个日期：日合计、（外推标记）、是否有数据。
- 前端颜色按当月日合计相对高低着色；点击日期展示该日 24 点电量柱。

### 3.3 峰平谷
- 时段取自 `SigningGuidanceConfig.getTimeSegment()` 的 `sharp/peak/flat/valley`。
- **尖段并入峰段**，输出峰/平/谷三段：电量 MWh、占比 = 段电量 / 当月总电量。

### 3.4 日曲线
- 日电量 `q_d` = 当日 24 点电量合计；日均价 `p_d` = 当日 24 点电价算术平均。
- 日电量均值 / 最大（含日期）/ 最小（含日期）。
- 日电量变异系数 = 标准差(q_d) / 均值(q_d)。
- 电量与价格相关系数 = Pearson(q_d, p_d)。
- 日电价偏离度 =（Σ q_d·p_d / Σq_d − 均值(p_d)）/ 均值(p_d)。

### 3.5 小时曲线
- `q_h` = 各小时电量在统计期内的平均；`p_h` = 各小时电价在统计期内的平均。
- 平均/最大（含小时）/最小（含小时）分时电量、小时电量变异系数、相关系数、小时电价偏离度，公式同日曲线，维度换成 24 个整点。

### 3.6 四类负荷曲线月均价
- 用户曲线 = Σ(Q_h × P_h) / ΣQ_h（实测电量加权）。
- 统调曲线 = 每日 `BIL` 比例曲线加权电价，再按天平均；比例和不为 1 时按比例和归一。
- 市场用户曲线 = 每日 `CENT` 比例曲线加权电价，再按天平均。
- 直线曲线 = 每日 24 点电价算术平均，再按天平均。
- 卡片：各曲线均价、与用户曲线价差 `user - other`、比例 `(user - other) / user`。

### 3.7 测算小结
五维评分（0–100，越高越好）：
- 日电量稳定度 = clamp01((0.80 − CV_d) / 0.70) × 100
- 小时电量稳定度 = clamp01((0.60 − CV_h) / 0.50) × 100
- 曲线对比优势：r =（用户曲线均价 − 市场用户曲线均价）/ 市场用户曲线均价；得分 = clamp01((0.10 − r) / 0.50) × 100
- 日电价偏离度 = clamp01(1 − |偏离度| / 0.40) × 100
- 小时电价偏离度 = clamp01(1 − |偏离度| / 0.40) × 100
- 综合得分 = 25% + 20% + 30% + 15% + 10% 加权；某维度数据缺失时剔除并按剩余权重归一。
- 等级：≥80 优秀，60–80 良好，40–60 一般，20–40 较差，<20 很差。
- 文字结论按上述指标自动生成；成本结论 =（用户曲线均价 − 市场用户曲线均价）× 统计期电量，价值率 =（市场用户 − 用户）/ 市场用户。
- 页面注明“评分为参考规则”。

## 四、接口

### 4.1 `GET /api/retail-customers/:id/usage/analysis?month=YYYY-MM`
`month` 可选，缺省取最新有数据月份。返回：

```
{
  customer, month, available_months: ["YYYY-MM"],
  range: { start, end, days, hour_points },
  overview: { total_mwh, avg_daily_mwh, avg_load_mw, max_hour:{value,date,hour,is_extrapolated}, min_hour:{...} },
  calendar: { year, month, total_mwh, days:[{date, day, total_mwh, has_data, is_extrapolated}] },
  days: [{ date, hours:[24], total_mwh, is_extrapolated }],
  peak_valley: { peak:{mwh,ratio}, flat:{...}, valley:{...} },
  daily: { items:[{date, mwh, avg_price}], kpi:{...} },
  hourly: { items:[{hour, avg_mwh, avg_price}], kpi:{...} },
  curve_compare: { user:{price}, bil:{price}, cent:{price}, flat:{price}, items:[...] },
  conclusion: { score, grade, radar:[{key,label,score}], bullets:[...], summary:{...} }
}
```

### 4.2 `GET /api/retail-customers/:id/usage/monthly-compare`
返回：

```
{
  customer,
  range: { start, end, days, record_count },
  summary: { months_count, total_mwh, max_month:{ym, mwh}, avg_daily_mwh },
  months: [{ ym, year, month, mwh, days, real_days, extrapolated_days, is_extrapolated }]
}
```

## 五、改动清单

后端：
- 新增 `services/retailUsageAnalysis.js`：`buildAssessment(customerId, month)`、`buildMonthlyCompare(customerId)`。
- 复用：`RetailUsageView.buildYearView`、`RetailUsageView.buildExtrapolatedMonths`、`signingSpotSource.getSpotRange`、`MarketRatioCurve.listForSigningYear`、`SigningGuidanceConfig.getTimeSegment/getSigningParams`。
- `controllers/retailCustomerUsage.js` 增加 `getUsageAnalysis`、`getMonthlyCompare`。
- `routes/retailCustomer.js` 在 `/:id` 之前注册两个 GET 路由。

前端：
- 新增 `src/pages/RetailCustomerAnalysis/`：
  - `index.vue`：页头、客户选择、月份选择、两个 tab、数据加载与空状态。
  - `api.js`：客户列表复用 `RetailCustomerPage/api`，新增两个分析接口。
  - `components/`：`KpiCard.vue`、`EChart.vue`、`UsageCalendar.vue`、`PeakValleyCard.vue`、`DailyCurveCard.vue`、`HourlyCurveCard.vue`、`CurveCompareCard.vue`、`ConclusionCard.vue`、`MonthlyCompareCard.vue`。
- `src/router/index.js`：新增 `/retail-customers/analysis` 路由与侧边栏菜单项「客户用电量分析」。

## 六、边界

1. 客户无数据：返回空结构，前端显示“暂无用电数据，请先到数据上传页导入”。
2. 电价缺失：价格类指标为 null，卡片显示“—”，雷达维度剔除。
3. BIL/CENT 缺失：对应曲线显示“—”，曲线对比优势维度剔除。
4. 负电量正常参与统计，不截断。
5. 外推补全日与真实日通过 `is_extrapolated` 区分；月度对比中整月含补全时 `is_extrapolated = true`。

## 七、验证

1. 后端用真实客户调用两个 service，核对：峰平谷合计 = 累计电量、日/小时序列长度、四类曲线价格数量级、外推月份标记。
2. `GET` 接口返回结构与前端字段一致。
3. 前端 `npm run build` 通过；页面在无数据/无电价客户下正常降级。
