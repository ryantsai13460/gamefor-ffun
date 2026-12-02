import * as THREE from './vendor/three/three.module.min.js';

export const screenVertex = `
  varying vec2 sampleUV;
  void main() {
    sampleUV = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const ambientOcclusionFragment = `
  uniform sampler2D sceneDepth;
  uniform mat4 inverseProjection;
  uniform vec2 depthStep;
  uniform float projectionScale;
  uniform float detail;
  varying vec2 sampleUV;

  vec3 viewPosition(vec2 uv, float depth) {
    vec4 p = inverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }

  vec3 pointAt(vec2 uv) {
    return viewPosition(uv, texture2D(sceneDepth, uv).r);
  }

  void main() {
    float depth = texture2D(sceneDepth, sampleUV).r;
    vec3 center = viewPosition(sampleUV, depth);
    if (depth >= 0.99999 || -center.z >= 46.0) {
      gl_FragColor = vec4(1.0);
      return;
    }

    vec3 left = center - pointAt(sampleUV - vec2(depthStep.x, 0.0));
    vec3 right = pointAt(sampleUV + vec2(depthStep.x, 0.0)) - center;
    vec3 down = center - pointAt(sampleUV - vec2(0.0, depthStep.y));
    vec3 up = pointAt(sampleUV + vec2(0.0, depthStep.y)) - center;
    vec3 normal = normalize(cross(abs(left.z) < abs(right.z) ? left : right,
      abs(down.z) < abs(up.z) ? down : up));

    // The range is measured in view-space units, so it shrinks naturally in the distance.
    float range = 1.85;
    float radius = clamp(range * projectionScale / -center.z, 2.0, 52.0);
    float rotation = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2.0, 4.0) * 0.19;
    float shade = 0.0;
    for (int i = 0; i < 10; i++) {
      float index = float(i);
      float angle = index * 2.39996 + rotation;
      float spread = 0.26 + (index + 0.5) / 10.0 * 0.74;
      vec2 offset = vec2(cos(angle), sin(angle)) * radius * spread * depthStep;
      vec2 uv = sampleUV + offset;
      if (index >= detail || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
      vec3 delta = pointAt(uv) - center;
      float reach = length(delta);
      float hemisphere = max(0.0, dot(normal, delta) / max(reach, 0.025) - 0.065);
      shade += hemisphere * (1.0 - smoothstep(range * 0.34, range, reach));
    }
    float amount = min(0.27, shade / detail * 1.45) * (1.0 - smoothstep(28.0, 46.0, -center.z));
    gl_FragColor = vec4(vec3(1.0 - amount), 1.0);
  }
`;

const blurFragment = `
  uniform sampler2D source;
  uniform vec2 stepUV;
  varying vec2 sampleUV;

  void main() {
    vec3 glow = texture2D(source, sampleUV).rgb * 0.27;
    glow += (texture2D(source, sampleUV - stepUV * 1.38).rgb
      + texture2D(source, sampleUV + stepUV * 1.38).rgb) * 0.24;
    glow += (texture2D(source, sampleUV - stepUV * 3.23).rgb
      + texture2D(source, sampleUV + stepUV * 3.23).rgb) * 0.125;
    gl_FragColor = vec4(glow, 1.0);
  }
