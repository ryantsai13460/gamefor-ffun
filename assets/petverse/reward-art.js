import * as THREE from './vendor/three/three.module.min.js';

const tau = Math.PI * 2;
const restingHeight = .23;
const trailCount = 5;
const smooth = THREE.MathUtils.smoothstep;
const coins = [
  [-.15, .025, .055, -.36, .21], [.12, .018, -.13, .23, -.27],
  [-.02, .074, .015, -.17, .30], [.20, -.025, .13, .12, -.42],
  [-.20, -.055, -.12, -.38, -.11], [0, .13, -.018, -.36, .46],
  [.15, .086, -.02, .37, -.44]
];

function tokenSize(drop) {
  return Math.min(coins.length, Math.max(3, 2 + Math.ceil(Math.log2(1 + (drop.sunbeams || 0) / 12))));
}

function coinRelief() {
  const sprout = new THREE.Shape();
  sprout.moveTo(0, -.67);
  sprout.quadraticCurveTo(.08, -.23, -.05, -.01);
  sprout.quadraticCurveTo(-.71, -.22, -.78, .45);
  sprout.quadraticCurveTo(-.44, .56, -.09, .24);
  sprout.quadraticCurveTo(.05, .06, .08, -.09);
  sprout.quadraticCurveTo(.17, .62, .75, .64);
  sprout.quadraticCurveTo(.83, .14, .36, -.10);
  sprout.quadraticCurveTo(.23, -.19, .06, -.29);
  sprout.lineTo(.09, -.67);
  sprout.closePath();
  return new THREE.ShapeGeometry(sprout).rotateX(-Math.PI / 2);
}

