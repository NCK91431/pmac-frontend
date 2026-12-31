<template>
  <div class="rev-sync-page">
    <PageHeader
      title="实测数据同步"
      subtitle="先把第三方 15 分钟实测数据同步到本地，收益归因测算只读本地库，不再现场访问第三方"
      icon="bi bi-cloud-arrow-down"
    >
      <template #actions>
        <el-tag type="info" effect="plain" size="small">2026 年</el-tag>
        <el-button size="small" :loading="loading" @click="reload">
          <i class="bi bi-arrow-clockwise" /> 重新加载
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="section-card park-card">
      <div class="filter-row">
        <span class="filter-label">园区</span>
        <el-select
          v-model="siteId"
          filterable
          placeholder="选择园区"
          class="park-select"
          :loading="parksLoading"
          @change="handleSiteChange"
        >
          <el-option v-for="p in parks" :key="p.site_id" :label="p.name || p.site_id" :value="p.site_id">
            <span>{{ p.name || p.site_id }}</span>
            <span class="option-sub">{{ p.province || "—" }} · {{ p.platform || "—" }}</span>
          </el-option>
        </el-select>
      </div>
      <div class="park-hero">
        <div class="park-name">{{ currentPark?.name || "请选择园区" }}</div>
        <div v-if="currentPark" class="park-meta">
          <el-tag size="small" effect="plain" type="info">site_id {{ currentPark.site_id }}</el-tag>
          <el-tag size="small" effect="plain" type="info">{{ currentPark.province || "—" }}</el-tag>
          <el-tag size="small" effect="plain" type="info">平台 {{ currentPark.platform || "—" }}</el-tag>
          <el-tag size="small" effect="plain" type="info">
            额定 {{ currentPark.ess_kw || "—" }}kW / {{ currentPark.ess_kwh || "—" }}kWh
          </el-tag>
          <el-tag size="small" effect="plain" type="info">光伏 {{ currentPark.pv_kwp || "—" }}kWp</el-tag>
        </div>
      </div>
    </el-card>

    <el-card shadow="never" class="section-card">
      <div class="stat-grid">
        <div class="stat-item">
          <span class="stat-label">已同步至</span>
          <b class="stat-value">{{ status.latest_date || "—" }}</b>
        </div>
        <div class="stat-item">
          <span class="stat-label">本月已存 / 应存</span>
          <b class="stat-value">
            {{ monthStat.stored }}
            <small>/ {{ monthStat.expected }} 天</small>
          </b>
        </div>
        <div class="stat-item">
          <span class="stat-label">本月缺失</span>
          <b class="stat-value" :class="{ 'is-warn': monthStat.missing > 0 }">
            {{ monthStat.missing }}
            <small>天</small>
          </b>
        </div>
        <div class="stat-item">
          <span class="stat-label">最近同步时间</span>
          <b class="stat-value is-small">{{ status.last_sync_at || "—" }}</b>
        </div>
      </div>
    </el-card>

    <el-card v-if="job" shadow="never" class="section-card">
      <div class="job-head">
        <span class="job-title">
          {{ job.state === "running" ? "正在同步" : job.state === "done" ? "同步完成" : "同步中断" }}
          · {{ job.park_name }}
        </span>
        <span class="job-meta">
          {{ job.done }}/{{ job.total }} 天
          <template v-if="job.current_date"> · 当前 {{ job.current_date }}</template>
        </span>
      </div>
      <el-progress :percentage="jobPercent" :status="job.state === 'failed' ? 'exception' : undefined" />
      <div class="job-stats">
        <el-tag type="success" size="small" effect="plain">成功 {{ job.ok }}</el-tag>
        <el-tag type="warning" size="small" effect="plain">未收盘 {{ job.partial }}</el-tag>
        <el-tag type="danger" size="small" effect="plain">失败 {{ job.failed }}</el-tag>
        <el-tag type="info" size="small" effect="plain">已跳过 {{ job.skipped }}</el-tag>
      </div>
      <div v-if="job.errors.length" class="job-errors">
        <div v-for="(e, i) in job.errors.slice(-5)" :key="i">{{ e.date }}：{{ e.error }}</div>
      </div>
    </el-card>

    <el-card shadow="never" class="section-card">
      <div class="block-head">
        <span class="block-title">2026 年月度覆盖</span>
        <el-tag type="info" size="small" effect="plain">
          本月 {{ monthStat.stored }}/{{ monthStat.expected }} 天
        </el-tag>
        <span class="block-desc">已存 / 应存（应存按已过天数计算）；点击月份切换</span>
      </div>
      <div class="month-tags">
        <el-tag
          v-for="m in months"
          :key="m.month"
          size="large"
          :type="m.expected === 0 ? 'info' : m.stored >= m.expected ? 'success' : m.stored === 0 ? 'danger' : 'warning'"
          effect="light"
          class="month-tag"
          :class="{ 'is-active': m.month === currentMonthNumber }"
          @click="selectMonth(m.month)"
        >
          {{ m.month }}月 {{ m.stored }}/{{ m.expected }}
        </el-tag>
      </div>
      <div class="pull-row">
        <span class="filter-label">拉取日期</span>
        <el-date-picker
          v-model="selectedRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :disabled-date="disabledPullDate"
          style="width: 300px"
        />
        <el-tag v-if="pullDates.length" size="small" effect="plain">已选 {{ pullDates.length }} 天</el-tag>
        <el-button :disabled="!siteId" @click="checkMissing">
          <i class="bi bi-search" /> 检查缺失日期
        </el-button>
        <el-button
          type="primary"
          :disabled="!siteId || !pullDates.length || running"
          :loading="starting"
          @click="handlePull"
        >
          <i class="bi bi-cloud-arrow-down" /> 拉取
        </el-button>
        <el-button
          type="danger"
          plain
          :disabled="!siteId || running || !days.length"
          @click="handleDeleteMonth"
        >
          <i class="bi bi-trash" /> 删除整月
        </el-button>
      </div>
      <div class="toolbar-note">
        仅支持 2026 年：先选月份，再选择该月内的日期范围。已完整同步的日期不可选，范围内已同步的日期会自动跳过；如需重新拉取，请先在下方「日期明细」中删除该天，或点「删除整月」清空整月后再拉取。
      </div>
    </el-card>

    <el-card shadow="never" class="section-card">
      <div class="block-head">
        <span class="block-title">{{ monthLabel }} 日期明细</span>
        <el-tag type="info" size="small" effect="plain">已同步 {{ days.length }} 天</el-tag>
        <el-tag v-if="missingInRange.length" type="danger" size="small" effect="plain">
          缺失 {{ missingInRange.length }} 天
        </el-tag>
        <span class="block-desc">按日期升序；标红为未同步；partial 表示当日未收盘或平台缺点</span>
      </div>
      <el-table
        v-loading="daysLoading"
        :data="tableRows"
        size="small"
        border
        empty-text="该月暂无同步记录"
        :row-class-name="rowClassName"
        show-summary
        :summary-method="monthSummary"
      >
        <el-table-column prop="date" label="日期" width="110" fixed />
        <el-table-column label="负荷 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.loadKwh) }}</template>
        </el-table-column>
        <el-table-column label="光伏 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.pvKwh) }}</template>
        </el-table-column>
        <el-table-column label="上网 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.pvGridKwh) }}</template>
        </el-table-column>
        <el-table-column label="充电 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.chargeKwh) }}</template>
        </el-table-column>
        <el-table-column label="放电 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.dischargeKwh) }}</template>
        </el-table-column>
        <el-table-column label="购电 kWh" width="100" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.buyKwh) }}</template>
        </el-table-column>
        <el-table-column label="SOC 00:00 %" width="110" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.socFirst) }}</template>
        </el-table-column>
        <el-table-column label="SOC 23:45 %" width="110" align="right">
          <template #default="{ row }">{{ fmtNum(row.totals?.socLast) }}</template>
        </el-table-column>
        <el-table-column label="点数 / 应有" width="100" align="right">
          <template #default="{ row }">
            {{ row.status === "missing" ? "—" : `${row.point_count} / ${row.expected_points}` }}
          </template>
        </el-table-column>
        <el-table-column label="覆盖率" width="90" align="right">
          <template #default="{ row }">
            {{ row.status === "missing" ? "—" : `${(row.coverage * 100).toFixed(1)}%` }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small" effect="plain">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="fetched_at" label="同步时间" width="165">
          <template #default="{ row }">{{ row.fetched_at || "—" }}</template>
        </el-table-column>
        <el-table-column prop="error" label="错误" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.error || "—" }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status !== 'missing'"
              link
              type="primary"
              size="small"
              @click="openDetail(row)"
            >
              查看数据
            </el-button>
            <el-button v-if="row.status !== 'missing'" link type="danger" size="small" @click="handleDelete(row)">
              删除
            </el-button>
            <span v-if="row.status === 'missing'" class="muted">—</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-drawer v-model="detailVisible" :title="`${detailDate} 落库明细`" size="70%">
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <div class="detail-head">
            <el-tag :type="statusType(detail.status)" size="small" effect="plain">
              {{ statusText(detail.status) }}
            </el-tag>
            <el-tag type="info" size="small" effect="plain">
              点数 {{ detail.point_count }} / {{ detail.expected_points }}
            </el-tag>
            <el-tag type="info" size="small" effect="plain">
              覆盖率 {{ (detail.coverage * 100).toFixed(1) }}%
            </el-tag>
            <span class="muted">同步时间 {{ detail.fetched_at || "—" }}</span>
          </div>
          <el-alert
            v-if="detail.data_format === 'power'"
            type="info"
            :closable="false"
            show-icon
            class="detail-alert"
            title="该日为旧缓存（功率口径），表内数值已按 15 分钟折算为电量，建议重新拉取"
          />
          <el-alert
            v-if="detail.error"
            type="warning"
            :closable="false"
            show-icon
            class="detail-alert"
            :title="detail.error"
          />

          <div class="detail-totals">
            <div class="total-item"><span>负荷</span><b>{{ fmtNum(detail.totals.loadKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>光伏发电</span><b>{{ fmtNum(detail.totals.pvKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>光伏消纳</span><b>{{ fmtNum(detail.totals.pvSelfKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>光伏上网</span><b>{{ fmtNum(detail.totals.pvGridKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>储能充电</span><b>{{ fmtNum(detail.totals.chargeKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>储能放电</span><b>{{ fmtNum(detail.totals.dischargeKwh) }}</b><i>kWh</i></div>
            <div class="total-item"><span>购电</span><b>{{ fmtNum(detail.totals.buyKwh) }}</b><i>kWh</i></div>
            <div class="total-item">
              <span>SOC</span>
              <b v-if="detail.totals.socCount">
                {{ fmtNum(detail.totals.socFirst) }}% → {{ fmtNum(detail.totals.socLast) }}%
              </b>
              <b v-else class="muted">未取到</b>
              <i v-if="detail.totals.socCount">
                min {{ fmtNum(detail.totals.socMin) }} / max {{ fmtNum(detail.totals.socMax) }}
              </i>
            </div>
          </div>

          <el-table
            :data="detail.points"
            size="small"
            border
            height="calc(100vh - 380px)"
            :summary-method="summaryMethod"
            show-summary
            empty-text="该日没有落库数据"
          >
            <el-table-column label="时点" width="80" fixed>
              <template #default="{ row }">{{ (row.t || "").slice(11, 16) }}</template>
            </el-table-column>
            <el-table-column label="光伏发电 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.pvKwh) }}</template>
            </el-table-column>
            <el-table-column label="光伏消纳 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.pvSelfKwh) }}</template>
            </el-table-column>
            <el-table-column label="光伏上网 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.pvGridKwh) }}</template>
            </el-table-column>
            <el-table-column label="储能充电 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.chargeKwh) }}</template>
            </el-table-column>
            <el-table-column label="储能放电 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.dischargeKwh) }}</template>
            </el-table-column>
            <el-table-column label="负荷 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.loadKwh) }}</template>
            </el-table-column>
            <el-table-column label="购电 kWh" align="right" width="120">
              <template #default="{ row }">{{ fmtNum(row.buyKwh) }}</template>
            </el-table-column>
            <el-table-column label="SOC %" align="right" min-width="100">
              <template #default="{ row }">{{ fmtNum(row.soc) }}</template>
            </el-table-column>
          </el-table>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const FIXED_YEAR = 2026;

const parks = ref([]);
const parksLoading = ref(false);
const siteId = ref("");
const month = ref("");
const loading = ref(false);
const daysLoading = ref(false);
const starting = ref(false);

const status = reactive({
  latest_date: null,
  last_sync_at: null,
});
const months = ref([]);
const days = ref([]);
const syncedDates = ref([]);
const selectedRange = ref(null);
const job = ref(null);

const detailVisible = ref(false);
const detailLoading = ref(false);
const detailDate = ref("");
const detail = ref(null);

let pollTimer = null;

const currentPark = computed(() => parks.value.find((p) => p.site_id === siteId.value) || null);

const currentMonthNumber = computed(() => Number(month.value.slice(5, 7)) || 0);
const monthLabel = computed(() => (month.value ? `${month.value.slice(0, 4)} 年 ${currentMonthNumber.value} 月` : ""));

const running = computed(() => job.value?.state === "running");
const jobPercent = computed(() => {
  if (!job.value || !job.value.total) return 0;
  return Math.min(100, Math.round((job.value.done / job.value.total) * 100));
});

const monthStat = computed(() => {
  const hit = months.value.find((m) => m.month === currentMonthNumber.value);
  const stored = hit?.stored || 0;
  const expected = hit?.expected || 0;
  return { stored, expected, missing: Math.max(0, expected - stored) };
});

// 已完整同步的日期：日历禁用、计入「已同步」；partial 允许继续补拉
const syncedSet = computed(() => new Set(syncedDates.value.filter((d) => d.status === "ok").map((d) => d.date)));

const monthRange = computed(() => {
  if (!month.value) return [];
  const [y, m] = month.value.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const now = new Date();
  const isCurrent = y === now.getFullYear() && m === now.getMonth() + 1;
  const endDay = isCurrent ? Math.min(now.getDate(), lastDay) : lastDay;
  return [`${y}-${String(m).padStart(2, "0")}-01`, `${y}-${String(m).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`];
});

const rangeDates = computed(() => {
  if (!monthRange.value.length) return [];
  const list = [];
  const start = new Date(`${monthRange.value[0]}T00:00:00`);
  const end = new Date(`${monthRange.value[1]}T00:00:00`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) {
    list.push(fmtDate(d));
  }
  return list;
});

const missingInRange = computed(() => rangeDates.value.filter((d) => !syncedSet.value.has(d)));

// 选定范围内实际要拉取的日期：跳过已完整同步的日期
const pullDates = computed(() => {
  if (!selectedRange.value || selectedRange.value.length !== 2) return [];
  const list = [];
  const start = new Date(`${selectedRange.value[0]}T00:00:00`);
  const end = new Date(`${selectedRange.value[1]}T00:00:00`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) {
    const text = fmtDate(d);
    if (!syncedSet.value.has(text)) list.push(text);
  }
  return list;
});

// 表格按日期升序，并把本月尚未同步的日期补成「未同步」行
const tableRows = computed(() => {
  const byDate = new Map(days.value.map((d) => [d.date, d]));
  return rangeDates.value.map(
    (date) =>
      byDate.get(date) || {
        date,
        point_count: 0,
        expected_points: 96,
        coverage: 0,
        status: "missing",
        fetched_at: null,
        error: null,
      },
  );
});

function rowClassName({ row }) {
  return row.status === "missing" ? "row-missing" : "";
}

// 本月合计：逐日电量累加（SOC 不参与，取值为时点量）
const MONTH_SUM_FIELDS = ["loadKwh", "pvKwh", "pvGridKwh", "chargeKwh", "dischargeKwh", "buyKwh"];
const monthTotals = computed(() => {
  const totals = Object.fromEntries(MONTH_SUM_FIELDS.map((key) => [key, 0]));
  for (const row of tableRows.value) {
    if (!row.totals) continue;
    for (const key of MONTH_SUM_FIELDS) {
      if (row.totals[key] != null) totals[key] += Number(row.totals[key]);
    }
  }
  return totals;
});

function monthSummary({ columns }) {
  return columns.map((col, idx) => {
    if (idx === 0) return "本月合计";
    const label = col.label;
    const hit = [
      ["负荷", "loadKwh"],
      ["光伏", "pvKwh"],
      ["上网", "pvGridKwh"],
      ["充电", "chargeKwh"],
      ["放电", "dischargeKwh"],
      ["购电", "buyKwh"],
    ].find(([text]) => label.includes(text));
    if (hit) return fmtNum(monthTotals.value[hit[1]]);
    return "—";
  });
}

function statusType(value) {
  if (value === "ok") return "success";
  if (value === "partial") return "warning";
  if (value === "missing") return "danger";
  return "danger";
}
function statusText(value) {
  if (value === "ok") return "完整";
  if (value === "partial") return "未收盘";
  if (value === "missing") return "未同步";
  return "失败";
}
function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// 拉取日期只能选：当前月份内、今天及以前、且尚未完整同步
function disabledPullDate(date) {
  const text = fmtDate(date);
  if (!month.value || !text.startsWith(month.value)) return true;
  if (text > fmtDate(new Date())) return true;
  return syncedSet.value.has(text);
}

async function loadParks() {
  parksLoading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-attribution/parks");
    parks.value = res.data?.data || [];
    if (!siteId.value && parks.value.length) siteId.value = parks.value[0].site_id;
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取园区列表失败");
  } finally {
    parksLoading.value = false;
  }
}

async function loadStatus() {
  if (!siteId.value) return;
  const res = await request.get("/api/microgrid-revenue-sync/status", {
    params: { site_id: siteId.value, year: FIXED_YEAR },
  });
  const data = res.data?.data || {};
  status.latest_date = data.latest_date || null;
  status.last_sync_at = data.last_sync_at || null;
}

async function loadCoverage() {
  if (!siteId.value) return;
  const res = await request.get("/api/microgrid-revenue-sync/coverage", {
    params: { site_id: siteId.value, year: FIXED_YEAR },
  });
  months.value = res.data?.data?.months || [];
}

async function loadDates() {
  if (!siteId.value) return;
  const res = await request.get("/api/microgrid-revenue-sync/dates", {
    params: { site_id: siteId.value, year: FIXED_YEAR },
  });
  syncedDates.value = res.data?.data || [];
}

async function loadDays() {
  if (!siteId.value || !monthRange.value.length) {
    days.value = [];
    return;
  }
  daysLoading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-sync/days", {
      params: { site_id: siteId.value, start: monthRange.value[0], end: monthRange.value[1] },
    });
    days.value = res.data?.data || [];
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取同步明细失败");
  } finally {
    daysLoading.value = false;
  }
}

async function loadMonthData() {
  try {
    await Promise.all([loadStatus(), loadCoverage(), loadDates()]);
    await loadDays();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取同步状态失败");
  }
}

async function reload() {
  loading.value = true;
  try {
    await loadMonthData();
  } finally {
    loading.value = false;
  }
}

function handleSiteChange() {
  job.value = null;
  selectedRange.value = null;
  stopPolling();
  loadMonthData();
}
function handleMonthChange() {
  job.value = null;
  selectedRange.value = null;
  stopPolling();
  loadMonthData();
}
function selectMonth(value) {
  const text = `${FIXED_YEAR}-${String(value).padStart(2, "0")}`;
  if (month.value === text) return;
  month.value = text;
  handleMonthChange();
}

function checkMissing() {
  const list = missingInRange.value;
  if (!list.length) {
    ElMessage.success(`${monthLabel.value} 已全部同步`);
    return;
  }
  const preview = list.slice(0, 8).join("、");
  ElMessage.warning(`${monthLabel.value} 缺失 ${list.length} 天：${preview}${list.length > 8 ? " …" : ""}`);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function pollJob(taskId) {
  try {
    const res = await request.get("/api/microgrid-revenue-sync/pull/status", { params: { task_id: taskId } });
    job.value = res.data?.data || null;
    if (job.value && job.value.state !== "running") {
      stopPolling();
      selectedRange.value = null;
      await loadMonthData();
      const summary = `同步结束：成功 ${job.value.ok} 天，未收盘 ${job.value.partial} 天，失败 ${job.value.failed} 天，跳过 ${job.value.skipped} 天`;
      if (job.value.failed) ElMessage.warning(summary);
      else ElMessage.success(summary);
    }
  } catch (e) {
    stopPolling();
    ElMessage.error(e.response?.data?.error || "查询同步进度失败");
  }
}

async function handlePull() {
  if (!siteId.value) return;
  if (!pullDates.value.length) {
    ElMessage.info("请先选择日期范围（只能选本月、今天及以前，且范围内还有未同步日期）");
    return;
  }
  starting.value = true;
  try {
    const res = await request.post("/api/microgrid-revenue-sync/pull", {
      site_id: siteId.value,
      dates: pullDates.value,
    });
    job.value = res.data?.data || null;
    if (job.value?.task_id) {
      stopPolling();
      pollTimer = setInterval(() => pollJob(job.value.task_id), 1500);
    }
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "启动同步失败");
  } finally {
    starting.value = false;
  }
}

async function openDetail(row) {
  detailDate.value = row.date;
  detail.value = null;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-sync/day", {
      params: { site_id: siteId.value, date: row.date },
    });
    detail.value = res.data?.data || null;
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取落库明细失败");
    detailVisible.value = false;
  } finally {
    detailLoading.value = false;
  }
}

const fmtNum = (v, d = 2) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(d);

// 明细表合计行：只累加电量列，SOC 不累加（已在顶部展示首末/极值）
const SUMMARY_FIELDS = [
  "pvKwh",
  "pvSelfKwh",
  "pvGridKwh",
  "chargeKwh",
  "dischargeKwh",
  "loadKwh",
  "buyKwh",
];
function summaryMethod({ columns, data }) {
  const totals = { pvKwh: 0, pvSelfKwh: 0, pvGridKwh: 0, chargeKwh: 0, dischargeKwh: 0, loadKwh: 0, buyKwh: 0 };
  for (const row of data) {
    for (const key of SUMMARY_FIELDS) {
      if (row[key] != null) totals[key] += Number(row[key]);
    }
  }
  return columns.map((col, idx) => {
    if (idx === 0) return "合计";
    // SOC 不累加，合计行展示 00:00 与 23:45 两个时点
    if (col.label.includes("SOC")) {
      const t = detail.value?.totals;
      return t?.socCount ? `首 ${fmtNum(t.socFirst)} / 末 ${fmtNum(t.socLast)}` : "—";
    }
    const key =
      col.label.includes("光伏发电")
        ? "pvKwh"
        : col.label.includes("光伏消纳")
          ? "pvSelfKwh"
          : col.label.includes("光伏上网")
            ? "pvGridKwh"
            : col.label.includes("储能充电")
              ? "chargeKwh"
              : col.label.includes("储能放电")
                ? "dischargeKwh"
                : col.label.includes("负荷")
                  ? "loadKwh"
                  : col.label.includes("购电")
                    ? "buyKwh"
                    : null;
    if (!key) return "—";
    return totals[key].toFixed(2);
  });
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `删除 ${row.date} 的本地实测数据？删除后日历才会重新允许选择该日期并再次拉取。`,
      "删除同步数据",
      { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
    );
  } catch (e) {
    return;
  }
  try {
    await request.delete("/api/microgrid-revenue-sync/day", {
      params: { site_id: siteId.value, date: row.date },
    });
    ElMessage.success(`已删除 ${row.date}`);
    await loadMonthData();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "删除失败");
  }
}

async function handleDeleteMonth() {
  const label = monthLabel.value;
  const count = days.value.length;
  if (!count) {
    ElMessage.info(`${label} 暂无已同步数据`);
    return;
  }
  try {
    await ElMessageBox.confirm(
      `删除 ${label} 全部本地实测数据（已同步 ${count} 天）？删除后该月需重新拉取，已算出的收益归因结果也需重算。`,
      "删除整月数据",
      { type: "warning", confirmButtonText: "删除整月", cancelButtonText: "取消" },
    );
  } catch (e) {
    return;
  }
  try {
    const res = await request.delete("/api/microgrid-revenue-sync/month", {
      params: { site_id: siteId.value, month: month.value },
    });
    ElMessage.success(`已删除 ${label} 共 ${res.data?.data?.deleted || 0} 天`);
    selectedRange.value = null;
    await loadMonthData();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "删除整月失败");
  }
}

function defaultMonth() {
  const now = new Date();
  const y = now.getFullYear() === FIXED_YEAR ? now.getFullYear() : FIXED_YEAR;
  const m = now.getFullYear() === FIXED_YEAR ? now.getMonth() + 1 : 12;
  month.value = `${y}-${String(m).padStart(2, "0")}`;
}

onMounted(async () => {
  defaultMonth();
  await loadParks();
  await reload();
});

onBeforeUnmount(stopPolling);
</script>

<style scoped>
.rev-sync-page {
  padding: 18px 24px 44px;
  min-height: 100%;
  background: linear-gradient(180deg, #f7fafd 0%, #eef4fa 100%);
}
.section-card {
  margin-bottom: 16px;
  border-radius: 12px;
  border: 1px solid #e3ebf4;
  background: #fff;
  box-shadow: 0 6px 18px rgba(31, 74, 122, 0.06);
}
.filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.filter-label {
  font-size: 13px;
  color: #606266;
}
.park-select {
  width: 280px;
}
.park-hero {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f2f7ff 0%, #eef4fe 100%);
  border: 1px solid #e0eaf8;
}
.park-name {
  font-size: 26px;
  font-weight: 700;
  color: #1f2d3d;
  letter-spacing: 0.5px;
  line-height: 1.3;
}
.park-meta {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pull-row {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #e4ecf5;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.option-sub {
  float: right;
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}
.toolbar-note {
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.stat-item {
  padding: 10px 14px;
  background: #f7f9fc;
  border-radius: 8px;
}
.stat-label {
  display: block;
  font-size: 12px;
  color: #909399;
  margin-bottom: 6px;
}
.stat-value {
  font-size: 20px;
  color: #303133;
}
.stat-value.is-small {
  font-size: 14px;
}
.stat-value small {
  font-size: 12px;
  color: #909399;
  font-weight: normal;
}
.stat-value.is-warn {
  color: #e6a23c;
}
.job-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.job-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}
.job-meta {
  font-size: 12px;
  color: #909399;
}
.job-stats {
  margin-top: 10px;
  display: flex;
  gap: 8px;
}
.job-errors {
  margin-top: 8px;
  font-size: 12px;
  color: #f56c6c;
  line-height: 1.7;
}
.block-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.block-title {
  font-size: 14px;
  font-weight: 600;
}
.block-desc {
  font-size: 12px;
  color: #909399;
}
.month-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.month-tag {
  cursor: pointer;
  font-size: 14px;
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  user-select: none;
  transition: all 0.15s ease;
}
.month-tag:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(64, 158, 255, 0.18);
}
.month-tag.is-active {
  outline: 2px solid #409eff;
  outline-offset: 1px;
  font-weight: 600;
  box-shadow: 0 0 0 3px rgba(64, 158, 255, 0.12);
}
.muted {
  color: #c0c4cc;
}
:deep(.row-missing) td {
  background: #fef2f2;
}

/* ---- 单日落库明细抽屉 ---- */
.detail-body {
  padding: 0 4px 12px;
}
.detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.detail-alert {
  margin-bottom: 10px;
}
.detail-totals {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
.detail-totals .total-item {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  background: #fafbfd;
}
.detail-totals .total-item span {
  font-size: 12px;
  color: #8a97a8;
}
.detail-totals .total-item b {
  font-size: 13px;
  color: #1f2d3d;
  margin-left: auto;
}
.detail-totals .total-item i {
  font-size: 11px;
  color: #b9c2cf;
  font-style: normal;
}
</style>
