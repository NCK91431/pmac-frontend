# 售电用户管理 · 设计文档

日期：2026-11-24
前端工程：`/Users/guansiyu/Desktop/frontend-code`
后端工程：`/Users/guansiyu/Desktop/backend-code`
页面原型：`docs/retail-customer-prototype.html`（已确认）
样例文件：`新需求文档/售电客户管理/交易中心下载表样例.xlsx`、`新需求文档/售电客户管理/小程序下载样板.xlsx`

## 1. 目标与范围

在「辅助电力交易」下新增「售电用户管理」模块，包含三块能力：

1. 售电客户档案的增删改查（编码、名称、用户类型、是否峰谷、签约状态）。
2. 按客户上传历史用电数据（Excel），上传前后做格式、小时完整性、日期连续性、编码一致性、日期重复校验。
3. 查看某客户已上传的日期及每日 24 小时明细（明细列默认折叠）。

本期不做：数据手工补录/修改、上传批次管理、导出、多客户文件、多年份大文件优化。

## 2. 页面与导航

### 2.1 侧边栏（三级）

`src/router/index.js` 的 `sidebarMenuConfig.trading.children` 新增一个带 `children` 的子分组：

```js
{
    title: "售电用户管理",
    icon: "bi-people",
    children: [
        { title: "客户列表", route: "/retail-customers" },
        { title: "数据上传", route: "/retail-customers/upload" },
    ],
}
```

`GlobalSidebar.vue` 目前只渲染两级（`v-for="child in getVisibleChildren(config)"` 后直接生成可点击项），需改造：

- `child.children` 存在时渲染分组标题 + 三级项；分组可展开/收起，默认展开。
- 三级项的 `active` 判定改为 `isActive(route)`：`当前路径 === route` 或 `当前路由 meta.activeMenu === route`。
- `getVisibleChildren` 与分组内的可见性过滤逻辑保持一致（沿用 `permission` 规则）。
- 样式沿用原型的 `.nav-subgroup / .nav-child.lvl3`：分组背景略深、三级项左侧小圆点、选中项高亮。

### 2.2 路由

| 路径 | name | 组件 | meta |
|---|---|---|---|
| `/retail-customers` | `RetailCustomerList` | `@/pages/RetailCustomerPage/index.vue` | `module: "trading"`, `permission: "internal"`, `breadcrumb: { title: "客户列表", icon: "bi bi-people" }` |
| `/retail-customers/upload` | `RetailCustomerUpload` | `@/pages/RetailCustomerPage/Upload.vue` | 同上，`title: "数据上传"` |
| `/retail-customers/:id` | `RetailCustomerDetail` | `@/pages/RetailCustomerPage/Detail.vue` | 同上，`title: "客户详情"`，`parentRouteName: "RetailCustomerList"`，`activeMenu: "/retail-customers"` |

### 2.3 页面职责

- **客户列表**：筛选（关键字 / 用户类型 / 签约状态）、分页表格、新建/编辑弹窗、删除确认。表格列：编码、名称、用户类型、是否峰谷、签约状态、已上传天数、最近日期、合计电量、更新时间、操作（查看 / 编辑 / 删除）。
- **客户详情**：基本信息卡片；历史用电数据表格（日期 / 数据来源 / 小时完整性 / 明细（24 列合并表头，默认折叠）/ 日合计 / 导入时间 / 删除）；汇总条（已上传天数、区间、合计、完整性）；勾选多日期批量删除。
- **数据上传**：① 选择客户（远程搜索下拉）② 选择文件格式（交易中心版 / 小程序版，二选一）③ 上传并校验 ④ 校验通过后确认导入 ⑤ 展示该客户已上传日期表格（与详情页同一组件）。

## 3. 数据库设计

### 3.1 表结构

迁移脚本：`scripts/migrations/2026-11-24-retail-customer.sql`

