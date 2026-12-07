const research = (id, name, description, costs, level, rebirths, perRank, units) => Object.freeze({
  id, name, description, costs: Object.freeze(costs), currency: 'crystals', level, rebirths,
  group: 'Crystals', research: 'crystal', perRank, units
});

export const CRYSTAL_RESEARCH = Object.freeze([
  research('crystalDamage', 'Crystal damage', 'Deal more damage per hit against every crystal.', [12, 55, 165, 480], 2, 0, 10, '% damage'),
  research('crystalGold', 'Crystal Gold rewards', 'Earn more Gold when crystals break.', [15, 61, 180, 530], 2, 0, 12, '% Gold'),
  research('exoticCrystalLuck', 'Exotic crystal luck', 'Find more Exotic formations after unlocking Exotic respawns.', [20, 88, 290], 3, 1, .6, ' percentage points Exotic chance'),
  research('exoticCrystalReward', 'Exotic crystal rewards', 'Earn more Gold when an Exotic crystal breaks.', [26, 103, 340], 3, 1, 18, '% Exotic Gold'),
  research('crystalRespawn', 'Crystal respawn speed', 'Shorten the time before a broken crystal can reform.', [18, 75, 220, 660], 3, 0, -8, '% respawn delay'),
  research('giantCrystalDamage', 'Giant crystal damage', 'Deal more damage against Giant and Colossal formations.', [36, 125, 430], 4, 1, 15, '% Giant and Colossal damage'),
  research('metallicCrystalLuck', 'Metallic crystal luck', 'Find more Metallic formations in advanced crystal fields.', [65, 205, 720], 5, 1, 1.2, ' percentage points Metallic chance'),
  research('titaniumCrystalReward', 'Titanium crystal rewards', 'Earn more Gold from Titanium formations.', [115, 425, 1480], 6, 1, 22, '% Titanium Gold'),
  research('crystalMagnetRange', 'Crystal magnet range', 'Attract nearby resource drops from farther away.', [16, 34, 69], 2, 0, .8, ' m magnet range'),
  research('crystalMagnetSpeed', 'Crystal magnet speed', 'Draw attracted resource drops to you sooner.', [18, 41, 82], 2, 0, 2, ' m/s magnet speed'),
  research('galaxyCrystalResearch', 'Galaxy crystal research', 'Deal more damage and earn more Gold against Galaxy and Infinity formations.',
    [160, 620, 2200], 7, 2, 18, '% Galaxy and Infinity damage and Gold')
]);

const byId = new Map(CRYSTAL_RESEARCH.map(item => [item.id, item]));
const rankOf = (item, rank) => Number.isFinite(rank) ? Math.max(0, Math.min(item.costs.length, Math.floor(rank))) : 0;

export function crystalResearchPreview(id, rank) {
  const item = byId.get(id);
  if (!item) return '';
  const value = Number((rankOf(item, rank) * item.perRank).toFixed(1));
  return `${value > 0 ? '+' : ''}${value}${item.units}`;
}

const bonus = (progress, id) => {
  const item = byId.get(id);
  return item.perRank * rankOf(item, progress.upgrades?.[id]);
};

const buff = (id, name, description, metric, every, durationMs = 180_000) =>
  Object.freeze({ id, name, description, metric, every, durationMs });

export const CRYSTAL_BUFFS = Object.freeze([
  buff('crystal-power', 'Crystal Power', '+35% damage against all crystals.', 'Every 12 crystals broken', 12),
  buff('crystal-fortune', 'Crystal Fortune', '+40% Gold from crystal breaks.', 'Every claimed quest reward', 1),
  buff('exotic-discovery', 'Exotic Discovery', '+2 percentage points to unlocked Exotic respawns.', 'Every 2 landmarks surveyed', 2),
  buff('rapid-respawn', 'Rapid Respawn', '−25% crystal respawn delay.', 'Every 4 total Crystal Research ranks', 4),
  buff('magnetic-energy', 'Magnetic Energy', '+1.5 m magnet range and +3 m/s magnet speed.', 'Every 3 landmarks surveyed', 3),
  buff('titanium-power', 'Titanium Power', '+45% damage against advanced Metallic and Titanium formations.',
    'Every 4 special crystals broken', 4)
]);

const buffsById = new Map(CRYSTAL_BUFFS.map(item => [item.id, item]));
const count = value => Number.isFinite(value) ? Math.max(0, Math.floor(Math.min(1e9, value))) : 0;
const hasBuff = (progress, id) => progress.crystalBuffs?.active === id && progress.crystalBuffs.remainingMs > 0;

