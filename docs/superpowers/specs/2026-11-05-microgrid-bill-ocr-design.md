# 微电网收益模拟 · 电费单平段电价识别接入 设计文档

日期：2026-11-05
关联页面：`/microgrid/simulation`（`src/pages/MicrogridPage/Simulation/`）
前端工程：`/Users/guansiyu/Desktop/frontend-code`
后端工程：`/Users/guansiyu/Desktop/backend-code`
需求来源：`新需求文档/微电网收益测算/南方电网电费通知单-平段电价图像识别接口需求文档.md`

## 1. 目标

把电费单从「仅前端预览、后端归档」升级为真实识别链路：

1. 用户选择电费单图片后自动调用多模态识别接口，解析南方电网电费单中所有 `XXXX(平)` 项目的电价。
2. 前端展示识别明细与合计，并自动回填两个测算参数：
   - `flat_total_price` → `user_flat`（用户平段电价）
   - `energy_price_flat` → `balance_flat`（平衡机制平段基准价）
3. 用户上传负荷 ZIP 并点击「生成收益报告」后，把表单参数、ZIP 公网地址、两个回填后的电价一起提交第三方算法。
4. 电费单图片不再落盘、不再作为 `image_url` 传给算法，满足需求文档的隐私要求。

## 2. 现状与差距

| 项 | 现状 | 目标 |
|---|---|---|
| 电费单图片 | 前端仅预览，提交时上传并落盘到 `user_uploads/{id}/` | 只用于识别接口，内存处理，不落盘 |
| 图像识别 | 无 | 新增 `POST /api/parse-electric-bill` |
| 算法入参 | 含 `image_url`，算法仅归档不做 OCR | 移除 `image_url`，改用识别出的电价参数 |
| 前端状态 | 全部状态定义在页面组件内 | 统一收敛到 Pinia store |
| 识别失败 | 不涉及 | 阻塞测算，必须重新识别成功 |

## 3. 关键决策

1. 识别服务复用现有 DeepSeek 配置，地址 / 模型 / Key 均可通过环境变量覆盖。
2. 识别结果只保存在 Pinia，不新增数据库字段；回填后的两个电价随 `params` 正常持久化。
3. 电费单图片不进入测算接口、不落盘、不传算法。
4. 识别失败、明细为空、合计不大于 0，均视为识别失败并禁用「生成收益报告」。
5. 回填后的两个参数仍可手动修改，提交时以表单当前值为准。
6. 识别接口严格按需求文档：直接返回三字段，错误返回 `{"error": "..."}`。

## 4. 数据流

```
选择电费单图片
  └─ Pinia.setBillFile(file)：释放旧预览 URL、生成本地预览
  └─ 自动 POST /api/parse-electric-bill（multipart: billImage）
        multer 内存存储 → sharp 压缩 → base64 data URI
        → DeepSeek 多模态 → 清洗 ``` → JSON.parse → 规范化 → 重算合计
  └─ 成功：Pinia 保存结果，上传卡片展示明细与合计
        回填 user_flat = flat_total_price
        回填 balance_flat = energy_price_flat
  └─ 失败 / 空明细 / 合计 ≤ 0：标记 failed，展示原因，禁用生成

选择负荷 ZIP + 确认参数
  └─ POST /api/microgrid/simulation（params + dataZip，不含 billImage）
        → 后端建任务、ZIP 落盘、生成 zip_url
        → 调第三方算法：params（含两个回填电价）+ zip_url + settlement_price_url
  └─ 前端轮询任务状态，成功后渲染报告
