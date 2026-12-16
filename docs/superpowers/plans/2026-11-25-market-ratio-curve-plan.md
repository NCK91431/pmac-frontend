# 27 年签约指导 · 市场比例曲线 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「27 年签约指导」下新增「市场曲线」子页：按年份导入整年 Excel，落库后按甲方原型展示日型曲线（5 类）、月度曲线（12 月）、逐日曲线（365 天）、月度用电占比（权威值）。

**Architecture:** 后端只做 Excel 校验与原始年度占比落库（一天一行、JSON 存 24 点），并连同 `auxiliary_date_info` 返回日期类型；全部聚合（逐日归一化、日型平均、月度平均、月占比、峰平谷）放在前端纯函数 `src/utils/marketCurveEngine.js`，由 Pinia `src/store/marketCurve.js` 编排，页面只负责展示。

**Tech Stack:** Vue3 + Vite + Pinia + Element Plus + ECharts；Express + mysql2 + node-xlsx。

**Spec:** `新需求文档/27年签约指导/27年签约指导-产品逻辑与计算关系说明.md`（F0-3、5.3）
**原型:** `新需求文档/27年签约指导/27年签约指导原型/curve.html` + `market-curve.js`
**样例数据:** `~/Desktop/26年市场用户分时比例曲线.xlsx`（365 天 × 24 点，全年合计 100）

---

## 1. 已核实的数据口径

上传 Excel 为长表：`日期 | 时刻(00-23) | 值`，共 8760 行。

- `值` = 该小时占**全年**市场用电量的比例，全年合计恰好 100。
- 月度合计与原型 `MKTW_AUTH` 完全一致（1 月 7.68、2 月 4.26 … 12 月 8.38）。
- 逐日归一化：`r[d][h] = share[d][h] ÷ Σh share[d] × 24`（合计 24、均值 1）。
- **月度曲线 = 当月每个日归一化曲线的算术平均**（对原型 `MKT_MONTH` 最大误差 0.0005，仅四舍五入差异；若改为「月原始值求和后归一化」误差会到 0.0038，不可用）。
- **日型曲线 = 同 `date_type` 每日归一化曲线的算术平均**（对原型 `MKT_DAYTYPE` 最大误差 0.0005；5 类为 工作日 / 周六 / 周日 / 法定节假日 / 调休节假日，直接取 `auxiliary_date_info`，2026 年已有 365 条）。
- 月度用电占比 = 当月原始 share 求和，保留 2 位，12 个月合计 100.00。
- 峰平谷：峰 = {10,11,14,15,16,17,18}，平 = {8,9,12,13,19,20,21,22,23}，其余为谷。

---

## 2. 数据库表（由用户手动创建）

```sql
CREATE TABLE IF NOT EXISTS market_ratio_curve (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    year SMALLINT UNSIGNED NOT NULL COMMENT '曲线年份',
    curve_date DATE NOT NULL COMMENT '日期',
    hourly_shares JSON NOT NULL COMMENT '24 点占全年市场用电量比例（非百分数），下标 0-23 对应 00:00-23:00，全年合计 100',
    source_file VARCHAR(255) NULL COMMENT '最近一次导入文件名',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_market_ratio_year_date (year, curve_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='市场用户分时比例曲线（按日原始年度占比）';
```

约定：

- 一天一行，原始值不落任何派生结果；月曲线、日型曲线、占比全部实时算。
- 同一年重复导入 = 事务内 `DELETE + 批量 INSERT` 全量覆盖。
- 闰年应导入 366 天；任何一天缺小时、重复小时都拒绝导入。

---

## 3. API

