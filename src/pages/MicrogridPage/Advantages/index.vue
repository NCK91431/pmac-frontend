<template>
  <div class="microgrid-page">
    <AnimatedBackground />
    <div class="page-container">
      <!-- 1. 大标题区 -->
      <section class="hero-section">
        <div class="mg-container hero-inner">
          <h1 class="hero-title">
            算法驱动的<span class="gradient-text">DER调度</span>
          </h1>
          <p class="hero-subtitle">
            AI 预测 × 优化调度 × 电力交易，让每一度电创造更高价值
          </p>
          <img
            v-if="imgOf('hero')"
            class="hero-img"
            :src="imgOf('hero')"
            alt="算法驱动的DER调度"
            loading="lazy"
          />
        </div>
      </section>

      <!-- 2. 光伏发电滚动预测 -->
      <section class="mg-section section-alt">
        <div class="mg-container">
          <h2 class="mg-title">
            光伏发电<span class="gradient-text">滚动预测</span>
          </h2>
          <div class="forecast-layout">
            <div class="forecast-left">
              <div class="solar-gallery">
                <div class="solar-slot slot-a">
                  <img
                    v-if="imgOf('solarForecast')"
                    :src="imgOf('solarForecast')"
                    alt="微电网控制15分钟滚动预测 图1"
                    loading="lazy"
                  />
                  <span v-else class="solar-empty">待配置图片</span>
                </div>
                <div class="solar-slot slot-b">
                  <img
                    v-if="imgOf('solarForecast2')"
                    :src="imgOf('solarForecast2')"
                    alt="微电网控制15分钟滚动预测 图2"
                    loading="lazy"
                  />
                  <span v-else class="solar-empty">待配置图片</span>
                </div>
                <div class="solar-slot slot-c">
                  <img
                    v-if="imgOf('solarForecast3')"
                    :src="imgOf('solarForecast3')"
                    alt="微电网控制15分钟滚动预测 图3"
                    loading="lazy"
                  />
                  <span v-else class="solar-empty">待配置图片</span>
                </div>
                <div class="solar-slot slot-d">
                  <img
                    v-if="imgOf('solarForecast4')"
                    :src="imgOf('solarForecast4')"
                    alt="微电网控制15分钟滚动预测 图4"
                    loading="lazy"
                  />
                  <span v-else class="solar-empty">待配置图片</span>
                </div>
              </div>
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
              <div class="honor-card">
                <div class="honor-head">
                  <div class="honor-icon"><i class="bi bi-award"></i></div>
                  <p class="honor-text">
                    荣获2024年第二届工信部能源电子产业创新大赛·关键信息技术赛道（创新应用）<strong
                      >优秀奖</strong
                    >
                  </p>
                </div>
                <div class="honor-media">
                  <img
                    v-if="imgOf('honorImage')"
                    :src="imgOf('honorImage')"
                    alt="大赛获奖证书"
                    loading="lazy"
                  />
                  <span v-else class="solar-empty">待配置图片</span>
                </div>
              </div>
            </div>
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
              <img
                class="load-img"
                v-if="c.img"
                :src="c.img"
                :alt="c.caption"
                loading="lazy"
              />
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
          <h2 class="mg-title">
            智能调度 · <span class="gradient-text">最大化每度电的价值</span>
          </h2>
          <div class="dispatch-row">
            <template v-for="(s, i) in dispatchSteps" :key="s.title">
              <div class="dispatch-step">
                <img
                  class="dispatch-img"
                  v-if="s.img"
                  :src="s.img"
                  :alt="s.title"
                  loading="lazy"
                />
                <h3 class="dispatch-title">{{ i + 1 }}. {{ s.title }}</h3>
                <p class="dispatch-desc">{{ s.desc }}</p>
              </div>
              <div
                class="dispatch-connector"
                v-if="i < dispatchSteps.length - 1"
              >
                =&gt;
              </div>
            </template>
          </div>
          <div class="ems-card">
            <img
              v-if="imgOf('ems')"
              class="ems-img"
              :src="imgOf('ems')"
              alt="基于预测的滚动EMS"
              loading="lazy"
            />
            <p class="img-caption">
              基于预测的滚动 EMS（解决方案）：连续闭环修正可吸收 5-10%
              的光伏预测误差和负荷噪声
            </p>
          </div>
        </div>
      </section>

      <!-- 5. 电力交易算法产品 -->
      <section class="mg-section">
        <div class="mg-container">
          <h2 class="mg-title">
            电力交易<span class="gradient-text">算法产品</span>
          </h2>
          <p class="mg-subtitle">AI驱动 · 精准预测 · 智能决策</p>
          <div class="trading-row">
            <div
              class="trading-block"
              v-for="(t, i) in tradingProducts"
              :key="t.title"
            >
              <div class="trading-num">0{{ i + 1 }}</div>
              <h3 class="trading-title">{{ t.title }}</h3>
              <p class="trading-desc">{{ t.desc }}</p>
              <svg
                class="trading-chart"
                viewBox="0 0 240 90"
                aria-hidden="true"
              >
                <!-- 05 虚拟电厂（VPP）运营：资源网络示意 -->
                <g v-if="t.chart === 'vpp'">
                  <g class="vpp-links">
                    <line x1="120" y1="28" x2="120" y2="21" />
                    <line x1="120" y1="62" x2="120" y2="69" />
                    <line x1="103" y1="45" x2="57" y2="45" />
                    <line x1="137" y1="45" x2="183" y2="45" />
                  </g>
                  <circle class="vpp-center" cx="120" cy="45" r="17" />
                  <text class="vpp-text" x="120" y="46">VPP</text>
                  <g class="vpp-node">
                    <circle cx="120" cy="12" r="9" />
                    <path
                      d="M116 16v-6.5h8V16M116 12h8M118.4 16v-2.2h1.6V16M120.4 16v-2.2h1.6V16"
                    />
                  </g>
                  <g class="vpp-node">
                    <circle cx="120" cy="78" r="9" />
                    <circle class="vpp-head" cx="120" cy="75" r="2" />
                    <path
                      d="M115.8 81.6c0-2.6 1.9-4.3 4.2-4.3s4.2 1.7 4.2 4.3"
                    />
                  </g>
                  <g class="vpp-node">
                    <circle cx="48" cy="45" r="9" />
                    <rect x="43.4" y="41" width="9.2" height="8" rx="1.4" />
                    <path d="M52.6 43.2h1.4v3.6h-1.4M45.6 43.4h4.8v3.2h-4.8" />
                  </g>
                  <g class="vpp-node">
                    <circle cx="192" cy="45" r="9" />
                    <path
                      d="M189 41v-2.4M195 41v-2.4M188.4 41h7.2v3.2a3.6 3.6 0 0 1-7.2 0z"
                    />
                  </g>
                </g>
                <!-- 01-04 迷你曲线图 -->
                <g v-else>
                  <line class="chart-axis" x1="8" y1="8" x2="8" y2="78" />
                  <line class="chart-axis" x1="8" y1="78" x2="232" y2="78" />

                  <template v-if="t.chart === 'load'">
                    <path
                      class="chart-area"
                      d="M8 68 C 26 64, 40 46, 62 44 C 84 42, 92 30, 112 34 C 132 38, 142 58, 162 54 C 182 50, 196 30, 216 34 C 224 36, 228 40, 232 40 L232 78 L8 78 Z"
                    />
                    <path
                      class="chart-line"
                      d="M8 68 C 26 64, 40 46, 62 44 C 84 42, 92 30, 112 34 C 132 38, 142 58, 162 54 C 182 50, 196 30, 216 34 C 224 36, 228 40, 232 40"
                    />
                  </template>

                  <template v-else-if="t.chart === 'spread'">
                    <path
                      class="chart-area green"
                      d="M60 52 C 70 50, 76 24, 88 20 C 100 16, 108 48, 120 52 Z"
                    />
                    <path
                      class="chart-area red"
                      d="M8 52 C 18 52, 24 64, 34 66 C 44 68, 50 54, 60 52 Z"
                    />
                    <path
                      class="chart-area red"
                      d="M120 52 C 130 54, 136 64, 146 62 C 156 60, 162 52, 172 52 Z"
                    />
                    <line class="chart-dash" x1="88" y1="12" x2="88" y2="78" />
                    <line
                      class="chart-baseline"
                      x1="8"
                      y1="52"
                      x2="232"
                      y2="52"
                    />
                    <path
                      class="chart-line"
                      d="M8 52 C 18 52, 24 64, 34 66 C 44 68, 50 54, 60 52 C 70 50, 76 24, 88 20 C 100 16, 108 48, 120 52 C 130 54, 136 64, 146 62 C 156 60, 162 52, 172 52 L232 52"
                    />
                  </template>

                  <template v-else-if="t.chart === 'price'">
                    <path
                      class="chart-area"
                      d="M8 64 C 24 60, 32 40, 46 38 C 60 36, 66 52, 78 56 C 90 60, 96 38, 112 34 C 128 30, 138 46, 152 50 C 166 54, 176 60, 196 56 C 212 53, 222 50, 232 50 L232 78 L8 78 Z"
                    />
                    <path
                      class="chart-line"
                      d="M8 64 C 24 60, 32 40, 46 38 C 60 36, 66 52, 78 56 C 90 60, 96 38, 112 34 C 128 30, 138 46, 152 50 C 166 54, 176 60, 196 56 C 212 53, 222 50, 232 50"
                    />
                  </template>

                  <template v-else>
                    <path
                      class="chart-area"
                      d="M8 68 L40 64 L40 58 L76 58 L76 50 L112 50 L112 40 L148 40 L148 32 L184 32 L184 22 L214 22 L214 14 L232 14 L232 78 L8 78 Z"
                    />
                    <path
                      class="chart-line"
                      d="M8 68 L40 64 L40 58 L76 58 L76 50 L112 50 L112 40 L148 40 L148 32 L184 32 L184 22 L214 22 L214 14 L232 14"
                    />
                  </template>
                </g>
              </svg>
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
import SiteFooter from "../components/SiteFooter.vue";

