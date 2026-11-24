<template>
  <div ref="root" class="energy-ad">
    <!-- 背景装饰网格与光效 -->
    <div class="ad-bg-grid"></div>
    <div class="ad-bg-glow"></div>

    <div class="ad-container">
      <!-- 核心模块网格 -->
      <div class="features-grid">
        <!-- 独立卡片：微电网收益模拟 -->
        <div
          v-for="(item, idx) in features"
          :key="idx"
          class="feature-item"
          :data-index="idx"
        >
          <!-- 图标区（渐变底+图标） -->
          <div class="icon-frame">
            <i :class="['bi', item.icon]"></i>
            <!-- 微光晕 -->
            <div class="icon-glow"></div>
          </div>

          <h3 class="feature-title" v-html="item.title"></h3>
          <p class="feature-desc">{{ item.desc }}</p>

          <!-- 立刻开始按钮（带箭头） -->
          <div class="action-wrap">
            <button class="btn-start" @click="$emit('jump', `${item.tag}`)">
              <span>立刻开始</span>
              <i class="bi bi-arrow-right-short"></i>
            </button>
          </div>

          <!-- 科技感装饰小点 -->
          <div class="corner-dot"></div>
          <div class="corner-line"></div>
        </div>

        <!-- 长卡片：测算服务（合并四个测算入口） -->
        <div class="feature-item service-card">
          <div class="service-header">
            <h3 class="feature-title">测算服务</h3>
            <p class="service-header-desc">
              一站式完成负荷、光伏、电价与容量的测算分析
            </p>
          </div>

          <div class="service-grid">
            <div
              v-for="(service, sIdx) in services"
              :key="sIdx"
              class="service-item"
              role="button"
              tabindex="0"
              @click="$emit('jump', `${service.tag}`)"
              @keydown.enter="$emit('jump', `${service.tag}`)"
            >
              <div class="service-icon">
                <i :class="['bi', service.icon]"></i>
              </div>

              <div class="service-text">
                <span class="service-name">{{ service.title }}</span>
                <span class="service-desc">{{ service.desc }}</span>
              </div>

              <i class="bi bi-arrow-right service-arrow"></i>
            </div>
          </div>

          <!-- 科技感装饰小点 -->
          <div class="corner-dot"></div>
          <div class="corner-line"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import gsap from "gsap";

// 根节点ref，用于限定gsap查找范围
const root = ref(null);

defineEmits(["jump", "showComingSoon"]);

// 独立模块数据
const features = [
  {
    icon: "bi-calculator-fill", // 微电网收益模拟
    title: "微电网收益模拟",
    desc: "上传电费单与负荷数据，测算储能优化调度的收益提升",
    tag: "microgrid-sim",
  },
];

// 测算服务下的四个入口
const services = [
  {
    icon: "bi-lightning-charge-fill",
    title: "负荷预测",
    desc: "日前负荷预测，助力交易申报",
    tag: "load",
  },
  {
    icon: "bi-sun-fill",
    title: "光伏发电预测",
    desc: "自适应模型，高精度发电预测",
    tag: "elec",
  },
  {
    icon: "bi-bar-chart-steps",
    title: "节点电价查询",
    desc: "各地区、各节点电价数据查询",
    tag: "price-analysis",
  },
  {
    icon: "bi-battery-charging",
    title: "光储定容",
    desc: "光伏储能容量优化与经济性分析",
    tag: "light",
  },
];