```sql
CREATE TABLE IF NOT EXISTS retail_customer (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_code VARCHAR(64) NOT NULL COMMENT '电力用户编码，创建后不可修改',
    customer_name VARCHAR(200) NOT NULL COMMENT '电力用户名称',
    user_type ENUM('hospital','charging_station','commercial','manufacturing','other')
        NOT NULL COMMENT '用户类型',
    is_peak_valley TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否峰谷：1是 0否',
    signed_status ENUM('signed','unsigned') NOT NULL DEFAULT 'unsigned' COMMENT '签约状态',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_retail_customer_code (customer_code),
    KEY idx_retail_customer_name (customer_name),
    KEY idx_retail_customer_type (user_type),
    KEY idx_retail_customer_signed (signed_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='售电客户档案';

CREATE TABLE IF NOT EXISTS retail_customer_usage_hourly (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id BIGINT UNSIGNED NOT NULL,
    usage_date DATE NOT NULL COMMENT '用电日期',
    hour_index TINYINT UNSIGNED NOT NULL COMMENT '小时序号 0-23，0 表示 00:00-01:00 时段',
    usage_mwh DECIMAL(14,6) NOT NULL COMMENT '该小时用电量（兆瓦时）',
    data_source ENUM('trading_center','miniprogram') NOT NULL COMMENT '来源模板',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_usage_customer_date_hour (customer_id, usage_date, hour_index),
    KEY idx_usage_customer_date (customer_id, usage_date),
    CONSTRAINT fk_usage_customer FOREIGN KEY (customer_id)
        REFERENCES retail_customer (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='售电客户历史用电数据（小时长表）';
```

### 3.2 字段映射

| 用户类型中文 | user_type |
|---|---|
| 医院 | hospital |
| 充电桩 | charging_station |
| 商业 | commercial |
| 制造业 | manufacturing |
| 其他 | other |

| 签约状态中文 | signed_status |
|---|---|
| 已签约 | signed |
| 未签约 | unsigned |

- `is_peak_valley` 前端为「是/否」开关；用户类型选「医院」时前端自动置为「是」，仍允许手动改回「否」。
- `customer_code` 创建后不可修改；编辑接口忽略/拒绝变更。
- 删除客户为硬删除，`ON DELETE CASCADE` 连带删除该客户全部小时数据。
- 不建上传批次表：`data_source` 记录在每条小时数据上，`created_at` 即导入时间。

## 4. API 契约

统一前缀 `/api/retail-customers`，注册在 `app.js`。
统一响应沿用现有风格：成功 `{ success: true, data }`，失败 `{ success: false, error, code? }`。
权限沿用前端 `permission: "internal"`，后端不做额外鉴权（与现有接口一致）。

### 4.1 客户档案

#### GET `/api/retail-customers`

Query：`keyword`（编码/名称模糊）、`user_type`、`signed_status`、`page`（默认 1）、`page_size`（默认 20，最大 100）。

```json
{
  "success": true,
  "data": {
    "total": 4,
    "page": 1,
    "page_size": 20,
    "items": [
      {
        "id": 1,
        "customer_code": "YHJ279959",
        "customer_name": "鹤山市耀晖能源科技有限公司",
        "user_type": "manufacturing",
        "is_peak_valley": 0,
        "signed_status": "signed",
        "usage_day_count": 30,
        "latest_usage_date": "2025-04-30",
        "total_mwh": 214.62,
        "created_at": "2026-11-20 14:20:00",
        "updated_at": "2026-11-20 14:32:00"
      }
    ]
  }
}
```

实现：主表分页查询 + 聚合子查询左连接，避免 N+1。`DECIMAL` 字段在模型层统一 `Number()` 后再返回，避免前端拿到字符串。

```sql
SELECT c.*, u.usage_day_count, u.latest_usage_date, u.total_mwh
FROM retail_customer c
LEFT JOIN (
    SELECT customer_id,
           COUNT(DISTINCT usage_date) AS usage_day_count,
           MAX(usage_date) AS latest_usage_date,
           SUM(usage_mwh) AS total_mwh
    FROM retail_customer_usage_hourly
    GROUP BY customer_id
) u ON u.customer_id = c.id
WHERE ...
ORDER BY c.updated_at DESC
LIMIT ? OFFSET ?
```

