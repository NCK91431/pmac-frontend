<template>
  <div class="microgrid-page">
    <AnimatedBackground />
    <div class="page-container">
      <!-- 2. 大 Banner -->
      <section class="hero-section">
        <div class="hero-inner">
          <h1 class="hero-title">
            <span class="title-line">工商业</span>
            <span class="title-line gradient-text">微电网解决方案</span>
          </h1>
          <p class="hero-subtitle">
            点亮每一度电的价值，成为新能源投资商最可靠的服务伙伴
          </p>
          <div class="floating-tag tag-1">
            <i class="bi bi-lightning-charge-fill"></i>
            <span>优化调度引擎</span>
          </div>
          <div class="floating-tag tag-2">
            <i class="bi bi-graph-up-arrow"></i>
            <span>收益最大化</span>
          </div>
          <div class="floating-tag tag-3">
            <i class="bi bi-shield-check"></i>
            <span>安全合规</span>
          </div>
        </div>
        <div class="bg-grid"></div>
        <div class="bg-orb orb-1"></div>
        <div class="bg-orb orb-2"></div>
      </section>
      <!-- 1. 全站导航入口 -->
      <section class="mg-section nav-section">
        <div class="mg-container">
          <h2 class="mg-title">
            全站<span class="gradient-text">导航入口</span>
          </h2>
          <p class="mg-subtitle">一键直达各业务板块</p>
          <div class="nav-cards">
            <router-link
              v-for="card in navCards"
              :key="card.title"
              :to="card.path"
              class="nav-card"
              @click.prevent="
                card.anchor ? scrollToPartners() : goPage(card.path)
              "
            >
              <div class="card-icon" :style="{ background: card.gradient }">
                <i :class="card.icon"></i>
              </div>
              <h3 class="card-title">{{ card.title }}</h3>
              <p class="card-desc">{{ card.desc }}</p>
              <span class="card-enter"
                >进入 <i class="bi bi-arrow-right"></i
              ></span>
            </router-link>
          </div>

          <router-link :to="featureCard.path" class="nav-feature">
            <div class="feature-orb feature-orb-a"></div>
            <div class="feature-orb feature-orb-b"></div>
            <div class="feature-icon">
              <i :class="featureCard.icon"></i>
            </div>
            <div class="feature-body">
              <div class="feature-head">
                <h3 class="feature-title">{{ featureCard.title }}</h3>
                <span class="feature-tags">
                  <span v-for="tag in featureCard.tags" :key="tag">{{
                    tag
                  }}</span>
                </span>
              </div>
              <p class="feature-desc">{{ featureCard.desc }}</p>
            </div>
            <span class="feature-cta">
              立即测算
              <i class="bi bi-arrow-right"></i>
            </span>
          </router-link>
        </div>
      </section>

      <!-- 3. 方案价值速览 -->
      <section class="mg-section section-alt">
        <div class="mg-container">
          <h2 class="mg-title">
            方案<span class="gradient-text">价值速览</span>
          </h2>
          <p class="mg-subtitle">基于"优化调度引擎"的核心数字</p>
          <div class="stat-cards">
            <div class="stat-card" v-for="s in stats" :key="s.label">
              <div class="stat-value">{{ s.value }}</div>
              <div class="stat-label">{{ s.label }}</div>
              <div class="stat-sub" v-if="s.sub">{{ s.sub }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. 三大收益路径 -->
      <section class="mg-section">
        <div class="mg-container">
          <h2 class="mg-title">
            三大<span class="gradient-text">收益路径</span>
          </h2>
          <p class="mg-subtitle">
            技术如何赚钱：光储联动 → 需量管控 → 售储联动
          </p>
          <div class="path-row">
            <template v-for="(p, i) in profitPaths" :key="p.title">
              <div class="path-card">
                <div class="path-num">{{ i + 1 }}</div>
                <h3 class="path-title">{{ p.title }}</h3>
                <p class="path-desc">{{ p.desc }}</p>
              </div>
              <div class="path-arrow" v-if="i < profitPaths.length - 1">
                <i class="bi bi-arrow-right"></i>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- 5. 微电网全景图 -->
      <section class="mg-section section-alt">
        <div class="mg-container">
          <h2 class="mg-title">
            微电网<span class="gradient-text">全景图</span>
          </h2>
          <p class="mg-subtitle">产品矩阵概览</p>
          <div class="flow-bar">
            <template v-for="(node, i) in panorama" :key="node.title">
              <div class="flow-node">
                <i :class="node.icon"></i>
                <span>{{ node.title }}</span>
              </div>
              <div class="flow-line" v-if="i < panorama.length - 1"></div>
            </template>
          </div>
        </div>
      </section>

      <!-- 6. 合作伙伴与行业覆盖 -->
      <section class="mg-section" id="partners">
        <div class="mg-container">
          <h2 class="mg-title">
            合作伙伴与<span class="gradient-text">行业覆盖</span>
          </h2>
          <p class="mg-subtitle">多行业客户深度合作，全球布局</p>

          <div class="industry-tags">
            <span class="industry-tag" v-for="t in industries" :key="t">{{
              t
            }}</span>
          </div>

          <div class="client-groups">
            <div class="client-group" v-for="g in clientGroups" :key="g.title">
              <h3 class="group-title">
                <i class="bi bi-buildings"></i>{{ g.title }}
              </h3>
              <p class="group-clients">{{ g.clients }}</p>
            </div>
          </div>

          <div class="global-stats">
            <div class="global-stat" v-for="g in globalStats" :key="g.label">
              <div class="stat-value">{{ g.value }}</div>
              <div class="stat-label">{{ g.label }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- 7. 联系我们 -->
      <SiteFooter @contact="scrollToContact" />
    </div>
    <ContactModal v-model="showContact" />
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "./components/AnimatedBackground.vue";
import SiteFooter from "./components/SiteFooter.vue";
import ContactModal from "./components/ContactModal.vue";

gsap.registerPlugin(ScrollTrigger);

const router = useRouter();

const navCards = [
  {
    title: "解决方案",
    desc: "优化调度引擎，让每一度电创造更高价值",
    icon: "bi bi-diagram-3",
    gradient: "linear-gradient(135deg, #4facfe 0%, #43e97b 100%)",
    path: "/microgrid/solution",
  },
  {
    title: "技术优势",
    desc: "算法驱动的DER智能调度",
    icon: "bi bi-cpu",
    gradient: "linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)",
    path: "/microgrid/advantages",
  },
  {
    title: "客户案例与成果",
    desc: "用真实数据说话，看收益如何实现",
    icon: "bi bi-bar-chart",
    gradient: "linear-gradient(135deg, #96e6a1 0%, #d4fc79 100%)",
    path: "/microgrid/cases",
  },
  {
    title: "合作伙伴与行业覆盖",
    desc: "多行业客户深度合作，全球布局",
    icon: "bi bi-globe2",
    gradient: "linear-gradient(135deg, #00c6ff 0%, #0072ff 100%)",
    path: "/microgrid",
    anchor: true,
  },
  {
    title: "自动诊断",
    desc: "跨工厂巡检，自动定位收益损失并给出处置建议",
    icon: "bi bi-clipboard2-pulse",
    gradient: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    path: "/microgrid/diagnosis",
  },
  {
    title: "收益归因看板",
    desc: "每笔新增收益拆解、确认状态与事件追溯",
    icon: "bi bi-pie-chart",
    gradient: "linear-gradient(135deg, #2f7de1 0%, #22d3ee 100%)",
    path: "/microgrid/revenue-attribution",
  },
  {
    title: "优化试用调查",
    desc: "1 分钟勾选，专业团队帮你把园区收益做上去",
    icon: "bi bi-clipboard2-check",
    gradient: "linear-gradient(135deg, #0ba360 0%, #3cba92 100%)",
    path: "/microgrid-survey",
  },
];

// 单独突出展示的长条入口
const featureCard = {
  title: "微电网收益模拟",
  desc: "上传电费单与负荷数据，测算储能收益提升",
  icon: "bi bi-calculator",
  path: "/microgrid/simulation",
  tags: ["峰谷套利", "光伏消纳", "需量削减"],
};

const stats = [
  { value: "98.6%", label: "光伏消纳率高达" },
  { value: "2,345 元/天", label: "日套利收益可达", sub: "示例站点" },
  { value: "100%", label: "需量达标率" },
  { value: "3.2 年", label: "储能投资回报周期最快至" },
  { value: "8,765 元/天", label: "综合收益", sub: "某典型站点" },
];

const profitPaths = [
  { title: "光储联动", desc: "动态平衡光伏消纳与储能峰谷套利，提升整体收益" },
  { title: "+需量管控", desc: "削减需量、降低基本电费" },
  {
    title: "+售储联动",
    desc: "融合售电主体利益，降低批发购电成本，平抑波动风险",
  },
];

const panorama = [
  { title: "数据采集与控制", icon: "bi bi-hdd-network" },
  { title: "微电网EMS", icon: "bi bi-cpu" },
  { title: "源网荷储一体化", icon: "bi bi-diagram-3" },
  { title: "虚拟电厂平台", icon: "bi bi-cloud" },
  { title: "零碳园区平台", icon: "bi bi-tree" },
  { title: "运维APP", icon: "bi bi-phone" },
  { title: "DER聚合与运营", icon: "bi bi-link-45deg" },
];

const industries = [
  "学校",
  "医院",
  "市政工程",
  "电子半导体",
  "商业综合体",
  "轨道交通",
  "数据中心",
  "工业",
];

const clientGroups = [
  {
    title: "高校",
    clients:
      "北京大学、暨南大学、中山大学、南昌航空大学、中国人民公安大学、中国政法大学、北京邮电大学…",
  },
  {
    title: "医院",
    clients:
      "中南大学湘雅三医院、北京大学第一医院、山东齐鲁医院、山东大学第二医院、北京304医院、上海红房子医院、中山大学附属第一医院…",
  },
  {
    title: "工业",
    clients:
      "大连西太平洋石化、中泰集团阜康工业园、阳煤集团清徐化工、吉利汽车(珠海)、格力电器、华为、珠海罗西尼…",
  },
  {
    title: "轨道交通/枢纽",
    clients:
      "北京地铁4/5/6号线、广州地铁2/3/5/8号线、上海地铁5/7/9号线、深圳地铁7/9/11号线、浦东机场卫星厅、上海洋山港四期、京沈高铁…",
  },
  {
    title: "数据中心",
    clients:
      "世纪互联、阿里巴巴千岛湖数据中心、万国数据、中国银行/农业银行/中国移动数据中心、富春云…",
  },
  {
    title: "电子半导体",
    clients:
      "厦门天马、京东方集团、惠科集团、广州超视堺、合肥维信诺、中芯国际、厦门联芯…",
  },
  {
    title: "地标建筑",
    clients:
      "北京雁栖湖国际会展中心、港珠澳大桥、上海世博会中国馆、全国人大机关办公楼、国家图书馆、珠海长隆海洋王国、深圳平安金融中心、广州东/西塔…",
  },
];

const globalStats = [
  { value: "90+", label: "业务覆盖国家/地区" },
  { value: "20+", label: "销售办事处" },
  { value: "30+", label: "全球服务网点" },
];

const goPage = (path) => router.push(path);

const scrollToContact = () => {
  const el = document.getElementById("contact");
  el && el.scrollIntoView({ behavior: "smooth" });
};

/* 预约方案咨询：先弹合作热线 */
const showContact = ref(false);

const scrollToPartners = () => {
  const el = document.getElementById("partners");
  el && el.scrollIntoView({ behavior: "smooth" });
};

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

.btn {
  padding: 15px 30px;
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

.btn-primary {
  background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
  color: white;
}

.btn-outline {
  background: transparent;
  color: #0072ff;
  border: 2px solid #0072ff;
}

.btn-outline:hover {
  background: rgba(0, 114, 255, 0.05);
}

.btn-glow {
  box-shadow: 0 0 20px rgba(0, 114, 255, 0.5);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 20px rgba(0, 114, 255, 0.5);
  }
  50% {
    box-shadow: 0 0 30px rgba(0, 114, 255, 0.8);
  }
  100% {
    box-shadow: 0 0 20px rgba(0, 114, 255, 0.5);
  }
}

/* ===== 1. Banner ===== */
.hero-section {
  min-height: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  position: relative;
  overflow: hidden;
  background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
  padding: 60px 40px 40px;
}

.hero-inner {
  position: relative;
  z-index: 5;
  max-width: 900px;
}

.hero-title {
  font-size: 3rem;
  font-weight: 800;
  line-height: 1.2;
  margin-bottom: 16px;
  text-shadow: 0 10px 20px rgba(0, 100, 200, 0.2);
}

.title-line {
  display: block;
  color: #13294b;
}

.hero-subtitle {
  font-size: 1.15rem;
  color: #475569;
  letter-spacing: 1px;
  margin-bottom: 28px;
}

.floating-tag {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 50px;
  font-weight: 600;
  color: #1f3a5f;
  box-shadow: 0 15px 30px -8px rgba(0, 60, 120, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.9);
  animation: float 5s ease-in-out infinite;
  z-index: 10;
}

.floating-tag i {
  color: #0072ff;
  font-size: 1.2rem;
}

.tag-1 {
  top: 12%;
  left: -140px;
  animation-delay: 0s;
}
.tag-2 {
  top: 32%;
  right: -130px;
  animation-delay: 1.5s;
}
.tag-3 {
  top: 55%;
  left: -160px;
  animation-delay: 0.8s;
}

@keyframes float {
  0% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-12px);
  }
  100% {
    transform: translateY(0px);
  }
}

