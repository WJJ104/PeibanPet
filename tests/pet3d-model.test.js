'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const sandbox = {
  console,
  window: {},
  self: {},
  document: { createElementNS: () => new sandbox.Image() },
  navigator: { userAgent: 'node' },
  location: { href: 'file:///' },
  URL,
  TextDecoder,
  TextEncoder,
  Blob,
  atob: (value) => Buffer.from(value, 'base64').toString('binary'),
  btoa: (value) => Buffer.from(value, 'binary').toString('base64'),
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false }),
  Image: class {
    constructor() { this.height = 1; this.width = 1; }
    addEventListener(type, handler) { if (type === 'load') this.onload = handler; if (type === 'error') this.onerror = handler; }
    removeEventListener() {}
    set src(value) { this._src = value; setTimeout(() => { if (this.onload) this.onload(); }, 0); }
    get src() { return this._src; }
  }
};
sandbox.window = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);

for (const rel of [
  'src/renderer/assets/vendor/three.min.js',
  'src/renderer/assets/vendor/GLTFLoader.js',
  'src/renderer/assets/models/peiban-cat-model.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
}

const binary = atob(sandbox.PET_MODEL_BASE64);
const bytes = new Uint8Array(binary.length);
for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

let finished = false;
const timeout = setTimeout(() => {
  if (!finished) {
    console.error('GLB parse timeout');
    process.exit(1);
  }
}, 5000);

new sandbox.THREE.GLTFLoader().parse(bytes.buffer, '', (gltf) => {
  let meshes = 0;
  let vertices = 0;
  gltf.scene.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      vertices += obj.geometry && obj.geometry.attributes && obj.geometry.attributes.position
        ? obj.geometry.attributes.position.count
        : 0;
    }
  });
  const box = new sandbox.THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new sandbox.THREE.Vector3());
  if (!meshes || !vertices || !Number.isFinite(size.y) || size.y <= 0) {
    console.error('Invalid GLB scene', { meshes, vertices, size });
    process.exit(1);
  }
  finished = true;
  clearTimeout(timeout);
  console.log(`PET3D_MODEL_OK meshes=${meshes} vertices=${vertices} height=${size.y.toFixed(3)}`);
}, (error) => {
  console.error('GLB parse failed:', error);
  process.exit(1);
});
