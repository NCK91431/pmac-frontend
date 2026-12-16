<template>
    <div class="market-curve-page" v-loading="store.loading">
        <PageHeader
            title="市场比例曲线"
            subtitle="26 年统调 / 27 年市场用户 · 全年 365 天 × 24 点电量占比"
            icon="bi bi-graph-up"
        />

        <!-- 数据分析展示 -->
        <el-card v-if="store.hasData" shadow="never" class="section-card">
            <div class="analysis-bar">
                <div class="analysis-year">
                    <span class="src-label">查看年份</span>
                    <el-select v-model="viewYear" size="small" style="width: 100px" @change="handleViewYearChange">
                        <el-option v-for="year in yearOptions" :key="year" :label="`${year} 年`" :value="year" />
                    </el-select>
                </div>
                <span class="bar-divider" />
                <div class="metric">
                    <span class="metric-label">当前曲线</span>
                    <b class="metric-value text">{{ sourceInfo.name }}</b>
                </div>
                <span class="bar-divider" />
                <div class="metric">
                    <span class="metric-label">逐日覆盖</span>
                    <b class="metric-value">{{ store.days.length }}<small>天 × 24 点</small></b>
                </div>
                <span class="bar-divider" />
                <div class="metric">
                    <span class="metric-label">全年合计</span>
                    <b class="metric-value">{{ annualSum.toFixed(0) }}<small>%</small></b>
                </div>
                <span class="bar-divider" />
                <div class="metric">
                    <span class="metric-label">分摊用途</span>
                    <b class="metric-value text">{{ sourceInfo.use }}</b>
                </div>
            </div>

                <el-tabs v-model="activeTab">
                    <!-- 日型曲线 -->
                    <el-tab-pane label="日型曲线（5 类）" name="daytype">
                        <h2 class="sec-title">
                            <span class="bar" />5 类日型 × 24 点比例曲线
                            <el-tag type="info" size="small" effect="plain">固定参考 · 不随年份变化</el-tag>
                        </h2>
                        <CurveChart :series="dayTypeSeries" height="340" />
                        <p class="note">
                            本标签为交接包中的 5 类典型日型固定参考值（归一化系数，均值 1），不随「查看年份」或导入数据变化；年份切换仅影响月度曲线、逐日曲线、月度用电占比。
                            时段口径取自参数配置：{{ segmentNote }}。
                        </p>
                        <div class="tbl-wrap">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>小时</th>
                                        <th v-for="key in DAY_TYPE_ORDER" :key="key">{{ key }}</th>
                                        <th>时段</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="hour in HOURS" :key="hour">
                                        <td><b>{{ hour }}</b></td>
                                        <td v-for="key in DAY_TYPE_ORDER" :key="key">
                                            {{ fmt(DAY_TYPE_CURVES[key][hour], 3) }}
                                        </td>
                                        <td>
                                            <span class="seg" :style="segStyle(hour)">{{ segmentLabel(hour) }}</span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </el-tab-pane>

                    <!-- 月度曲线 -->
                    <el-tab-pane label="月度曲线（12 月）" name="month">
                        <h2 class="sec-title"><span class="bar" />12 个月 × 24 点比例曲线</h2>
                        <CurveChart :series="monthlySeries" height="340" />
                        <p class="note">
                            当月各日同一小时原始占比求和后，再归一化到 24 点均值 1；点击图例可显示/隐藏对应月份。
                        </p>
                        <div class="tbl-wrap">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>小时</th>
                                        <th v-for="month in 12" :key="month">{{ month }} 月</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="hour in HOURS" :key="hour">
                                        <td><b>{{ hour }}</b></td>
                                        <td v-for="month in 12" :key="month">
                                            {{ fmt(monthCell(month, hour), 3) }}
                                        </td>
                                    </tr>
                                    <tr class="sum-row">
                                        <td><b>月占全年%</b></td>
                                        <td v-for="month in 12" :key="month">
                                            <b>{{ fmt(store.monthlyShares[month - 1], 2) }}</b>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </el-tab-pane>

                    <!-- 逐日曲线 -->
                    <el-tab-pane :label="`逐日曲线（${store.days.length} 天）`" name="daily">
                        <h2 class="sec-title"><span class="bar" />{{ store.year }} 全年逐日 × 24 点比例曲线</h2>
                        <div class="ctrl">
                            <label>选择日期</label>
                            <el-date-picker
                                v-model="dailyDate"
                                type="date"
                                value-format="YYYY-MM-DD"
                                :clearable="false"
                                :disabled-date="disabledDate"
                                style="width: 180px"
                            />
                            <span class="note inline">
                                共 {{ store.days.length }} 天 · 当前 {{ dailyDate || "-" }}
                            </span>
                        </div>
                        <CurveChart :series="dailySeries" height="340" y-auto :digits="5" />
                        <p class="note">纵轴为该小时占全年电量百分比；归一化系数 = 占比 ÷ 当日合计 × 24。</p>
                        <div class="tbl-wrap">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>时段</th>
                                        <th>占全年电量 %</th>
                                        <th>归一化系数</th>
                                        <th>时段类型</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="hour in HOURS" :key="hour">
                                        <td><b>{{ hour }} 时</b></td>
                                        <td>{{ fmt(dailySharesData?.[hour], 5) }}</td>
                                        <td>{{ fmt(dailyCurveData?.[hour], 3) }}</td>
                                        <td>
                                            <span class="seg" :style="segStyle(hour)">{{ segmentLabel(hour) }}</span>
                                        </td>
                                    </tr>
                                    <tr class="sum-row">
                                        <td><b>合计</b></td>
                                        <td><b>{{ dailyTotal.toFixed(5) }}%</b></td>
                                        <td><b>{{ dailyNormTotal.toFixed(3) }}</b></td>
                                        <td />
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </el-tab-pane>

                    <!-- 月度用电占比 -->
                    <el-tab-pane label="月度用电占比（权威值）" name="monthw">
                        <h2 class="sec-title"><span class="bar" />月度用电占比 · 当前曲线与权威值对照</h2>
                        <CurveChart :series="monthShareSeries" type="bar" height="340" suffix="%" :digits="2" y-auto />
                        <div class="tbl-wrap">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>月份</th>
                                        <th>{{ sourceInfo.short }}占比</th>
                                        <th>对照旧权威值</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="(value, index) in store.monthlyShares" :key="index">
                                        <td><b>{{ index + 1 }} 月</b></td>
                                        <td>{{ fmt(value, 2) }}%</td>
                                        <td class="muted">{{ fmt(AUTH_MONTH_SHARES[index], 2) }}%</td>
                                    </tr>
                                    <tr class="sum-row">
                                        <td><b>合计</b></td>
                                        <td><b>{{ shareTotal.toFixed(2) }}%</b></td>
                                        <td><b>{{ authTotal.toFixed(2) }}%</b></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p class="note">
                            旧权威值来自《统调权重表 / 2026年市场用户负荷参考曲线-年分月》，仅作对照，不参与分摊守恒；两列不一致为预期现象。
                        </p>
                    </el-tab-pane>
                </el-tabs>
        </el-card>

        <el-card v-else shadow="never" class="section-card">
            <div class="src-switch">
                <span class="src-label">查看年份</span>
                <el-select v-model="viewYear" style="width: 110px" @change="handleViewYearChange">
                    <el-option v-for="year in yearOptions" :key="year" :label="`${year} 年`" :value="year" />
                </el-select>
                <span class="type-note">该年份暂未导入数据</span>
            </div>
            <el-empty description="请先导入该年份对应类型的 Excel">
                <el-button type="primary" @click="$router.push('/market-config')">
                    去参数配置导入
                </el-button>
            </el-empty>
        </el-card>
    </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useMarketCurveStore } from "@/store/marketCurve";