export function restoreCrystalBuffs(value) {
  const item = buffsById.get(value?.active);
  const remainingMs = item ? Math.min(item.durationMs, count(value.remainingMs)) : 0;
  const used = Object.fromEntries(CRYSTAL_BUFFS.filter(buff => count(value?.used?.[buff.id]))
    .map(buff => [buff.id, count(value.used[buff.id])]));
  return { active: remainingMs ? item.id : null, remainingMs, used };
}

export function crystalBuffReady(progress, id) {
  const item = buffsById.get(id);
  if (!item) return 0;
  const metrics = {
    'crystal-power': progress.stats?.crystalsDestroyed,
    'crystal-fortune': progress.story?.claimed?.length,
    'exotic-discovery': progress.surveyed?.length,
    'rapid-respawn': CRYSTAL_RESEARCH.reduce((sum, entry) => sum + rankOf(entry, progress.upgrades?.[entry.id]), 0),
    'magnetic-energy': progress.surveyed?.length,
    'titanium-power': progress.stats?.specialCrystalsDestroyed
  };
  return Math.max(0, Math.floor(count(metrics[id]) / item.every) - count(progress.crystalBuffs?.used?.[id]));
}

export function activateCrystalBuff(progress, id) {
  const item = buffsById.get(id);
  const state = restoreCrystalBuffs(progress.crystalBuffs);
  const error = state.active ? 'A Crystal Buff is already active.' : 'Earn a Crystal Buff charge before activating it.';
  if (!item || state.active || !crystalBuffReady(progress, id)) {
    return { progress, event: { type: 'error', code: 'crystal-buff-unavailable', message: error, text: error } };
  }
  const crystalBuffs = {
    active: id, remainingMs: item.durationMs, used: { ...state.used, [id]: (state.used[id] || 0) + 1 }
  };
  return { progress: { ...progress, crystalBuffs }, event: { type: 'crystal-buff-activated', id, name: item.name } };
}

export function advanceCrystalBuff(progress, elapsedMs) {
  const state = progress.crystalBuffs;
  const activeMs = count(elapsedMs);
  if (!state?.active || !activeMs) return progress;
  const remainingMs = Math.max(0, state.remainingMs - activeMs);
  return { ...progress, crystalBuffs: { ...state, active: remainingMs ? state.active : null, remainingMs } };
}

export function crystalMagnetBonuses(progress) {
  const energized = hasBuff(progress, 'magnetic-energy');
  return {
    range: bonus(progress, 'crystalMagnetRange') + (energized ? 1.5 : 0),
    speed: bonus(progress, 'crystalMagnetSpeed') + (energized ? 3 : 0)
  };
}

export function crystalStrikeMultiplier(progress, spec) {
  let percent = bonus(progress, 'crystalDamage') + (hasBuff(progress, 'crystal-power') ? 35 : 0);
  if (['Giant', 'Colossal'].includes(spec.size)) percent += bonus(progress, 'giantCrystalDamage');
  if (['chrome', 'titanium', 'mechanical'].includes(spec.material) && hasBuff(progress, 'titanium-power')) percent += 45;
  if (['galaxy', 'infinity'].includes(spec.material)) percent += bonus(progress, 'galaxyCrystalResearch');
  return 1 + percent / 100;
}

export function crystalRewardMultiplier(progress, spec, specialTier) {
  let percent = bonus(progress, 'crystalGold') + (hasBuff(progress, 'crystal-fortune') ? 40 : 0);
  if (specialTier === 2) percent += bonus(progress, 'exoticCrystalReward');
  if (spec.material === 'titanium') percent += bonus(progress, 'titaniumCrystalReward');
  if (['galaxy', 'infinity'].includes(spec.material)) percent += bonus(progress, 'galaxyCrystalResearch');
  return 1 + percent / 100;
}

export function crystalRespawnMultiplier(progress) {
  return 1 + (bonus(progress, 'crystalRespawn') - (hasBuff(progress, 'rapid-respawn') ? 25 : 0)) / 100;
}

export function crystalResearchLuck(progress) {
  return {
    exotic: (bonus(progress, 'exoticCrystalLuck') + (hasBuff(progress, 'exotic-discovery') ? 2 : 0)) / 100,
    metallic: bonus(progress, 'metallicCrystalLuck') / 100
  };
}
