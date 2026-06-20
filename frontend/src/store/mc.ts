import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface MCScenario {
  id: string
  name: string
  description: string
  params: Record<string, number>
  category: string
}

export interface MCResult {
  scenario: string
  iterations: number
  estimate: number
  trueValue?: number
  error?: number
  samples: number[]
  convergence: number[]
}

export interface HypTestResult {
  testType: string
  statistic: number
  pValue: number
  significant: boolean
  alpha: number
  df?: number
}

export interface AnomalyInterval {
  startIndex: number
  endIndex: number
  startValue: number
  endValue: number
  maxDeviation: number
  severity: 'low' | 'medium' | 'high' | 'critical'
  detectionMethod: '3sigma' | 'iqr' | 'both'
  trend: 'upward' | 'downward' | 'volatile' | 'spike'
  possibleCauses: string[]
  sampleValues: number[]
}

export interface AnomalyAnalysisResult {
  intervals: AnomalyInterval[]
  method: string
  threshold: string
  overallStats: {
    totalSamples: number
    anomalyCount: number
    anomalyPercentage: number
    mean: number
    stdDev: number
    q1: number
    q3: number
    iqr: number
  }
}

function normalRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

function runMC(scenario: MCScenario, n: number): MCResult {
  const samples: number[] = []
  const convergence: number[] = []

  if (scenario.id === 'pi') {
    let inside = 0
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1
      if (x * x + y * y <= 1) inside++
      samples.push(x * x + y * y <= 1 ? 1 : 0)
      convergence.push((inside / (i + 1)) * 4)
    }
    const estimate = (inside / n) * 4
    return { scenario: 'pi', iterations: n, estimate, trueValue: Math.PI, error: Math.abs(estimate - Math.PI), samples, convergence }
  }
  if (scenario.id === 'brownian') {
    let pos = 0
    const dt = scenario.params.dt || 0.01
    for (let i = 0; i < n; i++) { pos += normalRandom() * Math.sqrt(dt); samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'brownian', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'option') {
    const { S0 = 100, K = 105, r = 0.05, sigma = 0.2, T = 1 } = scenario.params
    let payoffSum = 0
    for (let i = 0; i < n; i++) {
      const ST = S0 * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * normalRandom())
      const p = Math.max(ST - K, 0); payoffSum += p; samples.push(p)
      if ((i + 1) % 50 === 0) convergence.push((payoffSum / (i + 1)) * Math.exp(-r * T))
    }
    return { scenario: 'option', iterations: n, estimate: (payoffSum / n) * Math.exp(-r * T), samples, convergence }
  }
  if (scenario.id === 'random_walk') {
    let pos = 0
    for (let i = 0; i < n; i++) { pos += Math.random() > 0.5 ? 1 : -1; samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'random_walk', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'diffusion') {
    const { D = 1, dt = 0.01 } = scenario.params
    let x = 0, y = 0
    for (let i = 0; i < n; i++) {
      x += normalRandom() * Math.sqrt(2 * D * dt); y += normalRandom() * Math.sqrt(2 * D * dt)
      samples.push(Math.sqrt(x * x + y * y))
    }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'diffusion', iterations: n, estimate: Math.sqrt(x * x + y * y), samples, convergence }
  }
  // gambler
  const { p = 0.45, bankroll = 50, goal = 100 } = scenario.params
  let ruinCount = 0
  for (let i = 0; i < n; i++) {
    let money = bankroll
    let steps = 0
    while (money > 0 && money < goal && steps < 10000) { money += Math.random() < p ? 1 : -1; steps++ }
    if (money <= 0) ruinCount++
    samples.push(money <= 0 ? 0 : 1)
    convergence.push(ruinCount / (i + 1))
  }
  return { scenario: 'gambler', iterations: n, estimate: ruinCount / n, samples, convergence }
}

export const SCENARIOS: MCScenario[] = [
  { id: 'pi', name: '圆周率π估算', description: '随机投点估算π值，观察收敛过程', params: {}, category: '基础' },
  { id: 'brownian', name: '布朗运动模拟', description: '粒子热运动随机路径模拟', params: { dt: 0.01 }, category: '物理' },
  { id: 'option', name: '欧式期权定价', description: 'Black-Scholes期权价格蒙特卡洛估算', params: { S0: 100, K: 105, r: 0.05, sigma: 0.2, T: 1 }, category: '金融' },
  { id: 'random_walk', name: '随机游走', description: '一维离散随机游走轨迹模拟', params: {}, category: '基础' },
  { id: 'diffusion', name: '粒子扩散', description: '二维粒子随机扩散位移分析', params: { D: 1, dt: 0.01 }, category: '物理' },
  { id: 'gambler', name: '赌徒破产', description: '不利赌局下资金耗尽概率估算', params: { p: 0.45, bankroll: 50, goal: 100 }, category: '概率' }
]

