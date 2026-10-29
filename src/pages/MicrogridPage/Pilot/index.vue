<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 1. 大标题 + 试点说明 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title hero-title">
                        渠道试点 7 步 <span class="gradient-text">SOP 闭环</span>
                    </h2>
                    <p class="mg-subtitle">从筛选条件、收益仿真到跑通对账与批量复制</p>
                    <blockquote class="pilot-quote">
                        试点不是重工程，而是以"严格筛选 + 数字收益仿真"为低风险门槛，通过 7 步 SOP 实测月报打消投资商顾虑、实现 B2B2B 批发放大的标准化闭环。
                    </blockquote>
                </div>
            </section>

            <!-- 2. 核心模块 A：园区筛选条件 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">核心模块 A · <span class="gradient-text">园区筛选条件与门槛</span></h2>
                    <div class="filter-cards">
                        <div class="filter-card pass-card">
                            <h3 class="filter-title">
                                <i class="bi bi-check-circle-fill"></i> 核心指标
                            </h3>
                            <ul class="filter-list">
                                <li v-for="item in coreMetrics" :key="item">
                                    <i class="bi bi-check2"></i>{{ item }}
                                </li>
                            </ul>
                        </div>
                        <div class="filter-card reject-card">
                            <h3 class="filter-title">
                                <i class="bi bi-exclamation-triangle-fill"></i> 剔除红线
                            </h3>
                            <ul class="filter-list">
                                <li v-for="item in redLines" :key="item">
                                    <i class="bi bi-x-lg"></i>{{ item }}
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 3. 核心模块 B：双铁律 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">核心模块 B · <span class="gradient-text">收益仿真与对账双铁律</span></h2>
                    <div class="rule-cards">
                        <div class="rule-card" v-for="r in rules" :key="r.num">
                            <div class="rule-num">{{ r.num }}</div>
                            <h3 class="rule-title">{{ r.title }}</h3>
                            <p class="rule-desc">{{ r.desc }}</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 4. 试点 7 步流程 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">试点 <span class="gradient-text">7 步流程</span></h2>
                    <p class="mg-subtitle">STEP01 → STEP07 箭头依次衔接</p>
                    <div class="sop-scroll">
                        <div class="sop-row">
                            <template v-for="(s, i) in sopSteps" :key="s.title">
                                <div class="sop-card" :class="{ 'sop-core': s.core }">
                                    <span class="core-badge" v-if="s.core">核心</span>
                                    <div class="sop-num">STEP 0{{ i + 1 }}</div>
                                    <h3 class="sop-title">{{ s.title }}</h3>
                                    <p class="sop-desc">{{ s.desc }}</p>
                                </div>
                                <div class="sop-arrow" v-if="i < sopSteps.length - 1">
                                    <i class="bi bi-arrow-right"></i>
                                </div>
                            </template>
                        </div>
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

gsap.registerPlugin(ScrollTrigger);

const coreMetrics = [
    "光储配置比适宜",
    "关口、光、储三表计量齐全",
    "分时电价差、需量痛点显著",
    "产权与资产权属清晰",
];

const redLines = [
    "坚决剔除无控制权概念园",
    "坚决剔除 <100kW 超小散户",
];

const rules = [
    {
        num: "01",
        title: "仿真先行",
        desc: "未通过历史数据仿真计算出净增收益的项目不进场",
    },
    {
        num: "02",
        title: "月报定音",
        desc: "首站实测 M&V 增益月报是打破信任壁垒、实现渠道批发放大的唯一凭证",
    },
];

