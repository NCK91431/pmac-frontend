<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 1. 大标题区 -->
            <section class="hero-section">
                <div class="mg-container hero-inner">
                    <h1 class="hero-title">算法驱动的<span class="gradient-text">DER调度</span></h1>
                    <p class="hero-subtitle">AI 预测 × 优化调度 × 电力交易，让每一度电创造更高价值</p>
                    <img
                        class="hero-img"
                        :src="mgImg('abstract AI algorithm network optimizing distributed energy resources, glowing nodes and connections, blue technology style')"
                        alt="算法驱动的DER调度"
                        loading="lazy"
                    />
                </div>
            </section>

            <!-- 2. 光伏发电滚动预测 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">光伏发电<span class="gradient-text">滚动预测</span></h2>
                    <div class="forecast-layout">
                        <div class="forecast-left">
                            <img
                                class="forecast-img"
                                :src="mgImg('solar power generation forecast dashboard with 96 point prediction curve and confidence interval, blue UI analytics screen')"
                                alt="光伏发电滚动预测"
                                loading="lazy"
                            />
                            <p class="img-caption">微电网控制15分钟滚动预测</p>
                        </div>
                        <div class="forecast-right">
                            <div class="forecast-metrics">
                                <div class="mini-stat">
                                    <div class="mini-value">&gt;97%</div>
                                    <div class="mini-label">晴天准确率</div>
                                </div>
                                <div class="mini-stat">
                                    <div class="mini-value">&gt;91%</div>
                                    <div class="mini-label">多云/阴雨准确率</div>
                                </div>
                                <div class="mini-stat">
                                    <div class="mini-value">2s</div>
                                    <div class="mini-label">推理时间</div>
                                </div>
                            </div>
                            <div class="feature-bar">
                                <i class="bi bi-check-circle-fill"></i>
                                核心特性：同步输出 <strong>96点预测曲线</strong> 及对应置信区间
                            </div>
                        </div>
                    </div>
                    <div class="honor-card">
                        <div class="honor-icon"><i class="bi bi-award"></i></div>
                        <p class="honor-text">荣获2024年第二届工信部能源电子产业创新大赛·关键信息技术赛道（创新应用）<strong>优秀奖</strong></p>
                    </div>
                </div>
            </section>

            <!-- 3. 负荷预测 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">负荷<span class="gradient-text">预测</span></h2>
                    <p class="mg-subtitle">15分钟/逐小时滚动负荷预测</p>
                    <div class="load-cards">
                        <div class="load-card" v-for="c in loadCards" :key="c.caption">
                            <img class="load-img" :src="c.img" :alt="c.caption" loading="lazy" />
                            <p class="img-caption">{{ c.caption }}</p>
                        </div>
                    </div>
                    <div class="highlight-box">
                        <i class="bi bi-star-fill"></i>
                        算法已在多个微电网项目成功部署，并用于日前电力零售预测
                    </div>
                </div>
            </section>

            <!-- 4. 智能调度 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">智能调度 · <span class="gradient-text">最大化每度电的价值</span></h2>
                    <div class="dispatch-row">
                        <template v-for="(s, i) in dispatchSteps" :key="s.title">
                            <div class="dispatch-step">
                                <img class="dispatch-img" :src="s.img" :alt="s.title" loading="lazy" />
                                <h3 class="dispatch-title">{{ i + 1 }}. {{ s.title }}</h3>
                                <p class="dispatch-desc">{{ s.desc }}</p>
                            </div>
                            <div class="dispatch-connector" v-if="i < dispatchSteps.length - 1">=&gt;</div>
                        </template>
                    </div>
                    <div class="ems-card">
                        <img
                            class="ems-img"
                            :src="mgImg('rolling energy management system EMS dashboard with closed loop optimization cycle, blue analytics UI, technology style')"
                            alt="基于预测的滚动EMS"
                            loading="lazy"
                        />
                        <p class="img-caption">基于预测的滚动 EMS（解决方案）：连续闭环修正可吸收 5-10% 的光伏预测误差和负荷噪声</p>
                    </div>
                </div>
            </section>

            <!-- 5. 电力交易算法产品 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">电力交易<span class="gradient-text">算法产品</span></h2>
                    <p class="mg-subtitle">AI驱动 · 精准预测 · 智能决策</p>
                    <div class="trading-row">
                        <div class="trading-block" v-for="(t, i) in tradingProducts" :key="t.title">
                            <div class="trading-num">0{{ i + 1 }}</div>
                            <h3 class="trading-title">{{ t.title }}</h3>
                            <p class="trading-desc">{{ t.desc }}</p>
                            <img class="trading-img" :src="t.img" :alt="t.title" loading="lazy" />
                        </div>
                    </div>
                </div>
            </section>

            <!-- 6. 信任标签 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <div class="trust-tags">
                        <span class="trust-tag" v-for="t in trustTags" :key="t.text">
                            <i :class="t.icon"></i>{{ t.text }}
                        </span>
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
import { mgImg } from "../components/assets";

