const state = {
  rows: [],
  alpha: 90,
  pulse: 1000,
  sampleIndex: 0,
  chartPoints: new Map(),
};

const ASSET_VERSION = 'controlador-ca-sem-exemplo-20260605-1758';

const fields = {};
[
  'alphaInput', 'alphaNumber', 'pulseInput', 'periodoValue',
  'freqValue', 'delayValue', 'powerValue', 'vrmsValue', 'irmsValue', 'pfValue', 'tempValue',
  'alphaValue', 'pulseValue', 'relayValue', 'gateValue', 'dataBody', 'rowCount',
  'loadVoltageChart', 'voltageChart', 'currentChart', 'powerChart', 'zcdChart', 'compareChart', 'modeSelect',
  'testName', 'summaryBox', 'modeCompare', 'reportText', 'chartTooltip',
  'circuitExampleLabel', 'circuitImage', 'waveformImage'
].forEach(id => fields[id] = document.getElementById(id));

const sourceVoltageInput = document.getElementById('sourceVoltageInput');
const loadResistanceInput = document.getElementById('loadResistanceInput');

document.querySelectorAll('.tab-button').forEach(button => {
  button.addEventListener('click', () => setTab(button.dataset.tab));
});

const sendAlphaButton = document.getElementById('sendAlpha');
if (sendAlphaButton) sendAlphaButton.addEventListener('click', generatePoint);
fields.pulseInput.addEventListener('change', () => {
  state.pulse = clamp(Number(fields.pulseInput.value), 50, 10000);
  fields.pulseInput.value = state.pulse;
  generatePoint();
});
document.getElementById('clearData').addEventListener('click', clearData);
document.getElementById('downloadCsv').addEventListener('click', downloadCsv);
document.getElementById('downloadReport').addEventListener('click', downloadReport);
document.getElementById('addMeasurement').addEventListener('click', addManualMeasurement);
document.getElementById('fileInput').addEventListener('change', loadCsvFile);
document.getElementById('startRun').addEventListener('click', generatePoint);
document.getElementById('stopRun').addEventListener('click', generateSweep);
fields.modeSelect.addEventListener('change', () => {
  clearData();
  generateSweep();
});
sourceVoltageInput.addEventListener('change', () => {
  clearData();
  generateSweep();
});
loadResistanceInput.addEventListener('change', () => {
  clearData();
  generateSweep();
});

fields.alphaInput.addEventListener('input', () => {
  setAlpha(Number(fields.alphaInput.value));
  generatePoint();
});
fields.alphaNumber.addEventListener('change', () => {
  setAlpha(Number(fields.alphaNumber.value));
  generatePoint();
});

setupChartTooltip(fields.loadVoltageChart);

generateSweep();

function setTab(name) {
  document.querySelectorAll('.tab-button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-page').forEach(p => p.classList.toggle('active', p.id === `tab-${name}`));
  render();
}

function setAlpha(value) {
  state.alpha = clamp(value, 0, 179);
  fields.alphaInput.value = state.alpha;
  fields.alphaNumber.value = state.alpha;
  fields.alphaValue.textContent = `${state.alpha} graus`;
}

function generateSweep() {
  const originalAlpha = state.alpha;
  state.rows = [];
  state.sampleIndex = 0;
  [0, 10, 20, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 175].forEach(alpha => {
    state.alpha = alpha;
    addTheoreticalRows(alpha, 4);
  });
  setAlpha(originalAlpha);
  addTheoreticalRows(originalAlpha, 8);
  render();
}

function generatePoint() {
  addTheoreticalRows(state.alpha, 6);
  render();
}

