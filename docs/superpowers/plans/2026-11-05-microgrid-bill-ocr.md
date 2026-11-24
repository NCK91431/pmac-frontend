# 微电网收益模拟 · 电费单平段电价识别 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development`（推荐）或 `executing-plans` 逐任务执行本计划。步骤使用 `- [ ]` 复选框跟踪。

**Goal:** 按 spec `docs/superpowers/specs/2026-11-05-microgrid-bill-ocr-design.md`，把电费单从「仅预览」升级为「自动识别平段电价 → 回填参数 → 参与测算」，并让电费单图片彻底退出测算链路（不落盘、不传算法）。

**Architecture:** 新增 `POST /api/parse-electric-bill`：multer 内存收图 → sharp 压缩 → DeepSeek 多模态 → 规范化三字段。主测算接口只收 `params + dataZip`。前端把表单、上传、识别、任务状态统一收敛到新增 Pinia store。

**Tech Stack:** Express 5、multer 2、sharp、axios、Node `node:test`；Vue 3、Pinia 3（options 风格）、axios（`@/utils/request`）。

**约定说明：**
- 直接在现有工作区实施（`/Users/guansiyu/Desktop/backend-code` 与 `/Users/guansiyu/Desktop/frontend-code`）。
- 本项目约定不主动 `git commit`；每个任务末尾只做验证，提交由用户自行决定。
- 本地默认 Node 为 v16，但项目 engines 要求 20.19.0。所有后端命令统一使用：

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH
```

---

## 文件结构

**后端（`/Users/guansiyu/Desktop/backend-code`）**

| 文件 | 动作 | 责任 |
|---|---|---|
| `services/billOcrService.js` | 新建 | 图片压缩、模型调用、JSON 清洗、结果规范化（纯函数导出供测试） |
| `middlewares/billOcrUpload.js` | 新建 | 内存 multer，单文件 ≤5MB，仅 jpg/jpeg/png |
| `controllers/billOcr.js` | 新建 | 参数校验、统一错误映射 |
| `routes/billOcr.js` | 新建 | `POST /api/parse-electric-bill` |
| `tests/billOcr.test.js` | 新建 | 规范化与压缩纯函数单测 |
| `middlewares/microgridUpload.js` | 修改 | 只保留 `dataZip` |
| `controllers/microgrid.js` | 修改 | 不再收图、不再写 `image_url` |
| `services/microgridAlgorithm.js` | 修改 | 请求体移除 `image_url` |
| `models/MicrogridSimulation.js` | 修改 | `updateFiles` 只更新 ZIP 字段 |
| `app.js` | 修改 | 挂载识别路由 |
| `package.json` | 修改 | 新增 `sharp`、`test:bill-ocr` 脚本 |

**前端（`/Users/guansiyu/Desktop/frontend-code`）**

| 文件 | 动作 | 责任 |
|---|---|---|
| `src/store/microgridSimulation.js` | 新建 | 表单、上传、识别、任务状态与轮询 |
| `src/pages/MicrogridPage/Simulation/api.js` | 修改 | 新增 `parseElectricBill` |
| `src/pages/MicrogridPage/Simulation/index.vue` | 修改 | 读取 store、识别结果展示、生成按钮门禁 |

---

## Task 1: 安装 sharp 与测试脚本

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/package.json`

- [ ] **Step 1: 安装 sharp（必须用 Node 20）**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm install sharp@^0.33.5
```

Expected: `package.json` 的 `dependencies` 出现 `"sharp": "^0.33.5"`，命令退出码 0。

- [ ] **Step 2: 新增测试脚本**

把 `package.json` 的 `scripts` 改为：

```json
{
  "start": "node app.js",
  "dev": "nodemon app.js",
  "test": "node --test tests/signature.test.js",
  "test:bill-ocr": "node --test tests/billOcr.test.js"
}
```

保留原有 `test` 不变，避免影响既有签名测试。

- [ ] **Step 3: 验证 sharp 可加载**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node -e "console.log(require('sharp').versions.vips)"
```

Expected: 打印一个版本号（例如 `8.15.x`），无报错。

---

## Task 2: 识别结果规范化纯函数（TDD）

**Files:**
- Create: `/Users/guansiyu/Desktop/backend-code/tests/billOcr.test.js`
- Create: `/Users/guansiyu/Desktop/backend-code/services/billOcrService.js`

- [ ] **Step 1: 先写失败的测试**

创建 `tests/billOcr.test.js`：

```js
const { test } = require("node:test");
const assert = require("node:assert");
const {
    cleanJson,
    normalizeBillResult,
} = require("../services/billOcrService");

test("cleanJson 去除 ``` 包裹并截取首个 JSON 对象", () => {
    const text = '以下是结果：\n```json\n{"energy_price_flat":0.1}\n```\n以上。';
    assert.strictEqual(cleanJson(text), '{"energy_price_flat":0.1}');
});

test("normalizeBillResult 只保留 (平) 结尾项目并重算合计", () => {
    const result = normalizeBillResult({
        energy_price_flat: 0.375644,
        flat_detail_list: [
            { item_name: "电能电费(平)", price: 0.375644 },
            { item_name: "输配电电费（平）", price: "0.1216" },
            { item_name: "上网环节线损电费(平)", price: 0.0149 },
            { item_name: "系统运行费用(平)", price: 0.0508 },
            { item_name: "电能电费(峰)", price: 1.2 },
            { item_name: " 尖峰电费(平) ", price: null },
        ],
    });
    assert.deepStrictEqual(result.flat_detail_list, [
        { item_name: "电能电费(平)", price: 0.375644 },
        { item_name: "输配电电费（平）", price: 0.1216 },
        { item_name: "上网环节线损电费(平)", price: 0.0149 },
        { item_name: "系统运行费用(平)", price: 0.0508 },
        { item_name: "尖峰电费(平)", price: null },
    ]);
    assert.strictEqual(result.energy_price_flat, 0.375644);
    assert.strictEqual(result.flat_total_price, 0.562944);
});

test("无 (平) 项目时返回空明细、null 与 0", () => {
    const result = normalizeBillResult({
        flat_detail_list: [{ item_name: "基本电费", price: 30 }],
    });
    assert.deepStrictEqual(result.flat_detail_list, []);
    assert.strictEqual(result.energy_price_flat, null);
    assert.strictEqual(result.flat_total_price, 0);
});

