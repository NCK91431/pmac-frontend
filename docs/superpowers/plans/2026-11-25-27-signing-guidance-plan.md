# 27 年签约指导 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「辅助电力交易」下上线「27 年签约指导」模块：参数配置页（日前电价拉取 + 月度参数）与签约指导页（配置池 → 配置组 → 零售/成本/毛利三页签结果）。

**Architecture:** 后端只做事实聚合与落库（原始日价格、月度配置、客户月度用电聚合），所有测算规则放在前端纯函数引擎 `src/utils/signingGuidanceEngine.js`，由 Pinia store `src/store/signingGuidance.js` 统一编排数据流并驱动页面。页面全部使用 Element Plus 组件。

**Tech Stack:** Vue3 + Vite + Pinia + Element Plus + ECharts；Express + mysql2（`dateStrings: true`）。

**Spec:** `docs/superpowers/specs/2026-11-24-27-signing-guidance-design.md`（公式、常量、交互以此为准）
**原型:** `docs/27-signing-guidance-prototype.html`（布局与交互以此为准）

---

## 文件结构

**后端（`/Users/guansiyu/Desktop/backend-code`）**

| 文件 | 职责 |
|---|---|
| `models/MarketDailyPrice.js` | `market_daily_price` 读写：批量 upsert、已存日期、最新日期、按月覆盖 |
| `models/MarketMonthlyParam.js` | `market_monthly_param` 读写：按年查、批量 upsert |
| `services/marketDataService.js` | 第三方日前价拉取（按月分段、跳过已存）、用电月度聚合 |
| `routes/marketData.js` | `/api/market-data/*` 与 `/api/signing-guidance/*` |
| `app.js` | 挂载路由（L141 之后） |

**前端（`/Users/guansiyu/Desktop/frontend-code`）**

| 文件 | 职责 |
|---|---|
| `src/utils/signingGuidanceEngine.js` | 纯函数测算引擎（标准平价、竞价、封顶、峰谷、成本、毛利、外推） |
| `src/store/signingGuidance.js` | 数据流：客户、市场配置、周期、配置组、结果 getters |
| `src/pages/SigningGuidancePage/api.js` | 接口封装 |
| `src/pages/SigningGuidancePage/index.vue` | 页面骨架：工具栏 / 左列（配置池 + 配置组）/ 右列（结果） |
| `src/pages/SigningGuidancePage/components/CustomerPool.vue` | 配置池三态卡片、全选、分配到组 |
| `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue` | 配置组卡片：组内客户小卡、五个渐变面板、锁定/删除 |
| `src/pages/SigningGuidancePage/components/ResultPanel.vue` | 三个结果页签与 Hero / 明细表 |
| `src/pages/SigningGuidancePage/components/FixPricesDialog.vue` | 12 个月固定价 |
| `src/pages/SigningGuidancePage/components/CurveEditDialog.vue` | 24 点曲线编辑（合计校验） |
| `src/pages/MarketConfigPage/api.js` | 接口封装 |
| `src/pages/MarketConfigPage/index.vue` | 参数配置页：拉取状态 + 月度参数表 |
| `src/pages/MarketConfigPage/components/MonthlyParamRow.vue` | 单月参数行（3 个 el-input-number + 曲线入口） |
| `src/router/index.js` | `trading` 下新增三级菜单与两条路由 |

---

## Task 1: 后端日价格模型

**Files:**
- Create: `models/MarketDailyPrice.js`

- [ ] **Step 1: 写模型**

```js
const db = require("../config/db");

function parsePrices(raw) {
    if (!raw) return null;
    try {
        const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
        return Array.isArray(arr) && arr.length === 24 ? arr.map(Number) : null;
    } catch {
        return null;
    }
}

class MarketDailyPrice {
    static async existingDates(dates) {
        if (!dates.length) return [];
        const ph = dates.map(() => "?").join(",");
        const [rows] = await db.query(
            `SELECT price_date FROM market_daily_price WHERE price_date IN (${ph})`,
            dates
        );
        return rows.map((r) => r.price_date);
    }

    static async latestDate(year) {
        const [rows] = await db.query(
            `SELECT MAX(price_date) AS latest FROM market_daily_price WHERE YEAR(price_date) = ?`,
            [year]
        );
        return rows[0]?.latest || null;
    }

    static async countDays(year) {
        const [rows] = await db.query(
            `SELECT COUNT(*) AS total FROM market_daily_price WHERE YEAR(price_date) = ?`,
            [year]
        );
        return Number(rows[0]?.total || 0);
    }

    static async monthlyCoverage(year) {
        const [rows] = await db.query(
            `SELECT MONTH(price_date) AS month, COUNT(*) AS days
             FROM market_daily_price WHERE YEAR(price_date) = ?
             GROUP BY MONTH(price_date) ORDER BY month`,
            [year]
        );
        return rows.map((r) => ({ month: Number(r.month), days: Number(r.days) }));
    }

    static async monthlyAvg(year) {
        const [rows] = await db.query(
            `SELECT price_date, day_ahead_prices FROM market_daily_price WHERE YEAR(price_date) = ?`,
            [year]
        );
        const byMonth = new Map();
        for (const row of rows) {
            const prices = parsePrices(row.day_ahead_prices);
            if (!prices) continue;
            const month = Number(String(row.price_date).slice(5, 7));
            const acc = byMonth.get(month) || { hours: new Array(24).fill(0), days: 0 };
            prices.forEach((v, i) => (acc.hours[i] += v));
            acc.days += 1;
            byMonth.set(month, acc);
        }
        return [...byMonth.entries()].map(([month, acc]) => {
            const avg24 = acc.hours.map((v) => Number((v / acc.days).toFixed(2)));
            const avgPrice = Number(
                (avg24.reduce((s, v) => s + v, 0) / 24).toFixed(2)
            );
            return { month, days: acc.days, avg24, avg_price: avgPrice };
        });
    }

    static async listByYear(year) {
        const [rows] = await db.query(
            `SELECT price_date, day_ahead_prices, source FROM market_daily_price
             WHERE YEAR(price_date) = ? ORDER BY price_date`,
            [year]
        );
        return rows.map((r) => ({
            price_date: r.price_date,
            prices: parsePrices(r.day_ahead_prices) || [],
            source: r.source,
        }));
    }

    static async upsertMany(items, source = "third_party") {
        if (!items.length) return 0;
        const values = items.map((it) => [it.date, JSON.stringify(it.prices), source]);
        const [result] = await db.query(
            `INSERT INTO market_daily_price (price_date, day_ahead_prices, source)
             VALUES ? ON DUPLICATE KEY UPDATE day_ahead_prices = VALUES(day_ahead_prices), updated_at = NOW()`,
            [values]
        );
        return Number(result.affectedRows || 0);
    }
}

module.exports = MarketDailyPrice;
```

