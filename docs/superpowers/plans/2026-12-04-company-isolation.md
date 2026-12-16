# 公司隔离（售电用户管理 + 27年签约指导）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让“售电用户管理”和“27年签约指导”两个模块按登录用户所属公司隔离数据：A 公司只能读写 A 公司的客户、用电和配置，B 公司同理；日前电价、月度电价、BIL/CENT 三张公共市场表继续保持全局共享。

**Architecture:** 保留现有 `users.role` 逻辑不变；`users.company_id` 只决定数据归属，未绑定公司的账号访问本模块返回 403。5 张业务表新增并强制 `company_id`，所有读写都从 `req.user.company_id` 推导，前端不传也不信任 `company_id`。全局市场表不加 `company_id`。

**Tech Stack:** Node.js 20、Express 5、MySQL 8、Vue 3、Pinia、Axios。

---

## 已确认决策

1. `users.company_id` 允许 NULL；NULL 账号访问本模块返回 403；**不做 NOT NULL**，不影响现有注册和其他业务。
2. 后端不增加 `role=internal` 校验；role 与本次公司隔离无关。
3. 前端签约配置缓存按 `company_id` 命名空间持久化，并在登录/切换公司时重置内存状态。
4. `retail_customer.customer_code` 改为公司内唯一，唯一键 `(company_id, customer_code)`。
5. 全局共享表：`market_daily_price`、`monthly_market_price`、`market_ratio_curve`，所有公司共享、均可维护。

---

## 文件结构

**后端（/Users/guansiyu/Desktop/backend-code）**
- 新建：`middlewares/requireCompany.js`
- 修改：`routes/retailCustomer.js`、`routes/signingGuidance.js`、`routes/marketData.js`
- 修改：`controllers/auth.js`、`controllers/retailCustomer.js`、`controllers/retailCustomerUsage.js`
- 修改：`models/RetailCustomer.js`、`models/RetailCustomerUsage.js`、`models/SigningGuidanceConfig.js`
- 修改：`services/signingSpotSource.js`、`services/monthlyPriceSource.js`、`services/signingPeakValleySummary.js`、`services/signingCostCurve.js`、`services/marketDataService.js`、`services/retailUsageAnalysis.js`
- SQL：`scripts/migrations/2026-12-04-company-isolation-remaining-fixes.sql`

**前端（/Users/guansiyu/Desktop/frontend-code）**
- 修改：`src/store/signingGuidance.js`、`src/store/signingConfig.js`、`src/App.vue`

---

## Task 0：数据库最终调整

**Files:**
- 执行：`/Users/guansiyu/Desktop/backend-code/scripts/migrations/2026-12-04-company-isolation-remaining-fixes.sql`

- [ ] **Step 1：执行前检查**

运行脚本第 0 节，Expected：

- 5 张业务表的 `null_count` 全部为 0；
- 四组重复键查询全部 0 行：
  - `signing_guidance_config (company_id, config_key)`
  - `market_monthly_param (company_id, year, month)`
  - `market_base_curve (company_id, year)`
  - `retail_customer (company_id, customer_code)`

如果有 NULL 或重复，先不要执行后面的 ALTER，先手工修正数据。

- [ ] **Step 2：执行脚本全文**

执行 `2026-12-04-company-isolation-remaining-fixes.sql`，它会依次处理：

1. `users.company_id` 允许 NULL；
2. 5 张业务表 `company_id` 改成 `NOT NULL`；
3. `signing_guidance_config` 唯一键 → `(company_id, config_key)`；
4. `market_monthly_param` 唯一键 → `(company_id, year, month)`；
5. `market_base_curve` 主键 → `(company_id, year)`；
6. `retail_customer` 唯一键 → `(company_id, customer_code)`。

已经正确的部分会自动跳过，不会重复报错。

- [ ] **Step 3：验证**

运行脚本第 5 节，Expected：

- `users.company_id` 是 `YES`；
- 5 张业务表 `company_id` 是 `NO`；
- 配置表唯一键/主键都包含 `company_id`；
- `retail_customer` 出现 `uk_company_customer_code(company_id, customer_code)`。

---

## Task 1：认证与公司上下文