function calculateStats(data: number[]): { mean: number; stdDev: number; q1: number; q3: number; iqr: number; median: number } {
  const sorted = [...data].sort((a, b) => a - b)
  const mean = data.reduce((a, b) => a + b, 0) / data.length
  const variance = data.reduce((s, x) => s + (x - mean) ** 2, 0) / data.length
  const stdDev = Math.sqrt(variance)
  const q1 = sorted[Math.floor(sorted.length * 0.25)]
  const q3 = sorted[Math.floor(sorted.length * 0.75)]
  const median = sorted[Math.floor(sorted.length * 0.5)]
  return { mean, stdDev, q1, q3, iqr: q3 - q1, median }
}

function detectThreeSigma(data: number[], stats: ReturnType<typeof calculateStats>): boolean[] {
  const upper = stats.mean + 3 * stats.stdDev
  const lower = stats.mean - 3 * stats.stdDev
  return data.map(v => v > upper || v < lower)
}

function detectIQR(data: number[], stats: ReturnType<typeof calculateStats>): boolean[] {
  const upper = stats.q3 + 1.5 * stats.iqr
  const lower = stats.q1 - 1.5 * stats.iqr
  return data.map(v => v > upper || v < lower)
}

function analyzeTrend(values: number[], mean: number): 'upward' | 'downward' | 'volatile' | 'spike' {
  if (values.length === 1) return 'spike'
  const first = values[0], last = values[values.length - 1]
  const diffs = values.slice(1).map((v, i) => v - values[i])
  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length
  const variance = diffs.reduce((s, d) => s + (d - avgDiff) ** 2, 0) / diffs.length
  if (variance > 2 * Math.abs(avgDiff) && Math.abs(avgDiff) < Math.abs(mean) * 0.1) return 'volatile'
  if (Math.abs(first - last) > Math.abs(mean) * 0.5 && values.length <= 3) return 'spike'
  if (avgDiff > 0) return 'upward'
  if (avgDiff < 0) return 'downward'
  return 'spike'
}

function getSeverity(deviation: number, stdDev: number): 'low' | 'medium' | 'high' | 'critical' {
  const sigma = deviation / (stdDev || 1)
  if (sigma >= 5) return 'critical'
  if (sigma >= 4) return 'high'
  if (sigma >= 3) return 'medium'
  return 'low'
}

function generateCauses(anomaly: Omit<AnomalyInterval, 'possibleCauses'>, scenarioId: string, stats: ReturnType<typeof calculateStats>): string[] {
  const causes: string[] = []
  const { trend, severity, detectionMethod } = anomaly

  if (detectionMethod === '3sigma' || detectionMethod === 'both') {
    causes.push('样本值超出3σ控制限，属于统计意义上的小概率事件')
  }
  if (detectionMethod === 'iqr' || detectionMethod === 'both') {
    causes.push('样本值超出IQR异常检测阈值，属于离群点')
  }

  if (trend === 'spike') {
    causes.push('瞬时尖峰可能由随机采样极端值或数值计算溢出导致')
  } else if (trend === 'upward') {
    causes.push('持续上升趋势可能表示随机过程出现系统性偏移')
  } else if (trend === 'downward') {
    causes.push('持续下降趋势可能表示随机过程出现收敛或衰减')
  } else if (trend === 'volatile') {
    causes.push('剧烈波动可能表示随机过程的方差发生变化')
  }

  if (severity === 'critical') {
    causes.push('严重程度为critical，建议检查是否存在数值计算错误或边界条件问题')
  } else if (severity === 'high') {
    causes.push('严重程度为high，可能需要增加模拟次数以获得更稳定结果')
  }

  const scenarioCauses: Record<string, string[]> = {
    pi: ['随机点分布不均匀导致局部区域密度异常', '随机数生成器在特定种子下出现偏差'],
    brownian: ['布朗运动极端路径符合重尾分布特征', '维纳过程在短时间内出现大增量'],
    option: ['标的资产价格模拟出现极端涨跌', '波动率参数在模拟过程中出现异常值'],
    random_walk: ['连续多步同向运动属于随机游走的正常极端情况', '伪随机数序列出现相关性'],
    diffusion: ['粒子扩散出现极端位移属于正常统计现象', '时间步长设置可能引入数值误差'],
    gambler: ['连续输/赢导致资金曲线极端变化', '赌局概率参数接近临界值导致结果敏感']
  }

  if (scenarioCauses[scenarioId]) {
    causes.push(...scenarioCauses[scenarioId])
  }

  if (stats.stdDev === 0) {
    causes.push('警告：样本标准差为0，所有样本值相同，异常检测可能失效')
  }

  return causes.slice(0, 5)
}