gsap.registerPlugin(ScrollTrigger);

const loadCards = [
    {
        img: mgImg("96 point rolling load forecast chart for microgrid control, blue analytics UI"),
        caption: "面向微电网控制的96点滚动预测",
    },
    {
        img: mgImg("day-ahead hourly load forecast for electricity retail, blue dashboard UI"),
        caption: "面向售电的日前小时负荷预测",
    },
    {
        img: mgImg("award trophy AI building electro-mechanical competition silver medal, technology style"),
        caption: "面向香港2021国际建筑机电人工智能大赛 - 银奖",
    },
];

const dispatchSteps = [
    {
        title: "预测信息",
        desc: "输入负荷曲线、光伏输出和电价波动的 AI 预测",
        img: mgImg("AI forecasting charts of load curve solar output and electricity price, blue analytics UI", "landscape_4_3"),
    },
    {
        title: "场景生成与缩减",
        desc: "将统计采样与随机场景建模融合",
        img: mgImg("scenario generation and reduction visualization, probability distribution fan charts, blue technology style", "landscape_4_3"),
    },
    {
        title: "非线性规划",
        desc: "利用混合整数非线性规划（MINLP）数学模型来提取绝对最优的充放电策略",
        img: mgImg("mixed integer nonlinear programming optimization mathematics, glowing equations and curves, blue technology style", "landscape_4_3"),
    },
];

const tradingProducts = [
    {
        title: "日前负荷预测",
        desc: "预测未来24小时负荷趋势",
        img: mgImg("day ahead load forecast line chart, minimal blue UI"),
    },
    {
        title: "价差方向预测",
        desc: "预测电价价差涨跌方向",
        img: mgImg("electricity price spread direction forecast arrows up down, minimal blue UI"),
    },
    {
        title: "日前/实时结算电价预测",
        desc: "预测15分钟级电价走势",
        img: mgImg("15 minute electricity settlement price forecast curve, minimal blue UI"),
    },
    {
        title: "现货交易策略",
        desc: "生成最优交易策略",
        img: mgImg("spot market trading strategy optimization dashboard, minimal blue UI"),
    },
    {
        title: "虚拟电厂（VPP）运营",
        desc: "优化资源配置，提升收益",
        img: mgImg("virtual power plant operation platform aggregating distributed resources, minimal blue UI"),
    },
];

