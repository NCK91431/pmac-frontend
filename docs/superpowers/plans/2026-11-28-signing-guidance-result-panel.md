# 签约指导结果区三块内容还原 · 实施计划

> **执行方式：** 按任务顺序内联执行；每个任务完成后跑一次构建/语法检查。

**目标：** 按甲方最新三张原型图，把零售、成本、毛利三块结果内容完整还原到签约指导页右侧结果区。

**架构：** 纯计算继续集中在 `signingGuidanceEngine.js`；结果区拆成三个子组件和一个曲线图组件；后端新增按年+月查询逐日曲线的接口，前端按客户配置组实时计算。

**技术栈：** Vue 3 + Pinia + Element Plus + ECharts 5；后端 Node/Express + MySQL。

**设计文档：** `docs/superpowers/specs/2026-11-28-signing-guidance-result-panel-design.md`

---

## 任务 1：零售引擎字段补齐

**文件：**
- 修改：`src/utils/signingGuidanceEngine.js`
- 修改：`src/store/signingGuidance.js`

**内容：**
1. `calcMonth` 返回增加 `monthPrice`、`bidPreUnit`、`bidCappedUnit`、`refund`。
   - `monthPrice = Number(ctx.monthBasePrice) || 0`
   - `bidCappedUnit = bidUnit`
   - `bidPreUnit = bidUnit + cap.refundPer`
   - `refund = cap.refundPer * Q`
2. `calcClientYear` 返回增加 `bidPre`、`bidCapped`、`refund`、`planLabel`。
   - `bidPre = yearBidPre`
   - `bidCapped = yearBidCapped`
   - `refund = yearRefundPer * Q`
   - `planLabel`：`std → 标准平价`，`bid → 竞价配置`
3. `aggregateClientYears` 返回增加 `stdPrice`、`bidPrice`（已有）、`bidPre`、`bidCapped`、`refund`、`winner`、`diff`。
   - `bidPre = Σ y.bidPre`（金额口径需按 Q 加权；直接用 `Σ y.q * y.bidPre / Q`）
   - `bidCapped = Σ y.q * y.bidCapped / Q`
   - `winner`：`stdFee > bidFee → std`，反之 `bid`，相等 `tie`
   - `diff = abs(stdFee - bidFee)`
4. store 的 `computeAll` 汇总 `totals` 增加 `bidPre`、`bidCapped`、`refund`（已有 `refund`）、`winner`、`diff`。

**验证：**
- 零售行：`bidPreUnit >= bidCappedUnit`。
- 年度：`bidPre >= bidCapped`；`refund = (bidPre - bidCapped) * Q`。
- `vite build` 通过。

---

## 任务 2：成本引擎四项拆分与默认参数

**文件：**
- 修改：`src/utils/signingGuidanceEngine.js`
- 修改：`backend-code/models/SigningGuidanceConfig.js`
- 修改：`src/store/signingGuidance.js`（默认组配置兜底）

**内容：**
1. `calcCost` 每行增加：
   - `bilPrice = priceBil`
   - `centPrice = priceCent`
   - `monthCentPrice = Number(mk.month_base_price) || 0`
   - `bilCost = monthBilQ * bilPrice`
   - `centCost = monthCentQ * centPrice`
   - `monthCentCost = monQ * monthCentPrice`
   - `spotQ = q - monthBilQ - monthCentQ - monQ`
   - `customerCode`
2. 逐日主路径和 legacy 路径都补同样的字段。
3. `calcCost` 汇总返回增加 `bilCost`、`centCost`、`monthCentCost`、`spotCost`。
4. 默认参数：
   - `SigningGuidanceConfig.js`：`covMonth: 30`、`bilShare: 50`。
   - `createDefaultGroupConfig`：`covMonth ?? 30`、`bilShare ?? 50`。

**验证：**
- 每行 `bilCost + centCost + monthCentCost + spotCost === cost`（允许 0.01 误差）。
- 全年 `Σ bilQ = Y × covAnnual × bilShare`。
- 默认参数为 60/30/50、411/436。