function mergeAdjacentAnomalies(
  flags: { threeSigma: boolean[]; iqr: boolean[] },
  data: number[],
  stats: ReturnType<typeof calculateStats>,
  scenarioId: string
): AnomalyInterval[] {
  const intervals: AnomalyInterval[] = []
  const n = data.length
  let i = 0

  while (i < n) {
    const isAnomaly = flags.threeSigma[i] || flags.iqr[i]
    if (!isAnomaly) { i++; continue }

    let start = i
    let method: '3sigma' | 'iqr' | 'both' = flags.threeSigma[i] && flags.iqr[i] ? 'both' : (flags.threeSigma[i] ? '3sigma' : 'iqr')
    let maxDev = Math.abs(data[i] - stats.mean)

    while (i < n && (flags.threeSigma[i] || flags.iqr[i])) {
      if (flags.threeSigma[i] && flags.iqr[i]) method = 'both'
      const dev = Math.abs(data[i] - stats.mean)
      if (dev > maxDev) maxDev = dev
      i++
    }

    const end = i - 1
    const values = data.slice(start, end + 1)
    const trend = analyzeTrend(values, stats.mean)
    const severity = getSeverity(maxDev, stats.stdDev)

    const interval: Omit<AnomalyInterval, 'possibleCauses'> = {
      startIndex: start,
      endIndex: end,
      startValue: values[0],
      endValue: values[values.length - 1],
      maxDeviation: maxDev,
      severity,
      detectionMethod: method,
      trend,
      sampleValues: values
    }

    intervals.push({
      ...interval,
      possibleCauses: generateCauses(interval, scenarioId, stats)
    })
  }

  return intervals
}

function analyzeAnomalies(data: number[], scenarioId: string): AnomalyAnalysisResult | null {
  if (!data || data.length < 10) return null

  const stats = calculateStats(data)
  const threeSigmaFlags = detectThreeSigma(data, stats)
  const iqrFlags = detectIQR(data, stats)

  const flags = { threeSigma: threeSigmaFlags, iqr: iqrFlags }
  const intervals = mergeAdjacentAnomalies(flags, data, stats, scenarioId)

  const anomalyCount = threeSigmaFlags.filter((f, i) => f || iqrFlags[i]).length

  return {
    intervals,
    method: '3σ原则 + IQR方法双重检测',
    threshold: 'μ ± 3σ 及 Q1 - 1.5×IQR / Q3 + 1.5×IQR',
    overallStats: {
      totalSamples: data.length,
      anomalyCount,
      anomalyPercentage: Math.round((anomalyCount / data.length) * 10000) / 100,
      mean: stats.mean,
      stdDev: stats.stdDev,
      q1: stats.q1,
      q3: stats.q3,
      iqr: stats.iqr
    }
  }
}

export const useMCStore = defineStore('mc', () => {
  const currentScenario = ref<MCScenario>(SCENARIOS[0])
  const iterations = ref(1000)
  const result = ref<MCResult | null>(null)
  const testResult = ref<HypTestResult | null>(null)
  const isRunning = ref(false)
  const anomalyResult = ref<AnomalyAnalysisResult | null>(null)

  function runSimulation() {
    isRunning.value = true
    setTimeout(() => {
      result.value = runMC(currentScenario.value, iterations.value)
      anomalyResult.value = analyzeAnomalies(result.value.samples.slice(0, 2000), currentScenario.value.id)
      isRunning.value = false
    }, 10)
  }

  function runTest(g1: number[], g2: number[]) {
    const n1 = g1.length, n2 = g2.length
    const m1 = g1.reduce((a, b) => a + b, 0) / n1
    const m2 = g2.reduce((a, b) => a + b, 0) / n2
    const v1 = g1.reduce((s, x) => s + (x - m1) ** 2, 0) / (n1 - 1)
    const v2 = g2.reduce((s, x) => s + (x - m2) ** 2, 0) / (n2 - 1)
    const se = Math.sqrt(v1 / n1 + v2 / n2)
    const t = (m1 - m2) / se
    const df = Math.round((v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)))
    const pValue = 2 * (1 - Math.min(0.9999, Math.abs(t) / (Math.abs(t) + Math.sqrt(df))))
    testResult.value = { testType: 'Welch T检验', statistic: Math.round(t * 1000) / 1000, pValue: Math.round(pValue * 10000) / 10000, significant: pValue < 0.05, alpha: 0.05, df }
  }

  function setScenario(s: MCScenario) { currentScenario.value = s; result.value = null; anomalyResult.value = null }

  const convergenceData = computed(() => {
    if (!result.value) return [] as [number, number][]
    return result.value.convergence.slice(0, 200).map((v, i): [number, number] => [i, Math.round(v * 100000) / 100000])
  })

  const histogramData = computed(() => {
    if (!result.value) return { xAxis: [] as number[], data: [] as number[] }
    const s = result.value.samples.slice(0, 1000)
    const mn = Math.min(...s), mx = Math.max(...s)
    const bins = 20, bs = (mx - mn) / bins || 1
    const counts = new Array(bins).fill(0)
    s.forEach(v => { counts[Math.min(bins - 1, Math.floor((v - mn) / bs))]++ })
    return { xAxis: Array.from({ length: bins }, (_, i) => Math.round((mn + i * bs) * 100) / 100), data: counts }
  })

  return { currentScenario, iterations, result, testResult, isRunning, anomalyResult, convergenceData, histogramData, runSimulation, runTest, setScenario }
})