const trustTags = [
    { icon: "bi bi-shield-lock", text: "算法完全自主" },
    { icon: "bi bi-graph-up", text: "可输出预测置信区间" },
    { icon: "bi bi-check2-circle", text: "靠算法省下的每一度电都有据可查" },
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

.img-caption {
    text-align: center;
    color: #8a9bb0;
    font-size: 0.88rem;
    margin-top: 14px;
}

/* ===== 1. 大标题区 ===== */
.hero-section {
    padding: 100px 40px 80px;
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
    margin-bottom: 48px;
}

.hero-img {
    width: 100%;
    max-width: 1100px;
    height: 420px;
    object-fit: cover;
    border-radius: 25px;
    box-shadow: 0 30px 60px -20px rgba(0, 60, 130, 0.35);
    display: block;
    margin: 0 auto;
}

/* ===== 2. 光伏预测 ===== */
.forecast-layout {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 40px;
    align-items: center;
    margin-bottom: 40px;
}

.forecast-img {
    width: 100%;
    height: 340px;
    object-fit: cover;
    border-radius: 25px;
    box-shadow: 0 20px 40px -15px rgba(0, 60, 130, 0.3);
    display: block;
}

.forecast-metrics {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
    margin-bottom: 24px;
}

.mini-stat {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 20px;
    padding: 26px 14px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    text-align: center;
    transition: all 0.3s;
}

.mini-stat:hover {
    transform: translateY(-5px);
    box-shadow: 0 25px 45px -15px rgba(0, 100, 200, 0.35);
}

.mini-value {
    font-size: 1.8rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 8px;
}

.mini-label {
    color: #2d4a74;
    font-weight: 600;
    font-size: 0.88rem;
}

.feature-bar {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 16px;
    padding: 20px 24px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    color: #2d4a74;
    font-size: 0.98rem;
    line-height: 1.7;
    display: flex;
    align-items: center;
    gap: 12px;
}

.feature-bar i {
    color: #0072ff;
    font-size: 1.2rem;
    flex-shrink: 0;
}

.feature-bar strong {
    color: #0072ff;
}

.honor-card {
    display: flex;
    align-items: center;
    gap: 20px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 28px 34px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.honor-icon {
    width: 60px;
    height: 60px;
    border-radius: 18px;
    background: linear-gradient(135deg, #fbbf24, #f59e0b);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    color: white;
    flex-shrink: 0;
    box-shadow: 0 15px 25px -8px rgba(245, 158, 11, 0.5);
}

.honor-text {
    margin: 0;
    font-size: 1rem;
    line-height: 1.7;
    color: #2d4a74;
}

.honor-text strong {
    color: #f59e0b;
}

/* ===== 3. 负荷预测 ===== */
.load-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 25px;
    margin-bottom: 36px;
}

.load-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 20px 20px 24px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.load-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.load-img {
    width: 100%;
    height: 200px;
    object-fit: cover;
    border-radius: 16px;
    display: block;
}

.highlight-box {
    max-width: 700px;
    margin: 0 auto;
    background: #eff6ff;
    border-radius: 16px;
    padding: 20px 28px;
    text-align: center;
    color: #1f3a5f;
    font-weight: 600;
    font-size: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
}

.highlight-box i {
    color: #0072ff;
}

/* ===== 4. 智能调度 ===== */
.dispatch-row {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: 16px;
    margin-bottom: 48px;
}

.dispatch-step {
    flex: 1;
    max-width: 400px;
    border: 2px dashed rgba(0, 114, 255, 0.4);
    border-radius: 20px;
    padding: 24px;
    background: rgba(255, 255, 255, 0.5);
    transition: all 0.3s;
}

.dispatch-step:hover {
    border-color: rgba(0, 114, 255, 0.8);
    transform: translateY(-6px);
}

.dispatch-img {
    width: 100%;
    height: 160px;
    object-fit: cover;
    border-radius: 14px;
    display: block;
    margin-bottom: 18px;
}

.dispatch-title {
    font-size: 1.1rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 10px;
}

.dispatch-desc {
    font-size: 0.9rem;
    line-height: 1.7;
    color: #2d4a74;
    margin: 0;
}

.dispatch-connector {
    display: flex;
    align-items: center;
    font-size: 1.8rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

.ems-card {
    max-width: 900px;
    margin: 0 auto;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 24px 24px 28px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.ems-img {
    width: 100%;
    height: 320px;
    object-fit: cover;
    border-radius: 16px;
    display: block;
}

/* ===== 5. 电力交易算法产品 ===== */
.trading-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 20px;
}

.trading-block {
    border: 1.5px solid #dbe4f0;
    border-radius: 20px;
    padding: 26px 20px 20px;
    background: rgba(255, 255, 255, 0.6);
    transition: all 0.3s;
    display: flex;
    flex-direction: column;
}

.trading-block:hover {
    border-color: #0072ff;
    transform: translateY(-6px);
    box-shadow: 0 25px 45px -15px rgba(0, 100, 200, 0.35);
}

.trading-num {
    font-size: 1.9rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
}

.trading-title {
    font-size: 1.05rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 8px;
    line-height: 1.4;
}

.trading-desc {
    font-size: 0.85rem;
    color: #5a6b8c;
    line-height: 1.6;
    margin-bottom: 16px;
    flex: 1;
}

.trading-img {
    width: 100%;
    height: 90px;
    object-fit: cover;
    border-radius: 12px;
    display: block;
}

/* ===== 6. 信任标签 ===== */
.trust-tags {
    display: flex;
    justify-content: center;
    gap: 18px;
    flex-wrap: wrap;
}

.trust-tag {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 14px 30px;
    border-radius: 50px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 8px 18px -8px rgba(0, 60, 130, 0.2);
    color: #1f3a5f;
    font-weight: 600;
    font-size: 1rem;
    transition: all 0.3s;
}

.trust-tag:hover {
    border-color: #0072ff;
    color: #0072ff;
    transform: translateY(-3px);
}

.trust-tag i {
    color: #0072ff;
    font-size: 1.1rem;
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
    .forecast-layout { grid-template-columns: 1fr; }
    .load-cards { grid-template-columns: repeat(2, 1fr); }
    .trading-row { grid-template-columns: repeat(2, 1fr); }
    .dispatch-row { flex-direction: column; align-items: center; }
    .dispatch-connector { transform: rotate(90deg); }
    .dispatch-step { max-width: 100%; width: 100%; }
}

@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.8rem; }
    .hero-title { font-size: 2rem; }
    .hero-section { padding: 70px 20px 60px; }
    .hero-img { height: 220px; }
    .forecast-metrics { grid-template-columns: 1fr; }
    .load-cards,
    .trading-row { grid-template-columns: 1fr; }
    .honor-card { flex-direction: column; text-align: center; }
}
</style>
