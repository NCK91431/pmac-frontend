# 光储定容 V2.0 算法接入改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让光储定容模块完整接入第三方算法 V2.0：支持光储都投/只投光伏/只投储能、已有光储扩建、不建议投资结论，同时通过环境变量保留 V1.0 回退能力，历史记录新老口径并存。

**Architecture:** 后端新增纯函数模块 `services/lightSizing.js` 负责 V1/V2 请求构造与结果归一化，`algorithm.js` 只保留 HTTP 调用；控制器、模型、历史接口、Excel 导出围绕归一化后的统一字段工作。前端在 Pinia store 增加 V2 表单字段，配置表单新增“投资模式/已有设备/工程约束”，结果展示抽成纯函数 `utils/lightResult.js`，让新建结果页与历史详情页共用同一套取值与降级逻辑。

**Tech Stack:** Node.js 20 + Express 5 + MySQL(mysql2) + axios；Vue 3 + Pinia + Element Plus + ECharts；后端测试使用 Node 内置 `node:test`，前端纯函数测试同样使用 `node --test`。

**Repos:**
- 前端根目录：`/Users/guansiyu/Desktop/frontend-code`
- 后端根目录：`/Users/guansiyu/Desktop/backend-code`

---

## 文件结构

### 后端（`/Users/guansiyu/Desktop/backend-code`）

| 文件 | 动作 | 职责 |
|---|---|---|
| `services/lightSizing.js` | 新建 | V1/V2 版本判定、请求构造、结果归一化（纯函数） |
| `tests/lightSizing.test.js` | 新建 | 纯函数单元测试 |
| `services/algorithm.js` | 修改 | `lightPredict` 改为调用 `lightSizing` 并按版本发请求 |
| `models/Light.js` | 修改 | `create` 写入 V2 新字段 |
| `controllers/light.js` | 修改 | 处理 V2 成功/失败/不建议投资，落库并返回统一结构 |
| `controllers/light_history.js` | 修改 | 详情接口返回 V2 字段与 config |
| `services/excel.js` | 修改 | 结果 Excel 使用新口径字段，兼容旧记录 |
| `scripts/migrations/2026-11-10-light-v2.sql` | 新建 | `light_records` 增列 |

### 前端（`/Users/guansiyu/Desktop/frontend-code`）

| 文件 | 动作 | 职责 |
|---|---|---|
| `src/pages/Light/utils/lightResult.js` | 新建 | 结果指标归一化与格式化（纯函数） |
| `src/pages/Light/utils/lightResult.test.js` | 新建 | 纯函数单元测试 |
| `src/store/light.js` | 修改 | 增加 V2 表单字段、校验、location 归一化 |
| `src/pages/Light/ConfigSection/ConfigForm.vue` | 修改 | 投资模式、已有设备、工程约束、负荷单位 |
| `src/pages/Light/ConfigSection/FinishView.vue` | 修改 | 完成页展示投资模式与已有设备 |
| `src/pages/Light/ConfigSection/FileUpload.vue` | 修改 | 负荷单位提示、移除无效点击处理 |
| `src/pages/Light/ResultSection/ResultSection.vue` | 修改 | 使用统一指标、展示不建议投资与已有/新增/总量 |
| `src/pages/Light/HistorySection/RecordDetail.vue` | 修改 | 历史详情使用同一套指标展示 |
| `src/pages/Light/HistorySection/ConfigDisplay.vue` | 修改 | 历史参数展示投资模式与已有设备 |
| `src/pages/Light/HistorySection/HistoryRecordsList.vue` | 修改 | 列表展示投资模式/不建议投资标记 |

---

## Task 1: 后端 V1/V2 请求构造与结果归一化

**Files:**
- Create: `/Users/guansiyu/Desktop/backend-code/tests/lightSizing.test.js`
- Create: `/Users/guansiyu/Desktop/backend-code/services/lightSizing.js`

- [ ] **Step 1: 写失败测试**

创建 `tests/lightSizing.test.js`：

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const {
    buildSizingPayload,
    normalizeSizingResult,
    sizingPath,
} = require("../services/lightSizing");

const formData = {
    time_granularity: "24",
    location: "广东省,广州市,番禺区",
    demand_price: "40",
    pv_cost: "3.2",
    pv_depreciation_years: "20",
    pv_max_capacity: "1600",
    storage_cost: "1.1",
    storage_depreciation_years: "10",
    storage_max_cycles: "6000",
    storage_max_capacity: "0",
    storage_power_capacity_ratio: "0.5",
    CE_ess: "90",
    discount_rate: "0.05",
    tax_rate: "0.25",
    has_loan: "false",
    loan_amount: "0",
    loan_annual_rate: "0.04",
    loan_term: "10",
    pv_sell_grid: "false",
    sell_price: "0.3",
    max_sell_ratio: "50",
    investment_mode: "pv_only",
    existing_pv_capacity_kw: "0",
    existing_storage_capacity_kwh: "3300",
    existing_storage_power_kw: "1632",
    new_pv_min_capacity_kw: "0",
    new_storage_min_capacity_kwh: "0",
    initial_soc: "0.5",
    soc_min: "0.05",
    soc_max: "0.95",
    allow_grid_charge: "true",
    allow_no_investment: "true",
    load_unit: "kW",
};

const priceData = [[0.4, 0.4, 0.4]];
const loadData = [[1284.71, 919.73]];

test("V2 请求包含投资模式与已有设备字段", () => {
    const payload = buildSizingPayload(formData, loadData, priceData, "V2.0");
    assert.equal(payload.investment_mode, "pv_only");
    assert.equal(payload.existing_storage_capacity_kwh, 3300);
    assert.equal(payload.existing_storage_power_kw, 1632);
    assert.equal(payload.load_unit, "kW");
    assert.equal(payload.allow_grid_charge, true);
    assert.equal(payload.CE_ess, 0.9);
    assert.equal(payload.location, "广东省广州市番禺区");
    assert.deepEqual(payload.loadData, loadData);
    assert.deepEqual(payload.priceData, [0.4, 0.4, 0.4]);
});

test("V1 请求不包含 V2 新字段", () => {
    const payload = buildSizingPayload(formData, loadData, priceData, "V1.0");
    assert.equal(payload.investment_mode, undefined);
    assert.equal(payload.existing_storage_capacity_kwh, undefined);
    assert.equal(payload.load_unit, undefined);
});

test("V2 结果归一化后旧字段指向新增容量", () => {
    const result = normalizeSizingResult({
        success: true,
        api_version: "V2.0",
        investment_recommended: true,
        investment_mode: "pv_only",
        new_pv_capacity_kw: 920,
        new_storage_capacity_kwh: 0,
        new_storage_power_kw: 0,
        existing_storage_capacity_kwh: 3300,
        existing_storage_power_kw: 1632,
        total_pv_capacity_kw: 920,
        total_storage_capacity_kwh: 3300,
        annual_net_cashflow: 336812.45,
        new_project_investment: 3044000,
        demand_change_percent: -17.7692,
        project_daily_operation_cost: 7589.56,
        grid_purchase: [1, 2],
        storage_charge: [3, 4],
        storage_discharge: [5, 6],
    });
    assert.equal(result.PV_cap_kw, 920);
    assert.equal(result.ESS_cap_kwh, 0);
    assert.equal(result.P_max_charge_kw, 0);
    assert.equal(result.annual_savings, 336812.45);
    assert.equal(result.investment_cost, 3044000);
    assert.equal(result.daily_peak, -17.7692);
    assert.equal(result.daily_operation_cost, 7589.56);
    assert.deepEqual(result.operating_status, [1, 2]);
    assert.deepEqual(result.pch_data, [3, 4]);
    assert.deepEqual(result.pdis_data, [5, 6]);
});

test("V1 结果归一化补齐 V2 默认字段", () => {
    const result = normalizeSizingResult({
        success: true,
        PV_cap_kw: 100,
        ESS_cap_kwh: 200,
        P_max_charge_kw: 50,
        annual_savings: 10000,
        investment_cost: 100000,
        daily_peak: -10,
        daily_operation_cost: 500,
        pv_data: [1],
        pch_data: [2],
        pdis_data: [3],
        operating_status: [4],
    });
    assert.equal(result.api_version, "V1.0");
    assert.equal(result.investment_recommended, true);
    assert.equal(result.new_pv_capacity_kw, 100);
    assert.equal(result.new_storage_capacity_kwh, 200);
    assert.equal(result.total_pv_capacity_kw, 100);
    assert.equal(result.total_storage_capacity_kwh, 200);
    assert.equal(result.demand_change_percent, -10);
});