function addTheoreticalRows(alpha, samples) {
  for (let i = 0; i < samples; i++) {
    state.sampleIndex++;
    const model = calculateModel(alpha, i);
    const base = {
      ensaio: fields.testName.value || 'ensaio_teorico',
      circuito: fields.modeSelect.value || 'Retificador controlado de meia onda',
      tempo_ms: state.sampleIndex * 1000,
      contador_zcd: state.sampleIndex,
      periodo_zcd_us: 8333,
      frequencia_hz: 60,
      alpha_graus: alpha,
      atraso_us: Math.round(8333 * alpha / 180),
      largura_pulso_us: state.pulse,
      reles: '1',
      d4_gate: '0',
    };

    state.rows.push({
      tipo: 'ZCD',
      ...base,
      vrms_v: '',
      irms_a: '',
      potencia_w: '',
      temp_c: '',
      observacao: 'zcd_teorico',
    });

    state.rows.push({
      tipo: 'GATE',
      ...base,
      d4_gate: '1',
      vrms_v: '',
      irms_a: '',
      potencia_w: '',
      temp_c: '',
      observacao: 'pulso_gate_teorico',
    });

    state.rows.push({
      tipo: 'MEDICAO',
      ...base,
      vrms_v: model.vrms,
      irms_a: model.irms,
      potencia_w: model.power,
      vrms_teorico_v: model.vrmsTeorico,
      irms_teorico_a: model.irmsTeorico,
      potencia_teorica_w: model.powerTeorico,
      erro_vrms_v: model.erroVrms,
      temp_c: model.temp,
      observacao: model.observacao,
    });
  }
}

function calculateModel(alphaDeg, sampleOffset) {
  const vsRms = clampNumber(Number(sourceVoltageInput.value), 1, 220, 12);
  const resistance = clampNumber(Number(loadResistanceInput.value), 1, 1000, 24);
  const alpha = clampNumber(alphaDeg, 0, 179, 90) * Math.PI / 180;
  const vm = Math.sqrt(2) * vsRms;
  const circuit = fields.modeSelect.value || '';
  let vrmsTeorico = 0;

  const integral = ((Math.PI - alpha) / 2) + (Math.sin(2 * alpha) / 4);

  if (circuit.includes('meia onda')) {
    vrmsTeorico = vm * Math.sqrt(Math.max(0, integral / (2 * Math.PI)));
  } else if (circuit.includes('onda completa')) {
    vrmsTeorico = vm * Math.sqrt(Math.max(0, integral / Math.PI));
  } else if (circuit.includes('Controlador CA')) {
    vrmsTeorico = vm * Math.sqrt(Math.max(0, integral / Math.PI));
  } else {
    const pulseWidth = Math.max(0.02, (180 - alphaDeg) / 180);
    vrmsTeorico = 5 * pulseWidth;
  }

  const simulatedRipple = 1 + 0.012 * Math.sin((state.sampleIndex + sampleOffset) * 0.7);
  const quantization = 1 + 0.006 * Math.cos((state.sampleIndex + sampleOffset) * 0.31);
  const vrms = vrmsTeorico * simulatedRipple * quantization;
  const irms = vrms / resistance;
  const power = (vrms * vrms) / resistance;
  const irmsTeorico = vrmsTeorico / resistance;
  const powerTeorico = (vrmsTeorico * vrmsTeorico) / resistance;
  const apparent = vsRms * irms;
  const fp = apparent > 0 ? power / apparent : 0;
  const temp = 28 + power * 1.8;

  return {
    vrms: round(vrms, 3),
    irms: round(irms, 4),
    power: round(power, 3),
    vrmsTeorico: round(vrmsTeorico, 3),
    irmsTeorico: round(irmsTeorico, 4),
    powerTeorico: round(powerTeorico, 3),
    erroVrms: round(vrms - vrmsTeorico, 3),
    apparent: round(apparent, 3),
    fp: round(fp, 3),
    temp: round(temp, 2),
    observacao: 'medido_simulado_x_teorico_12Vrms',
  };
}

function addManualMeasurement() {
  generatePoint();
}

async function loadCsvFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  const lines = text.trim().split(/\r?\n/);
  const headers = lines.shift().split(',').map(v => v.trim());
  state.rows = lines.map(line => {
    const values = line.split(',').map(v => v.trim());
    const row = {};
    headers.forEach((h, i) => row[h] = values[i] || '');
    return normalizeRow(row);
  });
  render();
}

