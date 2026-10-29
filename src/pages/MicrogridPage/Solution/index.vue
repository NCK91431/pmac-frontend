<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 1. 价值背景 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">价值错配之 <span class="gradient-text">1度电≠1度电</span></h2>
                    <p class="mg-subtitle">典型负荷与光伏出力的时空错位，决定了每一度电的价值并不相同</p>

                    <div class="chart-card">
                        <div ref="loadPvChart" style="height: 380px"></div>
                    </div>

                    <blockquote class="quote-block">
                        "只看年发电小时"越来越难完整评价项目，未来需要同时看 15 分钟级负荷、光伏出力和市场价格曲线。
                    </blockquote>

                    <div class="dimension-cards">
                        <div class="dimension-card" v-for="d in dimensions" :key="d.num">
                            <div class="dim-num">{{ d.num }}</div>
                            <h3 class="dim-title">{{ d.title }}</h3>
                            <p class="dim-lead">{{ d.lead }}</p>
                            <p class="dim-desc">{{ d.desc }}</p>
                        </div>
                    </div>

                    <div class="formula-block">
                        <p class="formula-text">
                            重构后的电力资产价值 = 电量价值 + 时间价值 + 调节价值 + 容量价值 + 绿色价值 + 负荷价值 + 数据价值 - 安全风险成本
                        </p>
                    </div>
                </div>
            </section>

            <!-- 2. 痛点 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">设备已经在，<span class="gradient-text">收益还在按时刻表跑</span></h2>
                    <p class="mg-subtitle">一度电中午和晚上不是一个价？园区大多数项目，光伏和储能仍然各自跑各自的钟点。</p>

                    <div class="pain-cards">
                        <div class="pain-card" v-for="p in painScenes" :key="p.title">
                            <div class="pain-icon"><i class="bi bi-exclamation-circle"></i></div>
                            <h3 class="pain-title">{{ p.title }}</h3>
                            <p class="pain-desc">{{ p.desc }}</p>
                        </div>
                    </div>

                    <div class="cause-block">
                        <h3 class="block-title"><i class="bi bi-search"></i> 根因剖析</h3>
                        <p>不是电芯问题，而是单机 EMS 只管柜子、不管全站。看不见关口约束，算不了 96 点自用、上网还是进柜。</p>
                    </div>

                    <div class="pilot-block">
                        <h3 class="block-title"><i class="bi bi-geo-alt"></i> 派诺落点</h3>
                        <p>同一天光伏、负荷、电价不变，只换储能计划；关口约束进策略，收益按账单对齐；电工级现场接入，策略远程下发。</p>
                    </div>
                </div>
            </section>

            <!-- 3. 优化调度引擎 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">核心卖点 · <span class="gradient-text">优化调度引擎</span></h2>
                    <p class="engine-slogan">
                        核心不是简单充放电，而是<span class="gradient-text">比较每度电的去向价值</span>，再动态调整能量流
                    </p>
                    <div class="engine-cards">
                        <div class="engine-card">
                            <div class="engine-icon"><i class="bi bi-cpu"></i></div>
                            <h3 class="engine-title">技术底座</h3>
                            <p class="engine-desc"><strong>MINLP 优化模型（混合整数非线性规划）</strong>，目标 = 综合收益最大化</p>
                        </div>
                        <div class="engine-card">
                            <div class="engine-icon"><i class="bi bi-arrow-repeat"></i></div>
                            <h3 class="engine-title">决策机制</h3>
                            <p class="engine-desc"><strong>每15分钟</strong>比较"光伏自用内部价 vs 实时节点电价"，当<strong>节点电价 &gt; 光伏自用价值</strong>时，动态重排能量去向</p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 4. 三大调度模式 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">三大<span class="gradient-text">调度模式</span></h2>
                    <p class="mg-subtitle">递进升级，收益逐级叠加</p>
                    <div class="mode-row">
                        <template v-for="(m, i) in modes" :key="m.title">
                            <div class="mode-card">
                                <div class="mode-num">0{{ i + 1 }}</div>
                                <h3 class="mode-title">{{ m.title }}</h3>
                                <div class="mode-row-item">
                                    <span class="mode-label">逻辑</span>
                                    <span class="mode-text">{{ m.logic }}</span>
                                </div>
                                <div class="mode-row-item">
                                    <span class="mode-label">收益来源</span>
                                    <span class="mode-text">{{ m.profit }}</span>
                                </div>
                            </div>
                            <div class="mode-arrow" v-if="i < modes.length - 1">
                                <i class="bi bi-arrow-right"></i>
                            </div>
                        </template>
                    </div>
                </div>
            </section>

            <!-- 5. 关键指标仪表盘 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">关键指标<span class="gradient-text">仪表盘</span></h2>
                    <p class="mg-subtitle">示例数据展示</p>
                    <div class="metric-cards">
                        <div class="stat-card" v-for="m in metrics" :key="m.label">
                            <div class="stat-value">{{ m.value }}</div>
                            <div class="stat-label">{{ m.label }}</div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 6. 三步演示 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">"储能如何创造收益"<span class="gradient-text">三步演示</span></h2>
                    <p class="mg-subtitle">从能量重排到收益形成的完整链路</p>
                    <div class="step-row">
                        <template v-for="(s, i) in demoSteps" :key="s.title">
                            <div class="step-card">
                                <div class="step-num">{{ i + 1 }}</div>
                                <h3 class="step-title">{{ s.title }}</h3>
                                <p class="step-desc">{{ s.desc }}</p>
                            </div>
                            <div class="step-arrow" v-if="i < demoSteps.length - 1">
                                <i class="bi bi-arrow-right"></i>
                            </div>
                        </template>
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
import { useEChart } from "../components/useEChart";
import { loadVsPvOption } from "../components/chartOptions";