- [ ] **Step 2: 语法校验**

Run: `node -e "require('./models/MarketDailyPrice'); console.log('ok')"`（cwd=`backend-code`）
Expected: `ok`

---

## Task 2: 后端月度参数模型

**Files:**
- Create: `models/MarketMonthlyParam.js`

- [ ] **Step 1: 写模型**

```js
const db = require("../config/db");

function parseCurve(raw) {
    if (!raw) return null;
    try {
        const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
        return Array.isArray(arr) && arr.length === 24 ? arr.map(Number) : null;
    } catch {
        return null;
    }
}

function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
}

class MarketMonthlyParam {
    static async listByYear(year) {
        const [rows] = await db.query(
            `SELECT month, month_base_price, settle_price, month_weight, typical_curve
             FROM market_monthly_param WHERE year = ? ORDER BY month`,
            [year]
        );
        return rows.map((r) => ({
            month: Number(r.month),
            month_base_price: toNum(r.month_base_price),
            settle_price: toNum(r.settle_price),
            month_weight: toNum(r.month_weight),
            typical_curve: parseCurve(r.typical_curve),
        }));
    }

    static async upsertMany(year, list) {
        if (!list.length) return 0;
        const values = list.map((it) => [
            year,
            it.month,
            toNum(it.month_base_price),
            toNum(it.settle_price),
            toNum(it.month_weight),
            it.typical_curve ? JSON.stringify(it.typical_curve) : null,
        ]);
        const [result] = await db.query(
            `INSERT INTO market_monthly_param
               (year, month, month_base_price, settle_price, month_weight, typical_curve)
             VALUES ? ON DUPLICATE KEY UPDATE
               month_base_price = VALUES(month_base_price),
               settle_price = VALUES(settle_price),
               month_weight = VALUES(month_weight),
               typical_curve = VALUES(typical_curve),
               updated_at = NOW()`,
            [values]
        );
        return Number(result.affectedRows || 0);
    }
}

module.exports = MarketMonthlyParam;
```

- [ ] **Step 2: 语法校验**

Run: `node -e "require('./models/MarketMonthlyParam'); console.log('ok')"`（cwd=`backend-code`）
Expected: `ok`

---

## Task 3: 拉取服务与用电聚合

**Files:**
- Create: `services/marketDataService.js`

- [ ] **Step 1: 探测第三方价格量纲**

Run:
```bash
node -e "
const { fetchSettlementPrice } = require('./services/dailyStrategyService');
fetchSettlementPrice('2025-04-01', 2).then(v => console.log(JSON.stringify(v.slice(0,3))));
"
```
Expected: 打印 3 个 `{time:'00:00',value:...}`；记录 value 量级（若在 300~700 之间即为 元/MWh，直接入库；若在 0.3~0.7 之间则乘以 1000）。

- [ ] **Step 2: 写服务**