test("非法 price 归为 null 且不计入合计", () => {
    const result = normalizeBillResult({
        flat_detail_list: [
            { item_name: "电能电费(平)", price: "abc" },
            { item_name: "输配电电费(平)", price: 0.1 },
        ],
    });
    assert.strictEqual(result.flat_detail_list[0].price, null);
    assert.strictEqual(result.energy_price_flat, null);
    assert.strictEqual(result.flat_total_price, 0.1);
});

test("明细缺失电能电费时回退模型返回的 energy_price_flat", () => {
    const result = normalizeBillResult({
        energy_price_flat: "0.3",
        flat_detail_list: [{ item_name: "输配电电费(平)", price: 0.2 }],
    });
    assert.strictEqual(result.energy_price_flat, 0.3);
});

test("合计保留 8 位小数精度", () => {
    const result = normalizeBillResult({
        flat_detail_list: [
            { item_name: "A(平)", price: 0.1 },
            { item_name: "B(平)", price: 0.2 },
        ],
    });
    assert.strictEqual(result.flat_total_price, 0.3);
});

test("原始数据非对象时按空明细处理", () => {
    const result = normalizeBillResult(null);
    assert.deepStrictEqual(result.flat_detail_list, []);
    assert.strictEqual(result.energy_price_flat, null);
    assert.strictEqual(result.flat_total_price, 0);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run test:bill-ocr
```

Expected: FAIL，报错包含 `Cannot find module '../services/billOcrService'`。

- [ ] **Step 3: 写最小实现**

创建 `services/billOcrService.js`：

```js
/* 电费单平段电价识别：结果清洗与规范化（纯函数，便于单测） */

function toPrice(value) {
    if (value === null || value === undefined || value === "") return null;
    const num =
        typeof value === "number"
            ? value
            : Number(String(value).replace(/,/g, "").trim());
    return Number.isFinite(num) ? num : null;
}

function isFlatItem(name) {
    return /(?:\(平\)|（平）)$/.test(name);
}

/* 去掉 ```json 等代码标记，截取首个大括号对象 */
function cleanJson(text) {
    if (typeof text !== "string") return "";
    const cleaned = text.replace(/```[a-zA-Z]*/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return "";
    return cleaned.slice(start, end + 1);
}

/* 过滤 (平) 项目、校正电价类型、重算合计（后端覆盖模型返回值） */
function normalizeBillResult(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const list = Array.isArray(source.flat_detail_list)
        ? source.flat_detail_list
        : [];

    const flatDetailList = list
        .map((item) => {
            const name =
                typeof item?.item_name === "string" ? item.item_name.trim() : "";
            if (!name || !isFlatItem(name)) return null;
            return { item_name: name, price: toPrice(item.price) };
        })
        .filter(Boolean);

    const energyItem = flatDetailList.find(
        (item) =>
            item.item_name === "电能电费(平)" ||
            item.item_name === "电能电费（平）"
    );
    const energyPrice =
        energyItem && energyItem.price != null
            ? energyItem.price
            : toPrice(source.energy_price_flat);

    const total = flatDetailList
        .filter((item) => item.price != null)
        .reduce((sum, item) => sum + item.price, 0);

    return {
        energy_price_flat: energyPrice,
        flat_detail_list: flatDetailList,
        flat_total_price: Number(total.toFixed(8)),
    };
}

module.exports = { cleanJson, normalizeBillResult };
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run test:bill-ocr
```

Expected: 7 个测试全部 PASS。

---

## Task 3: 图片压缩与模型调用

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/services/billOcrService.js`
- Modify: `/Users/guansiyu/Desktop/backend-code/tests/billOcr.test.js`

- [ ] **Step 1: 追加压缩测试（先失败）**

在 `tests/billOcr.test.js` 顶部把 import 改为：

```js
const sharp = require("sharp");
const {
    cleanJson,
    normalizeBillResult,
    compressImage,
} = require("../services/billOcrService");
```

在文件末尾追加：

```js
test("compressImage 限制宽度 1400px 且压缩到 200KB 以内", async () => {
    const input = await sharp({
        create: {
            width: 3000,
            height: 2000,
            channels: 3,
            background: "#ffffff",
        },
    })
        .png()
        .toBuffer();

    const output = await compressImage(input);
    const meta = await sharp(output).metadata();
    assert.ok(meta.width <= 1400, `宽度应不超过 1400，实际 ${meta.width}`);
    assert.ok(
        output.length <= 200 * 1024,
        `体积应不超过 200KB，实际 ${output.length}`
    );
});
```

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run test:bill-ocr
```

Expected: FAIL，报错包含 `compressImage is not a function`。

- [ ] **Step 2: 实现压缩与模型调用**

把 `services/billOcrService.js` 顶部（原有第一行注释之后）改为：

```js
const axios = require("axios");
const sharp = require("sharp");

const OCR_BASE_URL = (
    process.env.BILL_OCR_BASE_URL || "https://api.deepseek.com"
).replace(/\/+$/, "");
const OCR_URL = /\/chat\/completions$/.test(OCR_BASE_URL)
    ? OCR_BASE_URL
    : `${OCR_BASE_URL}/chat/completions`;
const OCR_MODEL = process.env.BILL_OCR_MODEL || "deepseek-flash";
const OCR_API_KEY =
    process.env.BILL_OCR_API_KEY || process.env.DEEPSEEK_API_KEY || "";
const OCR_TIMEOUT = 90000;
const MAX_WIDTH = 1400;
const TARGET_SIZE = 200 * 1024;

const SYSTEM_PROMPT = `你是南方电网电费单解析器，只解析图片里【电费信息 Electricity Bill Information】这个表格。
任务：
1. 找出表格内【项目】这一列，所有项目名称末尾带有"(平)"的行；
2. 提取每一条的【项目名称】、【电价】（元/千瓦时这一列，不要读取金额列）；
3. 单独取出项目名称等于 "电能电费(平)" 的电价，赋值给 energy_price_flat。

输出硬性要求：
只返回标准JSON，禁止任何解释、前言、markdown、\`\`\`代码标记，不要多余文字。
JSON的顶级key严格使用英文：energy_price_flat、flat_detail_list、flat_total_price
明细内key：item_name（项目中文名称）、price（电价）
格式模板：
{
  "energy_price_flat": 数字或null,
  "flat_detail_list": [
    {"item_name":"xxx(平)","price":数字或null}
  ],
  "flat_total_price": 数字或null
}
缺失识别的数据填 null，电价使用数字类型，不要字符串，保留单据上原始小数位数。`;
```

在 `normalizeBillResult` 之后、`module.exports` 之前追加：

```js
async function resizeToJpeg(buffer, quality) {
    return sharp(buffer)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality })
        .toBuffer();
}

/* 最长边 1400px；超过 200KB 时依次把质量降到 60、50 */
async function compressImage(buffer) {
    let output = await resizeToJpeg(buffer, 70);
    for (const quality of [60, 50]) {
        if (output.length <= TARGET_SIZE) break;
        output = await resizeToJpeg(buffer, quality);
    }
    return output;
}

/* 压缩 → base64 data URI → 多模态对话 → 清洗 → 规范化 */
async function callBillOcr(imageBuffer) {
    if (!OCR_API_KEY) throw new Error("电费单识别密钥未配置");

    const compressed = await compressImage(imageBuffer);
    const dataUri = `data:image/jpeg;base64,${compressed.toString("base64")}`;

    const payload = {
        model: OCR_MODEL,
        temperature: 0.01,
        stream: false,
        messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
                role: "user",
                content: [
                    {
                        type: "text",
                        text: "请解析这张南方电网电费通知单，只输出 JSON。",
                    },
                    {
                        type: "image_url",
                        image_url: { url: dataUri, detail: "auto" },
                    },
                ],
            },
        ],
    };

    const response = await axios.post(OCR_URL, payload, {
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OCR_API_KEY}`,
        },
        timeout: OCR_TIMEOUT,
        validateStatus: (status) => status >= 200 && status < 300,
    });

    const content = response.data?.choices?.[0]?.message?.content || "";
    if (!content) throw new Error("模型未返回内容");

    let parsed;
    try {
        parsed = JSON.parse(cleanJson(content));
    } catch (err) {
        console.error("[billOcr] 模型原始返回:", content);
        throw new Error("电费单识别解析失败");
    }
    return normalizeBillResult(parsed);
}
```

把 `module.exports` 改为：

```js
module.exports = { cleanJson, normalizeBillResult, compressImage, callBillOcr };
```

- [ ] **Step 3: 运行测试确认通过**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run test:bill-ocr
```

Expected: 8 个测试全部 PASS。

- [ ] **Step 4: 语法检查**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check services/billOcrService.js
```

Expected: 无输出，退出码 0。

---

## Task 4: 识别上传中间件

**Files:**
- Create: `/Users/guansiyu/Desktop/backend-code/middlewares/billOcrUpload.js`

- [ ] **Step 1: 创建内存上传中间件**

```js
/* 电费单识别上传：内存存储，不落盘 */
const multer = require("multer");

const MAX_BILL_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png"];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BILL_SIZE, files: 1 },
    fileFilter: (req, file, cb) => {
        const mimeOk = ALLOWED_TYPES.includes(file.mimetype);
        const extOk = /\.(jpg|jpeg|png)$/i.test(file.originalname || "");
        if (mimeOk && extOk) return cb(null, true);
        cb(new Error("电费单只支持 JPG/PNG 图片"), false);
    },
});

/* 统一映射 400 / 413 / 415，响应体与需求文档一致：{"error":"..."} */
function handleUpload(req, res, next) {
    upload.single("billImage")(req, res, (err) => {
        if (!err) return next();
        if (err instanceof multer.MulterError) {
            const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
            const message =
                err.code === "LIMIT_FILE_SIZE"
                    ? "电费单图片不得超过 5MB"
                    : `文件上传失败: ${err.message}`;
            return res.status(status).json({ error: message });
        }
        return res
            .status(415)
            .json({ error: err.message || "电费单只支持 JPG/PNG 图片" });
    });
}

module.exports = { handleUpload, MAX_BILL_SIZE };
```

- [ ] **Step 2: 语法检查**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check middlewares/billOcrUpload.js
```

Expected: 无输出，退出码 0。

---

## Task 5: 识别控制器、路由与挂载

**Files:**
- Create: `/Users/guansiyu/Desktop/backend-code/controllers/billOcr.js`
- Create: `/Users/guansiyu/Desktop/backend-code/routes/billOcr.js`
- Modify: `/Users/guansiyu/Desktop/backend-code/app.js`

- [ ] **Step 1: 创建控制器**

```js
/* 电费单平段电价识别接口 */
const { callBillOcr } = require("../services/billOcrService");

/* POST /api/parse-electric-bill */
async function parseBill(req, res) {
    const file = req.file;
    if (!file) {
        return res.status(400).json({ error: "请上传电费单图片 billImage" });
    }

    try {
        const result = await callBillOcr(file.buffer);
        res.json(result);
    } catch (err) {
        console.error("[billOcr] 识别失败:", err.message);
        res.status(500).json({ error: "电费单识别解析失败" });
    }
}

module.exports = { parseBill };
```

- [ ] **Step 2: 创建路由**

```js
/* 电费单识别路由（公开接口） */
const express = require("express");
const router = express.Router();
const { handleUpload } = require("../middlewares/billOcrUpload");
const { parseBill } = require("../controllers/billOcr");

router.post("/", handleUpload, parseBill);

module.exports = router;
```

- [ ] **Step 3: 在 app.js 挂载**

在 `const microgridRouter = require("./routes/microgrid"); // 微电网收益模拟` 之后加一行：

```js
const billOcrRouter = require("./routes/billOcr"); // 电费单平段电价识别
```

在 `app.use("/api/microgrid/simulation", microgridRouter); // 微电网收益模拟` 之后加一行：

```js
app.use("/api/parse-electric-bill", billOcrRouter); // 电费单平段电价识别
```

同时把静态目录注释改为：

```js
// 用户上传文件静态访问（微电网收益模拟的负荷数据 ZIP）
```

- [ ] **Step 4: 语法检查**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check app.js && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check controllers/billOcr.js && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check routes/billOcr.js
```

Expected: 三个文件均无输出、退出码 0。

- [ ] **Step 5: 启动后端做接口冒烟**

Run（新终端，保持运行）：

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm start
```

Expected: 日志出现 `服务器运行在 http://localhost:3001`。

再用任意一张真实电费单图片：

```bash
curl -s -X POST http://localhost:3001/api/parse-electric-bill -F "billImage=@/path/to/bill.jpg"
```

Expected: 返回只含 `energy_price_flat` / `flat_detail_list` / `flat_total_price` 三个 key 的 JSON；日志无异常。

异常冒烟：

```bash
curl -s -X POST http://localhost:3001/api/parse-electric-bill
```

Expected: `{"error":"请上传电费单图片 billImage"}`，HTTP 400。

> 若模型名返回 400/404，把 `.env` 增加 `BILL_OCR_MODEL=<可用多模态模型>` 后重启；代码无需改动。

---

## Task 6: 主测算链路移除电费单图片

**Files:**
- Modify: `/Users/guansiyu/Desktop/backend-code/middlewares/microgridUpload.js`
- Modify: `/Users/guansiyu/Desktop/backend-code/controllers/microgrid.js`
- Modify: `/Users/guansiyu/Desktop/backend-code/services/microgridAlgorithm.js`
- Modify: `/Users/guansiyu/Desktop/backend-code/models/MicrogridSimulation.js`

- [ ] **Step 1: 上传中间件只保留 dataZip**

把 `middlewares/microgridUpload.js` 全文替换为：

```js
/* 微电网收益模拟上传中间件：负荷数据 ZIP */
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadRoot =
    process.env.MICROGRID_UPLOAD_ROOT ||
    path.join(process.cwd(), "user_uploads");
const tmpDir = path.join(uploadRoot, "_tmp");

if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, tmpDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(
            null,
            `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`
        );
    },
});

const fileFilter = (req, file, cb) => {
    if (file.fieldname !== "dataZip") {
        return cb(new Error("不支持的文件字段"), false);
    }
    const isZipExt = path.extname(file.originalname).toLowerCase() === ".zip";
    const isZipMime =
        file.mimetype === "application/zip" ||
        file.mimetype === "application/x-zip-compressed";
    if (isZipExt || isZipMime) return cb(null, true);
    cb(new Error("负荷数据只支持 ZIP 压缩包"), false);
};

const upload = multer({
    storage,
    fileFilter,
    // 算法契约：ZIP 单包上限 100MiB
    limits: { fileSize: 100 * 1024 * 1024, files: 1 },
});

module.exports = {
    uploadRoot,
    tmpDir,
    fields: upload.fields([{ name: "dataZip", maxCount: 1 }]),
};
```

- [ ] **Step 2: 控制器不再收图**

把 `controllers/microgrid.js` 中的 `runTask` 改为：

```js
/* 异步执行测算：running -> success / failed */
async function runTask(id, confirmations) {
    try {
        const record = await MicrogridSimulation.findById(id);
        if (!record) return;

        await MicrogridSimulation.updateStatus(id, "running");
        const report = await submitTask({
            id,
            params: record.params,
            confirmations,
            zipUrl: record.zip_url,
        });
        await MicrogridSimulation.updateReport(id, report);
        console.log(`微电网收益测算完成，任务 ${id}`);
    } catch (err) {
        const reason = err.details || err.message || "测算失败";
        console.error(`微电网收益测算失败，任务 ${id}:`, reason);
        await MicrogridSimulation.updateStatus(id, "failed", reason).catch(
            () => {}
        );
    }
}
```

把 `createSimulation` 开头改为：

```js
async function createSimulation(req, res) {
    const dataZip = pickFile(req.files, "dataZip");

    if (!dataZip) {
        await cleanupTmp(req.files);
        return res.status(400).json({
            success: false,
            error: "请上传负荷数据 ZIP",
        });
    }
```

把文件落盘段落改为：

```js
    try {
        const targetDir = path.join(uploadRoot, String(id));
        await fs.promises.mkdir(targetDir, { recursive: true });

        // 保留原始文件名；缺失时才回退为 data.zip
        const zipName = safeFileName(dataZip.originalname, "data.zip");
        await moveFile(dataZip.path, path.join(targetDir, zipName));

        await MicrogridSimulation.updateFiles(id, {
            zipPath: `${id}/${zipName}`,
            zipUrl: `${publicBase}/${id}/${encodeURIComponent(zipName)}`,
        });
    } catch (err) {
```

其余（`catch` 内容、响应、`setImmediate`）保持不变。

- [ ] **Step 3: 算法请求体移除 image_url**

把 `services/microgridAlgorithm.js` 中 `submitTask` 的定义与 payload 改为：

```js
/**
 * 提交测算任务
 * @param {{ id: number, params: object, confirmations: object, zipUrl: string }} task
 * @returns {Promise<object>} 收益报告（算法契约 JSON）
 */
async function submitTask({ id, params, confirmations, zipUrl }) {
    const payload = {
        request_id: id,
        params,
        zip_url: zipUrl,
        settlement_price_url: SETTLEMENT_PRICE_URL,
        data_confirmations: confirmations,
    };
```

后续逻辑保持不变。

- [ ] **Step 4: 模型只更新 ZIP 字段**

把 `models/MicrogridSimulation.js` 的 `updateFiles` 改为：

```js
    static async updateFiles(id, { zipPath, zipUrl }) {
        const sql = `
            UPDATE microgrid_simulation
            SET zip_path = ?, zip_url = ?
            WHERE id = ?
        `;
        await db.query(sql, [zipPath, zipUrl, id]);
    }
```

- [ ] **Step 5: 语法与残留检查**

Run:

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check controllers/microgrid.js && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check services/microgridAlgorithm.js && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check models/MicrogridSimulation.js && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --check middlewares/microgridUpload.js
```

Expected: 全部无输出、退出码 0。

Run:

```bash
grep -rn "image_url\|imageUrl\|billImage" controllers/microgrid.js services/microgridAlgorithm.js models/MicrogridSimulation.js middlewares/microgridUpload.js
```

Expected: 无任何匹配（退出码 1 属于正常“无匹配”）。

---

## Task 7: 前端识别接口

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/MicrogridPage/Simulation/api.js`

- [ ] **Step 1: 增加 parseElectricBill 并更新注释**

把 `api.js` 全文改为：

```js
/* 微电网收益模拟接口 */
import request from "@/utils/request";

/* 识别电费单平段电价：multipart/form-data，字段 billImage */
export function parseElectricBill(formData) {
    return request.post("/api/parse-electric-bill", formData, {
        timeout: 90000,
    });
}

/* 提交测算任务：multipart/form-data，包含 params / confirmations / dataZip */
export function submitSimulation(formData) {
    return request.post("/api/microgrid/simulation", formData, {
        timeout: 600000,
    });
}

/* 查询任务状态与报告 */
export function fetchSimulation(id) {
    return request.get(`/api/microgrid/simulation/${id}`);
}
```

- [ ] **Step 2: 入口自检**

Run:

```bash
grep -n "parseElectricBill" src/pages/MicrogridPage/Simulation/api.js
```

Expected: 命中 `export function parseElectricBill`。

---

## Task 8: 新增 Pinia store

**Files:**
- Create: `/Users/guansiyu/Desktop/frontend-code/src/store/microgridSimulation.js`

- [ ] **Step 1: 创建 store**

```js
/* 微电网收益模拟：参数、上传、电费单识别与任务状态统一管理 */
import { defineStore } from "pinia";
import {
    submitSimulation,
    fetchSimulation,
    parseElectricBill,
} from "@/pages/MicrogridPage/Simulation/api";

const MAX_BILL_SIZE = 5 * 1024 * 1024;
const MAX_ZIP_SIZE = 100 * 1024 * 1024;
/* 算法契约：单任务总预算 40 分钟，前端轮询 3 秒/次 */
const POLL_INTERVAL = 3000;
const MAX_WAIT_SECONDS = 40 * 60;

const defaultForm = () => ({
    powerKw: 1300.0,
    energyKwh: 2610.0,
    gridLimitKw: 1800.0,
    efficiency: 0.88,
    initialSoc: 0.0,
    socMin: 0.0,
    socMax: 1.0,
    userFlat: 0.56,
    balanceFlat: 0.375,
    annualPrice: 0.37214,
    exportPrice: 0,
    maxGapMinutes: 5.0,
    limitMode: "charging",
    allowPooling: true,
    dailyTerminal: false,
});

const idleTask = () => ({
    id: null,
    status: "idle",
    report: null,
    errorMessage: "",
    elapsed: 0,
});

/* 模块级：计时器与识别序号不进入响应式状态 */
let pollTimer = null;
let elapsedTimer = null;
let recognizeSeq = 0;

const round8 = (value) => Number(Number(value).toFixed(8));

const isResultValid = (result) =>
    !!(
        result &&
        Array.isArray(result.flat_detail_list) &&
        result.flat_detail_list.length > 0 &&
        Number(result.flat_total_price) > 0
    );

export const useMicrogridSimulationStore = defineStore("microgridSimulation", {
    state: () => ({
        activeStep: 1,
        form: defaultForm(),
        confirmations: { use_common_date_range: false },
        billFile: null,
        billPreview: "",
        recognition: { status: "idle", result: null, error: "" },
        zipFile: null,
        task: idleTask(),
    }),
    getters: {
        recognitionValid(state) {
            return (
                state.recognition.status === "success" &&
                isResultValid(state.recognition.result)
            );
        },
        billPriceRows(state) {
            return state.recognition.result?.flat_detail_list || [];
        },
        canGenerate(state) {
            return (
                state.recognition.status === "success" &&
                isResultValid(state.recognition.result) &&
                !!state.zipFile &&
                state.task.status !== "submitting" &&
                state.task.status !== "running"
            );
        },
    },
    actions: {
        setActiveStep(step) {
            this.activeStep = Math.max(this.activeStep, step);
        },

        clearTimers() {
            if (pollTimer) clearTimeout(pollTimer);
            if (elapsedTimer) clearInterval(elapsedTimer);
            pollTimer = null;
            elapsedTimer = null;
        },

        releasePreview() {
            if (this.billPreview) URL.revokeObjectURL(this.billPreview);
            this.billPreview = "";
        },

        /* 选图：校验 → 生成预览 → 自动识别；换图时旧请求结果作废 */
        setBillFile(file) {
            this.releasePreview();
            recognizeSeq += 1;
            if (!file) {
                this.billFile = null;
                this.recognition = { status: "idle", result: null, error: "" };
                return;
            }
            const typeOk =
                ["image/jpeg", "image/jpg", "image/png"].includes(file.type) &&
                /\.(jpg|jpeg|png)$/i.test(file.name);
            if (!typeOk) {
                this.billFile = null;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error: "电费单只支持 JPG/PNG 图片",
                };
                return;
            }
            if (file.size > MAX_BILL_SIZE) {
                this.billFile = null;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error: "电费单图片不得超过 5MB",
                };
                return;
            }
            this.billFile = file;
            this.billPreview = URL.createObjectURL(file);
            this.recognition = { status: "idle", result: null, error: "" };
            this.recognizeBill();
        },

        async recognizeBill() {
            if (!this.billFile) return;
            const seq = ++recognizeSeq;
            this.recognition = { status: "parsing", result: null, error: "" };

            const formData = new FormData();
            formData.append("billImage", this.billFile);

            try {
                const res = await parseElectricBill(formData);
                if (seq !== recognizeSeq) return;

                const result = res.data || {};
                if (!isResultValid(result)) {
                    this.recognition = {
                        status: "failed",
                        result,
                        error: "未识别到有效的平段电价，请更换清晰的电费单图片后重试",
                    };
                    return;
                }

                this.recognition = { status: "success", result, error: "" };
                /* 回填 STEP 1：合计平段电价 → 用户平段电价；电能电费(平) → 平衡机制平段基准价 */
                this.form.userFlat = round8(result.flat_total_price);
                if (result.energy_price_flat != null) {
                    this.form.balanceFlat = round8(result.energy_price_flat);
                }
            } catch (err) {
                if (seq !== recognizeSeq) return;
                this.recognition = {
                    status: "failed",
                    result: null,
                    error:
                        err.response?.data?.error ||
                        err.message ||
                        "电费单识别失败",
                };
            }
        },

        /* 选 ZIP：返回空字符串表示成功，否则返回错误文案 */
        setZipFile(file) {
            if (!file) {
                this.zipFile = null;
                return "";
            }
            if (!file.name.toLowerCase().endsWith(".zip")) {
                this.zipFile = null;
                return "负荷监测数据包仅支持 ZIP 格式";
            }
            if (file.size > MAX_ZIP_SIZE) {
                this.zipFile = null;
                return "ZIP 压缩包不得超过 100MB";
            }
            this.zipFile = file;
            return "";
        },

        /* 表单字段 → 后端/算法参数名 */
        buildParams() {
            return {
                power_kw: Number(this.form.powerKw),
                energy_kwh: Number(this.form.energyKwh),
                grid_limit_kw: Number(this.form.gridLimitKw),
                efficiency: Number(this.form.efficiency),
                initial_soc: Number(this.form.initialSoc),
                soc_min: Number(this.form.socMin),
                soc_max: Number(this.form.socMax),
                user_flat: Number(this.form.userFlat),
                balance_flat: Number(this.form.balanceFlat),
                annual_price: Number(this.form.annualPrice),
                export_price_yuan_per_kwh: Number(this.form.exportPrice),
                max_gap_minutes: Number(this.form.maxGapMinutes),
                limit_mode: this.form.limitMode,
                allow_pooling: this.form.allowPooling,
                daily_terminal: this.form.dailyTerminal,
            };
        },

        async generateReport() {
            if (!this.canGenerate) return;

            this.task = { ...idleTask(), status: "submitting" };

            const formData = new FormData();
            formData.append("params", JSON.stringify(this.buildParams()));
            formData.append(
                "confirmations",
                JSON.stringify({
                    allow_interpolation: true,
                    keep_negative_load_points: true,
                    use_common_date_range: !!this.confirmations
                        .use_common_date_range,
                })
            );
            formData.append("dataZip", this.zipFile);

            try {
                const res = await submitSimulation(formData);
                const data = res.data?.data;
                if (!data || !data.id) throw new Error("未返回任务编号");

                this.task = {
                    ...this.task,
                    id: data.id,
                    status: "running",
                    elapsed: 0,
                };
                this.activeStep = 3;
                this.clearTimers();
                elapsedTimer = setInterval(() => {
                    this.task.elapsed += 1;
                }, 1000);
                pollTimer = setTimeout(() => this.pollStatus(), POLL_INTERVAL);
            } catch (err) {
                this.task = {
                    ...idleTask(),
                    status: "failed",
                    errorMessage:
                        err.response?.data?.error ||
                        err.message ||
                        "提交测算任务失败",
                };
            }
        },

        async pollStatus() {
            if (!this.task.id) return;

            try {
                const res = await fetchSimulation(this.task.id);
                const data = res.data?.data;
                if (!data) throw new Error("返回数据为空");

                if (data.status === "success") {
                    this.clearTimers();
                    this.task = {
                        ...this.task,
                        status: "success",
                        report: data.report,
                        errorMessage: "",
                    };
                    this.activeStep = 3;
                    return;
                }
                if (data.status === "failed") {
                    this.clearTimers();
                    this.task = {
                        ...this.task,
                        status: "failed",
                        errorMessage:
                            data.error_message ||
                            "算法服务测算失败，请稍后重试",
                    };
                    return;
                }
            } catch (err) {
                /* 单次查询失败不中断轮询，由总超时兜底 */
                console.warn("查询测算状态失败:", err.message);
            }

            if (this.task.elapsed >= MAX_WAIT_SECONDS) {
                this.clearTimers();
                this.task = {
                    ...this.task,
                    status: "failed",
                    errorMessage:
                        "测算超时，任务仍在后台执行，请稍后刷新页面查看结果",
                };
                return;
            }
            pollTimer = setTimeout(() => this.pollStatus(), POLL_INTERVAL);
        },

        resetReport() {
            this.clearTimers();
            this.task = idleTask();
            this.activeStep = 1;
        },

        /* 页面卸载只停定时器；预览 URL 保留在 store，供返回页面时继续展示 */
        dispose() {
            this.clearTimers();
        },
    },
});
```

- [ ] **Step 2: 语法检查（Vite 构建前先做一次解析）**

Run（在 `/Users/guansiyu/Desktop/frontend-code`）：

```bash
node --check src/store/microgridSimulation.js
```

Expected: 无输出。若本机 node 对 `import` 语法报错，改用 `npx vite build` 在 Task 9 统一验证。

- [ ] **Step 3: 确认 pinia 已注册**

Run:

```bash
grep -n "createPinia" src/main.js
```

Expected: 命中 `const pinia = createPinia();` 与 `app.use(pinia);`。

---

## Task 9: 页面改造（上传卡片识别展示 + 生成门禁）

**Files:**
- Modify: `/Users/guansiyu/Desktop/frontend-code/src/pages/MicrogridPage/Simulation/index.vue`

- [ ] **Step 1: 替换 script setup（第 218-501 行）**

把 `<script setup>` 整段替换为：

```js
<script setup>
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import MicrogridNav from "../components/MicrogridNav.vue";
import SiteFooter from "../components/SiteFooter.vue";
import ReportView from "./ReportView.vue";
import { useMicrogridSimulationStore } from "@/store/microgridSimulation";

gsap.registerPlugin(ScrollTrigger);

const router = useRouter();
/* 页头入口：历史测算记录（演示数据页面） */
const goHistory = () => router.push("/microgrid/simulation/history");

const steps = [
    { title: "参数配置", hint: "储能 / 电价参数" },
    { title: "上传资料", hint: "电费单 + 负荷数据包" },
    { title: "生成报告", hint: "收益汇总与明细" },
];

const fields = [
    { key: "powerKw", label: "储能额定功率（kW）" },
    { key: "energyKwh", label: "储能额定容量（kWh）" },
    { key: "gridLimitKw", label: "市电功率上限（kW）" },
    { key: "efficiency", label: "往返效率（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "initialSoc", label: "初始SOC（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "socMin", label: "SOC下限（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "socMax", label: "SOC上限（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "userFlat", label: "用户平段电价（元/kWh）", step: "0.00001" },
    { key: "balanceFlat", label: "平衡机制平段基准价", step: "0.00001" },
    { key: "annualPrice", label: "年度交易均价", step: "0.00001" },
    { key: "exportPrice", label: "上网电价（元/kWh）", step: "0.00001", min: 0 },
    { key: "maxGapMinutes", label: "允许线性补齐的最长空缺（分钟）", step: "0.1" },
    {
        key: "limitMode",
        label: "市电上限适用范围",
        type: "select",
        options: [
            { label: "仅充电时", value: "charging" },
            { label: "全时段", value: "always" },
        ],
    },
];

const sim = useMicrogridSimulationStore();
const {
    activeStep,
    form,
    confirmations,
    billFile,
    billPreview,
    recognition,
    zipFile,
    task,
    canGenerate,
    billPriceRows,
} = storeToRefs(sim);

const saveTip = ref("");
const zipTip = ref("");
const reportRef = ref(null);

const formatSize = (size) =>
    size >= 1024 * 1024
        ? `${(size / 1024 / 1024).toFixed(2)} MB`
        : `${(size / 1024).toFixed(1)} KB`;

const formatPrice = (value) =>
    value === null || value === undefined ? "—" : Number(value).toFixed(8);

const saveParams = () => {
    saveTip.value = "参数已保存，将用于本次收益测算";
    sim.setActiveStep(2);
    setTimeout(() => (saveTip.value = ""), 3000);
};

const onBillChange = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    zipTip.value = "";
    sim.setBillFile(file);
};

const onZipChange = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    zipTip.value = sim.setZipFile(file);
};

const generateTip = computed(() => {
    if (recognition.value.status === "parsing") return "电费单识别中，请稍候…";
    if (!sim.recognitionValid) return "请先上传电费单并完成平段电价识别";
    if (!zipFile.value) return "请先上传负荷监测数据包（ZIP）";
    return "";
});

const scrollToReport = () => {
    nextTick(() => {
        reportRef.value &&
            reportRef.value.$el.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        ScrollTrigger.refresh();
    });
};

const generateReport = () => sim.generateReport();

const resetReport = () => {
    sim.resetReport();
    document.getElementById("sim-params")?.scrollIntoView({ behavior: "smooth" });
};

const printReport = () => window.print();

watch(
    () => task.value.status,
    (status) => {
        if (status === "success") scrollToReport();
    }
);

onMounted(() => {
    gsap.utils.toArray(".mg-section").forEach((el) => {
        gsap.from(el, {
            scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none reverse",
            },
            y: 50,
            opacity: 0,
            duration: 0.9,
        });
    });
});

onUnmounted(() => {
    sim.dispose();
});
</script>
```

- [ ] **Step 2: 替换 Step 2 标题与电费单上传卡片**

把 Step 2 的 `<p class="mg-subtitle">` 改为：

```html
<p class="mg-subtitle">电费单自动识别平段电价并回填参数；负荷数据包由算法服务读取并测算</p>
```

把电费单上传卡片（原第 110-129 行）整块替换为：

```html
<div class="upload-card" :class="{ filled: billFile }">
    <div class="upload-head">
        <div class="upload-icon"><i class="bi bi-receipt"></i></div>
        <div>
            <h3 class="upload-title">电费单图片</h3>
            <p class="upload-desc">支持 JPG / PNG（≤5MB），上传后自动识别平段电价</p>
        </div>
    </div>
    <div class="bill-preview" v-if="billPreview">
        <img :src="billPreview" alt="电费单预览" />
    </div>

    <div class="recognize-state" v-if="recognition.status === 'parsing'">
        <i class="bi bi-arrow-repeat spin"></i>
        <span>正在识别电费单平段电价…</span>
    </div>
    <div class="recognize-state error" v-else-if="recognition.status === 'failed'">
        <i class="bi bi-exclamation-triangle-fill"></i>
        <span>{{ recognition.error }}</span>
        <button class="link-btn" @click="sim.recognizeBill()">重新识别</button>
    </div>
    <div class="recognize-result" v-else-if="recognition.status === 'success'">
        <div class="recognize-summary">
            <span>电能电费(平)</span>
            <strong>{{ formatPrice(recognition.result.energy_price_flat) }}</strong>
        </div>
        <table class="bill-table">
            <thead>
                <tr>
                    <th>项目</th>
                    <th>电价（元/kWh）</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(row, i) in billPriceRows" :key="`${row.item_name}-${i}`">
                    <td>{{ row.item_name }}</td>
                    <td>{{ formatPrice(row.price) }}</td>
                </tr>
            </tbody>
        </table>
        <div class="recognize-summary total">
            <span>平段电价合计</span>
            <strong>{{ formatPrice(recognition.result.flat_total_price) }}</strong>
        </div>
        <p class="recognize-backfill">
            <i class="bi bi-check-circle-fill"></i>
            已回填 STEP 1：用户平段电价、平衡机制平段基准价
        </p>
    </div>

    <label class="upload-drop">
        <input type="file" accept=".jpg,.jpeg,.png" @change="onBillChange" />
        <i class="bi bi-cloud-arrow-up"></i>
        <span>{{ billFile ? billFile.name : "点击选择电费单图片" }}</span>
    </label>
    <p class="upload-status" v-if="billFile">
        <i class="bi bi-check-circle-fill"></i>已选择：{{ billFile.name }}
    </p>
</div>
```

- [ ] **Step 3: ZIP 卡片补充错误提示**

在 ZIP 卡片的 `<p class="upload-status" v-if="zipFile">…</p>` 之后追加：

```html
<p class="upload-status error" v-if="zipTip">
    <i class="bi bi-exclamation-triangle-fill"></i>{{ zipTip }}
</p>
```

- [ ] **Step 4: 替换 Step 3 生成/处理/报告/失败区块**

把 `<!-- Step 3 生成报告 -->` 下从 `<div class="generate-bar"` 到 `</div>`（fail-panel 结束）整段替换为：

```html
<div
    class="generate-bar"
    v-if="task.status === 'idle' || task.status === 'submitting'"
>
    <button
        class="btn btn-primary btn-glow"
        @click="generateReport"
        :disabled="!canGenerate"
    >
        <i class="bi bi-stars"></i>
        {{ task.status === "submitting" ? "上传中..." : "生成收益报告" }}
    </button>
    <p class="generate-tip" v-if="generateTip">
        <i class="bi bi-info-circle"></i>{{ generateTip }}
    </p>
</div>

<div class="processing-panel" v-else-if="task.status === 'running'">
    <div class="processing-spinner"></div>
    <h3 class="processing-title">算法测算中</h3>
    <p class="processing-desc">
        已提交负荷数据包（任务 #{{ task.id }}），正在执行 MINLP 优化调度测算，最长约 40 分钟，请稍候…
    </p>
    <p class="processing-time">已用时 {{ task.elapsed }} 秒</p>
</div>

<template v-else-if="task.status === 'success'">
    <div class="report-toolbar">
        <span class="done-tip">
            <i class="bi bi-check-circle-fill"></i>报告已生成（任务 #{{ task.id }}）
        </span>
        <div class="toolbar-btns">
            <button class="btn btn-outline" @click="resetReport">重新测算</button>
            <button class="btn btn-outline" @click="printReport">
                <i class="bi bi-printer"></i>打印报告
            </button>
        </div>
    </div>

    <ReportView ref="reportRef" :report="task.report" />
</template>

<div class="fail-panel" v-if="task.status === 'failed'">
    <i class="bi bi-exclamation-triangle-fill"></i>
    <div>
        <h3>测算失败</h3>
        <p>{{ task.errorMessage }}</p>
    </div>
    <button class="btn btn-outline" @click="generateReport">重新测算</button>
</div>
```

- [ ] **Step 5: 追加识别相关样式**

在 `<style scoped>` 的 `.upload-status` 规则之后追加：

```css
.upload-status.error {
    color: #b45309;
}

.recognize-state {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 16px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #eef6ff;
    color: #0072ff;
    font-size: 0.88rem;
    font-weight: 600;
}

.recognize-state.error {
    background: #fff7ed;
    color: #b45309;
}

.recognize-state .spin {
    animation: mgSpin 1s linear infinite;
}

.link-btn {
    margin-left: auto;
    border: none;
    background: transparent;
    color: #0072ff;
    font-weight: 700;
    font-size: 0.85rem;
    cursor: pointer;
    padding: 0;
}

.recognize-result {
    margin-bottom: 16px;
    padding: 14px;
    border: 1px solid #dbe4f0;
    border-radius: 14px;
    background: #f8fbff;
}

.recognize-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 0.9rem;
    color: #2d4a74;
}

.recognize-summary strong {
    color: #0072ff;
    font-size: 1.05rem;
}

.recognize-summary.total {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed rgba(0, 114, 255, 0.25);
}

.recognize-summary.total strong {
    color: #10b981;
}

.bill-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
    font-size: 0.85rem;
}

.bill-table th,
.bill-table td {
    padding: 7px 6px;
    border-bottom: 1px solid #e6edf7;
    text-align: left;
}

.bill-table th {
    color: #5a6b8c;
    font-weight: 600;
}

.bill-table th:last-child,
.bill-table td:last-child {
    text-align: right;
}

.recognize-backfill {
    margin: 10px 0 0;
    display: flex;
    align-items: center;
    gap: 6px;
    color: #10b981;
    font-size: 0.82rem;
    font-weight: 600;
}
```

- [ ] **Step 6: 检查旧变量是否清理干净**

Run:

```bash
grep -n "generated\|generating\|submitting\|errorMessage\|taskId\|elapsed\|billFile.value\|generateTip.value" src/pages/MicrogridPage/Simulation/index.vue
```

Expected: 模板中只出现 `task.status` / `task.id` / `task.elapsed` / `task.errorMessage`；脚本中不再有 `generated` / `generating` / `submitting` / `taskId` 等旧局部变量。

- [ ] **Step 7: 前端构建验证**

Run（在 `/Users/guansiyu/Desktop/frontend-code`）：

```bash
npm run build
```

Expected: 构建成功，终端出现 `✓ built in ...`，无 `Could not resolve "@/store/microgridSimulation"` 之类报错。

---

## Task 10: 端到端验证

**Files:** 无代码改动。

- [ ] **Step 1: 启动后端**

Run（在 `/Users/guansiyu/Desktop/backend-code`，保持运行）：

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm start
```

Expected: `服务器运行在 http://localhost:3001`。

- [ ] **Step 2: 启动前端**

Run（在 `/Users/guansiyu/Desktop/frontend-code`，新终端）：

```bash
npm run dev
```

Expected: Vite 打印本地地址（通常 `http://localhost:5173`）。

- [ ] **Step 3: 页面识别验证**

浏览器打开 `/microgrid/simulation`：

1. 选择一张真实电费单（JPG/PNG ≤5MB）。
2. 预期上传卡片先显示「正在识别电费单平段电价…」，随后出现：
   - 电能电费(平)
   - 项目 / 电价明细表
   - 平段电价合计（8 位小数）
   - 「已回填 STEP 1」提示
3. 预期 STEP 1 的「用户平段电价」= 合计值，「平衡机制平段基准价」= 电能电费(平)。

- [ ] **Step 4: 门禁验证**

1. 未识别成功时「生成收益报告」置灰，并显示缺失项提示。
2. 识别成功但未选 ZIP，按钮仍置灰并提示上传 ZIP。
3. 选择 ZIP 后按钮可用。

- [ ] **Step 5: 提交验证（不含图片）**

上传 ZIP 并点击「生成收益报告」，在后端日志中确认算法请求体只包含：

```
request_id / params / zip_url / settlement_price_url / data_confirmations
```

Expected: 无 `image_url` 字段。

- [ ] **Step 6: 落盘验证**

Run（在 `/Users/guansiyu/Desktop/backend-code`）：

```bash
ls user_uploads | tail -5
```

Expected: 新任务目录内只有 `.zip` 文件，没有电费单图片。

数据库验证：

```bash
mysql -e "SELECT id, status, image_path, image_url, zip_url FROM microgrid_simulation ORDER BY id DESC LIMIT 5;" <库名>
```

Expected: 新记录 `image_path` 与 `image_url` 均为 `NULL`，`zip_url` 有值。

- [ ] **Step 7: 失败路径验证**

1. 上传一张非电费单图片（如风景图）：预期识别失败、展示「未识别到有效的平段电价…」、生成按钮禁用。
2. 识别失败后点击「重新识别」：预期重新发起请求，成功时恢复正常。
3. 连续快速换图：预期最终展示的是最后一张图的识别结果（旧请求被丢弃）。

- [ ] **Step 8: 算法失败与重试**

若第三方算法返回失败，预期展示「测算失败」面板与原因，点击「重新测算」可重新提交。

---

## 自检记录

- **Spec 覆盖**：识别接口契约（Task 3/4/5）、图片压缩与 base64（Task 3）、结果规范化与合计重算（Task 2）、主链路去图（Task 6）、Pinia 状态与竞态（Task 8）、页面识别展示与回填/门禁（Task 9）、测试（Task 2/3/10）均有对应任务。
- **占位扫描**：无 TBD / TODO / “类似 Task N” 等占位；所有代码步骤均给出完整代码。
- **类型一致性**：`callBillOcr` / `compressImage` / `normalizeBillResult` / `cleanJson` 在服务、测试、控制器中命名一致；`updateFiles(id, { zipPath, zipUrl })` 与控制器调用一致；store 的 `task.status` 取值（`idle/submitting/running/success/failed`）在 getter、action、模板中一致。
- **未覆盖项**：识别结果的数据库持久化、批量识别、限流与鉴权——按 spec §11 明确不做。