import { HOURS } from "@/utils/marketCurveEngine";
import { useSigningConfigStore, SEGMENT_META } from "@/store/signingConfig";
import { resolveCurveYearRange } from "@/utils/yearRange";
import {
    CURVE_SOURCES,
    DAY_TYPE_CURVES,
    DAY_TYPE_ORDER,
    AUTH_MONTH_SHARES,
} from "@/utils/marketCurveConstants";
import CurveChart from "./components/CurveChart.vue";
import PageHeader from "@/components/PageHeader.vue";

const PALETTE = [
    "#2f6fd0", "#e0833c", "#1d9e8a", "#d6453a", "#7154c4", "#3aa0a0",
    "#c2418f", "#7a8b3c", "#2b6f8a", "#b5651d", "#5b9be6", "#8a6bb0",
];

const store = useMarketCurveStore();
const configStore = useSigningConfigStore();

// 年份可选范围由参数配置的曲线年份起止决定
const yearOptions = computed(() => resolveCurveYearRange(configStore.signingParams).options);
const viewYear = ref(Number(store.year) || 2026);
const activeTab = ref("daytype");
const dailyDate = ref("");

const sourceInfo = computed(() => CURVE_SOURCES[store.source]);
const annualSum = computed(() =>
    store.days.reduce(
        (sum, day) => sum + day.shares.reduce((s, v) => s + Number(v || 0), 0),
        0
    )
);
const shareTotal = computed(() => store.monthlyShares.reduce((a, b) => a + b, 0));
const authTotal = computed(() => AUTH_MONTH_SHARES.reduce((a, b) => a + b, 0));

const dayTypeSeries = computed(() =>
    DAY_TYPE_ORDER.map((key, index) => ({
        name: key,
        color: PALETTE[index % PALETTE.length],
        data: DAY_TYPE_CURVES[key],
    }))
);

const monthlySeries = computed(() =>
    store.monthlyCurves
        .map((curve, index) => ({ curve, month: index + 1 }))
        .filter((item) => item.curve)
        .map((item) => ({
            name: `${item.month} 月`,
            color: PALETTE[(item.month - 1) % PALETTE.length],
            data: item.curve,
        }))
);

