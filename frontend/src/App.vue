<template>
  <div class="app">
    <div class="bg-image" :style="{ backgroundImage: bgUrl ? `url(${bgUrl})` : 'none' }"></div>
    <div class="bg-overlay"></div>

    <div class="container">
      <Header />
      <Stats :stats="stats" />
      <Features />
      <Endpoints />
      <Footer />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import Header from './components/Header.vue'
import Stats from './components/Stats.vue'
import Features from './components/Features.vue'
import Endpoints from './components/Endpoints.vue'
import Footer from './components/Footer.vue'

const stats = ref({
  servers: 0,
  versions: 0,
  builds: 0,
  lastScrapeDate: null
})

const bgUrl = ref('')

const loadBackground = async () => {
  try {
    const response = await axios.get('/api/v1/background')
    if (response.data.success) {
      bgUrl.value = response.data.url
      console.log('Background loaded:', response.data.url)
    }
  } catch (error) {
    console.error('Failed to load background:', error)
  }
}

const loadStats = async () => {
  try {
    const response = await axios.get('/api/v1/stats')
    if (response.data.success) {
      stats.value = response.data.data
    }
  } catch (error) {
    console.error('Failed to load stats:', error)
  }
}

onMounted(() => {
  loadBackground()
  loadStats()
})
</script>

<style scoped>
.app {
  min-height: 100vh;
  position: relative;
}

.bg-image {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: #0a0a0f;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  z-index: -2;
}

.bg-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  z-index: -1;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 40px 20px;
  position: relative;
  z-index: 1;
}
</style>
