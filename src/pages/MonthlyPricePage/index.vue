<template>
  <div class="monthly-price-page" v-loading="store.loading">
    <PageHeader
      title="月度电价数据"
      subtitle="维护市场月度交易参数与结算均价，作为签约指导的价格基准"
      icon="bi bi-cash-coin"
    >
      <template #actions>
        <el-tag v-if="extCount" type="warning" effect="plain" size="small">
          {{ extMonthText }} 为外推
        </el-tag>
      </template>
    </PageHeader>

    <div class="layout-grid">
      <!-- 左列：导入与核对 -->
      <div class="layout-col">
        <!-- 导入卡片 -->
        <el-card shadow="never" class="section-card">
          <template #header>
            <div class="card-head">
              <span class="card-title">月度电价数据导入</span>
              <el-tag type="warning" size="small" effect="light"
                >重合月份整批拒绝</el-tag
              >
              <span class="card-desc"
                >Excel 表头：月份 + 15
                项交易参数；同一年月已存在则取消本次上传</span
              >
            </div>
          </template>

          <div class="import-toolbar">
            <el-upload
              ref="uploadRef"
              class="import-upload"
              drag
              :auto-upload="false"
              :show-file-list="false"
              :limit="1"
              accept=".xlsx,.xls"
              :on-change="handleFileChange"
              :on-exceed="handleExceed"
            >
              <div class="upload-inner">
                <i class="bi bi-file-earmark-excel upload-icon" />
                <span>{{
                  file
                    ? file.name
                    : "点击或拖拽上传 Excel（.xlsx / .xls，≤10MB）"
                }}</span>
              </div>
            </el-upload>
            <el-button
              type="primary"
              :loading="store.importing"
              :disabled="!file"
              @click="handleImport"
            >
              <i class="bi bi-cloud-arrow-up" />导入
            </el-button>
          </div>

          <div class="status-line">
            <template v-if="store.hasData">
              <span class="status-item"
                >已导入 <b>{{ completeCount }}</b> 个完整月份</span
              >
              <span
                v-for="item in incompleteList"
                :key="item.key"
                class="status-item is-warn"
              >
                {{ item.key }} 数据不全（缺 {{ item.missing.length }} 项）
              </span>
              <span class="status-item"
                >外推 <b>{{ extCount }}</b> 个月</span
              >
              <span class="status-item">{{ rangeText }}</span>
            </template>
            <span v-else class="status-item is-empty"
              >尚未导入月度电价数据</span
            >
          </div>

          <el-alert
            v-if="conflictMessage"
            class="import-alert"
            type="warning"
            :closable="false"
            show-icon
            :title="conflictMessage"
          />
          <el-alert
            v-if="importErrors.length"
            class="import-alert"
            type="error"
            :closable="false"
            show-icon
            title="Excel 校验未通过"
          >
            <div
              v-for="(item, index) in importErrors"
              :key="index"
              class="error-line"
            >
              {{ item.row ? `第 ${item.row} 行：` : "" }}{{ item.message }}
            </div>
          </el-alert>
          <el-alert
            v-if="store.error"
            class="import-alert"
            type="error"
            :closable="false"
            show-icon
            :title="store.error"
          />

          <el-divider class="card-divider" />
          <div class="raw-head">
            <h2 class="sec-title"><span class="bar" />已导入数据核对</h2>
            <el-button type="primary" size="small" @click="openCreate"
              >新增</el-button
            >
          </div>
          <p class="swipe-hint">
            下表为数据库表中的原始导入值，「—」表示 Excel
            中该字段为空；外推前的数据请以此为准。
          </p>
          <template v-if="store.hasData">
            <div class="tbl-wrap raw-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>月份</th>
                    <th v-for="field in MONTHLY_PRICE_FIELDS" :key="field.key">
                      {{ field.label }}
                    </th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in importedRows" :key="row.key">
                    <td class="sticky-col">
                      <b>{{ row.key }}</b>
                      <span v-if="row.missing.length" class="unfulltag"
                        >{{ row.missing.length }} 项缺失</span
                      >
                      <span v-else class="fulltag">完整</span>
                    </td>
                    <td
                      v-for="field in MONTHLY_PRICE_FIELDS"
                      :key="field.key"
                      :class="{ na: row[field.key] == null }"
                    >
                      {{ fmt2(row[field.key]) }}
                    </td>
                    <td class="op-cell">
                      <el-button
                        link
                        type="primary"
                        size="small"
                        @click="openEdit(row)"
                        >修改</el-button
                      >
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <p v-else class="swipe-hint">
            暂无已导入的月度电价，可点击右上角「新增」手动录入。
          </p>
        </el-card>
      </div>

      <!-- 右列：均值与走势 -->
      <div class="layout-col">
        <template v-if="store.hasData">
          <el-card shadow="never" class="section-card">
            <h2 class="sec-title"><span class="bar" />关键口径均值</h2>
            <div class="kpis">
              <div v-for="kpi in store.kpis" :key="kpi.key" class="kpi">
                <div class="kpi-label">{{ kpi.label }} 均值</div>
                <div class="kpi-value">
                  {{ fmt1(kpi.avg) }}<small>元/MWh</small>
                </div>
              </div>
            </div>
            <h2 class="sec-title chart-title">
              <span class="bar" />逐月走势对比
            </h2>
            <MonthlyPriceChart
              :labels="store.monthLabels"
              :series="store.chartSeries"
              :ext-start-index="store.extStartIndex"
              height="360"
            />
            <p class="note">
              点击图例可显示/隐藏对应曲线。空缺月份自动跳过，不作插值。浅色区域与带
              * 的月份为外推数据，非实际成交价，仅供趋势参考。
            </p>
          </el-card>
        </template>

        <el-card v-else shadow="never" class="section-card">
          <el-empty description="请先导入《广东电力市场总市场交易参数》Excel">
            <el-button type="primary" @click="scrollToUpload">去导入</el-button>
          </el-empty>
        </el-card>
      </div>
    </div>

    <!-- 下方：全字段明细，占满宽度 -->
    <el-card
      v-if="store.hasData"
      shadow="never"
      class="section-card detail-card"
    >
      <div class="raw-head">
        <h2 class="sec-title"><span class="bar" />全字段逐月明细</h2>
        <p class="swipe-hint head-hint">← 左右滑动表格可查看全部 15 项字段 →</p>
      </div>
      <div class="tbl-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>月份</th>
              <th>结算月批发均价</th>
              <th v-for="field in restFields" :key="field.key">
                {{ field.label }}
              </th>
              <th>日前−集中价差</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in store.detailRows"
              :key="row.key"
              :class="{ 'ext-row': isFullExt(row) }"
            >
              <td class="sticky-col">
                <b>{{ row.key }}</b>
                <span v-if="isFullExt(row)" class="exttag" :title="row.extNote"
                  >外推</span
                >
                <span
                  v-else-if="row.source === 'mixed'"
                  class="mixedtag"
                  :title="row.extNote"
                  >部分外推</span
                >
              </td>
              <td
                :class="{
                  na: row.settle == null,
                  'ext-cell': isExtCell(row, 'settle'),
                }"
              >
                {{ fmt2(row.settle) }}
                <span v-if="isExtCell(row, 'settle')" class="cell-ext"
                  >外推</span
                >
              </td>
              <td
                v-for="field in restFields"
                :key="field.key"
                :class="{
                  na: row[field.key] == null,
                  'ext-cell': isExtCell(row, field.key),
                }"
              >
                {{ fmt2(row[field.key]) }}
                <span v-if="isExtCell(row, field.key)" class="cell-ext"
                  >外推</span
                >
              </td>
              <td :class="gapClass(row.gap)">{{ gapText(row.gap) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </el-card>

    <el-dialog
      v-model="editVisible"
      :title="editTitle"
      width="820px"
      :close-on-click-modal="false"
    >
      <div v-if="editMode === 'create'" class="edit-month-row">
        <div class="edit-field">
          <label>年份</label>
          <el-select v-model="editForm.year" @change="handleCreateYearChange">
            <el-option
              v-for="year in createYearOptions"
              :key="year"
              :label="`${year} 年`"
              :value="year"
            />
          </el-select>
        </div>
        <div class="edit-field">
          <label>月份</label>
          <el-select v-model="editForm.month" @change="handleCreateMonthChange">
            <el-option
              v-for="item in createMonthOptions"
              :key="item.month"
              :label="`${item.month} 月`"
              :value="item.month"
              :disabled="item.disabled"
            />
          </el-select>
        </div>
      </div>
      <p class="edit-hint">
        {{
          editMode === "create"
            ? "已有月份不可重复新增；留空的字段表示该月该列无数据。保存后会重新计算外推数据。"
            : "留空的字段表示该月该列无数据；保存后会同步更新数据库，并重新计算外推数据。"
        }}
      </p>
      <div class="edit-grid">
        <div
          v-for="field in MONTHLY_PRICE_FIELDS"
          :key="field.key"
          class="edit-field"
        >
          <label>{{ field.label }}</label>
          <el-input-number
            v-model="editForm[field.key]"
            :controls="false"
            :step="0.01"
            :min="0"
            placeholder="无数据"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSaving" @click="handleSaveEdit">
          {{ editMode === "create" ? "确认新增" : "确认修改" }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { useMonthlyPriceStore } from "@/store/monthlyPrice";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import {
  MONTHLY_PRICE_FIELDS,
  PRICE_FIELD_KEYS,
  monthKey,
} from "@/utils/monthlyPriceForecast";
import { updateMonthlyPrice, createMonthlyPrice } from "./api";
import MonthlyPriceChart from "./components/MonthlyPriceChart.vue";
import PageHeader from "@/components/PageHeader.vue";

const store = useMonthlyPriceStore();
const guidanceStore = useSigningGuidanceStore();
const editVisible = ref(false);
const editSaving = ref(false);
const editMode = ref("edit");
const editForm = ref({});
const uploadRef = ref(null);
const file = ref(null);
const importErrors = ref([]);
const conflictMessage = ref("");

const restFields = computed(() =>
  MONTHLY_PRICE_FIELDS.filter((field) => field.key !== "settle"),
);
const importedRows = computed(() =>
  [...store.rawMonths]
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .map((row) => ({
      ...row,
      key: monthKey(row.year, row.month),
      missing: PRICE_FIELD_KEYS.filter((key) => row[key] == null),
    })),
);
const completeCount = computed(
  () => importedRows.value.filter((row) => !row.missing.length).length,
);
const incompleteList = computed(() =>
  importedRows.value.filter((row) => row.missing.length),
);
const extCount = computed(() => store.months.filter((item) => item.ext).length);
const rangeText = computed(() => {
  const months = store.months;
  if (!months.length) return "";
  const first = months[0].key;
  const last = months[months.length - 1].key;
  return `（${first} ~ ${last}）`;
});
const extMonthText = computed(() =>
  store.months
    .filter((item) => item.ext)
    .map((item) => item.key)
    .join("、"),
);

const editTitle = computed(() =>
  editMode.value === "create"
    ? `新增月度电价 · ${monthKey(editForm.value.year, editForm.value.month)}`
    : `修改月度电价 · ${editForm.value.key || ""}`,
);
const createYearOptions = computed(() => {
  const years = new Set(importedRows.value.map((row) => row.year));
  if (!years.size) years.add(new Date().getFullYear());
  return [...years].sort((a, b) => a - b);
});
// 当前列表只覆盖 store.months 的范围，新增限制在同一区间内，避免保存后看不到新数据
const loadedRange = computed(() => {
  const months = store.months;
  if (!months.length) return null;
  return { first: months[0].key, last: months[months.length - 1].key };
});
function canCreateKey(year, month) {
  const range = loadedRange.value;
  if (!range) return true;
  const key = monthKey(year, month);
  return key >= range.first && key <= range.last;
}
const createMonthOptions = computed(() => {
  const taken = new Set(
    importedRows.value
      .filter((row) => row.year === Number(editForm.value.year))
      .map((row) => row.month),
  );
  return Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    disabled:
      taken.has(index + 1) || !canCreateKey(editForm.value.year, index + 1),
  }));
});

