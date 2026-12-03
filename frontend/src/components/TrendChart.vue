<script setup>
import { computed } from 'vue';

const props = defineProps({
  readings: {
    type: Array,
    default: () => []
  }
});

const WIDTH = 640;
const HEIGHT = 210;
const PAD_LEFT = 46;
const PAD_RIGHT = 24;
const PAD_TOP = 24;
const PAD_BOTTOM = 32;

const chartData = computed(() => {
  const valid = props.readings
    .filter((r) => Number.isFinite(Number(r.systolic)) && Number.isFinite(Number(r.diastolic)))
    .map((r) => ({
      ...r,
      systolic: Number(r.systolic),
      diastolic: Number(r.diastolic),
      timeMs: new Date(r.recorded_at).getTime()
    }))
    .sort((a, b) => {
      if (Number.isFinite(a.timeMs) && Number.isFinite(b.timeMs) && a.timeMs !== b.timeMs) {
        return a.timeMs - b.timeMs;
      }
      return Number(a.id || 0) - Number(b.id || 0);
    });

  if (valid.length === 0) {
    return {
      hasData: false,
      points: [],
      systolicPolyline: '',
      diastolicPolyline: '',
      minVal: 0,
      maxVal: 0,
      minY: PAD_TOP + (HEIGHT - PAD_TOP - PAD_BOTTOM),
      maxY: PAD_TOP,
      latestPoint: null,
      startLabel: '',
      endLabel: ''
    };
  }

  const allValues = valid.flatMap((r) => [r.systolic, r.diastolic]);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const minVal = Math.floor((rawMin - 5) / 5) * 5;
  const maxVal = Math.ceil((rawMax + 5) / 5) * 5;
  const valueSpan = Math.max(maxVal - minVal, 1);

  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const points = valid.map((item, idx) => {
    const x =
      valid.length === 1
        ? PAD_LEFT + plotWidth / 2
        : PAD_LEFT + (idx / (valid.length - 1)) * plotWidth;

    const sysY = PAD_TOP + ((maxVal - item.systolic) / valueSpan) * plotHeight;
    const diaY = PAD_TOP + ((maxVal - item.diastolic) / valueSpan) * plotHeight;

    return {
      id: item.id ?? idx,
      x,
      sysY,
      diaY,
      systolic: item.systolic,
      diastolic: item.diastolic,
      recordedAt: item.recorded_at
    };
  });

  const systolicPolyline = points.map((p) => `${p.x.toFixed(1)},${p.sysY.toFixed(1)}`).join(' ');
  const diastolicPolyline = points.map((p) => `${p.x.toFixed(1)},${p.diaY.toFixed(1)}`).join(' ');
  const latestPoint = points[points.length - 1];

  const formatShortDate = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return {
    hasData: true,
    points,
    systolicPolyline,
    diastolicPolyline,
    minVal,
    maxVal,
    minY: PAD_TOP + plotHeight,
    maxY: PAD_TOP,
    latestPoint,
    startLabel: formatShortDate(valid[0].recorded_at),
    endLabel: formatShortDate(valid[valid.length - 1].recorded_at)
  };
});
</script>

<template>
  <div class="trend-chart-card">
    <div class="trend-chart-header">
      <h3>Blood Pressure Trend</h3>
      <div class="trend-legend">
        <span class="legend-item">
          <span class="legend-swatch systolic-swatch"></span>
          Systolic
        </span>
        <span class="legend-item">
          <span class="legend-swatch diastolic-swatch"></span>
          Diastolic
        </span>
        <span class="legend-item">
          <span class="legend-dot"></span>
          Latest
        </span>
      </div>
    </div>

    <p v-if="!chartData.hasData" class="muted">
      Not enough BP readings to draw a trend chart yet.
    </p>

    <svg
      v-else
      class="trend-svg"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      aria-label="Systolic and diastolic blood pressure trend over time"
    >
      <!-- Max and Min horizontal guides & labels -->
      <line
        :x1="PAD_LEFT"
        :y1="chartData.maxY"
        :x2="WIDTH - PAD_RIGHT"
        :y2="chartData.maxY"
        class="guide-line"
      />
      <text :x="PAD_LEFT - 8" :y="chartData.maxY + 4" class="axis-label value-label">
        {{ chartData.maxVal }}
      </text>

      <line
        :x1="PAD_LEFT"
        :y1="chartData.minY"
        :x2="WIDTH - PAD_RIGHT"
        :y2="chartData.minY"
        class="guide-line"
      />
      <text :x="PAD_LEFT - 8" :y="chartData.minY + 4" class="axis-label value-label">
        {{ chartData.minVal }}
      </text>

      <!-- Systolic & Diastolic polylines -->
      <polyline
        fill="none"
        stroke="#dc2626"
        stroke-width="2.5"
        stroke-linejoin="round"
        stroke-linecap="round"
        :points="chartData.systolicPolyline"
      />
      <polyline
        fill="none"
        stroke="#2563eb"
        stroke-width="2.5"
        stroke-linejoin="round"
        stroke-linecap="round"
        :points="chartData.diastolicPolyline"
      />

      <!-- Data points -->
      <g v-for="pt in chartData.points" :key="pt.id">
        <circle :cx="pt.x" :cy="pt.sysY" r="3" fill="#dc2626" />
        <circle :cx="pt.x" :cy="pt.diaY" r="3" fill="#2563eb" />
      </g>

      <!-- Latest point markers (dots) -->
      <g v-if="chartData.latestPoint">
        <circle
          :cx="chartData.latestPoint.x"
          :cy="chartData.latestPoint.sysY"
          r="6"
          fill="#dc2626"
          stroke="#ffffff"
          stroke-width="2"
        />
        <circle
          :cx="chartData.latestPoint.x"
          :cy="chartData.latestPoint.diaY"
          r="6"
          fill="#2563eb"
          stroke="#ffffff"
          stroke-width="2"
        />
      </g>

      <!-- Time range labels -->
      <text :x="PAD_LEFT" :y="HEIGHT - 8" class="axis-label time-label">
        {{ chartData.startLabel }}
      </text>
      <text
        :x="WIDTH - PAD_RIGHT"
        :y="HEIGHT - 8"
        text-anchor="end"
        class="axis-label time-label"
      >
        {{ chartData.endLabel ? `Latest (${chartData.endLabel})` : 'Latest' }}
      </text>
    </svg>
  </div>
</template>