#### POST `/api/retail-customers`

Body：`customer_code`（必填、去空格后 1-64 字符）、`customer_name`（必填、1-200）、`user_type`（必填枚举）、`is_peak_valley`（0/1）、`signed_status`（必填枚举）。

- 编码重复：`409`，`code: "CODE_EXISTS"`。
- 成功：`201`，返回 `{ id }`。

#### GET `/api/retail-customers/:id`

返回客户档案 + 汇总：`usage_day_count`、`latest_usage_date`、`earliest_usage_date`、`total_mwh`。不存在 → `404`。

#### PUT `/api/retail-customers/:id`

Body：`customer_name`、`user_type`、`is_peak_valley`、`signed_status`。
若 body 含 `customer_code` 且与现有值不同 → `400`，`code: "CODE_IMMUTABLE"`。成功返回 `{ success: true }`。

#### DELETE `/api/retail-customers/:id`

硬删除（级联）。返回 `{ success: true, data: { deleted_usage_rows: 720 } }`（删除前先统计条数）。

### 4.2 历史用电数据

#### GET `/api/retail-customers/:id/usage`

Query：`page`（默认 1）、`page_size`（默认 20，最大 100）；按 `usage_date DESC` 分页。

```json
{
  "success": true,
  "data": {
    "total_days": 30,
    "page": 1,
    "page_size": 20,
    "summary": {
      "day_count": 30,
      "earliest_date": "2025-04-01",
      "latest_date": "2025-04-30",
      "total_mwh": 214.62
    },
    "items": [
      {
        "usage_date": "2025-04-30",
        "data_source": "trading_center",
        "hours": [1.56045, 0.68022, "...共24个，缺失为 null"],
        "hour_complete": 24,
        "day_total_mwh": 7.4821,
        "created_at": "2026-11-20 14:32:00"
      }
    ]
  }
}
```

- 先分页取 `usage_date` 列表，再按日期集合取小时行，内存按 `hour_index` 归位成 24 元素数组。
- `hour_complete` = 该日实际小时行数（正常应为 24，用于暴露历史脏数据）。
- `day_total_mwh` = 该日 24 小时求和，保留 2 位小数。

#### DELETE `/api/retail-customers/:id/usage`

Body：`{ "dates": ["2025-04-30", "2025-04-29"] }`。

- 日期格式非法 → `400`。
- 成功返回 `{ success: true, data: { deleted_days, deleted_rows } }`。不存在的日期静默跳过。

#### POST `/api/retail-customers/:id/usage/validate`

Content-Type：`multipart/form-data`
字段：`file`（单文件，`.xlsx` / `.xls`，≤10MB）、`format`（`trading_center` | `miniprogram`）。

请求级错误（HTTP 4xx）：

| 场景 | 状态码 | code |
|---|---|---|
| 缺少文件 | 400 | `FILE_MISSING` |
| 扩展名不符 | 400 | `FILE_TYPE_INVALID` |
| 超过 10MB | 413 | `FILE_TOO_LARGE` |
| `format` 非枚举 | 400 | `FORMAT_INVALID` |
| 客户不存在 | 404 | `CUSTOMER_NOT_FOUND` |
| Excel 无法解析 / 空表 | 400 | `FILE_UNREADABLE` |

业务校验结果一律 `200`，用 `valid` 区分：

```json
{
  "success": true,
  "data": {
    "valid": false,
    "token": null,
    "errors": [
      { "code": "INCOMPLETE_HOURS", "message": "2025-04-03 缺少 12:00 的用电量", "location": "第 4 行" },
      { "code": "DATE_NOT_CONTIGUOUS", "message": "2025-04-05 与 2025-04-07 之间缺少 2025-04-06", "location": null }
    ],
    "truncated": false,
    "warnings": []
  }
}
```

