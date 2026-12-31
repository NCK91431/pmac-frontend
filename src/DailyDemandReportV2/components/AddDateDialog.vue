<template>
  <el-dialog
    v-model="visible"
    title="📅 新增日期"
    width="min(1040px, 94vw)"
    top="8vh"
    :close-on-click-modal="false"
    @closed="resetState"
  >
    <div class="date-stepper">
      <div class="stepper-header">
        <span class="stepper-title">选择日期</span>
        <span v-if="selectedDates.length" class="picked-date">
          {{
            selectedDates.length === 1
              ? `已选：${selectedDates[0]}`
              : `已选 ${selectedDates.length} 个日期`
          }}
        </span>
      </div>

      <div class="picker-row">
        <span class="row-label">年</span>
        <div class="year-list">
          <el-button
            v-for="y in yearOptions"
            :key="y"
            size="small"
            :type="y === selectedYear ? 'primary' : ''"
            @click="pickYear(y)"
          >
            {{ y }}
          </el-button>
        </div>
      </div>

      <div class="picker-row">
        <span class="row-label">月</span>
        <div class="month-list">
          <el-button
            v-for="m in 12"
            :key="m"
            size="small"
            class="month-btn"
            :type="m === selectedMonth ? 'primary' : ''"
            :disabled="!isMonthEnabled(selectedYear, m)"
            @click="pickMonth(m)"
          >
            {{ m }}
          </el-button>
        </div>
      </div>

      <div class="calendar">
        <div class="calendar-head">
          <el-button
            text
            size="small"
            class="nav-btn"
            :disabled="!canGoPrevMonth"
            @click="shiftMonth(-1)"
          >
            ‹
          </el-button>
          <span class="calendar-title"
            >{{ selectedYear }} 年 {{ selectedMonth }} 月</span
          >
          <el-button
            text
            size="small"
            class="nav-btn"
            :disabled="!canGoNextMonth"
            @click="shiftMonth(1)"
          >
            ›
          </el-button>
        </div>
        <div class="weekday-row">
          <span v-for="w in weekdays" :key="w">{{ w }}</span>
        </div>
        <div class="day-grid">
          <template v-for="(cell, index) in calendarCells" :key="index">
            <span v-if="!cell.day" class="day-empty" />
            <el-button
              v-else
              text
              size="small"
              class="day-btn"
              :class="{ active: selectedDates.includes(cell.dateStr) }"
              :disabled="cell.disabled"
              @click="pickDay(cell.dateStr)"
            >
              {{ cell.day }}
            </el-button>
          </template>
        </div>
      </div>

      <div class="picker-row batch-row">
        <span class="row-label">批量</span>
        <el-input
          v-model="dateInput"
          type="textarea"
          :autosize="{ minRows: 1 }"
          resize="none"
          class="batch-input"
          placeholder="批量输入日期，支持顿号、中文逗号、英文逗号、空格或换行分隔，如：2027-01-01、2027-01-02，2027-01-03"
        />
        <el-button type="primary" size="small" class="batch-btn" @click="addBatch">
          一键选中
        </el-button>
      </div>
    </div>

    <div v-if="loadingCount > 0" class="v2-add-loading">
      <el-icon class="is-loading"><Loading /></el-icon>
      <span>正在获取日期信息...</span>
    </div>

    <div v-if="batchHint" class="batch-hint">
      <span class="batch-hint-text">{{ batchHint }}</span>
      <el-button link type="primary" size="small" @click="clearInvalidTokens">
        一键剔除
      </el-button>
    </div>

    <el-alert
      v-if="error"
      :title="error"
      type="error"
      show-icon
      :closable="false"
      class="v2-add-alert"
    />

    <div v-if="previewRows.length" class="preview-section">
      <div class="preview-title-row">
        <span class="preview-title">日期信息预览</span>
        <div v-if="batches.length" class="batch-chips">
          <span
            v-for="b in batches"
            :key="b.id"
            class="batch-chip"
            :style="{ background: b.color }"
          >
            批量 {{ b.dates.length }} 个日期
            <button type="button" class="chip-close" @click="removeBatch(b.id)">
              ×
            </button>
          </span>
        </div>
      </div>
      <div class="v2-table-wrapper">
        <el-table
          :data="previewTableData"
          border
          class="v2-table"
          style="width: 100%"
          :row-style="rowStyle"
        >
          <el-table-column type="index" label="#" width="36px" align="center" />
          <el-table-column prop="date" label="日期" width="85px" />
          <el-table-column prop="day_of_the_week" label="星期" width="50px" />
          <el-table-column prop="date_type" label="日期类型" width="70px" />
          <el-table-column prop="holiday_name" label="节假日" width="65px" />
          <el-table-column prop="temperatureMin" label="最低温" width="50px" />
          <el-table-column prop="temperatureMax" label="最高温" width="50px" />
          <el-table-column
            prop="cloudCoverEarlyMorning"
            label="凌晨云量"
            width="50px"
          />
          <el-table-column
            prop="cloudCoverMorning"
            label="上午云量"
            width="50px"
          />
          <el-table-column
            prop="cloudCoverAfternoon"
            label="下午云量"
            width="50px"
          />
          <el-table-column
            prop="cloudCoverEvening"
            label="晚上云量"
            width="50px"
          />
          <el-table-column prop="windSpeed" label="风速" width="45px" />
          <el-table-column prop="windDirection" label="风向°" width="45px" />
          <el-table-column prop="weather" label="天气" width="55px" />
          <el-table-column label="操作" width="70px" align="center">
            <template #default="{ row }">
              <el-button link type="danger" size="small" @click="removeRow(row.date)">
                移除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <template #footer>
      <div class="v2-add-footer">
        <el-button class="v2-btn-cancel" @click="handleCancel">取消</el-button>
        <el-button
          class="v2-btn-confirm"
          :disabled="!previewRows.length"
          @click="handleConfirm"
        >
          ✔ 确定添加
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from "vue";
import { Loading } from "@element-plus/icons-vue";
import { manualDateApi } from "@/DailyDemandReportV2/api";
import { useDailyDeclarationV2Store } from "@/store/dailyDeclarationV2";

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["update:modelValue"]);