统一响应 `{ success: true, data }`，错误 `{ success: false, error, code, errors? }`。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/market-data/ratio/status?year=2026` | 已导入天数、应导入天数、全年合计、首末日、导入时间、是否完整 |
| GET | `/api/market-data/ratio/curve?year=2026` | 全年逐日原始数据 + `day_type` |
| POST | `/api/market-data/ratio/import` | multipart：`file`、`year`；校验通过后覆盖该年数据 |

`status` 返回：

```json
{ "success": true, "data": {
  "year": 2026, "days": 365, "expected_days": 365, "annual_sum": 100,
  "first_date": "2026-01-01", "last_date": "2026-12-31",
  "complete": true, "imported_at": "2026-11-25 15:00:00"
} }
```

`curve` 返回：

```json
{ "success": true, "data": { "year": 2026, "days": [
  { "date": "2026-01-01", "day_type": "法定节假日", "shares": [0.0085298, "…24 个"] }
] } }
```

`import` 成功返回：

```json
{ "success": true, "data": {
  "year": 2026, "days": 365, "rows": 8760, "annual_sum": 100,
  "month_shares": [7.68, 4.26, 8.24, 8.14, 8.7, 8.95, 9.63, 9.53, 9.25, 8.81, 8.43, 8.38],
  "replaced": true
} }
```

校验失败示例（最多返回 20 条）：

```json
{ "success": false, "error": "Excel 校验未通过", "code": "RATIO_INVALID",
  "errors": [{ "row": 18, "message": "2026-01-01 缺少 07 时数据" }] }
```

---

## 4. 文件结构

**后端 `/Users/guansiyu/Desktop/backend-code`**

| 文件 | 职责 |
|---|---|
| `models/MarketRatioCurve.js` | 覆盖写、按年查、状态统计 |
| `services/marketRatioExcel.js` | 解析 + 校验 Excel（纯函数，可 node 直测） |
| `routes/marketData.js` | 追加 `/ratio/status`、`/ratio/curve`、`/ratio/import` |
| `middlewares/marketRatioUpload.js` | 复用 `retailUsageUpload` 的 multer 内存存储（10MB、单文件） |

**前端 `/Users/guansiyu/Desktop/frontend-code`**

| 文件 | 职责 |
|---|---|
| `src/utils/marketCurveEngine.js` | 纯函数：归一化、日型、月度、月占比、峰平谷 |
| `src/store/marketCurve.js` | 年份、原始数据、状态、导入、派生 getters |
| `src/pages/MarketCurvePage/api.js` | 三个接口封装 |
| `src/pages/MarketCurvePage/index.vue` | 导入卡片 + KPI + 四页签 |
| `src/pages/MarketCurvePage/components/CurveChart.vue` | ECharts 折线/柱状封装 |
| `src/router/index.js` | 新增路由与菜单项 |

---

## Task 1: 建表（用户手动执行）

- [ ] **Step 1: 执行第 2 节 SQL**

Run: 在数据库客户端执行 `CREATE TABLE market_ratio_curve ...`
Expected: `Query OK, 0 rows affected`

- [ ] **Step 2: 确认表结构**

Run: `SHOW CREATE TABLE market_ratio_curve;`
Expected: 存在唯一键 `uk_market_ratio_year_date (year, curve_date)`

---

## Task 2: 后端模型

**Files:** Create `models/MarketRatioCurve.js`

- [ ] **Step 1: 写模型**

```js
const db = require("../config/db");

function parseShares(raw) {
    if (!raw) return [];
    try {
        const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
        return Array.isArray(arr) ? arr.map(Number) : [];
    } catch {
        return [];
    }
}

function fallbackDayType(date) {
    const day = new Date(`${date}T00:00:00`).getDay();
    if (day === 6) return "周六";
    if (day === 0) return "周日";
    return "工作日";
}

class MarketRatioCurve {
    static async replaceYear(year, days, sourceFile) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query("DELETE FROM market_ratio_curve WHERE year = ?", [year]);
            const values = days.map((item) => [
                year,
                item.date,
                JSON.stringify(item.shares),
                sourceFile || null,
            ]);
            for (let i = 0; i < values.length; i += 500) {
                await conn.query(
                    `INSERT INTO market_ratio_curve (year, curve_date, hourly_shares, source_file)
                     VALUES ?`,
                    [values.slice(i, i + 500)]
                );
            }
            await conn.commit();
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    static async listByYear(year) {
        const [rows] = await db.query(
            `SELECT c.curve_date, c.hourly_shares, a.date_type
             FROM market_ratio_curve c
             LEFT JOIN auxiliary_date_info a ON a.date = c.curve_date
             WHERE c.year = ? ORDER BY c.curve_date`,
            [year]
        );
        return rows.map((row) => {
            const date = String(row.curve_date);
            return {
                date,
                day_type: row.date_type || fallbackDayType(date),
                shares: parseShares(row.hourly_shares),
            };
        });
    }