test("版本路径拼接正确", () => {
    assert.equal(sizingPath("V1.0"), "/PV_Battery_Sizing/V1.0");
    assert.equal(sizingPath("V2.0"), "/PV_Battery_Sizing/V2.0");
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code && node --test tests/lightSizing.test.js
```

Expected: FAIL，报错 `Cannot find module '../services/lightSizing'`。

- [ ] **Step 3: 实现 lightSizing 模块**

创建 `services/lightSizing.js`：

```js
/**
 * 光储定容 V1.0 / V2.0 请求构造与结果归一化。
 * 本文件只做纯数据转换，不发起网络请求，便于单元测试。
 */
const DEFAULT_BASE_URL = "http://125.88.36.152:55555";
const DEFAULT_TIMEOUT_MS = 300000;

function sizingApiVersion() {
    const value = String(process.env.SIZING_API_VERSION || "V1.0").toUpperCase();
    return value === "V2.0" ? "V2.0" : "V1.0";
}

function sizingBaseUrl() {
    return process.env.SIZING_API_BASE || DEFAULT_BASE_URL;
}

function sizingTimeoutMs() {
    const value = Number(process.env.SIZING_TIMEOUT_MS);
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_TIMEOUT_MS;
}

function sizingPath(version) {
    return `/PV_Battery_Sizing/${version}`;
}

function toNumber(value, fallback = 0) {
    if (value === null || value === undefined || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function toBoolean(value, fallback = false) {
    if (value === undefined || value === null || value === "") return fallback;
    return value === true || value === "true" || value === 1 || value === "1";
}

function normalizeLocation(location) {
    if (Array.isArray(location)) {
        return location.filter(Boolean).join("");
    }
    return String(location || "").replace(/,/g, "");
}

function normalizeLoadData(loadData) {
    if (!Array.isArray(loadData) || loadData.length === 0) return [];
    return Array.isArray(loadData[0]) ? loadData : [loadData];
}

function optionalNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    return toNumber(value);
}

function buildSizingPayload(
    formData,
    loadData,
    priceData,
    version = sizingApiVersion()
) {
    const isV2 = version === "V2.0";
    const payload = {
        storage_cost: toNumber(formData.storage_cost),
        pv_cost: toNumber(formData.pv_cost),
        time_granularity: toNumber(formData.time_granularity, 24),
        location: normalizeLocation(formData.location),
        demand_price: toNumber(formData.demand_price),
        pv_depreciation_years: toNumber(formData.pv_depreciation_years, 20),
        pv_max_capacity: optionalNumber(formData.pv_max_capacity),
        storage_depreciation_years: toNumber(
            formData.storage_depreciation_years,
            7
        ),
        storage_max_cycles: toNumber(formData.storage_max_cycles, 8000),
        storage_max_capacity: optionalNumber(formData.storage_max_capacity),
        storage_power_capacity_ratio: toNumber(
            formData.storage_power_capacity_ratio,
            0.5
        ),
        CE_ess: toNumber(formData.CE_ess, 88) / 100,
        discount_rate: toNumber(formData.discount_rate, 0.08),
        tax_rate: toNumber(formData.tax_rate, 0.25),
        has_loan: toBoolean(formData.has_loan),
        loan_amount: toNumber(formData.loan_amount, 0.1),
        loan_annual_rate: toNumber(formData.loan_annual_rate, 0),
        loan_term: toNumber(formData.loan_term, 0),
        pv_sell_grid: toBoolean(formData.pv_sell_grid),
        sell_price: toNumber(formData.sell_price, 0),
        max_sell_ratio: toNumber(formData.max_sell_ratio, 50),
        priceData: priceData[0],
        loadData: isV2
            ? normalizeLoadData(loadData)
            : loadData.length < 6
              ? loadData[0]
              : loadData,
    };

    if (!isV2) return payload;

    return {
        ...payload,
        investment_mode: formData.investment_mode || "pv_storage",
        existing_pv_capacity_kw: toNumber(
            formData.existing_pv_capacity_kw,
            0
        ),
        existing_storage_capacity_kwh: toNumber(
            formData.existing_storage_capacity_kwh,
            0
        ),
        existing_storage_power_kw: toNumber(
            formData.existing_storage_power_kw,
            0
        ),
        new_pv_min_capacity_kw: toNumber(formData.new_pv_min_capacity_kw, 0),
        new_storage_min_capacity_kwh: toNumber(
            formData.new_storage_min_capacity_kwh,
            0
        ),
        initial_soc: toNumber(formData.initial_soc, 0.5),
        soc_min: toNumber(formData.soc_min, 0.05),
        soc_max: toNumber(formData.soc_max, 0.95),
        allow_grid_charge: toBoolean(formData.allow_grid_charge, true),
        allow_no_investment: toBoolean(formData.allow_no_investment, true),
        load_unit: formData.load_unit === "kW" ? "kW" : "MW",
    };
}

function firstDefined(...values) {
    return values.find(
        (value) => value !== undefined && value !== null && value !== ""
    );
}

function normalizeSizingResult(raw = {}) {
    const version = raw.api_version || sizingApiVersion();
    const numberOr = (value, fallback = 0) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : fallback;
    };

    const existingPv = numberOr(raw.existing_pv_capacity_kw, 0);
    const existingEss = numberOr(raw.existing_storage_capacity_kwh, 0);
    const existingPower = numberOr(raw.existing_storage_power_kw, 0);

    const newPv = numberOr(firstDefined(raw.new_pv_capacity_kw, raw.PV_cap_kw), 0);
    const newEss = numberOr(
        firstDefined(raw.new_storage_capacity_kwh, raw.ESS_cap_kwh),
        0
    );
    const newPower = numberOr(
        firstDefined(raw.new_storage_power_kw, raw.P_max_charge_kw),
        0
    );

    const totalPv = numberOr(
        firstDefined(raw.total_pv_capacity_kw, existingPv + newPv),
        existingPv + newPv
    );
    const totalEss = numberOr(
        firstDefined(raw.total_storage_capacity_kwh, existingEss + newEss),
        existingEss + newEss
    );
    const totalPower = numberOr(
        firstDefined(raw.total_storage_power_kw, existingPower + newPower),
        existingPower + newPower
    );

    const annualCashflow = numberOr(
        firstDefined(raw.annual_net_cashflow, raw.annual_savings),
        0
    );
    const newInvestment = numberOr(
        firstDefined(raw.new_project_investment, raw.investment_cost),
        0
    );
    const demandChangePercent = numberOr(
        firstDefined(raw.demand_change_percent, raw.daily_peak),
        0
    );
    const projectDailyCost = numberOr(
        firstDefined(raw.project_daily_operation_cost, raw.daily_operation_cost),
        0
    );

    return {
        ...raw,
        success: raw.success !== false,
        api_version: version,
        investment_mode: raw.investment_mode || "pv_storage",
        investment_recommended: raw.investment_recommended !== false,
        // V1.0 兼容字段
        PV_cap_kw: newPv,
        ESS_cap_kwh: newEss,
        P_max_charge_kw: newPower,
        daily_operation_cost: projectDailyCost,
        annual_savings: annualCashflow,
        investment_cost: newInvestment,
        daily_peak: demandChangePercent,
        // V2.0 规范字段
        existing_pv_capacity_kw: existingPv,
        existing_storage_capacity_kwh: existingEss,
        existing_storage_power_kw: existingPower,
        new_pv_capacity_kw: newPv,
        new_storage_capacity_kwh: newEss,
        new_storage_power_kw: newPower,
        total_pv_capacity_kw: totalPv,
        total_storage_capacity_kwh: totalEss,
        total_storage_power_kw: totalPower,
        annual_net_cashflow: annualCashflow,
        new_project_investment: newInvestment,
        demand_change_percent: demandChangePercent,
        project_daily_operation_cost: projectDailyCost,
        // 曲线别名，统一给前端 case_data 使用
        pv_data: firstDefined(raw.pv_data, raw.pv_generation_total, []),
        pch_data: firstDefined(raw.pch_data, raw.storage_charge, []),
        pdis_data: firstDefined(raw.pdis_data, raw.storage_discharge, []),
        operating_status: firstDefined(
            raw.operating_status,
            raw.grid_purchase,
            []
        ),
    };
}

module.exports = {
    sizingApiVersion,
    sizingBaseUrl,
    sizingTimeoutMs,
    sizingPath,
    buildSizingPayload,
    normalizeSizingResult,
};
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code && node --test tests/lightSizing.test.js
```

Expected: 5 个测试全部 PASS。

- [ ] **Step 5: 提交**

```bash
cd /Users/guansiyu/Desktop/backend-code
git add services/lightSizing.js tests/lightSizing.test.js
git commit -m "feat: add light sizing V2 payload builder and result normalizer"
```

---

## Task 2: 算法服务按环境变量切换 V1/V2

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/services/algorithm.js:205-278`

- [ ] **Step 1: 替换 `lightPredict` 方法**

在文件顶部 `const axios = require("axios");` 下方加入：

```js
const LightSizing = require("./lightSizing");
```

将整个 `static async lightPredict(...) { ... }` 方法替换为：

```js
    /* 光储定容 */
    static async lightPredict(formData, loadData, priceData) {
        const version = LightSizing.sizingApiVersion();
        const requestData = LightSizing.buildSizingPayload(
            formData,
            loadData,
            priceData,
            version
        );
        const loginfo = { ...requestData };
        loginfo.priceData = [];
        loginfo.loadData = [];
        console.log(`*光储定容算法(${version})请求参数 ->`, loginfo);

        const url = `${LightSizing.sizingBaseUrl()}${LightSizing.sizingPath(version)}`;
        try {
            const response = await axios.post(url, requestData, {
                headers: {
                    "Content-Type": "application/json",
                },
                timeout: LightSizing.sizingTimeoutMs(),
            });
            console.log(`*光储定容算法(${version})返回 ->`, response.data);
            return {
                ...response.data,
                api_version: response.data?.api_version || version,
            };
        } catch (error) {
            console.error("*调用光储定容算法接口失败:", error.message);
            if (error.response) {
                console.error("算法接口错误响应:", error.response.data);
            }
            throw error;
        }
    }
```

- [ ] **Step 2: 语法与引用检查**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code && node -e "require('./services/algorithm'); console.log('ok')"
```

Expected: 输出 `ok`。

- [ ] **Step 3: 提交**

```bash
cd /Users/guansiyu/Desktop/backend-code
git add services/algorithm.js
git commit -m "feat: switch light sizing algorithm by SIZING_API_VERSION"
```

---

## Task 3: 数据库扩列与模型写入

**Files:**
- Create: `/Users/guansiyu/Desktop/backend-code/scripts/migrations/2026-11-10-light-v2.sql`
- Modify: `/Users/guansiyu/Desktop/backend-code/models/Light.js:3-117`

- [ ] **Step 1: 新建迁移 SQL**

创建 `scripts/migrations/2026-11-10-light-v2.sql`：

```sql
-- 光储定容 V2.0 字段扩展
-- 在目标库执行一次；执行前先备份 light_records
ALTER TABLE light_records
    ADD COLUMN api_version VARCHAR(8) NULL COMMENT '算法版本 V1.0/V2.0',
    ADD COLUMN investment_mode VARCHAR(20) NULL COMMENT 'pv_storage/pv_only/storage_only',
    ADD COLUMN investment_recommended TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否建议新增投资',
    ADD COLUMN existing_pv_capacity_kw DECIMAL(14,2) NULL COMMENT '已有光伏容量 kW',
    ADD COLUMN existing_storage_capacity_kwh DECIMAL(14,2) NULL COMMENT '已有储能容量 kWh',
    ADD COLUMN existing_storage_power_kw DECIMAL(14,2) NULL COMMENT '已有储能功率 kW',
    ADD COLUMN new_pv_capacity_kw DECIMAL(14,2) NULL COMMENT '本次新增光伏容量 kW',
    ADD COLUMN new_storage_capacity_kwh DECIMAL(14,2) NULL COMMENT '本次新增储能容量 kWh',
    ADD COLUMN new_storage_power_kw DECIMAL(14,2) NULL COMMENT '本次新增储能功率 kW',
    ADD COLUMN total_pv_capacity_kw DECIMAL(14,2) NULL COMMENT '光伏总容量 kW',
    ADD COLUMN total_storage_capacity_kwh DECIMAL(14,2) NULL COMMENT '储能总容量 kWh',
    ADD COLUMN total_storage_power_kw DECIMAL(14,2) NULL COMMENT '储能总功率 kW',
    ADD COLUMN annual_net_cashflow DECIMAL(16,2) NULL COMMENT '年净现金流 元',
    ADD COLUMN new_project_investment DECIMAL(16,2) NULL COMMENT '本次新增项目投资 元',
    ADD COLUMN demand_change_percent DECIMAL(10,4) NULL COMMENT '需量变化百分比',
    ADD COLUMN ROI DECIMAL(10,6) NULL COMMENT '算法返回的投资回报率（小数）',
    ADD COLUMN simple_payback_years DECIMAL(10,4) NULL COMMENT '算法返回的简单回收期（年）',
    ADD COLUMN candidate_project JSON NULL COMMENT '不建议投资时的候选方案';
```

- [ ] **Step 2: 在测试库执行迁移并确认列存在**

Run（把 `<user>` / `<db>` 换成实际值）：

```bash
cd /Users/guansiyu/Desktop/backend-code
mysql -u <user> -p <db> < scripts/migrations/2026-11-10-light-v2.sql
mysql -u <user> -p <db> -e "SHOW COLUMNS FROM light_records LIKE 'investment_mode';"
```

Expected: 能查到 `investment_mode` 列。

- [ ] **Step 3: 重写 `Light.create`**

把 `models/Light.js` 的 `static async create(record) { ... }` 整体替换为：

```js
    static async create(record) {
        const {
            user_id,
            api_version,
            investment_mode,
            investment_recommended,
            /* 基础 */
            uploadFilePath,
            time_granularity,
            demand_price,
            location,
            /* 光伏 */
            pv_cost,
            pv_depreciation_years,
            pv_max_capacity,
            pv_sell_grid,
            sell_price,
            max_sell_ratio,
            /* 储能 */
            storage_cost,
            storage_depreciation_years,
            storage_max_cycles,
            storage_max_capacity,
            storage_power_capacity_ratio,
            CE_ess,
            /* 其他参数 */
            discount_rate,
            tax_rate,
            /* 贷款 */
            has_loan,
            loan_amount,
            loan_annual_rate,
            loan_term,
            /* V2 容量拆分 */
            existing_pv_capacity_kw,
            existing_storage_capacity_kwh,
            existing_storage_power_kw,
            new_pv_capacity_kw,
            new_storage_capacity_kwh,
            new_storage_power_kw,
            total_pv_capacity_kw,
            total_storage_capacity_kwh,
            total_storage_power_kw,
            /* V2 收益与诊断 */
            annual_net_cashflow,
            new_project_investment,
            demand_change_percent,
            ROI,
            simple_payback_years,
            candidate_project,
            /* 输出结果（V1 兼容列） */
            PV_cap_kw,
            ESS_cap_kwh,
            P_max_charge_kw,
            daily_operation_cost,
            annual_savings,
            investment_cost,
            daily_peak,
            case_data,
        } = record;

        const convertBoolean = (value) => {
            if (
                value === true ||
                value === "true" ||
                value === 1 ||
                value === "1"
            ) {
                return 1;
            }
            return 0;
        };

        const processJson = (data) => {
            if (data === undefined || data === null) {
                return null;
            }
            if (typeof data === "object") {
                return JSON.stringify(data);
            }
            return data;
        };

        const fields = [
            ["user_id", user_id],
            ["api_version", api_version],
            ["investment_mode", investment_mode],
            [
                "investment_recommended",
                convertBoolean(
                    investment_recommended === undefined
                        ? true
                        : investment_recommended
                ),
            ],
            ["upload_file_path", uploadFilePath],
            ["location", location],
            ["storage_cost", storage_cost],
            ["pv_cost", pv_cost],
            ["demand_price", demand_price],
            ["time_granularity", time_granularity],
            ["pv_depreciation_years", pv_depreciation_years],
            ["pv_max_capacity", pv_max_capacity],
            ["storage_depreciation_years", storage_depreciation_years],
            ["storage_max_cycles", storage_max_cycles],
            ["storage_max_capacity", storage_max_capacity],
            [
                "storage_power_capacity_ratio",
                storage_power_capacity_ratio,
            ],
            ["CE_ess", CE_ess],
            ["discount_rate", discount_rate],
            ["tax_rate", tax_rate],
            ["has_loan", convertBoolean(has_loan)],
            ["loan_amount", loan_amount],
            ["loan_annual_rate", loan_annual_rate],
            ["loan_term", loan_term],
            ["pv_sell_grid", convertBoolean(pv_sell_grid)],
            ["sell_price", sell_price],
            ["max_sell_ratio", max_sell_ratio],
            ["existing_pv_capacity_kw", existing_pv_capacity_kw],
            [
                "existing_storage_capacity_kwh",
                existing_storage_capacity_kwh,
            ],
            ["existing_storage_power_kw", existing_storage_power_kw],
            ["new_pv_capacity_kw", new_pv_capacity_kw],
            ["new_storage_capacity_kwh", new_storage_capacity_kwh],
            ["new_storage_power_kw", new_storage_power_kw],
            ["total_pv_capacity_kw", total_pv_capacity_kw],
            ["total_storage_capacity_kwh", total_storage_capacity_kwh],
            ["total_storage_power_kw", total_storage_power_kw],
            ["annual_net_cashflow", annual_net_cashflow],
            ["new_project_investment", new_project_investment],
            ["demand_change_percent", demand_change_percent],
            ["ROI", ROI],
            ["simple_payback_years", simple_payback_years],
            ["candidate_project", processJson(candidate_project)],
            ["pv_cap_kw", PV_cap_kw],
            ["ess_cap_kwh", ESS_cap_kwh],
            ["p_max_charge_kw", P_max_charge_kw],
            ["daily_operation_cost", daily_operation_cost],
            ["annual_savings", annual_savings],
            ["investment_cost", investment_cost],
            ["daily_peak", daily_peak],
            ["case_data", processJson(case_data)],
        ];

        const columns = fields.map(([column]) => column).join(", ");
        const placeholders = fields.map(() => "?").join(", ");
        const parameters = fields.map(([, value]) =>
            value === undefined ? null : value
        );

        const [result] = await pool.execute(
            `INSERT INTO light_records (${columns}, created_at) VALUES (${placeholders}, NOW())`,
            parameters
        );
        return result.insertId;
    }
```

- [ ] **Step 4: 语法检查**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code && node -e "require('./models/Light'); console.log('ok')"
```

Expected: 输出 `ok`。

- [ ] **Step 5: 提交**

```bash
cd /Users/guansiyu/Desktop/backend-code
git add models/Light.js scripts/migrations/2026-11-10-light-v2.sql
git commit -m "feat: persist light sizing V2 capacity and cashflow fields"
```

---

## Task 4: 控制器接入 V2 结果与失败分支

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/controllers/light.js:1-215`

- [ ] **Step 1: 顶部引入归一化模块**

在 `const Light = require("../models/Light");` 下方加入：

```js
const LightSizing = require("../services/lightSizing");
```

- [ ] **Step 2: 替换算法调用到落库返回的代码块**

把 `/* 五、调用算法服务进行预测 */` 到 `res.json({ ... })` 之间的代码替换为：

```js
            /* 五、调用算法服务进行预测 */
            let rawResult;
            try {
                rawResult = await AlgorithmService.lightPredict(
                    formData,
                    loadData.values,
                    priceData.values
                );
            } catch (algorithmError) {
                return res.status(500).json({
                    success: false,
                    error: "预测处理失败",
                    errorCode: "ALGORITHM_ERROR",
                    details: algorithmError.message,
                });
            }

            if (rawResult && rawResult.success === false) {
                return res.status(400).json({
                    success: false,
                    error: "测算失败",
                    errorCode: "ALGORITHM_REJECTED",
                    details: rawResult.message || "算法未返回有效结果",
                });
            }

            const resultData = LightSizing.normalizeSizingResult(rawResult);
            console.log("算法返回结果(归一化):", resultData);

            /* 六、组装并保存记录 */
            const record = {
                user_id: formData.user_id ? formData.user_id : null,
                uploadFilePath: mergedFilePath,
                ...formData,
                api_version: resultData.api_version,
                investment_mode: resultData.investment_mode,
                investment_recommended: resultData.investment_recommended
                    ? 1
                    : 0,
                existing_pv_capacity_kw: resultData.existing_pv_capacity_kw,
                existing_storage_capacity_kwh:
                    resultData.existing_storage_capacity_kwh,
                existing_storage_power_kw:
                    resultData.existing_storage_power_kw,
                pv_sell_grid:
                    formData.pv_sell_grid === "true" ||
                    formData.pv_sell_grid === true ||
                    formData.pv_sell_grid === 1
                        ? 1
                        : 0,
                has_loan:
                    formData.has_loan === "true" ||
                    formData.has_loan === true ||
                    formData.has_loan === 1
                        ? 1
                        : 0,
            };

            const recordId = await Light.create({
                ...record,
                ...resultData,
                case_data: {
                    pv_data: resultData.pv_data,
                    load_data:
                        resultData.load_data || loadData.values[0] || [],
                    operating_status: resultData.operating_status,
                    pch_data: resultData.pch_data,
                    pdis_data: resultData.pdis_data,
                    load_days: loadData.values.length,
                },
            });
            console.log("光储定容记录ID:", recordId);

            const excelInfo = {
                name: `上传的数据_${recordId}.xlsx`,
                size: Math.round(fs.statSync(mergedFilePath).size / 1024),
                uploadTime: new Date().toISOString().split("T")[0],
                url: `/api/light_history/${recordId}/download`,
                stats: {
                    days: loadData.values.length,
                    timeGranularity: 24,
                    dataPoints: loadData.values.length,
                    status: "已验证",
                },
                dateRange: [new Date().toISOString().split("T")[0]],
            };

            res.json({
                success: true,
                recordId,
                resultData: {
                    ...resultData,
                    load_days: loadData.values.length,
                },
                formData,
                excelInfo,
            });
```

- [ ] **Step 3: 语法检查**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code && node -e "require('./controllers/light'); console.log('ok')"
```

Expected: 输出 `ok`。

- [ ] **Step 4: 提交**

```bash
cd /Users/guansiyu/Desktop/backend-code
git add controllers/light.js
git commit -m "feat: handle light sizing V2 result and no-investment response"
```

---

## Task 5: 历史详情与结果 Excel 适配

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/controllers/light_history.js:78-168`
- Modify: `/Users/guansiyu/Desktop/backend-code/services/excel.js:366-395`

- [ ] **Step 1: 详情接口补充 V2 字段**

在 `getRecordDetail` 的解构中，`const { ... } = record;` 增加以下字段（放在 `uploadFilePath` 之后）：

```js
                api_version,
                investment_mode,
                investment_recommended,
                existing_pv_capacity_kw,
                existing_storage_capacity_kwh,
                existing_storage_power_kw,
                new_pv_capacity_kw,
                new_storage_capacity_kwh,
                new_storage_power_kw,
                total_pv_capacity_kw,
                total_storage_capacity_kwh,
                total_storage_power_kw,
                annual_net_cashflow,
                new_project_investment,
                demand_change_percent,
                ROI,
                simple_payback_years,
                candidate_project,
```

并在 `resultData` 对象中加入：

```js
                api_version,
                investment_mode,
                investment_recommended: investment_recommended !== 0,
                new_pv_capacity_kw,
                new_storage_capacity_kwh,
                new_storage_power_kw,
                existing_pv_capacity_kw,
                existing_storage_capacity_kwh,
                existing_storage_power_kw,
                total_pv_capacity_kw,
                total_storage_capacity_kwh,
                total_storage_power_kw,
                annual_net_cashflow,
                new_project_investment,
                demand_change_percent,
                ROI,
                simple_payback_years,
                candidate_project,
```

并在 `config` 对象中加入：

```js
                    investment_mode,
                    existing_pv_capacity_kw,
                    existing_storage_capacity_kwh,
                    existing_storage_power_kw,
                    new_pv_min_capacity_kw,
                    new_storage_min_capacity_kwh,
                    initial_soc,
                    soc_min,
                    soc_max,
                    allow_grid_charge,
                    allow_no_investment,
                    load_unit,
```

同时在该解构中补充这些字段名（与上面 config 新增字段一一对应）：

```js
                new_pv_min_capacity_kw,
                new_storage_min_capacity_kwh,
                initial_soc,
                soc_min,
                soc_max,
                allow_grid_charge,
                allow_no_investment,
                load_unit,
```

- [ ] **Step 2: 结果 Excel 使用 V2 口径**

把 `generateLightResultExcel` 中 `// 4. 配置方案数据` 到 `// 设置数据单元格样式` 之前替换为：

```js
        // 4. 配置方案数据（V2 优先，V1 记录自动降级）
        const newPv =
            record.new_pv_capacity_kw ?? record.pv_cap_kw ?? 0;
        const newEss =
            record.new_storage_capacity_kwh ?? record.ess_cap_kwh ?? 0;
        const newPower =
            record.new_storage_power_kw ?? record.p_max_charge_kw ?? 0;
        const annualCashflow =
            record.annual_net_cashflow ?? record.annual_savings ?? 0;
        const newInvestment =
            record.new_project_investment ?? record.investment_cost ?? 0;
        const demandChange =
            record.demand_change_percent ?? record.daily_peak ?? 0;

        worksheet.getCell("A4").value = newPv;
        worksheet.getCell("B4").value = newEss;
        worksheet.getCell("C4").value = newPower;
        worksheet.getCell("D4").value = newInvestment;
        worksheet.getCell("E4").value = annualCashflow
            ? (annualCashflow / 10000).toFixed(2)
            : 0;
        worksheet.getCell("F4").value =
            record.simple_payback_years ??
            calculatePaybackPeriod(annualCashflow, newInvestment);
        worksheet.getCell("G4").value =
            record.ROI != null
                ? Number(record.ROI) * 100
                : calculateROI(newInvestment, annualCashflow);
        worksheet.getCell("H4").value = getPeakDemandText(demandChange);

        if (record.investment_recommended === 0) {
            worksheet.getCell("A5").value =
                "当前条件下不建议新增投资，以上为候选方案参考";
            worksheet.getCell("A5").font = {
                bold: true,
                color: { argb: "FFC00000" },
            };
        }
```

- [ ] **Step 3: 语法检查并运行后端现有测试**

Run:

```bash
cd /Users/guansiyu/Desktop/backend-code
node -e "require('./controllers/light_history'); require('./services/excel'); console.log('ok')"
npm test
```

Expected: `ok`；`npm test` 现有测试通过。

- [ ] **Step 4: 提交**

```bash
cd /Users/guansiyu/Desktop/backend-code
git add controllers/light_history.js services/excel.js
git commit -m "feat: return and export light sizing V2 fields"
```

---

## Task 6: 前端结果指标工具与 Store 字段

**Files:**
- Create: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/utils/lightResult.test.js`
- Create: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/utils/lightResult.js`
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/store/light.js`

- [ ] **Step 1: 写失败测试**

创建 `src/pages/Light/utils/lightResult.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import {
    resolveSizingMetrics,
    getPeakDemandText,
    formatCurrency,
} from "./lightResult.js";

test("V2 结果优先使用新增容量与新口径收益", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: true,
        new_pv_capacity_kw: 920,
        new_storage_capacity_kwh: 0,
        new_storage_power_kw: 0,
        existing_storage_capacity_kwh: 3300,
        total_storage_capacity_kwh: 3300,
        annual_net_cashflow: 336812.45,
        new_project_investment: 3044000,
        demand_change_percent: -17.7692,
        ROI: 0.0865,
        simple_payback_years: 8.7421,
    });
    assert.equal(metrics.isRecommended, true);
    assert.equal(metrics.newPv, 920);
    assert.equal(metrics.existingEss, 3300);
    assert.equal(metrics.totalEss, 3300);
    assert.equal(metrics.annualNetCashflow, 336812.45);
    assert.equal(metrics.newInvestment, 3044000);
    assert.equal(metrics.demandChangePercent, -17.7692);
    assert.equal(metrics.roiPercent.toFixed(2), "8.65");
    assert.equal(metrics.paybackYears, 8.7421);
});

