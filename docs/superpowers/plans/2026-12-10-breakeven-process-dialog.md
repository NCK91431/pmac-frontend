# 逐月签约底价 · 计算过程弹窗 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「逐月签约底价（保本求解）」结果表下方新增「查看计算过程」按钮，弹窗按客户 + 逐月折叠展示完整公式、代入值与数据来源。

**Architecture:** 求解逻辑不变，只在 `solveBreakEven` 结果里补只读快照（全局口径 + 客户级 + 每月明细），页面新增一个展示型弹窗读取该快照。

**Tech Stack:** Vue 3 `<script setup>`、Element Plus、Pinia、Vite。

---

### Task 1: 扩展求解快照

**Files:**
- Modify: `src/store/signingGuidance.js`（`solveBreakEven`，约 L1357-1735）

- [ ] **Step 1: 暴露 `marginAt` 的完整 `calcMonth` 结果**

把 `marginAt` 返回值追加 `row`（`calcMonth` 原始行），并保持现有字段不变：

```js
const marginAt = (price) => {
    const row = calcMonth({ /* 原参数不变 */ }, ctx, settings);
    const fee = Number(row?.fee) || 0;
    return { fee, gross: fee - monthCost, cap: row?.cap ?? null, refundPer: Number(row?.refundPer) || 0, row };
};
```

- [ ] **Step 2: 二分迭代记录区间与方向**

在 `while` 内，`iterations.push` 增加 `lo`、`hi`、`bracket`、`side`（`profit`/`loss`）：

```js
iterations.push({
    price: mid, fee: current.fee, gross: current.gross, cap: current.cap, refundPer: current.refundPer,
    lo, hi, bracket: hi - lo,
    side: Math.abs(current.gross) <= BREAKEVEN_GROSS_TOL ? "hit" : current.gross > 0 ? "profit" : "loss",
});
```

- [ ] **Step 3: 成本分项按客户-月建索引**

`costResult.rows` 之后新增：

```js
const costRowMap = {};
costResult.rows.forEach((row) => { costRowMap[`${row.customerId}-${row.month}`] = row; });
```

- [ ] **Step 4: 每月写入 `detail`**

在 `monthRows.push`（有价格分支）中追加 `detail`。字段取 `final.row` 与成本行：

```js
const detail = final.row
    ? {
          q: final.row.q,
          spotAvg: spot24.reduce((s, v) => s + (Number(v) || 0), 0) / (spot24.length || 1),
          monthBasePrice: ctx.monthBasePrice,
          marketSettle: ctx.marketSettle,
          curveRef: final.row.curveRef,
          curveFallback: final.row.curveFallback,
          curveFactor,
          stdPrice: final.row.stdPrice,
          stdUnit: final.row.stdUnit,
          bidPrice: final.row.bidPrice,
          bidUnit: final.row.bidUnit,
          bidPreUnit: final.row.bidPreUnit,
          pvUnitNet: final.row.pvUnitNet,
          effFix: final.row.effFix,
          fixBase: final.row.fixBase,
          coalAdj,
          cap: final.row.cap,
          refundPer: final.row.refundPer,
          refund: final.row.refund,
          plan: final.row.plan,
          fee: final.row.fee,
          cost: costRowMap[`${customer.id}-${cm.month}`] || null,
      }
    : null;
```

`coalAdj` 在月份循环内按引擎同口径计算：

```js
const coalAdj = mergedBid.coalOn
    ? Math.trunc((Number(mergedBid.ceciSettle) - Number(mergedBid.ceciSign)) / 100) * (Number(mergedBid.coalUnit) || 0)
    : 0;
```

无价格分支也写入 `detail: null`。

- [ ] **Step 5: 写入全局口径与客户级字段**

`lastBreakEven` 增加 `context`：

```js
context: {
    fixMin, fixMax,
    capEnabled, capMode: group.config.bid?.capMode === "manual" ? "manual" : "policy",
    capRatio,
    stdRatios: { monRatio: Number(settings.std?.monRatio), spotRatio: Number(settings.std?.spotRatio) },
    bidRatios: { fixRatio: Number(group.config.bid?.fixRatio), bidMonRatio: Number(group.config.bid?.bidMonRatio), spotRatio: Number(group.config.bid?.spotRatio) },
    coal: { on: Boolean(group.config.bid?.coalOn), ceciSign: group.config.bid?.ceciSign, ceciSettle: group.config.bid?.ceciSettle, coalUnit: group.config.bid?.coalUnit },
    adjust: { wholesale: Number(group.config.adjust?.wholesale) || 0, spread: Number(group.config.adjust?.spread) || 0 },
    cost: {
        covAnnual: group.config.cost?.covAnnual, covMonth: group.config.cost?.covMonth,
        bilShare: group.config.cost?.bilShare, priceBil: group.config.cost?.priceBil,
        priceCent: group.config.cost?.priceCent, flexRatio: group.config.cost?.flexRatio,
        bilCurve: group.config.cost?.bilCurve || "tiao",
        annualFixMin: settings.cost?.annualFixMin, annualFixMax: settings.cost?.annualFixMax,
    },
    annualSettle: settings.std?.annualSettle ?? null,
    yearSpotAvg: settings.yearSpotAvg ?? null,
},
```

