<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 页头 -->
            <section class="cases-hero">
                <h1 class="hero-title">客户案例<span class="gradient-text">与成果</span></h1>
                <p class="hero-subtitle">项目痛点 → 方案配置 → 量化收益，用真实数据说话</p>
            </section>

            <!-- 4 个详案 -->
            <CaseSection
                v-for="(c, i) in cases"
                :key="c.title"
                v-bind="c"
                :alt="i % 2 === 0"
            />

            <!-- 马来西亚工厂 -->
            <section class="mg-section" :class="{ 'section-alt': cases.length % 2 === 0 }">
                <div class="mg-container">
                    <h2 class="mg-title">马来西亚工厂<span class="gradient-text">（海外实践）</span></h2>
                    <p class="mg-subtitle">2,179kWp光伏 + 1,160kWh/500kW储能（8月13日实际运行数据）</p>
                    <div class="my-stats">
                        <div class="my-stat" v-for="s in malaysiaStats" :key="s.label">
                            <div class="box-value">
                                {{ s.value }}<span class="box-unit" v-if="s.unit">{{ s.unit }}</span>
                            </div>
                            <div class="box-label">{{ s.label }}</div>
                            <div class="box-sub" v-if="s.sub">{{ s.sub }}</div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 案例汇总表 -->
            <section class="mg-section" :class="{ 'section-alt': cases.length % 2 !== 0 }">
                <div class="mg-container">
                    <h2 class="mg-title">案例<span class="gradient-text">汇总</span></h2>
                    <p class="mg-subtitle">5 个落地项目核心指标一览</p>
                    <div class="table-card">
                        <table class="summary-table">
                            <thead>
                                <tr>
                                    <th>项目</th>
                                    <th>光伏</th>
                                    <th>储能</th>
                                    <th>核心收益</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in summaryRows" :key="row.project">
                                    <td class="project-cell">{{ row.project }}</td>
                                    <td>{{ row.pv }}</td>
                                    <td>{{ row.storage }}</td>
                                    <td class="profit-cell">{{ row.profit }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <SiteFooter />
        </div>
    </div>
</template>

<script setup>
import { onMounted } from "vue";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import MicrogridNav from "../components/MicrogridNav.vue";
import SiteFooter from "../components/SiteFooter.vue";
import CaseSection from "./CaseSection.vue";
import { mgImg } from "../components/assets";
import {
    dailyProfitOption,
    typicalDaysOption,
    cuiyeOption,
} from "../components/chartOptions";

gsap.registerPlugin(ScrollTrigger);

const cases = [
    {
        title: "优胜产业园（弃光治理）",
        subtitle: "150kWp光伏 + 储能，余电不上网 + 防逆流监测",
        metrics: [
            { label: "光伏装机容量", value: "150kWp" },
            { label: "并网情况", value: "余电不上网，配备防逆流监测" },
            { label: "储能装机容量", value: "150kW/313kWh" },
            { label: "变压器容量", value: "160kVA" },
        ],
        parkImage: mgImg("aerial view of modern industrial park with rooftop solar panels, blue sky"),
        painTitle: "运行模式冲突，弃光现象严重",
        painPoints: [
            { label: "核心问题", text: "光伏弃光严重，储能套利也受影响" },
            { label: "核心原因", text: "光伏与储能无协调，防逆流与充放电策略打架" },
            { label: "严重后果", text: "光照良好时无法发电，清洁电力资源大量浪费" },
        ],
        painImages: [
            {
                img: mgImg("solar panel curtailment concept, inverter limiting power generation at noon, industrial park", "landscape_4_3"),
                caption: "光伏限发弃光",
            },
            {
                img: mgImg("solar panels operating at full power under bright sunshine, rooftop photovoltaics, industrial park", "landscape_4_3"),
                caption: "光伏正常发电",
            },
        ],
        resultTitle: "项目收益提升成果",
        resultText: "相较定时充放模式，算法调度在全时段负荷与光伏出力约束下动态安排储能动作，持续降低站点用电费用并提升光伏就地消纳。",
        chartOption: () =>
            dailyProfitOption({
                days: 69,
                peak: 308.3,
                seed: 20260722,
                note: "统计周期 2 个月，2026-07-22 至 09-30",
            }),
        chartNote: "统计 69 天，收益全部为正；最高收益日达 308.3 元！",
        tip: "收益口径：以定时充放模式为对比基准，收益来自算法调度后站点用电费用下降。",
        statBoxes: [
            { value: "0.661", unit: "元/(kWh·天)", label: "度电收益提升" },
            { value: "15.65%", label: "用电费用降幅", sub: "定时 91,201.1 元 → 算法 76,924.2 元" },
            { value: "14,897.5", unit: "kW", label: "光伏消纳提升", sub: "最高收益日 8 月 6 日 308.3 元" },
            { value: "231,350", unit: "元", label: "1MWh 储能年收益提升" },
        ],
    },
    {
        title: "引球工业园（光储协同）",
        subtitle: "969kWp光伏 + 250/522kWh储能，900kVA变压器，部分余电上网",
        metrics: [
            { label: "光伏装机容量", value: "969kWp" },
            { label: "并网情况", value: "部分余电上网，有最大上网功率限制" },
            { label: "储能装机容量", value: "250/522kWh" },
            { label: "变压器容量", value: "900kVA" },
        ],
        parkImage: mgImg("aerial view of large industrial park factory buildings with rooftop solar panels, clear sky"),
        painTitle: "缺乏预测调度能力，无法实现光储协同",
        painPoints: [
            { label: "核心问题", text: "光伏超发时，储能已经谷电满充，不能实现光伏最大化消纳" },
            { label: "核心原因", text: "缺乏预测调度规划能力，储能定时充放策略粗暴" },
            { label: "严重后果", text: "光照良好时储能无力消纳，上网电价低损失收益" },
        ],
        painImages: [
            {
                img: mgImg("battery energy storage cabinet fully charged at dawn, solar surplus power flowing to grid, energy monitoring screen", "landscape_4_3"),
                caption: "凌晨储能满充，光伏超发只能上网",
            },
            {
                img: mgImg("battery energy storage system discharging at noon absorbing solar surplus, smart energy management, industrial park", "landscape_4_3"),
                caption: "储能预留 80% 容量，午间基本消纳光伏超发",
            },
        ],
        resultTitle: "项目收益提升成果",
        resultText: "相较定时充放模式，算法模式在降低用电费用的同时压降光伏上网电量，把储能从固定时刻表升级为面向收益的动态调度。",
        chartOption: () =>
            dailyProfitOption({
                days: 66,
                peak: 595.1,
                seed: 20260717,
                note: "统计周期 2 个月，2026-07-17 至 09-30",
            }),
        chartNote: "统计 66 天，收益全部为正；最高收益日达 595.1 元！",
        tip: "收益口径：以定时充放模式为对比基准，光伏上网电量按 0.453 元/kWh 计价。",
        statBoxes: [
            { value: "0.426", unit: "元/(kWh·天)", label: "度电收益提升", sub: "66 天提升约 1.5 万元！" },
            { value: "6.35%", label: "用电费用降幅", sub: "定时 231,268.9 元 → 算法 216,586 元" },
            { value: "23,829.4", unit: "kWh", label: "光伏消纳提升", sub: "最高收益日 8 月 9 日 595.1 元" },
            { value: "149,100", unit: "元", label: "1MWh 储能年收益提升" },
        ],
    },
    {
        title: "十四村产业园（收益最大化）",
        subtitle: "2400kWp光伏 + 125/261kWh储能，2400kVA变压器，按节点电价交易",
        metrics: [
            { label: "光伏装机容量", value: "2400kWp" },
            { label: "并网情况", value: "余电上网，按节点电价交易" },
            { label: "储能装机容量", value: "125/261kWh" },
            { label: "变压器容量", value: "2400kVA" },
        ],
        parkImage: mgImg("aerial view of sprawling industrial park with extensive rooftop solar panel arrays, sunny day"),
        painTitle: "缺乏预测调度能力，无法实现收益最大化",
        painPoints: [
            { label: "核心问题", text: "缺乏预测支撑，无法实现高节点电价尽量上网、低价尽力消纳" },
            { label: "核心原因", text: "缺乏预测规划能力，光伏上网时储能放电被压制，导致套利损失" },
            { label: "严重后果", text: "光伏、储能缺乏动态协同度，经济利益受损" },
        ],
        painImages: [
            {
                img: mgImg("high electricity price period energy storage idle not discharging, missed revenue concept, control room screen", "landscape_4_3"),
                caption: "高节点电价，储能未能放电承担负荷，损失经济利益",
            },
            {
                img: mgImg("high electricity price period energy storage discharging to load while solar exports to grid, optimized energy flow visualization", "landscape_4_3"),
                caption: "高节点电价，储能放电承担负荷，光伏尽量上网利益最大化",
            },
        ],
        resultTitle: "十四村项目典型日收益表现",
        resultText: "选取 5 个典型收益日，全部实现正向增益，展示算法在不同节点电价环境下的收益捕捉能力。",
        chartOption: () => typicalDaysOption(),
        tip: "关系观察：高节点电价场景的收益提升更明显；低价场景仍通过优化能量路径保持正增益。",
        statBoxes: [
            { value: "0.496", unit: "元/(kWh·天)", label: "度电收益提升" },
            { value: "106.2%", label: "电能流向优化收益提升", sub: "5 个典型日合计" },
            { value: "173,600", unit: "元", label: "1MWh 储能年收益提升" },
        ],
    },
    {
        title: "翠叶产业园（带售电/现货）",
        subtitle: "1455kWp光伏 + 1150/2330kWh储能，4000kVA变压器，余电上网",
        metrics: [
            { label: "光伏装机容量", value: "1455kWp" },
            { label: "并网情况", value: "余电上网" },
            { label: "储能装机容量", value: "1150/2330kWh" },
            { label: "变压器容量", value: "4000kVA" },
        ],
        parkImage: mgImg("aerial view of green modern industrial park with solar carport and rooftop photovoltaics, blue sky"),
        painTitle: "储能定时充放，造成现货市场损失",
        painPoints: [
            { label: "核心问题", text: "储能固定充放，无法兼顾售电侧收益" },
            { label: "核心原因", text: "缺乏预测调度规划能力，只能执行定时充放策略" },
            { label: "严重后果", text: "增加了售电公司购电成本" },
        ],
        painImages: [
            {
                img: mgImg("battery storage charging at dawn during high settlement price, electricity price chart warning, energy trading screen", "landscape_4_3"),
                caption: "凌晨定时充放高价充电",
            },
            {
                img: mgImg("AI forecast of settlement price trend charging battery at low price window, energy trading dashboard", "landscape_4_3"),
                caption: "预测结算电价趋势，低价充电",
            },
        ],
        resultTitle: "批零联动现货收益提升成果",
        resultText: "相较售电侧定时充放模式，批零联动算法根据电价、光伏与负荷变化动态安排储能充放电，在连续统计周期内实现收益改善。",
        chartOption: () => cuiyeOption(),
        tip: "收益口径：以售电侧定时充放为基准，金额看收益提升额。",
        statBoxes: [
            { value: "0.146", unit: "元/(kWh·天)", label: "度电收益提升" },
            { value: "28.5%", label: "整体改善比例", sub: "累计口径；逐日平均提升 30.57%" },
            { value: "1,077.2", unit: "元", label: "最佳单日收益", sub: "提升比例 52%" },
            { value: "50,750", unit: "元", label: "1MWh 储能年收益提升" },
        ],
    },
];

const malaysiaStats = [
    {
        value: "466.1",
        unit: "kW",
        label: "市电需量减少",
        sub: "原始负荷峰值 1237.8kW → 接入后 771.7kW",
    },
    {
        value: "18,644",
        unit: "林吉特 ≈ 28,525 元",
        label: "预估月度需量电费削减收益",
    },
    { value: "7.07", unit: "MWh", label: "当日光伏发电量" },
    { value: "0.893", unit: "MWh", label: "储能全天放电" },
];

const summaryRows = [
    { project: "优胜产业园", pv: "150kWp", storage: "配储", profit: "1MWh年收益+23.1万" },
    { project: "引球工业园", pv: "969kWp", storage: "522kWh", profit: "1MWh年收益+14.9万" },
    { project: "十四村产业园", pv: "2400kWp", storage: "261kWh", profit: "1MWh年收益+17.4万" },
    { project: "翠叶产业园", pv: "1455kWp", storage: "2330kWh", profit: "整体改善28.5%" },
    { project: "马来西亚工厂", pv: "2179kWp", storage: "1160kWh", profit: "月省电费2.85万元" },
];

onMounted(() => {
    gsap.utils.toArray(".mg-section").forEach((el) => {
        gsap.from(el, {
            scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none reverse",
            },
            y: 50,
            opacity: 0,
            duration: 0.9,
        });
    });
});
</script>