const dailySharesData = computed(() => (dailyDate.value ? store.dailyShares(dailyDate.value) : null));
const dailyCurveData = computed(() => (dailyDate.value ? store.dailyCurve(dailyDate.value) : null));
const dailyTotal = computed(() =>
    (dailySharesData.value || []).reduce((s, v) => s + Number(v || 0), 0)
);
const dailyNormTotal = computed(() =>
    (dailyCurveData.value || []).reduce((s, v) => s + Number(v || 0), 0)
);
const dailySeries = computed(() =>
    dailySharesData.value
        ? [{ name: dailyDate.value, color: PALETTE[0], data: dailySharesData.value }]
        : []
);

const monthShareSeries = computed(() => [
    { name: `${sourceInfo.value.short}月度用电占比`, color: PALETTE[0], data: store.monthlyShares },
]);

function fmt(value, digits = 3) {
    return value == null || !Number.isFinite(Number(value)) ? "—" : Number(value).toFixed(digits);
}

function monthCell(month, hour) {
    const curve = store.monthlyCurves[month - 1];
    return curve ? curve[hour] : null;
}

const segmentMap = computed(() => {
    const map = new Map();
    SEGMENT_META.forEach((meta) => {
        (configStore.timeSegment[meta.key] || []).forEach((hour) => {
            map.set(Number(hour), meta);
        });
    });
    return map;
});

function segmentMetaOf(hour) {
    return segmentMap.value.get(Number(hour));
}

function segmentLabel(hour) {
    return segmentMetaOf(hour)?.label || "—";
}

function segStyle(hour) {
    const meta = segmentMetaOf(hour);
    return meta ? { color: meta.color, background: meta.bg } : {};
}

const segmentNote = computed(() =>
    SEGMENT_META.filter((meta) => (configStore.timeSegment[meta.key] || []).length)
        .map(
            (meta) =>
                `${meta.label} = {${(configStore.timeSegment[meta.key] || []).join(",")}} 时`
        )
        .join("，")
);

function disabledDate(date) {
    return String(date.getFullYear()) !== String(viewYear.value);
}

function handleViewYearChange(year) {
    dailyDate.value = "";
    store.load(year);
}

watch(
    () => store.days,
    (days) => {
        if (!days.length) {
            dailyDate.value = "";
            return;
        }
        if (!days.some((day) => day.date === dailyDate.value)) {
            dailyDate.value = days[0].date;
        }
    }
);

onMounted(async () => {
    configStore.load().catch(() => {});
    await configStore.loadSigningParams().catch(() => {});
    if (!yearOptions.value.includes(Number(viewYear.value))) {
        viewYear.value = yearOptions.value[0];
    }
    store.load(viewYear.value).then(() => {
        if (store.dates.length) dailyDate.value = store.dates[0];
    });
});
</script>

<style scoped>
.market-curve-page {
    padding: 20px 24px 40px;
    width: 100%;
    box-sizing: border-box;
    min-height: inherit;
    background:
        radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
        linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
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
.type-note {
    font-size: 12px;
    color: #8a97a5;
}
.analysis-bar {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    padding-bottom: 12px;
    margin-bottom: 4px;
    border-bottom: 1px solid #eef2f7;
}
.analysis-year {
    display: flex;
    align-items: center;
    gap: 8px;
}
.bar-divider {
    flex: none;
    width: 1px;
    height: 16px;
    background: #e6ecf3;
}
.metric {
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
}
.metric-label {
    font-size: 12px;
    color: #8a97a5;
    white-space: nowrap;
}
.metric-value {
    font-size: 15px;
    font-weight: 700;
    color: #16202b;
    white-space: nowrap;
}
.metric-value small {
    margin-left: 2px;
    font-size: 11px;
    font-weight: 500;
    color: #8a97a5;
}
.metric-value.text {
    font-size: 13px;
    font-weight: 600;
}
.src-switch {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 6px;
}
.src-label {
    font-size: 13px;
    font-weight: 600;
    color: #41505f;
}
.sec-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 14px;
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
.note {
    margin-top: 12px;
    font-size: 12px;
    line-height: 1.7;
    color: #8a97a5;
}
.note.inline {
    margin: 0;
}
.ctrl {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 14px;
}
.ctrl label {
    font-size: 13px;
    font-weight: 600;
    color: #41505f;
}
.tbl-wrap {
    margin-top: 14px;
    max-height: 460px;
    overflow: auto;
    border: 1px solid #eef2f7;
    border-radius: 10px;
}
.data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
}
.data-table th,
.data-table td {
    padding: 8px 10px;
    text-align: right;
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
    z-index: 1;
    background: #f8fafc;
    font-size: 11.5px;
    font-weight: 700;
    color: #41505f;
}
.data-table tbody tr:hover td {
    background: #fafcff;
}
.data-table .sum-row td {
    background: #f8fafc;
    color: #16202b;
}
.data-table .muted {
    color: #8a97a5;
}
.seg {
    display: inline-block;
    padding: 1px 8px;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 600;
}
@media (max-width: 900px) {
    .bar-divider {
        display: none;
    }
}
</style>