function fmt2(value) {
  return value == null || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toFixed(2);
}

// 整行全部字段都由外推补全的月份
function isFullExt(row) {
  return row.source === "extrapolated";
}

// 部分真实的月份里，仅标记确实由外推补出的字段
function isExtCell(row, key) {
  return (
    row.source === "mixed" &&
    Array.isArray(row.extFields) &&
    row.extFields.includes(key)
  );
}

function fmt1(value) {
  return value == null || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toFixed(1);
}

function gapText(gap) {
  if (gap == null) return "—";
  return `${gap >= 0 ? "+" : ""}${Number(gap).toFixed(2)}`;
}

function gapClass(gap) {
  if (gap == null) return "na";
  return gap >= 0 ? "pos" : "neg";
}

function handleFileChange(uploadFile) {
  importErrors.value = [];
  conflictMessage.value = "";
  file.value = uploadFile.raw || null;
}

function handleExceed(files) {
  uploadRef.value?.clearFiles();
  const raw = files[0];
  uploadRef.value?.handleStart(raw);
  file.value = raw;
}

async function handleImport() {
  if (!file.value) return;
  importErrors.value = [];
  conflictMessage.value = "";
  try {
    const result = await store.importExcel(file.value);
    // 月度电价/月权重已变化，签约指导页需要重新取数并重算年度结算均价
    guidanceStore.invalidateBase();
    ElMessage.success(`导入成功：${result?.rows || 0} 个月份`);
    file.value = null;
    uploadRef.value?.clearFiles();
  } catch (error) {
    const payload = error.response?.data;
    if (payload?.code === "MONTH_EXISTS") {
      conflictMessage.value = payload.error || "存在重合月份，本次上传已取消";
    } else if (payload?.errors?.length) {
      importErrors.value = payload.errors;
    }
    ElMessage.error(payload?.error || "导入失败");
  }
}

