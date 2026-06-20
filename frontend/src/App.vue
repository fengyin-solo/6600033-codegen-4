<template>
  <div class="min-h-screen bg-slate-900 text-slate-200">
    <header class="border-b border-slate-700 px-6 py-4">
      <h1 class="text-2xl font-bold text-cyan-400">蒙特卡洛模拟与统计假设检验平台</h1>
      <p class="text-sm text-slate-500 mt-1">随机采样模拟 · 6种MC场景 · 假设检验 · 置信区间可视化</p>
    </header>
    <div class="flex flex-col lg:flex-row gap-4 p-4">
      <div class="lg:w-1/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟场景</h3>
          <div class="space-y-1">
            <div v-for="s in SCENARIOS" :key="s.id" @click="store.setScenario(s)"
              :class="['cursor-pointer p-2 rounded border text-sm transition-all', store.currentScenario.id === s.id ? 'border-cyan-500 bg-cyan-900/30 text-cyan-400' : 'border-slate-700 text-slate-300 hover:border-slate-500']">
              <div class="font-bold">{{ s.name }}</div>
              <div class="text-xs text-slate-500 mt-0.5">{{ s.description }}</div>
            </div>
          </div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">参数控制</h3>
          <label class="text-xs text-slate-500">迭代次数: {{ store.iterations }}</label>
          <input type="range" min="100" max="5000" step="100" v-model.number="store.iterations" class="w-full mt-1 mb-3 accent-cyan-500" />
          <button @click="store.runSimulation" :disabled="store.isRunning" class="w-full py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded text-sm font-bold">
            {{ store.isRunning ? '运行中...' : '▶ 开始模拟' }}
          </button>
        </div>
        <div v-if="store.result" class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-sm">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟结果</h3>
          <div class="space-y-2">
            <div class="flex justify-between"><span class="text-slate-500">估算值</span><span class="text-cyan-400 font-bold font-mono">{{ store.result.estimate.toFixed(6) }}</span></div>
            <div v-if="store.result.trueValue !== undefined" class="flex justify-between"><span class="text-slate-500">真实值</span><span class="text-green-400 font-mono">{{ store.result.trueValue.toFixed(6) }}</span></div>
            <div v-if="store.result.error !== undefined" class="flex justify-between"><span class="text-slate-500">误差</span><span class="text-orange-400 font-mono">{{ store.result.error.toFixed(6) }}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">样本数</span><span class="text-slate-300">{{ store.result.iterations }}</span></div>
          </div>
        </div>
      </div>
      <div class="lg:w-3/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">收敛过程</h3>
          <div ref="convergenceRef" class="w-full rounded" style="height:240px;background:#0f172a;"></div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">样本分布直方图</h3>
          <div ref="histogramRef" class="w-full rounded" style="height:220px;background:#0f172a;"></div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">假设检验 (独立样本 T 检验)</h3>
          <div class="grid grid-cols-2 gap-4 mb-3">
            <div>
              <label class="text-xs text-slate-500">样本组A (逗号分隔)</label>
              <textarea v-model="group1Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
            <div>
              <label class="text-xs text-slate-500">样本组B (逗号分隔)</label>
              <textarea v-model="group2Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
          </div>
          <button @click="runTest" class="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 rounded text-sm">执行T检验</button>
          <div v-if="store.testResult" class="mt-3 grid grid-cols-4 gap-3 text-sm">
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">统计量 t</div><div class="text-cyan-400 font-bold font-mono">{{ store.testResult.statistic }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">p 值</div><div class="font-bold font-mono" :class="store.testResult.significant ? 'text-red-400' : 'text-green-400'">{{ store.testResult.pValue }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">自由度 df</div><div class="text-slate-300 font-mono">{{ store.testResult.df }}</div></div>
            <div class="bg-slate-900 rounded p-2 text-center"><div class="text-xs text-slate-500 mb-1">显著性</div><div class="text-xs font-bold" :class="store.testResult.significant ? 'text-red-400' : 'text-green-400'">{{ store.testResult.significant ? '显著(p<0.05)' : '不显著' }}</div></div>
          </div>
        </div>

        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">异常样本追踪面板</h3>
          <div v-if="store.anomalyResult" class="space-y-3">
            <div class="grid grid-cols-5 gap-2 text-xs">
              <div class="bg-slate-900 rounded p-2 text-center">
                <div class="text-slate-500 mb-1">检测方法</div>
                <div class="text-cyan-400 font-bold text-xs">{{ store.anomalyResult.method }}</div>
              </div>
              <div class="bg-slate-900 rounded p-2 text-center">
                <div class="text-slate-500 mb-1">总样本数</div>
                <div class="text-slate-300 font-mono">{{ store.anomalyResult.overallStats.totalSamples }}</div>
              </div>
              <div class="bg-slate-900 rounded p-2 text-center">
                <div class="text-slate-500 mb-1">异常点</div>
                <div class="text-orange-400 font-mono">{{ store.anomalyResult.overallStats.anomalyCount }}</div>
              </div>
              <div class="bg-slate-900 rounded p-2 text-center">
                <div class="text-slate-500 mb-1">异常占比</div>
                <div class="font-bold font-mono" :class="store.anomalyResult.overallStats.anomalyPercentage > 1 ? 'text-red-400' : 'text-green-400'">
                  {{ store.anomalyResult.overallStats.anomalyPercentage }}%
                </div>
              </div>
              <div class="bg-slate-900 rounded p-2 text-center">
                <div class="text-slate-500 mb-1">异常区间</div>
                <div class="text-purple-400 font-mono">{{ store.anomalyResult.intervals.length }}</div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 text-xs">
              <div class="bg-slate-900 rounded p-2">
                <div class="text-slate-500 mb-1">均值 μ</div>
                <div class="text-cyan-400 font-mono text-sm">{{ store.anomalyResult.overallStats.mean.toFixed(6) }}</div>
              </div>
              <div class="bg-slate-900 rounded p-2">
                <div class="text-slate-500 mb-1">标准差 σ</div>
                <div class="text-cyan-400 font-mono text-sm">{{ store.anomalyResult.overallStats.stdDev.toFixed(6) }}</div>
              </div>
              <div class="bg-slate-900 rounded p-2">
                <div class="text-slate-500 mb-1">IQR</div>
                <div class="text-cyan-400 font-mono text-sm">{{ store.anomalyResult.overallStats.iqr.toFixed(6) }}</div>
              </div>
            </div>

            <div class="text-xs text-slate-500">
              阈值: {{ store.anomalyResult.threshold }}
            </div>

            <div v-if="store.anomalyResult.intervals.length > 0" class="space-y-2 max-h-96 overflow-y-auto">
              <div v-for="(interval, idx) in store.anomalyResult.intervals" :key="idx"
                   :class="['rounded border p-3 cursor-pointer transition-all', severityBgColors[interval.severity]]"
                   @click="expandedAnomaly = expandedAnomaly === idx ? null : idx">
                <div class="flex items-center justify-between text-sm">
                  <div class="flex items-center gap-2">
                    <span class="font-bold" :style="{ color: severityColors[interval.severity] }">
                      #{{ idx + 1 }} 区间 [{{ interval.startIndex }}-{{ interval.endIndex }}]
                    </span>
                    <span class="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                      {{ trendLabels[interval.trend] }}
                    </span>
                    <span class="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                      {{ methodLabels[interval.detectionMethod] }}
                    </span>
                    <span class="text-xs px-2 py-0.5 rounded"
                          :class="{
                            'bg-green-900/50 text-green-400': interval.severity === 'low',
                            'bg-amber-900/50 text-amber-400': interval.severity === 'medium',
                            'bg-red-900/50 text-red-400': interval.severity === 'high',
                            'bg-red-950/50 text-red-300': interval.severity === 'critical'
                          }">
                      {{ interval.severity.toUpperCase() }}
                    </span>
                  </div>
                  <span class="text-slate-500 text-xs">{{ expandedAnomaly === idx ? '▲' : '▼' }}</span>
                </div>

                <div class="grid grid-cols-4 gap-2 mt-2 text-xs">
                  <div>
                    <span class="text-slate-500">起始值:</span>
                    <span class="text-slate-300 font-mono ml-1">{{ interval.startValue.toFixed(4) }}</span>
                  </div>
                  <div>
                    <span class="text-slate-500">结束值:</span>
                    <span class="text-slate-300 font-mono ml-1">{{ interval.endValue.toFixed(4) }}</span>
                  </div>
                  <div>
                    <span class="text-slate-500">最大偏差:</span>
                    <span class="text-orange-400 font-mono ml-1">{{ interval.maxDeviation.toFixed(4) }}</span>
                  </div>
                  <div>
                    <span class="text-slate-500">样本数:</span>
                    <span class="text-slate-300 font-mono ml-1">{{ interval.sampleValues.length }}</span>
                  </div>
                </div>

                <div v-if="expandedAnomaly === idx" class="mt-3 pt-3 border-t border-slate-600 space-y-3">
                  <div>
                    <div class="text-xs font-bold text-slate-400 mb-1">样本值序列:</div>
                    <div class="bg-slate-900 rounded p-2 text-xs font-mono text-slate-300 overflow-x-auto whitespace-nowrap">
                      {{ interval.sampleValues.map(v => v.toFixed(4)).join(', ') }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs font-bold text-slate-400 mb-1">可能成因分析:</div>
                    <ul class="space-y-1">
                      <li v-for="(cause, cIdx) in interval.possibleCauses" :key="cIdx"
                          class="text-xs text-slate-300 flex items-start gap-2">
                        <span class="text-amber-400 mt-0.5">•</span>
                        <span>{{ cause }}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div v-else class="text-center py-6 text-slate-500 text-sm">
              <div class="text-3xl mb-2">✓</div>
              <div>未检测到异常样本区间</div>
              <div class="text-xs mt-1">所有样本值均在正常统计范围内</div>
            </div>
          </div>

          <div v-else class="text-center py-8 text-slate-500 text-sm">
            <div class="text-3xl mb-2">⏳</div>
            <div>运行模拟后自动进行异常检测</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import * as echarts from 'echarts'
import { useMCStore, SCENARIOS, type AnomalyInterval } from './store/mc'

const store = useMCStore()
const convergenceRef = ref<HTMLDivElement | null>(null)
const histogramRef = ref<HTMLDivElement | null>(null)
const group1Input = ref('5.1,4.8,5.3,4.9,5.2,5.0,4.7,5.1,5.4,4.8')
const group2Input = ref('4.6,4.2,4.9,4.3,4.5,4.7,4.4,4.8,4.1,4.6')
const expandedAnomaly = ref<number | null>(null)
let convChart: echarts.ECharts | null = null
let histChart: echarts.ECharts | null = null

function initCharts() {
  if (convergenceRef.value) convChart = echarts.init(convergenceRef.value, 'dark')
  if (histogramRef.value) histChart = echarts.init(histogramRef.value, 'dark')
}

const severityColors: Record<string, string> = {
  low: '#22c55e',
  medium: '#f59e0b',
  high: '#ef4444',
  critical: '#dc2626'
}

const severityBgColors: Record<string, string> = {
  low: 'bg-green-900/30 border-green-600',
  medium: 'bg-amber-900/30 border-amber-600',
  high: 'bg-red-900/30 border-red-600',
  critical: 'bg-red-950/50 border-red-500'
}

const trendLabels: Record<string, string> = {
  upward: '↑ 上升趋势',
  downward: '↓ 下降趋势',
  volatile: '~ 剧烈波动',
  spike: '⚡ 瞬时尖峰'
}

const methodLabels: Record<string, string> = {
  '3sigma': '3σ检测',
  'iqr': 'IQR检测',
  'both': '双重检测'
}

function updateCharts() {
  if (convChart && store.convergenceData.length > 0) {
    const markAreas: any[] = []
    if (store.anomalyResult?.intervals) {
      store.anomalyResult.intervals.forEach(interval => {
        const startIdx = Math.min(interval.startIndex, store.convergenceData.length - 1)
        const endIdx = Math.min(interval.endIndex, store.convergenceData.length - 1)
        if (startIdx >= 0 && endIdx >= 0 && startIdx < endIdx) {
          markAreas.push([
            { xAxis: store.convergenceData[startIdx][0], itemStyle: { color: 'rgba(239,68,68,0.15)' } },
            { xAxis: store.convergenceData[endIdx][0] }
          ])
        }
      })
    }
    const markLines: any[] = []
    if (store.anomalyResult?.overallStats) {
      const { mean, stdDev } = store.anomalyResult.overallStats
      markLines.push(
        { yAxis: mean, lineStyle: { color: '#06b6d4', type: 'dashed', width: 1 }, label: { formatter: 'μ', color: '#06b6d4', fontSize: 10 } },
        { yAxis: mean + 3 * stdDev, lineStyle: { color: '#ef4444', type: 'dotted', width: 1 }, label: { formatter: '+3σ', color: '#ef4444', fontSize: 9 } },
        { yAxis: mean - 3 * stdDev, lineStyle: { color: '#ef4444', type: 'dotted', width: 1 }, label: { formatter: '-3σ', color: '#ef4444', fontSize: 9 } }
      )
    }
    convChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 20, bottom: 35, left: 65, right: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{
        type: 'line',
        data: store.convergenceData,
        smooth: true,
        lineStyle: { color: '#06b6d4', width: 2 },
        areaStyle: { color: 'rgba(6,182,212,0.1)' },
        symbol: 'none',
        markArea: { data: markAreas, silent: true },
        markLine: { data: markLines, symbol: 'none' }
      }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
  if (histChart && store.histogramData.xAxis.length > 0) {
    histChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 15, bottom: 40, left: 55, right: 15 },
      xAxis: { type: 'category', data: store.histogramData.xAxis, axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 30 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{ type: 'bar', data: store.histogramData.data, itemStyle: { color: '#8b5cf6' } }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
}

function runTest() {
  const g1 = group1Input.value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n))
  const g2 = group2Input.value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n))
  if (g1.length > 1 && g2.length > 1) store.runTest(g1, g2)
}

onMounted(() => { initCharts(); store.runSimulation() })
watch(() => store.result, () => updateCharts(), { deep: true })
</script>
