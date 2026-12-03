// Rebuild the static, rigid-part GLB assets from the same bind meshes as the game.
// Run from any directory with: node /path/to/tools/export-models.cjs
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { meshes, colours, referenceGrips } = require("../models.js");
const surface = require("../model-surface.js");

const output = path.join(__dirname, "..", "assets", "models");
const equipment = [
  { source: "fionaReference", joint: "referenceOutfit", file: "reference-outfit", name: "Ivory and Silver Outfit", origin: [0, 0, 36] },
  { source: "fionaReference", joint: "referenceSword", file: "reference-sword", name: "Reference Longsword", origin: referenceGrips.sword },
  { source: "fionaReference", joint: "referenceShield", file: "eagle-shield", name: "Eagle Shield", origin: referenceGrips.shield },
  { source: "fiona", joint: "crimsonBlade", file: "crimson-blade-longsword", name: "Crimson Blade Longsword", origin: [7.5, 10.45, 28.1] },
  { source: "fiona", joint: "woodenShield", file: "wooden-shield", name: "Wooden Shield", origin: [6, -11.2, 29] },
  { source: "fiona", joint: "crimsonTunic", file: "crimson-blade-tunic", name: "Crimson Blade Tunic", origin: [0, 0, 29] },
  { source: "chieftain", joint: "chieftainHammer", file: "chieftain-hammer", name: "Gnoll Chieftain Hammer", origin: [12.0, 17.8, 36.7] }
];

const jointNames = {
  body: "Torso", head: "Head", legL: "Left leg", legR: "Right leg",
  shield: "Left arm", weapon: "Right arm",
  ...Object.fromEntries(equipment.map(item => [item.joint, item.name]))
};

const colourNames = new Map(Object.entries(colours).map(([name, hex]) => [hex, name]));
const extraColours = [[0x566e79, "Blue-grey tunic"], [0x536373, "Armour padding"],
  [0xbfb8a8, "Weathered metal"], [0xd8cbb4, "Helmet trim"]];
for (const [hex, name] of extraColours) if (!colourNames.has(hex)) colourNames.set(hex, name);

const metals = new Set([colours.iron, colours.steel, colours.gold, colours.edge, 0xbfb8a8, 0xd8cbb4]);
// Named swatches preserve the face-by-face variation of blade bevels and boards.
function swatches(name, values, metal = false) {
  values.forEach((hex, index) => {
    colourNames.set(hex, values.length === 1 ? name : `${name} ${index + 1}`);
    if (metal) metals.add(hex);
  });
}
swatches("Longsword bevel", [0xdde1db, 0xb6c2c6, 0x788b97, 0x8497a0, 0xb8c5c9,
  0xe0e4df, 0xb7c5c8, 0x8999a1, 0xb3bfc3, 0xdce1de], true);
swatches("Wooden shield board", [0x755036, 0x976844, 0x855a3a, 0xa37750, 0x815738, 0x956642, 0x785237]);
swatches("Shoulder plate", [0x91a1a8, 0xaab7b8], true);
swatches("Steel greave", [0x596773], true);
swatches("Chieftain ironwork", [0x657076, 0x9d9d90, 0x424548, 0x59646a, 0x444a4d], true);
swatches("Hammer forged iron", [0x535b60, 0x424a4e], true);
swatches("Hammer brass ferrule", [0x997d4e], true);
swatches("Hammer haft", [0x6c4c35]);
swatches("Chieftain red coat", [0xa44037, 0x752d28, 0xac372d, 0xd05440, 0xc74938]);
swatches("Brass buckle", [0xd2b283], true);
swatches("Grip leather", [0x624033, 0x9e7354]);
swatches("Tunic panel", [0x576f7b, 0x607987, 0x506875, 0x394c56, 0x394c59]);
const subtract = (a, b) => a.map((n, i) => n - b[i]);
// Game axes are forward, weapon/right, up. glTF 2.0 uses +Z forward,
// -X right and +Y up. The reflection also requires reversing triangle winding.
const axes = ([x, y, z]) => [-y, z, x];
const metres = v => axes(v).map(n => n * 0.03);
const linearColour = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const padded = n => Math.ceil(n / 4) * 4;