```js
const MarketDailyPrice = require("../models/MarketDailyPrice");
const { fetchSettlementPrice } = require("./dailyStrategyService");
const db = require("../config/db");

// 第三方每日返回 24 个 {time:'00:00', value}，按 00:00~23:00 排序成 24 点数组
function normalizeDataValues(dataValues) {
    if (!Array.isArray(dataValues) || !dataValues.length) return null;
    const map = new Map();
    for (const item of dataValues) {
        const key = String(item.time || "").slice(0, 5);
        const idx = Number(key.slice(0, 2));
        if (Number.isInteger(idx) && idx >= 0 && idx < 24) {
            map.set(idx, Number(item.value || 0));
        }
    }
    if (map.size !== 24) return null;
    return Array.from({ length: 24 }, (_, i) => map.get(i));
}

function eachDate(start, end) {
    const list = [];
    const cur = new Date(`${start}T00:00:00`);
    const last = new Date(`${end}T00:00:00`);
    while (cur <= last) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, "0");
        const d = String(cur.getDate()).padStart(2, "0");
        list.push(`${y}-${m}-${d}`);
        cur.setDate(cur.getDate() + 1);
    }
    return list;
}

// 可选日期范围拉取：只补缺失日期，单日失败不中断
async function pullRange(startDate, endDate) {
    const dates = eachDate(startDate, endDate);
    const existing = new Set(await MarketDailyPrice.existingDates(dates));
    const pending = dates.filter((d) => !existing.has(d));
    const fetched = [];
    const failed = [];

    for (const date of pending) {
        try {
            const dataValues = await fetchSettlementPrice(date, 2);
            const prices = normalizeDataValues(dataValues);
            if (!prices) {
                failed.push({ date, reason: "第三方无数据" });
                continue;
            }
            fetched.push({ date, prices });
        } catch (err) {
            failed.push({ date, reason: err.message });
        }
    }

    const inserted = await MarketDailyPrice.upsertMany(fetched);
    const year = Number(startDate.slice(0, 4));
    return {
        requested: dates.length,
        skipped: dates.length - pending.length,
        fetched: fetched.length,
        inserted,
        failed,
        latest_date: await MarketDailyPrice.latestDate(year),
    };
}

// 客户月度用电聚合：返回每月 24 点合计、天数、总电量
async function usageByMonth(year) {
    const [customers] = await db.query(
        `SELECT id, customer_code, customer_name, user_type FROM retail_customer ORDER BY id`
    );
    const [hourRows] = await db.query(
        `SELECT customer_id, MONTH(usage_date) AS month, hour_index, SUM(usage_mwh) AS q
         FROM retail_customer_usage_hourly WHERE YEAR(usage_date) = ?
         GROUP BY customer_id, MONTH(usage_date), hour_index`,
        [year]
    );
    const [dayRows] = await db.query(
        `SELECT customer_id, MONTH(usage_date) AS month, COUNT(DISTINCT usage_date) AS days
         FROM retail_customer_usage_hourly WHERE YEAR(usage_date) = ?
         GROUP BY customer_id, MONTH(usage_date)`,
        [year]
    );

    const daysMap = new Map();
    for (const r of dayRows) {
        daysMap.set(`${r.customer_id}-${r.month}`, Number(r.days));
    }
    const monthMap = new Map();
    for (const r of hourRows) {
        const key = `${r.customer_id}-${r.month}`;
        const acc = monthMap.get(key) || { hours: new Array(24).fill(0), q_mwh: 0 };
        const idx = Number(r.hour_index);
        if (idx >= 0 && idx < 24) {
            acc.hours[idx] = Number(Number(r.q || 0).toFixed(4));
            acc.q_mwh += Number(r.q || 0);
        }
        monthMap.set(key, acc);
    }

    return customers.map((c) => {
        const months = [];
        for (let m = 1; m <= 12; m += 1) {
            const acc = monthMap.get(`${c.id}-${m}`);
            const days = daysMap.get(`${c.id}-${m}`) || 0;
            months.push({
                month: m,
                days,
                q_mwh: Number((acc?.q_mwh || 0).toFixed(3)),
                hours: acc ? acc.hours.map((v) => Number(v.toFixed(4))) : new Array(24).fill(0),
            });
        }
        return {
            id: c.id,
            code: c.customer_code,
            name: c.customer_name,
            type: c.user_type || "other",
            months,
        };
    });
}

module.exports = { pullRange, usageByMonth, normalizeDataValues };
```

- [ ] **Step 3: 校验**

Run: `node -e "const s=require('./services/marketDataService'); console.log(typeof s.pullRange, typeof s.usageByMonth)"`
Expected: `function function`

---

## Task 4: 路由与挂载

**Files:**
- Create: `routes/marketData.js`
- Modify: `app.js:141`（在 `retail-customer` 挂载之后新增一行）

- [ ] **Step 1: 写路由**

```js
const express = require("express");
const router = express.Router();
const AuthController = require("../controllers/auth");
const MarketDailyPrice = require("../models/MarketDailyPrice");
const MarketMonthlyParam = require("../models/MarketMonthlyParam");
const { pullRange, usageByMonth } = require("../services/marketDataService");

router.use(AuthController.verifyToken);

const YEAR = () => new Date().getFullYear() - 1; // 基准年：2026

// 日前电价同步状态
router.get("/daily/status", async (req, res, next) => {
    try {
        const year = Number(req.query.year) || YEAR();
        res.json({
            success: true,
            data: {
                year,
                latest_date: await MarketDailyPrice.latestDate(year),
                total_days: await MarketDailyPrice.countDays(year),
            },
        });
    } catch (err) {
        next(err);
    }
});

// 按月覆盖（已存 / 应有天数）
router.get("/daily/coverage", async (req, res, next) => {
    try {
        const year = Number(req.query.year) || YEAR();
        const rows = await MarketDailyPrice.monthlyCoverage(year);
        const daysInMonth = (m) => new Date(year, m, 0).getDate();
        res.json({
            success: true,
            data: Array.from({ length: 12 }, (_, i) => {
                const month = i + 1;
                const hit = rows.find((r) => r.month === month);
                return {
                    month,
                    stored: hit ? hit.days : 0,
                    expected: daysInMonth(month),
                };
            }),
        });
    } catch (err) {
        next(err);
    }
});

// 拉取（只补缺失日期）
router.post("/daily/pull", async (req, res, next) => {
    try {
        const { start_date, end_date } = req.body || {};
        if (!start_date || !end_date) {
            return res.status(400).json({ success: false, message: "缺少 start_date / end_date" });
        }
        res.json({ success: true, data: await pullRange(start_date, end_date) });
    } catch (err) {
        next(err);
    }
});

// 月度配置 + 已存月均价（派生值现算，不落库）
router.get("/monthly/:year", async (req, res, next) => {
    try {
        const year = Number(req.params.year);
        const params = await MarketMonthlyParam.listByYear(year);
        const avgs = await MarketDailyPrice.monthlyAvg(year);
        res.json({
            success: true,
            data: params.map((p) => {
                const hit = avgs.find((a) => a.month === p.month);
                return {
                    ...p,
                    avg_price: hit ? hit.avg_price : null,
                    avg24: hit ? hit.avg24 : null,
                    days: hit ? hit.days : 0,
                };
            }),
        });
    } catch (err) {
        next(err);
    }
});

router.put("/monthly/:year", async (req, res, next) => {
    try {
        const year = Number(req.params.year);
        const list = Array.isArray(req.body?.months) ? req.body.months : [];
        const affected = await MarketMonthlyParam.upsertMany(year, list);
        res.json({ success: true, data: { affected } });
    } catch (err) {
        next(err);
    }
});

// 签约指导基础数据：客户月度用电 + 市场月度数据 + 配置
router.get("/signing-guidance/overview", async (req, res, next) => {
    try {
        const year = Number(req.query.year) || YEAR();
        const [customers, params, avgs] = await Promise.all([
            usageByMonth(year),
            MarketMonthlyParam.listByYear(year),
            MarketDailyPrice.monthlyAvg(year),
        ]);
        res.json({
            success: true,
            data: { year, customers, market: { monthly: params, daily: avgs } },
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
```