---

## 任务 3：毛利逐月与逐日曲线纯函数

**文件：**
- 修改：`src/utils/signingGuidanceEngine.js`

**内容：**
1. 新增 `buildMonthlyMargin(clientRows, costRows, clientYear, costConfig)`：
   - 输入：该客户逐月零售行、逐月成本行、年度结果。
   - 选定模式：`clientYear.plan`（`std | bid`）。
   - 逐月收入 `rawIncome = row.q × 选定模式价 + row.pvNet`；选定模式价 = `row.stdPrice` 或 `row.bidPrice`。
   - 年度差额 `adjust = clientYear.fee - Σ rawIncome`。
   - 按 `rawIncome` 占比分摊 `adjust`，得到 `income`。
   - `cost` 取同月成本行；`gross = income - cost`；`rate = gross / income × 100`；`unit = gross / q`。
2. 新增 `decomposeDaily(payload)`：
   - 输入：`{ q24, bilY, centY, covMonth, bOff, bilShares, centShares, prices, bilCurve }`。
   - 输出：`{ q, bil, cent, mon, spot, price, longTerm }`。
   - `bilD[h] = bilY × bilShares[h] / 100`
   - `centD[h] = centY × centShares[h] / 100`
   - `monD[h] = (Σq × covMonth) × bOff[h]`
   - `spotD[h] = q[h] - (bilD + centD + monD)`
   - `longTerm[h] = bilD + centD + monD`
   - `remain` 模式：`dayBilQ = Σ bilD`；`shape = max(0, q - centD)`；`bilD = dayBilQ × shape / Σshape`（Σshape 为 0 时回退原 bilD）。
3. 新增 `aggregateDaily(list)`：逐日 24 点数组按小时相加。

**验证：**
- 逐日 `Σ spot = Σq - ΣlongTerm`。
- 整月 24 点合计 = 月电量。
- 逐月毛利合计 = 客户年度毛利（允许 0.01 误差）。

---

## 任务 4：后端逐日曲线接口

**文件：**
- 新建：`backend-code/services/signingCostCurve.js`
- 修改：`backend-code/routes/signingGuidance.js`

**内容：**
1. `getSigningCostCurveDaily(year, month)`：
   - 复用 `loadUsageByCustomerMonth(year)` 拿客户逐日 24 点用电。
   - 查 `market_daily_price` 拿该月逐日 24 点价格。
   - 查 `market_ratio_curve` 拿该月 BIL/CENT 逐日 24 点比例。
   - 查客户档案拿 `id/code/name`。
   - 计算每个客户 `annualQ = Σ 12 个月月电量`（不乘电量系数）。
   - 只返回有价格且有 BIL/CENT 比例的日期。
2. 路由：`GET /api/signing-guidance/cost-curve/daily?year=&month=`。
   - 参数校验：year 整数，month 1-12。
   - 返回 `{ year, month, customers, days }`。
3. 月度集中价缺失时，取上月 `curve` 兜底（在成本引擎或接口层实现，二选一，保持单一口径）。

**验证：**
- `node --check` 通过。
- 用当前库请求 2026-10，`days.length` 接近 31，每个 day 有 `prices/bilShares/centShares/customers`。
- `customers[].annualQ` 与前端年度电量一致。

---

## 任务 5：前端 API 与 store 接入

**文件：**
- 修改：`src/pages/SigningGuidancePage/api.js`
- 修改：`src/store/signingGuidance.js`

**内容：**
1. `api.js` 增加 `getCostCurveDaily(year, month)`。
2. store 增加：
   - `curveDailyCache: {}`
   - `async loadCurveDaily(month)`：按 `year-month` 缓存；失败返回 `null`。
   - `marginMonths` 计算属性：逐客户逐月毛利行。
   - `marginSummary`：家数统计、电量占比。
3. 不改变现有 `pvSummary` 首屏加载。

**验证：**
- 切换月份不会重复请求。
- 无数据时返回 `null`，组件显示“该月无逐日数据”。

