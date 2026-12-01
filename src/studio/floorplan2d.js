export class Floorplan2DEditor {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange;

    this.tool = 'wall'; // 'wall' | 'room-wood' | 'room-marble' | 'door' | 'window' | 'calibrate'
    this.bgImage = null;
    this.bgOpacity = 0.55;

    // Meters <-> Canvas pixels mapping
    this.pxPerMeter = 52;
    this.offsetX = 48;
    this.offsetY = 48;

    this.state = {
      name: 'Minha Planta 3D',
      paletteId: 'classico-freijo',
      rooms: [],
      walls: [],
      doors: [],
      windows: [],
      items: [],
      mirrors: [],
      rugs: [],
      curtains: [],
      teleports: []
    };

    this.history = [];
    this.isDrawing = false;
    this.startPt = null;
    this.curPt = null;

    this._bindEvents();
    this.render();
  }

  setTool(tool) {
    this.tool = tool;
  }

  setBgOpacity(val) {
    this.bgOpacity = val;
    this.render();
  }

  setBackgroundImage(img) {
    this.bgImage = img;
    // Fit image inside canvas with margin
    const pad = 32;
    const maxW = this.canvas.width - pad * 2;
    const maxH = this.canvas.height - pad * 2;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    this.imgDraw = {
      x: (this.canvas.width - img.width * scale) / 2,
      y: (this.canvas.height - img.height * scale) / 2,
      w: img.width * scale,
      h: img.height * scale
    };
    this.render();
  }

  loadFromProject(project) {
    this._pushHistory();
    this.state = {
      name: project.meta?.name || 'Minha Planta 3D',
      paletteId: project.meta?.paletteId || 'classico-freijo',
      rooms: structuredClone(project.rooms || []),
      walls: structuredClone(project.walls || []),
      doors: structuredClone(project.doors || []),
      windows: structuredClone(project.windows || []),
      items: structuredClone(project.items || []),
      mirrors: structuredClone(project.mirrors || []),
      rugs: structuredClone(project.rugs || []),
      curtains: structuredClone(project.curtains || []),
      teleports: structuredClone(project.teleports || [])
    };
    this._fitViewportToProject();
    this.render();
    this.onChange?.(this.getCounts());
  }

  _fitViewportToProject() {
    const xs = [
      ...this.state.walls.flatMap(w => [w.x1, w.x2]),
      ...this.state.rooms.flatMap(r => r.x !== undefined ? [r.x, r.x + r.w] : [])
    ];
    const zs = [
      ...this.state.walls.flatMap(w => [w.z1, w.z2]),
      ...this.state.rooms.flatMap(r => r.z !== undefined ? [r.z, r.z + r.d] : [])
    ];
    if (xs.length === 0) return;
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const spanX = Math.max(2, maxX - minX);
    const spanZ = Math.max(2, maxZ - minZ);
    const pad = 54;
    this.pxPerMeter = Math.min((this.canvas.width - pad * 2) / spanX, (this.canvas.height - pad * 2) / spanZ);
    this.offsetX = pad - minX * this.pxPerMeter;
    this.offsetY = pad - minZ * this.pxPerMeter;
  }

  clearAll() {
    this._pushHistory();
    this.state.rooms = [];
    this.state.walls = [];
    this.state.doors = [];
    this.state.windows = [];
    this.state.items = [];
    this.state.mirrors = [];
    this.state.rugs = [];
    this.state.curtains = [];
    this.state.teleports = [];
    this.render();
    this.onChange?.(this.getCounts());
  }

  undo() {
    if (this.history.length === 0) return;
    this.state = this.history.pop();
    this.render();
    this.onChange?.(this.getCounts());
  }

  _pushHistory() {
    this.history.push(structuredClone(this.state));
    if (this.history.length > 25) this.history.shift();
  }

  getCounts() {
    return {
      walls: this.state.walls.length,
      rooms: this.state.rooms.length,
      doors: this.state.doors.length,
      windows: this.state.windows.length,
      items: this.state.items.length
    };
  }

  pxToMeters(px, py) {
    return {
      x: (px - this.offsetX) / this.pxPerMeter,
      z: (py - this.offsetY) / this.pxPerMeter
    };
  }

  metersToPx(x, z) {
    return {
      x: x * this.pxPerMeter + this.offsetX,
      y: z * this.pxPerMeter + this.offsetY
    };
  }

  _snapMeters(pt) {
    // Snap to existing wall endpoints first
    for (const w of this.state.walls) {
      if (Math.hypot(w.x1 - pt.x, w.z1 - pt.z) < 0.22) return { x: w.x1, z: w.z1 };
      if (Math.hypot(w.x2 - pt.x, w.z2 - pt.z) < 0.22) return { x: w.x2, z: w.z2 };
    }
    return {
      x: Math.round(pt.x * 20) / 20, // 5 cm grid
      z: Math.round(pt.z * 20) / 20
    };
  }

  _getPointerPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      px: (e.clientX - rect.left) * scaleX,
      py: (e.clientY - rect.top) * scaleY
    };
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', e => {
      const { px, py } = this._getPointerPos(e);
      const m = this._snapMeters(this.pxToMeters(px, py));

      if (this.tool === 'door' || this.tool === 'window') {
        this._pushHistory();
        const rotY = this._guessWallAngle(m.x, m.z);
        if (this.tool === 'door') {
          this.state.doors.push({ x: m.x, z: m.z, rotY, w: 0.80, h: 2.12 });
        } else {
          this.state.windows.push({ x: m.x, z: m.z, rotY, w: 1.50, h: 1.40, y: 1.0, isBalcony: false });
        }
        this.render();
        this.onChange?.(this.getCounts());
        return;
      }

      this.isDrawing = true;
      this.startPt = this.tool === 'calibrate' ? { px, py } : m;
      this.curPt = this.startPt;
      this.render();
    });

    this.canvas.addEventListener('pointermove', e => {
      if (!this.isDrawing) return;
      const { px, py } = this._getPointerPos(e);
      if (this.tool === 'calibrate') {
        this.curPt = { px, py };
      } else {
        let m = this._snapMeters(this.pxToMeters(px, py));
        if (this.tool === 'wall' && this.startPt) {
          // Gentle orthogonal lock if within 12 deg
          if (Math.abs(m.x - this.startPt.x) < 0.16) m.x = this.startPt.x;
          if (Math.abs(m.z - this.startPt.z) < 0.16) m.z = this.startPt.z;
        }
        this.curPt = m;
      }
      this.render();
    });

    window.addEventListener('pointerup', () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;

      if (this.tool === 'calibrate' && this.startPt && this.curPt) {
        const distPx = Math.hypot(this.curPt.px - this.startPt.px, this.curPt.py - this.startPt.py);
        if (distPx > 15) {
          const valStr = prompt('Qual a medida real (em metros) dessa linha que você traçou? Ex: 3.60', '3.60');
          const meters = parseFloat((valStr || '').replace(',', '.'));
          if (Number.isFinite(meters) && meters > 0.2) {
            this.pxPerMeter = distPx / meters;
          }
        }
      } else if (this.tool === 'wall' && this.startPt && this.curPt) {
        const len = Math.hypot(this.curPt.x - this.startPt.x, this.curPt.z - this.startPt.z);
        if (len >= 0.25) {
          this._pushHistory();
          this.state.walls.push({
            id: 'w-' + Date.now().toString(36),
            x1: this.startPt.x,
            z1: this.startPt.z,
            x2: this.curPt.x,
            z2: this.curPt.z,
            h: 2.68
          });
          this.onChange?.(this.getCounts());
        }
      } else if ((this.tool === 'room-wood' || this.tool === 'room-marble') && this.startPt && this.curPt) {
        const x = Math.min(this.startPt.x, this.curPt.x);
        const z = Math.min(this.startPt.z, this.curPt.z);
        const w = Math.abs(this.curPt.x - this.startPt.x);
        const d = Math.abs(this.curPt.z - this.startPt.z);
        if (w >= 0.5 && d >= 0.5) {
          this._pushHistory();
          const idx = this.state.rooms.length + 1;
          const floor = this.tool === 'room-marble' ? 'marble' : 'wood';
          this.state.rooms.push({
            id: `comodo-${idx}`,
            name: floor === 'marble' ? `Área Molhada ${idx}` : `Ambiente ${idx}`,
            x: Number(x.toFixed(2)),
            z: Number(z.toFixed(2)),
            w: Number(w.toFixed(2)),
            d: Number(d.toFixed(2)),
            floor
          });
          this.onChange?.(this.getCounts());
        }
      }

      this.startPt = null;
      this.curPt = null;
      this.render();
    });
  }

  _guessWallAngle(x, z) {
    let bestDist = Infinity;
    let bestAngle = 0;
    for (const w of this.state.walls) {
      const mx = (w.x1 + w.x2) / 2;
      const mz = (w.z1 + w.z2) / 2;
      const d = Math.hypot(mx - x, mz - z);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = -Math.atan2(w.z2 - w.z1, w.x2 - w.x1);
      }
    }
    return bestDist < 2.5 ? bestAngle : 0;
  }

  toProjectJson(nameOverride, paletteIdOverride) {
    // Shift coordinates so minX/minZ start nicely near 0
    const xs = [
      ...this.state.walls.flatMap(w => [w.x1, w.x2]),
      ...this.state.rooms.flatMap(r => r.x !== undefined ? [r.x, r.x + r.w] : [])
    ];
    const zs = [
      ...this.state.walls.flatMap(w => [w.z1, w.z2]),
      ...this.state.rooms.flatMap(r => r.z !== undefined ? [r.z, r.z + r.d] : [])
    ];
    const areaM2 = this.state.rooms.reduce((acc, r) => acc + ((r.w || 0) * (r.d || 0)), 0) ||
      (xs.length ? (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) : 45);

    const teleports = this.state.teleports.length > 0
      ? this.state.teleports
      : this.state.rooms.map(r => ({
          id: r.id,
          label: r.name,
          x: Number((r.x + r.w / 2).toFixed(2)),
          z: Number((r.z + r.d / 2).toFixed(2)),
          yaw: 0
        }));

    return {
      meta: {
        name: nameOverride || this.state.name || 'Minha Planta 3D',
        areaM2: Number(areaM2.toFixed(1)),
        wallHeight: 2.68,
        wallThickness: 0.14,
        paletteId: paletteIdOverride || this.state.paletteId || 'classico-freijo',
        lightingMode: 'morning'
      },
      rooms: structuredClone(this.state.rooms),
      walls: structuredClone(this.state.walls),
      doors: structuredClone(this.state.doors),
      windows: structuredClone(this.state.windows),
      curtains: structuredClone(this.state.curtains),
      mirrors: structuredClone(this.state.mirrors),
      rugs: structuredClone(this.state.rugs),
      items: structuredClone(this.state.items),
      teleports
    };
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#faf7f2';
    ctx.fillRect(0, 0, W, H);

    // 1. Metric grid
    ctx.strokeStyle = 'rgba(160, 130, 95, 0.14)';
    ctx.lineWidth = 1;
    const step = this.pxPerMeter * 0.5; // 50cm grid
    if (step > 8) {
      for (let x = this.offsetX % step; x < W; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = this.offsetY % step; y < H; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    }

    // 2. Uploaded background floorplan image
    if (this.bgImage && this.imgDraw) {
      ctx.save();
      ctx.globalAlpha = this.bgOpacity;
      ctx.drawImage(this.bgImage, this.imgDraw.x, this.imgDraw.y, this.imgDraw.w, this.imgDraw.h);
      ctx.restore();
    }

    // 3. Rooms
    for (const r of this.state.rooms) {
      if (r.x === undefined) continue;
      const p = this.metersToPx(r.x, r.z);
      const rw = r.w * this.pxPerMeter;
      const rd = r.d * this.pxPerMeter;
      ctx.fillStyle = r.floor === 'marble' ? 'rgba(130, 175, 200, 0.24)' : 'rgba(196, 146, 86, 0.24)';
      ctx.fillRect(p.x, p.y, rw, rd);
      ctx.strokeStyle = r.floor === 'marble' ? 'rgba(70, 120, 150, 0.55)' : 'rgba(155, 108, 55, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x, p.y, rw, rd);

      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x + 2, p.y + 2, Math.max(0, rw - 4), Math.max(0, rd - 4));
      ctx.clip();
      ctx.fillStyle = '#3a2e22';
      ctx.font = '600 10.5px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, p.x + rw / 2, p.y + rd / 2 - 2);
      ctx.font = '500 10px Segoe UI, sans-serif';
      ctx.fillStyle = '#6e6053';
      ctx.fillText(`${(r.w * r.d).toFixed(1)} m²`, p.x + rw / 2, p.y + rd / 2 + 12);
      ctx.restore();
    }

    // 4. Walls
    ctx.strokeStyle = '#2d241c';
    ctx.lineCap = 'round';
    for (const w of this.state.walls) {
      const p1 = this.metersToPx(w.x1, w.z1);
      const p2 = this.metersToPx(w.x2, w.z2);
      ctx.lineWidth = Math.max(4, 0.14 * this.pxPerMeter);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // 5. Doors & Windows
    for (const d of this.state.doors) {
      const p = this.metersToPx(d.x, d.z);
      ctx.fillStyle = '#b56c35';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    }
    for (const win of this.state.windows) {
      const p = this.metersToPx(win.x, win.z);
      ctx.fillStyle = '#2f82b8';
      ctx.fillRect(p.x - 7, p.y - 4, 14, 8);
    }

    // 6. Active rubberband preview
    if (this.isDrawing && this.startPt && this.curPt) {
      if (this.tool === 'calibrate') {
        ctx.strokeStyle = '#d93829';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(this.startPt.px, this.startPt.py);
        ctx.lineTo(this.curPt.px, this.curPt.py);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (this.tool === 'wall') {
        const p1 = this.metersToPx(this.startPt.x, this.startPt.z);
        const p2 = this.metersToPx(this.curPt.x, this.curPt.z);
        const len = Math.hypot(this.curPt.x - this.startPt.x, this.curPt.z - this.startPt.z);
        ctx.strokeStyle = '#b58c5a';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.fillStyle = '#3a2e22';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.fillText(`${len.toFixed(2)} m`, (p1.x + p2.x) / 2 + 8, (p1.y + p2.y) / 2 - 8);
      } else if (this.tool === 'room-wood' || this.tool === 'room-marble') {
        const p1 = this.metersToPx(this.startPt.x, this.startPt.z);
        const p2 = this.metersToPx(this.curPt.x, this.curPt.z);
        const rw = Math.abs(this.curPt.x - this.startPt.x);
        const rd = Math.abs(this.curPt.z - this.startPt.z);
        ctx.fillStyle = 'rgba(181, 140, 90, 0.25)';
        ctx.fillRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
        ctx.strokeStyle = '#b58c5a';
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
        ctx.fillStyle = '#3a2e22';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.fillText(`${rw.toFixed(2)}m × ${rd.toFixed(2)}m`, Math.min(p1.x, p2.x) + 8, Math.min(p1.y, p2.y) + 18);
      }
    }
  }
}
