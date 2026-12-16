# 逐月签约底价 · 计算过程弹窗设计

- 日期：2026-12-10
- 状态：已确认
- 关联页面：签约指导页 → 配置组卡片 → 固定价方式 → 逐月签约底价（保本求解）
- 关联实现：[signingGuidance.js](../../../src/store/signingGuidance.js)、[signingGuidanceEngine.js](../../../src/utils/signingGuidanceEngine.js)、[ConfigGroupCard.vue](../../../src/pages/SigningGuidancePage/components/ConfigGroupCard.vue)

## 一、背景与目标

「逐月签约底价（保本求解）」目前在结果表格中只展示每个客户 12 个月的底价；点击单元格只能看到该「客户-月」的二分迭代表，缺少：

- 输入数据从哪来（电量、日前价、月基准价、结算均价、占比、封顶口径、成本参数）；
- 每一步的公式与代入值（标平收入、竞价收入、封顶返还、购电成本、毛利）；
- 二分区间如何收缩、封顶回退如何发生、最终结论如何得出。

目标：在求解结果表格下方新增「查看计算过程」按钮，弹窗完整展示上述内容。不改变任何求解逻辑与结果数值。

## 二、弹窗组织方式（已确认）

左侧客户列表 + 右侧逐月折叠：

1. 顶部汇总：求解时间、成功/未求解「客户-月」数、价格区间、封顶处理摘要。
2. 「计算口径与数据来源」卡片：固定价上下限、封顶口径与公式、返还判定、标平口径、竞价占比、成本口径、峰谷、电量整体调整；每条标注来源。
3. 左侧客户列表：客户名 + 已求解月数。
4. 右侧客户摘要 + 12 个月折叠面板，每月展开依次为：
   - ① 数据来源
   - ② 收入计算（标平 / 竞价，公式 + 代入值）
   - ③ 购电成本（公式 + 分项）
   - ④ 毛利
   - ⑤ 二分迭代表（区间、试算价、收入、毛利、上限、返还）
   - ⑥ 封顶回退过程
   - ⑦ 结论

现有单元格点击弹窗保持不变。

## 三、数据快照

在 `solveBreakEven` 中补充只读快照，不改变求解分支。

### 3.1 `lastBreakEven.context`

| 字段 | 说明 |
| --- | --- |
| `fixMin` / `fixMax` | 固定价上下限（已有，保留） |
| `capEnabled` / `capMode` / `capRatio` | 封顶开关、口径、政策上限比例 |
| `stdRatios` | `{ monRatio, spotRatio }`，标准平价月度比例 |
| `bidRatios` | `{ fixRatio, bidMonRatio, spotRatio }` |
| `coal` | `{ on, ceciSign, ceciSettle, coalUnit, coalAdj }` |
| `adjust` | `{ wholesale, spread }` |
| `cost` | `{ covAnnual, covMonth, bilShare, priceBil, priceCent, flexRatio, bilCurve, annualFixMin, annualFixMax }` |
| `annualSettle` / `yearSpotAvg` | 年度结算均价回退值、全年日均价 |

### 3.2 `results[]` 客户级新增

| 字段 | 说明 |
| --- | --- |
| `stdType` | `month` / `year` |
| `pvOn` | 是否按峰谷测算 |
| `qtyScale` | 电量整体调整 % |

### 3.3 `monthRows[]` 每月新增 `detail`

| 字段 | 说明 |
| --- | --- |
| `q` | 当月电量（含电量调整） |
| `spotAvg` / `monthBasePrice` / `marketSettle` | 市场月度输入 |
| `curveRef` / `curveFallback` / `curveFactor` | 曲线来源与负荷加权系数 |
| `stdPrice` / `stdUnit` / `bidPrice` / `bidUnit` / `bidPreUnit` | 引擎中间价 |
| `pvUnitNet` | 峰谷净调节折合单价 |
| `effFix` / `fixBase` / `coalAdj` | 竞价固定价与煤电联动 |
| `cap` / `refundPer` / `refund` | 封顶结果 |
| `plan` | 当月实际采用 `std` / `bid` |
| `fee` | 当月零售收入 |
| `cost` | 成本分项对象（取 `calcCost` 对应行） |

`iterations[]` 每步补充 `lo`、`hi`、`side`，用于展示区间收缩。

## 四、界面

1. 结果表格下方新增工具条：`查看计算过程` 按钮（`beData` 存在时显示）。
2. 弹窗宽度 1080px，`append-to-body`，内部可滚动。
3. 只读取快照，不在页面重复计算公式的数值来源。
4. 无数据月份只显示「该月无用电数据，未求解」。

## 五、不改动范围

- 不改 `calcMonth`、`calcCost`、`findCapFreePrice` 等引擎函数。
- 不改求解分支、容差、封顶回退逻辑。
- 不改逐月固定价、批量价两种方式。
- 不新增后端接口，不持久化快照。

## 六、验收

1. 点击「查看计算过程」弹窗打开，默认选中第一个客户。
2. 每月折叠展开后，数据来源、收入、成本、毛利、迭代、封顶、结论完整可见，数值与结果表一致。
3. 无数据月份、标准平价月份、封顶回退月份文案正确。
4. Node20 `npm run build` 通过。