const store = useDailyDeclarationV2Store();

const now = new Date();
const todayYear = now.getFullYear();
const todayMonth = now.getMonth() + 1;

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// 可选范围：近 3 年（今天往前 2 年）~ 明天
const minDate = new Date(todayYear - 2, now.getMonth(), now.getDate());
const maxDate = new Date(todayYear, now.getMonth(), now.getDate() + 1);
const minDateStr = formatDate(minDate);
const maxDateStr = formatDate(maxDate);
// 年份按钮按可选区间动态生成，跨年时自动包含下一年（如 2027）
const yearOptions = Array.from(
  { length: maxDate.getFullYear() - minDate.getFullYear() + 1 },
  (_, i) => minDate.getFullYear() + i
);
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

const selectedYear = ref(todayYear);
const selectedMonth = ref(todayMonth);

// 支持多选：selectedDates 保存已选日期，previewRows 与之一一对应
const selectedDates = ref([]);
const previewRows = ref([]);
const loadingCount = ref(0);
const error = ref("");

// 批量输入：同一批添加的日期在预览表中使用同一底色
const dateInput = ref("");
const batchHint = ref("");
let batchSeq = 0;
const BATCH_COLORS = [
  "#e6f7ff",
  "#f6ffed",
  "#fff7e6",
  "#f9f0ff",
  "#e6fffb",
  "#fff1f0",
];

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit("update:modelValue", val),
});

function isMonthEnabled(year, month) {
  const first = new Date(year, month - 1, 1);
  const last = new Date(year, month, 0);
  return last >= minDate && first <= maxDate;
}