    static async status(year) {
        const [rows] = await db.query(
            `SELECT COUNT(*) AS days, MIN(curve_date) AS first_date, MAX(curve_date) AS last_date,
                    MAX(updated_at) AS imported_at
             FROM market_ratio_curve WHERE year = ?`,
            [year]
        );
        const row = rows[0] || {};
        const days = Number(row.days || 0);
        const expected = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
        return {
            year,
            days,
            expected_days: expected,
            complete: days === expected,
            first_date: row.first_date ? String(row.first_date) : null,
            last_date: row.last_date ? String(row.last_date) : null,
            imported_at: row.imported_at ? String(row.imported_at) : null,
        };
    }
}

module.exports = MarketRatioCurve;
```

- [ ] **Step 2: 语法校验**

Run: `node -e "require('./models/MarketRatioCurve'); console.log('ok')"`（cwd=`backend-code`）
Expected: `ok`

---

## Task 3: Excel 解析与校验

**Files:** Create `services/marketRatioExcel.js`

- [ ] **Step 1: 写解析器**

```js
const xlsx = require("node-xlsx");

const HEADER_ALIASES = {
    date: ["日期", "date"],
    hour: ["时刻", "小时", "时间", "hour"],
    value: ["值", "比例", "占比", "value"],
};

function pad(n) {
    return String(n).padStart(2, "0");
}

function formatDate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateCell(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return formatDate(value);
    if (typeof value === "number" && Number.isFinite(value)) {
        const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
        return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
    const text = String(value ?? "").trim();
    const match = text.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
    if (!match) return null;
    return `${match[1]}-${pad(Number(match[2]))}-${pad(Number(match[3]))}`;
}

function parseHourCell(value) {
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 24) {
        return value;
    }
    const match = String(value ?? "").trim().match(/^(\d{1,2})/);
    if (!match) return null;
    const hour = Number(match[1]);
    return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : null;
}

function parseValueCell(value) {
    const num = Number(String(value ?? "").replace(/[%％,，\s]/g, ""));
    return Number.isFinite(num) ? num : null;
}

function detectColumns(headerRow) {
    const texts = headerRow.map((cell) => String(cell ?? "").trim().toLowerCase());
    const find = (aliases) => texts.findIndex((text) => aliases.some((a) => text.includes(a)));
    const date = find(HEADER_ALIASES.date);
    const hour = find(HEADER_ALIASES.hour);
    const value = find(HEADER_ALIASES.value);
    if (date >= 0 && hour >= 0 && value >= 0) return { date, hour, value, hasHeader: true };
    return { date: 0, hour: 1, value: 2, hasHeader: false };
}