`results.push` 增加：

```js
stdType: this.stdConfigFor(group.config, customer.id).type,
pvOn: Boolean(this.pvConfigFor(customer).on),
qtyScale,
```

- [ ] **Step 6: 构建验证**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run build`
Expected: 构建成功，无语法错误。

---

### Task 2: 页面按钮与弹窗

**Files:**
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`

- [ ] **Step 1: 结果表下新增按钮**

在 `.be-scroll` 之后、`.fp-breakeven` 结束前加：

```html
<div v-if="beData" class="be-actions">
  <el-button size="small" plain type="primary" @click="openBeProcess">查看计算过程</el-button>
  <span class="be-actions-hint">含公式、代入值与数据来源</span>
</div>
```

- [ ] **Step 2: 新增状态与辅助函数**

```js
const beProcessVisible = ref(false);
const beActiveCustomer = ref(null);
const beOpenMonths = ref([]);
const beProcessCustomer = computed(() => {
  const data = beData.value;
  if (!data) return null;
  return data.results.find((row) => row.customerId === beActiveCustomer.value) || data.results[0] || null;
});
const openBeProcess = () => {
  const data = beData.value;
  if (!data) return;
  beActiveCustomer.value = data.results[0]?.customerId ?? null;
  beOpenMonths.value = [];
  beProcessVisible.value = true;
};
const pickBeCustomer = (id) => { beActiveCustomer.value = id; beOpenMonths.value = []; };
const beMonthTitle = (row) => row.price === null
  ? `${row.month} 月 · 未求解`
  : `${row.month} 月 · 底价 ${row.price.toFixed(2)} 元/MWh · 毛利 ${Number(row.gross).toFixed(2)} 元`;
const beNumber = (v, d = 2) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(d));
const bePlanText = (plan) => (plan === "std" ? "标准平价" : plan === "bid" ? "竞价配置" : "自动择优");
const beCurveRefText = (row) => (row?.curveRef === "prev" ? "上月曲线" : row?.curveRef === "custom" ? "自定义曲线" : "本月曲线");
```

- [ ] **Step 3: 新增弹窗模板**

在现有单元格弹窗之后加一个 `el-dialog v-model="beProcessVisible" width="1080px"`：
- 顶部汇总裁剪自 `beData`（`beTimeText` / `solved` / `unsolved` / `fixMin` / `fixMax` / `beCapText`）。
- 「计算口径与数据来源」卡片：读取 `beData.context`，逐条展示固定价上下限、封顶口径、返还判定、标平比例、竞价占比、成本参数、峰谷、电量调整；每条附来源说明。
- 主体网格：左列 `beData.results` 客户按钮；右列 `beProcessCustomer`：
  - 摘要：套餐、标平口径、峰谷、电量调整、曲线影响。
  - `el-collapse v-model="beOpenMonths"`：`v-for="m in beProcessCustomer.months"`，标题用 `beMonthTitle(m)`。
  - 展开内容顺序：数据来源表 → 收入公式块 → 成本公式块 → 毛利 → 二分迭代表 → 封顶回退 → 结论。数值统一来自 `m.detail` 与 `m.iterations`；`m.note === 'no-data'` 时只显示无数据提示。

- [ ] **Step 4: 样式**

在 `.fp-breakeven` 样式附近补充：`.be-actions`（右对齐工具条）、`.be-process-body`（`display:grid; grid-template-columns: 200px 1fr; gap:16px`）、`.bp-src-list`、`.bp-customer-btn`（含 active 态）、`.bp-block`（浅灰底公式块）、`.bp-formula`（等宽字体、可横向滚动）。

- [ ] **Step 5: 构建验证**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run build`
Expected: 构建成功。

---

### Task 3: 浏览器验收

- [ ] 打开签约指导页，选择「逐月签约底价（保本求解）」并求解。
- [ ] 点击「查看计算过程」，确认默认选中第一个客户、逐月折叠可展开、数值与结果表一致。
- [ ] 切换客户、展开无数据月份、展开封顶回退月份，确认文案正确。