gsap.registerPlugin(ScrollTrigger);

const loadPvChart = useEChart(loadVsPvOption);

const dimensions = [
    {
        num: "01",
        title: "时间维度 · 峰谷价差",
        lead: "中午 12 点的电 ≠ 晚上 7 点的电。",
        desc: "用电高峰时段的电力因供需紧张而价值更高，时间成为决定电力价值的核心变量。",
    },
    {
        num: "02",
        title: "空间维度 · 区位稀缺",
        lead: "拥堵的电 ≠ 富余区的电。",
        desc: "输电通道的阻塞和区域供需的差异，使得不同地理位置的电力具备不同的稀缺价值。",
    },
    {
        num: "03",
        title: "调节维度 · 灵活溢价",
        lead: "不可控出力 ≠ 可调负荷。",
        desc: "具备快速响应和双向调节能力的电力资产，在保障电网安全稳定运行中获得额外溢价。",
    },
];

const painScenes = [
    {
        title: "可研还是两充两放",
        desc: "柜子按固定峰谷盲跑；价差收窄与午间变谷后，该充时满柜、该放时不敢动。",
    },
    {
        title: "光和储在现场互掐",
        desc: "不上网园，储能一放防逆流掐光伏；上网园，怕关口考核一发光伏即禁放，百万柜子变摆件。",
    },
    {
        title: "有价差也不会选路",
        desc: "自用走内部价、上网走节点价；高价窗口光伏被负荷吃掉，低价窗口扔往外送，时刻表看不见分叉。",
    },
];

const modes = [
    {
        title: "光储联动",
        logic: "动态平衡光伏消纳/上网与储能峰谷套利",
        profit: "提升整体收益",
    },
    {
        title: "光储联动 + 需量管控",
        logic: "削减需量，降低基本电费",
        profit: "进一步降本",
    },
    {
        title: "光储联动 + 需量管控 + 售储联动",
        logic: "融合售电主体利益，降低批发购电成本",
        profit: "平抑波动风险",
    },
];

const metrics = [
    { value: "98.2%", label: "光伏消纳率" },
    { value: "100%", label: "需量达标率" },
    { value: "2,156 元", label: "购电成本" },
    { value: "2,985 元", label: "售电收益" },
    { value: "8,765 元", label: "综合收益" },
    { value: "3.2 年", label: "投资回报周期" },
];

const demoSteps = [
    {
        title: "优化前",
        desc: "高节点电价时段：储能未承担负荷、光伏20%上网，损失上网收益",
    },
    {
        title: "节点电价走高时",
        desc: "重排能量去向，让光伏电卖到更高价值、储能替代供负荷",
    },
    {
        title: "收益形成",
        desc: "储能低价充电、高价时段放电替代负荷 → 创造价差收益 + 光伏高价值上网收益，投资方案获得回报",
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

/* ===== 1. 价值背景 ===== */
.chart-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 30px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    margin-bottom: 32px;
}

.quote-block {
    margin: 0 auto 48px;
    max-width: 900px;
    padding: 20px 28px;
    border-left: 3px solid transparent;
    border-image: linear-gradient(180deg, #00c6ff, #0072ff) 1;
    background: rgba(255, 255, 255, 0.6);
    border-radius: 0 16px 16px 0;
    font-style: italic;
    color: #2d4a74;
    font-size: 1.05rem;
    line-height: 1.8;
}

.dimension-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 25px;
    margin-bottom: 48px;
}

.dimension-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 34px 28px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.dimension-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.dim-num {
    font-size: 2.4rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 12px;
}

.dim-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 12px;
}

.dim-lead {
    font-weight: 600;
    color: #0072ff;
    font-size: 0.95rem;
    margin-bottom: 10px;
}

.dim-desc {
    font-size: 0.92rem;
    line-height: 1.7;
    color: #2d4a74;
}

