<template>
  <div class="features-grid">
    <div class="feature-card" v-for="(feature, index) in features" :key="index">
      <div class="feature-icon">
        <component :is="feature.icon" :size="28" />
      </div>
      <h3 class="feature-title">{{ feature.title }}</h3>
      <p class="feature-desc">{{ feature.desc }}</p>
    </div>
  </div>
</template>

<script setup>
import { Zap, Database, RefreshCw, Layers, Shield, BookOpen } from 'lucide-vue-next'

const features = [
  {
    icon: Zap,
    title: '高性能聚合',
    desc: '自动爬取 7 个数据源，包括 PaperMC、PurpurMC、Fabric、MSLMC 等'
  },
  {
    icon: Database,
    title: '极速响应',
    desc: '基于 SQLite 本地缓存，毫秒级响应速度，支持高并发访问'
  },
  {
    icon: RefreshCw,
    title: '智能缓存',
    desc: '每日自动更新一次，同一天内使用缓存数据，减少源站压力'
  },
  {
    icon: Layers,
    title: '丰富数据',
    desc: '提供 30+ 种服务端类型，覆盖原版、模组、代理等所有类别'
  },
  {
    icon: Shield,
    title: '安全可靠',
    desc: '提供 SHA256/MD5 校验和，确保下载文件的完整性和安全性'
  },
  {
    icon: BookOpen,
    title: '开放文档',
    desc: '完整的 API 文档，支持所有主流编程语言调用'
  }
]
</script>

<style scoped>
.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 20px;
  margin-bottom: 60px;
}

.feature-card {
  background: rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  padding: 28px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: all 0.3s ease;
  animation: fadeInUp 0.8s ease-out;
}

.feature-card:hover {
  background: rgba(255, 255, 255, 0.1);
  transform: translateY(-6px);
  border-color: rgba(255, 255, 255, 0.15);
}

.feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  color: rgba(255, 255, 255, 0.85);
  margin-bottom: 18px;
}

.feature-title {
  font-size: 1.2rem;
  font-weight: 600;
  color: white;
  margin-bottom: 10px;
}

.feature-desc {
  color: rgba(255, 255, 255, 0.6);
  line-height: 1.6;
  font-size: 0.9rem;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
