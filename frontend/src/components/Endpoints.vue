<template>
  <section class="endpoints-section">
    <h2 class="section-title">
      <Code2 :size="28" />
      <span>API Endpoints</span>
    </h2>

    <div class="endpoint-card" v-for="(endpoint, index) in endpoints" :key="index">
      <span class="method" :class="endpoint.method.toLowerCase()">{{ endpoint.method }}</span>
      <span class="endpoint-path">{{ endpoint.path }}</span>
      <span class="endpoint-desc">{{ endpoint.desc }}</span>
    </div>
  </section>
</template>

<script setup>
import { Code2 } from 'lucide-vue-next'

const endpoints = [
  { method: 'GET', path: '/api/v1/mirrors', desc: '查询所有支持的服务端' },
  { method: 'GET', path: '/api/v1/server/:name', desc: '查询特定服务端简介' },
  { method: 'GET', path: '/api/v1/categories', desc: '查询服务端分类' },
  { method: 'GET', path: '/api/v1/server/:name/versions', desc: '查询支持的 MC 版本' },
  { method: 'GET', path: '/api/v1/server/:name/builds/:version', desc: '获取所有构建信息' },
  { method: 'GET', path: '/api/v1/server/:name/download/:version', desc: '获取下载地址' },
  { method: 'GET', path: '/api/v1/stats', desc: '获取统计信息' },
  { method: 'GET', path: '/api/v1/health', desc: '健康检查' },
  { method: 'POST', path: '/api/v1/scrape', desc: '触发数据爬取' }
]
</script>

<style scoped>
.endpoints-section {
  animation: fadeInUp 0.8s ease-out 0.2s both;
  margin-bottom: 60px;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 1.6rem;
  font-weight: 600;
  color: white;
  margin-bottom: 32px;
}

.section-title svg {
  color: rgba(255, 255, 255, 0.7);
}

.endpoint-card {
  background: rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(20px);
  border-radius: 14px;
  padding: 18px 22px;
  margin-bottom: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  gap: 16px;
  transition: all 0.3s ease;
}

.endpoint-card:hover {
  background: rgba(255, 255, 255, 0.1);
  transform: translateX(6px);
}

.method {
  background: rgba(255, 255, 255, 0.1);
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  color: white;
  min-width: 56px;
  text-align: center;
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.method.get {
  background: rgba(34, 197, 94, 0.25);
  color: rgb(134, 239, 172);
}

.method.post {
  background: rgba(59, 130, 246, 0.25);
  color: rgb(147, 197, 253);
}

.endpoint-path {
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.9rem;
  flex: 1;
}

.endpoint-desc {
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.85rem;
  min-width: 140px;
  text-align: right;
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

@media (max-width: 768px) {
  .endpoint-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .endpoint-desc {
    text-align: left;
  }
}
</style>
