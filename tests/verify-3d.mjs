import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json'
};

function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const { server, port } = await startServer();
const url = `http://127.0.0.1:${port}/`;
console.log(`🚀 Servidor Playwright em ${url}`);

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist']
});

const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const jsErrors = [];
page.on('pageerror', err => {
  console.error('❌ PAGEERROR:', err);
  jsErrors.push(String(err));
});
page.on('console', msg => {
  if (msg.type() === 'error') {
    const txt = msg.text();
    if (!txt.includes('dl.polyhaven.org')) {
      console.error('❌ CONSOLE ERROR:', txt);
      jsErrors.push(txt);
    }
  }
});

try {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const el = document.getElementById('loader-bar');
    return el && el.style.display === 'none';
  }, { timeout: 45000 }).catch(async err => {
    const st = await page.evaluate(() => ({
      display: document.getElementById('loader-bar')?.style?.display,
      status: document.getElementById('loader-status')?.textContent,
      hasEngine: Boolean(window.__studioEngine)
    }));
    console.error('⏱️ Loader state on timeout:', st);
    throw err;
  });
  const loadMs = Date.now() - t0;
  console.log(`✅ Cena carregada em ${(loadMs / 1000).toFixed(2)}s`);

  // Wait for HDRI & GTAO settle
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-overview.png') });

  // 1. Verify detailed joinery items exist in 3D scene
  const stats = await page.evaluate(() => {
    const eng = window.__studioEngine;
    return {
      itemCount: eng.selectableMap.size,
      itemIds: Array.from(eng.selectableMap.keys()),
      fps: eng.fps,
      mirrorCount: eng.reflectors.length
    };
  });
  console.log(`📊 Itens 3D: ${stats.itemCount} | Espelhos reais: ${stats.mirrorCount} | FPS: ${stats.fps}`);
  for (const required of ['passa-prato', 'cozinha-planejada', 'office-lambris', 'cama-solteiro', 'side-tables-1']) {
    if (!stats.itemIds.includes(required)) {
      throw new Error(`Item detalhado ausente: ${required}`);
    }
  }

  // 2. Capture Cozinha & Passa-Prato
  await page.getByRole('button', { name: 'Cozinha → Passa-prato' }).click();
  await page.evaluate(() => {
    const eng = window.__studioEngine;
    eng.camera.position.set(1.15, 1.55, 2.35);
    eng.yaw = eng.targetYaw = Math.PI * 0.42; // Olhando para bancada cozinha + forno + micro-ondas + geladeira
    eng.pitch = eng.targetPitch = -0.04;
    eng.mirrorDirty = true;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-cozinha.png') });

  // 3. Capture Passa-Prato + Cantinho do Café + Serralheria
  await page.evaluate(() => {
    const eng = window.__studioEngine;
    eng.camera.position.set(2.85, 1.55, 1.15);
    eng.yaw = eng.targetYaw = Math.PI * 0.36; // Olhando da sala para passa-prato + torre café + serralheria
    eng.pitch = eng.targetPitch = -0.02;
    eng.mirrorDirty = true;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-passa-prato-cafe.png') });

  // 4. Capture Home Office / Quarto Solteiro
  await page.getByRole('button', { name: 'Quarto Solteiro / Office' }).click();
  await page.evaluate(() => {
    const eng = window.__studioEngine;
    eng.camera.position.set(3.25, 1.50, 3.05);
    eng.yaw = eng.targetYaw = Math.PI * 0.88; // Olhando para cama, lambris LED, aéreos, escrivaninha e janela preta
    eng.pitch = eng.targetPitch = -0.05;
    eng.mirrorDirty = true;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS_DIR, '04-home-office.png') });

  // 5. Capture Sala + Mesinhas Laterais + Noite LED
  await page.getByRole('button', { name: '🌙 Noite' }).click();
  await page.evaluate(() => {
    const eng = window.__studioEngine;
    eng.camera.position.set(4.5, 1.55, 1.45);
    eng.yaw = eng.targetYaw = -Math.PI * 0.45;
    eng.pitch = eng.targetPitch = -0.03;
    eng.mirrorDirty = true;
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOTS_DIR, '05-sala-noite.png') });

  // 6. Test Quick Click on Furniture (even WITHOUT Edit Mode) -> shows L/P/A badges directly on the 3D furniture!
  await page.getByRole('button', { name: '☀️ Manhã' }).click();
  await page.getByRole('button', { name: '3D Livre' }).click();
  await page.waitForTimeout(350);
  // Click directly on the single bed in the bedroom without enabling Edit Mode
  await page.mouse.click(430, 415);
  await page.waitForSelector('#inspector-bar.open', { timeout: 3000 });
  const itemDimBadges = await page.locator('#labels-overlay .dim-tag.item-dim').count();
  if (itemDimBadges < 4) {
    throw new Error(`Esperava 4 etiquetas L/P/A no móvel clicado, encontrou ${itemDimBadges}`);
  }
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-movel-medidas.png') });
  console.log(`✅ Clique direto no móvel exibiu ${itemDimBadges} etiquetas L/A/P no 3D!`);

  // Now test Edit Mode + Exact L x A x P Dimensions in Inspector
  await page.getByRole('button', { name: '✏️ Editar Móveis' }).click();
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__studioEngine.selectItem('cama-solteiro');
  });
  await page.waitForSelector('#inspector-bar.open', { timeout: 3000 });
  const beforePos = await page.evaluate(() => {
    const d = window.__studioEngine.selectableMap.get('cama-solteiro').data;
    return { x: d.x, rotY: d.rotY };
  });
  await page.click('#btn-sel-right');
  await page.click('#btn-sel-rot');
  const afterPos = await page.evaluate(() => {
    const d = window.__studioEngine.selectableMap.get('cama-solteiro').data;
    return { x: d.x, rotY: d.rotY };
  });
  if (afterPos.x === beforePos.x || afterPos.rotY === beforePos.rotY) {
    throw new Error(`Falha ao mover/girar móvel: ${JSON.stringify({ beforePos, afterPos })}`);
  }
  // Test setting exact furniture dimensions (L x A x P)
  await page.fill('#sel-dim-w', '1.10');
  await page.fill('#sel-dim-h', '0.65');
  await page.fill('#sel-dim-d', '2.00');
  await page.click('#btn-sel-apply-dim');
  await page.waitForTimeout(250);
  const newDims = await page.evaluate(() => window.__studioEngine.getItemDimensions('cama-solteiro'));
  if (Math.abs(newDims.w - 1.10) > 0.03 || Math.abs(newDims.d - 2.00) > 0.03) {
    throw new Error(`Falha ao redimensionar móvel exatamente: ${JSON.stringify(newDims)}`);
  }
  console.log(`✅ Editar Móveis + Medidas Exatas verificado (${newDims.w}×${newDims.h}×${newDims.d} m)`);

  // 7. Test Cotas 3D + Medidas Drawer (Paredes/Cômodos) + Trena 3D (Pins A/B + SVG Line)
  await page.click('#btn-sel-close');
  await page.click('#btn-cotas');
  await page.waitForTimeout(350);
  const cotasInfo = await page.evaluate(() => ({
    visible: window.__studioEngine.showDimensions,
    count: document.querySelectorAll('#labels-overlay .dim-tag').length
  }));
  if (!cotasInfo.visible || cotasInfo.count < 10) {
    throw new Error(`Falha nas Cotas 3D: ${JSON.stringify(cotasInfo)}`);
  }
  await page.screenshot({ path: path.join(SHOTS_DIR, '07-cotas-3d.png') });

  // Turn off Cotas 3D briefly so Trena screenshot is crystal clear
  await page.click('#btn-cotas');
  await page.click('#btn-toggle-measures');
  await page.waitForSelector('#measures-drawer.open', { timeout: 3000 });
  const wallsListed = await page.locator('#m-walls-list .m-row').count();
  const roomsListed = await page.locator('#m-rooms-list .m-row').count();
  if (wallsListed < 10 || roomsListed < 5) {
    throw new Error(`Lista de medidas incompleta: ${roomsListed} cômodos, ${wallsListed} paredes`);
  }
  // Test switching to Trena 3D tab and measuring 2 points with live preview + pins A & B + SVG line
  await page.click('.m-tab[data-mtab="mtab-tape"]');
  await page.click('#btn-tape-toggle');
  await page.mouse.click(540, 390);
  await page.waitForTimeout(150);
  const pinACount = await page.locator('#labels-overlay .tape-pin-badge').count();
  if (pinACount !== 1) throw new Error(`Pino A não apareceu na Trena: ${pinACount}`);
  await page.mouse.move(740, 410);
  await page.waitForTimeout(120);
  await page.mouse.click(740, 410);
  await page.waitForTimeout(350);
  const pinCount = await page.locator('#labels-overlay .tape-pin-badge').count();
  const svgLines = await page.locator('#measure-svg line').count();
  const tapeText = await page.locator('#tape-readout').textContent();
  if (pinCount !== 2 || svgLines < 2 || !tapeText?.includes('cm')) {
    throw new Error(`Trena incompleta: pins=${pinCount}, svgLines=${svgLines}, text=${tapeText}`);
  }
  await page.screenshot({ path: path.join(SHOTS_DIR, '08-medidas-trena.png') });
  console.log(`✅ Trena 3D verificada (Pinos A+B=${pinCount}, Linhas SVG=${svgLines}, Dist=${tapeText.trim()})`);
  await page.click('#btn-close-measures');

  // 8. Test Studio Modal + 2D Editor
  await page.getByRole('button', { name: '✨ Nova Planta (IA / 2D)' }).click();
  await page.waitForSelector('#studio-modal.open', { timeout: 3000 });
  await page.getByRole('button', { name: '✏️ 2. Editor 2D sobre a Planta' }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS_DIR, '06-editor-2d.png') });
  await page.getByRole('button', { name: '✕ Fechar' }).click();

  if (jsErrors.length > 0) {
    throw new Error(`Erros JS encontrados:\n${jsErrors.join('\n')}`);
  }
  console.log('🎉 TODOS OS TESTES PLAYWRIGHT PASSARAM COM 0 ERROS JS!');
} finally {
  await browser.close();
  server.close();
}