function normalizeRow(row) {
  return {
    tipo: row.tipo || '',
    ensaio: row.ensaio || fields.testName.value || 'ensaio_teorico',
    circuito: row.circuito || fields.modeSelect.value || 'sem modo',
    tempo_ms: parseOptionalNumber(row.tempo_ms),
    contador_zcd: parseOptionalNumber(row.contador_zcd),
    periodo_zcd_us: parseOptionalNumber(row.periodo_zcd_us),
    frequencia_hz: parseOptionalNumber(row.frequencia_hz),
    alpha_graus: parseOptionalNumber(row.alpha_graus),
    atraso_us: parseOptionalNumber(row.atraso_us),
    largura_pulso_us: parseOptionalNumber(row.largura_pulso_us),
    reles: row.reles || '',
    d4_gate: row.d4_gate || '',
    vrms_v: parseOptionalNumber(row.vrms_v),
    irms_a: parseOptionalNumber(row.irms_a),
    potencia_w: parseOptionalNumber(row.potencia_w),
    vrms_teorico_v: parseOptionalNumber(row.vrms_teorico_v),
    irms_teorico_a: parseOptionalNumber(row.irms_teorico_a),
    potencia_teorica_w: parseOptionalNumber(row.potencia_teorica_w),
    erro_vrms_v: parseOptionalNumber(row.erro_vrms_v),
    temp_c: parseOptionalNumber(row.temp_c),
    observacao: row.observacao || '',
  };
}

function render() {
  const last = getLastMeasurementRow() || getLastUsefulRow();
  const measurementRows = getMeasurementRows();
  const stats = computeStats(measurementRows);
  const alerts = computeAlerts(last, stats);

  fields.periodoValue.textContent = formatUnit(last.periodo_zcd_us, 'us', 0);
  fields.freqValue.textContent = formatUnit(last.frequencia_hz, 'Hz', 3);
  fields.delayValue.textContent = formatUnit(last.atraso_us, 'us', 0);
  fields.vrmsValue.textContent = formatUnit(last.vrms_v, 'V', 3);
  fields.irmsValue.textContent = formatUnit(last.irms_a, 'A', 4);
  fields.powerValue.textContent = formatUnit(last.potencia_w, 'W', 3);
  fields.tempValue.textContent = formatUnit(last.temp_c, 'C', 2);
  fields.pfValue.textContent = formatNumber(stats.fpMedio, 3);
  fields.alphaValue.textContent = `${state.alpha} graus`;
  if (fields.pulseValue) fields.pulseValue.textContent = `${state.pulse} us`;
  if (fields.relayValue) fields.relayValue.textContent = '1';
  if (fields.gateValue) fields.gateValue.textContent = 'simulado';
  fields.rowCount.textContent = `${state.rows.length} registros`;

  fields.summaryBox.innerHTML = renderSummary(stats);
  fields.modeCompare.innerHTML = renderModeCompare();
  fields.reportText.value = buildReport(stats, alerts);

  fields.dataBody.innerHTML = state.rows.slice(-700).reverse().map(row => `
    <tr>
      <td>${cell(row.tipo)}</td><td>${cell(row.ensaio)}</td><td>${cell(row.circuito)}</td><td>${cell(row.tempo_ms)}</td><td>${cell(row.contador_zcd)}</td><td>${cell(row.periodo_zcd_us)}</td><td>${cell(row.frequencia_hz)}</td><td>${cell(row.alpha_graus)}</td><td>${cell(row.atraso_us)}</td><td>${cell(row.largura_pulso_us)}</td><td>${cell(row.vrms_v)}</td><td>${cell(row.vrms_teorico_v)}</td><td>${cell(row.erro_vrms_v)}</td><td>${cell(row.irms_a)}</td><td>${cell(row.potencia_w)}</td><td>${cell(row.temp_c)}</td><td>${cell(row.observacao)}</td>
    </tr>
  `).join('');

  drawAllCharts();
  updateExampleImages();
}

