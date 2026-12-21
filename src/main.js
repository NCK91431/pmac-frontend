import "./assets/main.scss";
import logoUrl from "./assets/logo.svg";
import trinaLogoUrl from "./assets/trina_logo.svg";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
// Font Awesome 自托管（原先从 cdnjs 外链引入，存在完整性校验与 CSP 问题）
import "@fortawesome/fontawesome-free/css/all.min.css";
import { createApp } from "vue";
import ElementPlus from "element-plus";
import "element-plus/dist/index.css";
import zhCn from "element-plus/dist/locale/zh-cn.mjs";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import i18n from "./locales"; // 导入 i18n 配置

// 动态设置标题和favicon
const isTrina = import.meta.env.VITE_COMPANY === 'trina';
document.title = isTrina ? '星火平台' : 'Pilot 星火平台';

// 动态设置favicon
const favicon = document.querySelector('link[rel="icon"]');
if (favicon) {
    favicon.href = isTrina ? trinaLogoUrl : logoUrl;
}

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);
app.use(ElementPlus, {
    locale: zhCn,
});
app.use(i18n); // 使用 i18n 插件
app.mount("#app");