通过时：

```json
{
  "success": true,
  "data": {
    "valid": true,
    "token": "f3c9...（32位hex，30分钟有效）",
    "errors": [],
    "truncated": false,
    "warnings": [
      {
        "code": "NAME_MISMATCH",
        "message": "文件中的用户名称“鹤山市耀晖能源科技公司”与档案名称“鹤山市耀晖能源科技有限公司”不一致，将按档案名称导入。"
      }
    ],
    "summary": {
      "customer_code": "YHJ279959",
      "file_customer_name": "鹤山市耀晖能源科技有限公司",
      "data_source": "trading_center",
      "start_date": "2025-04-01",
      "end_date": "2025-04-30",
      "day_count": 30,
      "row_count": 720,
      "total_mwh": 214.62
    }
  }
}
```

`errors` 最多返回 50 条，超出时 `truncated: true`，前端提示「仅展示前 50 条」。

#### POST `/api/retail-customers/:id/usage/import`

Body：`{ "token": "f3c9..." }`（JSON）。

- token 不存在/过期 → `410`，`code: "TOKEN_EXPIRED"`。
- token 所属客户与 `:id` 不符 → `400`，`code: "TOKEN_MISMATCH"`。
- 导入时再次检查日期冲突（防并发）：任一日期已存在 → `409`，`code: "DUPLICATE_DATES"`，返回 `data.conflict_dates`。
- 成功：事务内批量写入，返回：

```json
{ "success": true, "data": { "imported_days": 30, "imported_rows": 720 } }
```

导入成功后 token 立即失效（一次性）。

### 4.3 业务错误码汇总

| code | 含义 | 是否阻塞 |
|---|---|---|
| `FORMAT_MISMATCH` | 表头与所选模板不一致 | 阻塞 |
| `HEADER_ORDER_INVALID` | 小时列表头不是 `00:00`…`23:00` 顺序 | 阻塞 |
| `NO_DATA_ROWS` | 只有表头没有数据 | 阻塞 |
| `CODE_MISSING` | 编码为空 | 阻塞 |
| `CODE_NOT_UNIQUE` | 文件内出现多个不同编码 | 阻塞 |
| `CODE_MISMATCH` | 文件编码与当前客户档案编码不一致 | 阻塞 |
| `NAME_MISMATCH` | 文件名称与档案名称不一致 | 仅警告 |
| `INVALID_DATE` | 日期无法解析或不是合法日历日 | 阻塞 |
| `INVALID_VALUE` | 用电量非数字 / 负数 / 超过 `DECIMAL(14,6)` 上限 | 阻塞 |
| `INCOMPLETE_HOURS` | 某天不足 24 个小时值 | 阻塞 |
| `DUPLICATE_HOUR` | 长表某天同一小时出现多次 | 阻塞 |
| `DATE_NOT_CONTIGUOUS` | 文件内日期断档 | 阻塞 |
| `DUPLICATE_DATES` | 目标客户库中已存在该日期 | 阻塞 |
| `TOO_MANY_DAYS` | 单文件超过 366 天（防误传保护） | 阻塞 |

## 5. Excel 解析与校验规则

### 5.1 模板 A：交易中心下载版（宽表）

表头必须严格为 28 列（去除单元格首尾空格后比较）：

```
序号 | 电力用户编码 | 电力用户名称 | 日期 | 00:00 | 01:00 | ... | 23:00
```

- 第 1-3 列内容不参与校验（`序号` 可为空）。
- 第 4 列日期、后 24 列电量。
- 每行代表一天，24 个电量单元格必须全部有合法数值，缺任一 → `INCOMPLETE_HOURS`（定位到行号 + 小时）。
- 日期样例为字符串 `20250401`；同时兼容 `2025-04-01`、`2025/04/01`、Excel 序列号和 `Date` 对象。
- 表头若出现 `0:00`、`00`、`24:00` 等 → `FORMAT_MISMATCH`。