onMounted(() => {
  const el = root.value;

  // 1. 卡片交错淡入 + 向上移动 (GSAP核心动画)
  gsap.from(el.querySelectorAll(".feature-item"), {
    y: 40,
    opacity: 0,
    duration: 0.9,
    stagger: 0.12,
    ease: "back.out(1.2)",
    clearProps: "opacity,transform", // 动画结束后清除内联样式，保持CSS默认
  });

  // 2. 测算服务入口依次淡入
  gsap.from(el.querySelectorAll(".service-item"), {
    y: 20,
    opacity: 0,
    duration: 0.6,
    delay: 0.3,
    stagger: 0.08,
    ease: "power2.out",
    clearProps: "opacity,transform",
  });

  // 3. 为每个按钮添加悬浮动画 (GSAP交互)
  const buttons = el.querySelectorAll(".btn-start");
  buttons.forEach((btn) => {
    btn.addEventListener("mouseenter", (e) => {
      gsap.to(btn, {
        scale: 1.05,
        backgroundColor: "#ffffff",
        borderColor: "transparent",
        boxShadow: "0 10px 25px -8px rgba(0, 102, 255, 0.5)",
        duration: 0.2,
        ease: "power1.out",
      });
      // 箭头右移
      const arrow = btn.querySelector(".bi-arrow-right-short");
      if (arrow) {
        gsap.to(arrow, {
          x: 5,
          duration: 0.2,
          ease: "power1.out",
        });
      }
    });
    btn.addEventListener("mouseleave", (e) => {
      gsap.to(btn, {
        scale: 1,
        backgroundColor: "rgba(255,255,255,0.8)",
        borderColor: "rgba(0,153,255,0.3)",
        boxShadow: "0 4px 12px rgba(0,51,102,0.08)",
        duration: 0.2,
        ease: "power1.in",
      });
      const arrow = btn.querySelector(".bi-arrow-right-short");
      if (arrow) {
        gsap.to(arrow, {
          x: 0,
          duration: 0.2,
          ease: "power1.in",
        });
      }
    });
  });

  // 4. 图标微弱浮动动画 (增加呼吸感)
  gsap.to(el.querySelectorAll(".icon-frame, .service-icon"), {
    y: -3,
    duration: 2,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
    stagger: 0.1,
  });
});
</script>

<style lang="scss" scoped>
// 引入 bootstrap-icons (确保依赖中存在)
@import "bootstrap-icons/font/bootstrap-icons.css";

