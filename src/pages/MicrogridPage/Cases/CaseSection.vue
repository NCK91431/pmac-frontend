<template>
    <section class="mg-section" :class="{ 'section-alt': alt }">
        <div class="mg-container">
            <!-- 案例标题行 -->
            <h2 class="mg-title">{{ title }}</h2>
            <p class="mg-subtitle">{{ subtitle }}</p>

            <!-- 4 基本指标 -->
            <div class="metric-row">
                <div class="metric-item" v-for="m in metrics" :key="m.label">
                    <div class="metric-label">{{ m.label }}</div>
                    <div class="metric-value">{{ m.value }}</div>
                </div>
            </div>

            <!-- 园区照片 -->
            <img class="park-img" :src="parkImage" :alt="title" loading="lazy" />

            <!-- 痛点 -->
            <h3 class="pain-title">{{ painTitle }}</h3>
            <div class="pain-points">
                <div class="pain-point" v-for="p in painPoints" :key="p.label">
                    <span class="pain-dot"></span>
                    <span class="pain-label">{{ p.label }}</span>
                    <span class="pain-text">{{ p.text }}</span>
                </div>
            </div>
            <div class="pain-images">
                <figure class="pain-figure" v-for="img in painImages" :key="img.caption">
                    <img class="pain-img" :src="img.img" :alt="img.caption" loading="lazy" />
                    <figcaption class="pain-caption">{{ img.caption }}</figcaption>
                </figure>
            </div>

            <!-- 收益 -->
            <h3 class="result-title"><span class="gradient-text">{{ resultTitle }}</span></h3>
            <p class="result-text">{{ resultText }}</p>

            <!-- 图表 -->
            <div class="chart-card">
                <div ref="chartEl" style="height: 360px"></div>
            </div>
            <p class="chart-note" v-if="chartNote">{{ chartNote }}</p>
            <div class="tip-box">
                <i class="bi bi-info-circle"></i>
                <span>{{ tip }}</span>
            </div>

            <!-- 数字框 -->
            <div class="stat-boxes" :style="{ gridTemplateColumns: `repeat(${statBoxes.length}, 1fr)` }">
                <div class="stat-box" v-for="s in statBoxes" :key="s.label">
                    <div class="box-value">
                        {{ s.value }}<span class="box-unit" v-if="s.unit">{{ s.unit }}</span>
                    </div>
                    <div class="box-label">{{ s.label }}</div>
                    <div class="box-sub" v-if="s.sub">{{ s.sub }}</div>
                </div>
            </div>

            <!-- CTA -->
            <div class="case-cta">
                <button class="btn btn-outline" @click="goContact">
                    获取您工厂的收益测算
                    <i class="bi bi-arrow-right"></i>
                </button>
            </div>
        </div>
    </section>
</template>

<script setup>
import { useRouter } from "vue-router";
import { useEChart } from "../components/useEChart";

const props = defineProps({
    title: String,
    subtitle: String,
    metrics: Array,
    parkImage: String,
    painTitle: String,
    painPoints: Array,
    painImages: Array,
    resultTitle: String,
    resultText: String,
    chartOption: Function,
    chartNote: String,
    tip: String,
    statBoxes: Array,
    alt: Boolean,
});

const chartEl = useEChart(props.chartOption);

const router = useRouter();
const goContact = () => router.push({ path: "/microgrid", hash: "#contact" });
</script>

<style scoped>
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
    font-size: 2.2rem;
    font-weight: 800;
    color: #13294b;
    text-align: center;
    margin-bottom: 14px;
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
    margin-bottom: 40px;
    font-size: 1.05rem;
}

/* 基本指标 */
.metric-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
    margin-bottom: 36px;
}

.metric-item {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 20px;
    padding: 22px 20px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    text-align: center;
}

.metric-label {
    font-size: 0.85rem;
    color: #8a9bb0;
    font-weight: 600;
    margin-bottom: 8px;
}

.metric-value {
    font-size: 1.05rem;
    color: #13294b;
    font-weight: 700;
    line-height: 1.5;
}

