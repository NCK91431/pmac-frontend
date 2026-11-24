# 微电网收益模拟 · 上传与测算链路改造 设计文档

日期：2026-10-29
关联页面：`/microgrid/simulation`（`src/pages/MicrogridPage/Simulation/`）
后端工程：`/Users/guansiyu/Desktop/backend-code`

## 1. 目标

把「微电网收益模拟」从纯前端演示改造为可跑通的真实链路：

1. STEP2 上传电费单图片 + 负荷数据 ZIP（不再上传 Excel）
2. 点「生成收益报告」后，后端建记录、把文件落盘到 `user_uploads/{id}/`、记录路径与公网 URL
3. 后端异步请求第三方算法服务，第三方按 URL 下载 ZIP 测算
4. 前端轮询任务状态，成功后用第三方返回的报告 JSON 渲染完整报告

未配置第三方地址时走 mock（3 秒后返回演示报告），保证本地可端到端验证。

## 2. 交互与数据流

```
前端 STEP1 参数 → STEP2 图片+ZIP → STEP3 生成
POST /api/microgrid/simulation  (multipart/form-data)
  params: JSON 字符串
  billImage: 图片文件
  dataZip: ZIP 文件
后端
  1. multer 暂存到 {MICROGRID_UPLOAD_ROOT}/_tmp/
  2. INSERT microgrid_simulation（params 写入，status=pending）→ 得到 id
  3. 创建 {MICROGRID_UPLOAD_ROOT}/{id}/，把两个文件移入（bill.<ext>、data.zip）
  4. UPDATE image_path/zip_path/image_url/zip_url
  5. 立即响应 201 { id, status: "pending" }
  6. setImmediate 异步：status=running → 调第三方 → success+report / failed+error_message
前端
  每 2s GET /api/microgrid/simulation/:id
  轮询上限 5 分钟；success 渲染报告，failed 展示原因与重试
```

## 3. 数据库

表名 `microgrid_simulation`，首次使用前 `CREATE TABLE IF NOT EXISTS`（项目无迁移工具，约定手写 SQL model）。

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INT PK AUTO_INCREMENT | 同时作为落盘目录名 |
| params | JSON | STEP1 参数与两个勾选项 |
| image_path | VARCHAR(255) | 相对路径 `{id}/bill.png` |
| zip_path | VARCHAR(255) | 相对路径 `{id}/data.zip` |
| image_url | VARCHAR(500) | 公网可访问 URL |
| zip_url | VARCHAR(500) | 公网可访问 URL，传给第三方 |
| status | VARCHAR(20) | pending / running / success / failed |
| report | JSON | success 时写入报告 |
| error_message | TEXT | failed 原因 |
| created_at / updated_at | DATETIME | 自动维护 |

## 4. 接口

### POST /api/microgrid/simulation

- Content-Type: `multipart/form-data`
- 字段：`params`（JSON 字符串）、`billImage`（≤10MB，image/*）、`dataZip`（≤50MB，.zip）
- 成功：`201 { success: true, data: { id, status } }`
- 失败：`400` 缺字段；`413` 超限；`415` 类型不符

### GET /api/microgrid/simulation/:id

- 成功：`{ success: true, data: { id, status, report, error_message, created_at } }`
- 不存在：`404`

### 静态访问

`{MICROGRID_PUBLIC_BASE}/{id}/bill.<ext>`、`{MICROGRID_PUBLIC_BASE}/{id}/data.zip`
后端用 `koa-static` 把 `MICROGRID_UPLOAD_ROOT` 挂到 `/user_uploads`；生产若由 nginx 直出亦不冲突。

## 5. 报告契约

后端返回的 `report` 与现有 `Simulation/reportData.js` 结构一致：

```json
{
  "meta": { "title": "", "period": "", "cards": [{ "label": "", "value": "" }] },
  "summaryRows": [{ "category": "", "field": "", "optimized": "", "delta": "", "total": false }],
  "summaryNote": "",
  "downloads": [{ "label": "", "href": "" }],
  "summaryImage": { "caption": "", "url": "" },
  "formulaText": "", "formulaDetail": "",
  "validationText": "", "validationBullets": [],
  "dataQualityRows": [{ "stream": "", "name": "", "points": "", "interpolated": "", "interval": "", "maxGap": "", "negatives": "", "minLoad": "", "balanceError": "" }],
  "dailyHeaders": [], "dailyRows": [[]],
  "parameterRows": [["key", "value"]]
}
```

前端 `ReportView.vue` 改为接收 `report` prop，字段缺失时回落到演示数据。

## 6. 第三方调用

`services/microgridAlgorithm.js`：

- 请求：`POST {MICROGRID_ALGORITHM_URL}`，headers 带 `Authorization: Bearer {MICROGRID_ALGORITHM_KEY}`（key 为空则不带头）
- body：`{ request_id, params, zip_url, image_url }`
- 超时 300s，沿用 `services/algorithm.js` 的错误分类（网络 / 超时 / 状态码）
- 返回：报告 JSON；后端只做字段完整性校验，不做业务改写
- mock：`MICROGRID_ALGORITHM_URL` 为空时，延迟 3s 返回内置演示报告

## 7. 前端改动

- STEP2：ZIP 替换 Excel（`.zip`，展示文件名/大小），文案改「负荷监测数据包」
- STEP3：生成按钮触发真实上传；新增「测算中」状态（旋转图标 + 已耗时 + 提示文案）；失败态展示 `error_message` 与「重新测算」
- 新增 `Simulation/api.js`：`submitSimulation(formData)`、`fetchSimulation(id)`
- `ReportView.vue` props 驱动；`reportData.js` 保留作为演示常量
- 上传限制在前端同步校验（图片 10MB / ZIP 50MB）

## 8. 错误与边界

| 场景 | 处理 |
|---|---|
| 缺图片或 ZIP | 前端拦截提示；后端 400 |
| 超限/类型不符 | 前端提示；后端 413/415 |
| 第三方超时/报错 | status=failed + error_message，前端可重试 |
| 轮询超过 5 分钟 | 前端停止轮询并提示「仍在计算，请稍后刷新」 |
| 服务重启残留 running | 启动时统一置为 failed |

## 9. 环境变量与部署

| 变量 | 默认 | 说明 |
|---|---|---|
| MICROGRID_UPLOAD_ROOT | `{backend}/user_uploads` | 落盘根目录 |
| MICROGRID_PUBLIC_BASE | `http://localhost:{PORT}/user_uploads` | 公网基址 |
| MICROGRID_ALGORITHM_URL | 空 | 空则 mock |
| MICROGRID_ALGORITHM_KEY | 空 | Bearer token |

部署需在宝塔把站点 `client_max_body_size` 调到 ≥60m。

## 10. 不做的事（YAGNI）

- 不做用户鉴权与上传者绑定（沿用现有公开访问）
- 不做秒传、断点续传、OSS
- 不做报告历史列表与下载归档（仅当前记录）
- 不做 ZIP 内容解压（由第三方负责）
- 不改造 `/microgrid` 其它页面