function parseWorkbook(buffer, selectedYear) {
    const sheets = xlsx.parse(buffer);
    if (!sheets.length || !sheets[0].data.length) {
        throw new Error("Excel 中没有可读取的数据");
    }
    const rows = sheets[0].data;
    const columns = detectColumns(rows[0]);
    const days = new Map();
    const errors = [];

    for (let i = columns.hasHeader ? 1 : 0; i < rows.length; i += 1) {
        const row = rows[i];
        if (!row || row.every((cell) => cell === null || cell === undefined || cell === "")) continue;

        const date = parseDateCell(row[columns.date]);
        const hour = parseHourCell(row[columns.hour]);
        const value = parseValueCell(row[columns.value]);

        if (!date) {
            errors.push({ row: i + 1, message: "日期无法识别" });
            continue;
        }
        if (Number(date.slice(0, 4)) !== selectedYear) {
            errors.push({ row: i + 1, message: `${date} 不属于所选年份 ${selectedYear}` });
            continue;
        }
        if (hour === null) {
            errors.push({ row: i + 1, message: "时刻必须为 0-23 的整数" });
            continue;
        }
        if (value === null || value < 0) {
            errors.push({ row: i + 1, message: "数值必须为非负数字" });
            continue;
        }
        if (!days.has(date)) days.set(date, new Array(24).fill(null));
        const slots = days.get(date);
        if (slots[hour] !== null) {
            errors.push({ row: i + 1, message: `${date} ${pad(hour)} 时重复` });
            continue;
        }
        slots[hour] = value;
    }

    const expectedDays =
        selectedYear % 4 === 0 && (selectedYear % 100 !== 0 || selectedYear % 400 === 0) ? 366 : 365;
    if (days.size !== expectedDays) {
        errors.push({ row: 0, message: `应为 ${expectedDays} 天，实际 ${days.size} 天` });
    }

    let annualSum = 0;
    const result = [];
    for (const date of [...days.keys()].sort()) {
        const slots = days.get(date);
        const missing = slots.map((v, h) => (v === null ? pad(h) : null)).filter(Boolean);
        if (missing.length) {
            errors.push({ row: 0, message: `${date} 缺少 ${missing.join("、")} 时数据` });
            continue;
        }
        annualSum += slots.reduce((sum, v) => sum + v, 0);
        result.push({ date, shares: slots });
    }

    if (Math.abs(annualSum - 100) > 0.1) {
        errors.push({ row: 0, message: `全年合计应为 100，实际 ${annualSum.toFixed(4)}` });
    }
    if (errors.length) {
        const error = new Error("Excel 校验未通过");
        error.code = "RATIO_INVALID";
        error.errors = errors.slice(0, 20);
        throw error;
    }
    return { year: selectedYear, days: result, annual_sum: Number(annualSum.toFixed(4)) };
}

module.exports = { parseWorkbook };
```

- [ ] **Step 2: 用真实文件验证**

Run:

```bash
node -e "
const fs=require('fs');
const {parseWorkbook}=require('./services/marketRatioExcel');
const r=parseWorkbook(fs.readFileSync('/Users/guansiyu/Desktop/26年市场用户分时比例曲线.xlsx'),2026);
const m=Array(12).fill(0);
r.days.forEach(d=>m[Number(d.date.slice(5,7))-1]+=d.shares.reduce((a,b)=>a+b,0));
console.log(r.days.length, r.annual_sum, m.map(v=>v.toFixed(2)).join(','));
"
```

Expected: `365 100 7.68,4.26,8.24,8.14,8.70,8.95,9.63,9.53,9.25,8.81,8.43,8.38`

---

## Task 4: 路由与上传中间件

**Files:**
- Create: `middlewares/marketRatioUpload.js`
- Modify: `routes/marketData.js`

- [ ] **Step 1: 上传中间件**

```js
const { handleUpload, MAX_FILE_SIZE, ALLOWED_EXTENSIONS } = require("./retailUsageUpload");

module.exports = { handleUpload, MAX_FILE_SIZE, ALLOWED_EXTENSIONS };
```

- [ ] **Step 2: 追加路由**

```js
const MarketRatioCurve = require("../models/MarketRatioCurve");
const { parseWorkbook } = require("../services/marketRatioExcel");
const { handleUpload, MAX_FILE_SIZE, ALLOWED_EXTENSIONS } = require("../middlewares/marketRatioUpload");
const path = require("path");

router.get("/ratio/status", async (req, res, next) => {
    try {
        const year = Number(req.query.year) || BASE_YEAR();
        res.json({ success: true, data: await MarketRatioCurve.status(year) });
    } catch (error) {
        next(error);
    }
});

router.get("/ratio/curve", async (req, res, next) => {
    try {
        const year = Number(req.query.year) || BASE_YEAR();
        res.json({
            success: true,
            data: { year, days: await MarketRatioCurve.listByYear(year) },
        });
    } catch (error) {
        next(error);
    }
});

