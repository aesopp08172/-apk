// Check the published rigid-part GLBs against their live game meshes.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { meshes } = require("../models.js");

function asset(stem) {
    const bytes = fs.readFileSync(path.join(__dirname, "../assets/models", stem + ".glb"));
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const end = 20 + bytes.readUInt32LE(12);
    assert.equal(bytes.toString("ascii", end + 4, end + 8), "BIN\0");
    const gltf = JSON.parse(bytes.toString("utf8", 20, end));
    const binary = bytes.subarray(end + 8);
    assert.equal(binary.length, gltf.buffers[0].byteLength);
    assert.equal(gltf.buffers[0].uri, undefined);
    return { gltf, binary };
}

function triangleCount(file) {
    return file.gltf.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce(
        (faces, primitive) => faces + file.gltf.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3,
        0
    ), 0);
}

function nodeNamed(file, name) {
    const node = file.gltf.nodes.find(node => node.name === name && node.mesh !== undefined);
    assert.ok(node, "Missing node: " + name);
    return node;
}

function attributeBytes(file, accessorIndex) {
    const acc = file.gltf.accessors[accessorIndex];
    const view = file.gltf.bufferViews[acc.bufferView];
    assert.equal(acc.componentType, 5126);
    assert.equal(acc.type, "VEC3");
    const offset = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    return file.binary.subarray(offset, offset + acc.count * 12);
}

function verifyAttachment(character, parentName, itemName, itemFile) {
    const parent = nodeNamed(character, parentName);
    const equipped = nodeNamed(character, itemName);
    assert.ok(parent.children.includes(character.gltf.nodes.indexOf(equipped)), itemName + " attachment");
    const item = asset(itemFile);
    const loose = nodeNamed(item, itemName);
    const equippedPrimitives = character.gltf.meshes[equipped.mesh].primitives;
    const loosePrimitives = item.gltf.meshes[loose.mesh].primitives;
    assert.equal(equippedPrimitives.length, loosePrimitives.length);
    for (let i = 0; i < loosePrimitives.length; i++) {
        for (const name of ["POSITION", "NORMAL"]) {
            assert.deepEqual(attributeBytes(item, loosePrimitives[i].attributes[name]),
                attributeBytes(character, equippedPrimitives[i].attributes[name]));
        }
        assert.deepEqual(item.gltf.materials[loosePrimitives[i].material].pbrMetallicRoughness,
            character.gltf.materials[equippedPrimitives[i].material].pbrMetallicRoughness);
    }
}

const fiona = asset("fiona");
const chieftain = asset("gnoll-chieftain");
const reference = asset("fiona-reference");
for (const [file, source] of [[fiona, meshes.fiona], [chieftain, meshes.chieftain], [reference, meshes.fionaReference]]) {
    assert.equal(triangleCount(file), source.reduce((sum, joint) => sum + joint.faces.length, 0));
}
verifyAttachment(fiona, "Right arm", "Crimson Blade Longsword", "crimson-blade-longsword");
verifyAttachment(fiona, "Left arm", "Wooden Shield", "wooden-shield");
verifyAttachment(fiona, "Torso", "Crimson Blade Tunic", "crimson-blade-tunic");
verifyAttachment(chieftain, "Right arm", "Gnoll Chieftain Hammer", "chieftain-hammer");
verifyAttachment(reference, "Right arm", "Reference Longsword", "reference-sword");
verifyAttachment(reference, "Left arm", "Eagle Shield", "eagle-shield");
verifyAttachment(reference, "Torso", "Ivory and Silver Outfit", "reference-outfit");
const head = nodeNamed(reference, "Head");
let smoothCorner = false;
for (const primitive of reference.gltf.meshes[head.mesh].primitives) {
    const normals = attributeBytes(reference, primitive.attributes.NORMAL);
    for (let offset = 0; offset < normals.length; offset += 36) {
        const length = Math.hypot(...[0, 4, 8].map(i => normals.readFloatLE(offset + i)));
        assert.ok(Math.abs(length - 1) < 0.00001);
        if (!normals.subarray(offset, offset + 12).equals(normals.subarray(offset + 12, offset + 24))) smoothCorner = true;
    }
}
assert.ok(smoothCorner, "Reference face has smooth vertex normals");
for (const [group, min, max] of [["Ivory satin", 0, .01], ["Rim and eagle gilding", .7, 1], ["Polished steel", .8, 1]]) {
    const materials = reference.gltf.materials.filter(m => m.name.startsWith(group));
    assert.ok(materials.length, group + " materials present");
    for (const m of materials) assert.ok(m.pbrMetallicRoughness.metallicFactor >= min && m.pbrMetallicRoughness.metallicFactor <= max);
}
console.log("PASS: Ten GLBs match the gameplay meshes and gear attachments; reference surfaces and smooth face normals verified.");