- [ ] **Step 2: 挂载**

在 `app.js` L141 后新增：

```js
app.use("/api/market-data", marketDataRouter); // 27年签约指导：市场数据与基础聚合
```

并在文件顶部路由引入区新增：

```js
const marketDataRouter = require("./routes/marketData");
```

- [ ] **Step 3: 启动并验证**

Run: `node app.js`（cwd=`backend-code`），另开终端：
```bash
curl -s "http://localhost:3001/api/market-data/daily/status?year=2026"
```
Expected: 401（未带 token）或 `{"success":true,...}`（带 token）。若为 404，检查挂载顺序是否在错误中间件之前。

---

## Task 5: 前端接口层

**Files:**
- Create: `src/pages/SigningGuidancePage/api.js`
- Create: `src/pages/MarketConfigPage/api.js`

- [ ] **Step 1: 写签约指导接口**

```js
import request from "@/utils/request";

export const getOverview = (year) =>
    request.get("/api/market-data/signing-guidance/overview", { params: { year } });
```

- [ ] **Step 2: 写参数配置接口**

```js
import request from "@/utils/request";

export const getDailyStatus = (year) =>
    request.get("/api/market-data/daily/status", { params: { year } });
export const getDailyCoverage = (year) =>
    request.get("/api/market-data/daily/coverage", { params: { year } });
export const pullDaily = (start_date, end_date) =>
    request.post("/api/market-data/daily/pull", { start_date, end_date });
export const getMonthlyParams = (year) =>
    request.get(`/api/market-data/monthly/${year}`);
export const saveMonthlyParams = (year, months) =>
    request.put(`/api/market-data/monthly/${year}`, { months });
```

- [ ] **Step 3: 校验**

Run: `npx eslint src/pages/SigningGuidancePage/api.js src/pages/MarketConfigPage/api.js`（若项目无 eslint 则跳过）
Expected: 无错误。

---

## Task 6: 测算引擎

**Files:**
- Create: `src/utils/signingGuidanceEngine.js`

引擎只做纯计算，不依赖 store 与 DOM。输入电量 MWh、电价 元/MWh，金额输出「元」，由页面换算万元。

- [ ] **Step 1: 写常量与工具**

```js
import Decimal from "decimal.js";

export const PEAK_HOURS = [10, 11, 12, 14, 15, 16, 17, 18, 19];
export const VALLEY_HOURS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const REGION_RATIOS = {
    gd: { peak: 1.7, valley: 0.38 },
    sz: { peak: 1.53, valley: 0.32 },
    szlv: { peak: 1.3553, valley: 0.2894 },
    ice: { peak: 1.65, valley: 0.25 },
};
export const FIX_MIN = 317;
export const FIX_MAX = 544;
export const YEAR_SPOT_AVG = 412.4733;
export const EXTRAPOLATE_FACTOR = 1.0;

const D = (v) => new Decimal(v || 0);
const sum = (arr) => arr.reduce((s, v) => s + (Number(v) || 0), 0);

export function normalizeCurve(curve) {
    const arr = Array.isArray(curve) && curve.length === 24 ? curve.map(Number) : new Array(24).fill(1);
    const total = sum(arr);
    if (!total) return new Array(24).fill(1);
    return arr.map((v) => Number(((v * 24) / total).toFixed(6)));
}

export function weightedPrice(curvePrice24, q24) {
    const qSum = sum(q24);
    if (!qSum) return 0;
    return Number(
        q24.reduce((s, q, i) => s + D(q).mul(D(curvePrice24[i] || 0)).toNumber(), 0) / qSum
    );
}

export function hourCurves(q24) {
    const qSum = sum(q24);
    if (!qSum) return { peak: 0, valley: 0, flat: 0, peakRatio: 0, valleyRatio: 0 };
    const pick = (hours) => hours.reduce((s, h) => s + (Number(q24[h]) || 0), 0);
    const peak = pick(PEAK_HOURS);
    const valley = pick(VALLEY_HOURS);
    const flat = qSum - peak - valley;
    return { peak, valley, flat };
}
```

- [ ] **Step 2: 写单月测算**