**Files:**
- 新建：`backend-code/middlewares/requireCompany.js`
- 修改：`backend-code/routes/retailCustomer.js`
- 修改：`backend-code/routes/signingGuidance.js`
- 修改：`backend-code/routes/marketData.js`
- 修改：`backend-code/controllers/auth.js`

- [ ] **Step 1：新建公司校验中间件**

```js
/* 公司隔离：要求当前登录用户已绑定公司 */
module.exports = function requireCompany(req, res, next) {
    const companyId = Number(req.user?.company_id);
    if (!Number.isInteger(companyId) || companyId <= 0) {
        return res.status(403).json({
            success: false,
            error: "当前账号未绑定公司，无法访问该模块",
            code: "COMPANY_NOT_BOUND",
        });
    }
    req.companyId = companyId;
    next();
};
```

- [ ] **Step 2：客户路由挂认证和公司校验**

在 `routes/retailCustomer.js` 顶部加入：

```js
const AuthController = require("../controllers/auth");
const requireCompany = require("../middlewares/requireCompany");

const router = express.Router();

router.use(AuthController.verifyToken);
router.use(requireCompany);
```

- [ ] **Step 3：签约指导路由挂公司校验**

在 `routes/signingGuidance.js` 的 `router.use(AuthController.verifyToken);` 后加入：

```js
const requireCompany = require("../middlewares/requireCompany");
// ...
router.use(requireCompany);
```

- [ ] **Step 4：市场数据路由只给 overview 加公司校验**

在 `routes/marketData.js` 顶部加入：

```js
const requireCompany = require("../middlewares/requireCompany");
```

把 overview 路由改为：

```js
router.get("/signing-guidance/overview", requireCompany, async (req, res, next) => {
    try {
        const year = Number(req.query.year) || BASE_YEAR();
        res.json({ success: true, data: await buildOverview(year, req.companyId) });
    } catch (err) {
        next(err);
    }
});
```

> `daily/*`、`ratio/*`、`monthly-price/*` 是全局市场数据，不加 `requireCompany`。

- [ ] **Step 5：登录/注册/更新用户返回 company_id**

在 `controllers/auth.js` 的三处 `user: { ... }` 对象中加入：

```js
company_id: user.company_id,
```

分别是 `register`、`login`，以及 `updateUser` 使用 `updatedUser.company_id`。

注册接口的 `User.create` 返回值目前没有 `company_id`，在 `models/User.js` 的 `create` 返回对象中补：

```js
company_id: null,
```

`createOrUpdate` 也补：

```js
company_id: existingUser?.company_id ?? null,
```

注意：`updateUser` 仍然只改 `company` 文本，不改 `company_id`；数据归属只由后台/数据库维护的 `company_id` 决定，避免用户自己改公司名就越权。

- [ ] **Step 6：验证**

```bash
curl -i http://localhost:5000/api/retail-customers
```

Expected：401（之前是匿名可访问）。

登录测试账号后：

```bash
curl -s -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"19122221999","code":"1912"}'
```

Expected：`user.company_id` 为 2。

---

## Task 2：RetailCustomer 按公司隔离

**Files:**
- 修改：`backend-code/models/RetailCustomer.js`
- 修改：`backend-code/controllers/retailCustomer.js`

- [ ] **Step 1：修改模型方法签名和 SQL**

```js
static async list({ keyword, user_type, signed_status, page, page_size, companyId }) {
    const where = ["c.company_id = ?"];
    const params = [companyId];

    if (keyword) {
        where.push("(c.customer_code LIKE ? OR c.customer_name LIKE ?)");
        const like = `%${keyword}%`;
        params.push(like, like);
    }
    // ...原有 user_type / signed_status 条件不变
}
```

```js
static async findById(id, companyId) {
    const [rows] = await db.query(
        `SELECT c.*, u.usage_day_count, u.earliest_usage_date,
                u.latest_usage_date, u.total_mwh
         FROM retail_customer c
         ${USAGE_STATS_JOIN}
         WHERE c.id = ? AND c.company_id = ?`,
        [id, companyId]
    );
    return mapCustomer(rows[0]);
}

static async findBasicById(id, companyId) {
    const [rows] = await db.query(
        "SELECT * FROM retail_customer WHERE id = ? AND company_id = ?",
        [id, companyId]
    );
    return mapCustomer(rows[0]);
}

static async findByCode(customerCode, companyId) {
    const [rows] = await db.query(
        "SELECT * FROM retail_customer WHERE customer_code = ? AND company_id = ?",
        [customerCode, companyId]
    );
    return mapCustomer(rows[0]);
}
```

