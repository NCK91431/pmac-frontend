// echarts option 工厂与确定性 mock 数据生成

// 固定种子伪随机，保证每次渲染一致
export const seededRandom = (seed) => {
    let s = seed;
    return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
};

const BASE_AXIS = {
    axisLine: { lineStyle: { color: "#cbd5e1" } },
    axisLabel: { color: "#5a6b8c", fontSize: 11 },
    splitLine: { lineStyle: { color: "#eef2f7" } },
};

const tooltip = {
    trigger: "axis",
    backgroundColor: "rgba(255,255,255,0.95)",
    borderColor: "#e2e8f0",
    textStyle: { color: "#13294b" },
};

// 解决方案 2.1：典型负荷(橙) vs 光伏出力(蓝)
export const loadVsPvOption = () => {
    const hours = ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"];
    return {
        tooltip,
        grid: { left: 40, right: 20, top: 40, bottom: 30 },
        legend: { data: ["典型负荷", "光伏出力"], top: 0, textStyle: { color: "#2d4a74" } },
        xAxis: { type: "category", data: hours, name: "时", ...BASE_AXIS },
        yAxis: { type: "value", min: 0, max: 10, ...BASE_AXIS },
        series: [
            {
                name: "典型负荷",
                type: "line",
                smooth: true,
                symbol: "circle",
                symbolSize: 6,
                lineStyle: { width: 3, color: "#f97316" },
                itemStyle: { color: "#f97316" },
                areaStyle: { color: "rgba(249,115,22,0.08)" },
                data: [3.2, 2.6, 2.2, 2.8, 4.5, 6.2, 6.8, 6.5, 6.9, 8.6, 7.8, 5.4, 3.8],
            },
            {
                name: "光伏出力",
                type: "line",
                smooth: true,
                symbol: "circle",
                symbolSize: 6,
                lineStyle: { width: 3, color: "#0072ff" },
                itemStyle: { color: "#0072ff" },
                areaStyle: { color: "rgba(0,114,255,0.10)" },
                data: [0, 0, 0, 0.3, 2.5, 5.8, 8.2, 7.6, 5.2, 2.4, 0.4, 0, 0],
            },
        ],
    };
};

// 案例通用：日收益提升柱状图（横轴不显示日期）
export const dailyProfitOption = ({ days, peak, seed, note }) => {
    const rand = seededRandom(seed);
    const data = Array.from({ length: days }, (_, i) =>
        i === Math.floor(days * 0.6)
            ? peak
            : Math.round((0.25 + rand() * 0.65) * peak * 10) / 10
    );
    return {
        tooltip,
        grid: { left: 50, right: 20, top: 40, bottom: 40 },
        xAxis: {
            type: "category",
            data: data.map((_, i) => i + 1),
            axisLabel: { show: false },
            axisTick: { show: false },
            axisLine: BASE_AXIS.axisLine,
            name: note,
            nameLocation: "middle",
            nameGap: 25,
            nameTextStyle: { color: "#8a9bb0", fontSize: 11 },
        },
        yAxis: { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        series: [
            {
                type: "bar",
                data,
                barMaxWidth: 10,
                itemStyle: {
                    borderRadius: [3, 3, 0, 0],
                    color: {
                        type: "linear",
                        x: 0, y: 0, x2: 0, y2: 1,
                        colorStops: [
                            { offset: 0, color: "#00c6ff" },
                            { offset: 1, color: "#0072ff" },
                        ],
                    },
                },
            },
        ],
    };
};

// 十四村：柱=收益提升，橙折线=整日平均节点电价，5 个典型日
export const typicalDaysOption = () => ({
    tooltip,
    grid: { left: 50, right: 55, top: 40, bottom: 30 },
    legend: {
        data: ["收益提升（元）", "整日平均节点电价（元/kWh）"],
        top: 0,
        textStyle: { color: "#2d4a74" },
    },
    xAxis: {
        type: "category",
        data: ["典型日1", "典型日2", "典型日3", "典型日4", "典型日5"],
        ...BASE_AXIS,
    },
    yAxis: [
        { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        {
            type: "value",
            name: "元/kWh",
            min: 0,
            max: 1.5,
            splitLine: { show: false },
            axisLine: BASE_AXIS.axisLine,
            axisLabel: BASE_AXIS.axisLabel,
        },
    ],
    series: [
        {
            name: "收益提升（元）",
            type: "bar",
            data: [320.5, 486.2, 612.8, 418.6, 265.4],
            barMaxWidth: 36,
            itemStyle: {
                borderRadius: [6, 6, 0, 0],
                color: {
                    type: "linear",
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: "#00c6ff" },
                        { offset: 1, color: "#0072ff" },
                    ],
                },
            },
        },
        {
            name: "整日平均节点电价（元/kWh）",
            type: "line",
            yAxisIndex: 1,
            smooth: true,
            data: [0.62, 0.95, 1.21, 0.88, 0.55],
            lineStyle: { width: 3, color: "#f97316" },
            itemStyle: { color: "#f97316" },
            symbolSize: 8,
        },
    ],
});

// 翠叶：8 天柱 + 早间价差折线
export const cuiyeOption = () => ({
    tooltip,
    grid: { left: 50, right: 55, top: 40, bottom: 30 },
    legend: {
        data: ["收益提升（元）", "0-8点价差（元/kWh）"],
        top: 0,
        textStyle: { color: "#2d4a74" },
    },
    xAxis: {
        type: "category",
        data: ["08-01", "08-02", "08-03", "08-04", "08-05", "08-06", "08-07", "08-08"],
        ...BASE_AXIS,
    },
    yAxis: [
        { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        {
            type: "value",
            name: "元/kWh",
            min: 0,
            splitLine: { show: false },
            axisLine: BASE_AXIS.axisLine,
            axisLabel: BASE_AXIS.axisLabel,
        },
    ],
    series: [
        {
            name: "收益提升（元）",
            type: "bar",
            data: [685.2, 723.5, 812.4, 698.1, 905.6, 1077.2, 764.3, 838.9],
            barMaxWidth: 28,
            itemStyle: {
                borderRadius: [6, 6, 0, 0],
                color: {
                    type: "linear",
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: "#00c6ff" },
                        { offset: 1, color: "#0072ff" },
                    ],
                },
            },
        },
        {
            name: "0-8点价差（元/kWh）",
            type: "line",
            yAxisIndex: 1,
            smooth: true,
            data: [0.52, 0.55, 0.61, 0.54, 0.68, 0.74, 0.58, 0.63],
            lineStyle: { width: 3, color: "#f97316" },
            itemStyle: { color: "#f97316" },
            symbolSize: 8,
        },
    ],
});