### 5.2 模板 B：小程序下载版（长表）

表头必须严格为 6 列：

```
序号 | 电力用户编码 | 电力用户名称 | 用电日期 | 分时 | 实际用电量（兆瓦时）
```

- 表头括号做全角/半角归一化，`实际用电量(兆瓦时)` 也接受。
- 按 `用电日期` 分组，每天必须恰好 24 行，`分时` 覆盖 `00:00`…`23:00` 各一次；缺失 → `INCOMPLETE_HOURS`，重复 → `DUPLICATE_HOUR`。
- 允许行在文件中乱序，只要分组后完整。
- 某天出现 23 行或 25 行均拒绝。

### 5.3 通用校验顺序

1. 文件可解析、首个工作表有表头 → 否则 `FILE_UNREADABLE`。
2. 选定的 `format` 与表头匹配 → 否则 `FORMAT_MISMATCH`。
3. 跳过全空行（所有单元格为空字符串/null），其余为数据行。
4. 数据行 > 0 → 否则 `NO_DATA_ROWS`。
5. 逐行解析日期与电量，收集 `INVALID_DATE` / `INVALID_VALUE`。
6. 编码：所有数据行编码去空格后必须一致 → `CODE_MISSING` / `CODE_NOT_UNIQUE`；且等于档案编码 → `CODE_MISMATCH`。
7. 名称：文件内名称一致；与档案不一致 → `NAME_MISMATCH`（warning）。
8. 按日检查 24 小时完整性。
9. 日期连续性：日期去重排序后相邻差必须为 1 天；断档合并为一条错误（列出前 5 个缺口）。
10. 天数 ≤ 366 → 否则 `TOO_MANY_DAYS`。
11. 查库：该客户已存在的日期 → `DUPLICATE_DATES`（列出全部冲突日期）。
12. 全部通过才生成 token 与 `summary`。

数值规则：`Number(value)` 必须有限、`>= 0`、`<= 99999999.999999`；存储前 `Math.round(v * 1e6) / 1e6`（保留 6 位）。

模板匹配只看表头，不看文件名/扩展名；用户选错模板会被 `FORMAT_MISMATCH` 拦下，并在错误信息中提示「该文件看起来是交易中心版/小程序版」——由表头特征判定。

## 6. 后端实现

### 6.1 新增文件

| 文件 | 职责 |
|---|---|
| `scripts/migrations/2026-11-24-retail-customer.sql` | 建表 |
| `models/RetailCustomer.js` | 档案 CRUD、分页筛选、汇总查询 |
| `models/RetailCustomerUsage.js` | 日期分页、小时行读写、批量删除、冲突日期查询、事务批量插入 |
| `services/retailUsageExcel.js` | 表头识别、两种模板解析、日期/数值解析、校验（纯函数导出，便于单测） |
| `services/retailUsageTokenStore.js` | 校验通过后的内存缓存（token → 规范化小时行），TTL 30 分钟 |
| `middlewares/retailUsageUpload.js` | `multer.memoryStorage()`，单文件 ≤10MB，`.xlsx/.xls` |
| `controllers/retailCustomer.js` | 档案接口参数校验与异常映射 |
| `controllers/retailCustomerUsage.js` | 校验/导入/日期列表/删除接口 |
| `routes/retailCustomer.js` | `/api/retail-customers` 全部路由 |
| `app.js` | `app.use("/api/retail-customers", retailCustomerRouter)` |

### 6.2 解析器接口

`services/retailUsageExcel.js` 导出：

```js
parseWorkbook(buffer, format) -> {
  ok: boolean,
  format,                      // 实际识别结果
  days: [{ date: "YYYY-MM-DD", hours: [24个 number|null] }],
  raw: { header, dataRowCount },
  errors: [{ code, message, location }],
  warnings: []
}

validateUsage({ days, customer }) -> { errors, warnings, summary }
```

`parseWorkbook` 只负责结构解析，`validateUsage` 只负责业务规则，均为纯函数，便于单测。

