import { expect, test } from '@playwright/test';
import { GENERATOR_SITE } from '../../assets/petverse/generator.js';
import { createProgress } from '../../assets/petverse/model.js';
import { preferencesKey, soloKey } from '../../assets/petverse/preferences.js';

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
}, viewport: { width: 1340, height: 880 } });

test('the physical crank operates paired pumps, moves the grip, and reflects the earned charge', async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('https://**/*', request => request.abort());
  await page.route('**/petverse/world.js*', async request => {
    const response = await request.fetch();
    const script = (await response.text()).replace('workshop.update(dt,', `
      window.readCrankMechanism ||= () => {
        const parts = ['Mechanical crank', 'Crank drive shaft', 'Primary gear', 'Counter gear', 'Energy gear',
          'Compressor camshaft', 'Brass piston', 'Copper piston', 'Brass connecting rod', 'Copper connecting rod',
          'Brass cam pin', 'Copper cam pin', 'Crank grip', 'Crank brace grip',
          'Charge flowing through conduit', 'Charge pressure indicator'].map(name => scene.getObjectByName(name));
        const worldPoint = part => part.getWorldPosition(new THREE.Vector3());
        const [wheel, shaft, primary, counter, output, cam, brass, copper, brassRod, copperRod,
          brassPin, copperPin, grip, brace, pulse, needle] = parts;
        const [left, right] = traveler.userData.explorerRig.arms;
        return { wheel: wheel.rotation.z, shaft: shaft.rotation.z, primary: primary.rotation.z, counter: counter.rotation.z,
          output: output.rotation.z, cam: cam.rotation.z, brass: brass.position.y, copper: copper.position.y,
          rods: [[brassRod, brass, brassPin], [copperRod, copper, copperPin]].map(([rod, piston, pin]) => {
            const end = offset => rod.localToWorld(new THREE.Vector3(0, offset, 0));
            const top = end(.5).distanceTo(worldPoint(piston));
            const bottom = end(-.5).distanceTo(worldPoint(pin));
            return [top, bottom];
          }), rightError: worldPoint(right.end).distanceTo(worldPoint(grip)),
          leftError: worldPoint(left.end).distanceTo(worldPoint(brace)), pulse: pulse.position.toArray(),
          energized: pulse.visible, charge: needle.rotation.z };
      };
      window.positionAtCrank ||= () => setPosition(workshop.target);
      workshop.update(dt,`);
    await request.fulfill({ response, body: script });
  });
  const progress = createProgress();
  progress.farming.enabled = false;
  await page.addInitScript(({ preferencesKey, soloKey, progress }) => {
    if (!location.pathname.endsWith('/petverse/index.html') || localStorage.getItem(soloKey)) return;
    localStorage.setItem(soloKey, JSON.stringify(progress));
    localStorage.setItem(preferencesKey, JSON.stringify({ graphics: {
      quality: 'low', particles: 'off', cameraDistance: .09, resolution: .10, antiAliasing: false
    } }));
  }, { preferencesKey, soloKey, progress });
  await page.goto('/#play/petverse-online?start=1&view=embedded');
  const frame = page.frameLocator('iframe[title="Petverse Online"]');
  const world = frame.locator('.pv-world canvas');
  const read = () => world.evaluate(() => window.readCrankMechanism());
  const stop = frame.getByRole('button', { name: 'Stop Cranking' });
  await expect(world).toBeVisible({ timeout: 30_000 });
  await expect(frame.locator('.pv-world-message')).toBeHidden({ timeout: 25_000 });
  await frame.getByRole('button', { name: 'Play Solo', exact: true }).click();
  await world.evaluate(() => window.positionAtCrank());
  await expect(frame.locator('.pv-interact')).toContainText(/Operate Generator/i, { timeout: 12_000 });
  await world.press('e');
  await expect(stop).toBeVisible();
  await expect(world).toHaveAttribute('data-charging', 'true');
  await expect.poll(async () => (await read()).wheel).toBeGreaterThan(1);
  const first = await read();
  await expect.poll(async () => {
    const state = await read();
    return Math.abs(state.brass - first.brass) + Math.abs(state.copper - first.copper);
  }).toBeGreaterThan(.13);
  const next = await read();
  expect(next.wheel).toBeCloseTo(next.shaft, 8);
  expect(next.wheel).toBeCloseTo(next.primary, 8);
  expect(next.counter).toBeCloseTo(-next.primary * 1.6 + .18, 8);
  expect(next.output).toBeCloseTo(next.cam, 8);
  expect(next.pulse).not.toEqual(first.pulse);
  expect(next.energized).toBe(true);
  for (const [top, bottom] of next.rods) {
    expect(top).toBeLessThan(.003);
    expect(bottom).toBeLessThan(.035);
  }
  await expect.poll(async () => (await read()).rightError).toBeLessThan(.18);
  await expect.poll(async () => (await read()).leftError).toBeLessThan(.18);
  const reach = await world.evaluate(() => new Promise(resolve => {
    const initial = window.readCrankMechanism().wheel;
    const started = performance.now();
    let left = 0;
    let right = 0;
    function sample(time) {
      const pose = window.readCrankMechanism();
      const swept = (pose.wheel - initial + Math.PI * 10) % (Math.PI * 10);
      left = Math.max(left, pose.leftError);
      right = Math.max(right, pose.rightError);
      if (swept >= Math.PI * 2 || time - started > 25_000) resolve({ swept, left, right });
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
  expect(reach.swept).toBeGreaterThanOrEqual(Math.PI * 2);
  expect(reach.left).toBeLessThan(.12);
  expect(reach.right).toBeLessThan(.14);
  await expect.poll(async () => (await read()).charge).toBeLessThan(2.16);
  if (process.env.PETVERSE_GENERATOR_SCREENSHOT) await world.screenshot({ path: process.env.PETVERSE_GENERATOR_SCREENSHOT });
  await stop.click();
  await expect(stop).toBeHidden();
  await expect(world).toHaveAttribute('data-charging', 'false');
  await expect.poll(async () => (await read()).energized).toBe(false);
  await expect.poll(async () => (await read()).rightError).toBeGreaterThan(.3);
  const saved = await world.evaluate((_, key) => JSON.parse(localStorage.getItem(key)), soloKey);
  expect(saved.generator.energy).toBeGreaterThan(0);
  expect(saved.generator.operations).toBe(1);
});
