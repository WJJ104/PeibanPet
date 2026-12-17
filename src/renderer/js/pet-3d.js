'use strict';

// 实时 3D 团子猫。模型资源本地嵌入，Three.js 与 GLTFLoader 均为项目内文件。
(function () {
  if (!window.THREE || !window.PET_MODEL_BASE64) return;

  const instances = new WeakMap();
  const TAU = Math.PI * 2;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function standard(color, extra) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: 0.72,
      metalness: 0.02
    }, extra || {}));
  }

  function addMesh(parent, geometry, material, position, scale, rotation) {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.set(position[0], position[1], position[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    parent.add(mesh);
    return mesh;
  }

  function heartGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.28);
    shape.bezierCurveTo(-0.55, 0.02, -0.42, 0.48, -0.16, 0.48);
    shape.bezierCurveTo(-0.04, 0.48, 0, 0.38, 0, 0.32);
    shape.bezierCurveTo(0, 0.38, 0.04, 0.48, 0.16, 0.48);
    shape.bezierCurveTo(0.42, 0.48, 0.55, 0.02, 0, -0.28);
    return new THREE.ShapeGeometry(shape, 12);
  }

  function starGeometry(points, outer, inner) {
    const shape = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const angle = (i / (points * 2)) * TAU - Math.PI / 2;
      const radius = i % 2 === 0 ? outer : inner;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  function leafGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.22);
    shape.bezierCurveTo(-0.28, -0.02, -0.2, 0.24, 0.08, 0.3);
    shape.bezierCurveTo(0.24, 0.08, 0.2, -0.12, 0, -0.22);
    return new THREE.ShapeGeometry(shape, 10);
  }

  class Pet3D {
    constructor(host, options) {
      this.host = host;
      this.options = options || {};
      this.variant = this.options.variant || 'full';
      this.mode = 'idle';
      this.mood = 'happy';
      this.modeStart = 0;
      this.pointer = new THREE.Vector2(0, 0);
      this.pointerTarget = new THREE.Vector2(0, 0);
      this.baseYaw = -0.08;
      this.clock = new THREE.Clock();
      this.effectItems = { hearts: [], sparkles: [], bubbles: [], leaves: [], drops: [], crumbs: [] };
      this.accessories = [];
      this.ready = false;
      this.destroyed = false;
      this.init();
    }

    init() {
      this.setupScene();
      this.setupEffects();
      this.setupAccessories();
      this.loadModel();
      this.observeState();
      this.bindPointer();
      this.resize();
      if (window.ResizeObserver) {
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.host);
      } else {
        window.addEventListener('resize', () => this.resize());
      }
      this.animate();
    }

    setupScene() {
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(31, 1, 0.1, 50);
      this.camera.position.set(0, 1.42, 5.25);
      this.camera.lookAt(0, 1.18, 0);

      this.renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.variant === 'mini' ? 1.5 : 2));
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.domElement.className = 'pet3d-canvas';
      this.renderer.domElement.setAttribute('aria-hidden', 'true');
      this.host.appendChild(this.renderer.domElement);

      const hemi = new THREE.HemisphereLight(0xfff4e5, 0xb98b68, 0.95);
      this.scene.add(hemi);
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.38));

      const key = new THREE.DirectionalLight(0xffe2bd, 1.25);
      key.position.set(-3.2, 5.2, 4.2);
      key.castShadow = true;
      key.shadow.mapSize.set(512, 512);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 14;
      key.shadow.bias = -0.001;
      this.scene.add(key);

      const rim = new THREE.DirectionalLight(0xcfe3ff, 0.72);
      rim.position.set(3.4, 2.8, -3.2);
      this.scene.add(rim);

      const fill = new THREE.DirectionalLight(0xffd7cf, 0.32);
      fill.position.set(2.8, 1.2, 4.5);
      this.scene.add(fill);

      this.root = new THREE.Group();
      this.root.rotation.y = this.baseYaw;
      this.scene.add(this.root);

      this.petGroup = new THREE.Group();
      this.root.add(this.petGroup);

      this.effects = new THREE.Group();
      this.root.add(this.effects);

      this.accessoryGroup = new THREE.Group();
      this.petGroup.add(this.accessoryGroup);

      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(1.18, 48),
        new THREE.MeshBasicMaterial({ color: 0xffd8ad, transparent: true, opacity: 0.13, depthWrite: false })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.018;
      this.scene.add(ground);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 3.2),
        new THREE.ShadowMaterial({ color: 0x6b432d, opacity: 0.2 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -0.01;
      shadow.receiveShadow = true;
      this.scene.add(shadow);
    }

    loadModel() {
      try {
        const binary = atob(window.PET_MODEL_BASE64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const loader = new THREE.GLTFLoader();
        loader.parse(bytes.buffer, '', (gltf) => {
          if (this.destroyed) return;
          const model = gltf.scene;
          model.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = false;
              if (obj.material && obj.material.map) {
                obj.material.map.encoding = THREE.sRGBEncoding;
                obj.material.needsUpdate = true;
              }
            }
          });

          model.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const scale = 2.35 / Math.max(size.y, 0.001);
          model.scale.setScalar(scale);
          model.updateMatrixWorld(true);
          const scaledBox = new THREE.Box3().setFromObject(model);
          const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
          model.position.x -= scaledCenter.x;
          model.position.y -= scaledBox.min.y;
          model.position.z -= scaledCenter.z;

          this.model = model;
          this.petGroup.add(model);
          this.ready = true;
          this.host.classList.add('pet3d-ready');
          if (this.host.parentElement) this.host.parentElement.classList.add('has-3d-pet');
          this.host.classList.remove('pet3d-loading');
          if (this.pendingAccessories) this.setAccessories(this.pendingAccessories.equipped, this.pendingAccessories.shop);
          this.setMode(this.mode);
        }, (error) => {
          console.warn('3D pet model failed to load:', error);
          this.host.classList.remove('pet3d-loading');
        });
      } catch (error) {
        console.warn('3D pet initialization failed:', error);
        this.host.classList.remove('pet3d-loading');
      }
    }

    setupEffects() {
      const heartMat = new THREE.MeshBasicMaterial({ color: 0xef7f93, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
      const heartGeo = heartGeometry();
      for (let i = 0; i < 6; i++) {
        const heart = new THREE.Mesh(heartGeo, heartMat.clone());
        heart.userData.phase = i / 6;
        heart.userData.side = i % 2 === 0 ? -1 : 1;
        heart.scale.setScalar(0.32 + (i % 3) * 0.06);
        this.effects.add(heart);
        this.effectItems.hearts.push(heart);
      }

      const starMat = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
      const starGeo = starGeometry(5, 0.16, 0.07);
      for (let i = 0; i < 7; i++) {
        const star = new THREE.Mesh(starGeo, starMat.clone());
        star.userData.phase = i / 7;
        star.userData.angle = (i / 7) * TAU;
        this.effects.add(star);
        this.effectItems.sparkles.push(star);
      }

      this.bowl = new THREE.Group();
      const bowlMat = standard(0xe98592, { roughness: 0.5 });
      addMesh(this.bowl, new THREE.CylinderGeometry(0.38, 0.29, 0.16, 28), bowlMat, [0, 0, 0]);
      addMesh(this.bowl, new THREE.TorusGeometry(0.36, 0.035, 10, 30), standard(0xffd4dc), [0, 0.08, 0], null, [Math.PI / 2, 0, 0]);
      this.bowlSurface = addMesh(this.bowl, new THREE.CircleGeometry(0.32, 28), standard(0x9b613c), [0, 0.085, 0], null, [-Math.PI / 2, 0, 0]);
      this.bowl.position.set(0, 0.12, 0.72);
      this.effects.add(this.bowl);

      const kibbleMat = standard(0x9a5c35);
      for (let i = 0; i < 7; i++) {
        const kibble = addMesh(this.bowl, new THREE.SphereGeometry(0.045, 8, 6), kibbleMat, [
          Math.cos(i * 2.4) * (0.08 + (i % 3) * 0.05),
          0.12,
          Math.sin(i * 2.4) * (0.08 + (i % 2) * 0.06)
        ], [1, 0.75, 1]);
        kibble.userData.baseY = kibble.position.y;
      }

      const crumbMat = standard(0xb97842);
      for (let i = 0; i < 5; i++) {
        const crumb = addMesh(this.effects, new THREE.SphereGeometry(0.025, 7, 5), crumbMat);
        crumb.userData.phase = i / 5;
        this.effectItems.crumbs.push(crumb);
      }

      const dropMat = new THREE.MeshPhongMaterial({ color: 0x79c7ec, transparent: true, opacity: 0.82, shininess: 120 });
      for (let i = 0; i < 9; i++) {
        const drop = addMesh(this.effects, new THREE.SphereGeometry(0.035, 9, 7), dropMat.clone(), [0, 0, 0], [0.8, 1.35, 0.8]);
        drop.userData.phase = i / 9;
        drop.userData.x = Math.sin(i * 2.1) * 0.55;
        drop.userData.z = 0.55 + Math.cos(i * 1.7) * 0.18;
        this.effectItems.drops.push(drop);
      }

      this.yarn = new THREE.Group();
      addMesh(this.yarn, new THREE.SphereGeometry(0.25, 24, 18), standard(0xc85f38, { roughness: 0.9 }));
      const yarnLine = standard(0xf3ad88, { roughness: 0.9 });
      addMesh(this.yarn, new THREE.TorusGeometry(0.252, 0.018, 8, 32), yarnLine, [0, 0, 0], null, [0.4, 0.2, 0]);
      addMesh(this.yarn, new THREE.TorusGeometry(0.252, 0.018, 8, 32), yarnLine, [0, 0, 0], null, [1.2, 0.8, 0.5]);
      addMesh(this.yarn, new THREE.TorusGeometry(0.252, 0.018, 8, 32), yarnLine, [0, 0, 0], null, [0.2, 1.3, 0.9]);
      this.yarn.position.set(0.82, 0.28, 0.45);
      this.effects.add(this.yarn);

      const bubbleMat = new THREE.MeshPhongMaterial({ color: 0xd9f4ff, transparent: true, opacity: 0.42, shininess: 160, depthWrite: false });
      for (let i = 0; i < 12; i++) {
        const bubble = addMesh(this.effects, new THREE.SphereGeometry(0.07 + (i % 4) * 0.025, 14, 10), bubbleMat.clone());
        bubble.userData.phase = i / 12;
        bubble.userData.angle = (i / 12) * TAU;
        bubble.userData.radius = 0.55 + (i % 3) * 0.18;
        this.effectItems.bubbles.push(bubble);
      }

      this.duck = new THREE.Group();
      const duckMat = standard(0xf6c945, { roughness: 0.55 });
      addMesh(this.duck, new THREE.SphereGeometry(0.16, 18, 12), duckMat, [0, 0, 0], [1.25, 0.8, 0.9]);
      addMesh(this.duck, new THREE.SphereGeometry(0.105, 16, 12), duckMat, [0.13, 0.13, 0]);
      addMesh(this.duck, new THREE.ConeGeometry(0.055, 0.12, 10), standard(0xe98b3a), [0.25, 0.12, 0], null, [0, 0, -Math.PI / 2]);
      addMesh(this.duck, new THREE.SphereGeometry(0.014, 8, 6), standard(0x3b2a23), [0.17, 0.17, 0.085]);
      this.duck.position.set(-0.62, 0.16, 0.72);
      this.effects.add(this.duck);

      const leafMats = [standard(0x7fa86b, { side: THREE.DoubleSide }), standard(0xa8bb72, { side: THREE.DoubleSide }), standard(0xd6a45f, { side: THREE.DoubleSide })];
      const leafGeo = leafGeometry();
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(leafGeo, leafMats[i % leafMats.length]);
        leaf.userData.phase = i / 6;
        leaf.userData.side = i % 2 === 0 ? -1 : 1;
        leaf.scale.setScalar(0.55 + (i % 3) * 0.12);
        this.effects.add(leaf);
        this.effectItems.leaves.push(leaf);
      }

      this.updateFxVisibility();
    }

    setupAccessories() {
      // 挂点容器已创建；具体装扮由 setAccessories 按商店 ID 构建。
    }

    clearAccessories() {
      while (this.accessoryGroup.children.length) {
        const child = this.accessoryGroup.children.pop();
        child.parent = null;
      }
      this.accessories = [];
    }

    setAccessories(equipped, shop) {
      this.pendingAccessories = { equipped, shop };
      if (!this.ready || !equipped) return;
      const signature = JSON.stringify(equipped);
      if (signature === this.accessorySignature) return;
      this.accessorySignature = signature;
      this.clearAccessories();
      const item = (id) => (shop || []).find((entry) => entry.id === id);
      const add = (obj) => {
        this.accessoryGroup.add(obj);
        this.accessories.push(obj);
        return obj;
      };

      const hatId = equipped.hat ? item(equipped.hat)?.id : null;
      if (hatId === 'straw') {
        const hat = new THREE.Group();
        addMesh(hat, new THREE.CylinderGeometry(0.46, 0.46, 0.055, 32), standard(0xe8c477), [0, 0, 0]);
        addMesh(hat, new THREE.CylinderGeometry(0.25, 0.29, 0.25, 28), standard(0xf0d38d), [0, 0.14, 0]);
        addMesh(hat, new THREE.TorusGeometry(0.275, 0.035, 8, 28), standard(0xc85f38), [0, 0.08, 0], null, [Math.PI / 2, 0, 0]);
        hat.position.set(0, 2.27, 0);
        hat.rotation.z = -0.08;
        add(hat);
      } else if (hatId === 'crown') {
        const crown = new THREE.Group();
        addMesh(crown, new THREE.CylinderGeometry(0.29, 0.27, 0.18, 24), standard(0xf2c14e, { metalness: 0.45, roughness: 0.32 }), [0, 0, 0]);
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * TAU;
          addMesh(crown, new THREE.ConeGeometry(0.075, 0.22, 8), standard(0xf2c14e, { metalness: 0.45, roughness: 0.32 }), [Math.cos(angle) * 0.22, 0.17, Math.sin(angle) * 0.22]);
        }
        addMesh(crown, new THREE.SphereGeometry(0.045, 10, 8), standard(0xe77f93), [0, 0.02, 0.28]);
        crown.position.set(0, 2.3, 0);
        add(crown);
      }

      const collarId = equipped.collar ? item(equipped.collar)?.id : null;
      if (collarId === 'bow') {
        const bow = new THREE.Group();
        const bowMat = standard(0xe97786, { roughness: 0.55 });
        addMesh(bow, new THREE.SphereGeometry(0.12, 16, 12), bowMat, [-0.12, 0, 0], [1.15, 0.8, 0.55], [0, 0, 0.25]);
        addMesh(bow, new THREE.SphereGeometry(0.12, 16, 12), bowMat, [0.12, 0, 0], [1.15, 0.8, 0.55], [0, 0, -0.25]);
        addMesh(bow, new THREE.SphereGeometry(0.07, 14, 10), standard(0xf6b3bd), [0, 0, 0.02]);
        bow.position.set(0, 1.28, 0.43);
        add(bow);
      } else if (collarId === 'scarf') {
        const scarf = new THREE.Group();
        addMesh(scarf, new THREE.TorusGeometry(0.34, 0.085, 12, 32), standard(0xc85f38, { roughness: 0.9 }), [0, 0, 0], null, [Math.PI / 2, 0, 0]);
        addMesh(scarf, new THREE.BoxGeometry(0.18, 0.42, 0.08), standard(0xc85f38, { roughness: 0.9 }), [0.18, -0.22, 0.3], null, [0.1, 0, -0.12]);
        scarf.position.set(0, 1.27, 0);
        add(scarf);
      } else if (collarId === 'bell') {
        const bell = new THREE.Group();
        addMesh(bell, new THREE.TorusGeometry(0.33, 0.028, 8, 30), standard(0xc85f38), [0, 0, 0], null, [Math.PI / 2, 0, 0]);
        addMesh(bell, new THREE.SphereGeometry(0.09, 16, 12), standard(0xf2c14e, { metalness: 0.55, roughness: 0.28 }), [0, -0.13, 0.34]);
        addMesh(bell, new THREE.SphereGeometry(0.018, 8, 6), standard(0x6b4b2d), [0, -0.19, 0.415]);
        bell.position.set(0, 1.28, 0);
        add(bell);
      }

      const toyId = equipped.toy ? item(equipped.toy)?.id : null;
      if (toyId === 'yarn') {
        const toy = new THREE.Group();
        addMesh(toy, new THREE.SphereGeometry(0.2, 20, 14), standard(0xc85f38, { roughness: 0.9 }));
        addMesh(toy, new THREE.TorusGeometry(0.202, 0.015, 8, 26), standard(0xf3ad88), [0, 0, 0], null, [0.5, 0.3, 0.2]);
        addMesh(toy, new THREE.TorusGeometry(0.202, 0.015, 8, 26), standard(0xf3ad88), [0, 0, 0], null, [1.1, 0.8, 0.6]);
        toy.position.set(0.72, 0.24, 0.38);
        add(toy);
      } else if (toyId === 'fish') {
        const fish = new THREE.Group();
        addMesh(fish, new THREE.SphereGeometry(0.14, 18, 12), standard(0x8fc4d8), [0, 0, 0], [1.35, 0.72, 0.55]);
        addMesh(fish, new THREE.ConeGeometry(0.12, 0.2, 10), standard(0x6fa8c2), [-0.2, 0, 0], null, [0, 0, Math.PI / 2]);
        addMesh(fish, new THREE.SphereGeometry(0.018, 8, 6), standard(0x35434a), [0.12, 0.04, 0.075]);
        fish.position.set(0.7, 0.28, 0.4);
        fish.rotation.z = -0.2;
        add(fish);
      }

      const accessoryId = equipped.accessory ? item(equipped.accessory)?.id : null;
      if (accessoryId === 'glasses') {
        const glasses = new THREE.Group();
        const frameMat = standard(0x6b4b2d, { metalness: 0.25, roughness: 0.45 });
        addMesh(glasses, new THREE.TorusGeometry(0.135, 0.018, 8, 28), frameMat, [-0.17, 0, 0]);
        addMesh(glasses, new THREE.TorusGeometry(0.135, 0.018, 8, 28), frameMat, [0.17, 0, 0]);
        addMesh(glasses, new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8), frameMat, [0, 0.015, 0], null, [0, 0, Math.PI / 2]);
        glasses.position.set(0, 1.83, 0.48);
        add(glasses);
      } else if (accessoryId === 'flower') {
        const flower = new THREE.Group();
        const petalMat = standard(0xf3a7bd, { roughness: 0.62 });
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * TAU;
          addMesh(flower, new THREE.SphereGeometry(0.07, 12, 9), petalMat, [Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, 0], [1, 0.72, 0.45]);
        }
        addMesh(flower, new THREE.SphereGeometry(0.055, 12, 9), standard(0xf6cf65), [0, 0, 0.035]);
        flower.position.set(0.43, 2.02, 0.34);
        flower.rotation.y = 0.25;
        add(flower);
      }
    }

    observeState() {
      this.stateElement = this.host.closest('[data-mode]') || this.host;
      this.mode = this.stateElement.dataset.mode || 'idle';
      this.mood = this.stateElement.dataset.mood || 'happy';
      this.observer = new MutationObserver(() => {
        this.setMode(this.stateElement.dataset.mode || 'idle');
        this.setMood(this.stateElement.dataset.mood || 'happy');
      });
      this.observer.observe(this.stateElement, { attributes: true, attributeFilter: ['data-mode', 'data-mood'] });
    }

    bindPointer() {
      this.host.addEventListener('pointermove', (event) => {
        const rect = this.host.getBoundingClientRect();
        this.pointerTarget.x = ((event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
        this.pointerTarget.y = ((event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
      });
      this.host.addEventListener('pointerleave', () => this.pointerTarget.set(0, 0));
    }

    setMode(mode) {
      if (this.mode === mode && this.ready) return;
      this.mode = mode || 'idle';
      this.modeStart = this.clock.getElapsedTime();
      this.updateFxVisibility();
    }

    setMood(mood) {
      this.mood = mood || 'happy';
    }

    updateFxVisibility() {
      if (!this.effects) return;
      const happy = this.mode === 'happy' || this.mode === 'pet';
      this.effectItems.hearts.forEach((item) => { item.visible = happy; });
      this.effectItems.sparkles.forEach((item) => { item.visible = happy || this.mode === 'walk'; });
      this.bowl.visible = this.mode === 'feed' || this.mode === 'water';
      this.effectItems.crumbs.forEach((item) => { item.visible = this.mode === 'feed'; });
      this.effectItems.drops.forEach((item) => { item.visible = this.mode === 'water' || this.mode === 'bath'; });
      this.yarn.visible = this.mode === 'play';
      this.effectItems.bubbles.forEach((item) => { item.visible = this.mode === 'bath'; });
      this.duck.visible = this.mode === 'bath';
      this.effectItems.leaves.forEach((item) => { item.visible = this.mode === 'walk'; });
      if (this.bowlSurface) {
        this.bowlSurface.material.color.set(this.mode === 'water' ? 0x77b7d9 : 0x9b613c);
        this.bowl.children.forEach((child, index) => {
          if (index > 2) child.visible = this.mode === 'feed';
        });
      }
    }

    resize() {
      if (!this.renderer || !this.camera) return;
      const width = Math.max(1, this.host.clientWidth);
      const height = Math.max(1, this.host.clientHeight);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }

    animate() {
      if (this.destroyed) return;
      requestAnimationFrame(() => this.animate());
      const t = this.clock.getElapsedTime();
      const elapsed = Math.max(0, t - this.modeStart);
      this.pointer.lerp(this.pointerTarget, 0.08);

      if (this.root) {
        let y = Math.sin(t * 2.1) * 0.022;
        let x = 0;
        let rz = Math.sin(t * 1.4) * 0.008;
        let ry = this.baseYaw + Math.sin(t * 0.72) * 0.075 + this.pointer.x * 0.16;
        let rx = this.pointer.y * 0.055;
        let sy = 1 + Math.sin(t * 2.1) * 0.008;

        if (this.mode === 'sad' || this.mood === 'sad') {
          rx += 0.07;
          sy -= 0.018;
          rz += Math.sin(t * 1.2) * 0.012;
        }

        if (this.mode === 'happy' || this.mode === 'pet') {
          const decay = Math.max(0, 1 - elapsed / 2.4);
          y += Math.abs(Math.sin(elapsed * 6.2)) * 0.2 * decay;
          rz += Math.sin(elapsed * 8.5) * 0.045 * decay;
          ry += Math.sin(elapsed * 4.2) * 0.08 * decay;
        } else if (this.mode === 'feed') {
          y += Math.sin(elapsed * 7) * 0.018;
          rx += Math.sin(elapsed * 5.5) * 0.045;
          rz += Math.sin(elapsed * 5.5) * 0.018;
        } else if (this.mode === 'water') {
          rx += 0.08 + Math.sin(elapsed * 4.5) * 0.035;
          rz += Math.sin(elapsed * 4.5) * 0.028;
        } else if (this.mode === 'play') {
          x = Math.sin(elapsed * 5.2) * 0.14;
          y += Math.abs(Math.sin(elapsed * 6.2)) * 0.16;
          rz += Math.sin(elapsed * 6.2) * 0.06;
        } else if (this.mode === 'bath') {
          rz += Math.sin(elapsed * 18) * 0.022;
          y += Math.sin(elapsed * 9) * 0.012;
        } else if (this.mode === 'walk') {
          y += Math.abs(Math.sin(elapsed * 6.5)) * 0.07;
          x = Math.sin(elapsed * 3.2) * 0.05;
          rz += Math.sin(elapsed * 6.5) * 0.035;
          ry += Math.sin(elapsed * 3.2) * 0.08;
        }

        if (reduceMotion) {
          y = 0;
          x = 0;
          rz = 0;
          ry = this.baseYaw + this.pointer.x * 0.08;
          rx = this.pointer.y * 0.03;
          sy = 1;
        }

        this.root.position.set(x, y, 0);
        this.root.rotation.set(rx, ry, rz);
        this.root.scale.set(1, sy, 1);
      }

      this.animateEffects(t, elapsed);

      if (this.host.offsetParent !== null && !document.hidden) {
        this.renderer.render(this.scene, this.camera);
      }
    }

    animateEffects(t, elapsed) {
      const motion = reduceMotion ? 0.25 : 1;
      this.effectItems.hearts.forEach((heart, index) => {
        if (!heart.visible) return;
        const p = (t * 0.52 * motion + heart.userData.phase) % 1;
        heart.position.set(
          heart.userData.side * (0.62 + Math.sin(p * TAU) * 0.18),
          1.25 + p * 1.35,
          0.48 + Math.cos(p * TAU) * 0.12
        );
        heart.rotation.set(0, Math.sin(t + index) * 0.35, heart.userData.side * 0.12);
        heart.material.opacity = Math.sin(p * Math.PI) * 0.95;
        heart.scale.setScalar((0.28 + (index % 3) * 0.05) * (0.75 + p * 0.45));
      });

      this.effectItems.sparkles.forEach((star, index) => {
        if (!star.visible) return;
        const p = (t * 0.42 * motion + star.userData.phase) % 1;
        const angle = star.userData.angle + t * 0.18;
        star.position.set(Math.cos(angle) * (0.85 + p * 0.25), 0.75 + p * 1.55, Math.sin(angle) * 0.45 + 0.2);
        star.rotation.set(0, -angle * 0.3, t * 0.8 + index);
        star.material.opacity = Math.sin(p * Math.PI) * 0.9;
        star.scale.setScalar(0.7 + Math.sin(t * 4 + index) * 0.18);
      });

      if (this.bowl.visible) {
        this.bowl.position.y = 0.12 + Math.sin(t * 3) * 0.008;
        this.bowl.children.forEach((child, index) => {
          if (index > 2 && child.visible) {
            child.position.y = child.userData.baseY + Math.max(0, Math.sin(elapsed * 6 - index * 0.7)) * 0.06 * Math.max(0, 1 - elapsed / 2.2);
          }
        });
      }

      this.effectItems.crumbs.forEach((crumb, index) => {
        if (!crumb.visible) return;
        const p = (elapsed * 0.9 + crumb.userData.phase) % 1;
        crumb.position.set((index % 2 ? 1 : -1) * (0.35 + p * 0.35), 0.18 + Math.sin(p * Math.PI) * 0.35, 0.7);
        crumb.material.opacity = 1 - p;
        crumb.scale.setScalar(1 - p * 0.5);
      });

      this.effectItems.drops.forEach((drop, index) => {
        if (!drop.visible) return;
        const p = (t * 0.85 * motion + drop.userData.phase) % 1;
        drop.position.set(drop.userData.x, 2.45 - p * 1.9, drop.userData.z);
        drop.material.opacity = Math.sin(p * Math.PI) * 0.8;
      });

      if (this.yarn.visible) {
        this.yarn.position.x = 0.82 - Math.sin(elapsed * 4.5) * 0.28;
        this.yarn.position.y = 0.28 + Math.abs(Math.sin(elapsed * 5.5)) * 0.18;
        this.yarn.rotation.x = elapsed * 4.2;
        this.yarn.rotation.z = elapsed * 2.8;
      }

      this.effectItems.bubbles.forEach((bubble, index) => {
        if (!bubble.visible) return;
        const p = (t * 0.28 * motion + bubble.userData.phase) % 1;
        const angle = bubble.userData.angle + t * 0.25;
        bubble.position.set(Math.cos(angle) * bubble.userData.radius, 0.25 + p * 2.15, Math.sin(angle) * 0.38 + 0.28);
        bubble.material.opacity = Math.sin(p * Math.PI) * 0.48;
        bubble.scale.setScalar(0.75 + p * 0.55);
      });

      if (this.duck.visible) {
        this.duck.position.y = 0.16 + Math.sin(t * 3.2) * 0.025;
        this.duck.rotation.z = Math.sin(t * 2.4) * 0.05;
      }

      this.effectItems.leaves.forEach((leaf, index) => {
        if (!leaf.visible) return;
        const p = (t * 0.24 * motion + leaf.userData.phase) % 1;
        leaf.position.set(leaf.userData.side * (1.15 - p * 0.65), 2.25 - p * 1.75, 0.2 + Math.sin(p * TAU + index) * 0.28);
        leaf.rotation.set(p * 4, p * 5, p * 7 + index);
        leaf.material.opacity = Math.sin(p * Math.PI) * 0.9;
      });
    }
  }

  window.Pet3D = {
    mount(host, options) {
      if (!host || instances.has(host)) return instances.get(host) || null;
      try {
        host.classList.add('pet3d-loading');
        const instance = new Pet3D(host, options);
        instances.set(host, instance);
        return instance;
      } catch (error) {
        console.warn('WebGL pet unavailable:', error);
        host.classList.remove('pet3d-loading');
        return null;
      }
    },
    get(host) {
      return instances.get(host);
    }
  };
})();