```

## 5. 识别接口契约

### POST /api/parse-electric-bill

- Content-Type：`multipart/form-data`
- 字段：`billImage`（单文件，jpg / jpeg / png，≤5MB）
- 超时：90s
- 成功 200：

```json
{
  "energy_price_flat": 0.375644,
  "flat_detail_list": [
    { "item_name": "电能电费(平)", "price": 0.375644 },
    { "item_name": "输配电电费(平)", "price": 0.1216 },
    { "item_name": "上网环节线损电费(平)", "price": 0.0149 },
    { "item_name": "系统运行费用(平)", "price": 0.0508 }
  ],
  "flat_total_price": 0.562944
}
```

> JSON number 不保留末尾 0，前端展示时按 8 位小数补零。

字段规则：

| key | 类型 | 说明 |
|---|---|---|
| energy_price_flat | number \| null | 「电能电费(平)」的电价 |
| flat_detail_list | Array | 所有名称以 `(平)` / `（平）` 结尾的项目 |
| flat_detail_list[].item_name | string | 原样保留单据中的项目名称 |
| flat_detail_list[].price | number \| null | 该项目电价（元/千瓦时） |
| flat_total_price | number | 非 null 电价求和后 `toFixed(8)` |

错误响应：

| 场景 | 状态码 | 响应 |
|---|---|---|
| 无文件 | 400 | `{"error":"请上传电费单图片 billImage"}` |
| 文件超限 | 413 | `{"error":"电费单图片不得超过 5MB"}` |
| 类型不符 | 415 | `{"error":"电费单只支持 JPG/PNG 图片"}` |
| 模型超时 / 鉴权 / 限流 / JSON 解析失败 | 500 | `{"error":"电费单识别解析失败"}` |

无任何 `(平)` 项目时仍返回 200：`flat_detail_list=[]`、`energy_price_flat=null`、`flat_total_price=0`，由前端判定为不可用并阻塞测算。

## 6. 后端实现

### 6.1 新增文件

- `middlewares/billOcrUpload.js`：`multer.memoryStorage()`，单文件 ≤5MB，jpg/jpeg/png 双校验，字段 `billImage`。
- `services/billOcrService.js`：
  - `compressImage(buffer)`：sharp 自动纠正方向 → 最大宽度 1400px（不放大）→ JPEG quality 70；若结果 >200KB，依次降到 60、50。
  - `callBillOcr(imageBuffer)`：调用 `chat/completions`，`temperature=0.01`、`stream=false`、`detail=auto`，超时 90s。
  - `cleanJson(text)`：去除 ``` 标记，截取首个 `{...}`。
  - `normalizeBillResult(raw)`：字段规范化、明细过滤、合计重算。纯函数，导出供单测。
- `controllers/billOcr.js`：参数校验、异常映射、日志。
- `routes/billOcr.js`：`router.post("/", handleUpload, parseBill)`。
- `app.js`：`app.use("/api/parse-electric-bill", billOcrRouter)`。

### 6.2 模型请求

- 地址：`BILL_OCR_BASE_URL`，默认 `https://api.deepseek.com`
- 模型：`BILL_OCR_MODEL`，默认 `deepseek-flash`
- Key：`BILL_OCR_API_KEY` 优先，缺省回退 `DEEPSEEK_API_KEY`
- messages：
  - system：需求文档 §5 原文
  - user：文本 + `image_url`（`data:image/jpeg;base64,...`，`detail: "auto"`）

### 6.3 结果规范化

1. `energy_price_flat`：优先从明细中找名称等于「电能电费(平)」/「电能电费（平）」的项；找不到再使用模型返回值；仍无效则 `null`。
2. `flat_detail_list`：仅保留 `item_name` 去除首尾空白后以 `(平)` 或 `（平）` 结尾的项；`price` 为数字或可转数字的字符串，否则 `null`。
3. `flat_total_price`：过滤 `price != null` 后求和，`Number(sum.toFixed(8))`；无有效项时为 `0`。
4. 解析失败时日志打印原始模型返回文本后抛出统一错误。

### 6.4 主测算接口改动

- `middlewares/microgridUpload.js`：只保留 `dataZip` 字段与磁盘存储；移除 `billImage` 类型规则。
- `routes/microgrid.js`：上传错误文案不再包含电费单图片。
- `controllers/microgrid.js`：
  - 只要求 `dataZip`；
  - 不再创建图片文件、不更新 `image_url`；
  - `submitTask` 不再传入 `imageUrl`。
- `services/microgridAlgorithm.js`：请求体移除 `image_url`。
- `models/MicrogridSimulation.js`：`updateFiles` 只更新 `zip_path` / `zip_url`；图片列保持 `NULL`，不做数据库迁移。
- `app.js`：继续用 `/user_uploads` 静态目录提供 ZIP 下载。

## 7. 前端实现

### 7.1 新增 Pinia store

`src/store/microgridSimulation.js`（沿用现有 options 风格）：