```js
static async create(data, companyId) {
    const [result] = await db.query(
        `INSERT INTO retail_customer
            (company_id, customer_code, customer_name, user_type, is_peak_valley, pv_region, signed_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            companyId,
            data.customer_code,
            data.customer_name,
            data.user_type,
            data.is_peak_valley,
            data.pv_region,
            data.signed_status,
        ]
    );
    return { id: result.insertId };
}

static async update(id, data, companyId) {
    const [result] = await db.query(
        `UPDATE retail_customer
         SET customer_name = ?, user_type = ?, is_peak_valley = ?, pv_region = ?, signed_status = ?
         WHERE id = ? AND company_id = ?`,
        [
            data.customer_name,
            data.user_type,
            data.is_peak_valley,
            data.pv_region,
            data.signed_status,
            id,
            companyId,
        ]
    );
    return result.affectedRows > 0;
}

static async remove(id, companyId) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [countRows] = await connection.query(
            "SELECT COUNT(*) AS cnt FROM retail_customer_usage_hourly WHERE customer_id = ?",
            [id]
        );
        const [result] = await connection.query(
            "DELETE FROM retail_customer WHERE id = ? AND company_id = ?",
            [id, companyId]
        );
        await connection.commit();
        return {
            deleted: result.affectedRows > 0,
            deletedUsageRows: Number(countRows[0]?.cnt || 0),
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
```

- [ ] **Step 2：控制器传 companyId**

```js
const result = await RetailCustomer.list({
    keyword,
    user_type: userType,
    signed_status: signedStatus,
    page,
    page_size: pageSize,
    companyId: req.companyId,
});
```

```js
const existing = await RetailCustomer.findByCode(data.customer_code, req.companyId);
// ...
const result = await RetailCustomer.create(data, req.companyId);
```

```js
const customer = await RetailCustomer.findById(req.params.id, req.companyId);
// ...
const customer = await RetailCustomer.findBasicById(req.params.id, req.companyId);
// ...
await RetailCustomer.update(customer.id, data, req.companyId);
// ...
const result = await RetailCustomer.remove(customer.id, req.companyId);
```

- [ ] **Step 3：验证**

用 A/B 两家公司各建一个客户，确认：

```bash
curl -s "http://localhost:5000/api/retail-customers" -H "authorization: $TOKEN_A"
```

Expected：只返回 A 公司的客户。

用 A 的 token 访问 B 的客户 id：

```bash
curl -i "http://localhost:5000/api/retail-customers/$CUSTOMER_B_ID" -H "authorization: $TOKEN_A"
```

Expected：404 `CUSTOMER_NOT_FOUND`。

---

## Task 3：用电数据写入和读取按公司隔离

**Files:**
- 修改：`backend-code/models/RetailCustomerUsage.js`
- 修改：`backend-code/controllers/retailCustomerUsage.js`

- [ ] **Step 1：insertDays 增加 companyId**

```js
static async insertDays(customerId, companyId, dataSource, days) {
    // ...
    values.push([
        customerId,
        companyId,
        day.date,
        hour,
        day.hours[hour],
        dataSource,
    ]);
    // ...
    await connection.query(
        `INSERT INTO retail_customer_usage_hourly
            (customer_id, company_id, usage_date, hour_index, usage_mwh, data_source)
         VALUES ?`,
        [batch]
    );
}
```

- [ ] **Step 2：控制器按公司查客户**

```js
async function requireCustomer(req, res) {
    const customer = await RetailCustomer.findBasicById(req.params.id, req.companyId);
    if (!customer) {
        sendError(res, 404, "客户不存在", "CUSTOMER_NOT_FOUND");
        return null;
    }
    return customer;
}
```

- [ ] **Step 3：导入时带公司**

```js
const result = await RetailCustomerUsage.insertDays(
    customer.id,
    customer.company_id,
    entry.dataSource,
    entry.days
);
```

- [ ] **Step 4：配置读取带公司**

```js
const params = await SigningGuidanceConfig.getSigningParams(req.companyId);
```

```js
const data = await RetailUsageAnalysis.buildAssessment(
    customer.id,
    req.query.month,
    req.companyId
);
```

```js
const data = await RetailUsageAnalysis.buildMonthlyCompare(
    customer.id,
    req.companyId
);
```

- [ ] **Step 5：验证**

上传并导入一份用电数据后执行：

```sql
SELECT customer_id, company_id, COUNT(*)
FROM retail_customer_usage_hourly
WHERE customer_id = ?
GROUP BY customer_id, company_id;
```

Expected：`company_id` 与客户档案一致，且不为 NULL。

---

## Task 4：SigningGuidanceConfig 按公司隔离

**Files:**
- 修改：`backend-code/models/SigningGuidanceConfig.js`

- [ ] **Step 1：所有方法增加 companyId**

```js
static async getByKey(key, companyId) {
    const [rows] = await db.query(
        "SELECT config_key, config_value, updated_at FROM signing_guidance_config WHERE company_id = ? AND config_key = ?",
        [companyId, key]
    );
    // ...原有返回逻辑不变
}

static async upsert(key, value, companyId) {
    await db.query(
        `INSERT INTO signing_guidance_config (company_id, config_key, config_value)
         VALUES (?, ?, CAST(? AS JSON))
         ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)`,
        [companyId, key, JSON.stringify(value)]
    );
    return this.getByKey(key, companyId);
}
```

```js
static async getTimeSegment(companyId) {
    const hit = await this.getByKey(TIME_SEGMENT_KEY, companyId);
    // ...
}

static async saveTimeSegment(value, companyId) {
    return this.upsert(TIME_SEGMENT_KEY, value, companyId);
}

static async getBond(companyId) { /* getByKey(BOND_KEY, companyId) */ }
static async saveBond(value, companyId) { /* upsert(BOND_KEY, value, companyId) */ }
static async getSigningParams(companyId) { /* getByKey(SIGNING_PARAMS_KEY, companyId) */ }
static async saveSigningParams(value, companyId) { /* upsert(SIGNING_PARAMS_KEY, value, companyId) */ }
```

- [ ] **Step 2：验证**

用 A/B 公司分别保存不同的 `time_segment`，再分别读取：

```bash
curl -s http://localhost:5000/api/signing-guidance/config/time-segment -H "authorization: $TOKEN_A"
curl -s http://localhost:5000/api/signing-guidance/config/time-segment -H "authorization: $TOKEN_B"
```

Expected：两个公司返回各自的配置，互不覆盖。

---

## Task 5：签约指导路由的配置读写带 company_id

**Files:**
- 修改：`backend-code/routes/signingGuidance.js`

- [ ] **Step 1：配置读写传 companyId**

```js
const data = await SigningGuidanceConfig.getTimeSegment(req.companyId);
const data = await SigningGuidanceConfig.saveTimeSegment(checked.value, req.companyId);
res.json({ success: true, data: await SigningGuidanceConfig.getBond(req.companyId) });
res.json({ success: true, data: await SigningGuidanceConfig.saveBond(checked.value, req.companyId) });
res.json({ success: true, data: await SigningGuidanceConfig.getSigningParams(req.companyId) });
const data = await SigningGuidanceConfig.saveSigningParams(checked.value, req.companyId);
```

- [ ] **Step 2：月度权重读写按公司**

```js
async function readMonthlyWeight(year, companyId) {
    const [rows] = await db.query(
        "SELECT month, month_weight, updated_at FROM market_monthly_param WHERE company_id = ? AND year = ? ORDER BY month",
        [companyId, year]
    );
    // ...
}
```

PUT 写入：

```js
values.push([req.companyId, year, month, Math.round(weight * 1e4) / 1e4, "manual"]);
```

```js
await db.query(
    `INSERT INTO market_monthly_param (company_id, year, month, month_weight, source)
     VALUES ?
     ON DUPLICATE KEY UPDATE month_weight = VALUES(month_weight), source = 'manual'`,
    [values]
);
```

- [ ] **Step 3：典型曲线读写按公司**

```js
async function readTypicalCurve(year, companyId) {
    const [rows] = await db.query(
        "SELECT month, typical_curve, updated_at FROM market_monthly_param WHERE company_id = ? AND year = ? ORDER BY month",
        [companyId, year]
    );
    // ...
}
```

导入写入：

```js
const values = parsed.months.map((item) => [
    req.companyId,
    year,
    item.month,
    JSON.stringify(item.curve),
    "manual",
]);
```

```js
await db.query(
    `INSERT INTO market_monthly_param (company_id, year, month, typical_curve, source)
     VALUES ?
     ON DUPLICATE KEY UPDATE typical_curve = VALUES(typical_curve), source = 'manual'`,
    [values]
);
```

- [ ] **Step 4：基准曲线读写按公司**

```js
async function readBaseCurve(year, companyId) {
    const [rows] = await db.query(
        "SELECT year, curve, updated_at FROM market_base_curve WHERE company_id = ? AND year = ?",
        [companyId, year]
    );
    // ...
}
```

写入：

```js
await db.query(
    `INSERT INTO market_base_curve (company_id, year, curve, source)
     VALUES (?, ?, ?, 'manual')
     ON DUPLICATE KEY UPDATE curve = VALUES(curve), source = 'manual'`,
    [req.companyId, year, JSON.stringify(parsed.curve)]
);
```

- [ ] **Step 5：默认年份和服务调用带公司**

```js
async function resolveDefaultYear(companyId) {
    const params = await SigningGuidanceConfig.getSigningParams(companyId);
    // ...
}
```

```js
res.json({ success: true, data: await getSpotRange(startDate, endDate, req.companyId) });
const params = await SigningGuidanceConfig.getSigningParams(req.companyId);
const data = await getMonthlyPriceRange(startMonth, endMonth, targetYear, req.companyId);
const data = await getPeakValleyMonthly(year, req.companyId);
const data = await getSigningCostCurveDaily(year, month, req.companyId);
```

把本文件中所有 `readMonthlyWeight(...)`、`readTypicalCurve(...)`、`readBaseCurve(...)`、`resolveDefaultYear(...)` 的调用改为带 `req.companyId`，包括：

- GET/PUT `/config/monthly-weight` 的返回；
- GET `/config/typical-curve`、`/config/typical-curve/template`、POST `/config/typical-curve/import` 的返回；
- GET/PUT `/config/base-curve` 的返回；
- `readYearParam` 之前的默认年份解析。

- [ ] **Step 6：验证**

用 A/B 公司分别保存不同的月度权重、典型曲线、基准曲线，确认互不覆盖；再保存一次确认 `ON DUPLICATE KEY UPDATE` 只更新本公司。

---

## Task 6：服务层传递 companyId

**Files:**
- 修改：`backend-code/services/signingSpotSource.js`
- 修改：`backend-code/services/monthlyPriceSource.js`
- 修改：`backend-code/services/signingPeakValleySummary.js`
- 修改：`backend-code/services/signingCostCurve.js`
- 修改：`backend-code/services/marketDataService.js`
- 修改：`backend-code/services/retailUsageAnalysis.js`

- [ ] **Step 1：signingSpotSource**

```js
async function getSpotRange(startDate, endDate, companyId) {
    // ...
    const params = await SigningGuidanceConfig.getSigningParams(companyId);
    // ...
}
```

- [ ] **Step 2：monthlyPriceSource**

```js
async function loadMonthlyParam(companyId) {
    const [rows] = await db.query(
        "SELECT year, month, typical_curve, month_weight FROM market_monthly_param WHERE company_id = ?",
        [companyId]
    );
    // ...
}

async function loadBaseCurve(year, companyId) {
    const [rows] = await db.query(
        "SELECT year, curve, updated_at FROM market_base_curve WHERE company_id = ? AND year >= ? ORDER BY year ASC LIMIT 1",
        [companyId, Number(year)]
    );
    // ...
}

async function getMonthlyPriceRange(startText, endText, targetYear, companyId) {
    const [actual, paramMap] = await Promise.all([
        MonthlyMarketPrice.listAll(),
        loadMonthlyParam(companyId),
    ]);
    // ...
    const baseCurve = await loadBaseCurve(curveYear, companyId);
    // ...
}
```

- [ ] **Step 3：signingPeakValleySummary**

```js
async function loadUsageByCustomerMonth(year, companyId) {
    const [rows] = await db.query(
        `SELECT customer_id, usage_date,
                GROUP_CONCAT(usage_mwh ORDER BY hour_index) AS hourly
         FROM retail_customer_usage_hourly
         WHERE YEAR(usage_date) = ? AND company_id = ?
         GROUP BY customer_id, usage_date`,
        [year, companyId]
    );
    // ...
}

async function getPeakValleyMonthly(year, companyId) {
    const paramsHit = await SigningGuidanceConfig.getSigningParams(companyId);
    const [segmentHit, spot, monthly, usageMap, customerRows, bilDays, centDays] =
        await Promise.all([
            SigningGuidanceConfig.getTimeSegment(companyId),
            getSpotRange(`${year}-01-01`, `${year}-12-31`, companyId),
            getMonthlyPriceRange(`${year}-01`, `${year}-12`, baseYear, companyId),
            loadUsageByCustomerMonth(year, companyId),
            db.query(
                "SELECT id, customer_code FROM retail_customer WHERE company_id = ? ORDER BY id",
                [companyId]
            ).then(([rows]) => rows),
            MarketRatioCurve.listForSigningYear(year, "bil"),
            MarketRatioCurve.listForSigningYear(year, "cent"),
        ]);
    // ...
}
```

- [ ] **Step 4：signingCostCurve**

```js
async function loadMonthUsage(year, month, companyId) {
    const [rows] = await db.query(
        `SELECT customer_id, DATE_FORMAT(usage_date, '%Y-%m-%d') AS usage_date,
                GROUP_CONCAT(usage_mwh ORDER BY hour_index) AS hourly
         FROM retail_customer_usage_hourly
         WHERE YEAR(usage_date) = ? AND MONTH(usage_date) = ? AND company_id = ?
         GROUP BY customer_id, usage_date
         ORDER BY usage_date, customer_id`,
        [year, month, companyId]
    );
    // ...
}

async function loadAnnualUsage(year, companyId) {
    const [rows] = await db.query(
        `SELECT customer_id, SUM(usage_mwh) AS q
         FROM retail_customer_usage_hourly
         WHERE YEAR(usage_date) = ? AND company_id = ?
         GROUP BY customer_id`,
        [year, companyId]
    );
    // ...
}

async function getSigningCostCurveDaily(year, month, companyId) {
    const [usageByDate, spot, bilDays, centDays, customerRows, annualMap] = await Promise.all([
        loadMonthUsage(year, month, companyId),
        getSpotRange(startDate, endDate, companyId),
        MarketRatioCurve.listForSigningYear(year, "bil"),
        MarketRatioCurve.listForSigningYear(year, "cent"),
        db.query(
            "SELECT id, customer_code, customer_name FROM retail_customer WHERE company_id = ? ORDER BY id",
            [companyId]
        ).then(([rows]) => rows),
        loadAnnualUsage(year, companyId),
    ]);
    // ...
}
```

- [ ] **Step 5：marketDataService**

```js
async function usageByMonth(year, companyId) {
    const [customers] = await db.query(
        `SELECT id, customer_code, customer_name, user_type, is_peak_valley, pv_region
         FROM retail_customer WHERE company_id = ? ORDER BY id`,
        [companyId]
    );
    const [hourRows] = await db.query(
        `SELECT customer_id, MONTH(usage_date) AS month, hour_index,
                SUM(usage_mwh) AS q, COUNT(*) AS rows_cnt
         FROM retail_customer_usage_hourly
         WHERE YEAR(usage_date) = ? AND company_id = ?
         GROUP BY customer_id, MONTH(usage_date), hour_index`,
        [year, companyId]
    );
    const [dayRows] = await db.query(
        `SELECT customer_id, MONTH(usage_date) AS month, COUNT(DISTINCT usage_date) AS days
         FROM retail_customer_usage_hourly
         WHERE YEAR(usage_date) = ? AND company_id = ?
         GROUP BY customer_id, MONTH(usage_date)`,
        [year, companyId]
    );
    // ...
}

async function monthlySpotOverview(year, companyId) {
    const spot = await getSpotRange(`${year}-01-01`, `${year}-12-31`, companyId);
    // ...
}

async function buildOverview(year, companyId) {
    const [customers, daily] = await Promise.all([
        usageByMonth(year, companyId),
        monthlySpotOverview(year, companyId),
    ]);
    return { year, customers, market: { daily } };
}
```

- [ ] **Step 6：retailUsageAnalysis**

```js
async function getBaseYear(companyId) {
    const params = await SigningGuidanceConfig.getSigningParams(companyId);
    return Number(params?.value?.data?.baseYear) || 2026;
}

async function loadPriceMap(year, companyId) {
    const range = await getSpotRange(`${year}-01-01`, `${year}-12-31`, companyId);
    // ...
}

async function getSegmentSets(companyId) {
    const result = await SigningGuidanceConfig.getTimeSegment(companyId);
    // ...
}

async function buildAssessment(customerId, monthInput, companyId) {
    const baseYear = await getBaseYear(companyId);
    const [priceMap, bilMap, centMap, segmentSets] = await Promise.all([
        loadPriceMap(baseYear, companyId),
        loadCurveMap(baseYear, "bil"),
        loadCurveMap(baseYear, "cent"),
        getSegmentSets(companyId),
    ]);
    // ...
}

async function buildMonthlyCompare(customerId, companyId) {
    const baseYear = await getBaseYear(companyId);
    // ...
}
```

- [ ] **Step 7：全量调用点复查**

执行：

```bash
grep -rn "getSpotRange(" backend-code --include='*.js' | grep -v node_modules
grep -rn "getMonthlyPriceRange(" backend-code --include='*.js' | grep -v node_modules
grep -rn "getSigningParams()" backend-code --include='*.js' | grep -v node_modules
grep -rn "getTimeSegment()" backend-code --include='*.js' | grep -v node_modules
```

Expected：所有调用都带 `companyId`，没有遗漏的空参数调用。

---

## Task 7：前端缓存按公司隔离

**Files:**
- 修改：`frontend-code/src/store/signingGuidance.js`
- 修改：`frontend-code/src/store/signingConfig.js`
- 修改：`frontend-code/src/App.vue`

- [ ] **Step 1：signingGuidance 持久化 key 带公司**

```js
function currentCompanyId() {
    try {
        const user = JSON.parse(localStorage.getItem("userInfo") || "null");
        const id = Number(user?.company_id);
        return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
        return null;
    }
}

function storageKey() {
    const id = currentCompanyId();
    return id ? `signing_guidance_v1:${id}` : "signing_guidance_v1";
}
```

把 `localStorage.getItem(STORAGE_KEY)` 改为 `localStorage.getItem(storageKey())`，把 `localStorage.setItem(STORAGE_KEY, ...)` 改为 `localStorage.setItem(storageKey(), ...)`。

- [ ] **Step 2：signingGuidance 增加公司切换重置**

在 state 中增加：

```js
companyId: currentCompanyId(),
```

在 actions 中增加：

```js
syncCompany() {
    const id = currentCompanyId();
    if (this.companyId === id) return;
    this.$reset();
    this.companyId = id;
    const groups = (loadPersisted() || []).map(hydrateGroup);
    renumberGroups(groups);
    this.groups = groups;
},
```

在 `loadBase` 和 `initPersistence` 开头调用 `this.syncCompany();`。

- [ ] **Step 3：signingConfig 增加公司切换重置**

在 state 中增加：

```js
companyId: null,
```

在 actions 中增加：

```js
syncCompany() {
    let id = null;
    try {
        const user = JSON.parse(localStorage.getItem("userInfo") || "null");
        const parsed = Number(user?.company_id);
        id = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    } catch {
        id = null;
    }
    if (this.companyId === id) return;
    this.$reset();
    this.companyId = id;
},
```

在 `load`、`loadBond`、`loadSigningParams` 开头调用 `this.syncCompany();`。

- [ ] **Step 4：登录后立即重置内存缓存**

在 `App.vue` 的 `updateUser` 中加入：

```js
import { useSigningConfigStore } from "@/store/signingConfig";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
```

```js
function updateUser(userInfo, authToken) {
    // ...原有 localStorage 写入
    useSigningConfigStore().syncCompany();
    useSigningGuidanceStore().syncCompany();
}
```

- [ ] **Step 5：验证**

1. A 公司登录，进入“参数配置”，修改时段并保存；
2. 退出，B 公司登录，进入“参数配置”，确认看到的是 B 公司的默认/自己的配置，不是 A 的；
3. 查看浏览器 localStorage，确认存在 `signing_guidance_v1:2` 和其他公司的独立 key。

---

## Task 8：A/B 两公司验收

**Files:**
- 无需改代码，使用 SQL + curl + 浏览器验证。

- [ ] **Step 1：准备 B 公司数据**

```sql
INSERT INTO companies (name, code, city, status)
VALUES ('测试公司B', 'C002', '珠海', 1);

SET @b := (SELECT id FROM companies WHERE code = 'C002');

INSERT INTO users (name, phone, company, company_id, role)
VALUES ('B测试用户', '19122221998', '测试公司B', @b, 'internal');

INSERT INTO retail_customer
    (company_id, customer_code, customer_name, user_type, is_peak_valley, pv_region, signed_status)
VALUES
    (@b, 'B001', 'B公司测试客户', 'commercial', 0, NULL, 'unsigned');

SELECT id FROM users WHERE phone = '19122221998';
```

拿到 B 用户 id 后生成测试 token：

```bash
cd backend-code
B_USER_ID=上一步查到的id
TOKEN_B=$(node -e "require('dotenv').config(); const jwt=require('jsonwebtoken'); console.log(jwt.sign({userId: ${B_USER_ID}, phone:'19122221998'}, process.env.JWT_SECRET, {expiresIn:'1h'}))")
echo "$TOKEN_B"
```

- [ ] **Step 2：接口验收**

| 场景 | 期望 |
|---|---|
| A token 查客户列表 | 只看到 A 客户 |
| A token 查 B 客户 id | 404 |
| A token 上传 B 客户用电 | 404 |
| A token 保存参数配置 | 只影响 A |
| B token 保存参数配置 | 只影响 B，不覆盖 A |
| A token 查日前电价 | 与 B 相同（全局） |
| A token 查月度电价 | 与 B 相同（全局） |
| A token 查市场曲线 | 与 B 相同（全局） |
| 未绑定公司用户访问 | 403 `COMPANY_NOT_BOUND` |

- [ ] **Step 3：数据库验收**

```sql
SELECT 'retail_customer' AS t, company_id, COUNT(*) FROM retail_customer GROUP BY company_id
UNION ALL
SELECT 'usage', company_id, COUNT(*) FROM retail_customer_usage_hourly GROUP BY company_id
UNION ALL
SELECT 'signing_config', company_id, COUNT(*) FROM signing_guidance_config GROUP BY company_id
UNION ALL
SELECT 'monthly_param', company_id, COUNT(*) FROM market_monthly_param GROUP BY company_id
UNION ALL
SELECT 'base_curve', company_id, COUNT(*) FROM market_base_curve GROUP BY company_id;
```

Expected：每张表按公司分开，且没有 NULL（`users` 除外）。

- [ ] **Step 4：回归验证**

```bash
cd backend-code && npm test
```

Expected：现有测试通过。

浏览器手工验证 9 个页面：客户列表、数据上传、客户用电量分析、签约指导、公式说明、参数配置、日前电价、市场曲线、月度电价。

---

## 执行顺序

1. Task 0 数据库最终调整；
2. Task 1 认证与公司上下文；
3. Task 2、3 客户与用电；
4. Task 4、5 签约配置；
5. Task 6 服务层；
6. Task 7 前端缓存；
7. Task 8 A/B 验收。

> 重要：Task 0 的第 2 节必须在第二家公司开始保存配置之前完成，否则 `signing_guidance_config`、`market_monthly_param`、`market_base_curve` 的旧唯一键会让 B 公司覆盖 A 公司数据。