---

## 任务 6：ResultPanel 拆分与零售页

**文件：**
- 新建：`src/pages/SigningGuidancePage/resultFormat.js`
- 新建：`src/pages/SigningGuidancePage/components/RetailResult.vue`
- 修改：`src/pages/SigningGuidancePage/components/ResultPanel.vue`

**内容：**
1. `resultFormat.js`：`wan/price/qty/kwh/pct/fmt`。
2. `RetailResult.vue`：
   - Hero：年度零售电价、折合元/kWh、全年收入、用电量/客户数、多得收入、电价差。
   - 模式对比条 + 峰谷净调节。
   - 逐月表：月份、用电量、月度价、标平、竞价封顶前、封顶后、月度返还。
   - 合计行。
   - 说明文字（年度总账、无现货月不纳入）。
3. `ResultPanel.vue` 只保留 scope banner、阻断态、tabs，零售内容交给 `RetailResult`。

**验证：**
- 页面无 NaN；外推月标签正确；封顶前 ≥ 封顶后。
- `vite build` 通过。

---

## 任务 7：成本页

**文件：**
- 新建：`src/pages/SigningGuidancePage/components/CostResult.vue`
- 修改：`src/pages/SigningGuidancePage/components/ResultPanel.vue`

**内容：**
1. Hero：总成本、综合单价、用电量、覆盖率、四项拆分。
2. 逐月两级表头：月份、用电量、年度双边（量/价/成本）、年度集中（量/价/成本）、月度集中（量/价/成本）、日前现货（量/成本）、总成本、单价。
3. 分客户表：客户、代码、全年电量、双边成本、年集成本、月集成本、现货成本、总成本、单价。
4. 规则说明 `el-collapse`：①-⑤ 全部文字 + 核心公式。
5. 双边分月 >40% 红色提示。

**验证：**
- 四项成本合计 = 总成本。
- 现货电量可为负，页面显示正常。
- `vite build` 通过。

---

## 任务 8：毛利页与曲线图

**文件：**
- 新建：`src/pages/SigningGuidancePage/components/MarginResult.vue`
- 新建：`src/pages/SigningGuidancePage/components/MarginCurveChart.vue`
- 修改：`src/pages/SigningGuidancePage/components/ResultPanel.vue`

**内容：**
1. Hero：毛利、毛利率、单位毛利、收入、成本、公式条。
2. 签约口径统计条。
3. 逐月表：月份、用电量、收入、成本、毛利、毛利率、单位毛利。
4. 分客户表：客户、签约模式、电量、收入、成本、毛利、毛利率、单位毛利。
5. `MarginCurveChart.vue`：
   - 控件：查看对象、月份、日期粒度、双边分解、曲线显示。
   - ECharts 双轴：左轴 MWh、右轴 元/MWh。
   - 峰谷 `markArea`。
   - 24 点数值表折叠。
   - 调用 `store.loadCurveDaily(month)`，用引擎 `decomposeDaily/aggregateDaily` 计算。
6. 说明文字：毛利口径、成本侧联动、已知近似。

**验证：**
- 逐月毛利合计 = 年度毛利。
- 曲线 24 点合计 = 月电量。
- 切换客户/月份/日期/分解模式不报错。
- `vite build` 通过。

---

## 任务 9：整体验证

**命令：**
- 前端：`cd frontend-code && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build`
- 后端：`cd backend-code && node --check routes/signingGuidance.js && node --check services/signingCostCurve.js`

**检查：**
1. 三页全部内容存在，无空表、无 NaN。
2. 零售封顶前/后、返还关系正确。
3. 成本四项拆分合计正确。
4. 毛利逐月/分客户/年度一致。
5. 曲线图数据与成本表同口径。
6. 默认参数 60/30/50、411/436。

---

## 已知限制（不在本次实现）

- 不强制截断双边分月 40% 上限，只提示。
- 不纳入月度集中 24 小时分时段品种。
- 不含输配电费、政府性基金、分摊、实时偏差。
- 不修改数据库结构。