function offsetMonth(year, month, delta) {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

const canGoPrevMonth = computed(() => {
  const prev = offsetMonth(selectedYear.value, selectedMonth.value, -1);
  return isMonthEnabled(prev.year, prev.month);
});

const canGoNextMonth = computed(() => {
  const next = offsetMonth(selectedYear.value, selectedMonth.value, 1);
  return isMonthEnabled(next.year, next.month);
});

function isAdded(dateStr) {
  return store.allSelectedDates.some((d) => d.date === dateStr);
}

const calendarCells = computed(() => {
  const y = selectedYear.value;
  const m = selectedMonth.value;
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({
      day: d,
      dateStr,
      disabled: dateStr < minDateStr || dateStr > maxDateStr || isAdded(dateStr),
    });
  }
  return cells;
});

// 预览表格数据：把请求结果与选中状态合并成行
const previewTableData = computed(() =>
  previewRows.value.map((row) => ({
    ...(row.data || {}),
    date: row.date,
    loading: row.loading,
    error: row.error,
    batchId: row.batchId,
  }))
);

// 批量添加的批次（用于同色显示与整批移除）
const batches = computed(() => {
  const map = new Map();
  previewRows.value.forEach((row) => {
    if (!row.batchId) return;
    if (!map.has(row.batchId)) map.set(row.batchId, []);
    map.get(row.batchId).push(row.date);
  });
  return [...map.entries()].map(([id, dates]) => ({
    id,
    dates,
    color: BATCH_COLORS[(id - 1) % BATCH_COLORS.length],
  }));
});

function rowStyle({ row }) {
  if (!row.batchId) return {};
  return { background: BATCH_COLORS[(row.batchId - 1) % BATCH_COLORS.length] };
}