function scrollToUpload() {
  document
    .querySelector(".import-toolbar")
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function openEdit(row) {
  const form = { year: row.year, month: row.month, key: row.key };
  MONTHLY_PRICE_FIELDS.forEach((field) => {
    form[field.key] = row[field.key] == null ? null : Number(row[field.key]);
  });
  editMode.value = "edit";
  editForm.value = form;
  editVisible.value = true;
}

function openCreate() {
  const years = createYearOptions.value;
  const year = years[years.length - 1] || new Date().getFullYear();
  const taken = new Set(
    importedRows.value
      .filter((row) => row.year === year)
      .map((row) => row.month),
  );
  const month = Array.from({ length: 12 }, (_, index) => index + 1).find(
    (item) => !taken.has(item) && canCreateKey(year, item),
  );
  if (!month) {
    ElMessage.warning(
      `${year} 年没有可新增的月份（仅支持当前数据范围内且未存在的月份）`,
    );
    return;
  }
  const form = { year, month, key: monthKey(year, month) };
  MONTHLY_PRICE_FIELDS.forEach((field) => {
    form[field.key] = null;
  });
  editMode.value = "create";
  editForm.value = form;
  editVisible.value = true;
}

function handleCreateYearChange() {
  const taken = new Set(
    importedRows.value
      .filter((row) => row.year === Number(editForm.value.year))
      .map((row) => row.month),
  );
  if (
    taken.has(editForm.value.month) ||
    !canCreateKey(editForm.value.year, editForm.value.month)
  ) {
    editForm.value.month = Array.from(
      { length: 12 },
      (_, index) => index + 1,
    ).find(
      (item) => !taken.has(item) && canCreateKey(editForm.value.year, item),
    );
  }
  editForm.value.key = monthKey(editForm.value.year, editForm.value.month);
}

function handleCreateMonthChange() {
  editForm.value.key = monthKey(editForm.value.year, editForm.value.month);
}

async function handleSaveEdit() {
  const year = Number(editForm.value.year);
  const month = Number(editForm.value.month);
  if (editMode.value === "create") {
    if (
      importedRows.value.some((row) => row.year === year && row.month === month)
    ) {
      ElMessage.warning(`${monthKey(year, month)} 已存在，请直接修改该月份`);
      return;
    }
  }
  const payload = {};
  for (const field of MONTHLY_PRICE_FIELDS) {
    const value = editForm.value[field.key];
    if (value === null || value === undefined || value === "") {
      payload[field.key] = null;
      continue;
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
      ElMessage.warning(`${field.label} 必须为数字`);
      return;
    }
    payload[field.key] = num;
  }
  editSaving.value = true;
  try {
    if (editMode.value === "create") {
      await createMonthlyPrice({ year, month, ...payload });
    } else {
      await updateMonthlyPrice(year, month, payload);
    }
    // 真实数据发生变化，必须重新调用含外推逻辑的接口，按最新数据重算外推。
    await store.load();
    // 同步标记签约指导页基础数据失效，避免年度均价与月权重继续使用旧缓存
    guidanceStore.invalidateBase();
    editVisible.value = false;
    ElMessage.success(
      editMode.value === "create" ? "月度电价已新增" : "月度电价已更新",
    );
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "保存失败");
  } finally {
    editSaving.value = false;
  }
}