.formula-block {
    background: linear-gradient(135deg, #13294b, #1f3a5f);
    border-radius: 25px;
    padding: 44px 40px;
    text-align: center;
    box-shadow: 0 25px 50px -15px rgba(19, 41, 75, 0.5);
}

.formula-text {
    color: #ffffff;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.9;
    margin: 0;
}

/* ===== 2. 痛点 ===== */
.pain-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 25px;
    margin-bottom: 40px;
}

.pain-card {
    position: relative;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 44px 28px 32px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
    overflow: hidden;
}

.pain-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, #fb923c, #f97316);
}

.pain-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.pain-icon {
    font-size: 2rem;
    color: #f97316;
    margin-bottom: 16px;
}

.pain-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 12px;
}

.pain-desc {
    font-size: 0.92rem;
    line-height: 1.7;
    color: #2d4a74;
}

.cause-block,
.pilot-block {
    border-radius: 20px;
    padding: 26px 30px;
    margin-bottom: 20px;
}

.cause-block {
    background: #fff7ed;
    border-left: 4px solid #f97316;
}

.pilot-block {
    background: #eff6ff;
    border-left: 4px solid #0072ff;
}

.block-title {
    font-size: 1.05rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    gap: 10px;
}

.cause-block .block-title i { color: #f97316; }
.pilot-block .block-title i { color: #0072ff; }

.cause-block p,
.pilot-block p {
    margin: 0;
    font-size: 0.98rem;
    line-height: 1.8;
    color: #2d4a74;
}

/* ===== 3. 优化调度引擎 ===== */
.engine-slogan {
    text-align: center;
    font-size: 1.5rem;
    font-weight: 700;
    color: #13294b;
    max-width: 900px;
    margin: 0 auto 48px;
    line-height: 1.7;
}

.engine-cards {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 25px;
    max-width: 1000px;
    margin: 0 auto;
}

.engine-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 38px 32px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.engine-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.engine-icon {
    width: 60px;
    height: 60px;
    border-radius: 18px;
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    color: white;
    margin-bottom: 20px;
    box-shadow: 0 15px 25px -8px rgba(0, 114, 255, 0.5);
}

.engine-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 12px;
}

.engine-desc {
    font-size: 0.95rem;
    line-height: 1.8;
    color: #2d4a74;
}

.engine-desc strong {
    color: #0072ff;
}

/* ===== 4. 三大调度模式 ===== */
.mode-row {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: 20px;
}

.mode-card {
    flex: 1;
    max-width: 420px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 36px 28px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.mode-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.mode-num {
    font-size: 2rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
}

.mode-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 20px;
    line-height: 1.5;
}

.mode-row-item {
    display: flex;
    gap: 12px;
    padding: 12px 0;
    border-top: 1px dashed rgba(0, 114, 255, 0.15);
}

.mode-label {
    flex-shrink: 0;
    font-size: 0.82rem;
    font-weight: 700;
    color: #0072ff;
    background: rgba(0, 114, 255, 0.08);
    border-radius: 8px;
    padding: 3px 10px;
    height: fit-content;
}

.mode-text {
    font-size: 0.92rem;
    line-height: 1.6;
    color: #2d4a74;
}

.mode-arrow {
    display: flex;
    align-items: center;
    font-size: 1.8rem;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

/* ===== 5. 指标仪表盘 ===== */
.metric-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 25px;
}

.stat-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 32px 20px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    text-align: center;
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.stat-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.stat-value {
    font-size: 2.2rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
}

.stat-label {
    color: #2d4a74;
    font-weight: 600;
    font-size: 0.95rem;
}

/* ===== 6. 三步演示 ===== */
.step-row {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: 20px;
}

.step-card {
    flex: 1;
    max-width: 420px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 36px 28px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
    position: relative;
}

.step-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.step-num {
    width: 44px;
    height: 44px;
    border-radius: 14px;
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    color: #fff;
    font-weight: 800;
    font-size: 1.2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 18px;
    box-shadow: 0 10px 20px -8px rgba(0, 114, 255, 0.6);
}

.step-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 12px;
}

.step-desc {
    font-size: 0.92rem;
    line-height: 1.7;
    color: #2d4a74;
}

.step-arrow {
    display: flex;
    align-items: center;
    font-size: 1.8rem;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
    .dimension-cards,
    .pain-cards,
    .metric-cards { grid-template-columns: repeat(2, 1fr); }
    .mode-row,
    .step-row { flex-direction: column; align-items: center; }
    .mode-arrow,
    .step-arrow { transform: rotate(90deg); }
    .mode-card,
    .step-card { max-width: 100%; width: 100%; }
}

@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.8rem; }
    .dimension-cards,
    .pain-cards,
    .engine-cards,
    .metric-cards { grid-template-columns: 1fr; }
    .engine-slogan { font-size: 1.2rem; }
    .formula-block { padding: 30px 22px; }
    .formula-text { font-size: 0.95rem; }
}
</style>