router.post("/ratio/import", handleUpload, async (req, res, next) => {
    try {
        const year = Number(req.body?.year);
        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
            return res.status(400).json({ success: false, error: "year 不合法", code: "YEAR_INVALID" });
        }
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, error: "请选择 Excel 文件", code: "FILE_MISSING" });
        }
        const ext = path.extname(req.file.originalname || "").toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
            return res.status(400).json({ success: false, error: "仅支持 .xlsx / .xls", code: "FILE_TYPE_INVALID" });
        }
        if (req.file.size > MAX_FILE_SIZE) {
            return res.status(413).json({ success: false, error: "文件不能超过 10MB", code: "FILE_TOO_LARGE" });
        }
        const parsed = parseWorkbook(req.file.buffer, year);
        const before = await MarketRatioCurve.status(year);
        await MarketRatioCurve.replaceYear(year, parsed.days, req.file.originalname);
        const monthShares = Array(12).fill(0);
        parsed.days.forEach((d) => {
            monthShares[Number(d.date.slice(5, 7)) - 1] += d.shares.reduce((a, b) => a + b, 0);
        });
        res.json({
            success: true,
            data: {
                year,
                days: parsed.days.length,
                rows: parsed.days.length * 24,
                annual_sum: parsed.annual_sum,
                month_shares: monthShares.map((v) => Number(v.toFixed(2))),
                replaced: before.days > 0,
            },
        });
    } catch (error) {
        if (error.code === "RATIO_INVALID") {
            return res.status(400).json({
                success: false,
                error: error.message,
                code: error.code,
                errors: error.errors,
            });
        }
        next(error);
    }
});
```

- [ ] **Step 3: 校验**

Run: `node -e "require('./routes/marketData'); console.log('ok')"`（cwd=`backend-code`）
Expected: `ok`

---

## Task 5: 前端计算引擎

**Files:** Create `src/utils/marketCurveEngine.js`

- [ ] **Step 1: 写引擎**

```js
export const HOURS = Array.from({ length: 24 }, (_, i) => i);
export const DAY_TYPE_ORDER = ["工作日", "周六", "周日", "调休节假日", "法定节假日"];
export const PEAK_HOURS = [10, 11, 14, 15, 16, 17, 18];
export const FLAT_HOURS = [8, 9, 12, 13, 19, 20, 21, 22, 23];

export function segmentOf(hour) {
    if (PEAK_HOURS.includes(hour)) return "峰";
    if (FLAT_HOURS.includes(hour)) return "平";
    return "谷";
}

export function normalizeDay(shares) {
    const total = shares.reduce((sum, v) => sum + Number(v || 0), 0);
    if (!total) return new Array(24).fill(0);
    return shares.map((v) => (Number(v) / total) * 24);
}

export function buildDayTypeCurves(days) {
    const buckets = new Map();
    days.forEach((day) => {
        const type = day.day_type || "工作日";
        if (!buckets.has(type)) buckets.set(type, { count: 0, acc: new Array(24).fill(0) });
        const bucket = buckets.get(type);
        const ratios = normalizeDay(day.shares);
        ratios.forEach((v, i) => (bucket.acc[i] += v));
        bucket.count += 1;
    });
    const keys = DAY_TYPE_ORDER.filter((key) => buckets.has(key));
    const curves = {};
    keys.forEach((key) => {
        const bucket = buckets.get(key);
        curves[key] = bucket.acc.map((v) => v / bucket.count);
    });
    return { keys, curves };
}

export function buildMonthlyCurves(days) {
    return Array.from({ length: 12 }, (_, index) => {
        const month = index + 1;
        const list = days.filter((day) => Number(day.date.slice(5, 7)) === month);
        if (!list.length) return null;
        const acc = new Array(24).fill(0);
        list.forEach((day) => {
            normalizeDay(day.shares).forEach((v, i) => (acc[i] += v));
        });
        return acc.map((v) => v / list.length);
    });
}

export function buildMonthlyShares(days) {
    const sums = new Array(12).fill(0);
    days.forEach((day) => {
        const month = Number(day.date.slice(5, 7)) - 1;
        sums[month] += day.shares.reduce((sum, v) => sum + Number(v || 0), 0);
    });
    return sums.map((v) => Number(v.toFixed(2)));
}