function encode(name, parts, origin, reference) {
  if (!parts.length) throw Error(`Missing source mesh for ${name}`);
  const gltf = {
    asset: { version: "2.0", generator: "Pocket Duel procedural mesh exporter" },
    scene: 0, scenes: [{ name, nodes: [0] }], nodes: [{ name, children: [] }],
    meshes: [], materials: [], accessors: [], bufferViews: [], buffers: []
  };
  const binaries = [];
  const materialIndex = new Map();
  const partNodes = new Map();
  let byteOffset = 0;

  function material(hex, partName, jointName) {
    const ref=reference ? surface.material(jointName, hex) : null;
    const key=ref ? jointName + "/" + hex : hex;
    if (materialIndex.has(key)) return materialIndex.get(key);
    const channels = [16, 8, 0].map(shift => linearColour((hex >> shift & 255) / 255));
    const metal = metals.has(hex);
    const index = gltf.materials.push({
      name: ref?.name || colourNames.get(hex) || `${partName} pigment #${hex.toString(16).padStart(6, "0")}`,
      pbrMetallicRoughness: {
        baseColorFactor: [...channels, 1], metallicFactor: ref?.metallic ?? (metal ? 0.68 : 0),
        roughnessFactor: ref?.roughness ?? (metal ? 0.44 : 0.82)
      }
    }) - 1;
    materialIndex.set(key, index);
    return index;
  }

  function vectorAccessor(values, position) {
    const buffer = Buffer.alloc(values.length * 12);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    values.forEach((vec, row) => vec.forEach((raw, col) => {
      const value = Math.fround(raw);
      if (!Number.isFinite(value)) throw Error(`Non-finite vertex in ${name}`);
      buffer.writeFloatLE(value, 12 * row + 4 * col);
      min[col] = Math.min(min[col], value);
      max[col] = Math.max(max[col], value);
    }));
    const bufferView = gltf.bufferViews.push({ buffer: 0, byteOffset, byteLength: buffer.length, target: 34962 }) - 1;
    binaries.push(buffer);
    byteOffset += buffer.length;
    const bounds = position ? { min, max } : {};
    return gltf.accessors.push({ bufferView, componentType: 5126, count: values.length, type: "VEC3", ...bounds }) - 1;
  }

  // Keep one node per moving joint. Equipped gear remains a separate child
  // of the driving arm or torso, so it can be hidden, removed or re-posed.
  for (const part of parts) {
    if (partNodes.has(part.name)) throw Error(`Duplicate joint ${part.name}`);
    const groups = new Map();
    const normalAt = surface.normalSampler(part, reference);
    for (const face of part.faces) {
      if (!groups.has(face.colour)) groups.set(face.colour, { positions: [], normals: [] });
      const group = groups.get(face.colour);
      for (const vertex of [face.a, face.c, face.b]) {
        group.positions.push(metres(part.vertices[vertex]));
        group.normals.push(axes(normalAt(face, vertex)));
      }
    }
    const partName = jointNames[part.name] || part.name;
    const primitives = Array.from(groups, ([hex, group]) => ({
      attributes: { POSITION: vectorAccessor(group.positions, true), NORMAL: vectorAccessor(group.normals, false) },
      material: material(hex, partName, part.name)
    }));
    const mesh = gltf.meshes.push({ name: partName, primitives }) - 1;
    const index = gltf.nodes.push({ name: partName, mesh }) - 1;
    partNodes.set(part.name, index);
  }

  for (const part of parts) {
    const parentPart = part.poseName && parts.find(candidate => candidate.name === part.poseName && candidate !== part);
    const parent = parentPart ? gltf.nodes[partNodes.get(parentPart.name)] : gltf.nodes[0];
    (parent.children ||= []).push(partNodes.get(part.name));
    gltf.nodes[partNodes.get(part.name)].translation = metres(subtract(part.pivot, parentPart ? parentPart.pivot : origin));
  }

  gltf.buffers.push({ byteLength: byteOffset });
  const json = Buffer.from(JSON.stringify(gltf));
  const jsonLength = padded(json.length);
  const total = 12 + 8 + jsonLength + 8 + byteOffset;
  const file = Buffer.alloc(total);
  file.write("glTF"); file.writeUInt32LE(2, 4); file.writeUInt32LE(total, 8);
  file.writeUInt32LE(jsonLength, 12); file.write("JSON", 16);
  file.fill(0x20, 20, 20 + jsonLength); json.copy(file, 20);
  const binHeader = 20 + jsonLength;
  file.writeUInt32LE(byteOffset, binHeader); file.write("BIN\0", binHeader + 4);
  Buffer.concat(binaries, byteOffset).copy(file, binHeader + 8);
  return file;
}

const exportsToWrite = [
  ["fiona-reference", "Fiona Reference", meshes.fionaReference, [0, 0, 0], true],
  ["fiona", "Fiona", meshes.fiona, [0, 0, 0]],
  ["gnoll-chieftain", "Gnoll Chieftain", meshes.chieftain, [0, 0, 0]],
  ...equipment.map(item => [item.file, item.name,
    meshes[item.source].filter(part => part.name === item.joint), item.origin, item.source === "fionaReference"])
];
const files = exportsToWrite.map(([file, name, parts, origin, reference]) => [file, encode(name, parts, origin, reference)]);
fs.mkdirSync(output, { recursive: true });
for (const [file, bytes] of files) {
  fs.writeFileSync(path.join(output, file + ".glb"), bytes);
  console.log(`${file}.glb  ${bytes.length} bytes`);
}
