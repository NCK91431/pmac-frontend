<template>
    <div class="curve-block">
        <div class="section-head">
            <b>曲线对比测算图</b>
            <span class="pill">24 点 · 整月 / MWh 及 元/MWh</span>
        </div>
        <div class="desc">
            按客户所属配置组实时分解：年度双边（统调 / 自定义贴近 / 剩余贴近）→ 年度集中 → 月度集中 → 中长期合计 → 现货偏差；
            右轴为日前分时均价。
        </div>

        <div class="controls">
            <div class="ctrl">
                <label>查看对象</label>
                <el-select v-model="viewMode" size="small" style="width: 190px">
                    <el-option label="全部启用客户（合计）" value="all" />
                    <el-option
                        v-for="item in lockedCustomers"
                        :key="item.customer.id"
                        :label="`${item.customer.name}${item.customer.code ? ' · ' + item.customer.code : ''}`"
                        :value="String(item.customer.id)"
                    />
                </el-select>
            </div>
            <div class="ctrl">
                <label>月份</label>
                <el-select v-model="month" size="small" style="width: 110px">
                    <el-option
                        v-for="m in 12"
                        :key="m"
                        :label="`${m} 月`"
                        :value="m"
                        :disabled="!availableMonths.includes(m)"
                    />
                </el-select>
            </div>
            <div class="ctrl">
                <label>日期粒度</label>
                <el-radio-group v-model="dayMode" size="small">
                    <el-radio-button label="month">整月汇总（24点合计）</el-radio-button>
                    <el-radio-button label="day">具体日期</el-radio-button>
                </el-radio-group>
            </div>
            <div v-if="dayMode === 'day'" class="ctrl">
                <label>日期</label>
                <el-select v-model="dayIndex" size="small" style="width: 150px">
                    <el-option v-for="day in curveDays" :key="day.date" :label="day.date" :value="day.date" />
                </el-select>
            </div>
            <div class="ctrl">
                <label>双边分解</label>
                <el-radio-group v-model="bilMode" size="small">
                    <el-radio-button label="tiao">统调曲线</el-radio-button>
                    <el-radio-button label="custom">市场用户自定义贴近曲线</el-radio-button>
                    <el-radio-button label="residual">剩余贴近</el-radio-button>
                </el-radio-group>
            </div>
        </div>

        <div v-loading="loading" class="chart-wrap">
            <div v-if="!loading && !curveDays.length" class="empty">
                {{ emptyHint }}
            </div>
            <div v-show="curveDays.length" ref="chartRef" class="chart" />
        </div>

        <el-collapse class="detail">
            <el-collapse-item title="24 点数值表（整月汇总 / 具体日期）" name="detail">
                <el-table :data="tableRows" size="small" class="result-table" empty-text="暂无逐日数据">
                    <el-table-column label="时刻" min-width="80">
                        <template #default="{ row }">{{ row.hour }}</template>
                    </el-table-column>
                    <el-table-column label="用电量 (MWh)" align="right" min-width="112">
                        <template #default="{ row }">{{ qty(row.q) }}</template>
                    </el-table-column>
                    <el-table-column label="年度双边 (MWh)" align="right" min-width="120">
                        <template #default="{ row }">{{ qty(row.bil) }}</template>
                    </el-table-column>
                    <el-table-column label="年度集中 (MWh)" align="right" min-width="120">
                        <template #default="{ row }">{{ qty(row.cent) }}</template>
                    </el-table-column>
                    <el-table-column label="月度集中 (MWh)" align="right" min-width="120">
                        <template #default="{ row }">{{ qty(row.mon) }}</template>
                    </el-table-column>
                    <el-table-column label="中长期合计 (MWh)" align="right" min-width="132">
                        <template #default="{ row }">{{ qty(row.longTerm) }}</template>
                    </el-table-column>
                    <el-table-column label="现货偏差 (MWh)" align="right" min-width="120">
                        <template #default="{ row }">{{ qty(row.spot) }}</template>
                    </el-table-column>
                    <el-table-column label="日前价 (元/MWh)" align="right" min-width="128">
                        <template #default="{ row }">{{ price(row.price) }}</template>
                    </el-table-column>
                </el-table>
            </el-collapse-item>
        </el-collapse>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { decomposeDaily, aggregateDaily, unitCurve } from "@/utils/signingGuidanceEngine";