test("V1 结果回退到兼容字段", () => {
    const metrics = resolveSizingMetrics({
        PV_cap_kw: 100,
        ESS_cap_kwh: 200,
        P_max_charge_kw: 50,
        annual_savings: 10000,
        investment_cost: 100000,
        daily_peak: -10,
    });
    assert.equal(metrics.newPv, 100);
    assert.equal(metrics.newEss, 200);
    assert.equal(metrics.newPower, 50);
    assert.equal(metrics.totalPv, 100);
    assert.equal(metrics.annualNetCashflow, 10000);
    assert.equal(metrics.paybackYears, 10);
    assert.equal(metrics.roiPercent, 10);
});

test("不建议投资时 ROI 为 null 且展示候选方案", () => {
    const metrics = resolveSizingMetrics({
        investment_recommended: false,
        ROI: null,
        candidate_project: {
            new_pv_capacity_kw: 240,
            annual_net_cashflow: -18320,
        },
    });
    assert.equal(metrics.isRecommended, false);
    assert.equal(metrics.roiPercent, null);
    assert.equal(metrics.paybackYears, null);
    assert.equal(metrics.candidate.newPv, 240);
    assert.equal(metrics.candidate.annualNetCashflow, -18320);
});

test("需量与金额格式化", () => {
    assert.equal(getPeakDemandText(-17.7692), "降低 17.77%");
    assert.equal(getPeakDemandText(1.2), "维持原有水平");
    assert.equal(getPeakDemandText(5), "增加 5.00%");
    assert.equal(formatCurrency(336812.45), "33.68 万");
    assert.equal(formatCurrency(9999), "9999.00");
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd /Users/guansiyu/Desktop/frontend-code && node --test src/pages/Light/utils/lightResult.test.js
```

Expected: FAIL，报错 `Cannot find module ... lightResult.js`。

- [ ] **Step 3: 实现 `lightResult.js`**

创建 `src/pages/Light/utils/lightResult.js`：

```js
function toNumber(value, fallback = 0) {
    if (value === null || value === undefined || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function firstDefined(...values) {
    return values.find(
        (value) => value !== undefined && value !== null && value !== ""
    );
}

function toNullableNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

export function resolveSizingMetrics(resultData = {}) {
    const data = resultData || {};

    const newPv = toNumber(
        firstDefined(data.new_pv_capacity_kw, data.PV_cap_kw),
        0
    );
    const newEss = toNumber(
        firstDefined(data.new_storage_capacity_kwh, data.ESS_cap_kwh),
        0
    );
    const newPower = toNumber(
        firstDefined(data.new_storage_power_kw, data.P_max_charge_kw),
        0
    );

    const existingPv = toNumber(data.existing_pv_capacity_kw, 0);
    const existingEss = toNumber(data.existing_storage_capacity_kwh, 0);
    const existingPower = toNumber(data.existing_storage_power_kw, 0);

    const totalPv = toNumber(
        firstDefined(data.total_pv_capacity_kw, existingPv + newPv),
        existingPv + newPv
    );
    const totalEss = toNumber(
        firstDefined(data.total_storage_capacity_kwh, existingEss + newEss),
        existingEss + newEss
    );
    const totalPower = toNumber(
        firstDefined(data.total_storage_power_kw, existingPower + newPower),
        existingPower + newPower
    );

    const annualNetCashflow = toNumber(
        firstDefined(data.annual_net_cashflow, data.annual_savings),
        0
    );
    const newInvestment = toNumber(
        firstDefined(data.new_project_investment, data.investment_cost),
        0
    );
    const demandChangePercent = toNumber(
        firstDefined(data.demand_change_percent, data.daily_peak),
        0
    );

    let roiPercent = toNullableNumber(data.roi_percent);
    if (roiPercent === null) {
        const ratio = toNullableNumber(data.ROI);
        if (ratio !== null) {
            roiPercent = ratio * 100;
        } else if (newInvestment > 0) {
            roiPercent = (annualNetCashflow / newInvestment) * 100;
        }
    }

    let paybackYears = toNullableNumber(data.simple_payback_years);
    if (paybackYears === null && annualNetCashflow > 0) {
        paybackYears = newInvestment / annualNetCashflow;
    }

    const candidate = data.candidate_project || null;

    return {
        isRecommended:
            data.investment_recommended !== false &&
            data.investment_recommended !== 0,
        mode: data.investment_mode || "pv_storage",
        newPv,
        newEss,
        newPower,
        existingPv,
        existingEss,
        existingPower,
        totalPv,
        totalEss,
        totalPower,
        annualNetCashflow,
        newInvestment,
        demandChangePercent,
        roiPercent,
        paybackYears,
        candidate: candidate
            ? {
                  newPv: toNumber(candidate.new_pv_capacity_kw, 0),
                  newEss: toNumber(candidate.new_storage_capacity_kwh, 0),
                  annualNetCashflow: toNumber(
                      candidate.annual_net_cashflow,
                      0
                  ),
              }
            : null,
    };
}

export function formatNumber(value, fractionDigits = 2) {
    if (value === null || value === undefined || value === "") return "--";
    const num = Number(value);
    if (!Number.isFinite(num)) return "--";
    return num.toFixed(fractionDigits);
}

export function formatCurrency(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "--";
    if (num >= 10000) {
        return (num / 10000).toFixed(2) + " 万";
    }
    return num.toFixed(2);
}

export function getPeakDemandText(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || Math.abs(num) < 3) {
        return "维持原有水平";
    }
    if (num > 0) {
        return `增加 ${Math.abs(num).toFixed(2)}%`;
    }
    return `降低 ${Math.abs(num).toFixed(2)}%`;
}

export function getPeakDemandClass(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || Math.abs(num) < 3) return "peak-stable";
    return num > 0 ? "peak-increase" : "peak-decrease";
}

export function getPeakDemandIcon(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || Math.abs(num) < 3) return "bi bi-dash-circle";
    return num > 0 ? "bi bi-arrow-up-circle" : "bi bi-arrow-down-circle";
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
cd /Users/guansiyu/Desktop/frontend-code && node --test src/pages/Light/utils/lightResult.test.js
```

Expected: 4 个测试全部 PASS。

- [ ] **Step 5: Store 增加 V2 表单字段**

在 `src/store/light.js` 的 `formData` 中，`/* 贷款 */` 块之后追加：

```js
            /* 投资模式与已有设备 (V2.0) */
            investment_mode: "pv_storage",
            existing_pv_capacity_kw: 0,
            existing_storage_capacity_kwh: 0,
            existing_storage_power_kw: 0,

            /* 工程约束 (V2.0) */
            new_pv_min_capacity_kw: 0,
            new_storage_min_capacity_kwh: 0,
            initial_soc: 0.5,
            soc_min: 0.05,
            soc_max: 0.95,
            allow_grid_charge: true,
            allow_no_investment: true,
            load_unit: "MW",
```

将 `getters.isValid` 替换为：

```js
        isValid: (state) => {
            const f = state.formData;
            const base =
                Boolean(f.location) &&
                Number(f.storage_cost) > 0 &&
                Number(f.pv_cost) > 0 &&
                f.discount_rate !== "" &&
                Number(f.tax_rate) >= 0;
            if (!base) return false;
            if (f.investment_mode === "pv_only") {
                return Number(f.pv_max_capacity) > 0;
            }
            if (f.investment_mode === "storage_only") {
                return Number(f.storage_max_capacity) > 0;
            }
            return (
                Number(f.pv_max_capacity) > 0 &&
                Number(f.storage_max_capacity) > 0
            );
        },
```

在 `resetForm()` 的 `this.formData = { ... }` 中追加：

```js
                investment_mode: "pv_storage",
                existing_pv_capacity_kw: 0,
                existing_storage_capacity_kwh: 0,
                existing_storage_power_kw: 0,
                new_pv_min_capacity_kw: 0,
                new_storage_min_capacity_kwh: 0,
                initial_soc: 0.5,
                soc_min: 0.05,
                soc_max: 0.95,
                allow_grid_charge: true,
                allow_no_investment: true,
                load_unit: "MW",
```

将 `setCompleted` 中的 location 处理替换为：

```js
            if (normalizedData.formData) {
                const loc = normalizedData.formData.location;
                if (typeof loc === "string") {
                    try {
                        const parsed = JSON.parse(loc);
                        normalizedData.formData.location = Array.isArray(parsed)
                            ? parsed
                            : [loc];
                    } catch {
                        normalizedData.formData.location = loc
                            .split(",")
                            .map((item) => item.trim())
                            .filter(Boolean);
                    }
                }
            }
```

- [ ] **Step 6: 构建验证**

Run:

```bash
cd /Users/guansiyu/Desktop/frontend-code && npm run build
```

Expected: 构建成功，无语法错误。

- [ ] **Step 7: 提交**

```bash
cd /Users/guansiyu/Desktop/frontend-code
git add src/pages/Light/utils/lightResult.js src/pages/Light/utils/lightResult.test.js src/store/light.js
git commit -m "feat: add light sizing V2 form state and result metrics"
```

---

## Task 7: 配置表单增加投资模式、已有设备与工程约束

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/ConfigSection/ConfigForm.vue`

- [ ] **Step 1: 在“基础配置”之前插入投资模式卡片**

在 `<div class="config-form ...">` 内、`<!-- 基础配置模块 -->` 之前插入：

```html
        <!-- 投资模式 -->
        <div class="config-section">
            <div class="section-header">
                <h5 class="section-title">
                    <i class="bi bi-diagram-3 me-2"></i>投资模式
                    <span class="badge bg-primary ms-2">必填</span>
                </h5>
            </div>
            <div class="section-content">
                <div class="row">
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold">本次投资范围</label>
                            <select
                                v-model="form.investment_mode"
                                class="form-select"
                            >
                                <option value="pv_storage">光储都投</option>
                                <option value="pv_only">只投光伏</option>
                                <option value="storage_only">只投储能</option>
                            </select>
                            <div class="form-text text-muted small">
                                仅控制本次新增设备，已有光储仍参与运行优化
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >负荷数据单位</label
                            >
                            <select
                                v-model="form.load_unit"
                                class="form-select"
                            >
                                <option value="MW">兆瓦（MW）</option>
                                <option value="kW">千瓦（kW）</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 已有设备 -->
        <div class="config-section">
            <div class="section-header">
                <h5 class="section-title">
                    <i class="bi bi-hdd-stack me-2"></i>已有设备
                    <span class="badge bg-secondary ms-2">选填</span>
                </h5>
            </div>
            <div class="section-content">
                <div class="row">
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >已有光伏容量 (kWp)</label
                            >
                            <input
                                type="number"
                                v-model.number="form.existing_pv_capacity_kw"
                                class="form-control"
                                placeholder="没有则填 0"
                                min="0"
                                step="any"
                            />
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >已有储能容量 (kWh)</label
                            >
                            <input
                                type="number"
                                v-model.number="
                                    form.existing_storage_capacity_kwh
                                "
                                class="form-control"
                                placeholder="没有则填 0"
                                min="0"
                                step="any"
                            />
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >已有储能额定功率 (kW)</label
                            >
                            <input
                                type="number"
                                v-model.number="form.existing_storage_power_kw"
                                class="form-control"
                                placeholder="容量为 0 时此处必须为 0"
                                min="0"
                                step="any"
                                :disabled="!form.existing_storage_capacity_kwh"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
```

- [ ] **Step 2: 修改光伏/储能装机上限文案并加条件显示**

把光伏“光伏装机上限 (kWp)”的 label 改为“本次新增光伏上限 (kWp)”，并给该 `col-md-6` 增加 `v-if="form.investment_mode !== 'storage_only'"`。

把储能“储能装机容量上限 (kWh)”的 label 改为“本次新增储能上限 (kWh)”，并给该 `col-md-6` 增加 `v-if="form.investment_mode !== 'pv_only'"`。

- [ ] **Step 3: 在“其他配置”之前插入工程约束卡片**

```html
        <!-- 工程约束 -->
        <div class="config-section">
            <div class="section-header">
                <h5 class="section-title">
                    <i class="bi bi-sliders2 me-2"></i>工程约束
                    <span class="badge bg-secondary ms-2">选填</span>
                </h5>
            </div>
            <div class="section-content">
                <div class="row">
                    <div
                        v-if="form.investment_mode !== 'storage_only'"
                        class="col-md-6"
                    >
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >最小新增光伏单元 (kWp)</label
                            >
                            <input
                                type="number"
                                v-model.number="form.new_pv_min_capacity_kw"
                                class="form-control"
                                placeholder="默认 0"
                                min="0"
                                step="any"
                            />
                        </div>
                    </div>
                    <div
                        v-if="form.investment_mode !== 'pv_only'"
                        class="col-md-6"
                    >
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >最小新增储能单元 (kWh)</label
                            >
                            <input
                                type="number"
                                v-model.number="
                                    form.new_storage_min_capacity_kwh
                                "
                                class="form-control"
                                placeholder="默认 0"
                                min="0"
                                step="any"
                            />
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-4">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >初始 SOC</label
                            >
                            <input
                                type="number"
                                v-model.number="form.initial_soc"
                                class="form-control"
                                min="0.05"
                                max="0.95"
                                step="0.01"
                            />
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >SOC 下限</label
                            >
                            <input
                                type="number"
                                v-model.number="form.soc_min"
                                class="form-control"
                                min="0"
                                max="1"
                                step="0.01"
                            />
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >SOC 上限</label
                            >
                            <input
                                type="number"
                                v-model.number="form.soc_max"
                                class="form-control"
                                min="0"
                                max="1"
                                step="0.01"
                            />
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >允许电网给储能充电</label
                            >
                            <select
                                v-model="form.allow_grid_charge"
                                class="form-select"
                            >
                                <option :value="true">是</option>
                                <option :value="false">否</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="mb-3">
                            <label class="form-label fw-bold optional"
                                >经济性不足时允许返回不投资</label
                            >
                            <select
                                v-model="form.allow_no_investment"
                                class="form-select"
                            >
                                <option :value="true">是</option>
                                <option :value="false">否</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>
```

- [ ] **Step 4: 在 script 中增加联动逻辑**

在 `onMounted` 之前加入：

```js
// 投资模式联动：把当前模式不投的设备上限归零，切回时恢复默认
watch(
    () => form.value.investment_mode,
    (mode) => {
        if (mode === "pv_only") {
            form.value.storage_max_capacity = 0;
            form.value.new_storage_min_capacity_kwh = 0;
        } else if (mode === "storage_only") {
            form.value.pv_max_capacity = 0;
            form.value.new_pv_min_capacity_kw = 0;
        } else {
            if (!form.value.pv_max_capacity) {
                form.value.pv_max_capacity = 9999;
            }
            if (!form.value.storage_max_capacity) {
                form.value.storage_max_capacity = 9999;
            }
        }
    }
);

// 已有储能容量为 0 时，功率必须为 0
watch(
    () => form.value.existing_storage_capacity_kwh,
    (capacity) => {
        if (!capacity) {
            form.value.existing_storage_power_kw = 0;
        }
    }
);
```

在 `onMounted` 的“其他配置”默认值之前补充：

```js
    /* ----- V2 投资模式 / 已有设备 ----- */
    if (form.value.investment_mode === undefined) {
        form.value.investment_mode = "pv_storage";
    }
    if (form.value.load_unit === undefined) {
        form.value.load_unit = "MW";
    }
    if (form.value.existing_pv_capacity_kw === undefined) {
        form.value.existing_pv_capacity_kw = 0;
    }
    if (form.value.existing_storage_capacity_kwh === undefined) {
        form.value.existing_storage_capacity_kwh = 0;
    }
    if (form.value.existing_storage_power_kw === undefined) {
        form.value.existing_storage_power_kw = 0;
    }
    if (form.value.initial_soc === undefined) form.value.initial_soc = 0.5;
    if (form.value.soc_min === undefined) form.value.soc_min = 0.05;
    if (form.value.soc_max === undefined) form.value.soc_max = 0.95;
    if (form.value.allow_grid_charge === undefined) {
        form.value.allow_grid_charge = true;
    }
    if (form.value.allow_no_investment === undefined) {
        form.value.allow_no_investment = true;
    }
```

- [ ] **Step 5: 构建验证并提交**

```bash
cd /Users/guansiyu/Desktop/frontend-code && npm run build
git add src/pages/Light/ConfigSection/ConfigForm.vue
git commit -m "feat: add light sizing V2 investment mode and existing capacity form"
```

Expected: 构建成功。

---

## Task 8: 结果区与历史详情统一 V2 展示

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/ResultSection/ResultSection.vue`
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/HistorySection/RecordDetail.vue`

- [ ] **Step 1: ResultSection 引入统一指标**

把 `script setup` 中的样式/辅助函数部分改为：

```js
import { computed, inject } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import Case from "./Case.vue";
import request from "@/utils/request";
import { useRouter } from "vue-router";
import {
    resolveSizingMetrics,
    formatCurrency,
    formatNumber,
    getPeakDemandClass,
    getPeakDemandIcon,
    getPeakDemandText,
} from "../utils/lightResult";

const user = inject("user");
const router = useRouter();

import { useLightStore } from "@/store/light";

const forecastStore = useLightStore();
const resultData = computed(() => forecastStore.responseData.resultData);
const responseData = computed(() => forecastStore.responseData);
const metrics = computed(() => resolveSizingMetrics(resultData.value));

const caseData = computed(() => ({
    pv_data: resultData.value.pv_data,
    load_data: resultData.value.load_data,
    operating_status: resultData.value.operating_status,
    pch_data: resultData.value.pch_data,
    pdis_data: resultData.value.pdis_data,
    load_days: resultData.value.load_days,
}));
```

删除原来的 `formatCurrency`、`calculatePaybackPeriod`、`calculateROI`、`getPeakDemandClass`、`getPeakDemandIcon`、`getPeakDemandText` 本地实现，保留 `tipType/tipIcon/tipMessage` 与 `downloadResultExcel`。

- [ ] **Step 2: 模板增加“不建议投资”提示**

在“优化配置方案”卡片内、提示语 `tip-container` 之后插入：

```html
            <div
                v-if="!metrics.isRecommended"
                class="no-investment-alert mb-4"
            >
                <i class="bi bi-exclamation-triangle-fill me-2"></i>
                <div>
                    <strong>当前条件下不建议新增投资</strong>
                    <div v-if="metrics.candidate" class="small mt-1">
                        候选方案：新增光伏
                        {{ formatNumber(metrics.candidate.newPv) }} kWp，年净现金流
                        {{ formatCurrency(metrics.candidate.annualNetCashflow) }}
                        元/年
                    </div>
                </div>
            </div>
```

- [ ] **Step 3: 替换容量与收益绑定**

光伏卡片：

```html
                        <div class="card-label">光伏容量</div>
                        <div class="card-value">
                            {{ formatNumber(metrics.newPv) }}
                            <span class="unit">kWp</span>
                        </div>
                        <div class="capacity-breakdown">
                            已有 {{ formatNumber(metrics.existingPv) }} / 总量
                            {{ formatNumber(metrics.totalPv) }} kWp
                        </div>
```

储能卡片两个数值替换为：

```html
                                    <div class="storage-value">
                                        {{ formatNumber(metrics.newEss) }}
                                        <span class="unit">kWh</span>
                                    </div>
                                    <div class="capacity-breakdown">
                                        已有
                                        {{ formatNumber(metrics.existingEss) }} /
                                        总量
                                        {{ formatNumber(metrics.totalEss) }}
                                    </div>
```

```html
                                    <div class="storage-value">
                                        {{ formatNumber(metrics.newPower) }}
                                        <span class="unit">kW</span>
                                    </div>
                                    <div class="capacity-breakdown">
                                        已有
                                        {{ formatNumber(metrics.existingPower) }}
                                        / 总量
                                        {{ formatNumber(metrics.totalPower) }}
                                    </div>
```

投资成本（同时把卡片标签“总投资成本”改为“本次新增投资”）：

```html
                        <div class="card-label">本次新增投资</div>
                        <div class="card-value">
                            {{ formatCurrency(metrics.newInvestment) }}
```

ROI 区四项替换为：

```html
                        <div class="roi-label">年净现金流</div>
                        <div class="roi-value">
                            {{ formatCurrency(metrics.annualNetCashflow) }}
                            <span class="unit">元/年</span>
                        </div>
```

```html
                        <div class="roi-value">
                            {{
                                metrics.paybackYears === null
                                    ? "N/A"
                                    : formatNumber(metrics.paybackYears, 1)
                            }}
                            <span class="unit">年</span>
                        </div>
```

```html
                        <div class="roi-value">
                            {{
                                metrics.roiPercent === null
                                    ? "N/A"
                                    : formatNumber(metrics.roiPercent)
                            }}<span class="unit">%</span>
                        </div>
```

```html
                        <div
                            class="roi-value"
                            :class="
                                getPeakDemandClass(
                                    metrics.demandChangePercent
                                )
                            "
                        >
                            <i
                                :class="
                                    getPeakDemandIcon(
                                        metrics.demandChangePercent
                                    )
                                "
                                class="me-2"
                            ></i>
                            {{
                                getPeakDemandText(
                                    metrics.demandChangePercent
                                )
                            }}
                        </div>
```

在 `<style scoped>` 末尾追加：

```scss
.no-investment-alert {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 14px 16px;
    border-radius: 8px;
    background: #fff7e6;
    border: 1px solid #ffd591;
    color: #7a4b00;

    i {
        color: #fa8c16;
        font-size: 18px;
        margin-top: 2px;
    }
}

.capacity-breakdown {
    margin-top: 6px;
    font-size: 12px;
    color: #6c757d;
}
```

- [ ] **Step 4: RecordDetail 复用同一套指标**

`script setup` 中把本地 `formatNumber/formatCurrency/calculatePaybackPeriod/calculateROI/getPeakDemand*` 删除，改为：

```js
import {
    resolveSizingMetrics,
    formatCurrency,
    formatNumber,
    getPeakDemandClass,
    getPeakDemandIcon,
    getPeakDemandText,
} from "../utils/lightResult";

const metrics = computed(() => resolveSizingMetrics(resultData.value));
```

把 `getRecord()` 中的 `resultData.value = { ... }` 替换为（必须透传 V2 字段，否则指标会退回旧口径）：

```js
            resultData.value = {
                id: response.data.id,
                api_version: response.data.api_version,
                investment_mode: response.data.investment_mode,
                investment_recommended: response.data.investment_recommended,
                existing_pv_capacity_kw:
                    Number(response.data.existing_pv_capacity_kw) || 0,
                existing_storage_capacity_kwh:
                    Number(response.data.existing_storage_capacity_kwh) || 0,
                existing_storage_power_kw:
                    Number(response.data.existing_storage_power_kw) || 0,
                new_pv_capacity_kw:
                    Number(response.data.new_pv_capacity_kw) || 0,
                new_storage_capacity_kwh:
                    Number(response.data.new_storage_capacity_kwh) || 0,
                new_storage_power_kw:
                    Number(response.data.new_storage_power_kw) || 0,
                total_pv_capacity_kw:
                    Number(response.data.total_pv_capacity_kw) || 0,
                total_storage_capacity_kwh:
                    Number(response.data.total_storage_capacity_kwh) || 0,
                total_storage_power_kw:
                    Number(response.data.total_storage_power_kw) || 0,
                annual_net_cashflow:
                    Number(response.data.annual_net_cashflow) || 0,
                new_project_investment:
                    Number(response.data.new_project_investment) || 0,
                demand_change_percent:
                    Number(response.data.demand_change_percent) || 0,
                candidate_project: response.data.candidate_project,
                ESS_cap_kwh: Number(response.data.ESS_cap_kwh) || 0,
                PV_cap_kw: Number(response.data.PV_cap_kw) || 0,
                P_max_charge_kw: Number(response.data.P_max_charge_kw) || 0,
                annual_savings: Number(response.data.annual_savings) || 0,
                daily_operation_cost:
                    Number(response.data.daily_operation_cost) || 0,
                investment_cost: Number(response.data.investment_cost) || 0,
                daily_peak: Number(response.data.daily_peak) || 0,
                ROI: response.data.ROI == null ? null : Number(response.data.ROI),
                simple_payback_years:
                    response.data.simple_payback_years == null
                        ? null
                        : Number(response.data.simple_payback_years),
                case_data: response.data.case_data,
            };
```

模板中替换以下各处（光伏容量、储能容量、储能功率、投资成本、ROI 四项、不建议投资提示）：

```html
                            {{ formatNumber(resultData.PV_cap_kw) }}
                            <span class="unit">kWp</span>
                        </div>
                        <div class="capacity-breakdown">
                            已有 {{ formatNumber(metrics.existingPv) }} / 总量
                            {{ formatNumber(metrics.totalPv) }} kWp
                        </div>
```

储能容量：

```html
                                            formatNumber(resultData.ESS_cap_kwh)
                                        }}
                                        <span class="unit">kWh</span>
                                    </div>
                                    <div class="capacity-breakdown">
                                        已有
                                        {{ formatNumber(metrics.existingEss) }} /
                                        总量
                                        {{ formatNumber(metrics.totalEss) }}
                                    </div>
```

储能功率：

```html
                                                resultData.P_max_charge_kw
                                            }}
                                            <span class="unit">kW</span>
                                        </div>
                                        <div class="capacity-breakdown">
                                            已有
                                            {{
                                                formatNumber(
                                                    metrics.existingPower
                                                )
                                            }}
                                            / 总量
                                            {{
                                                formatNumber(metrics.totalPower)
                                            }}
                                        </div>
```

投资成本（标签同步改为“本次新增投资”）：

```html
                        <div class="card-label">本次新增投资</div>
                        <div class="card-value">
                            {{ formatCurrency(metrics.newInvestment) }}
```

ROI 区：

```html
                            {{ formatCurrency(metrics.annualNetCashflow) }}
                            <span class="unit">元/年</span>
```

```html
                            {{
                                metrics.paybackYears === null
                                    ? "N/A"
                                    : formatNumber(metrics.paybackYears, 1)
                            }}
                            <span class="unit">年</span>
```

```html
                            {{
                                metrics.roiPercent === null
                                    ? "N/A"
                                    : formatNumber(metrics.roiPercent)
                            }}<span class="unit">%</span>
```

```html
                        <div
                            class="roi-value"
                            :class="
                                getPeakDemandClass(
                                    metrics.demandChangePercent
                                )
                            "
                        >
                            <i
                                :class="
                                    getPeakDemandIcon(
                                        metrics.demandChangePercent
                                    )
                                "
                                class="me-2"
                            ></i>
                            {{
                                getPeakDemandText(
                                    metrics.demandChangePercent
                                )
                            }}
                        </div>
```

在不建议投资时同样插入提示块（与 Task 8 Step 2 完全一致即可复制）：

```html
            <div
                v-if="!metrics.isRecommended"
                class="no-investment-alert mb-4"
            >
                <i class="bi bi-exclamation-triangle-fill me-2"></i>
                <div>
                    <strong>当前条件下不建议新增投资</strong>
                    <div v-if="metrics.candidate" class="small mt-1">
                        候选方案：新增光伏
                        {{ formatNumber(metrics.candidate.newPv) }} kWp，年净现金流
                        {{ formatCurrency(metrics.candidate.annualNetCashflow) }}
                        元/年
                    </div>
                </div>
            </div>
```

样式在 RecordDetail 的 `<style scoped>` 中新增：

```scss
.no-investment-alert {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 14px 16px;
    border-radius: 8px;
    background: #fff7e6;
    border: 1px solid #ffd591;
    color: #7a4b00;

    i {
        color: #fa8c16;
        font-size: 18px;
        margin-top: 2px;
    }
}

.capacity-breakdown {
    margin-top: 6px;
    font-size: 12px;
    color: #6c757d;
}
```

- [ ] **Step 5: 构建验证并提交**

```bash
cd /Users/guansiyu/Desktop/frontend-code && npm run build
git add src/pages/Light/ResultSection/ResultSection.vue src/pages/Light/HistorySection/RecordDetail.vue
git commit -m "feat: render light sizing V2 capacity breakdown and no-investment state"
```

Expected: 构建成功。

---

## Task 9: 完成页、历史参数与列表标记

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/ConfigSection/FinishView.vue`
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/HistorySection/ConfigDisplay.vue`
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/HistorySection/HistoryRecordsList.vue`

- [ ] **Step 1: FinishView 显示投资模式与已有设备**

在“基础配置”的 `config-content` 最后追加：

```html
                        <div class="config-item">
                            <span class="config-label">投资模式</span>
                            <span class="config-value">{{
                                investment_mode_text
                            }}</span>
                        </div>
```

在“基础配置”卡片之后、光伏配置卡片之前插入：

```html
                <!-- 已有设备 -->
                <div class="config-section">
                    <div class="section-header">
                        <i class="bi bi-hdd-stack me-2"></i>
                        <h6 class="section-title mb-0">已有设备</h6>
                    </div>
                    <div class="config-content">
                        <div class="config-item">
                            <span class="config-label">已有光伏容量</span>
                            <span class="config-value"
                                >{{ existing_pv_capacity_kw }} kWp</span
                            >
                        </div>
                        <div class="config-item">
                            <span class="config-label">已有储能容量</span>
                            <span class="config-value"
                                >{{ existing_storage_capacity_kwh }} kWh</span
                            >
                        </div>
                        <div class="config-item">
                            <span class="config-label">已有储能功率</span>
                            <span class="config-value"
                                >{{ existing_storage_power_kw }} kW</span
                            >
                        </div>
                    </div>
                </div>
```

在 script 的计算属性区域加入：

```js
const investment_mode = computed(
    () => formData.value.investment_mode || "pv_storage"
);
const investment_mode_text = computed(
    () =>
        ({
            pv_storage: "光储都投",
            pv_only: "只投光伏",
            storage_only: "只投储能",
        })[investment_mode.value] || "光储都投"
);
const existing_pv_capacity_kw = computed(
    () => formData.value.existing_pv_capacity_kw || 0
);
const existing_storage_capacity_kwh = computed(
    () => formData.value.existing_storage_capacity_kwh || 0
);
const existing_storage_power_kw = computed(
    () => formData.value.existing_storage_power_kw || 0
);
```

- [ ] **Step 2: ConfigDisplay 显示投资模式与已有设备**

在“基础配置”的 `config-list` 最后追加：

```html
                        <div class="config-item">
                            <span class="config-label">投资模式</span>
                            <span class="config-value">{{
                                investment_mode_text
                            }}</span>
                        </div>
```

在基础配置之后插入“已有设备”分类：

```html
                <div class="config-category">
                    <h6 class="category-title">
                        <i class="bi bi-hdd-stack me-2"></i>已有设备
                    </h6>
                    <div class="config-list">
                        <div class="config-item">
                            <span class="config-label">已有光伏容量</span>
                            <span class="config-value"
                                >{{ existing_pv_capacity_kw }} kWp</span
                            >
                        </div>
                        <div class="config-item">
                            <span class="config-label">已有储能容量</span>
                            <span class="config-value"
                                >{{ existing_storage_capacity_kwh }} kWh</span
                            >
                        </div>
                        <div class="config-item">
                            <span class="config-label">已有储能功率</span>
                            <span class="config-value"
                                >{{ existing_storage_power_kw }} kW</span
                            >
                        </div>
                    </div>
                </div>
```

在 script 中加入：

```js
const investment_mode = computed(
    () => config.value.investment_mode || "pv_storage"
);
const investment_mode_text = computed(
    () =>
        ({
            pv_storage: "光储都投",
            pv_only: "只投光伏",
            storage_only: "只投储能",
        })[investment_mode.value] || "光储都投"
);
const existing_pv_capacity_kw = computed(
    () => config.value.existing_pv_capacity_kw || 0
);
const existing_storage_capacity_kwh = computed(
    () => config.value.existing_storage_capacity_kwh || 0
);
const existing_storage_power_kw = computed(
    () => config.value.existing_storage_power_kw || 0
);
```

- [ ] **Step 3: 历史列表加投资模式与不建议投资标记**

把模板中的 `col-location` 块替换为：

```html
                <div class="col-location">
                    <div>{{ record.location }}</div>
                    <el-tag
                        v-if="record.investment_mode"
                        size="small"
                        type="info"
                        class="ms-1"
                    >
                        {{ modeLabel(record.investment_mode) }}
                    </el-tag>
                    <el-tag
                        v-if="record.investment_recommended === 0"
                        size="small"
                        type="warning"
                        class="ms-1"
                    >
                        不建议投资
                    </el-tag>
                </div>
```

在 script 中加入：

```js
function modeLabel(mode) {
    return (
        {
            pv_storage: "光储都投",
            pv_only: "只投光伏",
            storage_only: "只投储能",
        }[mode] || mode
    );
}
```

- [ ] **Step 4: 构建验证并提交**

```bash
cd /Users/guansiyu/Desktop/frontend-code && npm run build
git add src/pages/Light/ConfigSection/FinishView.vue src/pages/Light/HistorySection/ConfigDisplay.vue src/pages/Light/HistorySection/HistoryRecordsList.vue
git commit -m "feat: show light sizing V2 mode and existing capacity in history"
```

Expected: 构建成功。

---

## Task 10: 文件上传提示与无效事件修复

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/Light/ConfigSection/FileUpload.vue`

- [ ] **Step 1: 负荷单位提示改为动态**

把负荷文件提示中的：

```html
                            负荷单位为兆瓦（MW）
```

替换为：

```html
                            负荷单位为{{
                                form.load_unit === "kW" ? "千瓦（kW）" : "兆瓦（MW）"
                            }}
```

- [ ] **Step 2: 移除未定义的事件处理**

删除两处 `@click="downloadUploadExcel"`，以及对应的两个 `download-indicator` 区块：

```html
                            <!-- 添加下载指示器 -->
                            <div class="download-indicator">
                                <i class="bi bi-download"></i>
                            </div>
```

- [ ] **Step 3: 增加 form 引用并删除死代码**

在 `const forecastStore = useLightStore();` 下方加入：

```js
const form = computed(() => forecastStore.formData);
```

删除 `handleDurationChange` 整个函数（它调用了不存在的 `set_loadDuration`）。

- [ ] **Step 4: 构建验证并提交**

```bash
cd /Users/guansiyu/Desktop/frontend-code && npm run build
git add src/pages/Light/ConfigSection/FileUpload.vue
git commit -m "fix: show load unit hint and remove undefined upload handler"
```

Expected: 构建成功。

---

## Task 11: 配置环境变量与端到端验收

**Files:** 无代码改动，只改部署环境。

- [ ] **Step 1: 后端环境变量**

在 `/Users/guansiyu/Desktop/backend-code/.env` 中确认存在：

```bash
SIZING_API_VERSION=V2.0
SIZING_API_BASE=http://125.88.36.152:55555
SIZING_TIMEOUT_MS=300000
```

回滚时将 `SIZING_API_VERSION` 改为 `V1.0`，其余不变。

- [ ] **Step 2: 启动前后端**

```bash
cd /Users/guansiyu/Desktop/backend-code && npm run dev
cd /Users/guansiyu/Desktop/frontend-code && npm run dev
```

- [ ] **Step 3: 按验收清单逐项手工验证**

| 场景 | 操作 | 预期 |
|---|---|---|
| V2-01 | 默认光储都投，填完整参数并上传负荷/电价 | 结果正常，容量卡片显示新增/已有/总量 |
| V2-02 | 只投光伏 + 已有储能 3300kWh/1632kW | 新增储能为 0，总量储能 3300，图表含已有储能充放电 |
| V2-03 | 只投储能 + 已有光伏 500kWp | 新增光伏为 0，总量光伏 500 |
| V2-08 | 只投光伏且新增光伏上限填 0 | 前端按钮禁用，不应发起请求 |
| V2-10 | 设置明显不经济的参数（高成本、低电价） | 展示“不建议新增投资”，ROI 显示 N/A |
| 历史 | 打开新记录详情 | 显示 V2 模式、已有/新增/总量、不建议投资标记 |
| 旧记录 | 打开升级前记录 | 仍按 V1 字段正常展示，不报错 |
| 下载 | 新建结果页与历史详情下载结果 Excel | 汇总数值使用新口径，旧记录可正常导出 |
| V1 回归 | 将 `SIZING_API_VERSION` 改回 `V1.0` 重启后测算 | 结果与升级前一致 |

- [ ] **Step 4: 后端单测与前端单测复跑**

```bash
cd /Users/guansiyu/Desktop/backend-code && node --test tests/lightSizing.test.js
cd /Users/guansiyu/Desktop/frontend-code && node --test src/pages/Light/utils/lightResult.test.js
```

Expected: 全部 PASS。

---

## 本期不接入的 V2 可选能力

以下参数在文档中均为可选且有默认值，本期不暴露到前端、不落库，由算法侧使用默认值；后续需要时再按同一模式扩展：

- 资源定位：`latitude` / `longitude`、`pv_unit_profile`（后端仍通过 `location` 获取资源）
- 财务细化：`grid_connection_fixed`、`pv_curtailment_cost`、`pv_om_rate`、`storage_om_rate`、`annualization_factor`
- 调试：`debug_solver`
- 成本拆分明细：`baseline_*`、`incremental_annual_savings`、`annual_debt_service`、`annual_tax`（当前页面只展示年净现金流与投资额）

## 风险与回滚

1. **数据库扩列不可回滚**：先备份 `light_records`；如需回退，保留新增列即可，旧代码不会读取它们。
2. **算法版本回退**：只改 `SIZING_API_VERSION=V1.0` 并重启，前端新字段会通过 `normalizeSizingResult` 自动降级。
3. **历史数据兼容**：升级前记录 `api_version` 为 `NULL`，详情接口返回旧字段，前端 `resolveSizingMetrics` 会回退到 `PV_cap_kw` 等字段。
4. **不建议投资**：`success=true` 且 `investment_recommended=false` 是正常结论，前端只展示结论与候选方案，不展示 ROI 数值。
5. **单位口径**：默认 `load_unit=MW`，与现有负荷模板说明一致；若用户上传 kW 数据必须在表单切换单位。
