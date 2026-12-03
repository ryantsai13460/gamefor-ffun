const chromaticMaterials = new Set(['chrome', 'gold', 'diamond', 'obsidian', 'titanium']);

export const chromaticIndex = 'Chromatic Index';
export const materialResearch = 'Chromatic & Metallic Attunement';
export const metallicAndChromatic = 'Metallic & Chromatic';

export const isChromaticMaterial = material => chromaticMaterials.has(material);