<style scoped>
.microgrid-page {
    position: relative;
    overflow-x: hidden;
    background: #ffffff;
    color: #1e293b;
    min-height: 100vh;
}

.page-container {
    position: relative;
    z-index: 10;
    padding-top: 64px;
}

/* ===== 通用 ===== */
.mg-section {
    padding: 90px 40px;
    position: relative;
}

.section-alt {
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.mg-container {
    max-width: 1400px;
    margin: 0 auto;
}

.mg-title {
    font-size: 2.4rem;
    font-weight: 800;
    color: #13294b;
    text-align: center;
    margin-bottom: 16px;
}

.gradient-text {
    background: linear-gradient(120deg, #0072ff, #00c6ff, #667eea);
    background-size: 200% auto;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    animation: gradientShift 4s ease infinite;
}

@keyframes gradientShift {
    0% { background-position: 0% center; }
    50% { background-position: 100% center; }
    100% { background-position: 0% center; }
}

.mg-subtitle {
    text-align: center;
    color: #5a6b8c;
    margin-bottom: 48px;
    font-size: 1.1rem;
}

/* ===== 页头 ===== */
.cases-hero {
    padding: 100px 40px 60px;
    text-align: center;
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.hero-title {
    font-size: 3rem;
    font-weight: 800;
    color: #13294b;
    margin-bottom: 18px;
}

.hero-subtitle {
    font-size: 1.15rem;
    color: #475569;
}

/* ===== 马来西亚 ===== */
.my-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 25px;
}

.my-stat {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 32px 22px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    text-align: center;
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.my-stat:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.box-value {
    font-size: 2rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
    line-height: 1.2;
}

.box-unit {
    font-size: 0.9rem;
    font-weight: 600;
    margin-left: 4px;
}

.box-label {
    color: #13294b;
    font-weight: 700;
    font-size: 0.95rem;
}

.box-sub {
    color: #8a9bb0;
    font-size: 0.82rem;
    margin-top: 8px;
    line-height: 1.6;
}

/* ===== 汇总表 ===== */
.table-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    overflow: hidden;
}

.summary-table {
    width: 100%;
    border-collapse: collapse;
}

.summary-table th {
    background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
    color: #fff;
    font-weight: 700;
    font-size: 0.98rem;
    padding: 18px 24px;
    text-align: left;
}

.summary-table td {
    padding: 16px 24px;
    color: #2d4a74;
    font-size: 0.95rem;
    border-top: 1px solid rgba(226, 232, 240, 0.8);
}

.summary-table tbody tr {
    transition: background 0.25s;
}

.summary-table tbody tr:hover {
    background: rgba(0, 114, 255, 0.05);
}

.project-cell {
    font-weight: 700;
    color: #13294b;
}

.profit-cell {
    font-weight: 700;
    color: #0072ff;
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
    .my-stats { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.8rem; }
    .hero-title { font-size: 2rem; }
    .cases-hero { padding: 70px 20px 40px; }
    .my-stats { grid-template-columns: 1fr; }
    .summary-table th,
    .summary-table td { padding: 12px 14px; font-size: 0.85rem; }
}
</style>