function drawAllCharts() {
  drawVoltageTimeChart(fields.loadVoltageChart, getMeasurementRows().slice(-150));
  drawMultiChart(fields.voltageChart, [
    { key: 'vrms_v', color: '#35f2b4', label: 'Vrms medido (V)' },
    { key: 'vrms_teorico_v', color: '#3aa7ff', label: 'Vrms teorico (V)' },
  ], getMeasurementRows().slice(-150), { yLabel: 'tensao (V)', xLabel: 'amostras' });
  drawMultiChart(fields.currentChart, [{ key: 'irms_a', color: '#3aa7ff', label: 'Irms medido (A)' }], getMeasurementRows().slice(-150), { yLabel: 'corrente (A)', xLabel: 'amostras' });
  drawMultiChart(fields.powerChart, [{ key: 'potencia_w', color: '#ffd166', label: 'Potencia medida (W)' }], getMeasurementRows().slice(-150), { yLabel: 'potencia (W)', xLabel: 'amostras' });
  drawMultiChart(fields.zcdChart, [
    { key: 'periodo_zcd_us', color: '#35f2b4', label: 'periodo ZCD (us)' },
    { key: 'atraso_us', color: '#ff5c7c', label: 'atraso (us)' },
  ], state.rows.slice(-150), { yLabel: 'tempo (us)', xLabel: 'eventos' });
  drawComparisonChart();
}

function drawVoltageTimeChart(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padLeft = 54;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 42;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#061014';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h);

  const waveform = buildLoadVoltageWaveform();
  const xs = waveform.map(p => p.t);
  const values = waveform.map(p => p.v);
  const inputValues = waveform.map(p => p.vs);
  const xmin = 0;
  const xmax = 50;
  const mode = fields.modeSelect.value || '';
  const vmax = Math.max(17, ...values.map(Math.abs), ...inputValues.map(Math.abs)) * 1.08;
  const bipolar = !mode.includes('Detector de passagem por zero');
  const ymin = bipolar ? -vmax : 0;
  const ymax = vmax;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;
  const toX = value => padLeft + ((value - xmin) / Math.max(xmax - xmin, 1)) * plotW;
  const toY = value => padTop + plotH - ((value - ymin) / Math.max(ymax - ymin, 1)) * plotH;

  ctx.strokeStyle = 'rgba(143, 176, 173, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + plotH);
  ctx.lineTo(padLeft + plotW, padTop + plotH);
  ctx.stroke();
  const zeroY = toY(0);
  ctx.strokeStyle = 'rgba(216, 232, 229, 0.55)';
  ctx.beginPath();
  ctx.moveTo(padLeft, zeroY);
  ctx.lineTo(padLeft + plotW, zeroY);
  ctx.stroke();

  drawVoltageAxisLabels(ctx, { w, h, padLeft, padTop, plotW, plotH, ymin, ymax, xmin, xmax });
  drawWaveLine(ctx, waveform, 'vs', 'rgba(255, 255, 207, 0.34)', toX, toY, 2);
  drawWaveLine(ctx, waveform, 'v', '#35f2b4', toX, toY, 3);
  drawGatePulses(ctx, waveform, toX, toY, zeroY);

  ctx.fillStyle = 'rgba(255, 255, 207, 0.72)';
  ctx.font = '13px Arial';
  ctx.fillText('v entrada (V)', padLeft + 86, 22);
  ctx.fillStyle = '#35f2b4';
  ctx.fillText('v carga (V)', padLeft + 220, 22);
  ctx.fillStyle = '#ff7aa8';
  ctx.fillText('pulso gate', padLeft + 340, 22);
  ctx.fillStyle = '#8fb0ad';
  ctx.fillStyle = '#8fb0ad';
  ctx.fillText('tempo (ms)', w - 86, h - 14);
  ctx.fillText('tensao (V)', 14, 22);

  state.chartPoints.set(canvas.id, waveform.map(point => ({
    x: toX(point.t),
    y: toY(point.v),
    tempo_ms: point.t,
    voltage_v: point.v,
    input_v: point.vs,
  })));
}

