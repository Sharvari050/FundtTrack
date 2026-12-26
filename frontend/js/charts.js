// Chart.js charts. The library is loaded by index.html as window.Chart.
import { money, shortMoney, monthLabel } from './format.js';

const { Chart } = window;
const TEAL = '#0f8587';
const UNUSED = '#cfd8e4';
const INK = '#58667a';
const GRID = '#e8edf3';

Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
Chart.defaults.font.size = 13;
Chart.defaults.color = INK;
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.tooltip.backgroundColor = '#12243f';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.displayColors = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false;

const moneyAxis = {
  beginAtZero: true,
  border: { display: false },
  grid: { color: GRID },
  ticks: { maxTicksLimit: 6, callback: (value) => (value ? shortMoney(value) : '₹0') },
};
const plainAxis = { grid: { display: false }, border: { color: GRID } };

// The two slices add up to the allocated total: utilized + remaining.
export function budgetPie(canvas, { total_allocated: allocated, total_utilized: used }) {
  const remaining = Math.max(allocated - used, 0);
  return new Chart(canvas, {
    type: 'pie',
    data: {
      labels: ['Utilized', 'Allocated, not yet used'],
      datasets: [{ data: [used, remaining], backgroundColor: [TEAL, UNUSED], borderColor: '#fff', borderWidth: 2, hoverOffset: 6 }],
    },
    options: {
      layout: { padding: 6 },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', padding: 16 } },
        tooltip: { callbacks: { label: (c) => `${money(c.parsed)} (${(c.parsed / (used + remaining) * 100).toFixed(1)}%)` } },
      },
    },
  });
}

export function departmentBar(canvas, departments, onSelect) {
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: departments.map((d) => d.name),
      datasets: [{ data: departments.map((d) => d.utilized_amount), backgroundColor: TEAL, hoverBackgroundColor: '#0b6e70', borderRadius: 4, maxBarThickness: 22 }],
    },
    options: {
      indexAxis: 'y',
      interaction: { mode: 'nearest', axis: 'y', intersect: false },
      onClick: (event, items) => items.length && onSelect(departments[items[0].index]),
      onHover: (event, items) => { event.native.target.style.cursor = items.length ? 'pointer' : ''; },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: {
          label: (c) => `Spent: ${money(c.parsed.x)}`,
          afterLabel: (c) => `Allocated: ${money(departments[c.dataIndex].allocated_amount)}`,
        } },
      },
      scales: { x: moneyAxis, y: plainAxis },
    },
  });
}

export function monthlyLine(canvas, months) {
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels: months.map((m) => monthLabel(m.month)),
      datasets: [{ data: months.map((m) => m.amount), borderColor: TEAL, borderWidth: 2, backgroundColor: 'rgba(15,133,135,.09)', fill: true, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: TEAL, pointBorderColor: '#fff', pointBorderWidth: 2 }],
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `Spent: ${money(c.parsed.y)}` } } },
      scales: { y: moneyAxis, x: plainAxis },
    },
  });
}