// 单个日期归一化：支持 2027-01-01 / 2027/1/1 两种写法
function normalizeDateToken(token) {
  const m = token.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function removeBatch(batchId) {
  const dates = previewRows.value
    .filter((r) => r.batchId === batchId)
    .map((r) => r.date);
  previewRows.value = previewRows.value.filter((r) => r.batchId !== batchId);
  selectedDates.value = selectedDates.value.filter((d) => !dates.includes(d));
}

// 一键选中输入框中的多个日期（顿号/中文逗号/英文逗号/空格/换行分隔）
// 判定无效的条件：格式错误、年份不在可选年份内、晚于 D+1、已选中或已存在
function addBatch() {
  const tokens = dateInput.value.split(/[、，,\s]+/).filter(Boolean);
  batchHint.value = "";
  if (!tokens.length) {
    error.value = "请输入至少一个日期";
    return;
  }
  error.value = "";

  const minYear = minDate.getFullYear();
  const maxYear = maxDate.getFullYear();
  const valid = [];
  const wrongFormat = [];
  const wrongYear = [];
  const outOfRange = [];
  const duplicated = [];

  tokens.forEach((token) => {
    const dateStr = normalizeDateToken(token);
    if (!dateStr) {
      wrongFormat.push(token);
      return;
    }
    const year = Number(dateStr.slice(0, 4));
    if (year < minYear || year > maxYear) {
      wrongYear.push(token);
      return;
    }
    if (dateStr > maxDateStr) {
      outOfRange.push(token);
      return;
    }
    if (
      isAdded(dateStr) ||
      selectedDates.value.includes(dateStr) ||
      valid.includes(dateStr)
    ) {
      duplicated.push(token);
      return;
    }
    valid.push(dateStr);
  });

  const rejected = [...wrongFormat, ...wrongYear, ...outOfRange, ...duplicated];

  if (valid.length) {
    batchSeq += 1;
    const batchId = batchSeq;
    valid.forEach((dateStr) => {
      selectedDates.value.push(dateStr);
      previewRows.value.push({
        date: dateStr,
        loading: true,
        data: null,
        error: "",
        batchId,
      });
      loadRow(dateStr);
    });
    // 输入框只保留未通过的日期，便于二次处理或一键剔除
    dateInput.value = rejected.join(" ");
  }

  const parts = [];
  if (wrongFormat.length) parts.push(`格式错误：${wrongFormat.join("、")}`);
  if (wrongYear.length) parts.push(`年份不在 ${minYear}-${maxYear}：${wrongYear.join("、")}`);
  if (outOfRange.length) parts.push(`晚于可申报日期（D+1）：${outOfRange.join("、")}`);
  if (duplicated.length) parts.push(`已选中或已存在：${duplicated.join("、")}`);
  if (parts.length) batchHint.value = parts.join("；");
}

// 一键剔除提示中的无效日期（清空输入框与提示）
function clearInvalidTokens() {
  dateInput.value = "";
  batchHint.value = "";
}

function pickYear(year) {
  selectedYear.value = year;
  if (!isMonthEnabled(year, selectedMonth.value)) {
    for (let m = 1; m <= 12; m++) {
      if (isMonthEnabled(year, m)) {
        selectedMonth.value = m;
        break;
      }
    }
  }
}

function pickMonth(month) {
  if (!isMonthEnabled(selectedYear.value, month)) return;
  selectedMonth.value = month;
}

function shiftMonth(delta) {
  const target = offsetMonth(selectedYear.value, selectedMonth.value, delta);
  if (!isMonthEnabled(target.year, target.month)) return;
  selectedYear.value = target.year;
  selectedMonth.value = target.month;
}

function removeRow(dateStr) {
  selectedDates.value = selectedDates.value.filter((d) => d !== dateStr);
  previewRows.value = previewRows.value.filter((r) => r.date !== dateStr);
}

async function loadRow(dateStr) {
  const row = previewRows.value.find((r) => r.date === dateStr);
  if (!row) return;
  row.loading = true;
  loadingCount.value += 1;
  try {
    const res = await manualDateApi(dateStr);
    const body = res.data;
    if (body.success) {
      row.data = body.data;
    } else {
      error.value = `${dateStr}：${body.error || "获取日期信息失败"}`;
    }
  } catch (e) {
    error.value = `${dateStr}：${e.message || "网络请求失败，请稍后重试"}`;
  } finally {
    row.loading = false;
    loadingCount.value -= 1;
  }
}

// 点击日期切换选中状态：再次点击已选日期即取消
function pickDay(dateStr) {
  if (dateStr < minDateStr || dateStr > maxDateStr || isAdded(dateStr)) return;
  if (selectedDates.value.includes(dateStr)) {
    removeRow(dateStr);
    return;
  }
  selectedDates.value.push(dateStr);
  previewRows.value.push({ date: dateStr, loading: true, data: null, error: "" });
  error.value = "";
  loadRow(dateStr);
}

function resetState() {
  selectedDates.value = [];
  previewRows.value = [];
  loadingCount.value = 0;
  selectedYear.value = todayYear;
  selectedMonth.value = todayMonth;
  error.value = "";
  dateInput.value = "";
  batchHint.value = "";
}

function handleConfirm() {
  const rows = previewRows.value.filter((r) => r.data).map((r) => r.data);
  if (!rows.length) return;
  rows.forEach((row) => store.addManualDate(row));
  visible.value = false;
}

function handleCancel() {
  resetState();
  visible.value = false;
}
</script>

<style scoped lang="scss">
.date-stepper {
  padding: 10px 12px;
  background: #fafafa;
  border-radius: 8px;
}

.stepper-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.stepper-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.picked-date {
  padding: 1px 6px;
  font-size: 11px;
  color: #1890ff;
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  border-radius: 4px;
  white-space: nowrap;
}

.picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.row-label {
  flex: none;
  width: 14px;
  font-size: 12px;
  color: #909399;
}

.year-list {
  display: flex;
  gap: 6px;
}

.year-list .el-button {
  margin-left: 0;
}

.month-list {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
}

.month-list .el-button {
  margin-left: 0;
}

.month-list .month-btn {
  width: 100%;
  padding: 0;
}

.calendar {
  max-width: 340px;
  margin: 0 auto;
  padding: 8px 10px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

.calendar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.calendar-title {
  font-size: 12px;
  font-weight: 600;
  color: #303133;
}

.calendar-head .nav-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  margin-left: 0;
  font-size: 14px;
}

.weekday-row,
.day-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.weekday-row span {
  padding: 2px 0;
  font-size: 11px;
  color: #909399;
  text-align: center;
}

.day-empty {
  height: 26px;
}

.day-grid .day-btn {
  width: 100%;
  height: 26px;
  padding: 0;
  margin-left: 0;
  font-size: 12px;
  border-radius: 4px;
}

.day-grid .day-btn.active {
  color: #fff;
  background: #1890ff;

  &:hover {
    background: #40a9ff;
  }
}

.preview-section {
  margin-top: 16px;
}

.batch-row {
  align-items: flex-start;
  margin-top: 12px;
  margin-bottom: 0;
}

.batch-hint {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 12px;
  padding: 8px 12px;
  background: #fff2f0;
  border: 1px solid #ffccc7;
  border-radius: 6px;
  font-size: 12px;
  color: #cf1322;
  line-height: 1.6;
}

.batch-hint-text {
  flex: 1;
}

.batch-row .row-label {
  width: auto;
  white-space: nowrap;
  line-height: 30px;
}

.batch-input {
  flex: 1;

  :deep(.el-textarea__inner) {
    overflow: hidden;
    resize: none;
    line-height: 1.6;
  }
}

.batch-btn {
  margin-left: 0;
}

.preview-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.batch-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.batch-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid #d9d9d9;
  font-size: 11px;
  color: #303133;
}