import { price, qty } from "../resultFormat";

const props = defineProps({
    data: { type: Object, required: true },
    period: { type: Object, required: true },
});

const store = useSigningGuidanceStore();

const SERIES_KEYS = ["q", "bil", "cent", "mon", "longTerm", "spot"];
const hours = Array.from({ length: 24 }, (_, i) => `${i}时`);

const seriesConfig = [
    { key: "q", name: "用电", color: "#1d4ed8", yAxisIndex: 0, area: true },
    { key: "bil", name: "年度双边", color: "#0f766e", yAxisIndex: 0 },
    { key: "cent", name: "年度集中", color: "#7c3aed", yAxisIndex: 0 },
    { key: "mon", name: "月度集中", color: "#d97706", yAxisIndex: 0 },
    { key: "longTerm", name: "中长期合计", color: "#475569", yAxisIndex: 0, dashed: true },
    { key: "price", name: "日前分时均价", color: "#dc2626", yAxisIndex: 1, dashed: true },
];

const viewMode = ref("all");
const month = ref(null);
const dayMode = ref("month");
const dayIndex = ref("");
const bilMode = ref("tiao");

const curve = ref(null);
const loading = ref(false);
const chartRef = ref(null);
let chart = null;
let sizeObserver = null;

const customerMeta = computed(() => {
    const map = new Map();
    props.data.results.forEach((group) => {
        (group.members || []).forEach((customer) => {
            const percent = store.qtyScaleFor(customer, group);
            map.set(customer.id, {
                customer,
                group,
                scale: (Number.isFinite(Number(percent)) ? Number(percent) : 100) / 100,
                cost: group.config?.cost || {},
            });
        });
    });
    return map;
});

const lockedCustomers = computed(() => [...customerMeta.value.values()]);

const selectedCustomers = computed(() => {
    const list = lockedCustomers.value;
    if (viewMode.value === "all") return list;
    const id = Number(viewMode.value);
    return list.filter((item) => item.customer.id === id);
});

const availableMonths = computed(() => {
    const set = new Set();
    (store.market?.daily || []).forEach((item) => {
        if (Array.isArray(item.avg24) && item.avg24.length === 24) set.add(Number(item.month));
    });
    return [...set].sort((a, b) => a - b);
});

const typicalCurves = computed(() => {
    const map = new Map();
    (store.marketMonthly || []).forEach((item) => {
        map.set(Number(item.month), item.typical_curve);
    });
    return map;
});

const curveDays = computed(() => curve.value?.days || []);

const loadError = computed(() => {
    if (!month.value) return "";
    return store.curveDailyErrors?.[`${store.year}-${month.value}`] || "";
});

const emptyHint = computed(() => {
    if (loadError.value) return `逐日曲线接口请求失败：${loadError.value}`;
    if (!curve.value) return "该月无逐日数据。";
    const ready = curve.value.ratioReady;
    if (ready && (!ready.bil || !ready.cent)) {
        const missing = [ready.bil ? "" : "BIL", ready.cent ? "" : "CENT"].filter(Boolean).join(" / ");
        return `该月无逐日数据：缺少 ${missing} 比例曲线，请在「市场曲线」页导入对应年度的逐日比例曲线。`;
    }
    if (bilMode.value === "custom" && ready && !ready.custom) {
        return "已选市场用户自定义贴近曲线，但当前年份未取用或曲线缺失，请到参数配置页上传并取用。";
    }
    return "该月无逐日数据：需同时具备客户逐日用电、日前价与 BIL/CENT 比例曲线。";
});

const peakHours = computed(() => {
    const segment = store.timeSegment?.peak || [];
    return segment.length ? segment : [10, 11, 14, 15, 16, 17, 18, 19];
});
const valleyHours = computed(() => {
    const segment = store.timeSegment?.valley || [];
    return segment.length ? segment : [0, 1, 2, 3, 4, 5, 6, 7];
});

function zeros() {
    return new Array(24).fill(0);
}