### 6.3 token 缓存

`services/retailUsageTokenStore.js`：

- `Map<token, { customerId, dataSource, days, summary, expiresAt }>`。
- `put(entry)` 返回 32 位 hex token；`take(token)` 取出后立即删除（导入成功/失败都失效）。
- TTL 30 分钟，`setInterval` 每 5 分钟清理过期项，`unref()` 避免阻塞进程退出。
- 条目上限 200，超出移除最早一条，防止内存膨胀。

### 6.4 导入事务

```
BEGIN
  再次校验日期冲突（SELECT DISTINCT usage_date ... IN (...)）
  有冲突 → ROLLBACK，409 DUPLICATE_DATES
  按 500 行一批 INSERT INTO retail_customer_usage_hourly (...)
COMMIT
```

唯一键 `(customer_id, usage_date, hour_index)` 兜底：捕获 `ER_DUP_ENTRY` → 回滚 → `409 DUPLICATE_DATES`。

### 6.5 依赖

沿用现有 `node-xlsx`（`services/excel.js` 已在用）与 `mysql2/promise` 连接池（`config/db.js`，`dateStrings: true`），不新增依赖。

## 7. 前端实现

### 7.1 目录

```
src/pages/RetailCustomerPage/
├── index.vue          # 客户列表
├── Detail.vue         # 客户详情
├── Upload.vue         # 数据上传
├── api.js             # 全部接口封装
└── components/
    ├── CustomerFormDialog.vue   # 新建/编辑弹窗
    └── UsageTable.vue           # 历史用电数据表（详情页与上传页复用）
```

### 7.2 api.js

```js
export const listCustomers = (params) => request.get("/api/retail-customers", { params });
export const getCustomer = (id) => request.get(`/api/retail-customers/${id}`);
export const createCustomer = (data) => request.post("/api/retail-customers", data);
export const updateCustomer = (id, data) => request.put(`/api/retail-customers/${id}`, data);
export const deleteCustomer = (id) => request.delete(`/api/retail-customers/${id}`);
export const listUsage = (id, params) => request.get(`/api/retail-customers/${id}/usage`, { params });
export const deleteUsage = (id, dates) => request.delete(`/api/retail-customers/${id}/usage`, { data: { dates } });
export const validateUsage = (id, formData) => request.post(`/api/retail-customers/${id}/usage/validate`, formData);
export const importUsage = (id, token) => request.post(`/api/retail-customers/${id}/usage/import`, { token });
```

`request` 拦截器返回完整响应对象，调用方统一取 `res.data.data`。

### 7.3 历史用电数据表（24 列明细）

Element Plus 的 `el-table` 分组表头在「子列全部隐藏」时行为不可靠，因此该表使用**原生 `<table>`**（其余页面仍用 Element Plus）：

- 两行表头：
  - 第一行：勾选、用电日期、数据来源、小时完整性、`<th :colspan="detailOpen ? 24 : 1" class="detail-head" @click="detailOpen = !detailOpen">明细</th>`、日合计、导入时间、操作。
  - 第二行：`<th v-for="h in 24" v-if="detailOpen">`，列名 `0`…`23`。
- 表体：`<td v-for="h in 24" v-if="detailOpen">{{ formatHour(row.hours[h]) }}</td>`，插在小时完整性与日合计之间。
- 默认 `detailOpen = false`；展开时箭头旋转、表头文案变「明细（0-23点）」。
- 数值展示：小时值最多 6 位小数并去掉末尾 0；日合计 2 位小数。
- 勾选（表头全选 + 行勾选）控制「删除选中日期」批量操作，`el-popconfirm` 二次确认。
- 组件 props：`customerId`、`showImportTime`（详情页 `true`，上传页 `false`）、`refreshKey`；删除/导入后由父页面递增 `refreshKey` 触发重新拉取。

### 7.4 上传页交互