.bg-grid {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image:
    linear-gradient(rgba(0, 100, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 100, 255, 0.03) 1px, transparent 1px);
  background-size: 50px 50px;
  z-index: 1;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  z-index: 0;
}

.orb-1 {
  width: 500px;
  height: 500px;
  top: -200px;
  right: -100px;
  background: radial-gradient(
    circle,
    rgba(0, 200, 255, 0.08) 0%,
    transparent 70%
  );
}

.orb-2 {
  width: 400px;
  height: 400px;
  bottom: -150px;
  left: -100px;
  background: radial-gradient(
    circle,
    rgba(100, 80, 255, 0.08) 0%,
    transparent 70%
  );
}

/* ===== 2. 导航入口卡片 ===== */
.nav-section {
  padding-top: 36px;
}

.nav-section .mg-subtitle {
  margin-bottom: 28px;
}

.nav-cards {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 20px;
}

.nav-card {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 25px;
  padding: 30px 22px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
  transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
  text-decoration: none;
  display: flex;
  flex-direction: column;
}

.nav-card:hover {
  transform: translateY(-8px) scale(1.02);
  box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
  background: rgba(255, 255, 255, 0.85);
}

.card-icon {
  width: 60px;
  height: 60px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  margin-bottom: 18px;
  color: white;
  box-shadow: 0 15px 25px -8px rgba(0, 0, 0, 0.2);
  transition: transform 0.3s ease;
}