export function buildDailyCurve(days, date) {
    const day = days.find((item) => item.date === date);
    return day ? normalizeDay(day.shares) : null;
}
```

- [ ] **Step 2: 用真实数据对比原型**

Run:

```bash
node --input-type=module -e "
import fs from 'fs';
import { parseWorkbook } from '/Users/guansiyu/Desktop/backend-code/services/marketRatioExcel.js';
import { buildMonthlyCurves, buildDayTypeCurves, buildMonthlyShares } from './src/utils/marketCurveEngine.js';
const raw = parseWorkbook(fs.readFileSync('/Users/guansiyu/Desktop/26年市场用户分时比例曲线.xlsx'), 2026);
const days = raw.days.map((d) => ({ ...d, day_type: '工作日' }));
console.log(buildMonthlyCurves(days)[0].slice(0,3).map(v=>v.toFixed(3)).join(','));
console.log(buildMonthlyShares(days).join(','));
"
```

Expected: 月度首三点 `0.999,0.975,0.947`；月占比 `7.68,4.26,8.24,8.14,8.7,8.95,9.63,9.53,9.25,8.81,8.43,8.38`

---

## Task 6: Pinia Store 与 API

**Files:**
- Create: `src/pages/MarketCurvePage/api.js`
- Create: `src/store/marketCurve.js`

- [ ] **Step 1: API**

```js
import request from "@/utils/request";

export const getRatioStatus = (year) =>
    request.get("/api/market-data/ratio/status", { params: { year } });

export const getRatioCurve = (year) =>
    request.get("/api/market-data/ratio/curve", { params: { year } });

export const importRatioFile = (year, file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("year", String(year));
    return request.post("/api/market-data/ratio/import", formData);
};
```

- [ ] **Step 2: Store**

```js
import { defineStore } from "pinia";
import {
    getRatioStatus,
    getRatioCurve,
    importRatioFile,
} from "@/pages/MarketCurvePage/api";
import {
    buildDayTypeCurves,
    buildMonthlyCurves,
    buildMonthlyShares,
    buildDailyCurve,
} from "@/utils/marketCurveEngine";

export const useMarketCurveStore = defineStore("marketCurve", {
    state: () => ({
        year: 2026,
        status: { days: 0, expected_days: 365, complete: false },
        days: [],
        loading: false,
        importing: false,
        error: "",
    }),
    getters: {
        hasData: (state) => state.days.length > 0,
        dates: (state) => state.days.map((day) => day.date),
        dayType: (state) => buildDayTypeCurves(state.days),
        monthlyCurves: (state) => buildMonthlyCurves(state.days),
        monthlyShares: (state) => buildMonthlyShares(state.days),
        dailyCurve: (state) => (date) => buildDailyCurve(state.days, date),
    },
    actions: {
        async load(year = this.year) {
            this.year = year;
            this.loading = true;
            this.error = "";
            try {
                const [statusRes, curveRes] = await Promise.all([
                    getRatioStatus(year),
                    getRatioCurve(year),
                ]);
                this.status = statusRes.data?.data || { days: 0, expected_days: 365, complete: false };
                this.days = curveRes.data?.data?.days || [];
            } catch (error) {
                this.error = error.response?.data?.error || "加载市场曲线失败";
            } finally {
                this.loading = false;
            }
        },
        async importExcel(file) {
            this.importing = true;
            try {
                const res = await importRatioFile(this.year, file);
                await this.load(this.year);
                return res.data?.data;
            } finally {
                this.importing = false;
            }
        },
    },
});
```

- [ ] **Step 3: 构建校验**

Run: `npx vite build`
Expected: 构建成功

---

## Task 7: 页面（严格对齐原型）

**Files:**
- Create: `src/pages/MarketCurvePage/components/CurveChart.vue`
- Create: `src/pages/MarketCurvePage/index.vue`

- [ ] **Step 1: 图表组件**

`CurveChart.vue`：props `series: [{ name, color, data }]`、`type: "line" | "bar"`、`height`。
ECharts option 固定：

- x 轴 0–23（柱状图为 1–12 月），y 轴折线固定 `min: 0.5, max: 1.5`
- `markLine` 在 `y=1`，虚线 `#b9c6d4`
- tooltip 数值 3 位小数，柱状图 `formatter: "{b}月 {c}%"`、label `x.xx%`
- 图例可点击显隐，颜色沿用原型 `['#2f6fd0','#e0833c','#1d9e8a','#d6453a','#7154c4','#3aa0a0','#c2418f','#7a8b3c','#2b6f8a','#b5651d','#5b9be6','#8a6bb0']`
- 组件内 `ResizeObserver` 调 `chart.resize()`，卸载 `dispose()`