.chip-close {
  border: none;
  background: transparent;
  padding: 0 2px;
  font-size: 12px;
  line-height: 1;
  color: #909399;
  cursor: pointer;

  &:hover {
    color: #ff4d4f;
  }
}

.preview-title {
  font-weight: 600;
  font-size: 13px;
  color: #606266;
  margin-bottom: 8px;
  padding-left: 2px;
}

.v2-add {
  &-loading {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
    font-size: 14px;
    color: #909399;
  }

  &-alert {
    margin-top: 16px;
  }

  &-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }
}

.v2-table-wrapper {
  margin-top: 8px;
  overflow-x: auto;

  :deep(.el-table) {
    border: none;
    font-size: 12px;
    color: #606266;

    &::before,
    &::after {
      display: none;
    }
  }

  :deep(.el-table__inner-wrapper) {
    border: none;
  }

  :deep(th.el-table__cell) {
    background: #f5f7fa !important;
    color: #303133;
    font-weight: 600;
    padding: 0;
    border: 1px solid #ebeef5 !important;

    .cell {
      padding: 8px 2px;
      line-height: 1.4;
      white-space: nowrap;
      text-align: center;
    }
  }

  :deep(td.el-table__cell) {
    padding: 0;
    border: 1px solid #ebeef5;
    color: #606266;

    .cell {
      padding: 6px 2px;
      line-height: 1.4;
      text-align: center;
    }
  }
}

.v2-btn-cancel {
  padding: 8px 20px;
  border-radius: 6px;
  font-size: 14px;
  color: #666;
  border: 1px solid #d9d9d9;
  background: #fff;

  &:hover {
    color: #1890ff;
    border-color: #1890ff;
  }
}

.v2-btn-confirm {
  padding: 8px 20px;
  border-radius: 6px;
  font-size: 14px;
  color: #fff;
  background: #1890ff;
  border: 1px solid #1890ff;

  &:hover {
    background: #40a9ff;
    border-color: #40a9ff;
  }

  &:disabled {
    background: #a0cfff;
    border-color: #a0cfff;
    cursor: not-allowed;
  }
}
</style>