.nav-card:hover .card-icon {
  transform: scale(1.1) rotate(3deg);
}

.card-title {
  font-size: 1.15rem;
  font-weight: 700;
  margin-bottom: 10px;
  color: #13294b;
}

.card-desc {
  font-size: 0.88rem;
  line-height: 1.6;
  color: #2d4a74;
  flex: 1;
}

.card-enter {
  margin-top: 14px;
  font-size: 0.88rem;
  font-weight: 600;
  color: #0072ff;
}

/* ===== 突出长条入口：微电网收益模拟 ===== */
.nav-feature {
  position: relative;
  display: flex;
  align-items: center;
  gap: 26px;
  margin-top: 24px;
  padding: 30px 38px;
  border-radius: 25px;
  overflow: hidden;
  isolation: isolate;
  text-decoration: none;
  background: linear-gradient(110deg, #f2f8ff 0%, #e4f0ff 48%, #e8f8ff 100%);
  border: 1px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 18px 40px -20px rgba(0, 90, 200, 0.28);
  transition:
    transform 0.4s cubic-bezier(0.2, 0.9, 0.3, 1),
    box-shadow 0.4s ease;
}

.nav-feature::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(0, 114, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 114, 255, 0.06) 1px, transparent 1px);
  background-size: 42px 42px;
  -webkit-mask-image: radial-gradient(
    ellipse at 32% 50%,
    #000 0%,
    transparent 78%
  );
  mask-image: radial-gradient(ellipse at 32% 50%, #000 0%, transparent 78%);
  pointer-events: none;
}

