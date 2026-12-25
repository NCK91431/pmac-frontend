<template>
  <div class="rev-page">
    <PageHeader
      title="收益归因"
      subtitle="拉取第三方平台 15 分钟运行数据，按配置计算光储联动运行增益（F01–F16）"
      icon="bi bi-graph-up-arrow"
    >
      <template #actions>
        <el-button size="small" @click="router.push('/microgrid-revenue-config')">
          <i class="bi bi-sliders"></i> 基准配置
        </el-button>
        <el-tag v-if="result" type="success" effect="plain" size="small">
          {{ result.source.parkName }} · {{ result.source.start }} ~ {{ result.source.end }}
        </el-tag>
      </template>
    </PageHeader>

    <el-card class="section-card filter-card" shadow="never">
      <div class="filter-row">
        <el-select
          v-model="siteId"
          filterable
          placeholder="选择园区"
          class="filter-park"
          :loading="parksLoading"
        >
          <el-option v-for="p in parks" :key="p.site_id" :label="p.name" :value="p.site_id">
            <span>{{ p.name }}</span>
            <span class="option-sub">{{ p.province }} · {{ p.platform }}</span>
          </el-option>
        </el-select>
        <el-date-picker
          v-model="range"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :disabled-date="disabledDate"
          class="filter-range"
        />
        <el-button type="primary" :loading="loading" @click="query">
          <i class="bi bi-play-fill"></i> 开始计算
        </el-button>
        <span class="filter-tip">单次最多 31 天；数据来自园区所属第三方平台</span>
      </div>
    </el-card>

    <el-card v-if="loading" class="rev-loading" shadow="never">
      <div class="rev-loading-head">
        <span class="rev-loading-spinner"></span>
        <div class="rev-loading-copy">
          <div class="rev-loading-title">正在拉取第三方平台数据并计算</div>
          <div class="rev-loading-sub">共 {{ dayCount }} 天 · 并发拉取，预计约 {{ estimatedSeconds }} 秒，请勿关闭页面</div>
        </div>
        <div class="rev-loading-time">已用时 <b>{{ elapsed }}</b> 秒</div>
      </div>
      <el-progress
        :percentage="progress"
        :stroke-width="14"
        :show-text="false"
        striped
        striped-flow
        color="#2f6fed"
      />
      <div class="rev-loading-pct">{{ progress }}%</div>
      <div class="rev-loading-steps">
        <div
          v-for="(s, i) in loadingSteps"
          :key="s"
          class="rev-loading-step"
          :class="{ active: loadingStepIndex === i, done: loadingStepIndex > i }"
        >
          <span class="rev-step-dot">{{ loadingStepIndex > i ? "✓" : i + 1 }}</span>
          <span>{{ s }}</span>
        </div>
      </div>
    </el-card>

    <el-empty v-if="!result && !loading" description="选择园区与统计区间后点击「开始计算」" />

    <template v-if="result">
      <el-card class="section-card accent-blue" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">数据来源</span>
            <span class="card-sub">第三方平台拉取到的原始数据与汇总（{{ result.source.platform }}）</span>
          </div>
        </template>

        <div class="meta-grid">
          <div class="meta-item"><label>园区</label><b>{{ result.source.parkName }}</b></div>
          <div class="meta-item"><label>site_id</label><b>{{ result.source.siteId }}</b></div>
          <div class="meta-item"><label>平台</label><b>{{ result.source.platform }}</b></div>
          <div class="meta-item"><label>省份/地区</label><b>{{ result.source.province }}</b></div>
          <div class="meta-item"><label>统计期间</label><b>{{ result.source.start }} ~ {{ result.source.end }}</b></div>
          <div class="meta-item"><label>天数</label><b>{{ result.source.days }} 天</b></div>
          <div class="meta-item"><label>采样间隔</label><b>{{ result.source.intervalMinutes }} 分钟</b></div>
          <div class="meta-item"><label>数据点数</label><b>{{ result.source.pointCount }}</b></div>
        </div>

        <div class="totals-grid">
          <div class="total-item">
            <span>负荷电量</span><b>{{ fmt(result.dataSource.totals.loadKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>光伏发电</span><b>{{ fmt(result.dataSource.totals.pvKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>储能充电</span><b>{{ fmt(result.dataSource.totals.chargeKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>储能放电</span><b>{{ fmt(result.dataSource.totals.dischargeKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>购电量</span><b>{{ fmt(result.dataSource.totals.importKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>上网电量</span><b>{{ fmt(result.dataSource.totals.exportKwh) }}</b><i>kWh</i>
          </div>
          <div class="total-item">
            <span>SOC 区间</span>
            <b>{{ socText }}</b><i>%</i>
          </div>
        </div>

        <div class="sub-title">字段来源</div>
        <el-table :data="result.dataSource.fields" size="small" class="mini-table">
          <el-table-column prop="key" label="字段" width="110" />
          <el-table-column prop="name" label="名称" width="140" />
          <el-table-column prop="unit" label="单位" width="90" />
          <el-table-column prop="desc" label="来源说明" />
        </el-table>

        <div class="sub-title">日汇总</div>
        <el-table :data="result.dataSource.daily" size="small" max-height="280">
          <el-table-column prop="date" label="日期" width="110" />
          <el-table-column label="负荷 kWh"><template #default="{ row }">{{ fmt(row.loadKwh) }}</template></el-table-column>
          <el-table-column label="光伏 kWh"><template #default="{ row }">{{ fmt(row.pvKwh) }}</template></el-table-column>
          <el-table-column label="充电 kWh"><template #default="{ row }">{{ fmt(row.chargeKwh) }}</template></el-table-column>
          <el-table-column label="放电 kWh"><template #default="{ row }">{{ fmt(row.dischargeKwh) }}</template></el-table-column>
          <el-table-column label="购电 kWh"><template #default="{ row }">{{ fmt(row.importKwh) }}</template></el-table-column>
          <el-table-column label="上网 kWh"><template #default="{ row }">{{ fmt(row.exportKwh) }}</template></el-table-column>
          <el-table-column label="均价 元/kWh" width="120"><template #default="{ row }">{{ fmt(row.avgPrice, 4) }}</template></el-table-column>
        </el-table>

        <div class="sub-title">
          最近一日 15 分钟明细
          <span v-if="previewDate" class="sub-badge">{{ previewDate }} · {{ result.dataSource.preview.length }} 点</span>
        </div>
        <el-table :data="result.dataSource.preview" size="small" max-height="300">
          <el-table-column prop="t" label="时刻" width="90" />
          <el-table-column label="负荷 kW"><template #default="{ row }">{{ fmt(row.loadKw) }}</template></el-table-column>
          <el-table-column label="光伏 kW"><template #default="{ row }">{{ fmt(row.pvKw) }}</template></el-table-column>
          <el-table-column label="储能 kW"><template #default="{ row }">{{ fmt(row.storageKw) }}</template></el-table-column>
          <el-table-column label="关口 kW"><template #default="{ row }">{{ fmt(row.gridKw) }}</template></el-table-column>
          <el-table-column label="SOC %"><template #default="{ row }">{{ row.soc == null ? "—" : fmt(row.soc) }}</template></el-table-column>
          <el-table-column label="结算电价"><template #default="{ row }">{{ fmt(row.price, 4) }}</template></el-table-column>
        </el-table>

        <el-alert
          v-if="result.source.failedDays && result.source.failedDays.length"
          type="warning"
          :closable="false"
          class="tip-alert"
          :title="`${result.source.failedDays.length} 天取数失败：${result.source.failedDays.map((d) => d.date).join('、')}`"
        />
      </el-card>

      <el-card class="section-card accent-blue" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">实际 vs 仿真曲线</span>
            <span class="card-sub">15 分钟 · 实线=实际，虚线=基准（仿真）</span>
            <el-select
              v-model="curveDate"
              size="small"
              class="curve-date"
              placeholder="选择日期"
              @change="renderCurve"
            >
              <el-option v-for="d in curveDates" :key="d" :label="d" :value="d" />
            </el-select>
          </div>
        </template>
        <div ref="curveRef" class="rev-chart"></div>
        <div class="hint-line">
          仿真曲线由「基准策略 → 冻结时段与功率」逐 15 分钟回放得到；若基准功率为 0，仿真线为平线。
        </div>
      </el-card>

      <el-card class="section-card accent-green" shadow="never">
        <template #header>
          <div class="card-head">
            <span class="dot"></span>
            <span class="card-title">收益归因结果</span>
            <span class="card-sub">实际运行相对基准策略回放的运行增益（元）</span>
          </div>
        </template>

        <div class="kpi-grid">
          <div v-for="k in kpis" :key="k.label" class="kpi-item" :class="`kpi-${k.accent}`">
            <div class="kpi-label">
              {{ k.label }}
              <el-tag
                v-if="k.verified !== undefined"
                :type="k.verified ? 'success' : 'warning'"
                effect="plain"
                size="small"
              >
                {{ k.verified ? "可核验" : "不可核验" }}
              </el-tag>
            </div>
            <div class="kpi-value">{{ money(k.value) }}<span>元</span></div>
          </div>
        </div>

        <div class="sub-title">电度费归因拆分</div>
        <div class="breakdown-grid">
          <div class="breakdown-item">
            <span>光伏消纳 J光伏消纳</span>
            <b>{{ money(result.results.pvSelf) }}</b>
          </div>
          <div class="breakdown-item">
            <span>储能套利 J储能套利</span>
            <b>{{ money(result.results.storageArbitrage) }}</b>
          </div>
          <div class="breakdown-item">
            <span>电度费节省 J购</span>
            <b>{{ money(result.results.buy) }}</b>
          </div>
          <div class="breakdown-item">
            <span>电能节省 J电能 = J购 + J上网</span>
            <b>{{ money(result.results.energy) }}</b>
          </div>
        </div>
        <div class="hint-line">
          J购 = J光伏消纳 + J储能套利（账面分摊口径）；J总 = J账单 + J余量。
        </div>

        <div class="sub-title">月度需量削减</div>
        <el-table :data="result.results.demandMonths" size="small" empty-text="区间内无完整计费月">
          <el-table-column prop="month" label="月份" width="100" />
          <el-table-column label="基准最大需量 kW"><template #default="{ row }">{{ fmt(row.maxDemand0) }}</template></el-table-column>
          <el-table-column label="实际最大需量 kW"><template #default="{ row }">{{ fmt(row.maxDemand1) }}</template></el-table-column>
          <el-table-column label="基准需量费 元"><template #default="{ row }">{{ money(row.fee0) }}</template></el-table-column>
          <el-table-column label="实际需量费 元"><template #default="{ row }">{{ money(row.fee1) }}</template></el-table-column>
          <el-table-column label="削减收益 元"><template #default="{ row }"><b>{{ money(row.saving) }}</b></template></el-table-column>
        </el-table>

        <div class="sub-title">计算校验</div>
        <el-table :data="result.checks" size="small">
          <el-table-column prop="name" label="校验项" />
          <el-table-column label="结果" width="160"><template #default="{ row }">{{ fmt(row.value, 6) }} {{ row.unit }}</template></el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.pass ? 'success' : 'danger'" effect="plain" size="small">
                {{ row.pass ? "通过" : "未通过" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div class="sub-title">口径与提示</div>
        <div class="snapshot-line">
          ηc={{ result.configSnapshot.etaC }} · ηd={{ result.configSnapshot.etaD }} ·
          容量上限={{ fmt(result.configSnapshot.capMax) }}kWh · 期初能量={{ fmt(result.configSnapshot.initEnergy) }}kWh ·
          vT={{ fmt(result.configSnapshot.terminalValue, 4) }} 元/kWh ·
          冻结时段={{ result.configSnapshot.freezeCount }} 段 ·
          优先级={{ (result.configSnapshot.priority || []).join(" → ") }}
        </div>
        <ul v-if="result.quality.notes.length" class="notes">
          <li v-for="(n, i) in result.quality.notes" :key="i">{{ n }}</li>
        </ul>
      </el-card>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import * as echarts from "echarts";
import { useRouter } from "vue-router";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const router = useRouter();

const parks = ref([]);
const parksLoading = ref(false);
const siteId = ref("");
const range = ref([]);
const loading = ref(false);
const result = ref(null);
const elapsed = ref(0);
const progress = ref(0);
const loadingSteps = ["拉取平台 15 分钟数据", "基准回放", "费用与收益归因", "汇总结果"];
let progressTimer = null;

const dayCount = computed(() => {
    if (!Array.isArray(range.value) || range.value.length !== 2) return 0;
    const a = new Date(range.value[0]).getTime();
    const b = new Date(range.value[1]).getTime();
    return Math.max(0, Math.round((b - a) / 86400000) + 1);
});

const estimatedSeconds = computed(() => Math.max(8, Math.round((dayCount.value || 1) * 2.2)));

const loadingStepIndex = computed(() => {
    const p = progress.value;
    if (p >= 95) return 3;
    if (p >= 85) return 2;
    if (p >= 65) return 1;
    return 0;
});

function startLoadingProgress(days) {
    stopLoadingProgress();
    elapsed.value = 0;
    progress.value = 2;
    const est = Math.max(8, days * 2.2);
    const t0 = Date.now();
    progressTimer = setInterval(() => {
        const sec = (Date.now() - t0) / 1000;
        elapsed.value = Math.floor(sec);
        progress.value = Math.min(96, Math.max(2, Math.round((sec / est) * 100)));
    }, 500);
}

function stopLoadingProgress() {
    if (progressTimer) clearInterval(progressTimer);
    progressTimer = null;
}

onUnmounted(stopLoadingProgress);

const curveRef = ref(null);
const curveDate = ref("");
const curveDates = computed(() => (result.value?.dataSource?.curves || []).map((c) => c.date));
let curveChart = null;

function handleResize() {
    if (curveChart) curveChart.resize();
}

function renderCurve() {
    if (!curveRef.value) return;
    const curves = result.value?.dataSource?.curves || [];
    const day = curves.find((c) => c.date === curveDate.value) || curves[curves.length - 1];
    const rows = day?.points || [];
    if (!rows.length) return;
    if (!curveChart) curveChart = echarts.init(curveRef.value);
    const x = rows.map((r) => r.t);
    const line = (name, data, color, dashed = false) => ({
        name,
        type: "line",
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, type: dashed ? "dashed" : "solid", color },
        itemStyle: { color },
        data,
    });
    curveChart.setOption(
        {
            tooltip: { trigger: "axis" },
            legend: { top: 0, type: "scroll" },
            grid: { left: 52, right: 56, top: 42, bottom: 30 },
            xAxis: {
                type: "category",
                data: x,
                boundaryGap: false,
                axisLabel: { interval: 11 },
            },
            yAxis: [
                { type: "value", name: "kW", splitLine: { lineStyle: { color: "#eef2f7" } } },
                { type: "value", name: "SOC %", min: 0, max: 100, splitLine: { show: false } },
            ],
            series: [
                line("负荷 kW", rows.map((r) => r.loadKw), "#8a97a8"),
                line("光伏 kW", rows.map((r) => r.pvKw), "#12a06a"),
                line("实际储能 kW", rows.map((r) => r.storageKw), "#2f6fed"),
                line("仿真储能 kW", rows.map((r) => r.storageBaseKw), "#f59e0b", true),
                { ...line("实际 SOC %", rows.map((r) => r.soc), "#7c3aed"), yAxisIndex: 1 },
                { ...line("仿真 SOC %", rows.map((r) => r.socBase), "#c4b5fd", true), yAxisIndex: 1 },
            ],
        },
        true,
    );
    curveChart.resize();
}

watch(result, async () => {
    const curves = result.value?.dataSource?.curves || [];
    curveDate.value = curves.length ? curves[curves.length - 1].date : "";
    await nextTick();
    renderCurve();
});

onMounted(() => window.addEventListener("resize", handleResize));

onUnmounted(() => {
    window.removeEventListener("resize", handleResize);
    if (curveChart) {
        curveChart.dispose();
        curveChart = null;
    }
});

const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const disabledDate = (time) => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return time.getTime() > today.getTime();
};

const socText = computed(() => {
    const t = result.value?.dataSource?.totals;
    if (!t || t.socMin == null) return "—";
    return `${fmt(t.socMin)} ~ ${fmt(t.socMax)}`;
});

const previewDate = computed(() => result.value?.dataSource?.daily?.slice(-1)[0]?.date || "");

const kpis = computed(() => {
    const r = result.value?.results;
    const v = result.value?.quality?.verified || {};
    if (!r) return [];
    return [
        { label: "总收益 J总", value: r.total, accent: "blue" },
        { label: "账单口径 J账单", value: r.billTotal, accent: "green" },
        { label: "电度费节省 J购", value: r.buy, accent: "cyan", verified: v.buy },
        { label: "上网收入变化 J上网", value: r.feedin, accent: "orange", verified: v.feedin },
        { label: "需量削减 ΣJ需量", value: r.demand, accent: "purple", verified: v.demand },
        { label: "期末余量修正 J余量", value: r.residual, accent: "slate", verified: v.residual },
    ];
});

const fmt = (v, d = 2) => (v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(d));
const money = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(2));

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

async function query() {
    if (!siteId.value) {
        ElMessage.warning("请先选择园区");
        return;
    }
    if (!Array.isArray(range.value) || range.value.length !== 2) {
        ElMessage.warning("请选择统计区间");
        return;
    }
    loading.value = true;
    startLoadingProgress(dayCount.value || 1);
    try {
        const res = await request.get("/api/microgrid-revenue-attribution", {
            params: { site_id: siteId.value, start: range.value[0], end: range.value[1] },
        });
        result.value = res.data?.data || null;
        if (!result.value) ElMessage.warning("未返回计算结果");
        else if (!result.value.source.pointCount) ElMessage.warning("区间内未拉取到数据，请检查日期或平台数据");
    } catch (e) {
        result.value = null;
        ElMessage.error(e.response?.data?.error || "计算失败");
    } finally {
        stopLoadingProgress();
        loading.value = false;
    }
}

onMounted(async () => {
    const today = new Date();
    const start = new Date(today.getTime() - 6 * 24 * 3600 * 1000);
    range.value = [fmtDate(start), fmtDate(today)];
    await loadParks();
});
</script>

<style scoped>
.rev-page {
    padding: 18px 24px 44px;
    min-height: 100%;
    background: linear-gradient(180deg, #f7fafd 0%, #eef4fa 100%);
}

.section-card {
    margin-bottom: 18px;
    border-radius: 12px;
    border: 1px solid #e3ebf4;
    background: #fff;
    box-shadow: 0 6px 18px rgba(31, 74, 122, 0.06);
    border-top: 3px solid transparent;
}
.section-card.accent-blue { border-top-color: #2f6fed; }
.section-card.accent-green { border-top-color: #12a06a; }
.filter-card { border-top-color: #2f6fed; }

.card-head { display: flex; align-items: baseline; gap: 8px; }
.card-head .dot { width: 8px; height: 8px; border-radius: 50%; background: #2f6fed; }
.section-card.accent-green .card-head .dot { background: #12a06a; }
.card-title { font-size: 15px; font-weight: 700; color: #17233a; }
.card-sub { font-size: 12px; color: #8a97a8; }

.filter-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.filter-park { width: 240px; }
.filter-range { width: 300px; }
.filter-tip { font-size: 12px; color: #93a0b1; }
.option-sub { float: right; color: #a3adbb; font-size: 12px; }

.meta-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; margin-bottom: 14px; }
.meta-item { background: #f6f9fd; border: 1px solid #e7eef7; border-radius: 8px; padding: 8px 10px; }
.meta-item label { display: block; font-size: 12px; color: #8a97a8; margin-bottom: 2px; }
.meta-item b { font-size: 13px; color: #1e2b40; }

.totals-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 10px; margin-bottom: 16px; }
.total-item { background: linear-gradient(180deg, #f4f8ff, #eef4fe); border: 1px solid #e0eaf8; border-radius: 10px; padding: 10px 12px; }
.total-item span { display: block; font-size: 12px; color: #7d8ba0; }
.total-item b { font-size: 18px; color: #1b3a6b; margin-right: 4px; }
.total-item i { font-style: normal; font-size: 12px; color: #93a0b1; }

.sub-title { font-size: 13px; font-weight: 700; color: #24344d; margin: 16px 0 8px; display: flex; align-items: center; gap: 8px; }
.sub-title::before { content: ""; width: 4px; height: 14px; border-radius: 2px; background: #2f6fed; }
.section-card.accent-green .sub-title::before { background: #12a06a; }
.sub-badge { font-weight: 400; font-size: 12px; color: #8a97a8; }

.mini-table { margin-bottom: 4px; }
.tip-alert { margin-top: 14px; border-radius: 8px; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
.kpi-item { border-radius: 12px; padding: 12px 14px; background: #f6f9fd; border: 1px solid #e6eef8; }
.kpi-label { font-size: 12px; color: #7d8ba0; display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
.kpi-value { font-size: 22px; font-weight: 700; color: #17233a; }
.kpi-value span { font-size: 12px; font-weight: 400; color: #8a97a8; margin-left: 4px; }
.kpi-blue { background: linear-gradient(180deg, #f2f7ff, #e9f2ff); border-color: #d8e6fb; }
.kpi-green { background: linear-gradient(180deg, #f1fbf6, #e8f8f0); border-color: #d3efe1; }
.kpi-cyan { background: linear-gradient(180deg, #f0fbfd, #e6f7fb); border-color: #d2eef5; }
.kpi-orange { background: linear-gradient(180deg, #fff8f0, #fff1e3); border-color: #f7e2cb; }
.kpi-purple { background: linear-gradient(180deg, #f8f5ff, #f1ecfd); border-color: #e4daf8; }
.kpi-slate { background: linear-gradient(180deg, #f6f8fa, #eef2f6); border-color: #e1e7ee; }

.breakdown-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.breakdown-item { display: flex; justify-content: space-between; align-items: center; background: #f6f9fd; border: 1px solid #e7eef7; border-radius: 8px; padding: 10px 12px; }
.breakdown-item span { font-size: 12px; color: #7d8ba0; }
.breakdown-item b { font-size: 16px; color: #17233a; }
.hint-line { margin-top: 8px; font-size: 12px; color: #8a97a8; }

.snapshot-line { font-size: 12px; color: #5c6b80; background: #f6f9fd; border: 1px dashed #dfe8f3; border-radius: 8px; padding: 10px 12px; line-height: 1.7; }
.notes { margin: 10px 0 0; padding-left: 18px; color: #8a6d3b; font-size: 12px; line-height: 1.8; }

.rev-chart { width: 100%; height: 340px; }
.curve-date { margin-left: auto; width: 132px; }

/* 拉取进度 */
.rev-loading {
    margin-bottom: 16px;
    border: 1px solid #d8e6fb;
    border-radius: 14px;
    background: linear-gradient(135deg, #f7faff 0%, #eef5ff 55%, #f4f9ff 100%);
    box-shadow: 0 8px 24px rgba(47, 111, 237, 0.1);
    position: relative;
    overflow: hidden;
}
.rev-loading::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 4px;
    background: linear-gradient(90deg, #2f6fed, #38bdf8, #2f6fed);
    background-size: 200% 100%;
    animation: revFlow 1.6s linear infinite;
}
.rev-loading-head { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
.rev-loading-spinner {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 3px solid #d8e6fb;
    border-top-color: #2f6fed;
    animation: revSpin 0.9s linear infinite;
    flex: none;
}
.rev-loading-copy { flex: 1; min-width: 0; }
.rev-loading-title { font-size: 16px; font-weight: 700; color: #17233a; }
.rev-loading-sub { font-size: 12px; color: #7d8ba0; margin-top: 4px; }
.rev-loading-time { font-size: 13px; color: #5c6b80; white-space: nowrap; }
.rev-loading-time b { font-size: 20px; color: #2f6fed; }
.rev-loading-pct { margin-top: 6px; text-align: right; font-size: 13px; font-weight: 700; color: #2f6fed; }
.rev-loading-steps { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.rev-loading-step {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: #8a97a8;
    background: #fff;
    border: 1px solid #e6eef8;
    border-radius: 999px;
    padding: 5px 12px 5px 6px;
}
.rev-step-dot {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #eef3fa;
    color: #8a97a8;
    font-size: 11px;
    font-weight: 700;
}
.rev-loading-step.active { color: #1f5fd0; border-color: #bcd4f7; background: #f2f7ff; }
.rev-loading-step.active .rev-step-dot { background: #2f6fed; color: #fff; box-shadow: 0 0 0 4px rgba(47, 111, 237, 0.14); }
.rev-loading-step.done { color: #12a06a; border-color: #c9ecda; background: #f2fbf7; }
.rev-loading-step.done .rev-step-dot { background: #12a06a; color: #fff; }
@keyframes revSpin { to { transform: rotate(360deg); } }
@keyframes revFlow { to { background-position: -200% 0; } }

@media (max-width: 720px) {
    .rev-page { padding: 12px 12px 32px; }
    .filter-park, .filter-range { width: 100%; }
    .rev-loading-head { flex-wrap: wrap; }
    .rev-loading-time { width: 100%; text-align: right; }
}
</style>