onMounted(() => {
  store.load();
});
</script>

<style scoped>
.monthly-price-page {
  padding: 20px 24px 40px;
  width: 100%;
  box-sizing: border-box;
  min-height: inherit;
  background:
    radial-gradient(
      900px 340px at 0% 0%,
      rgba(219, 234, 254, 0.6),
      rgba(219, 234, 254, 0) 70%
    ),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}
.layout-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: stretch;
}
.layout-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.layout-col > .section-card {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.layout-col > .section-card :deep(.el-card__body) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.card-divider {
  margin: 18px 0 14px;
}
.detail-card {
  margin-top: 16px;
}
.section-card {
  margin-bottom: 16px;
  border-radius: 12px;
}
.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.card-title {
  font-size: 15px;
  font-weight: 700;
  color: #16202b;
}
.card-desc {
  font-size: 12px;
  color: #8a97a5;
}
.import-toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.import-upload {
  flex: 1;
  min-width: 320px;
}
.import-upload :deep(.el-upload-dragger) {
  padding: 12px;
  border-radius: 10px;
}
.upload-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: #41505f;
}
.upload-icon {
  font-size: 18px;
  color: #2f6fd0;
}
.status-line {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  margin-top: 14px;
  font-size: 13px;
  color: #41505f;
}
.status-item b {
  color: #16202b;
}
.status-item.is-empty {
  color: #8a97a5;
}
.status-item.is-warn {
  color: #b07a1c;
  font-weight: 600;
}
.import-alert {
  margin-top: 14px;
}
.error-line {
  font-size: 12px;
  line-height: 1.7;
}
.sec-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 16px;
  font-size: 15px;
  color: #16202b;
}
.sec-title .bar {
  display: inline-block;
  width: 4px;
  height: 16px;
  border-radius: 3px;
  background: #2f6fd0;
}
.chart-title {
  margin-top: 18px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}