- [ ] **Step 2: 导入卡片**

顶部卡片包含：

- 年份 `el-select`（2022–2030，默认 2026），切换即 `store.load(year)`
- `el-upload`（drag、`:auto-upload="false"`、`:limit="1"`、accept `.xlsx,.xls`、`on-change` 保存 `raw`
- 「导入并覆盖」按钮：年份已有数据时 `ElMessageBox.confirm("2026 年已有 365 天数据，导入将整体覆盖")`
- 状态行：`已导入 365 / 365 天`、`全年合计 100.0000`、`2026-01-01 ~ 2026-12-31`；未导入时显示「未导入」
- 校验失败：`el-alert` 展示 `errors` 列表（行号 + 原因）
- 导入成功：提示 `新增 8760 行，全年合计 100`，并刷新页面数据

- [ ] **Step 3: KPI 与四页签**

- KPI 四张：`日型曲线 5类×24点`、`逐日曲线 N天×24点`、`月度曲线 12月×24点`、`月度占比 合计100.00%`
- `el-tabs` 四个：

1. **日型曲线（5 类）**：5 条折线 + 图例；表格 24 行，列 = 小时、5 类、时段（峰/平/谷 tag）
2. **月度曲线（12 月）**：12 条折线 + 图例；表格 24 行 × 12 月，横向滚动
3. **逐日曲线（365 天）**：`el-date-picker` 限制在所选年份；单日折线；表格列 = 时段、比例系数、时段类型
4. **月度用电占比（权威值）**：12 根柱，柱顶 `x.xx%`；表格列 = 月份、占比（%）；底部说明「来源：当年市场用户负荷参考曲线 · 年分月，合计 100.00%」

- 无数据时整块显示 `el-empty`，按钮「请先导入该年份 Excel」

- [ ] **Step 4: 构建校验**

Run: `npm run build`（Node 20）
Expected: 构建成功，无 Vue 编译错误

---

## Task 8: 路由与菜单

**Files:** Modify `src/router/index.js`

- [ ] **Step 1: 新增路由**

```js
{
    path: "/signing-guidance/market-curve",
    name: "SigningGuidanceMarketCurve",
    component: () => import("@/pages/MarketCurvePage/index.vue"),
    meta: {
        module: "trading",
        permission: "internal",
        breadcrumb: { title: "市场曲线", icon: "bi bi-graph-up" },
    },
},
```

- [ ] **Step 2: 菜单追加**

```js
{
    title: "27年签约指导",
    icon: "bi-calendar2-check",
    children: [
        { title: "签约指导", route: "/signing-guidance" },
        { title: "参数配置", route: "/market-config" },
        { title: "市场曲线", route: "/signing-guidance/market-curve" },
    ],
},
```

- [ ] **Step 3: 构建**

Run: `npm run build`
Expected: 成功

---

## Task 9: 验收

- [ ] **Step 1: 启动后端 `node app.js`（3001）与前端 dev**

- [ ] **Step 2: 导入样例**

在「市场曲线」页选 2026，上传 `26年市场用户分时比例曲线.xlsx`，确认提示与状态变为 `365 / 365`。

- [ ] **Step 3: 对照原型数值**

- 日型「工作日」首点 ≈ `0.973`
- 月度「1 月」前三点 ≈ `0.999, 0.975, 0.947`
- 月占比合计 `100.00%`，1 月 `7.68%`

- [ ] **Step 4: 重复导入**

再次导入同一年：数据条数不变（365 行），不出现重复行。

- [ ] **Step 5: 错误文件**

上传年份不匹配（如 2025 年文件选 2026）或缺少某小时的文件：页面展示具体行号与原因，数据库不变。

- [ ] **Step 6: 构建与控制台**

`npm run build` 通过；浏览器控制台无报错。
