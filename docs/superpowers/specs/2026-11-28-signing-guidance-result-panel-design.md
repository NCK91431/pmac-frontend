# 27 年签约指导 · 结果区三块内容还原设计

- 日期：2026-11-28
- 状态：已确认，待实施
- 范围：签约指导页右侧结果区（零售测算 / 成本测算 / 毛利测算），按甲方最新三张原型图补齐全部展示内容
- 布局原则：不追求甲方大屏留白，紧凑排布；宽表横向滚动，规则说明折叠

## 1. 目标

把结果区三块内容补全到与甲方原型一致，包括：

1. 零售：模式对比、年度 Hero、逐月明细（月度价、标平、竞价封顶前后、月度返还）、峰谷净调节、年度总账说明。
2. 成本：成本合计与四项拆分、逐月明细、分客户明细、覆盖率与价格假设、规则说明。
3. 毛利：年度/分客户/逐月毛利、签约模式统计、曲线对比图、24 点数值表。

计算逻辑以《签约指导页完整逻辑交接文档-第三方复刻用》2026-11-25 版和最新截图为口径。所有纯计算继续集中在 `src/utils/signingGuidanceEngine.js`。

## 2. 页面结构

保持右侧结果区固定，内部三个标签页：

```
ResultPanel.vue
├── 口径横幅 / 阻断态
├── el-tabs
│   ├── RetailResult.vue
│   ├── CostResult.vue
│   └── MarginResult.vue
│       └── MarginCurveChart.vue
└── 统一格式化 resultFormat.js
```

每页统一结构：

```
口径横幅 → Hero 指标卡 → 对比/拆分条 → 明细表 → 规则/说明（el-collapse 默认折叠）
```

宽表：`el-table` 固定表头、横向滚动；成本表用两级表头。

## 3. 零售测算

### 3.1 Hero

- 年度零售电价（电量加权）：`totals.fee / totals.q`
- 折合元/kWh：`/1000`
- 全年零售电费总收入：`totals.fee`
- 全年用电量、客户数
- 相比另一模式多得收入：`abs(totals.stdFee - totals.bidFee)`；标注实际更优模式
- 电价差：`abs(totals.stdFee - totals.bidFee) / totals.q`
- 模式对比条：标准平价 `stdFee/stdPrice`、竞价配置 `bidFee/bidPrice`、峰谷净调节 `pvNet`
- 峰谷净调节可为负，负数标红

### 3.2 逐月表

列：

| 列 | 取值 |
|---|---|
| 月份 | `YYYY-MM`，外推月带标签 |
| 用电量 MWh | `row.q` 汇总 |
| 月度价 元/MWh | `marketMonthly[month].month_base_price`（即 `curve`） |
| 标平综合价 | `row.stdFee / row.q` |
| 竞价综合价（封顶前） | `row.bidPreUnit = row.bidUnit + row.refundPer` |
| 封顶后 | `row.bidUnit` |
| 月度返还 万元 | `row.refundPer * row.q` |

合计行：

- 电量、收入、标平/竞价按年度汇总
- 竞价封顶前 = `bidPrice + refund/q`
- 封顶后 = `bidPrice`
- 月度返还 = 年度 `refund`
- 月度价 = 按电量加权

说明：逐月返还是月度口径展示；年度总账返还按全年统一封顶计算，两者可能有差异。

### 3.3 引擎改动

`calcMonth` 返回值增加：

- `monthPrice`：当月市场月度价
- `bidPreUnit`：封顶前竞价综合价
- `bidCappedUnit`：封顶后竞价综合价
- `refund`：当月返还额（元）

`calcClientYear` 增加：

- `bidPre`、`bidCapped`、`cap`、`refund`、`planLabel`

`aggregateClientYears` 增加：

- `stdFee`、`bidFee` 已存在
- `bidPre`、`bidCapped`、`refund`
- `winner`：`std | bid | tie`
- `diff`：收入差

## 4. 成本测算

### 4.1 Hero

- 全年购电成本合计
- 四项拆分：年度双边、年度集中、月度集中、日前现货
- 综合购电单价 = 总成本 / 总电量
- 全年用电量、覆盖率
- 价格假设：双边价、年集价、月度集中取市场 `curve`

### 4.2 逐月表（两级表头）

| 组 | 列 |
|---|---|
| 月份 | 月份 |
| 用电量 | MWh |
| 年度双边 | 电量、价、成本（万元） |
| 年度集中 | 电量、价、成本（万元） |
| 月度集中（典型曲线） | 电量、价、成本（万元） |
| 日前现货 | 电量、成本（万元） |
| 汇总 | 购电成本（万元）、单价（元/MWh） |

现货电量 = `q - bilQ - centQ - monthCentQ`，可为负，负数表示合约多余电量回售、冲减成本。

### 4.3 分客户表

列：客户、代码、全年电量、双边成本、年度集中、月度集中、现货成本、购电成本、单价。

### 4.4 引擎改动

`calcCost` 每行增加：

- `bilCost = bilQ * priceBil`
- `centCost = centQ * priceCent`
- `monthCentCost = monthCentQ * monthCentPrice`
- `spotQ = q - bilQ - centQ - monthCentQ`
- `bilPrice`、`centPrice`、`monthCentPrice`
- `customerCode`

汇总增加：

- `bilCost`、`centCost`、`monthCentCost`、`spotCost`
- 断言 `bilCost + centCost + monthCentCost + spotCost === cost`

逐日主路径与月度兜底路径都必须输出同一组字段。

### 4.5 默认参数

按最新截图：