function buildLoadVoltageWaveform() {
  const vsRms = clampNumber(Number(sourceVoltageInput.value), 1, 220, 12);
  const vm = Math.sqrt(2) * vsRms;
  const alphaRad = state.alpha * Math.PI / 180;
  const mode = fields.modeSelect.value || '';
  const periodMs = 1000 / 60;
  const points = [];
  for (let i = 0; i <= 700; i++) {
    const t = 50 * i / 700;
    const theta = 2 * Math.PI * (t / periodMs);
    const halfPhase = theta % Math.PI;
    const fullPhase = theta % (2 * Math.PI);
    const vs = vm * Math.sin(theta);
    let v = 0;
    let gate = false;
    if (mode.includes('meia onda')) {
      gate = fullPhase >= alphaRad && fullPhase <= alphaRad + 0.035;
      v = fullPhase >= alphaRad && fullPhase <= Math.PI ? Math.max(0, vs) : 0;
    } else if (mode.includes('onda completa')) {
      gate = halfPhase >= alphaRad && halfPhase <= alphaRad + 0.035;
      v = halfPhase >= alphaRad ? Math.abs(vs) : 0;
    } else if (mode.includes('Controlador CA')) {
      gate = halfPhase >= alphaRad && halfPhase <= alphaRad + 0.035;
      v = halfPhase >= alphaRad ? vs : 0;
    } else {
      gate = halfPhase <= 0.04 || halfPhase >= Math.PI - 0.04;
      v = gate ? 5 : 0;
    }
    points.push({ t, v, vs, gate });
  }
  return points;
}

