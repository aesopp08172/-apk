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
for (const [file, source] of [[fiona, meshes.fiona], [chieftain, meshes.chieftain]]) {
    assert.equal(triangleCount(file), source.reduce((sum, joint) => sum + joint.faces.length, 0));
}
verifyAttachment(fiona, "Right arm", "Crimson Blade Longsword", "crimson-blade-longsword");
verifyAttachment(fiona, "Left arm", "Wooden Shield", "wooden-shield");
verifyAttachment(fiona, "Torso", "Crimson Blade Tunic", "crimson-blade-tunic");
verifyAttachment(chieftain, "Right arm", "Gnoll Chieftain Hammer", "chieftain-hammer");
console.log("PASS: All six GLBs match the runtime topology and the equipped and standalone gear agree.");