状态：

- `form`：现有储能与电价参数、`allowPooling`、`dailyTerminal`
- `confirmations.use_common_date_range`
- `billFile` / `billPreview`
- `recognition`：`status`（idle / parsing / success / failed）、`result`、`error`
- `zipFile`
- `task`：`id` / `status` / `report` / `errorMessage` / `elapsed`

getter：

- `canGenerate`：识别成功且明细非空、合计 > 0、已选 ZIP、未在提交或测算中
- `recognitionValid`：识别结果可用
- `billPriceRows`：展示用明细

action：

- `setBillFile(file)`：释放旧预览 URL、生成预览、自动识别
- `recognizeBill()`：调用识别接口；成功回填两个参数；失败写错误
- `setZipFile(file)`
- `buildParams()`
- `generateReport()`：提交 `params + dataZip`，启动轮询
- `resetReport()` / `dispose()`：清理定时器、预览 URL

竞态处理：每次识别使用递增序号，旧请求结果直接丢弃，避免连续换图时后到响应覆盖新结果。

### 7.2 页面改造

- `Simulation/index.vue` 改为从 store 读取全部状态，组件只保留展示与少量本地交互。
- `Simulation/api.js` 新增：

```js
export function parseElectricBill(formData) {
    return request.post("/api/parse-electric-bill", formData, { timeout: 90000 });
}
```

- 上传卡片文案改为「支持 JPG / PNG（≤5MB），上传后自动识别平段电价」。
- 识别中显示加载态；成功展示：
  - 电能电费(平)
  - 明细表（项目 / 电价）
  - 平段电价合计
  - 「已回填 STEP 1」提示
- 识别失败 / 空明细显示错误原因与「重新识别」，并禁用生成按钮。
- 「生成收益报告」在 `canGenerate` 为 false 时置灰，并提示缺失项。

## 8. 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| BILL_OCR_BASE_URL | `https://api.deepseek.com` | 识别服务地址 |
| BILL_OCR_MODEL | `deepseek-flash` | 多模态模型名 |
| BILL_OCR_API_KEY | 空 | 为空时回退 `DEEPSEEK_API_KEY` |
| DEEPSEEK_API_KEY | 已有 | 兜底 Key |

若真实通道不支持图片输入，只需改 `BILL_OCR_BASE_URL` / `BILL_OCR_MODEL`，不改代码。

## 9. 错误与边界

| 场景 | 处理 |
|---|---|
| 未选电费单 | 识别不触发；生成按钮禁用 |
| 图片格式/大小不符 | 前端拦截提示；后端 415 / 413 |
| 识别中换图 | 旧请求结果丢弃，只采用最新图片结果 |
| 识别失败 | 展示原因、允许重新识别、阻塞测算 |
| 识别成功但无 `(平)` 项 | 视为不可用，阻塞测算 |
| 识别成功但部分 `price=null` | 明细展示 null，合计跳过该项；只要合计 > 0 可继续 |
| 未选 ZIP | 生成按钮禁用 |
| 第三方算法失败 | 沿用现有 `failed` + `error_message` + 重试 |
| 页面刷新 | Pinia 状态丢失，需重新上传识别（本期不持久化识别结果） |

## 10. 测试

1. 单元测试 `tests/billOcr.test.js`：
   - 去除 ``` 包裹
   - 数字字符串转 number
   - `null` 与非法 price
   - ASCII 与全角括号 `(平)` / `（平）`
   - 合计 8 位小数与空明细为 0
   - 电能电费缺失时的兜底
2. 接口联调：
   - 正常样单返回三字段
   - 无文件 400、超限 413、错误类型 415
   - 模型异常时 500 与统一文案
3. 页面验证：
   - 选图自动识别并展示明细、回填参数
   - 识别失败禁用生成
   - 识别成功 + ZIP 后提交，后端请求体不含 `image_url`
   - 报告正常渲染与重试

## 11. 不做的事

- 不做识别结果数据库持久化或历史记录展示
- 不做多张电费单批量识别
- 不做登录态校验、限流、调用日志（沿用现有公开接口策略）
- 不改动微电网报告结构与其他微电网页面
- 不做图片 OCR 结果的人工修正界面（参数本身可手改）