/** Mirrors earned drops without creating or crediting any reward. */
export function createRewardView(scene, kit, { groundHeight, onCollect }) {
  const records = new Map();
  const collecting = new Set();
  const bodyShape = new THREE.LatheGeometry([
    [.215, -.049], [.239, -.036], [.246, -.025], [.246, .025], [.239, .036], [.215, .049]
  ].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const faceShape = new THREE.CircleGeometry(.22, 28).rotateX(-Math.PI / 2);
  const stampShape = coinRelief();
  const rimShape = new THREE.TorusGeometry(.204, .01, 5, 28).rotateX(-Math.PI / 2);
  const edgePaint = kit.paint('#b46a2f', .12, .65, 'polished');
  const facePaint = kit.steel('#f4bb51', true);
  const stampPaint = kit.paint('#ffdb84', .25, .54, 'polished');
  const rewardCrystals = kit.paint('#75d6ca', .25, .25, 'polished');
  const glimmer = new THREE.MeshBasicMaterial({ color: '#f9d178', transparent: true, opacity: .6, depthWrite: false });
  const minting = new THREE.Object3D();
  const die = new THREE.Object3D();
  const dieMatrix = new THREE.Matrix4();
  let source;

  function addMintedCoins(record) {
    const size = tokenSize(record.drop);
    if (record.size === size) return;
    const { edge, face, stamp, rim } = record.mint;
    for (let index = 0; index < size; index++) {
      const [x, y, z, rx, rz] = coins[index];
      minting.position.set(x, y, z);
      minting.rotation.set(rx, index * 2.4, rz);
      minting.scale.setScalar(1 - index * .018);
      minting.updateMatrix();
      edge.setMatrixAt(index, minting.matrix);
      for (const [faceIndex, side] of [-1, 1].entries()) {
        const slot = index * 2 + faceIndex;
        die.position.set(0, side * .0495, 0);
        die.rotation.set(0, 0, side === 1 ? 0 : Math.PI);
        die.scale.setScalar(1);
        die.updateMatrix();
        face.setMatrixAt(slot, dieMatrix.multiplyMatrices(minting.matrix, die.matrix));
        rim.setMatrixAt(slot, dieMatrix);
        die.position.y = side * .053;
        die.scale.setScalar(.185);
        die.updateMatrix();
        stamp.setMatrixAt(slot, dieMatrix.multiplyMatrices(minting.matrix, die.matrix));
      }
    }
    edge.count = size;
    face.count = stamp.count = rim.count = size * 2;
    for (const mesh of [edge, face, stamp, rim]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    record.size = size;
  }

  function remove(id, record) {
    scene.remove(record.group);
    for (const instances of Object.values(record.mint || {})) instances.dispose();
    records.delete(id);
  }

  function sync(drops) {
    if (source === drops) return;
    source = drops;
    const pending = new Map((drops || []).map(drop => [drop.id, drop]));
    for (const [id, record] of records) {
      const next = pending.get(id);
      if (next?.expiresAt === record.drop.expiresAt && next?.nodeId === record.drop.nodeId) {
        record.drop = next;
        if (record.coin) addMintedCoins(record);
        continue;
      }
      remove(id, record);
    }
    const now = Date.now();
    for (const [id, drop] of pending) {
      if (records.has(id) || drop.expiresAt <= now || !Number.isFinite(drop.x) || !Number.isFinite(drop.z)) continue;
      const group = new THREE.Group();
      group.name = `Earned reward ${id}`;
      const floor = groundHeight(drop.x, drop.z);
      group.position.set(drop.x, floor + restingHeight, drop.z);
      const coin = drop.kind === 'crystal-gold' || !drop.crystals;
      const stack = new THREE.Group();
      group.add(stack);
      const mint = coin ? {
        edge: new THREE.InstancedMesh(bodyShape, edgePaint, coins.length),
        face: new THREE.InstancedMesh(faceShape, facePaint, coins.length * 2),
        stamp: new THREE.InstancedMesh(stampShape, stampPaint, coins.length * 2),
        rim: new THREE.InstancedMesh(rimShape, stampPaint, coins.length * 2)
      } : null;
      if (mint) stack.add(...Object.values(mint));
      if (!coin) {
        const gem = kit.mesh(stack, 'gem', rewardCrystals, 0, .11, 0, .24, .40, .24);
        gem.userData.bloom = true;
        kit.mesh(stack, 'gem', rewardCrystals, .2, -.02, .14, .12, .22, .12, [.3, .1, -.25]);
      }
      const wisps = Array.from({ length: trailCount }, () => {
        const wisp = new THREE.Mesh(kit.geometries.gem, glimmer);
        wisp.visible = false;
        group.add(wisp);
        return wisp;
      });
      const record = { drop, group, floor, coin, stack, mint, wisps, retryAt: 0, phase: records.size * 1.75, age: 0 };
      if (coin) addMintedCoins(record);
      scene.add(group);
      records.set(id, record);
    }
  }

  function animate(dt, time, traveler, magnet, graphics) {
    const now = Date.now();
    const nearby = [...records.values()].filter(({ drop }) => drop.expiresAt > now &&
      Math.hypot(drop.x - traveler.x, drop.z - traveler.z) <= magnet.radius &&
      (drop.kind === 'crystal-gold' || !drop.readyAt || drop.readyAt <= now));
    const attracting = new Set(nearby.slice(0, magnet.maxSimultaneous || 1).map(record => record.drop.id));
    for (const [id, record] of records) {
      const { drop, group, floor, stack, wisps, phase } = record;
      if (drop.expiresAt <= now) { remove(id, record); continue; }
      group.visible = !record.accepted && Math.hypot(drop.x - traveler.x, drop.z - traveler.z) < 32;
      if (!group.visible) continue;
      record.age += dt;
      const moving = attracting.has(id);
      if (moving && !record.flight) {
        const offsetX = traveler.x - group.position.x;
        const offsetZ = traveler.z - group.position.z;
        const distance = Math.hypot(offsetX, offsetZ);
        record.flight = { elapsed: 0, x: group.position.x, z: group.position.z, y: group.position.y,
          duration: Math.max(.20, Math.min(2.4, distance / Math.max(3, magnet.speed) * 1.22)),
          sideX: distance ? -.24 * offsetZ / distance : 0, sideZ: distance ? .24 * offsetX / distance : 0 };
      } else if (!moving) record.flight = null;

      const flight = record.flight;
      let portion = 0;
      if (flight && !graphics.reducedMotion) {
        flight.elapsed += dt;
        portion = Math.min(1, flight.elapsed / flight.duration);
        const p = smooth(portion, 0, 1);
        const arc = Math.sin(p * Math.PI);
        group.position.set(
          THREE.MathUtils.lerp(flight.x, traveler.x, p) + flight.sideX * arc,
          THREE.MathUtils.lerp(flight.y, traveler.y + .89, p) + .63 * arc,
          THREE.MathUtils.lerp(flight.z, traveler.z, p) + flight.sideZ * arc
        );
        stack.rotation.set(p * .45, phase + p * tau * .84, p * -.27);
        for (let index = 0; index < wisps.length; index++) {
          const wisp = wisps[index];
          const tail = Math.max(0, p - .07 - index * .065);
          const traceArc = Math.sin(tail * Math.PI);
          wisp.visible = p > .07 && graphics.particles !== 'off';
          wisp.position.set(
            THREE.MathUtils.lerp(flight.x, traveler.x, tail) + flight.sideX * traceArc - group.position.x,
            THREE.MathUtils.lerp(flight.y, traveler.y + .89, tail) + .63 * traceArc - group.position.y,
            THREE.MathUtils.lerp(flight.z, traveler.z, tail) + flight.sideZ * traceArc - group.position.z
          );
          wisp.scale.setScalar(.072 - index * .009);
        }
      } else {
        const settling = !graphics.reducedMotion && record.age < .54
          ? Math.sin(record.age / .54 * Math.PI) * .42 : 0;
        group.position.x = THREE.MathUtils.damp(group.position.x, drop.x, 9, dt);
        group.position.z = THREE.MathUtils.damp(group.position.z, drop.z, 9, dt);
        group.position.y = THREE.MathUtils.damp(group.position.y, floor + restingHeight + settling, 15, dt);
        stack.rotation.set(0, phase + (record.coin || graphics.reducedMotion ? 0 : time * 1.7), 0);
        for (const wisp of wisps) wisp.visible = false;
      }

      if (!onCollect || !moving || drop.readyAt > now || (portion < .91 && !graphics.reducedMotion) ||
          collecting.has(id) || record.retryAt > now) continue;
      collecting.add(id);
      record.retryAt = now + 320;
      Promise.resolve().then(() => onCollect(id)).then(accepted => {
        if (accepted === true) {
          record.accepted = true;
          group.visible = false;
        }
      }).catch(() => {}).finally(() => { collecting.delete(id); });
    }
  }

  function destroy() {
    for (const [id, record] of records) remove(id, record);
    for (const shape of [bodyShape, faceShape, stampShape, rimShape]) shape.dispose();
    glimmer.dispose();
  }

  return { sync, animate, destroy, get active() { return records.size > 0; } };
}