function buildBands(hoursList) {
    const sorted = [...hoursList].map(Number).sort((a, b) => a - b);
    const bands = [];
    let start = null;
    let prev = null;
    sorted.forEach((hour) => {
        if (start === null) {
            start = hour;
            prev = hour;
        } else if (hour === prev + 1) {
            prev = hour;
        } else {
            bands.push([{ xAxis: start }, { xAxis: prev + 1 }]);
            start = hour;
            prev = hour;
        }
    });
    if (start !== null) bands.push([{ xAxis: start }, { xAxis: prev + 1 }]);
    return bands;
}

function decomposeForDay(day) {
    const result = {
        q: zeros(),
        bil: zeros(),
        cent: zeros(),
        mon: zeros(),
        spot: zeros(),
        longTerm: zeros(),
        price: Array.isArray(day.prices) ? day.prices.map((v) => Number(v) || 0) : zeros(),
    };
    const bOff = unitCurve(typicalCurves.value.get(Number(month.value)) || []);
    const costCoefficients = store.costCoefficientMap;
    const endpointCustomers = curve.value?.customers || [];

    selectedCustomers.value.forEach((meta) => {
        const usage = (day.customers || []).find((item) => Number(item.id) === Number(meta.customer.id));
        if (!usage) return;
        const q24 = (usage.q || []).map((value) => (Number(value) || 0) * meta.scale);
        const coeff = costCoefficients ? costCoefficients.get(Number(meta.customer.id)) : null;
        const endpoint = endpointCustomers.find((item) => Number(item.id) === Number(meta.customer.id));
        const annualBase = Number(coeff?.annualQ) || Number(endpoint?.annualQ) || 0;
        const annualQ = annualBase * meta.scale;
        const cfg = meta.cost || {};
        const covAnnual = Math.min(100, Math.max(0, Number(cfg.covAnnual) || 0)) / 100;
        const bilShare = Math.min(
            Math.min(40, Math.max(0, Number(cfg.bilShare) || 0)) / 100,
            covAnnual
        );
        const centShare = Math.max(0, covAnnual - bilShare);
        const covMonth = (Number(cfg.covMonth) || 0) / 100;
        const bilY = annualQ * bilShare;
        const centY = annualQ * centShare;
        const decided = decomposeDaily({
            q24,
            prices: day.prices,
            bilShares: bilMode.value === "custom" ? day.customShares : day.bilShares,
            centShares: day.centShares,
            bilY,
            centY,
            covMonth,
            bOff,
            bilCurve: bilMode.value,
        });
        SERIES_KEYS.forEach((key) => {
            decided[key].forEach((value, h) => {
                result[key][h] += value;
            });
        });
    });
    return result;
}

const chartData = computed(() => {
    if (!curveDays.value.length) return null;
    if (dayMode.value === "day") {
        const day = curveDays.value.find((item) => item.date === dayIndex.value) || curveDays.value[0];
        return decomposeForDay(day);
    }
    return aggregateDaily(curveDays.value.map((day) => decomposeForDay(day)));
});

const tableRows = computed(() => {
    const data = chartData.value;
    if (!data) return [];
    return Array.from({ length: 24 }, (_, h) => ({
        hour: `${String(h).padStart(2, "0")}:00`,
        q: data.q[h],
        bil: data.bil[h],
        cent: data.cent[h],
        mon: data.mon[h],
        longTerm: data.longTerm[h],
        spot: data.spot[h],
        price: data.price[h],
    }));
});

