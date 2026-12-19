import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, 'artifacts');
const port = 4173;
const baseUrl = `http://127.0.0.1:${port}`;
const chromiumPath = process.env.CHROMIUM_PATH || '/usr/bin/chromium';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], ...options });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${command} ${args.join(' ')} exited ${code}\n${stdout}\n${stderr}`));
    });
  });
}

async function waitForServer(url, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await sleep(180);
  }
  throw new Error(`Server tidak sedia di ${url}`);
}

async function createPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const record = {
    page,
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    failedRequests: [],
  };
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') record.consoleErrors.push(text);
    if (msg.type() === 'warning') record.consoleWarnings.push(text);
  });
  page.on('pageerror', (error) => record.pageErrors.push(String(error.message || error)));
  page.on('requestfailed', (request) => record.failedRequests.push(`${request.url()} · ${request.failure()?.errorText || 'failed'}`));
  return record;
}

async function waitForGame(page, timeout = 12000) {
  await page.waitForFunction(() => window.__SERAHAN__?.ready === true, { timeout });
}

async function main() {
  await mkdir(artifacts, { recursive: true });
  console.log('[verify] npm run build');
  const build = await runCommand('npm', ['run', 'build']);
  console.log(build.stdout.trim().split('\n').slice(-6).join('\n'));

  const server = spawn('npm', ['run', 'preview', '--', '--port', String(port), '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (chunk) => { serverLog += chunk; });
  server.stderr.on('data', (chunk) => { serverLog += chunk; });

  const summary = {
    build: 'pass',
    scenarios: {},
    artifacts: {},
    pass: false,
  };

  let browser;
  try {
    await waitForServer(`${baseUrl}/index.html`);
    browser = await puppeteer.launch({
      executablePath: chromiumPath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader',
        '--use-angle=gl',
        '--ozone-platform=x11',
        '--autoplay-policy=no-user-gesture-required',
        '--window-size=1440,900',
      ],
    });

    // Ladder 1: scene kosong/menu statik + HUD statik.
    {
      const rec = await createPage(browser);
      await rec.page.goto(`${baseUrl}/?seed=123456`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await sleep(900);
      await rec.page.keyboard.press('Tab');
      const focusVisible = await rec.page.evaluate(() => {
        const active = document.activeElement;
        return {
          id: active?.id || '',
          focusVisible: active?.matches(':focus-visible') || false,
          outlineColor: active ? getComputedStyle(active).outlineColor : '',
        };
      });
      await rec.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      const reducedMotion = await rec.page.evaluate(() => getComputedStyle(document.querySelector('#start-button')).transitionDuration);
      await rec.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
      const file = path.join(artifacts, 'ladder-1-menu-hud.png');
      await rec.page.screenshot({ path: file, fullPage: false });
      const state = await rec.page.evaluate(() => window.__SERAHAN__);
      await rec.page.click('#start-button');
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 5000 });
      const audio = await rec.page.evaluate(() => window.__SERAHAN_TEST__.audioState());
      summary.scenarios.ladder1 = {
        state: state.state,
        audio,
        focusVisible,
        reducedMotion,
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.ladder1 = path.relative(root, file);
      await rec.page.close();
    }

    // Ladder 2: satu zombie bergerak + input/fizik asas + AoE membunuh satu sasaran.
    {
      const rec = await createPage(browser);
      await rec.page.goto(`${baseUrl}/?verify=1&fast=1&seed=123456`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 10000 });
      await rec.page.evaluate(() => {
        window.__SERAHAN_TEST__.stopWaves();
        window.__SERAHAN_TEST__.spawnOne(2.1);
      });
      await sleep(260);
      const file = path.join(artifacts, 'ladder-2-one-zombie.png');
      await rec.page.screenshot({ path: file, fullPage: false });
      const posBefore = await rec.page.evaluate(() => window.__SERAHAN_TEST__.playerPosition());
      await rec.page.keyboard.down('w');
      await sleep(380);
      await rec.page.keyboard.up('w');
      const posAfterMove = await rec.page.evaluate(() => window.__SERAHAN_TEST__.playerPosition());
      await rec.page.keyboard.press('r');
      await sleep(620);
      const after = await rec.page.evaluate(() => window.__SERAHAN__);
      summary.scenarios.ladder2 = {
        oneZombieVisible: true,
        playerMovedNorth: posAfterMove.z < posBefore.z - 0.35,
        movementDelta: Number((posBefore.z - posAfterMove.z).toFixed(3)),
        aoeKilledSingleZombie: after.zombies === 0 && after.submissions >= 1,
        after: { zombies: after.zombies, submissions: after.submissions, fps: after.fps, ms: after.ms },
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.ladder2 = path.relative(root, file);
      await rec.page.close();
    }

    // Ladder 3/4: 500 horde instanced + ukuran fps sebenar.
    {
      const rec = await createPage(browser);
      await rec.page.goto(`${baseUrl}/?verify=1&benchmark=horde&seed=123456`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await rec.page.waitForFunction(() => window.__SERAHAN__?.verification?.done === true, { timeout: 32000 });
      const verification = await rec.page.evaluate(() => window.__SERAHAN__.verification);
      await sleep(250);
      const file = path.join(artifacts, 'ladder-3-horde-500.png');
      await rec.page.screenshot({ path: file, fullPage: false });
      summary.scenarios.horde500 = {
        verification,
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.horde500 = path.relative(root, file);
      await rec.page.close();
    }

    // Ladder 2/5: input asas, fast-flow, determinisme seed, game over dan restart seed sama.
    {
      const rec = await createPage(browser);
      const url = `${baseUrl}/?verify=1&fast=1&seed=123456`;
      await rec.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 10000 });
      await rec.page.evaluate(() => window.__SERAHAN_TEST__.skipPrelude());
      await sleep(500);
      await rec.page.keyboard.down('w');
      await sleep(450);
      await rec.page.keyboard.up('w');
      await rec.page.mouse.move(760, 360);
      await rec.page.mouse.click(760, 360);
      await rec.page.keyboard.press('r');
      await sleep(1300);
      const flowFile = path.join(artifacts, 'ladder-2-gameplay.png');
      await rec.page.screenshot({ path: flowFile, fullPage: false });
      const before = await rec.page.evaluate(() => window.__SERAHAN__);
      await rec.page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 10000 });
      await rec.page.evaluate(() => window.__SERAHAN_TEST__.skipPrelude());
      await sleep(180);
      const afterReload = await rec.page.evaluate(() => window.__SERAHAN__);
      await rec.page.evaluate(() => window.__SERAHAN_TEST__.forceGameOver());
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'gameover', { timeout: 5000 });
      await sleep(350);
      const overFile = path.join(artifacts, 'ladder-5-fail-tertunggak.png');
      await rec.page.screenshot({ path: overFile, fullPage: false });
      await rec.page.click('#restart-button');
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 5000 });
      const restarted = await rec.page.evaluate(() => window.__SERAHAN__);
      summary.scenarios.flow = {
        before: {
          phase: before.phase,
          wave: before.wave,
          zombies: before.zombies,
          fps: before.fps,
          ms: before.ms,
          pickupLayoutHash: before.pickupLayoutHash,
          waveScheduleHash: before.waveScheduleHash,
        },
        afterReloadHash: afterReload.pickupLayoutHash,
        afterReloadWaveHash: afterReload.waveScheduleHash,
        deterministicPickupLayout: before.pickupLayoutHash === afterReload.pickupLayoutHash,
        deterministicWaveSchedule: before.waveScheduleHash === afterReload.waveScheduleHash && before.waveScheduleHash !== 0,
        gameoverReached: true,
        restarted: restarted.state === 'playing',
        sameSeedAfterRestart: restarted.seed === before.seed,
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.flow = path.relative(root, flowFile);
      summary.artifacts.gameover = path.relative(root, overFile);
      await rec.page.close();
    }

    // Ladder 4: semua 6 gelombang dalam masa fast-forward ujian, boss Auditor muncul, dan victory overlay sah.
    {
      const rec = await createPage(browser);
      await rec.page.goto(`${baseUrl}/?verify=1&fast=1&seed=123456`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await rec.page.waitForFunction(() => window.__SERAHAN__?.state === 'playing', { timeout: 10000 });
      await rec.page.evaluate(() => {
        window.__SERAHAN_TEST__.setInvincible(true);
        window.__SERAHAN_TEST__.skipPrelude();
      });
      await rec.page.waitForFunction(
        () => window.__SERAHAN__?.state === 'gameover' && window.__SERAHAN__?.phase === 'ended',
        { timeout: 36000 },
      );
      await sleep(420);
      const final = await rec.page.evaluate(() => window.__SERAHAN__);
      const victoryTitle = await rec.page.evaluate(() => document.getElementById('gameover-title')?.textContent || '');
      const file = path.join(artifacts, 'ladder-4-full-waves-victory.png');
      await rec.page.screenshot({ path: file, fullPage: false });
      summary.scenarios.fullWaves = {
        victoryReached: final.state === 'gameover' && victoryTitle === 'Serahan Diterima',
        victoryTitle,
        finalWave: final.wave,
        bossSeen: final.bossSeen,
        fps: final.fps,
        ms: final.ms,
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.fullWaves = path.relative(root, file);
      await rec.page.close();
    }

    // Responsif/mobile: paparan telefon kecil mesti boleh dimuatkan tanpa error runtime.
    {
      const rec = await createPage(browser);
      await rec.page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
      await rec.page.goto(`${baseUrl}/?seed=123456`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitForGame(rec.page);
      await sleep(700);
      const file = path.join(artifacts, 'mobile-menu-390x844.png');
      await rec.page.screenshot({ path: file, fullPage: false });
      const layout = await rec.page.evaluate(() => ({
        innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        startVisible: !!document.querySelector('#start-button')?.offsetParent,
      }));
      summary.scenarios.mobile = {
        layout,
        noHorizontalOverflow: layout.scrollWidth <= layout.innerWidth + 1,
        startVisible: layout.startVisible,
        consoleErrors: rec.consoleErrors,
        pageErrors: rec.pageErrors,
        failedRequests: rec.failedRequests,
      };
      summary.artifacts.mobile = path.relative(root, file);
      await rec.page.close();
    }

    const allErrors = Object.values(summary.scenarios).flatMap((scenario) => [
      ...(scenario.consoleErrors || []),
      ...(scenario.pageErrors || []),
    ]);
    const verification = summary.scenarios.horde500?.verification;
    summary.pass = allErrors.length === 0
      && verification?.done === true
      && verification.activeZombies >= 500
      && summary.scenarios.flow?.deterministicPickupLayout === true
      && summary.scenarios.flow?.deterministicWaveSchedule === true
      && summary.scenarios.flow?.sameSeedAfterRestart === true
      && summary.scenarios.ladder2?.playerMovedNorth === true
      && summary.scenarios.ladder2?.aoeKilledSingleZombie === true
      && summary.scenarios.ladder1?.audio?.enabled === true
      && summary.scenarios.ladder1?.audio?.hordeVoice === true
      && summary.scenarios.mobile?.noHorizontalOverflow === true
      && summary.scenarios.fullWaves?.victoryReached === true
      && summary.scenarios.fullWaves?.bossSeen === true
      && summary.scenarios.ladder1?.focusVisible?.focusVisible === true
      && summary.scenarios.ladder1?.reducedMotion !== '0.42s';
    summary.errorCount = allErrors.length;
    summary.errors = allErrors;

    await writeFile(path.join(artifacts, 'verification-summary.json'), JSON.stringify(summary, null, 2));
    console.log('[verify] ringkasan');
    console.log(JSON.stringify({
      pass: summary.pass,
      horde: verification ? {
        zombies: verification.activeZombies,
        fps: verification.fps,
        avgMs: verification.avgMs,
        p95Ms: verification.p95Ms,
        drawCalls: verification.drawCalls,
        rendererName: verification.rendererName,
      } : null,
      deterministicPickupLayout: summary.scenarios.flow?.deterministicPickupLayout,
      deterministicWaveSchedule: summary.scenarios.flow?.deterministicWaveSchedule,
      ladder2: summary.scenarios.ladder2 ? {
        playerMovedNorth: summary.scenarios.ladder2.playerMovedNorth,
        aoeKilledSingleZombie: summary.scenarios.ladder2.aoeKilledSingleZombie,
      } : null,
      audio: summary.scenarios.ladder1?.audio,
      focusVisible: summary.scenarios.ladder1?.focusVisible,
      reducedMotion: summary.scenarios.ladder1?.reducedMotion,
      fullWaves: summary.scenarios.fullWaves ? {
        victoryReached: summary.scenarios.fullWaves.victoryReached,
        bossSeen: summary.scenarios.fullWaves.bossSeen,
        finalWave: summary.scenarios.fullWaves.finalWave,
      } : null,
      sameSeedAfterRestart: summary.scenarios.flow?.sameSeedAfterRestart,
      errorCount: summary.errorCount,
      artifacts: summary.artifacts,
    }, null, 2));

    if (!summary.pass) process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
    setTimeout(() => server.kill('SIGKILL'), 1200).unref();
  }
}

main().catch((error) => {
  console.error('[verify] FAIL', error);
  process.exitCode = 1;
});