`;

const renderTarget = (type, depthBuffer = false) => new THREE.WebGLRenderTarget(1, 1, {
  type, depthBuffer, colorSpace: THREE.LinearSRGBColorSpace
});

export function createScreenPass(renderer, fragmentShader, uniforms) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false
  });
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(quad);
  return {
    draw(target = null) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    }
  };
}

export function createContactOcclusion(renderer) {
  const target = renderTarget(THREE.UnsignedByteType);
  const texel = new THREE.Vector2();
  const uniforms = {
    sceneDepth: { value: null }, inverseProjection: { value: new THREE.Matrix4() },
    depthStep: { value: new THREE.Vector2() }, projectionScale: { value: 1 }, detail: { value: 10 }
  };
  const pass = createScreenPass(renderer, ambientOcclusionFragment, uniforms);
  return {
    texture: target.texture,
    texel,
    resize(width, height, profile) {
      const reducedWidth = Math.max(1, Math.round(width * profile.occlusionScale));
      const reducedHeight = Math.max(1, Math.round(height * profile.occlusionScale));
      target.setSize(reducedWidth, reducedHeight);
      texel.set(1 / reducedWidth, 1 / reducedHeight);
      uniforms.depthStep.value.set(1 / width, 1 / height);
      uniforms.detail.value = profile.occlusionSamples;
    },
    draw(depth, camera, height) {
      uniforms.sceneDepth.value = depth;
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.projectionScale.value = camera.projectionMatrix.elements[5] * height * .5;
      pass.draw(target);
    },
    dispose() {
      pass.dispose();
      target.dispose();
    }
  };
}

export function createSelectiveGlow(renderer, scene, camera, type) {
  const mask = renderTarget(type, true);
  const horizontal = renderTarget(type);
  const vertical = renderTarget(type);
  const materials = new Map();
  const swapped = [];
  const hidden = [];
  const color = new THREE.Color();
  const clear = new THREE.Color();
  const uniforms = { source: { value: mask.texture }, stepUV: { value: new THREE.Vector2() } };
  const blur = createScreenPass(renderer, blurFragment, uniforms);

  function bloomMaterial(source, tag) {
    const side = source.side;
    if (!source.visible) return source;
    if (!tag) {
      const key = `${side}:black`;
      if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color: 0, side, toneMapped: false, fog: false }));
      return materials.get(key);
    }
    const strength = .85 * (source.transparent ? source.opacity : 1);
    if (tag === true) {
      const swatch = source.emissiveIntensity > 0 ? source.emissive : source.color;
      if (swatch) color.copy(swatch);
      else color.set('#96dfc8');
    }
    else color.set(tag);
    color.multiplyScalar(strength);
    const key = `${side}:${color.getHex()}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color, side, toneMapped: false, fog: false }));
    return materials.get(key);
  }

  return {
    texture: vertical.texture,
    resize(width, height, profile) {
      const w = Math.max(1, Math.round(width * profile.glowScale));
      const h = Math.max(1, Math.round(height * profile.glowScale));
      for (const target of [mask, horizontal, vertical]) target.setSize(w, h);
    },
    draw() {
      let found = false;
      const background = scene.background;
      const shadow = renderer.shadowMap.enabled;
      renderer.getClearColor(clear);
      const opacity = renderer.getClearAlpha();
      try {
        scene.traverseVisible(object => {
          if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite)) return;
          const source = object.material;
          const slots = Array.isArray(source) ? source : [source];
          const tags = slots.map(material => material?.visible && (object.userData.bloom ?? material.userData.bloom));
          const emissive = tags.some(Boolean);
          if (!object.isMesh || !emissive && slots.every(material => !material?.depthWrite || material.transparent)) {
            object.visible = false;
            hidden.push(object);
            return;
          }
          found ||= emissive;
          swapped.push([object, source]);
          const replacement = slots.map((material, index) => material && bloomMaterial(material, tags[index]));
          object.material = Array.isArray(source) ? replacement : replacement[0];
        });
        if (found) {
          scene.background = null;
          renderer.shadowMap.enabled = false;
          renderer.setClearColor(0x000000, 1);
          renderer.setRenderTarget(mask);
          renderer.render(scene, camera);
        }
      } finally {
        for (const [mesh, material] of swapped) mesh.material = material;
        for (const object of hidden) object.visible = true;
        swapped.length = 0;
        hidden.length = 0;
        scene.background = background;
        renderer.shadowMap.enabled = shadow;
        renderer.setClearColor(clear, opacity);
      }
      if (!found) return false;
      uniforms.source.value = mask.texture;
      uniforms.stepUV.value.set(1 / mask.width, 0);
      blur.draw(horizontal);
      uniforms.source.value = horizontal.texture;
      uniforms.stepUV.value.set(0, 1 / mask.height);
      blur.draw(vertical);
      return true;
    },
    dispose() {
      for (const target of [mask, horizontal, vertical]) target.dispose();
      for (const material of materials.values()) material.dispose();
      blur.dispose();
    }
  };
}

// Broad luminous sky, sun-facing and shaded canopy bands for the PBR reflections.
export function createReflectionSky() {
  const width = 96;
  const height = 48;
  const data = new Uint8Array(width * height * 4);
  const sky = new THREE.Color();
  const green = new THREE.Color('#303f45');
  const blue = new THREE.Color('#adcce1');
  const white = new THREE.Color('#fff1d3');
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const elevation = y / (height - 1);
    const longitude = x / width * Math.PI * 2;
    const glow = Math.max(0, Math.cos(longitude - 2.4)) ** 10 * Math.exp(-((elevation - .76) ** 2) * 34);
    sky.copy(green).lerp(blue, THREE.MathUtils.smoothstep(elevation, .29, .76)).lerp(white, glow);
    data.set([sky.r * 255, sky.g * 255, sky.b * 255, 255], (y * width + x) * 4);
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
