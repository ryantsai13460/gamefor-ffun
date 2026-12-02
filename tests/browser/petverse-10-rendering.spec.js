import { expect, test } from '@playwright/test';

test.use({ launchOptions: {
  executablePath: process.env.ARCADE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
} });

test('contact AO shades corners and bloom lights only visible tagged objects', async ({ page }) => {
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  await page.goto('/assets/petverse/render-quality.js');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()); });

  const result = await page.evaluate(async () => {
    const THREE = await import('/assets/petverse/vendor/three/three.module.min.js');
    const { createWorldLighting, createRenderQuality } = await import('/assets/petverse/render-quality.js');
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
    camera.position.set(0, 2.14, 7);
    camera.lookAt(0, .65, 0);
    const { sun } = createWorldLighting(scene, { ambient: '#ffecc9', sunlight: '#fff2cb' });
    const quality = createRenderQuality(renderer, scene, camera, { canvas, sun });
    const profile = { quality: 'high', antiAliasing: true, shadows: false };
    quality.resize(400, 300);

    function block(x, y, z, width, height, depth, color) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(x, y, z);
      scene.add(mesh);
      return mesh;
    }
    block(0, -.07, 0, 20, .14, 20, '#77919e');
    const amberGlow = block(-1.55, .42, .4, .46, .84, .42, '#b78566');
    block(1.55, .42, .4, .46, .84, .42, '#ffffff');
    block(0, .49, 1.06, .83, .98, .26, '#77919e');
    const hiddenGlow = block(0, .43, .48, .33, .40, .22, '#9fbdfe');
    amberGlow.userData.bloom = '#ffa941';

    const gl = renderer.getContext();
    function sample(prefs) {
      quality.update({ ...profile, ...prefs });
      quality.draw({ x: 0, y: 0, z: 0 });
      const data = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    }
    function project(x, y, z) {
      const point = new THREE.Vector3(x, y, z).project(camera);
      return [(point.x + 1) * canvas.width * .5, (point.y + 1) * canvas.height * .5];
    }
    function differences(before, after, point, radius) {
      let brighter = 0;
      let darker = 0;
      for (let y = Math.round(point[1] - radius); y <= point[1] + radius; y++) {
        for (let x = Math.round(point[0] - radius); x <= point[0] + radius; x++) {
          const offset = (y * canvas.width + x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            const change = after[offset + channel] - before[offset + channel];
            brighter = Math.max(brighter, change);
            darker = Math.max(darker, -change);
          }
        }
      }
      return { brighter, darker };
    }

    const standard = sample({ ambientOcclusion: false });
    const occluded = sample({ ambientOcclusion: true });
    const withAO = canvas.dataset.ambientOcclusion;
    const reflected = scene.environment?.isTexture;
    const glow = sample({ ambientOcclusion: false, bloom: true });
    const amberOffEdge = differences(standard, glow, project(-1.91, .49, .4), 8);
    const white = differences(standard, glow, project(1.55, .45, .4), 22);
    const contact = differences(standard, occluded, project(0, .03, 1.12), 45);
    hiddenGlow.userData.bloom = '#5d97ff';
    const behindOpaque = sample({ ambientOcclusion: false, bloom: true });
    const behind = differences(glow, behindOpaque, project(0, .48, .48), 24);
    quality.update({ quality: 'low', antiAliasing: false });
    quality.draw({ x: 0, y: 0, z: 0 });
    const low = { ao: canvas.dataset.ambientOcclusion, reflections: canvas.dataset.environmentReflections, environment: scene.environment };
    quality.dispose();
    return { amberOffEdge, white, contact, behind, withAO, reflected, low, glError: gl.getError() };
  });

  expect(errors).toEqual([]);
  expect(result.glError).toBe(0);
  expect(result.withAO).toBe('true');
  expect(result.reflected).toBe(true);
  expect(result.low).toEqual({ ao: 'false', reflections: 'false', environment: null });
  expect(result.amberOffEdge.brighter).toBeGreaterThan(14);
  expect(result.white.brighter).toBeLessThanOrEqual(1);
  expect(result.contact.darker).toBeGreaterThan(5);
  expect(result.behind.brighter).toBeLessThanOrEqual(1);
});