```js
export function calcStandard(cfg, ctx) {
    const { monthQ, q24, monthlyCurvePrice, dayAhead24, settlePrice, curve24 } = ctx;
    let price24;
    if (cfg.stdType === "year") {
        price24 = curve24.map((k) => Number(D(settlePrice).mul(D(k)).toNumber()));
    } else {
        price24 = curve24.map((k, h) =>
            Number(
                D(monthlyCurvePrice)
                    .mul(D(k))
                    .mul(cfg.stdMonRatio / 100)
                    .add(D(dayAhead24[h]).mul(cfg.stdSpotRatio / 100))
                    .toNumber()
            )
        );
    }
    return { price24, energyPrice: weightedPrice(price24, q24), monthQ };
}

export function calcBid(cfg, ctx) {
    const { q24, monthlyCurvePrice, dayAhead24, settlePrice, curve24 } = ctx;
    const coalAdj =
        Math.trunc((cfg.ceciSettle - cfg.ceciSign) / 100) * (cfg.coalOn ? cfg.coalUnit : 0);
    const monthIdx = ctx.month - 1;
    const fixBase =
        cfg.fixMode === "batch"
            ? D(cfg.fixPrice).mul(dayAhead24.reduce((s, v) => s + v, 0) / 24).div(YEAR_SPOT_AVG).toNumber()
            : cfg.fixPrices[monthIdx];
    const effFix = Math.min(FIX_MAX, Math.max(FIX_MIN, Number(D(fixBase).add(coalAdj).toNumber())));
    const price24 = curve24.map((k, h) =>
        Number(
            D(cfg.fixRatio / 100).mul(effFix).mul(k)
                .add(D(cfg.bidMonRatio / 100).mul(monthlyCurvePrice).mul(k))
                .add(D(cfg.spotRatio / 100).mul(dayAhead24[h]))
                .toNumber()
        )
    );
    return { price24, energyPrice: weightedPrice(price24, q24), effFix, coalAdj };
}

export function calcCapZone(stdPrice, bidPrice, monthQ, wholesale) {
    const cap = Number(D(stdPrice).mul(1.1).add(wholesale).toNumber());
    const refundPer = Math.max(bidPrice - cap, 0);
    return { cap, refundPer, refund: refundPer * monthQ };
}

export function calcPeakValley(cfg, q24, settlePrice) {
    if (!cfg.pvOn || cfg.pvType === "flat") return { peakAdj: 0, valleyAdj: 0, net: 0, unitNet: 0 };
    const target = REGION_RATIOS[cfg.pvRegion] || REGION_RATIOS.gd;
    const qSum = sum(q24);
    const { peak, valley } = hourCurves(q24);
    const flat = qSum - peak - valley;
    if (!flat) return { peakAdj: 0, valleyAdj: 0, net: 0, unitNet: 0 };
    const actualPeak = peak / flat;
    const actualValley = valley / flat;
    const peakAdj = peak * (target.peak - actualPeak) * settlePrice;
    const valleyAdj = valley * (target.valley - actualValley) * settlePrice;
    return { peakAdj, valleyAdj, net: peakAdj + valleyAdj, unitNet: (peakAdj + valleyAdj) / qSum };
}
```

- [ ] **Step 3: 写整月 / 整年 / 成本 / 毛利**

```js
export function calcMonth(group, ctx) {
    const { q24, monthQ, monthlyCurvePrice, dayAhead24, settlePrice, curve24, marketMonthly } = ctx;
    const cfg = group.config;
    const std = calcStandard(cfg, { ...ctx });
    const bid = calcBid(cfg, { ...ctx });
    const cap = calcCapZone(std.energyPrice, bid.energyPrice, monthQ, cfg.wholesale);
    const pv = calcPeakValley(cfg.pv, q24, settlePrice);
    const unit = {
        std: std.energyPrice + cfg.wholesale + cfg.spread + pv.unitNet,
        bid: bid.energyPrice + cfg.wholesale + cfg.spread - cap.refundPer + pv.unitNet,
    };
    const feeStd = monthQ * unit.std;
    const feeBid = monthQ * unit.bid;
    const plan = cfg.plan === "std" ? "std" : cfg.plan === "bid" ? "bid" : feeStd >= feeBid ? "std" : "bid";
    return {
        month: ctx.month,
        q: monthQ,
        stdPrice: unit.std,
        bidPrice: unit.bid,
        feeStd,
        feeBid,
        plan,
        fee: Math.max(feeStd, feeBid),
        refundPer: cap.refundPer,
        pv,
        extrapolated: Boolean(marketMonthly?.extrapolated),
    };
}
```

年度汇总、成本、毛利：

```js
export function calcYear(months) {
    const Q = months.reduce((s, m) => s + m.q, 0);
    if (!Q) return { q: 0, stdPrice: 0, bidPrice: 0, income: 0, refund: 0, pvNet: 0, plan: "std" };
    const w = (key) => months.reduce((s, m) => s + m[key] * m.q, 0) / Q;
    const stdPrice = w("stdPrice");
    const bidPrice = w("bidPrice");
    const income = months.reduce((s, m) => s + m.fee, 0);
    const refund = months.reduce((s, m) => s + m.refundPer * m.q, 0);
    const pvNet = months.reduce((s, m) => s + m.pv.net, 0);
    return { q: Q, stdPrice, bidPrice, income, refund, pvNet, plan: "follow" };
}

export function calcCost(group, customerMonths, market) {
    const cfg = group.config.cost;
    const totalQ = sum(customerMonths.map((m) => m.q_mwh));
    const annualQ = totalQ * (cfg.covAnnual / 100);
    const bilQ = annualQ * (cfg.bilShare / 100);
    const centQ = annualQ * (1 - cfg.bilShare / 100);
    let cost = bilQ * cfg.priceBil + centQ * cfg.priceCent;
    customerMonths.forEach((cm) => {
        const mk = market.monthly.find((x) => x.month === cm.month) || {};
        const offCurve = normalizeCurve(mk.typical_curve || cm.hours.map(() => 1));
        const monthCentQ = cm.q_mwh * (cfg.covMonth / 100);
        cost += monthCentQ * (mk.month_base_price ?? 0);
        const bilMonth = (annualQ * ((mk.month_weight ?? 0) / 100)) * (cfg.bilShare / 100);
        const centMonth = (annualQ * ((mk.month_weight ?? 0) / 100)) * (1 - cfg.bilShare / 100);
        const da = mk.avg24 || new Array(24).fill(0);
        cm.hours.forEach((q, h) => {
            const contracted = bilMonth * offCurve[h] + centMonth * offCurve[h] + monthCentQ * offCurve[h];
            cost += (q - contracted) * (da[h] || 0);
        });
    });
    return { cost, totalQ, unitCost: totalQ ? cost / totalQ : 0 };
}

export function calcMargin(income, cost, q) {
    const gross = income - cost;
    return {
        gross,
        rate: income ? (gross / income) * 100 : 0,
        unit: q ? gross / q : 0,
    };
}
```

