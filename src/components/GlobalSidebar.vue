<template>
  <div
    class="global-sidebar"
    @mouseenter="isExpanded = true"
    @mouseleave="isExpanded = false"
  >
    <div class="icon-bar">
      <i class="bi" :class="isExpanded ? 'bi-arrow-left' : 'bi-list'" />
      <div class="icon-group">
        <template v-for="(config, module) in sidebarMenu" :key="module">
          <div
            v-if="canAccessModule(config)"
            class="nav-icon"
            :title="config.title"
          >
            <i :class="'bi ' + config.icon" />
          </div>
        </template>
      </div>
    </div>

    <transition name="slide">
      <div v-show="isExpanded" class="sidebar-panel">
        <div class="panel-header">功能导航</div>
        <div class="panel-body">
          <div
            v-for="(config, module) in sidebarMenu"
            :key="module"
            class="nav-section"
          >
            <template v-if="canAccessModule(config)">
              <div class="nav-section-title" @click="toggleCollapse(module)">
                <i :class="'bi ' + config.icon" />
                <span>{{ config.title }}</span>
                <span v-if="config.vip" class="vip-badge">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M2 6.5l3 3 3-5 3 5 3-3-1.5 7h-9L2 6.5z"
                      fill="currentColor"
                    />
                  </svg>
                  VIP
                </span>
                <span v-if="config.permission" class="internal-badge"
                  >仅内部</span
                >
                <i
                  class="bi bi-chevron-down collapse-arrow"
                  :class="{ rotated: collapsedModules[module] }"
                />
              </div>
              <div v-show="!collapsedModules[module]" class="nav-children">
                <template
                  v-for="child in getVisibleChildren(config)"
                  :key="child.title"
                >
                  <div
                    v-if="child.children && child.children.length"
                    class="nav-subgroup"
                  >
                    <div
                      class="nav-subgroup-title"
                      @click="toggleSubgroup(child)"
                    >
                      <i v-if="child.icon" :class="'bi ' + child.icon" />
                      <span>{{ child.title }}</span>
                      <span v-if="child.permission" class="internal-badge"
                        >仅内部</span
                      >
                      <i
                        class="bi bi-chevron-down subgroup-arrow"
                        :class="{ rotated: collapsedSubgroups[child.title] }"
                      />
                    </div>
                    <div
                      v-show="!collapsedSubgroups[child.title]"
                      class="nav-children lvl3-children"
                    >
                      <div
                        v-for="item in getVisibleChildren(child)"
                        :key="item.title"
                        class="nav-child-item lvl3"
                        :class="{ active: isActive(item) }"
                        @click="handleNavigate(item)"
                      >
                        <span>{{ item.title }}</span>
                        <span v-if="item.permission" class="internal-badge"
                          >仅内部</span
                        >
                      </div>
                    </div>
                  </div>
                  <div
                    v-else
                    class="nav-child-item"
                    :class="{ active: isActive(child) }"
                    @click="handleNavigate(child)"
                  >
                    <span>{{ child.title }}</span>
                    <span v-if="child.permission" class="internal-badge"
                      >仅内部</span
                    >
                  </div>
                </template>
              </div>
            </template>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, inject, computed, watch } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();
const user = inject("user");
const headerHeight = inject("headerHeight", ref(0));

const isExpanded = ref(false);
const collapsedModules = ref({});
const collapsedSubgroups = ref({});

const isActive = (item) => {
  const route = router.currentRoute.value;
  return route.path === item.route || route.meta?.activeMenu === item.route;
};

const toggleSubgroup = (group) => {
  collapsedSubgroups.value[group.title] = !collapsedSubgroups.value[group.title];
};

const sidebarMenu = computed(() => {
  return router.$sidebarMenuConfig || {};
});

const canAccessModule = (config) => {
  if (!config.permission) {
    return true;
  }
  const userRole = user.value?.role;
  // 仅 internal 角色可访问标记为 internal 的模块
  if (config.permission === "internal") {
    return userRole === "internal";
  }
  return userRole === config.permission;
};

const getVisibleChildren = (config) => {
  // 子项同样按 permission 过滤（如发票管理仅 internal 可见）
  return (config.children || []).filter((child) => canAccessModule(child));
};

const initCollapsed = () => {
  const menu = sidebarMenu.value;
  const state = {};
  for (const key of Object.keys(menu)) {
    state[key] = true;
  }
  collapsedModules.value = state;
};

initCollapsed();

watch(
  () => router.currentRoute.value,
  (route) => {
    const path = route.path;
    const menu = sidebarMenu.value;
    const containsRoute = (children) =>
      (children || []).some(
        (child) =>
          child.route === path ||
          route.meta?.activeMenu === child.route ||
          containsRoute(child.children),
      );
    for (const [module, config] of Object.entries(menu)) {
      if (!canAccessModule(config)) continue;
      if (containsRoute(config.children)) {
        expandOnly(module);
        return;
      }
    }
    const routeModule = route.meta?.module;
    if (routeModule && menu[routeModule]) {
      expandOnly(routeModule);
    }
  },
  { immediate: true },
);

