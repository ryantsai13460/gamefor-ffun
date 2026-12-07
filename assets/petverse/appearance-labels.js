const metallicMaterials = new Set(['chrome', 'gold', 'diamond', 'obsidian', 'titanium']);

export const chromaticIndex = 'Chromatic Index';
export const materialResearch = 'Metallic Attunement';
export const metallicAndChromatic = 'Metallic & Chromatic';

export const isChromaticMaterial = material => material === 'chromatic';
export const isMetallicMaterial = material => metallicMaterials.has(material);
