<template>
    <div class="case-container">
        <!-- 图表容器：功率曲线 / 储能充放电 / 储能 SOC 三段共享时间轴 -->
        <div class="chart-container">
            <div ref="chartRef" class="chart" :style="{ height: chartHeight }"></div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, watch, onUnmounted } from "vue";
import * as echarts from "echarts";

const props = defineProps({
    caseData: {
        type: Object,
        default: () => ({}),
    },
});

const chartRef = ref(null);
let chartInstance = null;

// SOC 曲线存在时（V2.0 记录）才显示第三段子图
const hasSoc = computed(
    () =>
        Array.isArray(props.caseData?.storage_soc) &&
        props.caseData.storage_soc.length > 0
);

const chartHeight = computed(() => (hasSoc.value ? "720px" : "600px"));

// SOC 既可能是 0-1 小数，也可能已是百分比
const toPercent = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;
    return Math.round((num <= 1.5 ? num * 100 : num) * 100) / 100;
};

// 把数值向上取整到 1/2/2.5/5/10 × 10^n，让储能柱子在小功率下也清晰可读
const niceCeil = (value) => {
    if (!Number.isFinite(value) || value <= 0) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / magnitude;
    const step =
        normalized <= 1
            ? 1
            : normalized <= 2
              ? 2
              : normalized <= 2.5
                ? 2.5
                : normalized <= 5
                  ? 5
                  : 10;
    return step * magnitude;
};

// 处理数据，按点位数对齐时间轴
const processChartData = (data) => {
    const socRaw = Array.isArray(data?.storage_soc) ? data.storage_soc : [];
    const hasSocData = socRaw.length > 0;
    // SOC 为 25 个点（0:00-24:00），功率曲线为 24 个点
    const pointCount = hasSocData ? 25 : 24;
    const timePoints = Array.from({ length: pointCount }, (_, i) => `${i}:00`);

    // 功率曲线按实际点数绘制，不补点，避免在 24:00 出现虚假的 0 值
    const ensurePoints = (arr) => {
        if (!arr || !Array.isArray(arr)) return new Array(24).fill(0);
        return arr.slice(0, pointCount).map((val) => Number(val) || 0);
    };

    // 确保柱状图数据为非负数
    const ensureNonNegative = (arr) => {
        return ensurePoints(arr).map((val) => Math.max(0, val));
    };

    // 将放电数据转换为负数
    const processDischargeData = (arr) => {
        return ensurePoints(arr).map((val) => -Math.abs(val));
    };

    return {
        timePoints,
        hasSocData,
        pv_data: ensurePoints(data?.pv_data),
        load_data: ensurePoints(data?.load_data),
        operating_status: ensurePoints(data?.operating_status),
        pch_data: ensureNonNegative(data?.pch_data),
        pdis_data: processDischargeData(data?.pdis_data), // 放电数据为负数
        storage_soc: hasSocData ? socRaw.map(toPercent) : [],
    };
};

// 功率曲线只含非负值，Y 轴从 0 起
const calculatePowerRange = (chartData) => {
    const allValues = [
        ...chartData.pv_data,
        ...chartData.load_data,
        ...chartData.operating_status,
    ];
    const maxValue = Math.max(...allValues, 0);
    const roundedMax = Math.ceil(maxValue / 100) * 100 || 100;
    return [0, roundedMax];
};

// 储能充放电独立 Y 轴范围，按自身量级取整
const calculateStorageRange = (chartData) => {
    const maxValue = Math.max(
        ...chartData.pch_data,
        ...chartData.pdis_data.map((val) => Math.abs(val)),
        0
    );
    const roundedMax = niceCeil(maxValue);
    return [-roundedMax, roundedMax];
};

// 组装 SOC 上下限参考线
const buildSocMarkLine = (data) => {
    const socMin = toPercent(data?.soc_min);
    const socMax = toPercent(data?.soc_max);
    const lines = [];
    if (Number.isFinite(socMin)) {
        lines.push({
            name: "SOC 下限",
            yAxis: socMin,
            lineStyle: { color: "#B39DDB", type: "dashed", width: 1 },
        });
    }
    if (Number.isFinite(socMax)) {
        lines.push({
            name: "SOC 上限",
            yAxis: socMax,
            lineStyle: { color: "#F48FB1", type: "dashed", width: 1 },
        });
    }
    if (!lines.length) return undefined;
    return {
        silent: true,
        symbol: "none",
        label: {
            formatter: (param) => `${param.name} ${param.value}%`,
            position: "insideEndTop",
            fontSize: 10,
            color: "#666",
        },
        data: lines,
    };
};