- [ ] **Step 4: 自测**

Run:
```bash
node --input-type=module -e "
import { calcStandard, normalizeCurve, weightedPrice } from './src/utils/signingGuidanceEngine.js';
const q24 = new Array(24).fill(1000);
const ctx = { monthQ: 24000, q24, monthlyCurvePrice: 450, dayAhead24: new Array(24).fill(420), settlePrice: 430, curve24: normalizeCurve(new Array(24).fill(1)) };
const std = calcStandard({ stdType: 'month', stdMonRatio: 80, stdSpotRatio: 20 }, ctx);
console.log(std.energyPrice.toFixed(2));
"
```
Expected: `444.00`（450×0.8 + 420×0.2）

---

## Task 7: Pinia store

**Files:**
- Create: `src/store/signingGuidance.js`

- [ ] **Step 1: 写 store**

```js
import { defineStore } from "pinia";
import { getOverview } from "@/pages/SigningGuidancePage/api";
import { calcMonth, calcYear, calcCost, calcMargin, normalizeCurve } from "@/utils/signingGuidanceEngine";

let seq = 0;

export function createDefaultGroupConfig() {
    return {
        std: { type: "month", monRatio: 80, spotRatio: 20, settle: 0 },
        bid: {
            fixRatio: 50, spotRatio: 20, bidMonRatio: 30,
            fixPrice: 480, fixMode: "monthly",
            fixPrices: new Array(12).fill(480),
            coalOn: false, ceciSign: 1000, ceciSettle: 950, coalUnit: 20,
            curveMode: "std", customCurve: new Array(24).fill(1),
        },
        pv: { on: true, type: "peakvalley", region: "gd" },
        cost: { covAnnual: 60, covMonth: 20, bilShare: 40, priceBil: 411, priceCent: 436, bilCurve: "tiao" },
        adjust: { qtyScale: 100, spread: 0, wholesale: 0 },
        plan: "follow",
    };
}

export const useSigningGuidanceStore = defineStore("signingGuidance", {
    state: () => ({
        year: 2026,
        period: { mode: "year", month: 10 },
        loading: false,
        loaded: false,
        customers: [],
        market: { monthly: [], daily: [] },
        groups: [],
        selection: [],
    }),
    getters: {
        customerGroupMap: (state) => {
            const map = {};
            state.groups.forEach((g) => g.members.forEach((id) => (map[id] = g.id)));
            return map;
        },
        activeGroups: (state) => state.groups.filter((g) => g.status === "locked"),
        summary(state) {
            const mapped = Object.keys(this.customerGroupMap).length;
            return {
                total: state.customers.length,
                mapped,
                unmapped: state.customers.length - mapped,
                draft: state.groups.filter((g) => g.status === "draft").length,
                locked: state.groups.filter((g) => g.status === "locked").length,
            };
        },
    },
    actions: {
        async loadBase(force = false) {
            if (this.loaded && !force) return;
            this.loading = true;
            try {
                const res = await getOverview(this.year);
                const data = res.data?.data || {};
                this.customers = data.customers || [];
                this.market = data.market || { monthly: [], daily: [] };
                this.loaded = true;
            } finally {
                this.loading = false;
            }
        },
        createGroup(memberIds) {
            const taken = new Set(Object.keys(this.customerGroupMap));
            const members = memberIds.filter((id) => !taken.has(id));
            if (!members.length) return null;
            seq += 1;
            const group = {
                id: `g${Date.now()}_${seq}`,
                name: `配置组 ${this.groups.length + 1}`,
                members,
                status: "draft",
                config: createDefaultGroupConfig(),
            };
            this.groups.push(group);
            this.selection = [];
            return group.id;
        },
        assignMember(groupId, customerId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || group.status !== "draft") return false;
            if (this.customerGroupMap[customerId]) return false;
            group.members.push(customerId);
            return true;
        },
        releaseMember(groupId, customerId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || group.status !== "draft") return false;
            group.members = group.members.filter((id) => id !== customerId);
            return true;
        },
        lockGroup(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || !group.members.length) return false;
            group.status = "locked";
            return true;
        },
        unlockGroup(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (group) group.status = "draft";
        },
        deleteGroup(groupId) {
            this.groups = this.groups.filter((g) => g.id !== groupId);
        },
        toggleSelect(customerId) {
            if (this.customerGroupMap[customerId]) return;
            const idx = this.selection.indexOf(customerId);
            if (idx >= 0) this.selection.splice(idx, 1);
            else this.selection.push(customerId);
        },
        selectComplete() {
            this.selection = this.customers
                .filter((c) => !this.customerGroupMap[c.id] && this.isMonthComplete(c))
                .map((c) => c.id);
        },
        isMonthComplete(customer) {
            return customer.months.every((m) => m.month > 10 || m.days >= 20);
        },
        computeGroup(group) {
            const lockedMonths = this.period.mode === "year" ? Array.from({ length: 12 }, (_, i) => i + 1) : [this.period.month];
            const rows = [];
            group.members.forEach((id) => {
                const customer = this.customers.find((c) => c.id === id);
                if (!customer) return;
                lockedMonths.forEach((month) => {
                    const cm = customer.months[month - 1];
                    if (!cm || (!cm.q_mwh && !cm.days)) return;
                    const mk = this.market.monthly.find((m) => m.month === month) || {};
                    const da = this.market.daily.find((d) => d.month === month) || {};
                    const q24 = cm.hours.map((v) => v * (group.config.adjust.qtyScale / 100));
                    const ctx = {
                        month,
                        q24,
                        monthQ: cm.q_mwh * (group.config.adjust.qtyScale / 100),
                        monthlyCurvePrice: mk.month_base_price ?? 0,
                        settlePrice: group.config.std.type === "year" && group.config.std.settle ? group.config.std.settle : (mk.settle_price ?? 0),
                        dayAhead24: da.avg24 || new Array(24).fill(0),
                        curve24: normalizeCurve(group.config.bid.curveMode === "custom" ? group.config.bid.customCurve : mk.typical_curve),
                        marketMonthly: mk,
                    };
                    rows.push({ customerId: id, customerName: customer.name, ...calcMonth(group, ctx) });
                });
            });
            return { months: rows, year: calcYear(rows) };
        },
        computeCost(group) {
            const pairs = group.members
                .map((id) => {
                    const customer = this.customers.find((c) => c.id === id);
                    return customer
                        ? { months: customer.months.filter((m) => m.days > 0).map((m) => ({ ...m })) }
                        : null;
                })
                .filter(Boolean);
            return calcCost(group, pairs.flatMap((p) => p.months), this.market);
        },
    },
    persist: true,
});
```