const expandOnly = (module) => {
  for (const key of Object.keys(collapsedModules.value)) {
    collapsedModules.value[key] = key !== module;
  }
};

const toggleCollapse = (module) => {
  if (collapsedModules.value[module]) {
    expandOnly(module);
  } else {
    collapsedModules.value[module] = true;
  }
};

const handleNavigate = (child) => {
  if (!child.route) return;

  // 电价分析等会员页面由路由守卫（requiresMembership）软拦截并弹出会员引导弹窗，此处直接进入
  router.push(child.route).then(() => {
    if (child.anchor) {
      setTimeout(() => {
        const element =
          document.querySelector(`.${child.anchor}`) ||
          document.getElementById(child.anchor);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 300);
    }
  });
};
</script>

<style scoped>
.global-sidebar {
  position: fixed;
  left: 0;
  top: v-bind("headerHeight + 'px'");
  height: calc(100vh - v-bind("headerHeight + 'px'"));
  z-index: 1000;
  display: flex;
}

.icon-bar {
  width: 48px;
  height: 100%;
  background: rgba(15, 23, 42, 0.92);
  backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 0;
  gap: 4px;
  border-right: 1px solid rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
  cursor: default;
}

.icon-bar .bi-list,
.icon-bar .bi-arrow-left {
  font-size: 18px;
  color: white;
  margin-bottom: 16px;
  padding: 4px;
  cursor: default;
}

.icon-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.nav-icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.15s;
}

.nav-icon:hover {
  color: white;
  background: rgba(255, 255, 255, 0.06);
}

.sidebar-panel {
  position: absolute;
  left: 48px;
  top: 0;
  width: 260px;
  height: 100%;
  background: rgba(15, 23, 42, 0.95);
  backdrop-filter: blur(16px);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  box-shadow: 8px 0 32px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.panel-header {
  padding: 14px 20px;
  color: #64748b;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
}

.nav-section {
  padding: 4px 0;
}

.nav-section + .nav-section {
  border-top: 1px solid rgba(255, 255, 255, 0.04);
  margin-top: 4px;
  padding-top: 8px;
}

.nav-section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  color: white;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}

.nav-section-title:hover {
  background: rgba(255, 255, 255, 0.04);
}

.nav-section-title .bi {
  font-size: 16px;
  width: 20px;
  text-align: center;
  color: #94a3b8;
}

.internal-badge {
  background: rgba(239, 68, 68, 0.15);
  color: #ef4444;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  margin-left: 4px;
}

.vip-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: 6px;
  padding: 1px 7px 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.4;
  color: #4a3204;
  background: linear-gradient(135deg, #fbe08f, #f2c14e 45%, #dca337);
  border: 1px solid rgba(212, 175, 55, 0.55);
  box-shadow: 0 2px 8px rgba(220, 163, 55, 0.4);
  overflow: hidden;
  flex-shrink: 0;
}

.vip-badge::before {
  content: "";
  position: absolute;
  top: 0;
  left: 10%;
  right: 10%;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, #fff6d8, transparent);
}

.collapse-arrow {
  margin-left: auto;
  font-size: 12px;
  color: #64748b;
  transition: transform 0.2s;
}

.collapse-arrow.rotated {
  transform: rotate(-180deg);
}

.nav-children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 2px 0 6px 0;
}

.nav-child-item {
  padding: 6px 12px 6px 50px;
  border-radius: 6px;
  cursor: pointer;
  color: #cbd5e1;
  font-size: 13px;
  transition: all 0.15s;
  margin: 0 8px;
}

.nav-child-item:hover {
  background: rgba(59, 130, 246, 0.12);
  color: white;
}

.nav-child-item.active {
  background: rgba(59, 130, 246, 0.2);
  color: white;
  font-weight: 500;
}

.nav-subgroup {
  margin: 4px 8px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.03);
}

.nav-subgroup-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 14px;
  color: #e2e8f0;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 7px;
  transition: background 0.15s;
}

.nav-subgroup-title:hover {
  background: rgba(255, 255, 255, 0.04);
}

.nav-subgroup-title > .bi:first-child {
  font-size: 14px;
  color: #94a3b8;
}

.subgroup-arrow {
  margin-left: auto;
  font-size: 11px;
  color: #64748b;
  transition: transform 0.2s;
}

.subgroup-arrow.rotated {
  transform: rotate(-180deg);
}

.lvl3-children {
  padding: 1px 0 5px;
}

.nav-child-item.lvl3 {
  padding-left: 30px;
  font-size: 12.5px;
  margin: 0 4px;
}

.nav-child-item.lvl3::before {
  content: "";
  display: inline-block;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #475569;
  margin-right: 8px;
  vertical-align: middle;
}

.nav-child-item.lvl3.active::before {
  background: #60a5fa;
}

.slide-enter-active,
.slide-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.slide-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}

.slide-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
</style>