gsap.registerPlugin(ScrollTrigger);

// ==================== 页面配图地址配置 ====================
// 在每项的 url 中填写你自己的图片地址即可（支持 /public 下的相对路径或完整 http(s) 地址）。
// 留空则不渲染该图片，页面其余内容不受影响。
const pageImages = [
  {
    key: "hero",
    name: "顶部主视觉 · 算法驱动的DER调度",
    url: "https://energyun.com.cn/downloads/weidianwang/算法驱动的DER调度.png",
  },
  {
    key: "solarForecast",
    name: "光伏发电滚动预测 · 图1（第一行通栏）",
    url: "https://energyun.com.cn/downloads/weidianwang/光伏发电滚动预测1.png",
  },
  {
    key: "solarForecast2",
    name: "光伏发电滚动预测 · 图2（第二行通栏）",
    url: "https://energyun.com.cn/downloads/weidianwang/光伏发电滚动预测2.png",
  },
  {
    key: "solarForecast3",
    name: "光伏发电滚动预测 · 图3（第三行左）",
    url: "https://energyun.com.cn/downloads/weidianwang/光伏发电滚动预测3.png",
  },
  {
    key: "solarForecast4",
    name: "光伏发电滚动预测 · 图4（第三行右）",
    url: "https://energyun.com.cn/downloads/weidianwang/光伏发电滚动预测4.png",
  },
  {
    key: "loadRolling",
    name: "负荷预测 · 96点滚动预测",
    url: "https://energyun.com.cn/downloads/weidianwang/96点滚动预测.png",
  },
  {
    key: "loadDayAhead",
    name: "负荷预测 · 日前小时负荷预测",
    url: "https://energyun.com.cn/downloads/weidianwang/日前小时负荷预测.png",
  },
  {
    key: "loadAward",
    name: "负荷预测 · 国际建筑机电人工智能大赛银奖",
    url: "https://energyun.com.cn/downloads/weidianwang/国际建筑机电人工智能大赛银奖.png",
  },
  {
    key: "dispatchForecast",
    name: "智能调度 1 · 预测信息",
    url: "https://energyun.com.cn/downloads/weidianwang/预测信息.png",
  },
  {
    key: "dispatchScenario",
    name: "智能调度 2 · 场景生成与缩减",
    url: "https://energyun.com.cn/downloads/weidianwang/场景生成与缩减.png",
  },
  {
    key: "dispatchMinlp",
    name: "智能调度 3 · 非线性规划",
    url: "https://energyun.com.cn/downloads/weidianwang/非线性规划.png",
  },
  {
    key: "ems",
    name: "基于预测的滚动EMS",
    url: "",
  },
  {
    key: "honorImage",
    name: "优秀奖 · 获奖证书配图",
    url: "https://energyun.com.cn/downloads/weidianwang/获奖证书配图.png",
  },
];

