<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 1. 微电网系统平台 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">微电网<span class="gradient-text">系统平台</span></h2>
                    <p class="mg-subtitle">从数据采集到运维运营的完整产品矩阵</p>
                    <div class="flow-bar">
                        <template v-for="(node, i) in platformFlow" :key="node.title">
                            <div class="flow-node">
                                <i :class="node.icon"></i>
                                <span>{{ node.title }}</span>
                            </div>
                            <div class="flow-line" v-if="i < platformFlow.length - 1"></div>
                        </template>
                    </div>
                    <div class="platform-tags">
                        <span class="platform-tag"><i class="bi bi-link-45deg"></i> DER聚合与运营</span>
                        <span class="platform-tag"><i class="bi bi-grid-3x3-gap"></i> 场景应用</span>
                    </div>
                </div>
            </section>

            <!-- 2. 边缘计算硬件 -->
            <section class="mg-section section-alt">
                <div class="mg-container">
                    <h2 class="mg-title">边缘计算<span class="gradient-text">硬件</span></h2>
                    <p class="mg-subtitle">电工级现场接入，策略远程下发</p>
                    <div class="product-cards">
                        <div class="product-card" v-for="p in edgeHardware" :key="p.title">
                            <img class="product-img" :src="p.img" :alt="p.title" loading="lazy" />
                            <div class="product-body">
                                <h3 class="product-title">{{ p.title }}</h3>
                                <p class="product-desc">{{ p.desc }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- 3. 新能源设备产品 -->
            <section class="mg-section">
                <div class="mg-container">
                    <h2 class="mg-title">新能源设备<span class="gradient-text">产品</span></h2>
                    <p class="mg-subtitle">储能与充电全系列设备，支撑微电网一体化交付</p>
                    <div class="product-cards">
                        <div class="product-card" v-for="p in energyDevices" :key="p.title">
                            <img class="product-img" :src="p.img" :alt="p.title" loading="lazy" />
                            <div class="product-body">
                                <h3 class="product-title">{{ p.title }}</h3>
                                <p class="product-desc">{{ p.desc }}</p>
                            </div>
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
import { mgImg } from "../components/assets";

gsap.registerPlugin(ScrollTrigger);

const platformFlow = [
    { title: "数据采集与控制", icon: "bi bi-hdd-network" },
    { title: "微电网EMS", icon: "bi bi-cpu" },
    { title: "源网荷储一体化", icon: "bi bi-diagram-3" },
    { title: "虚拟电厂平台", icon: "bi bi-cloud" },
    { title: "零碳园区平台", icon: "bi bi-tree" },
    { title: "运维APP", icon: "bi bi-phone" },
];

const edgeHardware = [
    {
        title: "物联网边缘网关",
        desc: "多协议数据接入，打通现场设备与云端平台的数据链路",
        img: mgImg("industrial IoT edge gateway device, DIN rail mount, blue LED indicators, product photography", "landscape_4_3"),
    },
    {
        title: "储能电站协调控制器",
        desc: "统筹多柜协同运行，毫秒级功率响应与安全保护",
        img: mgImg("energy storage power station coordination controller cabinet, industrial control equipment, product photography", "landscape_4_3"),
    },
    {
        title: "储能微网EMS边缘控制器",
        desc: "本地部署优化调度引擎，15 分钟级滚动决策下发",
        img: mgImg("edge controller for microgrid EMS, industrial embedded computer, product photography", "landscape_4_3"),
    },
];

const energyDevices = [
    {
        title: "储能一体柜",
        desc: "即插即用的一体化储能单元，适配工商业园区灵活扩容",
        img: mgImg("outdoor battery energy storage integrated cabinet, white industrial enclosure, solar park background, product photography", "landscape_4_3"),
    },
    {
        title: "储能一体集装箱",
        desc: "大容量标准化集装箱储能系统，支撑电站级应用",
        img: mgImg("containerized battery energy storage system, 20ft container, industrial site, product photography", "landscape_4_3"),
    },
    {
        title: "交直流充电桩",
        desc: "直流/交流全系列充电设备，年产能背书保障交付",
        img: mgImg("electric vehicle DC fast charging station and AC chargers in modern parking lot, product photography", "landscape_4_3"),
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

/* ===== 1. 平台流程条 ===== */
.flow-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0;
}

.flow-node {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 24px 18px;
    min-width: 140px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    font-weight: 600;
    color: #13294b;
    font-size: 0.9rem;
    text-align: center;
    transition: all 0.3s;
}

.flow-node:hover {
    transform: translateY(-6px);
    border-color: rgba(0, 160, 255, 0.5);
}

.flow-node i {
    font-size: 1.6rem;
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

.flow-line {
    width: 36px;
    height: 3px;
    background: linear-gradient(90deg, #00c6ff, #0072ff);
    border-radius: 3px;
    margin: 0 6px;
    flex-shrink: 0;
}

.platform-tags {
    display: flex;
    justify-content: center;
    gap: 16px;
    margin-top: 36px;
    flex-wrap: wrap;
}

.platform-tag {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 24px;
    border-radius: 50px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 8px 18px -8px rgba(0, 60, 130, 0.2);
    color: #1f3a5f;
    font-weight: 600;
    font-size: 0.95rem;
    transition: all 0.3s;
}

.platform-tag:hover {
    border-color: #0072ff;
    color: #0072ff;
    transform: translateY(-3px);
}

.platform-tag i {
    color: #0072ff;
}

/* ===== 2/3. 产品卡片 ===== */
.product-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 25px;
}

.product-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border-radius: 25px;
    border: 1px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    overflow: hidden;
    transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.product-card:hover {
    transform: translateY(-8px);
    box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.product-img {
    width: 100%;
    height: 200px;
    object-fit: cover;
    display: block;
    border-radius: 25px 25px 0 0;
}

.product-body {
    padding: 26px 28px 30px;
}

.product-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: #13294b;
    margin-bottom: 10px;
}

.product-desc {
    font-size: 0.92rem;
    line-height: 1.7;
    color: #2d4a74;
    margin: 0;
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
    .flow-bar { flex-direction: column; }
    .flow-line { width: 3px; height: 30px; margin: 6px 0; }
    .flow-node { min-width: 220px; }
    .product-cards { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 768px) {
    .mg-section { padding: 60px 20px; }
    .mg-title { font-size: 1.8rem; }
    .product-cards { grid-template-columns: 1fr; }
}
</style>