function drawWaveLine(ctx, rows, key, color, toX, toY, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  let started = false;
  rows.forEach(row => {
    const value = Number(row[key]);
    if (!Number.isFinite(value)) return;
    const x = toX(Number(row.t));
    const y = toY(value);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();
}

function drawGatePulses(ctx, rows, toX, toY, zeroY) {
  ctx.strokeStyle = '#ff7aa8';
  ctx.lineWidth = 3;
  rows.filter(p => p.gate).forEach(point => {
    const x = toX(point.t);
    ctx.beginPath();
    ctx.moveTo(x, zeroY);
    ctx.lineTo(x, Math.max(24, zeroY - 42));
    ctx.stroke();
  });
}

function drawVoltageAxisLabels(ctx, geo) {
  const { padLeft, padTop, plotW, plotH, ymin, ymax, xmin, xmax } = geo;
  ctx.fillStyle = '#8fb0ad';
  ctx.font = '12px Arial';
  for (let i = 0; i <= 4; i++) {
    const value = ymin + (ymax - ymin) * i / 4;
    const y = padTop + plotH - (i / 4) * plotH;
    ctx.fillText(value.toFixed(1), 10, y + 4);
  }
  for (let i = 0; i <= 4; i++) {
    const value = xmin + (xmax - xmin) * i / 4;
    const x = padLeft + (i / 4) * plotW;
    ctx.fillText(Math.round(value), x - 12, padTop + plotH + 18);
  }
}

function setupChartTooltip(canvas) {
  if (!canvas || !fields.chartTooltip) return;
  canvas.addEventListener('mousemove', event => {
    const points = state.chartPoints.get(canvas.id) || [];
    if (!points.length) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    let best = null;
    let bestDistance = Infinity;
    points.forEach(point => {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < bestDistance) {
        best = point;
        bestDistance = distance;
      }
    });
    if (!best || bestDistance > 42) {
      fields.chartTooltip.hidden = true;
      return;
    }
    fields.chartTooltip.hidden = false;
    fields.chartTooltip.style.left = `${event.offsetX + 16}px`;
    fields.chartTooltip.style.top = `${event.offsetY + 16}px`;
    if (Number.isFinite(best.voltage_v)) {
      fields.chartTooltip.innerHTML = `
        <strong>${best.tempo_ms.toFixed(2)} ms</strong><br>
        v carga: ${best.voltage_v.toFixed(2)} V<br>
        v entrada: ${best.input_v.toFixed(2)} V
      `;
    } else {
      fields.chartTooltip.innerHTML = `
        <strong>${best.tempo_ms.toFixed(0)} ms</strong><br>
        Medido: ${best.vrms_v.toFixed(3)} V<br>
        Teorico: ${Number.isFinite(best.vrms_teorico_v) ? best.vrms_teorico_v.toFixed(3) : '-'} V
      `;
    }
  });
  canvas.addEventListener('mouseleave', () => {
    fields.chartTooltip.hidden = true;
  });
}

function updateExampleImages() {
  const mode = fields.modeSelect.value || '';
  let key = 'zcd';
  if (mode.includes('meia onda')) key = 'meia_onda';
  if (mode.includes('onda completa')) key = 'onda_completa';
  if (mode.includes('Controlador CA')) key = 'controlador_ca';

  const labels = {
    zcd: 'detector de passagem por zero',
    meia_onda: 'retificador controlado de meia onda',
    onda_completa: 'retificador controlado de onda completa',
    controlador_ca: 'controlador CA',
  };

  const files = {
    zcd: ['montagem_zcd.png', 'grafico_zcd.png'],
    meia_onda: ['montagem_meia_onda_usuario_tema.png', 'grafico_meia_onda.png'],
    onda_completa: ['montagem_onda_completa_nova.png', 'grafico_onda_completa.png'],
    controlador_ca: ['montagem_controlador_ca.png', 'grafico_controlador_ca.png'],
  };

  if (fields.circuitExampleLabel) fields.circuitExampleLabel.textContent = labels[key];
  const circuitPanel = document.querySelector('.circuit-panel');
  const overview = document.querySelector('.overview-lab');
  const hideExample = key === 'controlador_ca';
  if (circuitPanel) circuitPanel.hidden = hideExample;
  if (overview) overview.classList.toggle('no-circuit-example', hideExample);
  if (!hideExample && fields.circuitImage) fields.circuitImage.src = `assets/${files[key][0]}?v=${ASSET_VERSION}`;
  if (!hideExample && fields.waveformImage) fields.waveformImage.src = `assets/${files[key][1]}?v=${ASSET_VERSION}`;
}

function drawMultiChart(canvas, series, rows, options = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#061014';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h);

  series.forEach(s => {
    const values = rows.map(r => Number(r[s.key])).filter(Number.isFinite);
    const maxValue = values.length ? Math.max(...values.map(v => Math.abs(v)), 1) : 1;
    drawSeries(ctx, rows.map(r => Number(r[s.key])), s.color, maxValue);
  });

  ctx.fillStyle = '#8fb0ad';
  ctx.font = '13px Arial';
  ctx.fillText(series.map(s => s.label).join(' / '), 16, 22);
  ctx.fillText(options.yLabel || '', 16, h - 14);
  const xLabel = options.xLabel || '';
  const labelWidth = ctx.measureText(xLabel).width;
  ctx.fillText(xLabel, Math.max(16, w - labelWidth - 16), h - 14);
}

function drawComparisonChart() {
  const grouped = groupByAlpha(getMeasurementRows());
  const rows = Object.keys(grouped).sort((a, b) => Number(a) - Number(b)).map(alpha => ({
    alpha_graus: Number(alpha),
    vrms_v: avg(grouped[alpha].map(r => r.vrms_v)),
    vrms_teorico_v: avg(grouped[alpha].map(r => r.vrms_teorico_v)),
    irms_a: avg(grouped[alpha].map(r => r.irms_a)),
    potencia_w: avg(grouped[alpha].map(r => r.potencia_w)),
  }));
  drawMultiChart(fields.compareChart, [
    { key: 'vrms_v', color: '#35f2b4', label: 'Vrms medido (V)' },
    { key: 'vrms_teorico_v', color: '#3aa7ff', label: 'Vrms teorico (V)' },
    { key: 'potencia_w', color: '#ffd166', label: 'Potencia (W)' },
  ], rows, { yLabel: 'valores calculados', xLabel: 'alpha (graus)' });
}

function drawGrid(ctx, w, h) {
  ctx.strokeStyle = 'rgba(53, 242, 180, 0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 50) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 34) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}

function drawSeries(ctx, values, color, maxValue) {
  const clean = values.map(v => Number.isFinite(v) ? v : null);
  if (clean.filter(v => v !== null).length < 2) return;
  const pad = 34;
  const w = ctx.canvas.width - pad * 2;
  const h = ctx.canvas.height - pad * 2;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  clean.forEach((value, i) => {
    if (value === null) return;
    const x = pad + (i / Math.max(clean.length - 1, 1)) * w;
    const y = pad + h - (value / maxValue) * h;
    if (!started) { ctx.moveTo(x, y); started = true; }
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function computeStats(rows) {
  const stats = {
    n: rows.length,
    vrmsMedio: avg(rows.map(r => r.vrms_v)),
    vrmsTeoricoMedio: avg(rows.map(r => r.vrms_teorico_v)),
    erroVrmsMedio: avg(rows.map(r => r.erro_vrms_v)),
    irmsMedio: avg(rows.map(r => r.irms_a)),
    potenciaMedia: avg(rows.map(r => r.potencia_w)),
    tempMedia: avg(rows.map(r => r.temp_c)),
  };
  const vsRms = clampNumber(Number(sourceVoltageInput.value), 1, 220, 12);
  stats.potenciaAparente = vsRms * stats.irmsMedio;
  stats.fpMedio = stats.potenciaAparente > 0 ? stats.potenciaMedia / stats.potenciaAparente : NaN;
  return stats;
}

function computeAlerts(last, stats) {
  const alerts = [
    'Verifique se a entrada do ensaio esta configurada em 12 Vrms.',
    'Acompanhe a tensao na carga conforme o angulo alfa e alterado.',
  ];
  if (stats.n > 0 && Number.isFinite(last.alpha_graus)) {
    if (last.alpha_graus <= 30) alerts.push('Alpha baixo: maior conducao e maior potencia na carga.');
    if (last.alpha_graus >= 140) alerts.push('Alpha alto: menor conducao e menor potencia na carga.');
  }
  return alerts;
}

function renderSummary(stats) {
  return [
    ['Amostras simuladas', stats.n],
    ['Vrms medido medio', formatUnit(stats.vrmsMedio, 'V', 3)],
    ['Vrms teorico medio', formatUnit(stats.vrmsTeoricoMedio, 'V', 3)],
    ['Erro medio Vrms', formatSignedUnit(stats.erroVrmsMedio, 'V', 3)],
    ['Irms medio', formatUnit(stats.irmsMedio, 'A', 4)],
    ['Potencia media', formatUnit(stats.potenciaMedia, 'W', 3)],
    ['Potencia aparente', formatUnit(stats.potenciaAparente, 'VA', 3)],
    ['Fator de potencia', formatNumber(stats.fpMedio, 3)],
    ['Temperatura media', formatUnit(stats.tempMedia, 'C', 2)],
  ].map(([k, v]) => `<div class="summary-row"><span>${k}</span><strong>${v}</strong></div>`).join('');
}

function renderModeCompare() {
  const groups = {};
  getMeasurementRows().forEach(r => {
    const key = r.circuito || 'sem modo';
    groups[key] = groups[key] || [];
    groups[key].push(r);
  });
  return Object.keys(groups).map(key => {
    const st = computeStats(groups[key]);
    return `<div class="summary-row"><span>${key}</span><strong>${formatUnit(st.potenciaMedia, 'W', 3)}</strong></div>`;
  }).join('') || '<div class="summary-row"><span>Nenhuma medicao</span><strong>-</strong></div>';
}

function buildReport(stats, alerts) {
  const last = getLastMeasurementRow() || {};
  return [
    'Resumo do ensaio - Sistema de Monitoramento e Controle de Potencia',
    '',
    `Ensaio: ${fields.testName.value || 'nao informado'}`,
    `Circuito: ${fields.modeSelect.value || 'nao informado'}`,
    `Modelo: processamento dos dados do ensaio e calculo das grandezas eletricas`,
    `Fonte considerada: ${sourceVoltageInput.value} Vrms`,
    `Carga considerada: ${loadResistanceInput.value} ohms`,
    '',
    `Alpha atual: ${state.alpha} graus`,
    `Periodo ZCD teorico: ${formatUnit(last.periodo_zcd_us, 'us', 0)}`,
    `Frequencia teorica: ${formatUnit(last.frequencia_hz, 'Hz', 3)}`,
    `Atraso de disparo teorico: ${formatUnit(last.atraso_us, 'us', 0)}`,
    '',
    `Vrms medido medio: ${formatUnit(stats.vrmsMedio, 'V', 3)}`,
    `Vrms teorico medio: ${formatUnit(stats.vrmsTeoricoMedio, 'V', 3)}`,
    `Erro medio de Vrms: ${formatSignedUnit(stats.erroVrmsMedio, 'V', 3)}`,
    `Irms medio: ${formatUnit(stats.irmsMedio, 'A', 4)}`,
    `Potencia media: ${formatUnit(stats.potenciaMedia, 'W', 3)}`,
    `Fator de potencia medio: ${formatNumber(stats.fpMedio, 3)}`,
    '',
    'Interpretacao:',
    'O aumento do angulo de disparo reduz o intervalo de conducao do semiciclo e diminui os valores RMS e a potencia teorica entregue a carga. O comportamento e coerente com o controle de fase em retificadores controlados e controladores CA.',
    '',
    'Observacoes:',
    ...alerts.map(a => `- ${a}`),
  ].join('\n');
}

function getMeasurementRows() {
  return state.rows.filter(r => r.tipo === 'MEDICAO' && [r.vrms_v, r.irms_a, r.potencia_w].some(Number.isFinite));
}

function getLastMeasurementRow() {
  return [...state.rows].reverse().find(r => r.tipo === 'MEDICAO') || {};
}

function getLastUsefulRow() {
  return [...state.rows].reverse().find(r => r.tipo !== 'INFO') || {};
}

function groupByAlpha(rows) {
  return rows.reduce((acc, row) => {
    const key = Number.isFinite(row.alpha_graus) ? String(row.alpha_graus) : 'sem alpha';
    acc[key] = acc[key] || [];
    acc[key].push(row);
    return acc;
  }, {});
}

function avg(values) {
  const nums = values.map(Number).filter(Number.isFinite);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : NaN;
}

function downloadCsv() {
  const headers = ['tipo','ensaio','circuito','tempo_ms','contador_zcd','periodo_zcd_us','frequencia_hz','alpha_graus','atraso_us','largura_pulso_us','reles','d4_gate','vrms_v','vrms_teorico_v','erro_vrms_v','irms_a','irms_teorico_a','potencia_w','potencia_teorica_w','temp_c','observacao'];
  const lines = [headers.join(',')].concat(state.rows.map(row => headers.map(h => row[h] ?? '').join(',')));
  downloadText(lines.join('\n'), 'dados_teoricos_dashboard_ic.csv', 'text/csv;charset=utf-8');
}

function downloadReport() {
  downloadText(fields.reportText.value, 'resumo_teorico_ensaio_ic.txt', 'text/plain;charset=utf-8');
}

function downloadText(text, filename, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function clearData() {
  state.rows = [];
  state.sampleIndex = 0;
  render();
}

function parseOptionalNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : '';
}

function cell(value) {
  return value === undefined || value === null ? '' : String(value);
}

function formatUnit(value, unit, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  return `${number.toFixed(digits)} ${unit}`;
}

function formatSignedUnit(value, unit, digits) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  const sign = number > 0 ? '+' : '';
  return `${sign}${number.toFixed(digits)} ${unit}`;
}

function formatNumber(value, digits) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : '-';
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampNumber(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