const sopSteps = [
    {
        title: "园区筛选与门槛校验",
        desc: "依据筛选条件校验资产池，剔除低效与产权混淆项目。",
    },
    {
        title: "历史数据调取与校验",
        desc: "调取分钟级关口表计历史数据与月度电费明细账单。",
    },
    {
        title: "数字收益仿真与可行性评估",
        desc: "进场前先用历史数据进行策略数字仿真，对比单机固定定时策略与派诺动态调度收益，提前出具可量化的增益预测报告。",
        core: true,
    },
    {
        title: "极简接入与现场部署",
        desc: "现场交付下沉给渠道电工，完成 PCC 关口表及光储三表数据接入，无重度土建。",
    },
    {
        title: "L2 控制核上线与策略下发",
        desc: "配置独立边缘控制器，远程下发全时域 96 点动态调度算法，死守关口秒级防逆流与压需量安全红线。",
    },
    {
        title: "月度 M&V 收益归因与对账",
        desc: "建立「光/储/关口」三表对账基线，自动生成月度可审计增益账单，明确各方收益归因、签字分钱。",
    },
    {
        title: "样板转正与批量复制",
        desc: "出具实测月报打破投资商顾虑，实现「第二站无缝复用」，顺畅切入渠道该投资商的整包资产池。",
    },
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

.hero-title {
    font-size: 2.8rem;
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

/* ===== 1. 试点说明 ===== */
.pilot-quote {
    margin: 0 auto;
    max-width: 900px;
    padding: 24px 32px;
    border-left: 3px solid transparent;
    border-image: linear-gradient(180deg, #00c6ff, #0072ff) 1;
    background: rgba(255, 255, 255, 0.6);
    border-radius: 0 16px 16px 0;
    font-style: italic;
    color: #2d4a74;
    font-size: 1.05rem;
    line-height: 1.8;
    text-align: center;
}

/* ===== 2. 筛选条件 ===== */
.filter-cards {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 25px;
    max-width: 1000px;
    margin: 0 auto;
}

.filter-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 36px 32px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.filter-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.filter-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 20px;
    display: flex;
    align-items: center;
    gap: 10px;
}

.pass-card .filter-title i {
    background: linear-gradient(135deg, #34d399, #0072ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    font-size: 1.4rem;
}

.reject-card .filter-title i {
    color: #f97316;
    font-size: 1.4rem;
}

.filter-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.filter-list li {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #2d4a74;
    font-size: 0.98rem;
    line-height: 1.6;
}

.pass-card .filter-list i {
    color: #10b981;
    font-weight: 700;
}

.reject-card .filter-list i {
    color: #f97316;
    font-weight: 700;
}

/* ===== 3. 双铁律 ===== */
.rule-cards {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 25px;
    max-width: 1000px;
    margin: 0 auto;
}

.rule-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 38px 32px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.rule-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.rule-num {
    font-size: 2.4rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 12px;
}

.rule-title {
    font-size: 1.25rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 12px;
}

.rule-desc {
    font-size: 0.95rem;
    line-height: 1.8;
    color: #2d4a74;
    margin: 0;
}

/* ===== 4. 7 步流程 ===== */
.sop-scroll {
    overflow-x: auto;
    padding-bottom: 16px;
}

.sop-row {
    display: flex;
    align-items: stretch;
    gap: 14px;
    min-width: min-content;
}

.sop-card {
    position: relative;
    width: 240px;
    flex-shrink: 0;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 20px;
    padding: 28px 22px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.3s;
}

.sop-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 25px 45px -15px rgba(0, 100, 200, 0.35);
}

.sop-core {
    background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
    border: none;
    box-shadow: 0 20px 40px -10px rgba(0, 114, 255, 0.55);
}

.sop-core .sop-num,
.sop-core .sop-title,
.sop-core .sop-desc {
    color: #ffffff;
    -webkit-text-fill-color: #ffffff;
    background: none;
}

.core-badge {
    position: absolute;
    top: -12px;
    right: 16px;
    background: linear-gradient(135deg, #fbbf24, #f59e0b);
    color: #fff;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 4px 14px;
    border-radius: 20px;
    box-shadow: 0 8px 16px -6px rgba(245, 158, 11, 0.6);
}

.sop-num {
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 1px;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
}

.sop-title {
    font-size: 1.02rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 10px;
    line-height: 1.5;
}

.sop-desc {
    font-size: 0.85rem;
    line-height: 1.7;
    color: #2d4a74;
    margin: 0;
}

.sop-arrow {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    font-size: 1.5rem;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

/* ===== 响应式 ===== */
@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.8rem; }
    .hero-title { font-size: 2rem; }
    .filter-cards,
    .rule-cards { grid-template-columns: 1fr; }
    .sop-row { flex-direction: column; min-width: 0; }
    .sop-card { width: 100%; }
    .sop-arrow { transform: rotate(90deg); justify-content: center; }
}
</style>