.nav-feature:hover {
  transform: translateY(-6px);
  box-shadow: 0 30px 55px -22px rgba(0, 90, 200, 0.42);
}

.feature-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
}

.feature-orb-a {
  width: 330px;
  height: 330px;
  top: -150px;
  right: -60px;
  background: radial-gradient(
    circle,
    rgba(0, 198, 255, 0.22) 0%,
    transparent 68%
  );
}

.feature-orb-b {
  width: 260px;
  height: 260px;
  bottom: -160px;
  left: 34%;
  background: radial-gradient(
    circle,
    rgba(102, 126, 234, 0.16) 0%,
    transparent 70%
  );
}

.feature-icon {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  width: 66px;
  height: 66px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  color: #ffffff;
  background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
  box-shadow: 0 14px 26px -12px rgba(0, 114, 255, 0.65);
  transition: transform 0.4s ease;
}

.nav-feature:hover .feature-icon {
  transform: rotate(-6deg) scale(1.06);
}

.feature-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.feature-head {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.feature-title {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: #13294b;
}

.feature-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.feature-tags span {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #0a5fc9;
  background: rgba(0, 114, 255, 0.08);
  border: 1px solid rgba(0, 114, 255, 0.18);
}

.feature-desc {
  margin: 0;
  font-size: 0.95rem;
  letter-spacing: 0.3px;
  color: #4a6280;
}

.feature-cta {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 13px 26px;
  border-radius: 50px;
  background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 700;
  box-shadow: 0 12px 24px -12px rgba(0, 114, 255, 0.7);
  transition:
    gap 0.3s ease,
    transform 0.3s ease,
    box-shadow 0.3s ease;
}

.nav-feature:hover .feature-cta {
  gap: 14px;
  transform: translateX(2px);
  box-shadow: 0 16px 30px -12px rgba(0, 114, 255, 0.8);
}

/* ===== 3. 价值速览 ===== */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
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

.stat-sub {
  color: #8a9bb0;
  font-size: 0.8rem;
  margin-top: 6px;
}

/* ===== 4. 三大收益路径 ===== */
.path-row {
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: 20px;
}

.path-card {
  flex: 1;
  max-width: 380px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 25px;
  padding: 36px 28px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
  transition: all 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
  position: relative;
}

.path-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 30px 50px -15px rgba(0, 100, 200, 0.4);
}