const imgOf = (key) => pageImages.find((item) => item.key === key)?.url || "";

const loadCards = [
  {
    img: imgOf("loadRolling"),
    caption: "面向微电网控制的96点滚动预测",
  },
  {
    img: imgOf("loadDayAhead"),
    caption: "面向售电的日前小时负荷预测",
  },
  {
    img: imgOf("loadAward"),
    caption: "面向香港2021国际建筑机电人工智能大赛 - 银奖",
  },
];

const dispatchSteps = [
  {
    title: "预测信息",
    desc: "输入负荷曲线、光伏输出和电价波动的 AI 预测",
    img: imgOf("dispatchForecast"),
  },
  {
    title: "场景生成与缩减",
    desc: "将统计采样与随机场景建模融合",
    img: imgOf("dispatchScenario"),
  },
  {
    title: "非线性规划",
    desc: "利用混合整数非线性规划（MINLP）数学模型来提取绝对最优的充放电策略",
    img: imgOf("dispatchMinlp"),
  },
];

const tradingProducts = [
  {
    title: "日前负荷预测",
    desc: "预测未来24小时负荷趋势",
    chart: "load",
  },
  {
    title: "价差方向预测",
    desc: "预测电价价差涨跌方向",
    chart: "spread",
  },
  {
    title: "日前/实时结算电价预测",
    desc: "预测15分钟级电价走势",
    chart: "price",
  },
  {
    title: "现货交易策略",
    desc: "生成最优交易策略",
    chart: "strategy",
  },
  {
    title: "虚拟电厂（VPP）运营",
    desc: "优化资源配置，提升收益",
    chart: "vpp",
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
  0% {
    background-position: 0% center;
  }
  50% {
    background-position: 100% center;
  }
  100% {
    background-position: 0% center;
  }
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
  height: auto;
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

.solar-gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.solar-slot {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.55);
  border: 1px dashed #cddcf0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.solar-slot img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.slot-a {
  grid-column: 1 / -1;
  aspect-ratio: 876 / 379;
}

.slot-b {
  grid-column: 1 / -1;
  aspect-ratio: 640 / 192;
}

.slot-c {
  aspect-ratio: 2 / 1;
}

.slot-d {
  aspect-ratio: 2 / 1;
}

.solar-empty {
  color: #9db2c9;
  font-size: 0.8rem;
  letter-spacing: 0.5px;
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
  flex-direction: row;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 22px;
  padding: 18px 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.honor-head {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-width: 0;
}

.honor-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  color: white;
  flex-shrink: 0;
  box-shadow: 0 15px 25px -8px rgba(245, 158, 11, 0.5);
}

.honor-text {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.6;
  color: #2d4a74;
}

.honor-text strong {
  color: #f59e0b;
}

.honor-media {
  flex: 0 0 auto;
  width: 150px;
  height: 125px;
  border-radius: 12px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.7);
  border: 1px dashed #cddcf0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.honor-media img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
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
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.load-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.load-img {
  width: 100%;
  height: 200px;
  object-fit: contain;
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
  aspect-ratio: 1 / 1;
  height: auto;
  object-fit: contain;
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
  height: auto;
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

.trading-chart {
  width: 100%;
  height: 92px;
  display: block;
  margin-top: auto;
}

.chart-axis {
  stroke: #dfe8f5;
  stroke-width: 1;
}

.chart-baseline {
  stroke: #c9d9ee;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.chart-dash {
  stroke: rgba(0, 114, 255, 0.32);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.chart-area {
  fill: rgba(0, 114, 255, 0.16);
}

.chart-area.green {
  fill: rgba(34, 197, 94, 0.24);
}

.chart-area.red {
  fill: rgba(239, 68, 68, 0.2);
}

.chart-line {
  fill: none;
  stroke: #0072ff;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 3px 5px rgba(0, 114, 255, 0.28));
}

.vpp-links line {
  stroke: #b9cfe8;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.vpp-center {
  fill: rgba(0, 114, 255, 0.08);
  stroke: #0072ff;
  stroke-width: 1.6;
}

.vpp-text {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  fill: #0b4fa8;
  text-anchor: middle;
  dominant-baseline: middle;
}

.vpp-node circle {
  fill: #ffffff;
  stroke: #c3d8f0;
  stroke-width: 1.2;
}

.vpp-node circle.vpp-head {
  fill: none;
  stroke: #0072ff;
}

.vpp-node path,
.vpp-node rect {
  fill: none;
  stroke: #0072ff;
  stroke-width: 1.2;
  stroke-linecap: round;
  stroke-linejoin: round;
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
  .forecast-layout {
    grid-template-columns: 1fr;
  }
  .load-cards {
    grid-template-columns: repeat(2, 1fr);
  }
  .trading-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .dispatch-row {
    flex-direction: column;
    align-items: center;
  }
  .dispatch-connector {
    transform: rotate(90deg);
  }
  .dispatch-step {
    max-width: 100%;
    width: 100%;
  }
}

@media (max-width: 768px) {
  .mg-section {
    padding: 60px 20px;
  }
  .mg-title {
    font-size: 1.8rem;
  }
  .hero-title {
    font-size: 2rem;
  }
  .hero-section {
    padding: 70px 20px 60px;
  }
  .forecast-metrics {
    grid-template-columns: 1fr;
  }
  .solar-gallery {
    gap: 8px;
  }
  .honor-card {
    flex-direction: column;
    align-items: stretch;
  }
  .honor-media {
    width: 100%;
    height: 150px;
  }
  .load-cards,
  .trading-row {
    grid-template-columns: 1fr;
  }
  .honor-card {
    flex-direction: column;
    text-align: center;
  }
}
</style>