> 说明：`computeGroup` 为函数式 action（每次调用重算），避免 getters 依赖链过深；页面用 `computed` 调用。

- [ ] **Step 2: 校验**

Run: `npx vite build`（Node 20）
Expected: 构建成功，无 `signingGuidance` 相关报错。

---

## Task 8: 参数配置页

**Files:**
- Create: `src/pages/MarketConfigPage/index.vue`
- Create: `src/pages/MarketConfigPage/components/MonthlyParamRow.vue`

- [ ] **Step 1: 页面结构**

布局：白卡片 + 浅蓝灰渐变背景（与售电用户管理一致）。三个区块：

1. **日前电价同步**：`el-date-picker` 类型 `daterange`（默认本月 1 日 ~ 今天）、`el-button type="primary"` 拉取、状态行展示「已存至 {latest_date} · 共 {total_days} 天」
2. **月度覆盖**：12 个 `el-tag`，`stored/expected` 满则 success、缺则 warning
3. **月度参数表**：`el-table` 12 行，列为 月份 / 月度基准价 / 结算均价 / 年分月权重 / 典型曲线（「编辑」按钮打开曲线弹窗）/ 已存天数 / 实际日均价（只读文本）

数值列全部用：

```vue
<el-input-number v-model="row.month_base_price" :min="0" :max="2000" :step="1"
  :precision="4" controls-position="right" size="small" style="width: 140px" />
```

- [ ] **Step 2: 保存与拉取**

- 「保存配置」调用 `saveMonthlyParams(2026, rows)`，成功后 `ElMessage.success`
- 拉取成功后刷新 status + coverage，失败项用 `ElMessage.warning(\`${failed.length} 天无数据\`)`
- 曲线弹窗：24 个 `el-input-number`（0~3，precision 4，合计条实时校验，≠24 时禁用保存）

- [ ] **Step 3: 浏览器验证**

打开 `/market-config`：拉取今天日期 → 状态行更新；修改 1 月基准价 → 保存 → 刷新后仍为新值。

---

## Task 9: 签约指导页骨架 + 配置池

**Files:**
- Create: `src/pages/SigningGuidancePage/index.vue`
- Create: `src/pages/SigningGuidancePage/components/CustomerPool.vue`

- [ ] **Step 1: 页面骨架**

左右各占一半，左列：工具栏（`el-radio-group` 全年/单月 + `el-select` 月份，全年时 disabled）→ 客户配置池 → 配置组列表；右列 sticky 结果区。页面 `onMounted` 调 `store.loadBase()`。

- [ ] **Step 2: 配置池卡片三态**

```vue
<div class="cust-card" :class="stateOf(c)" @click="handleClick(c)">
  <div class="cust-name">{{ c.name }}</div>
  <div class="cust-meta">{{ c.code }} · {{ typeLabel(c.type) }}</div>
  <div class="cust-q">{{ formatQ(c) }} MWh</div>
  <div class="cust-tag">未配置 / 配置组 N</div>
</div>
```

样式：未配置白底灰边；已选蓝边浅蓝底；已配置取组色（`groupColor(index)`，6 色循环）浅底 + 左边 4px 色条。

- [ ] **Step 3: 工具栏与分配**

- 全选完整客户（只勾未配置且 `isMonthComplete`）、清空、已选 N 家、`对所选客户进行配置（N）`（N=0 disabled，调用 `store.createGroup(selection)`）
- 未配置卡片右下 `el-dropdown`「分配到」→ 列出草稿组，点击 `store.assignMember`

- [ ] **Step 4: 验证**

勾选 2 家 → 建组 → 卡片变草稿组配色并显示「配置组 1 · 草稿」；点分配下拉把第 3 家加入同组。

---

## Task 10: 配置组卡片