function buildOption() {
    const data = chartData.value;
    const list = seriesConfig;
    const series = list.map((item) => ({
        name: item.name,
        type: "line",
        yAxisIndex: item.yAxisIndex,
        data: data ? data[item.key] : [],
        smooth: false,
        symbol: "circle",
        symbolSize: 4,
        lineStyle: { width: 1.9, color: item.color, type: item.dashed ? "dashed" : "solid" },
        itemStyle: { color: item.color },
        areaStyle: item.area ? { color: "rgba(29,78,216,0.08)" } : undefined,
    }));
    if (series.length) {
        series[0].markArea = {
            silent: true,
            data: [
                ...buildBands(peakHours.value).map((band) => [
                    { xAxis: band[0].xAxis, itemStyle: { color: "rgba(239,68,68,0.08)" } },
                    { xAxis: band[1].xAxis },
                ]),
                ...buildBands(valleyHours.value).map((band) => [
                    { xAxis: band[0].xAxis, itemStyle: { color: "rgba(16,185,129,0.08)" } },
                    { xAxis: band[1].xAxis },
                ]),
            ],
        };
    }
    return {
        grid: { left: 56, right: 66, top: 44, bottom: 32 },
        tooltip: { trigger: "axis" },
        legend: { top: 0, type: "scroll", textStyle: { color: "#41505f", fontSize: 11 } },
        xAxis: {
            type: "category",
            data: hours,
            boundaryGap: false,
            axisLine: { lineStyle: { color: "#e3e9f0" } },
            axisLabel: { color: "#8a97a5", interval: 1 },
        },
        yAxis: [
            {
                type: "value",
                name: "MWh",
                axisLabel: { color: "#8a97a5" },
                splitLine: { lineStyle: { color: "#eef2f7" } },
            },
            {
                type: "value",
                name: "元/MWh",
                position: "right",
                axisLabel: { color: "#8a97a5" },
                splitLine: { show: false },
            },
        ],
        series,
    };
}

function render() {
    if (!chart) return;
    chart.resize();
    chart.setOption(buildOption());
}

function handleResize() {
    chart?.resize();
}

onMounted(() => {
    chart = echarts.init(chartRef.value);
    // Tab 隐藏时容器宽度为 0，切到毛利页后需要重新测量
    if (typeof ResizeObserver !== "undefined") {
        sizeObserver = new ResizeObserver(() => handleResize());
        sizeObserver.observe(chartRef.value);
    }
    render();
    window.addEventListener("resize", handleResize);
});

onBeforeUnmount(() => {
    window.removeEventListener("resize", handleResize);
    sizeObserver?.disconnect();
    sizeObserver = null;
    chart?.dispose();
    chart = null;
});

watch(
    availableMonths,
    (months) => {
        if (!months.length) return;
        if (month.value && months.includes(month.value)) return;
        month.value = months.includes(10) ? 10 : months[months.length - 1];
    },
    { immediate: true }
);

watch(
    month,
    async (value) => {
        if (!value) return;
        loading.value = true;
        curve.value = await store.loadCurveDaily(value);
        dayIndex.value = curve.value?.days?.[0]?.date || "";
        loading.value = false;
        await nextTick();
        render();
    },
    { immediate: true }
);

watch(curveDays, (days) => {
    if (!dayIndex.value || !days.some((item) => item.date === dayIndex.value)) {
        dayIndex.value = days[0]?.date || "";
    }
});

watch(
    [chartData, dayMode, dayIndex, bilMode],
    async () => {
        await nextTick();
        render();
    },
    { deep: true }
);
</script>

<style scoped>
.curve-block {
    margin-top: 18px;
    padding-top: 6px;
    border-top: 1px dashed #e2e8f0;
}
.section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    font-size: 13px;
    color: #1f2937;
}
.pill {
    padding: 1px 8px;
    border-radius: 999px;
    background: #eef4ff;
    color: #1d4ed8;
    font-size: 11px;
    font-weight: 600;
}
.desc {
    margin-top: 4px;
    font-size: 11px;
    line-height: 1.6;
    color: #8b95a5;
}
.controls {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 16px;
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid #e6edf6;
    border-radius: 10px;
    background: #fbfcfe;
}
.ctrl {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: #5b6675;
}
.chart-wrap {
    position: relative;
    margin-top: 8px;
    min-height: 300px;
}
.chart {
    width: 100%;
    height: 320px;
}
.empty {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 240px;
    font-size: 12px;
    color: #94a3b8;
}
.detail {
    margin-top: 6px;
    border-top: 1px solid #eef2f7;
    border-bottom: 1px solid #eef2f7;
}
.result-table {
    --el-table-header-bg-color: #f7f9fc;
    --el-table-header-text-color: #5b6675;
    --el-table-border-color: #eef2f7;
    --el-table-text-color: #374151;
    font-size: 12px;
}
</style>