// 构造完整图表配置
const buildOption = (data) => {
    const chartData = processChartData(data);
    const hasSocData = chartData.hasSocData;
    const powerRange = calculatePowerRange(chartData);
    const storageRange = calculateStorageRange(chartData);

    const colorList = ["#FFB74D", "#64B5F6", "#4CAF50", "#9575CD", "#F48FB1"];
    const socColor = "#7E57C2";

    // 三段子图：功率 / 储能充放电 / SOC
    const grids = hasSocData
        ? [
              { left: "3%", right: "4%", top: 80, height: "22%", containLabel: true },
              { left: "3%", right: "4%", top: "40%", height: "19%", containLabel: true },
              { left: "3%", right: "4%", top: "64%", height: "16%", containLabel: true },
          ]
        : [
              { left: "3%", right: "4%", top: 80, height: "30%", containLabel: true },
              { left: "3%", right: "4%", top: "55%", height: "28%", containLabel: true },
          ];

    const xAxisBase = {
        type: "category",
        boundaryGap: true,
        data: chartData.timePoints,
        axisLine: {
            lineStyle: {
                color: "#999",
            },
        },
        axisLabel: {
            color: "#666",
            interval: 0,
            rotate: 45,
            fontSize: 11,
            margin: 8,
        },
        axisTick: {
            alignWithLabel: true,
        },
    };

    // 每个子图都显示时间刻度
    const xAxes = grids.map((_, index) => ({
        ...xAxisBase,
        gridIndex: index,
    }));

    const yAxisBase = {
        type: "value",
        axisLine: {
            show: true,
            lineStyle: {
                color: "#999",
            },
        },
        splitLine: {
            lineStyle: {
                color: "#f0f0f0",
                type: "dashed",
            },
        },
    };

    const yAxes = [
        {
            ...yAxisBase,
            gridIndex: 0,
            name: "功率 (kW)",
            nameTextStyle: { color: "#666" },
            axisLabel: {
                color: "#666",
            },
            min: powerRange[0],
            max: powerRange[1],
        },
        {
            ...yAxisBase,
            gridIndex: 1,
            name: "储能功率 (kW)",
            nameTextStyle: { color: "#666" },
            axisLabel: {
                color: "#666",
                formatter: (value) => Math.abs(value),
            },
            min: storageRange[0],
            max: storageRange[1],
        },
    ];

    if (hasSocData) {
        yAxes.push({
            ...yAxisBase,
            gridIndex: 2,
            name: "SOC (%)",
            nameTextStyle: { color: "#666" },
            min: 0,
            max: 100,
            splitNumber: 2,
            axisLabel: {
                color: "#666",
                formatter: "{value}%",
            },
        });
    }

    const series = [
        {
            name: "光伏功率",
            type: "line",
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: chartData.pv_data,
            smooth: true,
            lineStyle: { width: 2, color: "#FFB74D" },
            itemStyle: { color: "#FFB74D" },
            symbol: "circle",
            symbolSize: 4,
            z: 3,
        },
        {
            name: "负荷功率",
            type: "line",
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: chartData.load_data,
            smooth: true,
            lineStyle: { width: 2, color: "#64B5F6" },
            itemStyle: { color: "#64B5F6" },
            symbol: "circle",
            symbolSize: 4,
            z: 3,
        },
        {
            name: "购电功率",
            type: "line",
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: chartData.operating_status,
            smooth: true,
            lineStyle: { width: 2, color: "#4CAF50" },
            itemStyle: { color: "#4CAF50" },
            symbol: "circle",
            symbolSize: 4,
            z: 3,
        },
        {
            name: "储能充电",
            type: "bar",
            xAxisIndex: 1,
            yAxisIndex: 1,
            data: chartData.pch_data,
            itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: "rgba(149, 117, 205, 0.9)" },
                    { offset: 1, color: "rgba(126, 87, 194, 0.9)" },
                ]),
            },
            barWidth: "40%",
            barGap: "-100%", // 让后续系列与第一个系列重叠
            z: 2,
        },
        {
            name: "储能放电",
            type: "bar",
            xAxisIndex: 1,
            yAxisIndex: 1,
            data: chartData.pdis_data,
            itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: "rgba(244, 143, 177, 0.9)" },
                    { offset: 1, color: "rgba(236, 64, 122, 0.9)" },
                ]),
            },
            barWidth: "40%",
            barGap: "-100%", // 让后续系列与第一个系列重叠
            z: 2,
        },
    ];

    const legendData = [
        "光伏功率",
        "负荷功率",
        "购电功率",
        "储能充电",
        "储能放电",
    ];

    if (hasSocData) {
        legendData.push("储能 SOC");
        series.push({
            name: "储能 SOC",
            type: "line",
            xAxisIndex: 2,
            yAxisIndex: 2,
            data: chartData.storage_soc,
            smooth: true,
            showSymbol: false,
            lineStyle: { width: 2, color: socColor },
            itemStyle: { color: socColor },
            areaStyle: { color: "rgba(126, 87, 194, 0.12)" },
            markLine: buildSocMarkLine(data),
            z: 2,
        });
    }

    const option = {
        title: {
            text: "建成后的运行场景示例",
            left: "center",
            textStyle: {
                fontSize: 16,
                fontWeight: "bold",
                color: "#333",
            },
        },
        tooltip: {
            trigger: "axis",
            axisPointer: {
                type: "cross",
                label: {
                    backgroundColor: "#6a7985",
                },
            },
            backgroundColor: "rgba(255,255,255,0.95)",
            borderWidth: 1,
            borderColor: "#ddd",
            textStyle: {
                color: "#333",
            },
            formatter: function (params) {
                if (!params || !params.length) return "";
                let result = `<div style="font-weight: bold; margin-bottom: 5px;">${params[0].name}</div>`;
                params.forEach((param) => {
                    const rawValue = Array.isArray(param.value)
                        ? param.value[1]
                        : param.value;
                    const num = Number(rawValue);
                    if (!Number.isFinite(num)) return;

                    const isSoc = param.seriesName === "储能 SOC";
                    // 对于放电数据，显示绝对值但标注为放电
                    const displayValue =
                        param.seriesName === "储能放电"
                            ? Math.abs(num).toFixed(2)
                            : isSoc
                              ? num.toFixed(1)
                              : num.toFixed(2);

                    const dotColor =
                        colorList[param.componentIndex] ||
                        (isSoc ? socColor : param.color);

                    result += `
                        <div style="display: flex; align-items: center; margin: 2px 0;">
                            <span style="display: inline-block; width: 10px; height: 10px; background: ${dotColor}; border-radius: 50%; margin-right: 8px;"></span>
                            <span style="flex: 1;">${param.seriesName}:</span>
                            <span style="font-weight: bold; margin-left: 10px;">${displayValue} ${isSoc ? "%" : "kW"}</span>
                        </div>
                    `;
                });
                return result;
            },
        },
        legend: {
            data: legendData,
            top: 30,
            textStyle: {
                fontSize: 12,
            },
        },
        axisPointer: {
            link: [{ xAxisIndex: "all" }],
        },
        grid: grids,
        xAxis: xAxes,
        yAxis: yAxes,
        series,
        color: [...colorList, socColor],
    };

    return option;
};

// 初始化图表
const initChart = () => {
    if (!chartRef.value) return;

    chartInstance = echarts.init(chartRef.value);
    chartInstance.setOption(buildOption(props.caseData));
};

// 监听数据变化更新图表（需整体重建，grid/yAxis 数量会变化）
watch(
    () => props.caseData,
    async (newVal) => {
        if (!chartInstance || !newVal) return;
        await nextTick();
        chartInstance.resize();
        chartInstance.setOption(buildOption(newVal), true);
    },
    { deep: true }
);

// 响应式调整图表大小
const handleResize = () => {
    if (chartInstance) {
        chartInstance.resize();
    }
};

onMounted(() => {
    initChart();
    window.addEventListener("resize", handleResize);
});

onUnmounted(() => {
    if (chartInstance) {
        chartInstance.dispose();
        chartInstance = null;
    }
    window.removeEventListener("resize", handleResize);
});
</script>

<style lang="scss" scoped>
.case-container {
    margin-top: 24px;
}

.chart-container {
    background: #fff;
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
    margin-bottom: 20px;
    border: 1px solid #e8e8e8;
}

.chart {
    width: 100%;
}
</style>
