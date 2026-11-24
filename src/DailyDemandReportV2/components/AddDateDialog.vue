<template>
  <el-dialog
    v-model="visible"
    title="📅 新增日期"
    width="720px"
    top="8vh"
    :close-on-click-modal="false"
    @closed="resetState"
  >
    <div class="date-stepper">
      <div class="stepper-header">
        <span class="stepper-title">选择日期</span>
        <span v-if="date" class="picked-date">已选：{{ date }}</span>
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
              :class="{ active: cell.dateStr === date }"
              :disabled="cell.disabled || loading"
              @click="pickDay(cell.dateStr)"
            >
              {{ cell.day }}
            </el-button>
          </template>
        </div>
      </div>
    </div>

    <div v-if="loading" class="v2-add-loading">
      <el-icon class="is-loading"><Loading /></el-icon>
      <span>正在获取日期信息...</span>
    </div>

    <el-alert
      v-if="warning"
      :title="warning"
      type="warning"
      show-icon
      :closable="false"
      class="v2-add-alert"
    />

    <el-alert
      v-if="error"
      :title="error"
      type="error"
      show-icon
      :closable="false"
      class="v2-add-alert"
    />

    <div v-if="previewData" class="preview-section">
      <div class="preview-title">日期信息预览</div>
      <div class="v2-table-wrapper">
        <el-table
          :data="[previewData]"
          border
          class="v2-table"
          style="width: 100%"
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
        </el-table>
      </div>
    </div>

    <template #footer>
      <div class="v2-add-footer">
        <el-button class="v2-btn-cancel" @click="handleCancel">取消</el-button>
        <el-button
          class="v2-btn-confirm"
          :disabled="!previewData || !!warning"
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
const yearOptions = [todayYear - 2, todayYear - 1, todayYear];
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

const selectedYear = ref(todayYear);
const selectedMonth = ref(todayMonth);

const date = ref("");
const loading = ref(false);
const error = ref("");
const warning = ref("");
const previewData = ref(null);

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
      disabled: dateStr < minDateStr || dateStr > maxDateStr,
    });
  }
  return cells;
});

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

function pickDay(dateStr) {
  if (dateStr < minDateStr || dateStr > maxDateStr) return;
  date.value = dateStr;
  handleDateChange(dateStr);
}

function resetState() {
  date.value = "";
  selectedYear.value = todayYear;
  selectedMonth.value = todayMonth;
  loading.value = false;
  error.value = "";
  warning.value = "";
  previewData.value = null;
}

async function handleDateChange(val) {
  if (!val) {
    resetState();
    return;
  }

  error.value = "";
  warning.value = "";
  previewData.value = null;

  const exists = store.allSelectedDates.some((d) => d.date === val);
  if (exists) {
    warning.value = `日期 ${val} 已存在，请勿重复添加`;
    return;
  }

  loading.value = true;
  try {
    const res = await manualDateApi(val);
    const body = res.data;
    if (body.success) {
      previewData.value = body.data;
    } else {
      error.value = body.error || "获取日期信息失败";
    }
  } catch (e) {
    error.value = e.message || "网络请求失败，请稍后重试";
  } finally {
    loading.value = false;
  }
}

function handleConfirm() {
  if (!previewData.value) return;
  store.addManualDate(previewData.value);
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