1. 客户下拉远程搜索（`listCustomers({ keyword, page_size: 20 })`），选中后展示档案标签与已上传天数。
2. 格式卡片二选一，默认「交易中心下载版」；未选客户或未选文件时禁用「开始校验」。
3. 选择文件后展示文件名/大小，点击「开始校验」调用 validate：
   - `valid=false`：红色错误块，逐条列出 `errors`，`truncated` 时提示仅展示前 50 条；可「重新选择文件」。
   - `valid=true`：绿色通过块 + 汇总（编码、日期区间、天数/条数、总电量）+ 黄色警告（名称不一致）；「确认导入」按钮调用 import。
4. 导入成功：ElMessage 成功提示，刷新第 ⑤ 步已上传日期表格；若来自详情页「上传数据」入口，可选跳回详情页。
5. 校验 token 有效期 30 分钟，超时后导入返回 `410`，前端提示「校验结果已过期，请重新校验」。

## 8. 边界与错误处理

| 场景 | 处理 |
|---|---|
| 上传空 Excel / 只有表头 | `FILE_UNREADABLE` 或 `NO_DATA_ROWS`，整批拒绝 |
| 选错模板 | `FORMAT_MISMATCH`，提示实际识别到的模板类型 |
| 文件混入多个客户编码 | `CODE_NOT_UNIQUE`，整批拒绝 |
| 文件编码与当前客户不一致 | `CODE_MISMATCH`，整批拒绝 |
| 名称不一致 | 仅警告，按档案名称入库 |
| 某天缺小时 | 列出日期 + 缺失小时（宽表定位到行号），整批拒绝 |
| 日期断档 | 列出缺口，整批拒绝 |
| 文件中含已存在日期 | `DUPLICATE_DATES`，列出全部冲突日期，整批拒绝 |
| 校验后 30 分钟未导入 | `TOKEN_EXPIRED`，需重新校验 |
| 校验后被他人导入同日期 | 导入时二次检查 → `409`，整批回滚 |
| 删除客户 | 硬删除 + 级联，二次确认弹窗显示客户名与已上传天数 |
| 单日 24 小时值全为 0 | 合法，允许导入 |
| 电量为负数 | `INVALID_VALUE` |

## 9. 测试

1. 单元测试 `tests/retailUsageExcel.test.js`：
   - 两种模板表头识别，选错模板返回 `FORMAT_MISMATCH`
   - 宽表缺一个小时值 → `INCOMPLETE_HOURS`
   - 长表 23 行 / 重复小时 → `INCOMPLETE_HOURS` / `DUPLICATE_HOUR`
   - 日期 `20250401` / `2025-04-01` / Excel 序列号解析一致
   - 日期断档识别与缺口文案
   - 编码不一致、多编码、名称不一致（警告）
   - 负数 / 非数字 → `INVALID_VALUE`
   - 单日全 0 合法
2. 接口联调（用两个样例文件）：
   - 列表/新建/编辑/删除；编码重复 409；编码不可改 400
   - validate 通过返回 token 与汇总；重复日期返回 `DUPLICATE_DATES`
   - import 成功 720 条；token 复用 410；跨客户 token 400
   - 详情 usage 返回 24 元素 `hours`、`hour_complete=24`、日合计正确
   - 按日期删除后列表汇总同步变化
3. 前端验证：
   - 侧边栏三级展开/选中态（详情页高亮「客户列表」）
   - 明细列默认折叠、点击展开 24 列、再次折叠，表头与表体对齐
   - 上传页成功/失败/警告三种状态展示
   - 删除客户后列表刷新

## 10. 不做的事

- 不做上传批次表、上传历史记录
- 不做用电数据的手工新增/修改，只支持按日期删除后重传
- 不做多 Sheet、多客户文件、跨文件日期连续性校验
- 不做文件归档存储（解析后即丢弃原始文件）
- 不做后端鉴权、限流、操作日志（沿用现有策略）
- 不做数据导出、图表展示
- 不改造其他模块的表格或侧边栏行为