.kpi {
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 11px;
  padding: 16px;
}
.kpi-label {
  font-size: 12.5px;
  color: #41505f;
  font-weight: 600;
}
.kpi-value {
  margin-top: 6px;
  font-size: 23px;
  font-weight: 800;
  color: #16202b;
}
.kpi-value small {
  margin-left: 3px;
  font-size: 11px;
  font-weight: 600;
  color: #8a97a5;
}
.note {
  margin-top: 12px;
  font-size: 12px;
  color: #8a97a5;
  line-height: 1.7;
}
.swipe-hint {
  margin: 0 0 8px;
  font-size: 12px;
  color: #8a97a5;
}
.tbl-wrap {
  max-height: 560px;
  overflow: auto;
  border: 1px solid #eef2f7;
  border-radius: 10px;
}
.data-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
  min-width: 1080px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid #eef2f7;
}
.data-table th:first-child,
.data-table td:first-child {
  text-align: left;
}
.data-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #f8fafc;
  font-size: 11.5px;
  font-weight: 700;
  color: #41505f;
}
.data-table .sticky-col {
  position: sticky;
  left: 0;
  z-index: 1;
  background: #fff;
}
.data-table thead .sticky-col {
  z-index: 3;
  background: #f8fafc;
}
.data-table tbody tr:hover td {
  background: #fafcff;
}
.data-table tbody tr:hover .sticky-col {
  background: #fafcff;
}
.data-table tbody tr.ext-row td {
  background: #fffbf2;
}
.data-table tbody tr.ext-row .sticky-col {
  background: #fffbf2;
}
.data-table tbody tr.ext-row:hover td {
  background: #fff6e6;
}
.data-table tbody tr.ext-row:hover .sticky-col {
  background: #fff6e6;
}
.exttag {
  display: inline-block;
  margin-left: 5px;
  padding: 0 5px;
  border: 1px solid #f0d49a;
  border-radius: 5px;
  background: #fff0d6;
  color: #b07a1c;
  font-size: 10px;
  font-weight: 700;
  vertical-align: 1px;
}
.mixedtag {
  display: inline-block;
  margin-left: 5px;
  padding: 0 5px;
  border: 1px solid #c9dcfa;
  border-radius: 5px;
  background: #eef4ff;
  color: #2c6fbb;
  font-size: 10px;
  font-weight: 700;
  vertical-align: 1px;
}
.cell-ext {
  display: inline-block;
  margin-left: 4px;
  padding: 0 4px;
  border: 1px solid #f0d49a;
  border-radius: 4px;
  background: #fff6e6;
  color: #b07a1c;
  font-size: 9.5px;
  line-height: 14px;
  vertical-align: 1px;
}
.data-table td.ext-cell {
  background: #fffbf2;
}
.unfulltag,
.fulltag {
  display: inline-block;
  margin-left: 5px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  vertical-align: 1px;
}
.unfulltag {
  border: 1px solid #f0d49a;
  background: #fff0d6;
  color: #b07a1c;
}
.fulltag {
  border: 1px solid #cdebd9;
  background: #eefaf3;
  color: #1f9e6a;
}
.raw-wrap {
  flex: 1;
  min-height: 0;
  max-height: 560px;
  overflow: auto;
}
.pos {
  color: #d6453a;
}
.neg {
  color: #1f9e6a;
}
.na {
  color: #c4ced8;
}
@media (max-width: 900px) {
  .layout-grid {
    grid-template-columns: 1fr;
  }
  .layout-col > .section-card {
    height: auto;
  }
  .raw-wrap {
    max-height: none;
  }
  .kpis {
    grid-template-columns: repeat(2, 1fr);
  }
}
.raw-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.head-hint {
  margin: 0;
  text-align: right;
}
.edit-month-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
  margin-bottom: 12px;
}
.op-cell {
  white-space: nowrap;
  text-align: center;
}
.edit-hint {
  margin: 0 0 12px;
  font-size: 12.5px;
  color: #6b7280;
}
.edit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
}
.edit-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.edit-field label {
  font-size: 12px;
  color: #5c6678;
  line-height: 1.4;
}
</style>