- 年度覆盖率 60%
- 月度覆盖率 30%（原 20%）
- 双边占年度 50%（原 40%）
- 年度双边价 411
- 年度集中价 436

只改新建配置默认值，不覆盖已保存配置。

### 4.6 规则说明

折叠面板保留全部文字：

1. 三个合约品种
2. 分解曲线（MKTW_AUTH / MKT_MONTH / 交易顺序）
3. 结算参考点
4. 价格机制与年度价近似
5. 电量约束（双边分月 ≤40%）
6. 核心公式

双边分月 >40% 时显示红色提示，不自动改电量。

## 5. 毛利测算

### 5.1 Hero

- 全年毛利、毛利率、单位毛利
- 全年零售收入、全年用电量
- 全年批发购电成本
- 公式条：毛利 = 收入 − 成本；毛利率；单位毛利

### 5.2 签约口径

- 纳入测算家数
- 固定标准平价 / 固定竞价配置 / 自动择优家数
- 实际采用标准平价 / 竞价配置家数
- 按电量计的标准平价 / 竞价配置占比

### 5.3 逐月表

列：月份、用电量、零售收入、购电成本、毛利、毛利率、单位毛利。

逐月收入：

1. 先按年度实际采用模式取逐月电价 × 月电量 + 峰谷净额，得到 `rawIncome`
2. 年度封顶返还差额 `adjust = 年度收入 - ΣrawIncome`
3. 按各月 `rawIncome` 比例分摊 `adjust`
4. 逐月收入之和 = 年度收入

逐月成本取成本页同客户同月成本。毛利 = 收入 − 成本。

### 5.4 分客户表

列：客户、签约模式、全年电量、零售收入、购电成本、毛利、毛利率、单位毛利。

签约模式：

- 固定标准平价
- 固定竞价配置
- 自动择优 → 实际采用竞价/标准平价

### 5.5 曲线对比图

数据来源：新增后端逐日接口，前端按客户所属配置组实时计算。

控件：

- 查看对象：全部启用客户 / 单个客户
- 月份：1-12 月（无逐日数据的月份禁用）
- 日期粒度：整月汇总（24 点合计） / 具体日期
- 双边分解曲线：统调曲线 / 剩余贴近
- 曲线显示：用电、年度双边、年度集中、月度集中、中长期合计、日前分时均价（右轴）

图：

- 左轴：分时电量 MWh
- 右轴：日前均价 元/MWh（虚线）
- 峰段 10/11/14-19 红色底，谷段 0-7 绿色底
- 图例点击显示/隐藏

24 点数值表列：时刻、用电量、年度双边、年度集中、月度集中、中长期合计、现货偏差、日前价。

逐日计算：

```
bilD[h] = bilY * BIL_RATIO_DAILY[d][h] / 100
centD[h]= centY * MKT_RATIO_DAILY[d][h] / 100
monD[h] = (当日用电 × covMonth) * bOff[h]
spotD[h]= dq[h] - (bilD + centD + monD)
```

剩余贴近：

```
dayBilQ = bilY * Σ BIL_RATIO_DAILY[d] / 100
shape   = max(0, dq - centD)
bilD    = dayBilQ * shape / Σshape
```

## 6. 后端接口

`GET /api/signing-guidance/cost-curve/daily?year=2026&month=10`

返回：

```json
{
  "year": 2026,
  "month": 10,
  "customers": [
    { "id": 1, "code": "CF49", "name": "客户名", "annualQ": 4499.9676 }
  ],
  "days": [
    {
      "date": "2026-10-01",
      "prices": [24],
      "bilShares": [24],
      "centShares": [24],
      "customers": [{ "id": 1, "q": [24] }]
    }
  ]
}
```

- `annualQ` 为未乘电量系数的全年电量
- 前端按客户配置组乘 `qtyScale`
- 只返回有逐日用电和现货价的日期
- 数据缺失时返回空数组，前端提示“该月无逐日数据”

## 7. 组件与文件

新增：

- `src/pages/SigningGuidancePage/components/RetailResult.vue`
- `src/pages/SigningGuidancePage/components/CostResult.vue`
- `src/pages/SigningGuidancePage/components/MarginResult.vue`
- `src/pages/SigningGuidancePage/components/MarginCurveChart.vue`
- `src/pages/SigningGuidancePage/resultFormat.js`
- `backend-code/services/signingCostCurve.js`（逐日曲线查询）
- `backend-code/routes/signingCostCurve.js`（或挂到现有 signing-guidance 路由）

修改：

- `src/utils/signingGuidanceEngine.js`
- `src/store/signingGuidance.js`
- `src/pages/SigningGuidancePage/components/ResultPanel.vue`
- `src/pages/SigningGuidancePage/api.js`
- `backend-code/models/SigningGuidanceConfig.js`（默认值）
- `backend-code/routes/signingGuidance.js`（挂接口）

## 8. 验证

1. `vite build` 通过；后端 `node --check` 通过。
2. 成本四项之和 = 总成本。
3. 毛利逐月收入之和 = 年度收入；逐月毛利之和 = 年度毛利。
4. 逐日 24 点合计 = 月电量；BIL/CENT 全年分摊守恒。
5. 零售封顶前 ≥ 封顶后；年度返还与客户年度封顶一致。
6. 页面无 NaN、无空表、外推月标签正确。

## 9. 明确不做

- 不强制截断双边分月 40% 上限，只提示。
- 不纳入月度集中 24 小时分时段品种。
- 不计算输配电费、政府性基金、分摊、实时偏差。
- 不修改既有数据库结构，只新增逐日查询接口。