/* 园区照片 */
.park-img {
    width: 100%;
    height: 320px;
    object-fit: cover;
    border-radius: 25px;
    display: block;
    box-shadow: 0 25px 50px -20px rgba(0, 60, 130, 0.35);
    margin-bottom: 48px;
}

/* 痛点 */
.pain-title {
    font-size: 1.8rem;
    font-weight: 800;
    color: #13294b;
    text-align: center;
    margin-bottom: 28px;
}

.pain-points {
    max-width: 900px;
    margin: 0 auto 36px;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.pain-point {
    display: flex;
    align-items: baseline;
    gap: 12px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 16px;
    padding: 16px 22px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 10px 20px -10px rgba(0, 60, 130, 0.15);
}

.pain-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    flex-shrink: 0;
    transform: translateY(-1px);
}

.pain-label {
    font-weight: 700;
    color: #13294b;
    flex-shrink: 0;
}

.pain-text {
    color: #2d4a74;
    line-height: 1.6;
    font-size: 0.95rem;
}

.pain-images {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 25px;
    margin-bottom: 48px;
}

.pain-figure {
    margin: 0;
}

.pain-img {
    width: 100%;
    height: 240px;
    object-fit: cover;
    border-radius: 20px;
    display: block;
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.25);
}

.pain-caption {
    text-align: center;
    color: #8a9bb0;
    font-size: 0.88rem;
    margin-top: 12px;
}

/* 收益 */
.result-title {
    font-size: 1.8rem;
    font-weight: 800;
    text-align: center;
    margin-bottom: 16px;
}

.result-text {
    max-width: 900px;
    margin: 0 auto 32px;
    text-align: center;
    color: #2d4a74;
    font-size: 1rem;
    line-height: 1.8;
}

.chart-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 28px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.chart-note {
    text-align: center;
    color: #5a6b8c;
    font-size: 0.92rem;
    margin: 16px 0 0;
}

.tip-box {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 760px;
    margin: 20px auto 0;
    background: #f1f5f9;
    border-radius: 14px;
    padding: 14px 20px;
    color: #5a6b8c;
    font-size: 0.88rem;
    line-height: 1.6;
}

.tip-box i {
    color: #0072ff;
    flex-shrink: 0;
}

/* 数字框 */
.stat-boxes {
    display: grid;
    gap: 20px;
    margin-top: 40px;
}

.stat-box {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    padding: 30px 20px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    text-align: center;
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.stat-box:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.box-value {
    font-size: 2.4rem;
    font-weight: 800;
    background: linear-gradient(120deg, #0072ff, #00c6ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 10px;
    line-height: 1.2;
}

.box-unit {
    font-size: 0.95rem;
    font-weight: 600;
    margin-left: 4px;
}

.box-label {
    color: #13294b;
    font-weight: 700;
    font-size: 0.98rem;
}

.box-sub {
    color: #8a9bb0;
    font-size: 0.82rem;
    margin-top: 8px;
    line-height: 1.6;
}

/* CTA */
.case-cta {
    text-align: center;
    margin-top: 44px;
}

.btn {
    padding: 14px 30px;
    border-radius: 50px;
    font-weight: 600;
    font-size: 1rem;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    transition: all 0.3s ease;
    border: none;
    cursor: pointer;
}

.btn-outline {
    background: transparent;
    color: #0072ff;
    border: 2px solid #0072ff;
}

.btn-outline:hover {
    background: rgba(0, 114, 255, 0.05);
}

/* 响应式 */
@media (max-width: 992px) {
    .metric-row { grid-template-columns: repeat(2, 1fr); }
    .stat-boxes { grid-template-columns: repeat(2, 1fr) !important; }
}

@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.7rem; }
    .pain-title,
    .result-title { font-size: 1.4rem; }
    .pain-images { grid-template-columns: 1fr; }
    .stat-boxes { grid-template-columns: 1fr !important; }
    .box-value { font-size: 2rem; }
    .pain-point { flex-wrap: wrap; }
}
</style>
