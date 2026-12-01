(() => {
  'use strict';

  const PRESETS = {
    pje: { maxKb: 1500, maxDim: 1600, label: 'PJe / TRT' },
    esaj: { maxKb: 1000, maxDim: 1500, label: 'e-SAJ' },
    govbr: { maxKb: 500, maxDim: 1400, label: 'gov.br / Receita' },
    rh: { maxKb: 2500, maxDim: 2200, label: 'RH / Alta Leitura' },
  };

  const els = {
    preset: document.getElementById('portal-preset'),
    maxKb: document.getElementById('max-kb'),
    maxDim: document.getElementById('max-dim'),
    outputFmt: document.getElementById('output-format'),
    wmEnabled: document.getElementById('wm-enabled'),
    wmPurpose: document.getElementById('wm-purpose'),
    wmDate: document.getElementById('wm-date'),
    wmColor: document.getElementById('wm-color'),
    wmOpacity: document.getElementById('wm-opacity'),
    wmOpacityVal: document.getElementById('wm-opacity-val'),
    wmAngle: document.getElementById('wm-angle'),
    wmAngleVal: document.getElementById('wm-angle-val'),
    wmTiled: document.getElementById('wm-tiled'),
    reprocessBtn: document.getElementById('reprocess-btn'),
    dropzone: document.getElementById('dropzone'),
    fileInput: document.getElementById('file-input'),
    demoBtn: document.getElementById('demo-doc-btn'),
    heroDemoBtn: document.getElementById('hero-demo-btn'),
    statCount: document.getElementById('stat-count'),
    statOrig: document.getElementById('stat-orig'),
    statOpt: document.getElementById('stat-opt'),
    statExif: document.getElementById('stat-exif'),
    statusBanner: document.getElementById('status-banner'),
    downloadZipBtn: document.getElementById('download-zip-btn'),
    clearBtn: document.getElementById('clear-btn'),
    resultsList: document.getElementById('results-list'),
    licensePanel: document.getElementById('license-panel'),
    licenseTitle: document.getElementById('license-title'),
    licenseDesc: document.getElementById('license-desc'),
    compareModal: document.getElementById('compare-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    compareOrigLabel: document.getElementById('compare-orig-label'),
    compareOrigImg: document.getElementById('compare-orig-img'),
    compareOptLabel: document.getElementById('compare-opt-label'),
    compareOptImg: document.getElementById('compare-opt-img'),
  };

  /** @type {Array<{id: string, name: string, file: Blob, exifTags: number, origUrl: string, origBytes: number, optBlob: Blob|null, optUrl: string, optBytes: number, origW: number, origH: number, outW: number, outH: number, withinTarget: boolean, error: string|null}>} */
  const queue = [];

  function todayPtBr() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    return dd + '/' + mm + '/' + now.getFullYear();
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    const kb = bytes / 1024;
    if (kb < 1024) return kb.toFixed(1).replace('.', ',') + ' KB';
    return (kb / 1024).toFixed(2).replace('.', ',') + ' MB';
  }

  function countJpegExifTags(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return 0;
    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffda || marker === 0xffd9) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > view.byteLength) break;
      if (marker === 0xffe1 && segLen > 14) {
        const isExif =
          view.getUint8(offset + 2) === 0x45 &&
          view.getUint8(offset + 3) === 0x78 &&
          view.getUint8(offset + 4) === 0x69 &&
          view.getUint8(offset + 5) === 0x66;
        if (isExif) {
          const tiffStart = offset + 8;
          const little = view.getUint16(tiffStart, false) === 0x4949;
          const ifdOffset = view.getUint32(tiffStart + 4, little);
          if (tiffStart + ifdOffset + 2 <= view.byteLength) {
            const entries = view.getUint16(tiffStart + ifdOffset, little);
            return Math.max(1, entries);
          }
          return 1;
        }
      }
      offset += segLen;
    }
    return 0;
  }

  function readOptions() {
    const maxKb = Math.max(30, Math.min(15000, Number(els.maxKb.value) || 1500));
    const maxDim = Math.max(300, Math.min(4000, Number(els.maxDim.value) || 1600));
    const mime = els.outputFmt.value === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const purpose = (els.wmPurpose.value || '').trim().toUpperCase() || 'USO RESTRITO / PROTOCOLO';
    const dateTxt = (els.wmDate.value || '').trim() || todayPtBr();
    return {
      maxKb,
      maxDim,
      mime,
      ext: mime === 'image/webp' ? '.webp' : '.jpg',
      wmEnabled: Boolean(els.wmEnabled.checked),
      wmText: 'CÓPIA EXCLUSIVA PARA: ' + purpose + ' • ' + dateTxt,
      wmColor: els.wmColor.value || '#0f3a66',
      wmOpacity: Math.max(0.08, Math.min(0.65, (Number(els.wmOpacity.value) || 28) / 100)),
      wmAngle: Number(els.wmAngle.value) || -30,
      wmTiled: Boolean(els.wmTiled.checked),
    };
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Falha ao codificar imagem no navegador.'));
        },
        mime,
        quality
      );
    });
  }

  function loadImageFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      };
      img.src = url;
    });
  }

  function paintWatermark(ctx, width, height, opts) {
    if (!opts.wmEnabled) return;
    ctx.save();
    ctx.globalAlpha = opts.wmOpacity;
    ctx.fillStyle = opts.wmColor;
    const baseSize = Math.max(14, Math.round(Math.min(width, height) * 0.026));
    ctx.font = '700 ' + baseSize + 'px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rad = (opts.wmAngle * Math.PI) / 180;

    if (opts.wmTiled) {
      const textWidth = Math.max(180, ctx.measureText(opts.wmText).width);
      const stepX = textWidth + Math.max(90, baseSize * 3);
      const stepY = Math.max(120, baseSize * 4.8);
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rad);
      const diag = Math.ceil(Math.hypot(width, height) * 0.75);
      for (let y = -diag; y <= diag; y += stepY) {
        const shift = Math.round(y / stepY) % 2 === 0 ? 0 : stepX * 0.5;
        for (let x = -diag - stepX; x <= diag + stepX; x += stepX) {
          ctx.fillText(opts.wmText, x + shift, y);
        }
      }
    } else {
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rad);
      ctx.fillText(opts.wmText, 0, 0);
    }
    ctx.restore();
  }

  function drawScaled(img, targetW, targetH, opts) {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    paintWatermark(ctx, targetW, targetH, opts);
    return canvas;
  }

  async function processSingleItem(item, opts) {
    const img = await loadImageFromBlob(item.file);
    item.origW = img.naturalWidth || img.width;
    item.origH = img.naturalHeight || img.height;

    const scale0 = Math.min(1, opts.maxDim / Math.max(item.origW, item.origH));
    let curW = Math.max(120, Math.round(item.origW * scale0));
    let curH = Math.max(120, Math.round(item.origH * scale0));
    const maxBytes = opts.maxKb * 1024;

    let bestBlob = null;
    for (let pass = 0; pass < 3; pass += 1) {
      const canvas = drawScaled(img, curW, curH, opts);
      let lo = 0.28;
      let hi = 0.90;
      let passBest = await canvasToBlob(canvas, opts.mime, hi);

      if (passBest.size > maxBytes) {
        let lowBlob = await canvasToBlob(canvas, opts.mime, lo);
        passBest = lowBlob;
        if (lowBlob.size <= maxBytes) {
          for (let step = 0; step < 6; step += 1) {
            const mid = (lo + hi) / 2;
            const candidate = await canvasToBlob(canvas, opts.mime, mid);
            if (candidate.size <= maxBytes) {
              passBest = candidate;
              lo = mid;
            } else {
              hi = mid;
            }
          }
        }
      }
      bestBlob = passBest;
      if (bestBlob.size <= maxBytes) break;
      curW = Math.max(320, Math.round(curW * 0.78));
      curH = Math.max(320, Math.round(curH * 0.78));
    }

    if (item.optUrl) URL.revokeObjectURL(item.optUrl);
    item.optBlob = bestBlob;
    item.optUrl = URL.createObjectURL(bestBlob);
    item.optBytes = bestBlob.size;
    item.outW = curW;
    item.outH = curH;
    item.withinTarget = bestBlob.size <= maxBytes;
    item.error = null;
  }

  function makeOutputName(origName, ext) {
    const dot = origName.lastIndexOf('.');
    const base = dot > 0 ? origName.slice(0, dot) : origName;
    return base + '_lgpd_otimizado' + ext;
  }

  function updateSummary() {
    let origSum = 0;
    let optSum = 0;
    let exifSum = 0;
    let readyCount = 0;

    queue.forEach((item) => {
      origSum += item.origBytes;
      exifSum += item.exifTags;
      if (item.optBlob) {
        optSum += item.optBytes;
        readyCount += 1;
      }
    });

    els.statCount.textContent = String(queue.length);
    els.statOrig.textContent = formatSize(origSum);
    els.statOpt.textContent = formatSize(optSum);
    els.statExif.textContent = exifSum + (exifSum === 1 ? ' tag' : ' tags');
    els.downloadZipBtn.disabled = readyCount === 0;
    els.clearBtn.disabled = queue.length === 0;
  }

  function openCompareModal(item) {
    els.compareOrigLabel.textContent = 'Original (' + formatSize(item.origBytes) + ' • ' + item.origW + 'x' + item.origH + ')';
    els.compareOptLabel.textContent = 'Otimizado LGPD (' + formatSize(item.optBytes) + ' • ' + item.outW + 'x' + item.outH + ')';
    els.compareOrigImg.src = item.origUrl;
    els.compareOptImg.src = item.optUrl;
    els.compareModal.hidden = false;
  }

  function renderResults() {
    const opts = readOptions();
    if (queue.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhum documento carregado ainda. Selecione imagens locais ou clique em "Carregar Documento Fictício de Teste".';
      els.resultsList.replaceChildren(empty);
      updateSummary();
      return;
    }

    const fragment = document.createDocumentFragment();
    queue.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'result-card';

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'thumb-wrap';
      const thumbImg = document.createElement('img');
      thumbImg.alt = 'Prévia de ' + item.name;
      thumbImg.src = item.optUrl || item.origUrl;
      thumbWrap.appendChild(thumbImg);
      card.appendChild(thumbWrap);

      const content = document.createElement('div');

      const head = document.createElement('div');
      head.className = 'result-head';
      const nameEl = document.createElement('div');
      nameEl.className = 'result-name';
      nameEl.textContent = item.name;
      head.appendChild(nameEl);
      content.appendChild(head);

      const badges = document.createElement('div');
      badges.className = 'badge-row';

      const exifBadge = document.createElement('span');
      exifBadge.className = 'badge badge-info';
      exifBadge.textContent = item.exifTags > 0 ? item.exifTags + ' tags EXIF/GPS removidas' : 'Metadados higienizados';
      badges.appendChild(exifBadge);

      const statusBadge = document.createElement('span');
      if (item.error) {
        statusBadge.className = 'badge badge-warn';
        statusBadge.textContent = 'Erro: ' + item.error;
      } else if (item.withinTarget) {
        statusBadge.className = 'badge badge-ok';
        statusBadge.textContent = 'Dentro da meta (' + opts.maxKb + ' KB)';
      } else {
        statusBadge.className = 'badge badge-warn';
        statusBadge.textContent = 'Acima da meta (' + formatSize(item.optBytes) + ')';
      }
      badges.appendChild(statusBadge);
      content.appendChild(badges);

      const metrics = document.createElement('div');
      metrics.className = 'metrics-grid';

      const m1 = document.createElement('div');
      m1.textContent = 'Original';
      const s1 = document.createElement('strong');
      s1.textContent = formatSize(item.origBytes) + ' (' + item.origW + 'x' + item.origH + ')';
      m1.appendChild(s1);

      const m2 = document.createElement('div');
      m2.textContent = 'Otimizado';
      const s2 = document.createElement('strong');
      s2.textContent = item.optBlob ? formatSize(item.optBytes) + ' (' + item.outW + 'x' + item.outH + ')' : '—';
      m2.appendChild(s2);

      const m3 = document.createElement('div');
      m3.textContent = 'Redução';
      const s3 = document.createElement('strong');
      const pct = item.origBytes > 0 && item.optBlob ? Math.round((1 - item.optBytes / item.origBytes) * 100) : 0;
      s3.textContent = pct + '%';
      m3.appendChild(s3);

      metrics.append(m1, m2, m3);
      content.appendChild(metrics);

      if (item.optBlob) {
        const actions = document.createElement('div');
        actions.className = 'card-actions';

        const dlLink = document.createElement('a');
        dlLink.className = 'btn btn-primary btn-sm';
        dlLink.href = item.optUrl;
        dlLink.download = makeOutputName(item.name, opts.ext);
        dlLink.textContent = 'Baixar Arquivo';

        const cmpBtn = document.createElement('button');
        cmpBtn.type = 'button';
        cmpBtn.className = 'btn btn-outline btn-sm';
        cmpBtn.textContent = 'Comparar Antes/Depois';
        cmpBtn.addEventListener('click', () => openCompareModal(item));

        actions.append(dlLink, cmpBtn);
        content.appendChild(actions);
      }

      card.appendChild(content);
      fragment.appendChild(card);
    });

    els.resultsList.replaceChildren(fragment);
    updateSummary();
  }

  async function reprocessAll() {
    if (queue.length === 0) return;
    const opts = readOptions();
    els.statusBanner.textContent = 'Processando ' + queue.length + ' arquivo(s) localmente...';
    for (const item of queue) {
      try {
        await processSingleItem(item, opts);
      } catch (err) {
        item.error = err && err.message ? err.message : 'Erro desconhecido';
      }
    }
    els.statusBanner.textContent = 'Concluído! Todos os arquivos foram higienizados e otimizados no navegador.';
    renderResults();
  }

  async function addFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((f) => /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (incoming.length === 0) {
      els.statusBanner.textContent = 'Selecione imagens válidas em JPG, PNG ou WebP.';
      return;
    }
    const opts = readOptions();
    els.statusBanner.textContent = 'Lendo e removendo metadados EXIF/GPS...';
    for (const file of incoming) {
      const buf = await file.arrayBuffer();
      const exifTags = countJpegExifTags(buf);
      const item = {
        id: String(Date.now()) + '-' + Math.random().toString(16).slice(2),
        name: file.name,
        file,
        exifTags,
        origUrl: URL.createObjectURL(file),
        origBytes: file.size,
        optBlob: null,
        optUrl: '',
        optBytes: 0,
        origW: 0,
        origH: 0,
        outW: 0,
        outH: 0,
        withinTarget: false,
        error: null,
      };
      try {
        await processSingleItem(item, opts);
      } catch (err) {
        item.error = err && err.message ? err.message : 'Erro ao processar';
      }
      queue.push(item);
    }
    els.statusBanner.textContent = queue.length + ' documento(s) pronto(s) para download.';
    renderResults();
  }

  function injectSyntheticExifIntoJpeg(jpegBytes) {
    // Cria bloco APP1 Exif sintético mínimo (4 tags IFD0) para demonstração real do contador
    const exifHeader = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
    const tiffHeader = [0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00];
    const makeEntry = (tag, type, count, val) => [
      tag & 0xff, (tag >> 8) & 0xff,
      type & 0xff, (type >> 8) & 0xff,
      count & 0xff, (count >> 8) & 0xff, (count >> 16) & 0xff, (count >> 24) & 0xff,
      val & 0xff, (val >> 8) & 0xff, (val >> 16) & 0xff, (val >> 24) & 0xff,
    ];
    const ifd = [
      0x03, 0x00,
      ...makeEntry(0x0112, 3, 1, 1),
      ...makeEntry(0x011a, 5, 1, 72),
      ...makeEntry(0x8825, 4, 1, 64),
      0x00, 0x00, 0x00, 0x00,
    ];
    const app1Payload = new Uint8Array([...exifHeader, ...tiffHeader, ...ifd]);
    const segLen = app1Payload.length + 2;
    const out = new Uint8Array(jpegBytes.length + 4 + app1Payload.length);
    out[0] = jpegBytes[0];
    out[1] = jpegBytes[1];
    out[2] = 0xff;
    out[3] = 0xe1;
    out[4] = (segLen >> 8) & 0xff;
    out[5] = segLen & 0xff;
    out.set(app1Payload, 6);
    out.set(jpegBytes.slice(2), 6 + app1Payload.length);
    return out;
  }

  async function loadSyntheticDemoDoc() {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1040;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f3a66';
    ctx.fillRect(60, 60, 1480, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px system-ui, sans-serif';
    ctx.fillText('COMPROVANTE FICTÍCIO DE DEMONSTRAÇÃO', 100, 138);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(60, 220, 1480, 740);

    ctx.fillStyle = '#1e293b';
    ctx.font = '600 30px system-ui, sans-serif';
    const rows = [
      'Documento Modelo: CNH / Comprovante Ilustrativo (Dados Fictícios)',
      'Titular: MARIA EXEMPLO DA SILVA',
      'Finalidade original: Protocolo Digital / Simulação LGPD',
      'Metadados embutidos neste teste: Orientação, Resolução e Ponteiro GPS sintético',
      'Observe após o processamento: todas as tags EXIF/GPS são apagadas.',
    ];
    rows.forEach((line, idx) => {
      ctx.fillText(line, 110, 320 + idx * 92);
    });

    const rawBlob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    const rawArr = new Uint8Array(await rawBlob.arrayBuffer());
    const withExif = injectSyntheticExifIntoJpeg(rawArr);
    const demoFile = new File([withExif], 'documento_ficticio_exemplo.jpg', { type: 'image/jpeg' });
    await addFiles([demoFile]);
    document.getElementById('ferramenta').scrollIntoView({ behavior: 'smooth' });
  }

  // ZIP uncompressed builder (STORE) com CRC32 padrão
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function buildZipBlob(entries) {
    const encoder = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = new Uint8Array(await entry.blob.arrayBuffer());
      const crc = crc32(dataBytes);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(8, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      local.set(nameBytes, 30);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      parts.push(local, dataBytes);
      central.push(cd);
      offset += local.length + dataBytes.length;
    }

    const cdSize = central.reduce((acc, buf) => acc + buf.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob([...parts, ...central, eocd], { type: 'application/zip' });
  }

  // Event listeners
  els.preset.addEventListener('change', () => {
    const preset = PRESETS[els.preset.value];
    if (preset) {
      els.maxKb.value = String(preset.maxKb);
      els.maxDim.value = String(preset.maxDim);
    }
    reprocessAll();
  });

  [els.maxKb, els.maxDim].forEach((input) => {
    input.addEventListener('input', () => {
      els.preset.value = 'custom';
    });
  });

  els.wmOpacity.addEventListener('input', () => {
    els.wmOpacityVal.textContent = els.wmOpacity.value + '%';
  });

  els.wmAngle.addEventListener('input', () => {
    els.wmAngleVal.textContent = els.wmAngle.value + '°';
  });

  document.querySelectorAll('.chip[data-purpose]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip[data-purpose]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      els.wmPurpose.value = chip.getAttribute('data-purpose') || '';
      reprocessAll();
    });
  });

  els.reprocessBtn.addEventListener('click', reprocessAll);
  els.fileInput.addEventListener('change', (ev) => {
    addFiles(ev.target.files);
    els.fileInput.value = '';
  });

  els.dropzone.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    els.dropzone.classList.add('is-dragover');
  });
  els.dropzone.addEventListener('dragleave', () => {
    els.dropzone.classList.remove('is-dragover');
  });
  els.dropzone.addEventListener('drop', (ev) => {
    ev.preventDefault();
    els.dropzone.classList.remove('is-dragover');
    addFiles(ev.dataTransfer ? ev.dataTransfer.files : []);
  });

  els.demoBtn.addEventListener('click', loadSyntheticDemoDoc);
  els.heroDemoBtn.addEventListener('click', loadSyntheticDemoDoc);

  els.clearBtn.addEventListener('click', () => {
    while (queue.length > 0) {
      const item = queue.pop();
      if (item.origUrl) URL.revokeObjectURL(item.origUrl);
      if (item.optUrl) URL.revokeObjectURL(item.optUrl);
    }
    els.statusBanner.textContent = 'Fila limpa. Selecione novos arquivos ou teste o documento fictício.';
    renderResults();
  });

  els.downloadZipBtn.addEventListener('click', async () => {
    const opts = readOptions();
    const validEntries = queue
      .filter((item) => item.optBlob)
      .map((item) => ({ name: makeOutputName(item.name, opts.ext), blob: item.optBlob }));
    if (validEntries.length === 0) return;
    const zipBlob = await buildZipBlob(validEntries);
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'compactadoc_lgpd_lote.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  els.closeModalBtn.addEventListener('click', () => {
    els.compareModal.hidden = true;
  });
  els.compareModal.addEventListener('click', (ev) => {
    if (ev.target === els.compareModal) els.compareModal.hidden = true;
  });

  document.querySelectorAll('[data-plan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const plan = btn.getAttribute('data-plan');
      els.licensePanel.hidden = false;
      if (plan === 'office') {
        els.licenseTitle.textContent = 'Pacote Escritório / RH Selecionado — R$ 147 (pagamento único)';
        els.licenseDesc.textContent = 'Licença para até 10 estações Windows/Linux/macOS com gui.py + processor.py em lote para imagens e PDFs multipáginas, perfis PJe/e-SAJ/gov.br e código-fonte auditável.';
      } else {
        els.licenseTitle.textContent = 'Licença Individual Desktop Selecionada — R$ 47 (pagamento único)';
        els.licenseDesc.textContent = 'Inclui processador offline completo em Python (imagens + PDFs com remoção de /Info e XMP), interface 1-clique (gui.py) e automação CLI.';
      }
      els.licensePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  if (els.wmDate && !els.wmDate.value) {
    els.wmDate.value = todayPtBr();
  }
  renderResults();
})();
