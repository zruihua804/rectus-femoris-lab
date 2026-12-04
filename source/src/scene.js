/**
 * scene.js
 * Three.js WebGL interactive viewer for Rectus Femoris 3D Lab.
 * Manages skeletal kinematics (LimbPoseRoot -> Pelvis + Femur -> Patella + Tibia),
 * Orbit + Panning controls, per-structure visibility/opacity/isolation registry,
 * camera presets, click-to-inspect raycasting, ACL 3D stripper, and 60fps updates.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEG2RAD, NEUTRAL_POSE, solveBiomechanics } from './biomechanics.js';
import {
  buildFemur,
  buildPatella,
  buildPelvis,
  buildRectusFemorisSystem,
  buildTibiaAndFibula,
  buildWholeBodyPostureLayer,
  createMaterials,
  solvePatellarTrochlearPose,
  updateRectusFemorisSystem,
} from './geometry.js';

export const CAMERA_PRESETS = {
  obliqueFront: { pos: [-3.9, -1.65, 6.4], target: [-0.08, -2.05, 0.15] },
  anterior: { pos: [-0.05, -2.0, 7.6], target: [-0.08, -2.1, 0.15] },
  lateral: { pos: [-7.4, -2.0, 0.35], target: [-0.1, -2.1, 0.18] },
  medial: { pos: [7.4, -2.0, 0.35], target: [-0.1, -2.1, 0.18] },
  posterior: { pos: [0.0, -2.0, -7.6], target: [-0.08, -2.1, 0.0] },
  proximalClose: { pos: [-2.1, 0.35, 3.0], target: [-0.05, -0.25, 0.22] },
  distalHarvest: { pos: [-2.15, -3.15, 2.35], target: [-0.14, -3.55, 0.36] },
  rehabFull: { pos: [-11.2, -0.35, 4.4], target: [0.35, -1.15, -1.65] },
  rehabBench: { pos: [-10.8, 0.5, 6.2], target: [0.35, -0.9, 1.35] },
  rehabStand: { pos: [-12.6, -1.5, 5.6], target: [0.45, -2.6, 0.55] },
  rehabRfClose: { pos: [-4.9, -1.85, 1.35], target: [-0.08, -2.55, -0.95] },
};

export const VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    boneOpacity: 1.0,
    outerMuscleOpacity: 0.88,
    outerFibers: true,
    innerFibers: true,
    layers: {
      bones: true,
      directHead: true,
      reflectedHead: true,
      proximalAnteriorAponeurosis: true,
      centralTendon: true,
      outerUnipennate: true,
      innerBipennate: true,
      posteriorUAponeurosis: true,
      distalRFTendon: true,
      deepQuadLayers: false,
      synergists: false,
    },
  },
  xrayCentralTendon: {
    labelZh: '透视中央腱与肌中肌',
    boneOpacity: 0.82,
    outerMuscleOpacity: 0.24,
    outerFibers: false,
    innerFibers: true,
    layers: {
      bones: true,
      directHead: true,
      reflectedHead: true,
      proximalAnteriorAponeurosis: true,
      centralTendon: true,
      outerUnipennate: true,
      innerBipennate: true,
      posteriorUAponeurosis: true,
      distalRFTendon: true,
      deepQuadLayers: false,
      synergists: false,
    },
  },
  tendonSkeleton: {
    labelZh: '纯腱膜与肌内腱骨架',
    boneOpacity: 0.55,
    outerMuscleOpacity: 0.0,
    outerFibers: false,
    innerFibers: false,
    layers: {
      bones: true,
      directHead: true,
      reflectedHead: true,
      proximalAnteriorAponeurosis: true,
      centralTendon: true,
      outerUnipennate: false,
      innerBipennate: false,
      posteriorUAponeurosis: true,
      distalRFTendon: true,
      deepQuadLayers: false,
      synergists: false,
    },
  },
  muscleWithinMuscle: {
    labelZh: '外层单羽状 vs 内层双羽状',
    boneOpacity: 0.35,
    outerMuscleOpacity: 0.18,
    outerFibers: true,
    innerFibers: true,
    layers: {
      bones: true,
      directHead: true,
      reflectedHead: true,
      proximalAnteriorAponeurosis: true,
      centralTendon: true,
      outerUnipennate: true,
      innerBipennate: true,
      posteriorUAponeurosis: true,
      distalRFTendon: true,
      deepQuadLayers: false,
      synergists: false,
    },
  },
  aclSurgical: {
    labelZh: '远端三层股四头肌腱与髌上囊',
    boneOpacity: 0.92,
    outerMuscleOpacity: 0.32,
    outerFibers: false,
    innerFibers: false,
    layers: {
      bones: true,
      directHead: true,
      reflectedHead: true,
      proximalAnteriorAponeurosis: true,
      centralTendon: true,
      outerUnipennate: true,
      innerBipennate: false,
      posteriorUAponeurosis: true,
      distalRFTendon: true,
      deepQuadLayers: true,
      synergists: false,
    },
  },
};

export class RectusFemorisViewer {
  constructor(canvas, { onSelectAnatomy } = {}) {
    this.canvas = canvas;
    this.onSelectAnatomy = onSelectAnatomy || (() => {});

    this.state = {
      pose: { ...NEUTRAL_POSE },
      poseExtra: { bodyLeanDeg: 0, verticalLift: 0 },
      bio: solveBiomechanics(NEUTRAL_POSE),
      boneOpacity: 0.92,
      outerMuscleOpacity: 0.36,
      outerFibers: true,
      innerFibers: true,
      interactionMode: 'orbit', // 'orbit' | 'pan'
      currentCameraPreset: 'obliqueFront',
      selectedStructureId: null,
      activeInjuryId: null,
      injuryGrade: 2,
      aclActive: false,
      aclProgress: 0.12,
      aclLayerSpread: 0.45,
      rehabPostureVisible: false,
      movementDangerIntensity: 0,
      movementVulnerableZone: null,
      axialLevel: 0.45,
      layers: {
        bones: true,
        directHead: true,
        reflectedHead: true,
        proximalAnteriorAponeurosis: true,
        centralTendon: true,
        outerUnipennate: true,
        innerBipennate: true,
        posteriorUAponeurosis: true,
        distalRFTendon: true,
        deepQuadLayers: false,
        synergists: false,
        energyFlow: true,
        axialRing: true,
      },
    };

    this.structureRegistry = {};
    this.userHiddenIds = new Set();
    this.cameraAnim = null;
    this.clock = new THREE.Clock();
    this.animTimeSec = 0;
    this.disposed = false;

    this._initRenderer();
    this._initLighting();
    this._initControls();
    this._initSkeletonAndRF();
    this._buildStructureRegistry();
    this._initInteraction();

    this.applyVisualPreset('xrayCentralTendon');
    this.updatePose(this.state.bio, { bodyLeanDeg: 0, verticalLift: 0 });
    this.setCameraPreset('obliqueFront', true);
    this.resize();
    this._startLoop();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    this.camera.position.set(-3.9, -1.65, 6.4);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.materials = createMaterials();

    const ringGeo = new THREE.RingGeometry(1.4, 1.44, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
    });
    this.floorRing = new THREE.Mesh(ringGeo, ringMat);
    this.floorRing.position.set(-0.1, -8.0, 0);
    this.scene.add(this.floorRing);
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.55);
    key.position.set(-4.5, 4.5, 6.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -9;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.72);
    fill.position.set(5.5, 1.0, 4.0);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(0, -1.0, -6.5);
    this.scene.add(rim);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 1.15;
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 24.0;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.minPolarAngle = 0.12;
    this.controls.target.set(-0.08, -2.05, 0.15);
    this.setInteractionMode('orbit');
  }

  setInteractionMode(mode) {
    this.state.interactionMode = mode === 'pan' ? 'pan' : 'orbit';
    if (this.state.interactionMode === 'pan') {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      this.controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
      this.canvas.style.cursor = 'move';
    } else {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
      this.canvas.style.cursor = 'grab';
    }
  }

  resetView() {
    this.setCameraPreset(this.state.currentCameraPreset || 'obliqueFront', false);
  }

  _initSkeletonAndRF() {
    this.limbPoseRoot = new THREE.Group();
    this.scene.add(this.limbPoseRoot);

    this.pelvisBuilt = buildPelvis(this.materials);
    this.femurBuilt = buildFemur(this.materials);
    this.patellaBuilt = buildPatella(this.materials);
    this.tibiaBuilt = buildTibiaAndFibula(this.materials);

    this.pelvisGroup = this.pelvisBuilt.group;
    this.femurGroup = this.femurBuilt.group;
    this.patellaGroup = this.patellaBuilt.group;
    this.tibiaGroup = this.tibiaBuilt.group;

    this.limbPoseRoot.add(this.pelvisGroup);
    this.limbPoseRoot.add(this.femurGroup);
    this.femurGroup.add(this.patellaGroup);
    this.tibiaGroup.position.copy(this.femurBuilt.anchors.kneeCenter);
    this.femurGroup.add(this.tibiaGroup);

    // Aligned cleanly along anterior RF plane above bowed femoral shaft & VI
    this.femurProbeNodes = {
      proxAnt: this._makeProbe(this.femurGroup, -0.03, -0.95, 0.24),
      midAnt: this._makeProbe(this.femurGroup, -0.08, -2.35, 0.26),
      distAnt: this._makeProbe(this.femurGroup, -0.11, -3.45, 0.21),
      latTop: this._makeProbe(this.femurGroup, -0.48, -0.85, 0.0),
      latMid: this._makeProbe(this.femurGroup, -0.48, -2.35, 0.05),
      medTop: this._makeProbe(this.femurGroup, 0.14, -1.05, 0.05),
      medMid: this._makeProbe(this.femurGroup, 0.14, -2.45, 0.06),
      pouchAnchor: this._makeProbe(this.femurGroup, -0.12, -3.62, 0.24),
      trochleaPulley: this._makeProbe(this.femurGroup, -0.12, -3.76, 0.36),
      lesserTroch: this._makeProbe(this.femurGroup, -0.22, -0.58, -0.14),
    };

    this.pelvisProbeNodes = {
      aiis: this._makeProbe(this.pelvisGroup, 0.06, 0.42, 0.51),
      acetabBack: this._makeProbe(this.pelvisGroup, -0.18, 0.25, -0.16),
      acetabMid: this._makeProbe(this.pelvisGroup, -0.20, 0.30, 0.06),
      acetabAnt: this._makeProbe(this.pelvisGroup, -0.08, 0.24, 0.24),
      iliopsoasOrig: this._makeProbe(this.pelvisGroup, 0.42, 0.92, -0.02),
      ischial: this._makeProbe(this.pelvisGroup, 0.45, -0.62, -0.24),
    };

    this.patellaProbes = {
      sup: this._makeProbe(this.patellaGroup, 0, 0.21, 0.01),
      ant: this._makeProbe(this.patellaGroup, 0, 0.02, 0.12),
      apex: this._makeProbe(this.patellaGroup, 0, -0.26, 0.01),
    };
    this.tibiaProbes = {
      tuberosity: this._makeProbe(this.tibiaGroup, 0.01, -0.55, 0.29),
      pesAnserinus: this._makeProbe(this.tibiaGroup, 0.21, -0.58, 0.06),
    };

    this.rfSystem = buildRectusFemorisSystem(this.materials);
    this.scene.add(this.rfSystem.root);

    this.rehabPosture = buildWholeBodyPostureLayer(this.materials);
    this.pelvisGroup.add(this.rehabPosture.upperBodyGroup);
    this.limbPoseRoot.add(this.rehabPosture.leftHipGroup);
    this.tibiaGroup.add(this.rehabPosture.rightFootGroup);
    this.tibiaGroup.add(this.rehabPosture.shinRollerMesh);
    this.scene.add(this.rehabPosture.matGroup);
    this.scene.add(this.rehabPosture.standingFloorGroup);
    this.scene.add(this.rehabPosture.benchGroup);
    this.scene.add(this.rehabPosture.bandMesh);
    this.scene.add(this.rehabPosture.bandAnchorMarker);
    this.setRehabPostureVisible(false);
  }

  _makeProbe(parent, x, y, z) {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }

  _buildStructureRegistry() {
    const L = this.rfSystem.layers;
    const reg = (id, meshes, materials, baseEmissive = []) => {
      const matList = materials.filter(Boolean);
      this.structureRegistry[id] = {
        id,
        meshes,
        materials: matList,
        visible: true,
        opacity: matList[0] ? matList[0].opacity : 1.0,
        baseEmissive: matList.map((m, idx) =>
          baseEmissive[idx] !== undefined
            ? baseEmissive[idx]
            : m.emissive
            ? m.emissive.clone()
            : null
        ),
        baseEmissiveInt: matList.map((m) => m.emissiveIntensity || 0),
      };
    };

    reg('pelvis', this.pelvisBuilt.parts.pelvis.meshes, this.pelvisBuilt.parts.pelvis.materials);
    reg('aiis', this.pelvisBuilt.parts.aiis.meshes, this.pelvisBuilt.parts.aiis.materials);
    reg('acetabularRim', this.pelvisBuilt.parts.acetabularRim.meshes, this.pelvisBuilt.parts.acetabularRim.materials);
    reg('femur', [this.femurGroup], [this.femurBuilt.material, ...this.femurBuilt.extraMaterials]);
    reg('patella', [this.patellaGroup], [this.patellaBuilt.material]);
    reg('tibia', [this.tibiaGroup], [this.tibiaBuilt.material]);

    reg('directHead', [L.directHead], [L.directHead.material]);
    reg('reflectedHead', [L.reflectedHead], [L.reflectedHead.material]);
    reg('proximalAnteriorAponeurosis', [L.proximalAnteriorAponeurosis], [L.proximalAnteriorAponeurosis.material]);
    reg('centralTendon', [L.centralTendon], [L.centralTendon.material]);
    reg('innerBipennate', [L.innerBipennate], [L.innerBelly.material, L.innerFascicles.material]);
    reg('outerUnipennate', [L.outerUnipennate], [L.outerBelly.material, L.outerFascicles.material]);
    reg('posteriorUAponeurosis', [L.posteriorUAponeurosis], [L.posteriorUAponeurosis.material]);
    reg('distalRFTendon', [L.distalRFTendon], [L.distalRFTendon.material]);
    reg('patellarTendon', [L.patellarTendon], [L.patellarTendon.material]);
    reg(
      'deepQuadLayers',
      [L.deepVIMuscle, L.intermediateLam, L.vlObliqueWing, L.vmObliqueWing, L.deepVILam],
      [
        L.deepVIMuscle.material,
        L.intermediateLam.material,
        L.vlObliqueWing.material,
        L.vmObliqueWing.material,
        L.deepVILam.material,
      ]
    );
    reg('suprapatellarPouch', [L.suprapatellarPouch], [L.suprapatellarPouch.material]);
    reg('iliopsoas', [L.iliopsoasMesh], [L.iliopsoasMesh.material]);
    reg('vasti', [L.vlMesh, L.vmMesh], [L.vlMesh.material, L.vmMesh.material]);
    reg('hamstrings', [L.hamstringsMesh], [L.hamstringsMesh.material]);
  }

  setStructureVisible(id, visible, fromUser = false) {
    const entry = this.structureRegistry[id];
    if (!entry) return;
    entry.visible = Boolean(visible);
    if (fromUser) {
      if (!entry.visible) this.userHiddenIds.add(id);
      else this.userHiddenIds.delete(id);
    }
    if (id === 'femur') {
      // Hide only femur bone meshes while keeping patella/tibia children visible if desired
      this.femurGroup.children.forEach((ch) => {
        if (ch !== this.patellaGroup && ch !== this.tibiaGroup) ch.visible = entry.visible;
      });
    } else {
      entry.meshes.forEach((m) => {
        m.visible = entry.visible;
      });
    }
    if (entry.visible && (id === 'iliopsoas' || id === 'vasti' || id === 'hamstrings')) {
      this.rfSystem.layers.synergists.visible = true;
      this.state.layers.synergists = true;
    }
    if (id === 'outerUnipennate') this.state.layers.outerUnipennate = entry.visible;
    else if (this.state.layers[id] !== undefined) this.state.layers[id] = entry.visible;
  }

  setStructureOpacity(id, opacityVal, fromUser = false) {
    const entry = this.structureRegistry[id];
    if (!entry) return;
    const op = Math.max(0.0, Math.min(1.0, Number(opacityVal)));
    entry.opacity = op;
    entry.materials.forEach((mat) => {
      mat.opacity = op;
      mat.transparent = op < 0.99;
      if ('depthWrite' in mat) mat.depthWrite = op > 0.84;
    });
    if (op <= 0.02) {
      this.setStructureVisible(id, false, fromUser);
    } else if (!entry.visible) {
      this.setStructureVisible(id, true, fromUser);
    }
  }

  getStructureState(id) {
    const entry = this.structureRegistry[id];
    if (!entry) return { visible: true, opacity: 1.0 };
    return { visible: entry.visible, opacity: entry.opacity };
  }

  getHiddenStructureIds() {
    return Array.from(this.userHiddenIds);
  }

  isolateStructure(id) {
    this.userHiddenIds.clear();
    Object.keys(this.structureRegistry).forEach((k) => {
      const keep = k === id;
      this.setStructureVisible(k, keep, true);
      if (keep) this.setStructureOpacity(k, 1.0, true);
    });
  }

  restoreAllStructures(presetKey = 'xrayCentralTendon') {
    this.userHiddenIds.clear();
    Object.keys(this.structureRegistry).forEach((k) => {
      this.setStructureOpacity(k, 1.0, false);
      this.setStructureVisible(k, true, false);
    });
    this.applyVisualPreset(presetKey);
  }

  setSelectedStructure(id) {
    // Clear previous emissive highlight
    if (this.state.selectedStructureId && this.structureRegistry[this.state.selectedStructureId]) {
      const prev = this.structureRegistry[this.state.selectedStructureId];
      prev.materials.forEach((m, idx) => {
        if (m.emissive && prev.baseEmissive[idx]) {
          m.emissive.copy(prev.baseEmissive[idx]);
          m.emissiveIntensity = prev.baseEmissiveInt[idx];
        }
      });
    }
    this.state.selectedStructureId = id || null;
    if (id && this.structureRegistry[id]) {
      const cur = this.structureRegistry[id];
      cur.materials.forEach((m) => {
        if (m.emissive) {
          m.emissive.setHex(0x0284c7);
          m.emissiveIntensity = 0.42;
        }
      });
    }
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = new THREE.Vector2();

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      const targets = [];
      this.scene.traverse((obj) => {
        if (obj.isMesh && obj.visible && this._isHierarchyVisible(obj) && obj.userData.anatomyId) {
          targets.push(obj);
        }
      });
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.anatomyId;
        if (hitId) {
          this.setSelectedStructure(hitId);
          this.onSelectAnatomy(hitId);
        }
      }
    });
  }

  _isHierarchyVisible(obj) {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  setCameraPreset(presetName, instant = false) {
    this.state.currentCameraPreset = presetName;
    const p = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.obliqueFront;
    if (instant) {
      this.camera.position.set(...p.pos);
      this.controls.target.set(...p.target);
      this.controls.update();
      this.cameraAnim = null;
      return;
    }
    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      progress: 0,
      duration: 0.45,
    };
  }

  applyVisualPreset(presetKey) {
    const preset = VISUAL_PRESETS[presetKey];
    if (!preset) return;
    this.userHiddenIds.clear();
    this.setBoneOpacity(preset.boneOpacity);
    this.setOuterMuscleOpacity(preset.outerMuscleOpacity);
    this.state.outerFibers = preset.outerFibers;
    this.state.innerFibers = preset.innerFibers;
    for (const [k, v] of Object.entries(preset.layers)) {
      this.setLayerVisibility(k, v);
    }
  }

  setLayerVisibility(key, visible) {
    this.state.layers[key] = Boolean(visible);
    const L = this.rfSystem.layers;
    if (key === 'bones') {
      ['pelvis', 'aiis', 'acetabularRim', 'femur', 'patella', 'tibia'].forEach((id) =>
        this.setStructureVisible(id, visible, false)
      );
    } else if (key === 'synergists') {
      L.synergists.visible = visible;
      ['iliopsoas', 'vasti', 'hamstrings'].forEach((id) =>
        this.setStructureVisible(id, visible, false)
      );
    } else if (key === 'energyFlow') {
      L.energyGroup.visible = visible;
    } else if (key === 'axialRing') {
      L.axialRingGroup.visible = visible;
    } else if (this.structureRegistry[key]) {
      this.setStructureVisible(key, visible, false);
    } else if (L[key]) {
      L[key].visible = visible;
    }
  }

  setBoneOpacity(val) {
    const op = Math.max(0.12, Math.min(1.0, Number(val)));
    this.state.boneOpacity = op;
    ['pelvis', 'aiis', 'acetabularRim', 'femur', 'patella', 'tibia'].forEach((id) => {
      const entry = this.structureRegistry[id];
      if (!entry) return;
      entry.opacity = op;
      entry.materials.forEach((m) => {
        if (m === this.pelvisBuilt?.parts?.pelvis?.materials?.[1]) return; // keep ghost outline subtle
        m.opacity = op;
        m.transparent = op < 0.99;
        if ('depthWrite' in m) m.depthWrite = op >= 0.85;
      });
    });
  }

  setOuterMuscleOpacity(val) {
    const op = Math.max(0.0, Math.min(1.0, Number(val)));
    this.state.outerMuscleOpacity = op;
    const bellyMat = this.rfSystem.layers.outerBelly.material;
    bellyMat.opacity = op;
    bellyMat.depthWrite = op > 0.82;
    this.rfSystem.layers.outerBelly.visible = op > 0.02;
    if (this.structureRegistry.outerUnipennate) {
      this.structureRegistry.outerUnipennate.opacity = op;
    }
  }

  setFiberVisibility({ outerFibers, innerFibers }) {
    if (typeof outerFibers === 'boolean') this.state.outerFibers = outerFibers;
    if (typeof innerFibers === 'boolean') this.state.innerFibers = innerFibers;
  }

  setInjuryHighlight(injuryId, grade = 2) {
    this.state.activeInjuryId = injuryId || null;
    this.state.injuryGrade = grade;
  }

  setMovementDanger(intensity = 0, vulnerableZone = null) {
    this.state.movementDangerIntensity = intensity;
    this.state.movementVulnerableZone = vulnerableZone;
  }

  setAclMode(active, progress = 0.12, layerSpread = 0.45) {
    this.state.aclActive = Boolean(active);
    this.state.aclProgress = progress;
    this.state.aclLayerSpread = layerSpread;
  }

  setAxialLevel(level01) {
    this.state.axialLevel = Math.max(0.0, Math.min(1.0, Number(level01)));
  }

  setRehabPostureVisible(visible) {
    const show = Boolean(visible);
    this.state.rehabPostureVisible = show;
    const rp = this.rehabPosture;
    if (rp) {
      rp.upperBodyGroup.visible = show;
      rp.leftHipGroup.visible = show;
      rp.rightFootGroup.visible = show;
      const mode = this.state.poseExtra?.propMode || 'mat';
      rp.matGroup.visible = show && mode === 'mat';
      rp.benchGroup.visible = show && mode === 'bench';
      rp.shinRollerMesh.visible = show && mode === 'bench';
      const isStand =
        mode === 'floor' ||
        mode === 'splitFloor' ||
        mode === 'standingBandRear' ||
        mode === 'standingBandFloor';
      rp.standingFloorGroup.visible = show && isStand;
      rp.splitSupportProp.visible = show && mode === 'splitFloor';
      const hasBand = mode === 'standingBandRear' || mode === 'standingBandFloor';
      rp.bandMesh.visible = show && hasBand;
      rp.bandAnchorMarker.visible = show && hasBand;
    }
    if (this.floorRing) {
      this.floorRing.visible = !show;
    }
  }

  focusOnRectusFemoris() {
    this.scene.updateMatrixWorld(true);
    const mid = this._worldPos(this.femurProbeNodes.midAnt);
    const endPos = new THREE.Vector3(mid.x - 4.4, mid.y + 0.35, mid.z + 2.4);
    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget: mid,
      progress: 0,
      duration: 0.45,
    };
  }

  updatePose(bio, poseExtra = { bodyLeanDeg: 0, verticalLift: 0 }) {
    this.state.bio = bio;
    this.state.poseExtra = poseExtra;
    const { hipFlexDeg, kneeFlexDeg, pelvicTiltDeg } = bio.pose;
    const bodyLeanDeg = poseExtra.bodyLeanDeg || 0;
    const leftHipDeg = poseExtra.leftHipFlexDeg ?? hipFlexDeg;
    const leftKneeDeg = poseExtra.leftKneeFlexDeg ?? kneeFlexDeg;

    // Closed-chain trunk/limb orientation & vertical jump lift
    this.limbPoseRoot.rotation.x = bodyLeanDeg * DEG2RAD;
    this.limbPoseRoot.position.set(0, poseExtra.verticalLift || 0, poseExtra.offsetZ || 0);

    // 1. Pelvis sagittal tilt (+ = Anterior Tilt, drops AIIS)
    this.pelvisGroup.rotation.x = pelvicTiltDeg * DEG2RAD;

    // 2. Femur hip flexion (- = swings distal femur anteriorly +Z)
    this.femurGroup.rotation.x = -hipFlexDeg * DEG2RAD;

    // 3. Tibia knee flexion (+ = swings distal tibia posteriorly -Z)
    this.tibiaGroup.rotation.x = kneeFlexDeg * DEG2RAD;

    // Mirror / configure simplified contralateral left limb silhouette & foot orientations
    const rp = this.rehabPosture;
    if (rp) {
      rp.leftHipGroup.rotation.x = -leftHipDeg * DEG2RAD;
      rp.leftShinGroup.rotation.x = leftKneeDeg * DEG2RAD;

      if (poseExtra.kneelingFeet) {
        rp.leftFootPivot.rotation.x = Math.PI / 2 - 0.16;
        rp.rightFootPivot.rotation.x = Math.PI / 2 - 0.16;
      } else if (poseExtra.pinLeftFootToFloor) {
        const worldLeftShinPitchDeg = bodyLeanDeg - leftHipDeg + leftKneeDeg;
        rp.leftFootPivot.rotation.x = -worldLeftShinPitchDeg * DEG2RAD;
        rp.rightFootPivot.rotation.x = 0;
      } else {
        rp.leftFootPivot.rotation.x = 0;
        rp.rightFootPivot.rotation.x = 0;
      }

      if (poseExtra.propMode === 'bench') {
        rp.backrestPivot.rotation.x = (poseExtra.backrestLeanDeg ?? bodyLeanDeg) * DEG2RAD;
      }
    }

    // 4. Patellofemoral trochlear glide & tilt (constant patellar tendon length)
    const patPose = solvePatellarTrochlearPose(kneeFlexDeg);
    this.patellaGroup.position.copy(patPose.pos);
    this.patellaGroup.rotation.x = patPose.rotX;

    // Closed-chain floor/mat pinning (kneeling Reverse Nordic or planted left foot)
    if (poseExtra.pinKneeToGround) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const kneeWorld = this.tibiaGroup.getWorldPosition(new THREE.Vector3());
      const targetY = poseExtra.groundKneeY ?? -4.25;
      const targetZ = poseExtra.groundKneeZ ?? 0.02;
      this.limbPoseRoot.position.y += targetY - kneeWorld.y;
      this.limbPoseRoot.position.z += targetZ - kneeWorld.z;
    } else if (poseExtra.pinLeftFootToFloor && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const soleWorld = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
      this.limbPoseRoot.position.y += (poseExtra.floorY ?? -8.0) - soleWorld.y;
    }

    this.scene.updateMatrixWorld(true);

    // Sync contextual prop visibility & dynamic ankle resistance band placement
    if (rp && this.state.rehabPostureVisible) {
      this.setRehabPostureVisible(true);
      const mode = poseExtra.propMode || 'mat';
      if (mode === 'standingBandRear' || mode === 'standingBandFloor') {
        const startPt =
          mode === 'standingBandRear'
            ? new THREE.Vector3(-0.02, -7.25, -3.65)
            : new THREE.Vector3(-0.02, -7.94, -0.35);
        const endPt = this._worldPos(rp.rightAnkleProbe);
        const diff = endPt.clone().sub(startPt);
        const len = Math.max(0.05, diff.length());
        rp.bandAnchorMarker.position.copy(startPt);
        rp.bandMesh.position.copy(startPt).addScaledVector(diff, 0.5);
        rp.bandMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
        rp.bandMesh.scale.set(1, len, 1);
      }
    }

    this._syncRFRig();
  }

  _syncRFRig() {
    const femurWorldQuat = this.femurGroup.getWorldQuaternion(new THREE.Quaternion());
    const worldAnchors = {
      aiisWorld: this._worldPos(this.pelvisProbeNodes.aiis),
      acetabBackWorld: this._worldPos(this.pelvisProbeNodes.acetabBack),
      acetabMidWorld: this._worldPos(this.pelvisProbeNodes.acetabMid),
      acetabAntWorld: this._worldPos(this.pelvisProbeNodes.acetabAnt),
      iliopsoasOrigWorld: this._worldPos(this.pelvisProbeNodes.iliopsoasOrig),
      ischialWorld: this._worldPos(this.pelvisProbeNodes.ischial),
      patellaSupWorld: this._worldPos(this.patellaProbes.sup),
      patellaAntWorld: this._worldPos(this.patellaProbes.ant),
      patellaApexWorld: this._worldPos(this.patellaProbes.apex),
      tibialTuberosityWorld: this._worldPos(this.tibiaProbes.tuberosity),
      pesAnserinusWorld: this._worldPos(this.tibiaProbes.pesAnserinus),
      trochleaPulleyWorld: this._worldPos(this.femurProbeNodes.trochleaPulley),
      femurProximalAntWorld: this._worldPos(this.femurProbeNodes.proxAnt),
      femurMidAntWorld: this._worldPos(this.femurProbeNodes.midAnt),
      femurDistalAntWorld: this._worldPos(this.femurProbeNodes.distAnt),
      femurLateralWorld: {
        top: this._worldPos(this.femurProbeNodes.latTop),
        mid: this._worldPos(this.femurProbeNodes.latMid),
      },
      femurMedialWorld: {
        top: this._worldPos(this.femurProbeNodes.medTop),
        mid: this._worldPos(this.femurProbeNodes.medMid),
      },
      lesserTrochWorld: this._worldPos(this.femurProbeNodes.lesserTroch),
      pouchPosWorld: this._worldPos(this.femurProbeNodes.pouchAnchor),
      pouchQuatWorld: femurWorldQuat,
      thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(femurWorldQuat),
      thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(femurWorldQuat),
    };

    const syn = this.state.bio.synergists;
    updateRectusFemorisSystem(this.rfSystem, worldAnchors, {
      mtuDeltaPct: this.state.bio.lengthTrend.mtuDeltaPct,
      kneeFlexDeg: this.state.bio.pose.kneeFlexDeg,
      activeInjuryId: this.state.activeInjuryId,
      injuryGrade: this.state.injuryGrade,
      aclActive: this.state.aclActive,
      aclProgress: this.state.aclProgress,
      aclLayerSpread: this.state.aclLayerSpread,
      axialLevel: this.state.axialLevel,
      energyDirection: this.state.bio.energyTransfer.direction,
      energyIntensity: this.state.bio.energyTransfer.intensity,
      movementDangerIntensity: this.state.movementDangerIntensity,
      movementVulnerableZone: this.state.movementVulnerableZone,
      animTimeSec: this.animTimeSec,
      synergistDemands: {
        iliopsoas: syn.iliopsoas.demand,
        vasti: syn.vasti.demand,
        hamstrings: syn.hamstrings.demand,
      },
      outerFibersVisible: this.state.outerFibers,
      innerFibersVisible: this.state.innerFibers,
    });
  }

  _worldPos(obj) {
    return obj.getWorldPosition(new THREE.Vector3());
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(240, parent.clientWidth);
    const h = Math.max(220, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _startLoop() {
    const tick = () => {
      if (this.disposed) return;
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      this.animTimeSec += dt;

      if (this.cameraAnim) {
        this.cameraAnim.progress += dt / this.cameraAnim.duration;
        const t = Math.min(1, this.cameraAnim.progress);
        const ease = 1 - Math.pow(1 - t, 3);
        this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, ease);
        this.controls.target.lerpVectors(this.cameraAnim.startTarget, this.cameraAnim.endTarget, ease);
        if (t >= 1) this.cameraAnim = null;
      }

      if (
        this.state.layers.energyFlow ||
        this.state.activeInjuryId ||
        this.state.aclActive ||
        this.state.movementDangerIntensity > 0
      ) {
        this._syncRFRig();
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    this.controls.dispose();
    this.renderer.dispose();
  }
}