.energy-ad {
  position: relative;
  width: 100%;
  min-width: 1200px; /* 保证大屏并排 */
  padding: 60px 40px 80px;
  background: linear-gradient(145deg, #f4f7fc 0%, #eef2f6 100%);
  overflow: hidden;
  font-family:
    "Inter",
    system-ui,
    -apple-system,
    "Segoe UI",
    Roboto,
    sans-serif;

  // 背景科技网格 (极淡)
  .ad-bg-grid {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-image:
      linear-gradient(rgba(0, 153, 255, 0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0, 153, 255, 0.03) 1px, transparent 1px);
    background-size: 50px 50px;
    pointer-events: none;
    z-index: 0;
  }

  // 大光晕
  .ad-bg-glow {
    position: absolute;
    top: -30%;
    left: -10%;
    width: 120%;
    height: 80%;
    background: radial-gradient(
      circle at 30% 50%,
      rgba(0, 180, 255, 0.08),
      transparent 60%
    );
    filter: blur(60px);
    pointer-events: none;
    z-index: 0;
  }

  .ad-container {
    position: relative;
    max-width: 1400px;
    margin: 0 auto;
    z-index: 2;
  }

  // 头部样式
  .ad-header {
    text-align: center;
    margin-bottom: 60px;
    position: relative;

    .main-title {
      font-size: 64px;
      font-weight: 700;
      letter-spacing: -0.02em;
      margin: 0 0 16px;
      line-height: 1.2;
      text-shadow: 0 2px 10px rgba(0, 102, 255, 0.2);

      .title-gradient {
        background: linear-gradient(135deg, #0b1e33, #1d4e8f, #0f2b4f);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        position: relative;
        display: inline-block;
        &::after {
          content: "";
          position: absolute;
          bottom: -8px;
          left: 20%;
          width: 60%;
          height: 2px;
          background: linear-gradient(
            90deg,
            transparent,
            #0099ff,
            #66ccff,
            #0099ff,
            transparent
          );
          border-radius: 2px;
          opacity: 0.6;
        }
      }
    }

    .subtitle {
      font-size: 16px;
      font-weight: 400;
      color: #2c3e50;
      background: rgba(255, 255, 255, 0.6);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      display: inline-block;
      padding: 12px 32px;
      border-radius: 60px;
      box-shadow: 0 2px 15px rgba(0, 51, 102, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.8);
      white-space: nowrap;
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none; /* 隐藏滚动条但保持可滚动（若溢出） */
      &::-webkit-scrollbar {
        display: none;
      }
      letter-spacing: 0.02em;
      line-height: 1.5;
      margin: 0 auto;
    }

    .title-underline {
      width: 120px;
      height: 3px;
      background: linear-gradient(90deg, #0099ff, #a0d8ff, #0099ff);
      margin: 20px auto 0;
      border-radius: 3px;
      opacity: 0.5;
    }
  }

  // 网格布局：独立卡片 + 测算服务长卡片
  .features-grid {
    display: grid;
    grid-template-columns: minmax(300px, 0.85fr) 2.15fr;
    gap: 24px;
    margin-top: 20px;
  }

  // 单个模块 — 极淡玻璃卡片，弱化边界
  .feature-item {
    position: relative;
    background: rgba(255, 255, 255, 0.55);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border-radius: 48px 24px 48px 24px;
    padding: 32px 22px 40px;
    transition: all 0.2s ease;
    box-shadow:
      0 15px 35px -15px rgba(0, 51, 102, 0.1),
      inset 0 0 0 1px rgba(255, 255, 255, 0.9);
    border: 1px solid rgba(255, 255, 255, 0.6);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;

    // 隐藏卡片直角感 — 柔和
    &::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      padding: 1px;
      background: linear-gradient(
        145deg,
        rgba(0, 153, 255, 0.2),
        rgba(0, 204, 255, 0.05)
      );
      -webkit-mask:
        linear-gradient(#fff 0 0) content-box,
        linear-gradient(#fff 0 0);
      mask:
        linear-gradient(#fff 0 0) content-box,
        linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }

    // 装饰角
    .corner-dot {
      position: absolute;
      bottom: 16px;
      right: 20px;
      width: 8px;
      height: 8px;
      background: #0099ff;
      border-radius: 50%;
      filter: blur(2px);
      opacity: 0.5;
    }
    .corner-line {
      position: absolute;
      top: 20px;
      right: 24px;
      width: 30px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #66ccff, #0099ff);
      transform: rotate(30deg);
      opacity: 0.3;
    }

    // 图标
    .icon-frame {
      position: relative;
      width: 68px;
      height: 68px;
      border-radius: 30% 70% 70% 30% / 30% 55% 45% 70%;
      background: linear-gradient(145deg, #0099ff, #3d7eff, #00ccff);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 24px;
      box-shadow: 0 15px 25px -10px rgba(0, 102, 255, 0.4);
      transition: transform 0.3s;

      i {
        font-size: 36px;
        color: white;
        filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.1));
        line-height: 1;
      }

      .icon-glow {
        position: absolute;
        inset: -6px;
        background: radial-gradient(
          circle at 30% 30%,
          rgba(255, 255, 255, 0.7),
          transparent 70%
        );
        opacity: 0.6;
        border-radius: inherit;
        z-index: -1;
      }
    }

    // 标题
    .feature-title {
      font-size: 22px;
      font-weight: 700;
      margin: 0 0 12px;
      color: #0a2540;
      letter-spacing: -0.01em;
      line-height: 1.3;
      position: relative;
      display: inline-block;
      background: linear-gradient(135deg, #112b4f, #1b4a7a);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      text-shadow: 0 2px 5px rgba(0, 119, 255, 0.15);

      :deep(sup) {
        font-size: 0.7em;
        background: linear-gradient(145deg, #ffb347, #ff7e5f);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        font-weight: 600;
      }
    }

    // 描述文字
    .feature-desc {
      font-size: 15px;
      line-height: 1.5;
      color: #1e3b5c;
      margin: 0 0 30px;
      flex: 1;
      font-weight: 400;
      opacity: 0.85;
      letter-spacing: 0.02em;
    }

    // 按钮区域
    .action-wrap {
      width: 100%;
      margin-top: auto;
    }

    .btn-start {
      background: rgba(255, 255, 255, 0.8);
      border: 1px solid rgba(0, 153, 255, 0.3);
      border-radius: 40px;
      padding: 12px 20px;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 16px;
      font-weight: 600;
      color: #005c99;
      cursor: pointer;
      transition: none; /* 交给gsap */
      box-shadow: 0 4px 12px rgba(0, 51, 102, 0.08);
      backdrop-filter: blur(4px);
      letter-spacing: 0.03em;

      span {
        background: linear-gradient(145deg, #0066aa, #0099ff);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        font-weight: 600;
      }

      i {
        font-size: 22px;
        color: #0099ff;
        transition: none;
      }

      // 去掉默认outline
      &:focus-visible {
        outline: 2px solid #0099ff;
        outline-offset: 2px;
      }
    }

    // hover时增加轻微提升 (css辅助, 但主要gsap)
    &:hover {
      .icon-frame {
        // 留一个微小css效果，gsap负责更细腻的变化
        filter: brightness(1.05);
      }
    }
  }

  // 第一个图标特殊微调
  .feature-item:first-child .icon-frame {
    background: linear-gradient(145deg, #0088ff, #306cff, #3e9eff);
  }

  /* ============ 测算服务长卡片 ============ */
  .service-card {
    padding: 32px 32px 44px;

    .service-header {
      width: 100%;
      margin-bottom: 24px;

      .feature-title {
        margin-bottom: 10px;

        &::after {
          content: "";
          display: block;
          width: 46px;
          height: 3px;
          margin-top: 10px;
          border-radius: 3px;
          background: linear-gradient(90deg, #0099ff, #66ccff);
        }
      }

      .service-header-desc {
        margin: 0;
        font-size: 14px;
        line-height: 1.5;
        color: #47627f;
        opacity: 0.85;
        letter-spacing: 0.02em;
      }
    }

    .service-grid {
      width: 100%;
      flex: 1;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      align-content: center;
    }

    .service-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.62);
      border: 1px solid rgba(0, 153, 255, 0.12);
      box-shadow: 0 6px 18px -12px rgba(0, 51, 102, 0.18);
      cursor: pointer;
      transition:
        transform 0.25s ease,
        box-shadow 0.25s ease,
        border-color 0.25s ease,
        background 0.25s ease;

      &:hover,
      &:focus-visible {
        outline: none;
        transform: translateY(-3px);
        background: rgba(255, 255, 255, 0.9);
        border-color: rgba(0, 153, 255, 0.4);
        box-shadow: 0 14px 28px -14px rgba(0, 102, 255, 0.45);

        .service-name {
          color: #0099ff;
          text-decoration: underline;
          text-underline-offset: 4px;
        }

        .service-arrow {
          opacity: 1;
          transform: translateX(3px);
        }
      }

      .service-icon {
        flex: none;
        width: 46px;
        height: 46px;
        border-radius: 30% 70% 70% 30% / 30% 55% 45% 70%;
        background: linear-gradient(145deg, #0099ff, #3d7eff, #00ccff);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 18px -10px rgba(0, 102, 255, 0.45);

        i {
          font-size: 22px;
          color: #fff;
          line-height: 1;
          filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.12));
        }
      }

      .service-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .service-name {
        font-size: 15px;
        font-weight: 600;
        color: #0a2540;
        letter-spacing: 0.01em;
        transition:
          color 0.2s ease,
          text-decoration-color 0.2s ease;
      }

      .service-desc {
        font-size: 12px;
        line-height: 1.4;
        color: #5b7591;
      }

      .service-arrow {
        margin-left: auto;
        font-size: 18px;
        color: #0099ff;
        opacity: 0;
        transform: translateX(0);
        transition:
          opacity 0.25s ease,
          transform 0.25s ease;
      }
    }
  }
}
</style>
