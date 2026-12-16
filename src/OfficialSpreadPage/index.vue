<template>
  <div class="official-spread-page">
    <div class="page-header">
      <div>
        <h2>价差官方统调版查询</h2>
        <p class="description">
          数据范围 {{ range.startDate || "2026-10-08" }} 至
          {{ range.endDate || "昨天" }}，缺失日期支持一键补齐
        </p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadRecords">
        刷新
      </el-button>
    </div>

    <div class="summary-grid">
      <div class="summary-card">
        <span class="summary-label">覆盖天数</span>
        <span class="summary-value">{{ summary.total }}</span>
      </div>
      <div class="summary-card">
        <span class="summary-label">已拉取</span>
        <span class="summary-value success">{{ summary.complete }}</span>
      </div>
      <div class="summary-card">
        <span class="summary-label">缺失（含不完整）</span>
        <span class="summary-value danger">{{ summary.pending }}</span>
      </div>
      <div class="summary-card">
        <span class="summary-label">时段不完整</span>
        <span class="summary-value warning">{{ summary.incomplete }}</span>
      </div>
    </div>

    <div class="toolbar">
      <el-radio-group v-model="statusFilter">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button value="complete">已拉取</el-radio-button>
        <el-radio-button value="pending">缺失</el-radio-button>
        <el-radio-button value="incomplete">不完整</el-radio-button>
      </el-radio-group>
      <el-button
        type="primary"
        :icon="Upload"
        :loading="backfilling"
        :disabled="!backfillTargets.length || backfilling"
        @click="handleBackfillAll"
      >
        一键补齐{{ backfillTargets.length ? `（${backfillTargets.length}）` : "" }}
      </el-button>
    </div>

    <div v-if="backfilling" class="backfill-progress">
      <div class="progress-text">
        <span>
          {{ backfillDone }}/{{ backfillTotal }} 正在补齐
          {{ backfillCurrent }}
        </span>
        <span>{{ progressPercentage }}%</span>
      </div>
      <el-progress
        :percentage="progressPercentage"
        :show-text="false"
        :stroke-width="8"
      />
    </div>

    <el-table
      v-loading="loading"
      :data="filteredDays"
      border
      stripe
      style="width: 100%"
    >
      <el-table-column prop="date" label="日期" width="140" align="center" />
      <el-table-column label="星期" width="90" align="center">
        <template #default="{ row }">{{ getWeekday(row.date) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="STATUS_META[row.status].type" size="small">
            {{ STATUS_META[row.status].label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="时段数" width="100" align="center">
        <template #default="{ row }">
          <span :class="{ 'cell-missing': row.status === 'missing' }">
            {{ row.status === "missing" ? "-" : row.periodCount }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="更新时间" min-width="170" align="center">
        <template #default="{ row }">{{ row.updatedAt || "-" }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            size="small"
            :disabled="row.status === 'missing'"
            @click="openDetail(row)"
          >
            查看详情
          </el-button>
          <el-button
            link
            size="small"
            :type="row.status === 'missing' ? 'danger' : 'warning'"
            :loading="fetchingDate === row.date"
            :disabled="backfilling"
            @click="handleFetchOne(row)"
          >
            {{ row.status === "missing" ? "补齐" : "重新拉取" }}
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="当前筛选条件下没有数据" :image-size="90" />
      </template>
    </el-table>

    <el-dialog
      v-model="detailVisible"
      :title="detailTitle"
      width="560px"
      destroy-on-close
    >
      <div v-loading="detailLoading">
        <el-table :data="detailRows" border size="small" max-height="480">
          <el-table-column prop="period" label="时段" width="120" align="center" />
          <el-table-column label="低价方向" width="120" align="center">
            <template #default="{ row }">
              <el-tag
                :type="row.spreadDirection ? 'success' : 'info'"
                size="small"
              >
                {{ row.spreadDirection ? "日前" : "实时" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="probability" label="日前低概率" align="center" />
        </el-table>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, h, onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Refresh, Upload } from "@element-plus/icons-vue";
import {
  officialSpreadRecordsApi,
  officialSpreadDetailApi,
  fetchOfficialSpreadApi,
} from "./api";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const PERIODS = Array.from(
  { length: 24 },
  (_, index) => `${String(index).padStart(2, "0")}:00`,
);
const STATUS_META = {
  complete: { label: "已拉取", type: "success" },
  incomplete: { label: "不完整", type: "warning" },
  missing: { label: "缺失", type: "danger" },
};

const loading = ref(false);
const range = ref({ startDate: "", endDate: "" });
const days = ref([]);
const summary = ref({
  total: 0,
  complete: 0,
  recorded: 0,
  missing: 0,
  incomplete: 0,
  pending: 0,
});
const statusFilter = ref("all");

const backfilling = ref(false);
const backfillTargets = ref([]);
const backfillTotal = ref(0);
const backfillDone = ref(0);
const backfillCurrent = ref("");
const fetchingDate = ref("");

const detailVisible = ref(false);
const detailLoading = ref(false);
const detailTitle = ref("");
const detailRows = ref([]);

const filteredDays = computed(() => {
  if (statusFilter.value === "all") return days.value;
  if (statusFilter.value === "pending") {
    return days.value.filter((day) => day.status !== "complete");
  }
  return days.value.filter((day) => day.status === statusFilter.value);
});

const progressPercentage = computed(() => {
  if (!backfillTotal.value) return 0;
  return Math.round((backfillDone.value / backfillTotal.value) * 100);
});

onMounted(() => {
  loadRecords();
});

async function loadRecords() {
  loading.value = true;
  try {
    const response = await officialSpreadRecordsApi();
    const body = response.data;
    if (!body?.success) {
      throw new Error(body?.error || "查询记录失败");
    }

    days.value = body.data.days || [];
    summary.value = body.data.summary || summary.value;
    range.value = {
      startDate: body.data.startDate,
      endDate: body.data.endDate,
    };
    backfillTargets.value = days.value.filter(
      (day) => day.status !== "complete",
    );
  } catch (error) {
    ElMessage.error(extractError(error, "查询记录失败"));
  } finally {
    loading.value = false;
  }
}

function getWeekday(dateStr) {
  return WEEKDAYS[new Date(`${dateStr}T00:00:00`).getDay()];
}

async function handleBackfillAll() {
  if (!backfillTargets.value.length || backfilling.value) return;

  const dates = backfillTargets.value.map((day) => day.date);
  try {
    await ElMessageBox.confirm(
      `将补齐 ${dates.length} 天数据，第三方单日响应可能需要 30~40 秒，期间请勿关闭页面。`,
      "一键补齐",
      {
        type: "warning",
        confirmButtonText: "开始补齐",
        cancelButtonText: "取消",
      },
    );
  } catch {
    return;
  }

  backfilling.value = true;
  backfillTotal.value = dates.length;
  backfillDone.value = 0;
  const succeeded = [];
  const failed = [];

  for (const date of dates) {
    backfillCurrent.value = date;
    try {
      const response = await fetchOfficialSpreadApi(date);
      if (!response.data?.success) {
        throw new Error(response.data?.error || "补齐失败");
      }
      succeeded.push(date);
    } catch (error) {
      failed.push({ date, reason: extractError(error, "补齐失败") });
    }
    backfillDone.value += 1;
  }

  backfilling.value = false;
  backfillCurrent.value = "";
  await loadRecords();
  showBackfillResult(succeeded, failed);
}

function showBackfillResult(succeeded, failed) {
  const lines = [];
  if (succeeded.length) {
    lines.push(`已成功补齐 ${succeeded.length} 天：\n${succeeded.join("、")}`);
  }
  if (failed.length) {
    lines.push(
      `失败 ${failed.length} 天：\n${failed
        .map((item) => `${item.date}（${item.reason}）`)
        .join("\n")}`,
    );
  }
  if (!lines.length) return;

  ElMessageBox.alert(
    h(
      "div",
      {
        style:
          "max-height: 320px; overflow-y: auto; line-height: 1.8; white-space: pre-line;",
      },
      lines.join("\n\n"),
    ),
    "一键补齐结果",
    {
      confirmButtonText: "知道了",
      type: failed.length ? "warning" : "success",
    },
  ).catch(() => {});
}

async function handleFetchOne(row) {
  if (fetchingDate.value) return;

  if (row.status !== "missing") {
    try {
      await ElMessageBox.confirm(
        `将重新拉取并覆盖 ${row.date} 的数据，是否继续？`,
        "重新拉取",
        { type: "warning", confirmButtonText: "确定", cancelButtonText: "取消" },
      );
    } catch {
      return;
    }
  }

  fetchingDate.value = row.date;
  try {
    const response = await fetchOfficialSpreadApi(row.date);
    if (!response.data?.success) {
      throw new Error(response.data?.error || "拉取失败");
    }
    ElMessage.success(
      `${row.date} 已${row.status === "missing" ? "补齐" : "重新拉取"}，共 ${response.data.data.periodCount} 个时段`,
    );
    await loadRecords();
  } catch (error) {
    ElMessage.error(extractError(error, "拉取失败"));
  } finally {
    fetchingDate.value = "";
  }
}

async function openDetail(row) {
  detailVisible.value = true;
  detailLoading.value = true;
  detailTitle.value = `${row.date} 时段明细`;
  detailRows.value = [];

  try {
    const response = await officialSpreadDetailApi(row.date);
    const body = response.data;
    if (!body?.success) {
      throw new Error(body?.error || "查询明细失败");
    }

    const periods = body.data.periods || {};
    detailRows.value = PERIODS.map((period) => {
      const item = periods[period];
      return {
        period,
        spreadDirection: Boolean(item?.spread_direction),
        probability:
          item?.low_probability === null || item?.low_probability === undefined
            ? "-"
            : `${Math.round(Number(item.low_probability) * 100)}%`,
      };
    });
  } catch (error) {
    ElMessage.error(extractError(error, "查询明细失败"));
    detailVisible.value = false;
  } finally {
    detailLoading.value = false;
  }
}

function extractError(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
}
</script>

<style scoped>
.official-spread-page {
  padding: 24px;
  min-height: 100vh;
  background-color: #f5f7fa;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0 0 8px;
  font-size: 24px;
  font-weight: 600;
  color: #1f1f1f;
}

.page-header .description {
  margin: 0;
  font-size: 14px;
  color: #666;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px 20px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
}

.summary-label {
  font-size: 13px;
  color: #909399;
}

.summary-value {
  font-size: 26px;
  font-weight: 600;
  color: #303133;
}

.summary-value.success {
  color: #67c23a;
}

.summary-value.danger {
  color: #f56c6c;
}

.summary-value.warning {
  color: #e6a23c;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
}

.backfill-progress {
  margin-bottom: 16px;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
}

.progress-text {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 13px;
  color: #606266;
}

.cell-missing {
  color: #c0c4cc;
}

:deep(.el-table) {
  border-radius: 8px;
  overflow: hidden;
}

@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
}
</style>
