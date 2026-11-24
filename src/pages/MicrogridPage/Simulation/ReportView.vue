<template>
  <div class="report" v-if="report">
    <!-- 报告头 -->
    <div class="report-head">
      <div>
        <div class="report-name">{{ report.name || "微电网收益测算报告" }}</div>
        <div class="report-period">
          <i class="bi bi-calendar-range"></i>
          {{ periodText }}
        </div>
      </div>
      <div class="head-pills">
        <span class="pill">任务 #{{ report.request_id }}</span>
        <span class="pill" v-if="report.schema_version"
          >schema {{ report.schema_version }}</span
        >
        <span class="pill" v-if="report.model_version">{{
          report.model_version
        }}</span>
      </div>
    </div>

    <!-- 年度收益结果 -->
    <div class="result-hero">
      <div class="result-card result-annual">
        <div class="result-card-top">
          <span class="result-tag">
            <i class="bi bi-graph-up-arrow"></i>年化收益
          </span>
          <span
            class="result-days"
            v-if="raw(metrics.positive_increment_days) !== '—'"
          >
            正向收益 {{ raw(metrics.positive_increment_days) }} /
            {{ raw(periodDays) }} 天
          </span>
        </div>

        <div class="result-label">年度新增收益</div>
        <div class="result-value">
          <span class="result-currency">¥</span>{{ money(annualIncrement)
          }}<small>元/年</small>
        </div>

        <div class="result-sub">
          <span class="result-sub-label">
            <i class="bi bi-calendar2-check"></i>日均新增收益
          </span>
          <span class="result-sub-value"
            >{{ money(dailyIncrement) }}<small>元/天</small></span
          >
        </div>

        <div class="result-foot">按测算期日均收益 × 365 天折算</div>
        <div class="result-deco"></div>
      </div>

      <div class="result-card result-kwh">
        <div class="result-card-top">
          <span class="result-tag">
            <i class="bi bi-lightning-charge-fill"></i>度电收益
          </span>
          <span class="result-days">
            储能容量 {{ raw(metrics.energy_kwh) }} kWh
          </span>
        </div>

        <div class="result-label">新增度电年收益</div>
        <div class="result-value">
          {{ num(perKwhYear, 4) }}<small>元/(kWh·年)</small>
        </div>

        <div class="result-sub">
          <span class="result-sub-label">
            <i class="bi bi-clock-history"></i>折合平均每日收益
          </span>
          <span class="result-sub-value"
            >{{ num(perKwhDay, 4) }}<small>元/(kWh·天)</small></span
          >
        </div>

        <div class="result-foot">按度电年收益 ÷ 365 天折算</div>
        <div class="result-deco"></div>
      </div>
    </div>

    <!-- 原始测算结果（第三方算法接口返回值） -->
    <p class="origin-note">
      <i class="bi bi-info-circle"></i>
      <span>
        原始测算结果（按上传数据测算 {{ raw(periodDays) }} 天，未年化）：
        新增合计收益 <strong>{{ money(metrics.increment_yuan) }}</strong> 元 ·
        日均新增收益
        <strong>{{ money(metrics.daily_increment_yuan) }}</strong> 元/天 ·
        新增度电日收益
        <strong>{{ num(metrics.increment_yuan_per_kwh_day, 4) }}</strong>
        元/(kWh·天)
      </span>
    </p>

    <!-- 优化前后收益对比 -->
    <div class="block compare-block" v-if="hasCompare">
      <h3 class="block-title">
        <i class="bi bi-bar-chart-line-fill"></i>优化前后收益对比（年化）
      </h3>
      <div class="compare-layout">
        <div ref="chartEl" class="compare-chart"></div>
        <div class="compare-summary">
          <div class="growth-label">年度收益提升</div>
          <div
            class="growth-value"
            :class="{ down: growthPct !== null && growthPct < 0 }"
          >
            {{ growthSign }}{{ num(growthPct, 1) }}<span>%</span>
          </div>
          <div class="growth-note" v-if="annualIncrement !== null">
            每年多赚 <strong>{{ money(annualIncrement) }}</strong> 元
          </div>
          <div class="growth-line"></div>
          <div class="compare-caption">
            统计口径：用户侧 + 零售侧<br />按测算期收益年化折算
          </div>
        </div>
      </div>
    </div>

    <!-- 收益汇总 -->
    <div class="block">
      <h3 class="block-title"><i class="bi bi-table"></i>收益汇总（年化）</h3>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>类别</th>
              <th>优化前收益（元/年）</th>
              <th>优化后收益（元/年）</th>
              <th>年化增量（元/年）</th>
              <th>日均增量（元/天）</th>
              <th>新增度电年收益（元/(kWh·年)）</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in summaryRows"
              :key="row.category"
              :class="{ total: row.category === 'total' }"
            >
              <td>{{ row.label }}</td>
              <td>{{ money(row.actualAnnual) }}</td>
              <td>{{ money(row.optimizedAnnual) }}</td>
              <td class="strong">{{ money(row.incrementAnnual) }}</td>
              <td>{{ money(row.dailyIncrement) }}</td>
              <td>{{ num(row.perKwhYear, 4) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="block-note">
        表内收益均按测算期 {{ raw(periodDays) }} 天的结果 × 365 年化折算；
        联网校验：{{ metrics.validated ? "通过" : "未通过" }}；储能容量
        {{ raw(metrics.energy_kwh) }} kWh。
      </p>
    </div>

    <!-- 口径与提示 -->
    <div class="block" v-if="issues.length">
      <h3 class="block-title">
        <i class="bi bi-info-circle"></i>数据与口径提示
      </h3>
      <ul class="issue-list">
        <li v-for="(item, i) in issues" :key="i">{{ item }}</li>
      </ul>
    </div>

    <!-- 公式 -->
    <div class="block">
      <h3 class="block-title"><i class="bi bi-calculator"></i>口径与公式</h3>
      <div class="formula-grid">
        <div class="formula-item" v-for="item in formulaRows" :key="item.key">
          <div class="formula-label">{{ item.label }}</div>
          <div class="formula-text">{{ item.text }}</div>
        </div>
      </div>
    </div>

    <!-- 校验 -->
    <div class="block">
      <h3 class="block-title"><i class="bi bi-shield-check"></i>结果校验</h3>
      <div class="check-grid">
        <div
          v-for="item in validationRows"
          :key="item.key"
          class="check-cell"
          :class="item.ok ? 'ok' : 'bad'"
        >
          <i
            class="bi"
            :class="item.ok ? 'bi-check-circle-fill' : 'bi-x-circle-fill'"
          ></i>
          {{ item.label }}
        </div>
      </div>
    </div>

    <!-- 数据质量 -->
    <div class="block" v-if="qualityRows.length">
      <h3 class="block-title"><i class="bi bi-database-check"></i>数据质量</h3>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>数据流</th>
              <th>名称</th>
              <th>观测点数</th>
              <th>插值点数</th>
              <th>标称步长（分钟）</th>
              <th>最长缺口（分钟）</th>
              <th>负值点数</th>
              <th>最低负载（kW）</th>
              <th>平衡误差（kW）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in qualityRows" :key="i">
              <td>{{ raw(row.stream) }}</td>
              <td>{{ raw(row.name) }}</td>
              <td>{{ raw(row.observed) }}</td>
              <td>{{ raw(row.interpolated) }}</td>
              <td>{{ raw(row.nominal_step_minutes) }}</td>
              <td>{{ raw(row.max_missing_minutes) }}</td>
              <td>{{ raw(row.negative_load_points) }}</td>
              <td>{{ num(row.min_load_kw, 2) }}</td>
              <td>{{ num(row.balance_error_kw, 2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 每日明细 -->
    <div class="block">
      <h3 class="block-title">
        <i class="bi bi-list-columns-reverse"></i>每日收益明细
      </h3>
      <div class="table-scroll">
        <table class="data-table daily-table">
          <thead>
            <tr>
              <th>日期</th>
              <th>实际用户侧（元）</th>
              <th>优化用户侧（元）</th>
              <th>用户侧增量（元）</th>
              <th>实际零售侧（元）</th>
              <th>优化零售侧（元）</th>
              <th>零售侧增量（元）</th>
              <th>实际合计（元）</th>
              <th>优化合计（元）</th>
              <th>合计增量（元）</th>
              <th>充电量（kWh）</th>
              <th>放电量（kWh）</th>
              <th>日初 SOC（0~1）</th>
              <th>日末 SOC（0~1）</th>
              <th>求解状态</th>
              <th>gap（%）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in dailyRows" :key="row.Date">
              <td class="sticky-col">{{ row.Date }}</td>
              <td>{{ money(row.ActualUserRevenueYuan) }}</td>
              <td>{{ money(row.OptimizedUserRevenueYuan) }}</td>
              <td>{{ money(row.UserIncrementYuan) }}</td>
              <td>{{ money(row.ActualSellerRevenueYuan) }}</td>
              <td>{{ money(row.OptimizedSellerRevenueYuan) }}</td>
              <td>{{ money(row.SellerIncrementYuan) }}</td>
              <td>{{ money(row.ActualTotalRevenueYuan) }}</td>
              <td>{{ money(row.OptimizedTotalRevenueYuan) }}</td>
              <td class="strong">{{ money(row.IncrementalRevenueYuan) }}</td>
              <td>{{ num(row.ChargeKWh, 1) }}</td>
              <td>{{ num(row.DischargeKWh, 1) }}</td>
              <td>{{ num(row.StartSOC, 2) }}</td>
              <td>{{ num(row.EndSOC, 2) }}</td>
              <td>{{ raw(row.SolverStatus) }}</td>
              <td>{{ pct(row.SolverGap, 2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 参数回显 -->
    <details class="block params-block">
      <summary class="block-title">
        <i class="bi bi-sliders"></i>本次测算参数
      </summary>
      <div class="params-grid">
        <div class="param-item" v-for="item in configRows" :key="item.key">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </div>
      </div>
      <p class="block-note">
        以上为算法侧实际生效值；请求值与生效值的差异以算法回显为准。
      </p>
    </details>

    <!-- 附件 -->
    <div class="block" v-if="artifacts.length">
      <h3 class="block-title"><i class="bi bi-paperclip"></i>附件</h3>
      <div class="artifact-list">
        <a
          v-for="(item, i) in artifacts"
          :key="i"
          :href="item.download_url"
          target="_blank"
          rel="noopener"
        >
          <i class="bi bi-download"></i
          >{{ item.name || item.type || `附件 ${i + 1}` }}
        </a>
      </div>
    </div>

    <p class="report-foot">
      金额按 2 位小数展示，度电年收益按 4
      位小数展示；年化数值由算法返回的测算期结果 × 365
      天折算，原始测算结果见顶部说明。
    </p>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps({
  report: { type: Object, default: null },
});

const metrics = computed(() => (props.report && props.report.metrics) || {});
const revenueRows = computed(() =>
  Array.isArray(props.report?.revenue_rows) ? props.report.revenue_rows : [],
);
const issues = computed(() =>
  Array.isArray(props.report?.issues) ? props.report.issues : [],
);
const qualityRows = computed(() =>
  Array.isArray(props.report?.data_quality) ? props.report.data_quality : [],
);
const dailyRows = computed(() =>
  Array.isArray(props.report?.daily) ? props.report.daily : [],
);
const artifacts = computed(() =>
  (Array.isArray(props.report?.artifacts) ? props.report.artifacts : []).filter(
    (item) => item && item.download_url,
  ),
);
const periodDays = computed(() => props.report?.period?.days);

const periodText = computed(() => {
  const p = props.report?.period;
  if (!p) return "—";
  return `${p.start} ～ ${p.end}，共 ${p.days} 天`;
});

const categoryLabel = (category) =>
  ({ user: "用户侧", seller: "零售侧", total: "合计" })[category] ||
  category ||
  "—";

/* 数值格式化：契约要求 number，null 一律显示占位符 */
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const num = (v, digits = 2) =>
  isNum(v)
    ? v.toLocaleString("zh-CN", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    : "—";
const money = (v) => num(v, 2);
const pct = (v, digits = 2) => (isNum(v) ? `${num(v * 100, digits)}%` : "—");
const raw = (v) => (v === null || v === undefined || v === "" ? "—" : v);

/* ============ 年度收益指标 ============ */
const DAYS_PER_YEAR = 365;

const dailyIncrement = computed(() =>
  isNum(metrics.value.daily_increment_yuan)
    ? metrics.value.daily_increment_yuan
    : null,
);
const annualIncrement = computed(() =>
  dailyIncrement.value === null ? null : dailyIncrement.value * DAYS_PER_YEAR,
);
const perKwhDay = computed(() =>
  isNum(metrics.value.increment_yuan_per_kwh_day)
    ? metrics.value.increment_yuan_per_kwh_day
    : null,
);
const perKwhYear = computed(() =>
  perKwhDay.value === null ? null : perKwhDay.value * DAYS_PER_YEAR,
);

/* 优化前 / 优化后年化收益对比（用户侧 / 零售侧 / 合计，共 6 根柱） */
const annualize = (value) =>
  isNum(value) && isNum(periodDays.value) && periodDays.value > 0
    ? (value / periodDays.value) * DAYS_PER_YEAR
    : null;
const sumDaily = (key) =>
  dailyRows.value.reduce(
    (acc, row) => acc + (isNum(row[key]) ? row[key] : 0),
    0,
  );

const compareCategories = [
  { key: "user", label: "用户侧" },
  { key: "seller", label: "零售侧" },
  { key: "total", label: "合计" },
];

const compareRows = computed(() => {
  const rows = compareCategories
    .map(({ key, label }) => {
      const row = revenueRows.value.find((item) => item.category === key);
      if (!row) return null;
      const actual = annualize(row.actual_yuan);
      const optimized = annualize(row.optimized_yuan);
      if (actual === null || optimized === null) return null;
      return { key, label, actual, optimized };
    })
    .filter(Boolean);

  if (rows.length) return rows;

  // 接口未返回 revenue_rows 时，用每日明细汇总合计作为兜底
  if (dailyRows.value.length) {
    const actual = annualize(sumDaily("ActualTotalRevenueYuan"));
    const optimized = annualize(sumDaily("OptimizedTotalRevenueYuan"));
    if (actual !== null && optimized !== null) {
      return [{ key: "total", label: "合计", actual, optimized }];
    }
  }
  return [];
});

const hasCompare = computed(() => compareRows.value.length > 0);
const totalCompare = computed(
  () => compareRows.value.find((row) => row.key === "total") || null,
);
const growthPct = computed(() => {
  const row = totalCompare.value;
  if (!row || row.actual === 0) return null;
  return ((row.optimized - row.actual) / Math.abs(row.actual)) * 100;
});
const growthSign = computed(() =>
  growthPct.value !== null && growthPct.value > 0 ? "+" : "",
);

/* 收益汇总表格：与上方年化卡片保持一致的口径 */
const summaryRows = computed(() =>
  revenueRows.value.map((row) => ({
    category: row.category,
    label: row.label || categoryLabel(row.category),
    actualAnnual: annualize(row.actual_yuan),
    optimizedAnnual: annualize(row.optimized_yuan),
    incrementAnnual: annualize(row.increment_yuan),
    dailyIncrement:
      isNum(row.increment_yuan) &&
      isNum(periodDays.value) &&
      periodDays.value > 0
        ? row.increment_yuan / periodDays.value
        : null,
    perKwhYear: isNum(row.increment_yuan_per_kwh_day)
      ? row.increment_yuan_per_kwh_day * DAYS_PER_YEAR
      : null,
  })),
);

/* ============ 对比图表 ============ */
const chartEl = ref(null);
let chart = null;

const renderChart = () => {
  if (!chartEl.value || !hasCompare.value) return;
  if (!chart) chart = echarts.init(chartEl.value);

  const labels = compareRows.value.map((row) => row.label);
  const beforeData = compareRows.value.map((row) => row.actual);
  const afterData = compareRows.value.map((row) => row.optimized);

  const toWan = (v) =>
    Math.abs(v) >= 10000
      ? `${(v / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1 })}万`
      : v.toLocaleString("zh-CN", { maximumFractionDigits: 0 });
  const fullMoney = (v) =>
    v.toLocaleString("zh-CN", { maximumFractionDigits: 0 });

  chart.setOption(
    {
      animationDuration: 1200,
      animationEasing: "cubicOut",
      grid: { left: 16, right: 16, top: 56, bottom: 14, containLabel: true },
      legend: {
        top: 2,
        right: 8,
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 20,
        icon: "roundRect",
        textStyle: { color: "#5a6b8c", fontSize: 12, fontWeight: 600 },
        data: ["优化前", "优化后"],
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(15, 42, 84, 0.92)",
        borderWidth: 0,
        textStyle: { color: "#fff", fontSize: 12 },
        formatter: (params) => {
          const head = `<div style="font-weight:700;margin-bottom:4px">${params[0]?.name}（年化）</div>`;
          const lines = params.map(
            (item) =>
              `${item.marker}${item.seriesName}：<b>¥${fullMoney(item.value)}</b>`,
          );
          return head + lines.join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "#dbe6f3" } },
        axisLabel: { color: "#5a6b8c", fontSize: 13, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(0, 114, 255, 0.07)" } },
        axisLabel: { show: false },
      },
      series: [
        {
          name: "优化前",
          type: "bar",
          barWidth: 40,
          barGap: "22%",
          data: beforeData,
          itemStyle: {
            borderRadius: [10, 10, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#d3e0ef" },
              { offset: 1, color: "#9db4cf" },
            ]),
          },
          label: {
            show: true,
            position: "top",
            distance: 8,
            formatter: (params) =>
              `${params.value < 0 ? "-" : ""}¥${toWan(Math.abs(params.value))}`,
            color: "#7d90a8",
            fontWeight: 700,
            fontSize: 12,
          },
        },
        {
          name: "优化后",
          type: "bar",
          barWidth: 40,
          data: afterData,
          itemStyle: {
            borderRadius: [10, 10, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#00d4ff" },
              { offset: 1, color: "#0072ff" },
            ]),
            shadowBlur: 16,
            shadowColor: "rgba(0, 114, 255, 0.3)",
            shadowOffsetY: 6,
          },
          label: {
            show: true,
            position: "top",
            distance: 8,
            formatter: (params) =>
              `${params.value < 0 ? "-" : ""}¥${toWan(Math.abs(params.value))}`,
            color: "#13294b",
            fontWeight: 800,
            fontSize: 12,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 26,
              shadowColor: "rgba(0, 114, 255, 0.45)",
            },
          },
        },
      ],
    },
    true,
  );
};

const resizeChart = () => chart && chart.resize();

onMounted(() => {
  window.addEventListener("resize", resizeChart);
  nextTick(renderChart);
});

onUnmounted(() => {
  window.removeEventListener("resize", resizeChart);
  if (chart) {
    chart.dispose();
    chart = null;
  }
});

watch(
  () => compareRows.value,
  () => nextTick(renderChart),
);

const FORMULA_LABELS = {
  reference: "比较基准",
  user_revenue: "用户侧收益",
  seller_revenue: "零售侧收益",
  total_revenue: "合计收益",
  increment: "收益增量",
  increment_yuan_per_kwh_day: "新增度电日收益",
  export_policy: "上网政策",
  degradation_policy: "寿命成本口径",
  interval_minutes: "结算间隔（分钟）",
  report_currency: "报告币种",
  unit_revenue_unit: "度电收益单位",
};
const formulaRows = computed(() =>
  Object.entries(props.report?.formula_notes || {}).map(([key, text]) => ({
    key,
    label: FORMULA_LABELS[key] || key,
    text: raw(text),
  })),
);

const CHECK_LABELS = {
  power_balance: "功率平衡",
  soc_flow: "SOC 与充放电一致",
  soc_continuity: "SOC 跨日连续",
  soc_bounds: "SOC 上下限",
  battery_power_limit: "储能功率上限",
  charge_discharge_exclusive: "充放电互斥",
  grid_limit: "市电上限",
  no_battery_export: "禁止储能反送",
  revenue_reconciliation: "收益对账",
};
const validationRows = computed(() =>
  Object.entries(props.report?.validation_checks || {}).map(([key, ok]) => ({
    key,
    label: CHECK_LABELS[key] || key,
    ok: !!ok,
  })),
);

const PARAM_LABELS = {
  power_kw: "储能额定功率（kW）",
  energy_kwh: "储能额定容量（kWh）",
  grid_limit_kw: "市电功率上限（kW）",
  efficiency: "往返效率",
  initial_soc: "初始 SOC",
  soc_min: "SOC 下限",
  soc_max: "SOC 上限",
  user_flat: "用户平段电价（元/kWh）",
  balance_flat: "平衡机制平段基准价",
  annual_price: "年度交易均价",
  export_price_yuan_per_kwh: "上网电价（元/kWh）",
  max_gap_minutes: "最长线性补齐（分钟）",
  limit_mode: "市电上限适用范围",
  allow_pooling: "多路市电共同结算",
  daily_terminal: "每日末 SOC 回到日初",
  battery_cost: "电池成本（元/kWh）",
  cycle_life: "循环寿命（次）",
  cycle_dod: "循环 DOD",
  smooth_weight: "平滑权重",
  early_weight: "前瞻权重",
  max_seconds: "求解时间上限（秒）",
  relative_gap: "相对 gap",
  interval_minutes: "结算间隔（分钟）",
};
const LIMIT_MODE_LABELS = {
  charging: "仅充电时",
  always: "全时段",
  all_day: "全时段",
};
const formatParam = (key, value) => {
  if (key === "limit_mode") return LIMIT_MODE_LABELS[value] || raw(value);
  if (typeof value === "boolean") return value ? "是" : "否";
  if (isNum(value)) return String(value);
  return raw(value);
};
const configRows = computed(() => {
  const source = props.report?.config || props.report?.requested_params || {};
  return Object.entries(source).map(([key, value]) => ({
    key,
    label: PARAM_LABELS[key] || key,
    value: formatParam(key, value),
  }));
});
</script>

<style scoped>
.report {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 25px;
  padding: 36px;
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.report-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  padding-bottom: 22px;
  border-bottom: 1px dashed rgba(0, 114, 255, 0.18);
}

.report-name {
  font-size: 1.5rem;
  font-weight: 800;
  color: #13294b;
}

.report-period {
  margin-top: 10px;
  color: #5a6b8c;
  font-size: 0.92rem;
  display: flex;
  align-items: center;
  gap: 8px;
}

.head-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pill {
  padding: 5px 12px;
  border-radius: 20px;
  background: rgba(0, 114, 255, 0.08);
  color: #0072ff;
  font-size: 0.78rem;
  font-weight: 600;
}

/* ===== 年度收益结果卡片 ===== */
.result-hero {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
  margin: 28px 0 8px;
}

.result-card {
  position: relative;
  overflow: hidden;
  border-radius: 22px;
  padding: 24px 28px 20px;
  color: #fff;
  display: flex;
  flex-direction: column;
}

.result-annual {
  background:
    radial-gradient(circle at 88% 0%, rgba(0, 212, 255, 0.55), transparent 55%),
    linear-gradient(135deg, #0b3fb3 0%, #0072ff 55%, #0096d6 100%);
  box-shadow: 0 22px 44px -20px rgba(0, 88, 190, 0.65);
}

.result-kwh {
  background:
    radial-gradient(
      circle at 88% 0%,
      rgba(110, 231, 183, 0.45),
      transparent 55%
    ),
    linear-gradient(135deg, #045c4a 0%, #059669 55%, #10b981 100%);
  box-shadow: 0 22px 44px -20px rgba(4, 108, 78, 0.6);
}

.result-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  position: relative;
  z-index: 1;
}

.result-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.result-days {
  font-size: 0.76rem;
  color: rgba(255, 255, 255, 0.82);
  font-weight: 600;
}

.result-label {
  margin-top: 20px;
  font-size: 0.9rem;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.85);
  position: relative;
  z-index: 1;
}

.result-value {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 8px 22px rgba(0, 0, 0, 0.2);
  position: relative;
  z-index: 1;
  flex-wrap: wrap;
}

.result-currency {
  font-size: 1.4rem;
  font-weight: 700;
  opacity: 0.9;
}

.result-value small {
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0;
  color: rgba(255, 255, 255, 0.72);
}

.result-sub {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  position: relative;
  z-index: 1;
}

.result-sub-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 0.86rem;
  color: rgba(255, 255, 255, 0.85);
}

.result-sub-value {
  font-size: 1.3rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.result-sub-value small {
  margin-left: 4px;
  font-size: 0.74rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.72);
}

.result-foot {
  margin-top: 14px;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
  position: relative;
  z-index: 1;
}

.result-deco {
  position: absolute;
  right: -46px;
  bottom: -70px;
  width: 200px;
  height: 200px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow:
    0 0 0 26px rgba(255, 255, 255, 0.05),
    0 0 0 54px rgba(255, 255, 255, 0.035);
  pointer-events: none;
}

.origin-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 14px 0 0;
  padding: 10px 16px;
  border-radius: 12px;
  background: #f5f9ff;
  border: 1px dashed rgba(0, 114, 255, 0.22);
  color: #7a8ba5;
  font-size: 0.78rem;
  line-height: 1.7;
}

.origin-note i {
  color: #9fb6d4;
  font-size: 0.9rem;
  margin-top: 2px;
  flex-shrink: 0;
}

.origin-note strong {
  color: #4a6b96;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* ===== 优化前后对比 ===== */
.compare-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 250px;
  gap: 20px;
  align-items: center;
  background: #fff;
  border: 1px solid #e6eef7;
  border-radius: 18px;
  padding: 10px 24px 10px 10px;
}

.compare-chart {
  width: 100%;
  height: 320px;
}

.compare-summary {
  text-align: center;
  padding: 16px 4px;
}

.growth-label {
  color: #5a6b8c;
  font-size: 0.86rem;
  font-weight: 600;
}

.growth-value {
  margin-top: 6px;
  font-size: 3rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  background: linear-gradient(120deg, #0072ff, #00c6ff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.growth-value.down {
  background: linear-gradient(120deg, #b45309, #ef4444);
  -webkit-background-clip: text;
  background-clip: text;
}

.growth-value span {
  font-size: 1.4rem;
}

.growth-note {
  margin-top: 10px;
  color: #475569;
  font-size: 0.86rem;
}

.growth-note strong {
  color: #0072ff;
  font-size: 1.02rem;
}

.growth-line {
  width: 58px;
  height: 3px;
  border-radius: 3px;
  margin: 16px auto;
  background: linear-gradient(90deg, #0072ff, #00c6ff);
}

.compare-caption {
  color: #8a9bb0;
  font-size: 0.76rem;
  line-height: 1.6;
}

.block {
  margin-top: 30px;
  padding-top: 26px;
  border-top: 1px dashed rgba(0, 114, 255, 0.18);
}

.block-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.05rem;
  font-weight: 800;
  color: #13294b;
  margin: 0 0 16px;
}

.block-title i {
  color: #0072ff;
}

.block-note {
  margin: 14px 0 0;
  color: #8a9bb0;
  font-size: 0.82rem;
  line-height: 1.7;
}

.table-scroll {
  overflow-x: auto;
  border: 1px solid #e6eef7;
  border-radius: 14px;
  background: #fff;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  white-space: nowrap;
}

.data-table th,
.data-table td {
  padding: 11px 14px;
  text-align: right;
  border-bottom: 1px solid #eef3f9;
}

.data-table th:first-child,
.data-table td:first-child {
  text-align: left;
}

.data-table th {
  background: #f7fafd;
  color: #2d4a74;
  font-weight: 700;
}

.data-table tr:last-child td {
  border-bottom: none;
}

.data-table tr.total td {
  background: #f4f9ff;
  color: #0072ff;
  font-weight: 800;
}

.data-table td.strong {
  color: #0072ff;
  font-weight: 800;
}

.daily-table .sticky-col {
  position: sticky;
  left: 0;
  background: #fff;
  font-weight: 700;
  color: #2d4a74;
  z-index: 1;
}

.issue-list {
  margin: 0;
  padding-left: 20px;
  color: #475569;
  font-size: 0.88rem;
  line-height: 1.9;
}

.formula-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.formula-item {
  background: #f7fafd;
  border-radius: 12px;
  padding: 14px 16px;
}

.formula-label {
  font-size: 0.82rem;
  color: #0072ff;
  font-weight: 700;
  margin-bottom: 6px;
}

.formula-text {
  color: #334155;
  font-size: 0.85rem;
  line-height: 1.7;
  word-break: break-word;
}

.check-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.check-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 0.88rem;
  font-weight: 600;
}

.check-cell.ok {
  background: #ecfdf5;
  color: #047857;
}

.check-cell.bad {
  background: #fef2f2;
  color: #b91c1c;
}

.params-block {
  cursor: default;
}

.params-block summary {
  cursor: pointer;
  list-style: none;
}

.params-block summary::-webkit-details-marker {
  display: none;
}

.params-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px 18px;
}

.param-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: #f7fafd;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 0.84rem;
}

.param-item span {
  color: #5a6b8c;
}

.param-item strong {
  color: #13294b;
}

.artifact-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.artifact-list a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 12px;
  border: 1px solid rgba(0, 114, 255, 0.3);
  color: #0072ff;
  text-decoration: none;
  font-weight: 600;
  font-size: 0.88rem;
}

.report-foot {
  margin: 30px 0 0;
  padding-top: 18px;
  border-top: 1px dashed rgba(0, 114, 255, 0.18);
  color: #8a9bb0;
  font-size: 0.8rem;
  line-height: 1.7;
}

@media (max-width: 992px) {
  .compare-layout {
    grid-template-columns: 1fr;
    padding: 10px 14px 18px;
  }
  .compare-summary {
    padding-top: 0;
  }
  .formula-grid,
  .check-grid,
  .params-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .report {
    padding: 22px 16px;
  }
  .result-hero {
    grid-template-columns: 1fr;
  }
  .result-value {
    font-size: 2rem;
  }
  .result-sub {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .compare-chart {
    height: 260px;
  }
  .growth-value {
    font-size: 2.4rem;
  }
  .report-name {
    font-size: 1.2rem;
  }
}
</style>