**Files:**
- Create: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`
- Create: `src/pages/SigningGuidancePage/components/FixPricesDialog.vue`
- Create: `src/pages/SigningGuidancePage/components/CurveEditDialog.vue`

- [ ] **Step 1: 卡头与组内客户**

卡头：组色竖条 + `el-input v-model="group.name"`（锁定态 disabled）+ 状态 `el-tag` + 右侧 `删除组`（两步确认，锁定禁用）+ `锁定配置 / 解锁修改`。

组内客户：`el-tag closable`（草稿态可关闭 → `ElMessageBox.confirm` 后 `releaseMember`），锁定态不可关闭。

- [ ] **Step 2: 五个渐变面板**

顺序与原型一致：标准平价（蓝）→ 电量与价格调整（石板灰）→ 竞价配置（青）→ 过渡性峰谷调节（紫）→ 成本侧参数（琥珀）。每面板 `border-radius:12px` + 1px 同色边框 + 淡渐变背景 + 彩色标题。

- 标准平价：`el-radio-group`（月度/年度，占 50% 宽）+ 两个 `el-input-number` 各 25%；年度时替换为 `结算均价`；公式提示置于控件下方
- 电量与价格调整：三个 `el-input-number` 一行
- 竞价配置：两行四列（占比三项 + 煤电联动开关；固定价方式 / 12 个月编辑或批量价 / 曲线模式 / 自定义曲线入口）；开启煤电联动后追加 CECI 三字段一行
- 峰谷：三个 `el-select` 一行
- 成本参数：六字段三列两行

所有数值控件：`controls-position="right" size="small"`，`max-width: 200px`。锁定态整卡 `disabled`。

- [ ] **Step 3: 弹窗**

- `FixPricesDialog`：12 个 `el-input-number`（317~544，step 5）
- `CurveEditDialog`：24 个 `el-input-number`，底部合计校验

- [ ] **Step 4: 验证**

切换年度/月度、逐月/批量、煤电开关、峰谷开关，字段显隐正确；锁定后所有控件不可编辑；释放客户需确认。

---

## Task 11: 结果面板

**Files:**
- Create: `src/pages/SigningGuidancePage/components/ResultPanel.vue`

- [ ] **Step 1: 汇总提示与页签**

顶部提示：`已锁定 {locked} 组 / {mapped} 家；未配置 {unmapped} 家、草稿 {draft} 家未纳入`。无锁定组时显示 `el-empty`，不展示 0 值。

`el-tabs`：零售测算 / 成本测算 / 毛利测算。

- [ ] **Step 2: 三页签内容**

- **零售**：Hero 卡（选取锁定组中「取较高」后的年度收入、综合电价、折合元/kWh）、标准平价卡、竞价（封顶后）卡、峰谷调节条、逐月明细表（月份 / 电量 / 标平综合价 / 竞价综合价 / 封顶返还 / 取用 / 电费），合计行
- **成本**：年度覆盖率/月度覆盖率/双边占比入参回显、年度双边量 / 年度集中量 / 月度集中量 / 现货费用 / 总成本 / 综合购电单价
- **毛利**：收入 / 成本 / 毛利 / 毛利率 / 单位毛利 + 逐客户汇总表

金额统一 `(v / 10000).toFixed(2)` 万元，价格 `toFixed(1)`，比率 `toFixed(2)%`。

- [ ] **Step 3: 验证**

锁定一组后三页签均有数据；解锁后右侧回到空态。

---

## Task 12: 路由、菜单与整体验证

**Files:**
- Modify: `src/router/index.js:631-655`
- Modify: `src/router/index.js`（路由表：新增两条 `component: () => import(...)`）

- [ ] **Step 1: 菜单**

```js
{
    title: "27年签约指导",
    icon: "bi-calendar2-check",
    permission: "internal",
    children: [
        { title: "签约指导", route: "/signing-guidance" },
        { title: "参数配置", route: "/market-config" },
    ],
},
```

替换 L654 的占位注释。

- [ ] **Step 2: 路由**

```js
{
    path: "/signing-guidance",
    name: "SigningGuidance",
    component: () => import("@/pages/SigningGuidancePage/index.vue"),
    meta: { requiresAuth: true },
},
{
    path: "/market-config",
    name: "MarketConfig",
    component: () => import("@/pages/MarketConfigPage/index.vue"),
    meta: { requiresAuth: true },
},
```

- [ ] **Step 3: 构建**

Run: `npx vite build`（Node 20）
Expected: 构建成功。

- [ ] **Step 4: 浏览器验收**

1. 侧边栏出现「27年签约指导 → 签约指导 / 参数配置」
2. 参数配置页可拉取并显示「已存至 X 日」，月度参数可保存
3. 签约指导页可建组、分配、释放、锁定、删除；锁定后右侧三个页签有数据
4. 刷新页面后配置仍在（Pinia persist）
5. 控制台无报错

- [ ] **Step 5: 提交**

```bash
git add -A
git commit -m "feat: 27年签约指导模块（参数配置 + 签约指导测算）"
```

---

## 自检

- 覆盖 spec：两张表读写（T1/T2）、拉取跳过已存（T3）、配置接口（T4）、引擎公式（T6）、配置池与配置组（T9/T10）、三结果页签（T11）、菜单与路由（T12）
- 派生值不落库：月均价仅在 `monthlyAvg()` 现算返回，`market_monthly_param` 只写 4 个配置字段
- 控件规范：所有数值输入 `el-input-number`（T8/T10），枚举用 `el-radio-group` + `el-radio-button`
- 未决项沿用设计假设：11/12 月外推系数固定 1.0；第三方缺数时参数配置页提示失败天数，不新增手工导入