.path-num {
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

.path-title {
  font-size: 1.3rem;
  font-weight: 700;
  color: #13294b;
  margin-bottom: 12px;
}

.path-desc {
  font-size: 0.95rem;
  line-height: 1.7;
  color: #2d4a74;
}

.path-arrow {
  display: flex;
  align-items: center;
  font-size: 1.8rem;
  background: linear-gradient(120deg, #0072ff, #00c6ff);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

/* ===== 5. 全景图流程条 ===== */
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

/* ===== 6. 合作伙伴 ===== */
.industry-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
  margin-bottom: 48px;
}

.industry-tag {
  padding: 10px 22px;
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

.industry-tag:hover {
  border-color: #0072ff;
  color: #0072ff;
  transform: translateY(-3px);
}

.client-groups {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 25px;
  margin-bottom: 48px;
}

.client-group {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 25px;
  padding: 28px 30px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
  transition: all 0.3s;
}

.client-group:hover {
  transform: translateY(-5px);
  box-shadow: 0 25px 45px -15px rgba(0, 100, 200, 0.35);
}

.group-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #13294b;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.group-title i {
  color: #0072ff;
}

.group-clients {
  font-size: 0.92rem;
  line-height: 1.8;
  color: #2d4a74;
  margin: 0;
}

.global-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 25px;
}

.global-stat {
  text-align: center;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  border-radius: 25px;
  padding: 32px 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

/* ===== 响应式 ===== */
@media (max-width: 1200px) {
  .nav-cards {
    grid-template-columns: repeat(4, 1fr);
  }
  .stat-cards {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 992px) {
  .nav-cards {
    grid-template-columns: repeat(3, 1fr);
  }
  .nav-feature {
    flex-wrap: wrap;
    padding: 26px 28px;
    gap: 20px;
  }
  .feature-cta {
    margin-left: auto;
  }
  .stat-cards {
    grid-template-columns: repeat(2, 1fr);
  }
  .client-groups {
    grid-template-columns: 1fr;
  }
  .floating-tag {
    display: none;
  }
  .flow-bar {
    flex-direction: column;
  }
  .flow-line {
    width: 3px;
    height: 30px;
    margin: 6px 0;
  }
  .flow-node {
    min-width: 220px;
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
    font-size: 2.4rem;
  }
  .hero-section {
    padding: 60px 20px;
  }
  .nav-cards {
    grid-template-columns: 1fr;
  }
  .nav-feature {
    flex-direction: column;
    align-items: flex-start;
    padding: 26px 22px;
  }
  .feature-cta {
    width: 100%;
    justify-content: center;
    margin-left: 0;
  }
  .stat-cards {
    grid-template-columns: 1fr;
  }
  .global-stats {
    grid-template-columns: 1fr;
  }
  .path-row {
    flex-direction: column;
    align-items: center;
  }
  .path-arrow {
    transform: rotate(90deg);
  }
  .path-card {
    max-width: 100%;
    width: 100%;
  }
}
</style>
