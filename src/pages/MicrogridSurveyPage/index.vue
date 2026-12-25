<template>
  <div class="survey-page">
    <div class="survey-hero">
      <div class="hero-inner">
        <span class="hero-badge">
          <i class="bi bi-clipboard2-check"></i>
          工商业微电网优化
        </span>
        <h1>勾 9 个选项，专业团队帮你把收益做上去</h1>
        <p>
          不用电费单、不用接系统，1
          分钟勾完。提交后我们会联系你，安排专人服务园区。
        </p>
        <div class="hero-tags">
          <span><i class="bi bi-check2-square"></i> 只要 9 个勾选</span>
          <span><i class="bi bi-stopwatch"></i> 约 1 分钟</span>
          <span><i class="bi bi-people"></i> 专人跟进</span>
        </div>
        <div v-if="wxHint" class="wx-hint">
          <i class="bi bi-info-circle"></i>{{ wxHint }}
        </div>
      </div>
    </div>

    <div class="survey-container">
      <el-tabs v-model="activeTab" class="survey-tabs">
        <el-tab-pane label="填写问卷" name="form">
          <SurveyForm
            :identity-label="identityLabel"
            :has-identity="hasIdentity"
            @submitted="onSubmitted"
            @view-records="viewMine"
          />
        </el-tab-pane>
        <el-tab-pane label="我的提交" name="mine" lazy>
          <RecordsTable mode="mine" :refresh-key="refreshKey" />
        </el-tab-pane>
        <el-tab-pane v-if="isInternal" label="全部记录" name="all" lazy>
          <RecordsTable mode="all" :refresh-key="refreshKey" />
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import SurveyForm from "./SurveyForm.vue";
import RecordsTable from "./RecordsTable.vue";
import {
  getWxIdentity,
  handleWechatCallback,
  hasOAuthTried,
  isWechatBrowser,
  markOAuthTried,
  startWechatOAuth,
} from "./identity";

const activeTab = ref("form");
const refreshKey = ref(0);
const wxHint = ref("");
const wxIdentity = ref(getWxIdentity());

const userInfo = (() => {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "null");
  } catch (error) {
    return null;
  }
})();

const isInternal = computed(() =>
  Boolean(userInfo && userInfo.role === "internal"),
);

const identityLabel = computed(() => {
  const wx = wxIdentity.value;
  if (wx && wx.nickname) return `微信：${wx.nickname}`;
  if (userInfo && userInfo.name) return `已登录：${userInfo.name}`;
  return "匿名填写";
});

// 已登录或已拿到微信授权票据时，联系人信息免填
const hasIdentity = computed(() =>
  Boolean(
    (userInfo && (userInfo.id || userInfo.name)) ||
    (wxIdentity.value && wxIdentity.value.wx_ticket),
  ),
);

function onSubmitted() {
  refreshKey.value += 1;
}

function viewMine() {
  activeTab.value = "mine";
  refreshKey.value += 1;
}

onMounted(async () => {
  const handled = await handleWechatCallback();
  wxIdentity.value = getWxIdentity();

  if (!handled && isWechatBrowser() && !getWxIdentity() && !hasOAuthTried()) {
    markOAuthTried();
    const started = await startWechatOAuth();
    if (!started) {
      wxHint.value =
        "未获取到微信身份，仍可匿名提交；如需关联微信，请在公众号内重新打开本页。";
    }
  }
});
</script>

<style scoped>
.survey-page {
  min-height: 100vh;
  padding: 28px 24px 60px;
  background:
    radial-gradient(
      circle at 12% 0%,
      rgba(0, 198, 255, 0.12) 0%,
      transparent 42%
    ),
    radial-gradient(
      circle at 88% 8%,
      rgba(102, 126, 234, 0.1) 0%,
      transparent 46%
    ),
    linear-gradient(160deg, #f4f9ff 0%, #eef4fb 55%, #f6faff 100%);
  box-sizing: border-box;
}

.survey-hero {
  max-width: 1080px;
  margin: 0 auto 18px;
}

.hero-inner {
  position: relative;
  padding: 34px 38px;
  border-radius: 24px;
  background: linear-gradient(120deg, #ffffff 0%, #f2f9ff 60%, #e8f5ff 100%);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 18px 40px -28px rgba(19, 41, 75, 0.5);
  overflow: hidden;
}

.hero-inner::after {
  content: "";
  position: absolute;
  right: -80px;
  top: -90px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(0, 198, 255, 0.16) 0%,
    transparent 68%
  );
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(47, 125, 225, 0.1);
  color: #2f6fd0;
  font-size: 12px;
  font-weight: 600;
}

.hero-inner h1 {
  margin: 14px 0 10px;
  font-size: 32px;
  font-weight: 800;
  color: #13294b;
  letter-spacing: 0.4px;
  line-height: 1.3;
}

.hero-inner p {
  margin: 0;
  color: #5a6b8c;
  font-size: 15px;
  line-height: 1.6;
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.hero-tags span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid rgba(47, 125, 225, 0.18);
  color: #2f6fd0;
  font-size: 13px;
  font-weight: 600;
}

.wx-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding: 8px 12px;
  border-radius: 10px;
  background: #fff8ec;
  border: 1px solid #ffe2b8;
  color: #b45309;
  font-size: 12.5px;
}

.survey-container {
  max-width: 1080px;
  margin: 0 auto;
  padding: 8px 22px 26px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(6px);
}

.survey-tabs :deep(.el-tabs__header) {
  margin-bottom: 18px;
}

.survey-tabs :deep(.el-tabs__item) {
  font-size: 15px;
  font-weight: 600;
  color: #5a6b8c;
}

.survey-tabs :deep(.el-tabs__item.is-active) {
  color: #2f6fd0;
}

.survey-tabs :deep(.el-tabs__active-bar) {
  background: linear-gradient(90deg, #00c6ff, #2f6fd0);
}

@media (max-width: 768px) {
  .survey-page {
    padding: 16px 12px 40px;
  }
  .hero-inner {
    padding: 24px 20px;
  }
  .hero-inner h1 {
    font-size: 22px;
  }
  .survey-container {
    padding: 6px 12px 18px;
  }
}
</style>
