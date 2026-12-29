/**
 * core/viewerShell.js
 * Shared Three.js WebGL interactive viewer engine for the Lower Limb Muscle Injury Lab.
 * Hosts the shared right lower-limb skeleton & posture props, and mounts pluggable
 * muscle-group rig plugins (Rectus Femoris, Hamstring, future Calf/Adductor modules).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEG2RAD } from './math.js';
import { createMaterials } from './materials.js';
import {
  buildFemur,
  buildFootAndCalcaneus,
  buildPatella,
  buildPelvis,
  buildTibiaAndFibula,
  buildWholeBodyPostureLayer,
  solvePatellarTrochlearPose,
} from './skeleton.js';

export class LowerLimbViewer {
  constructor(canvas, { onSelectAnatomy } = {}) {
    this.canvas = canvas;
    this.onSelectAnatomy = onSelectAnatomy || (() => {});

    this.state = {
      pose: { hipFlexDeg: 0, kneeFlexDeg: 5, pelvicTiltDeg: 0 },
      poseExtra: { bodyLeanDeg: 0, verticalLift: 0 },
      boneOpacity: 0.85,
      interactionMode: 'orbit',
      currentCameraPreset: 'obliqueFront',
      selectedStructureId: null,
      rehabPostureVisible: false,
      injuryVizMode: 'anatomy',
      showInjuryCallout: true,
      layers: { bones: true },
      moduleState: {},
    };

    this.injuryCalloutSpec = null;

    this.plugins = new Map();
    this.builtRigs = new Map();
    this.activePlugin = null;
    this.activeRig = null;
    this.cameraPresets = {};
    this.visualPresets = {};

    this.structureRegistry = {};
    this.userHiddenIds = new Set();
    this.cameraAnim = null;
    this.clock = new THREE.Clock();
    this.animTimeSec = 0;
    this.disposed = false;

    this._initRenderer();
    this._initLighting();
    this._initControls();
    this._initSharedSkeleton();
    this._initInteraction();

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
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.08);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.50);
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

    // Stronger posterior-rim light so both anterior RF & posterior Hamstring models sculpt crisply
    const rim = new THREE.DirectionalLight(0xbae6fd, 0.92);
    rim.position.set(-1.5, 1.8, -7.2);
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
    this.controls.maxDistance = 26.0;
    this.controls.maxPolarAngle = Math.PI * 0.94;
    this.controls.minPolarAngle = 0.10;
    this.controls.target.set(-0.08, -2.05, 0.15);
    this.setInteractionMode('orbit');
  }

  _initSharedSkeleton() {
    this.limbPoseRoot = new THREE.Group();
    this.scene.add(this.limbPoseRoot);

    this.pelvisBuilt = buildPelvis(this.materials);
    this.femurBuilt = buildFemur(this.materials);
    this.patellaBuilt = buildPatella(this.materials);
    this.tibiaBuilt = buildTibiaAndFibula(this.materials);

    this.pelvisGroup = this.pelvisBuilt.group;
    this.femurGroup = this.femurBuilt.group;
    this.femurGroup.rotation.order = 'XZY';
    this.patellaGroup = this.patellaBuilt.group;
    this.tibiaGroup = this.tibiaBuilt.group;

    this.limbPoseRoot.add(this.pelvisGroup);
    this.limbPoseRoot.add(this.femurGroup);
    this.femurGroup.add(this.patellaGroup);
    this.tibiaGroup.position.copy(this.femurBuilt.anchors.kneeCenter);
    this.femurGroup.add(this.tibiaGroup);

    // Optional articulated foot/calcaneus skeleton (shown only when activePlugin.showAnkleSkeleton === true)
    this.footBuilt = buildFootAndCalcaneus(this.materials);
    this.ankleGroup = this.footBuilt.group;
    this.toesGroup = this.footBuilt.toesGroup;
    this.ankleGroup.position.set(0.02, -3.68, -0.02);
    this.ankleGroup.visible = false;
    this.tibiaGroup.add(this.ankleGroup);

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
      // Posterior femoral probes for Hamstrings (BFsh linea aspera, posterior guides, popliteal fossa)
      greaterTrochPost: this._makeProbe(this.femurGroup, -0.54, -0.35, -0.22),
      proxPost: this._makeProbe(this.femurGroup, -0.20, -1.05, -0.24),
      midPost: this._makeProbe(this.femurGroup, -0.18, -2.35, -0.24),
      distPost: this._makeProbe(this.femurGroup, -0.15, -3.55, -0.26),
      bfshTop: this._makeProbe(this.femurGroup, -0.40, -1.52, -0.10),
      bfshMid: this._makeProbe(this.femurGroup, -0.34, -2.38, -0.09),
      bfshLow: this._makeProbe(this.femurGroup, -0.31, -3.22, -0.14),
      poplitealCenter: this._makeProbe(this.femurGroup, -0.12, -4.05, -0.28),
      medCondylePost: this._makeProbe(this.femurGroup, 0.12, -4.05, -0.25),
      latCondylePost: this._makeProbe(this.femurGroup, -0.36, -4.05, -0.24),
      // Posterior femoral condyle origins for Gastrocnemius MG / LG
      medFemCondylePost: this._makeProbe(this.femurGroup, 0.15, -3.92, -0.28),
      latFemCondylePost: this._makeProbe(this.femurGroup, -0.34, -3.92, -0.28),
      // Medial thigh / Adductor insertions directly on posterior-medial femur cortex (linea aspera & adductor tubercle)
      pectinealFemur: this._makeProbe(this.femurGroup, -0.33, -0.92, -0.06),
      lineaAsperaProx: this._makeProbe(this.femurGroup, -0.32, -1.42, -0.05),
      lineaAsperaAlTop: this._makeProbe(this.femurGroup, -0.29, -1.82, -0.02),
      lineaAsperaMid: this._makeProbe(this.femurGroup, -0.24, -2.38, -0.02),
      lineaAsperaAlBot: this._makeProbe(this.femurGroup, -0.20, -2.92, -0.03),
      lineaAsperaDist: this._makeProbe(this.femurGroup, -0.17, -3.35, -0.05),
      adductorTubercle: this._makeProbe(this.femurGroup, 0.11, -3.96, -0.03),
      gracilisKneeGuide: this._makeProbe(this.femurGroup, 0.28, -4.16, -0.14),
    };

    this.pelvisProbeNodes = {
      aiis: this._makeProbe(this.pelvisGroup, 0.06, 0.42, 0.51),
      acetabBack: this._makeProbe(this.pelvisGroup, -0.18, 0.25, -0.16),
      acetabMid: this._makeProbe(this.pelvisGroup, -0.20, 0.30, 0.06),
      acetabAnt: this._makeProbe(this.pelvisGroup, -0.08, 0.24, 0.24),
      iliopsoasOrig: this._makeProbe(this.pelvisGroup, 0.42, 0.92, -0.02),
      ischial: this._makeProbe(this.pelvisGroup, 0.45, -0.62, -0.24),
      // Posterior hamstring dual-facet & sciatic notch probes
      ischialConjoint: this._makeProbe(this.pelvisGroup, 0.47, -0.68, -0.32),
      ischialSTMedial: this._makeProbe(this.pelvisGroup, 0.52, -0.67, -0.30),
      ischialSM: this._makeProbe(this.pelvisGroup, 0.32, -0.53, -0.27),
      sciaticNotch: this._makeProbe(this.pelvisGroup, -0.08, -0.20, -0.44),
      gluteMaxOrig: this._makeProbe(this.pelvisGroup, 0.18, 0.82, -0.56),
      adductorOrig: this._makeProbe(this.pelvisGroup, 0.62, -0.52, -0.06),
      // Anterior pubic / PLAC / inguinal landmarks directly on pelvic bone surface
      pubicSymCenter: this._makeProbe(this.pelvisGroup, 1.02, -0.18, 0.39),
      pubicCrestAnt: this._makeProbe(this.pelvisGroup, 0.86, -0.15, 0.42),
      pubicTubercle: this._makeProbe(this.pelvisGroup, 0.76, -0.06, 0.43),
      asisNode: this._makeProbe(this.pelvisGroup, -0.06, 1.22, 0.54),
      pectinealLine: this._makeProbe(this.pelvisGroup, 0.52, -0.02, 0.33),
      pubicInfRamus: this._makeProbe(this.pelvisGroup, 0.84, -0.42, 0.18),
      ischialRamusAdductor: this._makeProbe(this.pelvisGroup, 0.56, -0.56, -0.12),
      ischialTubAdductor: this._makeProbe(this.pelvisGroup, 0.45, -0.62, -0.22),
      iliopectinealEminence: this._makeProbe(this.pelvisGroup, 0.26, 0.06, 0.25),
      rectusAbdTop: this._makeProbe(this.pelvisGroup, 0.86, 1.38, 0.38),
    };

    this.patellaProbes = {
      sup: this._makeProbe(this.patellaGroup, 0, 0.21, 0.01),
      ant: this._makeProbe(this.patellaGroup, 0, 0.02, 0.12),
      apex: this._makeProbe(this.patellaGroup, 0, -0.26, 0.01),
    };

    this.tibiaProbes = {
      tuberosity: this._makeProbe(this.tibiaGroup, 0.01, -0.55, 0.29),
      pesAnserinus: this._makeProbe(this.tibiaGroup, 0.21, -0.58, 0.06),
      pesAnserinusST: this._makeProbe(this.tibiaGroup, 0.22, -0.66, 0.09),
      smDirect: this._makeProbe(this.tibiaGroup, 0.25, -0.26, -0.24),
      smAnterior: this._makeProbe(this.tibiaGroup, 0.32, -0.31, 0.02),
      smObliquePop: this._makeProbe(this.tibiaGroup, -0.04, -0.16, -0.27),
      fibulaHead: this._makeProbe(this.tibiaGroup, -0.36, -0.40, -0.13),
      fibulaApex: this._makeProbe(this.tibiaGroup, -0.38, -0.31, -0.16),
      gastrocDist: this._makeProbe(this.tibiaGroup, 0.02, -3.20, -0.24),
      // Soleus & posterior leg probes
      soleusFibHead: this._makeProbe(this.tibiaGroup, -0.34, -0.48, -0.20),
      soleusTibLine: this._makeProbe(this.tibiaGroup, 0.14, -0.72, -0.18),
      soleusMidPost: this._makeProbe(this.tibiaGroup, -0.08, -1.78, -0.22),
      soleusDistPost: this._makeProbe(this.tibiaGroup, -0.04, -2.85, -0.20),
      ankleJointCenter: this._makeProbe(this.tibiaGroup, 0.02, -3.68, -0.02),
      suralProx: this._makeProbe(this.tibiaGroup, -0.10, -0.35, -0.52),
      suralDist: this._makeProbe(this.tibiaGroup, -0.34, -3.35, -0.28),
    };

    this.ankleProbes = {
      calcanealTubPost: this._makeProbe(this.ankleGroup, 0.0, -0.28, -0.54),
      calcanealTubMed: this._makeProbe(this.ankleGroup, 0.12, -0.26, -0.48),
      calcanealTubLat: this._makeProbe(this.ankleGroup, -0.10, -0.29, -0.52),
      forefootPlantar: this._makeProbe(this.ankleGroup, 0.02, -0.455, 0.78),
      forefootBall: this._makeProbe(this.ankleGroup, 0.02, -0.455, 0.56),
      forefootToeTip: this._makeProbe(this.toesGroup || this.ankleGroup, 0.0, -0.055, 0.46),
    };

    this.rehabPosture = buildWholeBodyPostureLayer(this.materials);
    this.pelvisGroup.add(this.rehabPosture.upperBodyGroup);
    this.limbPoseRoot.add(this.rehabPosture.leftHipGroup);
    this.tibiaGroup.add(this.rehabPosture.rightFootGroup);
    this.tibiaGroup.add(this.rehabPosture.shinRollerMesh);
    this.scene.add(this.rehabPosture.matGroup);
    this.scene.add(this.rehabPosture.standingFloorGroup);
    this.scene.add(this.rehabPosture.benchGroup);
    this.scene.add(this.rehabPosture.seatedCalfBench);
    this.scene.add(this.rehabPosture.supineMatGroup);
    this.scene.add(this.rehabPosture.romanChairGroup);
    this.scene.add(this.rehabPosture.bandMesh);
    this.scene.add(this.rehabPosture.bandAnchorMarker);
    this.scene.add(this.rehabPosture.squeezeBallMesh);
    this.scene.add(this.rehabPosture.sideMatGroup);
    this.scene.add(this.rehabPosture.copenhagenBenchGroup);
    this.setRehabPostureVisible(false);
  }

  _makeProbe(parent, x, y, z) {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }

  mountRigPlugin(plugin) {
    if (this.activeRig) {
      this.activeRig.root.visible = false;
    }
    this.plugins.set(plugin.id, plugin);
    this.activePlugin = plugin;

    let rig = this.builtRigs.get(plugin.id);
    if (!rig) {
      rig = plugin.build(this.materials);
      this.builtRigs.set(plugin.id, rig);
      this.scene.add(rig.root);
    }
    this.activeRig = rig;
    rig.root.visible = true;

    this.cameraPresets = plugin.cameraPresets || {};
    this.visualPresets = plugin.visualPresets || {};
    this.state.selectedStructureId = null;
    this.injuryCalloutSpec = null;
    this._syncMriStageClass();
    this.userHiddenIds.clear();
    this.state.layers = { bones: true, ...(plugin.defaultLayers || {}) };
    this.state.moduleState = { ...(plugin.defaultModuleState || {}) };
    if (this.ankleGroup) this.ankleGroup.visible = Boolean(plugin.showAnkleSkeleton);

    this._rebuildStructureRegistry();
    this.setRehabPostureVisible(false);
    const firstVisual = plugin.defaultVisualPreset || Object.keys(this.visualPresets)[0];
    if (firstVisual) this.applyVisualPreset(firstVisual);
    const firstCam = plugin.defaultCameraPreset || Object.keys(this.cameraPresets)[0];
    if (firstCam) this.setCameraPreset(firstCam, true);
    this.syncActiveRig();
  }

  _rebuildStructureRegistry() {
    this.structureRegistry = {};
    const reg = (id, meshes, materials, baseEmissive = []) => {
      const matList = (materials || []).filter(Boolean);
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

    // Shared skeletal landmarks
    reg('pelvis', this.pelvisBuilt.parts.pelvis.meshes, this.pelvisBuilt.parts.pelvis.materials);
    reg('aiis', this.pelvisBuilt.parts.aiis.meshes, this.pelvisBuilt.parts.aiis.materials);
    reg('acetabularRim', this.pelvisBuilt.parts.acetabularRim.meshes, this.pelvisBuilt.parts.acetabularRim.materials);
    reg('ischialTuberosity', this.pelvisBuilt.parts.ischialTuberosity.meshes, this.pelvisBuilt.parts.ischialTuberosity.materials);
    reg('sacrotuberousLig', this.pelvisBuilt.parts.sacrotuberousLig.meshes, this.pelvisBuilt.parts.sacrotuberousLig.materials);
    reg('pubicSymphysis', this.pelvisBuilt.parts.pubicSymphysis.meshes, this.pelvisBuilt.parts.pubicSymphysis.materials);
    reg('femur', [this.femurGroup], [this.femurBuilt.material, ...this.femurBuilt.extraMaterials]);
    reg('patella', [this.patellaGroup], [this.patellaBuilt.material]);
    reg('tibia', this.tibiaBuilt.parts.tibia.meshes, this.tibiaBuilt.parts.tibia.materials);
    reg('fibularHead', this.tibiaBuilt.parts.fibularHead.meshes, this.tibiaBuilt.parts.fibularHead.materials);
    if (this.activePlugin?.showAnkleSkeleton && this.footBuilt) {
      reg('calcaneus', this.footBuilt.parts.calcaneus.meshes, this.footBuilt.parts.calcaneus.materials);
      reg('footSkeleton', this.footBuilt.parts.footSkeleton.meshes, this.footBuilt.parts.footSkeleton.materials);
    }

    if (this.activePlugin?.registerStructures) {
      this.activePlugin.registerStructures(this.activeRig, reg);
    }
  }

  getBoneIds() {
    const base = ['pelvis', 'aiis', 'acetabularRim', 'ischialTuberosity', 'sacrotuberousLig', 'pubicSymphysis', 'femur', 'patella', 'tibia', 'fibularHead'];
    if (this.activePlugin?.showAnkleSkeleton) base.push('calcaneus', 'footSkeleton');
    return base;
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
    const fallback = this.activePlugin?.defaultCameraPreset || Object.keys(this.cameraPresets)[0];
    this.setCameraPreset(this.state.currentCameraPreset || fallback, false);
  }

  focusOnProbe(probeKey = 'midAnt', offsetVec = new THREE.Vector3(-4.4, 0.35, 2.4)) {
    this.scene.updateMatrixWorld(true);
    const node = this.femurProbeNodes[probeKey] || this.pelvisProbeNodes[probeKey] || this.tibiaProbes[probeKey];
    if (!node) return;
    const mid = this._worldPos(node);
    const endPos = mid.clone().add(offsetVec);
    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget: mid,
      progress: 0,
      duration: 0.45,
    };
  }

  setCameraPreset(presetName, instant = false) {
    const p = this.cameraPresets[presetName] || Object.values(this.cameraPresets)[0];
    if (!p) return;
    this.state.currentCameraPreset = presetName;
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
    const preset = this.visualPresets[presetKey];
    if (!preset) return;
    this.userHiddenIds.clear();
    this.setBoneOpacity(preset.boneOpacity ?? 0.85);
    if (this.activePlugin?.applyVisualPresetExtras) {
      this.activePlugin.applyVisualPresetExtras(this, preset);
    }
    for (const [k, v] of Object.entries(preset.layers || {})) {
      this.setLayerVisibility(k, v);
    }
  }

  setLayerVisibility(key, visible) {
    const vis = Boolean(visible);
    this.state.layers[key] = vis;
    if (key === 'bones') {
      this.getBoneIds().forEach((id) => this.setStructureVisible(id, vis, false));
      return;
    }
    if (this.activePlugin?.setLayerVisibility) {
      const handled = this.activePlugin.setLayerVisibility(this, key, vis);
      if (handled) return;
    }
    if (this.structureRegistry[key]) {
      this.setStructureVisible(key, vis, false);
    } else if (this.activeRig?.layers?.[key]) {
      this.activeRig.layers[key].visible = vis;
    }
  }

  setBoneOpacity(val) {
    const op = Math.max(0.12, Math.min(1.0, Number(val)));
    this.state.boneOpacity = op;
    this.getBoneIds().forEach((id) => {
      const entry = this.structureRegistry[id];
      if (!entry) return;
      entry.opacity = op;
      entry.materials.forEach((m) => {
        if (m === this.pelvisBuilt?.parts?.pelvis?.materials?.[1]) return;
        m.opacity = op;
        m.transparent = op < 0.99;
        if ('depthWrite' in m) m.depthWrite = op >= 0.85;
      });
    });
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
      this.femurGroup.children.forEach((ch) => {
        if (ch !== this.patellaGroup && ch !== this.tibiaGroup) ch.visible = entry.visible;
      });
    } else if (id === 'tibia') {
      this.tibiaBuilt.parts.tibia.meshes.forEach((m) => {
        m.visible = entry.visible;
      });
    } else {
      entry.meshes.forEach((m) => {
        m.visible = entry.visible;
      });
    }
    if (this.activePlugin?.onStructureVisibilityChanged) {
      this.activePlugin.onStructureVisibilityChanged(this, id, entry.visible);
    }
    if (this.state.layers[id] !== undefined) {
      this.state.layers[id] = entry.visible;
    }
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

  restoreAllStructures(presetKey) {
    this.userHiddenIds.clear();
    Object.keys(this.structureRegistry).forEach((k) => {
      this.setStructureOpacity(k, 1.0, false);
      this.setStructureVisible(k, true, false);
    });
    const pk = presetKey || this.activePlugin?.defaultVisualPreset;
    if (pk) this.applyVisualPreset(pk);
  }

  setSelectedStructure(id) {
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

  setModuleState(patch) {
    Object.assign(this.state.moduleState, patch);
    this._syncMriStageClass();
  }

  setInjuryVizMode(mode) {
    this.state.injuryVizMode = mode === 'mri' ? 'mri' : 'anatomy';
    this._syncMriStageClass();
    this.syncActiveRig();
  }

  setShowInjuryCallout(enabled) {
    this.state.showInjuryCallout = Boolean(enabled);
    this._updateInjuryCalloutOverlay();
  }

  _syncMriStageClass() {
    if (typeof document === 'undefined') return;
    const stage = this.canvas?.parentElement;
    if (!stage) return;
    const hasInjury = Boolean(this.state.moduleState?.activeInjuryId);
    stage.classList.toggle('mri-stir-mode', hasInjury && this.state.injuryVizMode === 'mri');
  }

  setRehabPostureVisible(visible) {
    const show = Boolean(visible);
    this.state.rehabPostureVisible = show;
    const rp = this.rehabPosture;
    if (rp) {
      rp.upperBodyGroup.visible = show;
      rp.leftHipGroup.visible = show;
      rp.rightFootGroup.visible = show && !this.activePlugin?.showAnkleSkeleton;
      const mode = this.state.poseExtra?.propMode || 'mat';
      rp.matGroup.visible = show && (mode === 'mat' || mode === 'nordicMat');
      rp.nordicAnklePad.visible = show && mode === 'nordicMat';
      rp.benchGroup.visible = show && mode === 'bench';
      rp.seatedCalfBench.visible = show && mode === 'seatedCalfBench';
      rp.shinRollerMesh.visible = show && mode === 'bench';
      const isStand =
        mode === 'floor' ||
        mode === 'calfStepFloor' ||
        mode === 'splitFloor' ||
        mode === 'gliderFloor' ||
        mode === 'adductorFloor' ||
        mode === 'standingBandRear' ||
        mode === 'standingBandFloor' ||
        mode === 'standingBandLateral';
      rp.standingFloorGroup.visible = show && isStand;
      rp.calfStepBox.visible = show && mode === 'calfStepFloor';
      rp.splitSupportProp.visible = show && mode === 'splitFloor';
      rp.gliderDiscMesh.visible = show && (mode === 'gliderFloor' || mode === 'adductorFloor');
      const isSupine =
        mode === 'supineMat' ||
        mode === 'bridgeMat' ||
        mode === 'sliderMat' ||
        mode === 'hipThrustBench' ||
        mode === 'plankMat' ||
        mode === 'squeezeMat';
      rp.supineMatGroup.visible = show && isSupine;
      rp.squeezeBallMesh.visible = show && mode === 'squeezeMat';
      rp.sideMatGroup.visible = show && (mode === 'sideLyingMat' || mode === 'copenhagenBench');
      rp.copenhagenBenchGroup.visible = show && mode === 'copenhagenBench';
      rp.bridgeBoxMesh.visible = show && mode === 'bridgeMat';
      rp.supineSliderDisc.visible = show && mode === 'sliderMat';
      rp.hipThrustBench.visible = show && mode === 'hipThrustBench';
      rp.plankForearmPad.visible = show && mode === 'plankMat';
      rp.romanChairGroup.visible = show && mode === 'romanChair45';
      const hasBand = mode === 'standingBandRear' || mode === 'standingBandFloor' || mode === 'standingBandLateral';
      rp.bandMesh.visible = show && hasBand;
      rp.bandAnchorMarker.visible = show && hasBand;
    }
    if (this.floorRing) {
      this.floorRing.visible = !show;
    }
  }

  updatePose(pose, poseExtra = { bodyLeanDeg: 0, verticalLift: 0 }, moduleStatePatch = null) {
    this.state.pose = pose || this.state.pose;
    this.state.poseExtra = poseExtra || { bodyLeanDeg: 0, verticalLift: 0 };
    if (moduleStatePatch) Object.assign(this.state.moduleState, moduleStatePatch);

    const { hipFlexDeg = 0, kneeFlexDeg = 5, pelvicTiltDeg = 0, hipAbdDeg = 0, hipExtRotDeg = 0 } = this.state.pose;
    const bodyLeanDeg = this.state.poseExtra.bodyLeanDeg || 0;
    const leftHipDeg = this.state.poseExtra.leftHipFlexDeg ?? hipFlexDeg;
    const leftKneeDeg = this.state.poseExtra.leftKneeFlexDeg ?? kneeFlexDeg;
    const leftHipAbdDeg = this.state.poseExtra.leftHipAbdDeg ?? hipAbdDeg;

    this.limbPoseRoot.rotation.order = 'ZYX';
    this.limbPoseRoot.rotation.x = bodyLeanDeg * DEG2RAD;
    this.limbPoseRoot.rotation.z = (this.state.poseExtra.bodyRollDeg || 0) * DEG2RAD;
    this.limbPoseRoot.position.set(0, this.state.poseExtra.verticalLift || 0, this.state.poseExtra.offsetZ || 0);

    this.pelvisGroup.rotation.x = pelvicTiltDeg * DEG2RAD;
    this.femurGroup.rotation.x = -hipFlexDeg * DEG2RAD;
    this.femurGroup.rotation.z = -(hipAbdDeg || 0) * DEG2RAD;
    this.femurGroup.rotation.y = -(hipExtRotDeg || 0) * DEG2RAD;
    this.tibiaGroup.rotation.x = kneeFlexDeg * DEG2RAD;
    if (this.ankleGroup) {
      // Positive ankleDeg = Dorsiflexion (toes UP, calcaneus DOWN -> calf stretch)
      this.ankleGroup.rotation.x = -(this.state.pose.ankleDeg || 0) * DEG2RAD;
    }
    if (this.toesGroup) {
      if (this.state.poseExtra.pinForefootToStep || this.state.poseExtra.pinSeatedCalf) {
        const footWorldPitchRad =
          (bodyLeanDeg - hipFlexDeg + kneeFlexDeg - (this.state.pose.ankleDeg || 0)) * DEG2RAD;
        // Counter-rotate toes at the MTP hinge so forefoot stays FLAT on the stationary step/block during plantarflexion!
        this.toesGroup.rotation.x =
          footWorldPitchRad > 0 ? Math.max(-0.92, -footWorldPitchRad) : Math.min(0.18, -footWorldPitchRad * 0.25);
      } else {
        this.toesGroup.rotation.x = 0;
      }
    }

    const rp = this.rehabPosture;
    if (rp) {
      rp.leftHipGroup.rotation.order = 'XZY';
      rp.leftHipGroup.rotation.x = -leftHipDeg * DEG2RAD;
      rp.leftHipGroup.rotation.z = (leftHipAbdDeg || 0) * DEG2RAD;
      rp.leftHipGroup.rotation.y = (this.state.poseExtra.leftHipExtRotDeg ?? 0) * DEG2RAD;
      rp.leftShinGroup.rotation.x = leftKneeDeg * DEG2RAD;

      if (this.state.poseExtra.kneelingFeet) {
        rp.leftFootPivot.rotation.x = Math.PI / 2 - 0.16;
        rp.rightFootPivot.rotation.x = Math.PI / 2 - 0.16;
      } else if (this.state.poseExtra.pinRightFootToFloor) {
        const rightShinPitch = bodyLeanDeg - hipFlexDeg + kneeFlexDeg;
        rp.rightFootPivot.rotation.x = -rightShinPitch * DEG2RAD;
        const leftShinPitch = bodyLeanDeg - leftHipDeg + leftKneeDeg;
        rp.leftFootPivot.rotation.x = -leftShinPitch * DEG2RAD;
      } else if (this.state.poseExtra.pinLeftFootToFloor) {
        const worldLeftShinPitchDeg = bodyLeanDeg - leftHipDeg + leftKneeDeg;
        rp.leftFootPivot.rotation.x = -worldLeftShinPitchDeg * DEG2RAD;
        rp.rightFootPivot.rotation.x = 0;
      } else if (this.state.poseExtra.pinHeelOnBridgeBox) {
        rp.rightFootPivot.rotation.x = -0.35;
        rp.leftFootPivot.rotation.x = -0.35;
      } else {
        rp.leftFootPivot.rotation.x = 0;
        rp.rightFootPivot.rotation.x = 0;
      }

      if (this.state.poseExtra.propMode === 'bench') {
        rp.backrestPivot.rotation.x = (this.state.poseExtra.backrestLeanDeg ?? bodyLeanDeg) * DEG2RAD;
      }
      if (this.state.poseExtra.propMode === 'gliderFloor') {
        this.limbPoseRoot.updateMatrixWorld(true);
        const lFootW = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
        rp.gliderDiscMesh.position.set(2.04, -7.97, lFootW.z);
      }
    }

    // Constant-length patellar trochlear kinematics
    const patPose = solvePatellarTrochlearPose(kneeFlexDeg);
    this.patellaGroup.position.copy(patPose.pos);
    this.patellaGroup.rotation.x = patPose.rotX;

    // Closed-chain world pinning & Two-Point Supine Contact Solver
    if (this.state.poseExtra.supineContact && rp) {
      const sc = this.state.poseExtra.supineContact;
      this.limbPoseRoot.rotation.x = 0;
      this.limbPoseRoot.position.set(0, 0, 0);
      if (!sc.flatFeet) {
        rp.rightFootPivot.rotation.x = -0.22;
        rp.leftFootPivot.rotation.x = -0.22;
      } else {
        rp.rightFootPivot.rotation.x = 0;
        rp.leftFootPivot.rotation.x = 0;
      }
      this.limbPoseRoot.updateMatrixWorld(true);

      const Ps = rp.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
      const Ph = (sc.flatFeet ? rp.rightAnkleProbe : rp.rightHeelBackProbe).getWorldPosition(new THREE.Vector3());
      const targetHeelOrAnkleY = sc.flatFeet ? sc.heelY + 0.27 : sc.heelY;
      const vy = Ph.y - Ps.y;
      const vz = Ph.z - Ps.z;
      const L = Math.max(0.01, Math.hypot(vy, vz));
      const dY = Math.max(-0.92 * L, Math.min(0.92 * L, targetHeelOrAnkleY - sc.shoulderY));
      const alpha = Math.atan2(vy, vz);
      const sAsin = Math.asin(dY / L);
      const cand1 = alpha - sAsin;
      const cand2 = alpha - (Math.PI - sAsin);
      const score = (th) => {
        const vzRot = vy * Math.sin(th) + vz * Math.cos(th);
        return (vzRot > 0 ? 10 : -10) + (Math.sin(th) < 0 ? 5 : -5);
      };
      const theta = score(cand1) >= score(cand2) ? cand1 : cand2;
      this.limbPoseRoot.rotation.x = theta;

      if (sc.flatFeet) {
        const rShinWorld = theta - hipFlexDeg * DEG2RAD + kneeFlexDeg * DEG2RAD;
        const lShinWorld = theta - leftHipDeg * DEG2RAD + leftKneeDeg * DEG2RAD;
        rp.rightFootPivot.rotation.x = -rShinWorld;
        rp.leftFootPivot.rotation.x = -lShinWorld;
      }

      this.limbPoseRoot.updateMatrixWorld(true);
      const shoulderAfter = rp.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
      this.limbPoseRoot.position.y += sc.shoulderY - shoulderAfter.y;

      // Safety mat-clearance guard: keep posterior ischium / sciatic nerve strictly above supine mat top (y = -0.80)
      this.limbPoseRoot.updateMatrixWorld(true);
      const ischialProbe = this.pelvisProbeNodes.ischialConjoint;
      if (ischialProbe) {
        const ischialY = ischialProbe.getWorldPosition(new THREE.Vector3()).y;
        const minClearY = -0.66;
        if (ischialY < minClearY) {
          this.limbPoseRoot.position.y += minClearY - ischialY;
        }
      }
    } else if (this.state.poseExtra.pinKneeToGround) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const kneeWorld = this.tibiaGroup.getWorldPosition(new THREE.Vector3());
      const targetY = this.state.poseExtra.groundKneeY ?? -4.25;
      const targetZ = this.state.poseExtra.groundKneeZ ?? 0.02;
      this.limbPoseRoot.position.y += targetY - kneeWorld.y;
      this.limbPoseRoot.position.z += targetZ - kneeWorld.z;
    } else if (this.state.poseExtra.pinRightFootToFloor && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const soleWorld = rp.rightFootSoleProbe.getWorldPosition(new THREE.Vector3());
      this.limbPoseRoot.position.y += (this.state.poseExtra.floorY ?? -8.0) - soleWorld.y;
      if (this.state.poseExtra.pinRightFootZ !== undefined) {
        this.limbPoseRoot.position.z += this.state.poseExtra.pinRightFootZ - soleWorld.z;
      }
    } else if (this.state.poseExtra.pinLeftFootToFloor && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const soleWorld = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
      this.limbPoseRoot.position.y += (this.state.poseExtra.floorY ?? -8.0) - soleWorld.y;
    } else if (this.state.poseExtra.pinPelvisSupine) {
      this.limbPoseRoot.position.set(0, this.state.poseExtra.supinePelvisY ?? -0.05, 0.0);
    } else if (this.state.poseExtra.pinRomanChair45 && rp) {
      this.limbPoseRoot.position.set(0, 0.35, 0.0);
      rp.rightFootPivot.rotation.x = 0.22;
      rp.leftFootPivot.rotation.x = 0.22;
    } else if (this.state.poseExtra.pinPronePlank && rp) {
      rp.leftFootPivot.rotation.x = -0.35;
      rp.rightFootPivot.rotation.x = -0.20;
      this.limbPoseRoot.updateMatrixWorld(true);
      const lFootW = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
      this.limbPoseRoot.position.y += -0.76 - lFootW.y;
      this.limbPoseRoot.position.z += -4.8 - lFootW.z;
    } else if (this.state.poseExtra.pinForefootToStep && this.ankleProbes) {
      if (rp) {
        rp.leftFootPivot.rotation.x = -(this.state.pose.ankleDeg || 0) * DEG2RAD;
      }
      this.limbPoseRoot.updateMatrixWorld(true);
      const ballW = this.ankleProbes.forefootBall.getWorldPosition(new THREE.Vector3());
      const toeW = this.ankleProbes.forefootToeTip.getWorldPosition(new THREE.Vector3());
      const lowestFrontY = Math.min(ballW.y, toeW.y);
      this.limbPoseRoot.position.y += (this.state.poseExtra.stepTopY ?? -7.44) - lowestFrontY;
      this.limbPoseRoot.position.z += (this.state.poseExtra.stepEdgeZ ?? 0.68) - ballW.z;
    } else if (this.state.poseExtra.pinSeatedCalf && rp) {
      // Pelvis stays firmly seated; foot block stays IMMOVABLE vertically at y = -4.81 (top -4.57)!
      this.limbPoseRoot.position.set(0, 0.0, 0.0);
      rp.leftFootPivot.rotation.x = -(this.state.pose.ankleDeg || 0) * DEG2RAD;
      if (rp.seatedCalfStep) {
        rp.seatedCalfStep.position.set(1.02, -4.81, this.state.poseExtra.stationaryBlockZ ?? 4.92);
      }
      if (rp.seatedKneeLoadPad) {
        this.limbPoseRoot.updateMatrixWorld(true);
        const kneeW = this.tibiaGroup.getWorldPosition(new THREE.Vector3());
        rp.seatedKneeLoadPad.position.set(1.02, kneeW.y + 0.36, kneeW.z - 0.28);
      }
    } else if (this.state.poseExtra.pinHeelOnBridgeBox && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const heelWorld = rp.rightFootSoleProbe.getWorldPosition(new THREE.Vector3());
      const targetY = this.state.poseExtra.bridgeBoxTopY ?? 0.56;
      const targetZ = this.state.poseExtra.bridgeBoxZ ?? 6.25;
      this.limbPoseRoot.position.y += targetY - heelWorld.y;
      this.limbPoseRoot.position.z += targetZ - heelWorld.z;
    } else if (this.state.poseExtra.pinSideLyingMat && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const rTrochY = this.femurProbeNodes.greaterTrochPost.getWorldPosition(new THREE.Vector3()).y;
      const rShY = rp.rightLateralShoulderProbe.getWorldPosition(new THREE.Vector3()).y;
      const lFootY = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
      const rAnkY = rp.rightAnkleProbe.getWorldPosition(new THREE.Vector3()).y;
      const rSoleY = rp.rightFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
      const sideMatTopY = Math.min(-0.62, rTrochY - 0.14, rShY - 0.22, lFootY - 0.02, rAnkY - 0.10, rSoleY - 0.06);
      rp.sideMatGroup.position.set(1.2, sideMatTopY, 0.2);
    } else if (this.state.poseExtra.pinCopenhagenBench && rp) {
      this.limbPoseRoot.updateMatrixWorld(true);
      const supPt =
        kneeFlexDeg >= 45
          ? this.tibiaGroup.getWorldPosition(new THREE.Vector3())
          : this.tibiaGroup
              .getWorldPosition(new THREE.Vector3())
              .lerp(rp.rightAnkleProbe.getWorldPosition(new THREE.Vector3()), 0.85);
      this.limbPoseRoot.position.y += 0.0 - supPt.y;
      this.limbPoseRoot.updateMatrixWorld(true);
      const supPtAfter =
        kneeFlexDeg >= 45
          ? this.tibiaGroup.getWorldPosition(new THREE.Vector3())
          : this.tibiaGroup
              .getWorldPosition(new THREE.Vector3())
              .lerp(rp.rightAnkleProbe.getWorldPosition(new THREE.Vector3()), 0.85);
      const lShY = rp.leftLateralShoulderProbe.getWorldPosition(new THREE.Vector3()).y;
      const lAnkY = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
      const sideMatTopY = Math.min(-2.65, lShY - 0.18, lAnkY - 0.08);
      rp.sideMatGroup.position.set(-1.2, sideMatTopY, 0.0);
      const benchTopY = supPtAfter.y - 0.28;
      rp.copenhagenBenchGroup.position.set(supPtAfter.x, benchTopY, supPtAfter.z);
      const legSpan = Math.max(0.5, benchTopY - 0.24 - sideMatTopY);
      rp.copenhagenBenchLegs.scale.set(1, legSpan, 1);
    }

    this.scene.updateMatrixWorld(true);

    if (rp && this.state.rehabPostureVisible) {
      this.setRehabPostureVisible(true);
      const mode = this.state.poseExtra.propMode || 'mat';
      if (mode === 'standingBandRear' || mode === 'standingBandFloor' || mode === 'standingBandLateral') {
        const startPt =
          mode === 'standingBandRear'
            ? new THREE.Vector3(-0.02, -7.25, -3.65)
            : mode === 'standingBandLateral'
            ? new THREE.Vector3(-3.35, -7.35, -0.35)
            : new THREE.Vector3(-0.02, -7.94, -0.35);
        const endPt = this._worldPos(rp.rightAnkleProbe);
        const diff = endPt.clone().sub(startPt);
        const len = Math.max(0.05, diff.length());
        rp.bandAnchorMarker.position.copy(startPt);
        rp.bandMesh.position.copy(startPt).addScaledVector(diff, 0.5);
        rp.bandMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
        rp.bandMesh.scale.set(1, len, 1);
      }
      if (mode === 'gliderFloor') {
        const lFootW = rp.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
        rp.gliderDiscMesh.position.set(2.04, -7.97, lFootW.z);
      }
      if (mode === 'sliderMat') {
        const heelW = rp.rightHeelBackProbe.getWorldPosition(new THREE.Vector3());
        rp.supineSliderDisc.position.set(1.02, -0.775, heelW.z);
      }
      if (mode === 'bridgeMat') {
        const heelW = rp.rightHeelBackProbe.getWorldPosition(new THREE.Vector3());
        rp.bridgeBoxMesh.position.set(1.02, -0.13, heelW.z);
      }
      if (mode === 'hipThrustBench') {
        const shoulderW = rp.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
        rp.hipThrustBench.position.set(1.02, -0.125, shoulderW.z - 0.55);
      }
      if (mode === 'plankMat') {
        const shoulderW = rp.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
        rp.plankForearmPad.position.set(1.02, -0.73, shoulderW.z);
      }
      if (mode === 'squeezeMat') {
        const rKneeW = this.tibiaGroup.getWorldPosition(new THREE.Vector3());
        const lKneeW = rp.leftShinGroup.getWorldPosition(new THREE.Vector3());
        const kneeDist = rKneeW.distanceTo(lKneeW);
        rp.squeezeBallMesh.position.copy(rKneeW.clone().lerp(lKneeW, 0.5));
        rp.squeezeBallMesh.scale.setScalar(Math.max(0.30, Math.min(0.62, kneeDist * 0.42)));
      }
      if (mode === 'adductorFloor') {
        const rFootW = rp.rightFootSoleProbe.getWorldPosition(new THREE.Vector3());
        rp.gliderDiscMesh.position.set(rFootW.x, -7.97, rFootW.z);
      }
      if (mode === 'romanChair45') {
        const ankleW = rp.rightAnkleProbe.getWorldPosition(new THREE.Vector3());
        rp.romanFootGroup.position.set(1.02, ankleW.y - 0.12, ankleW.z - 0.08);
      }
    }

    this.syncActiveRig();
  }

  getWorldAnchors() {
    const femurWorldQuat = this.femurGroup.getWorldQuaternion(new THREE.Quaternion());
    const tibiaWorldQuat = this.tibiaGroup.getWorldQuaternion(new THREE.Quaternion());
    return {
      // Pelvis anterior & posterior
      aiisWorld: this._worldPos(this.pelvisProbeNodes.aiis),
      acetabBackWorld: this._worldPos(this.pelvisProbeNodes.acetabBack),
      acetabMidWorld: this._worldPos(this.pelvisProbeNodes.acetabMid),
      acetabAntWorld: this._worldPos(this.pelvisProbeNodes.acetabAnt),
      iliopsoasOrigWorld: this._worldPos(this.pelvisProbeNodes.iliopsoasOrig),
      ischialWorld: this._worldPos(this.pelvisProbeNodes.ischial),
      ischialConjointWorld: this._worldPos(this.pelvisProbeNodes.ischialConjoint),
      ischialSTMedialWorld: this._worldPos(this.pelvisProbeNodes.ischialSTMedial),
      ischialSMWorld: this._worldPos(this.pelvisProbeNodes.ischialSM),
      sciaticNotchWorld: this._worldPos(this.pelvisProbeNodes.sciaticNotch),
      gluteMaxOrigWorld: this._worldPos(this.pelvisProbeNodes.gluteMaxOrig),
      adductorOrigWorld: this._worldPos(this.pelvisProbeNodes.adductorOrig),
      // Patella
      patellaSupWorld: this._worldPos(this.patellaProbes.sup),
      patellaAntWorld: this._worldPos(this.patellaProbes.ant),
      patellaApexWorld: this._worldPos(this.patellaProbes.apex),
      // Tibia & Fibula
      tibialTuberosityWorld: this._worldPos(this.tibiaProbes.tuberosity),
      pesAnserinusWorld: this._worldPos(this.tibiaProbes.pesAnserinus),
      pesAnserinusSTWorld: this._worldPos(this.tibiaProbes.pesAnserinusST),
      smDirectWorld: this._worldPos(this.tibiaProbes.smDirect),
      smAnteriorWorld: this._worldPos(this.tibiaProbes.smAnterior),
      smObliquePopWorld: this._worldPos(this.tibiaProbes.smObliquePop),
      fibulaHeadWorld: this._worldPos(this.tibiaProbes.fibulaHead),
      fibulaHeadApexWorld: this._worldPos(this.tibiaProbes.fibulaApex),
      gastrocDistWorld: this._worldPos(this.tibiaProbes.gastrocDist),
      // Femur anterior & posterior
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
      greaterTrochPostWorld: this._worldPos(this.femurProbeNodes.greaterTrochPost),
      femurProxPostWorld: this._worldPos(this.femurProbeNodes.proxPost),
      femurMidPostWorld: this._worldPos(this.femurProbeNodes.midPost),
      femurDistPostWorld: this._worldPos(this.femurProbeNodes.distPost),
      bfshTopWorld: this._worldPos(this.femurProbeNodes.bfshTop),
      bfshMidWorld: this._worldPos(this.femurProbeNodes.bfshMid),
      bfshLowWorld: this._worldPos(this.femurProbeNodes.bfshLow),
      poplitealCenterWorld: this._worldPos(this.femurProbeNodes.poplitealCenter),
      medCondylePostWorld: this._worldPos(this.femurProbeNodes.medCondylePost),
      latCondylePostWorld: this._worldPos(this.femurProbeNodes.latCondylePost),
      pouchPosWorld: this._worldPos(this.femurProbeNodes.pouchAnchor),
      pouchQuatWorld: femurWorldQuat,
      thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(femurWorldQuat),
      thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(femurWorldQuat),
      // Calf / Ankle / Calcaneus anchors
      medFemCondylePostWorld: this._worldPos(this.femurProbeNodes.medFemCondylePost),
      latFemCondylePostWorld: this._worldPos(this.femurProbeNodes.latFemCondylePost),
      // Adductor / Groin / PLAC anchors
      pubicSymCenterWorld: this._worldPos(this.pelvisProbeNodes.pubicSymCenter),
      pubicCrestAntWorld: this._worldPos(this.pelvisProbeNodes.pubicCrestAnt),
      pubicTubercleWorld: this._worldPos(this.pelvisProbeNodes.pubicTubercle),
      asisWorld: this._worldPos(this.pelvisProbeNodes.asisNode),
      pectinealLineWorld: this._worldPos(this.pelvisProbeNodes.pectinealLine),
      pubicInfRamusWorld: this._worldPos(this.pelvisProbeNodes.pubicInfRamus),
      ischialRamusAdductorWorld: this._worldPos(this.pelvisProbeNodes.ischialRamusAdductor),
      ischialTubAdductorWorld: this._worldPos(this.pelvisProbeNodes.ischialTubAdductor),
      iliopectinealEminenceWorld: this._worldPos(this.pelvisProbeNodes.iliopectinealEminence),
      rectusAbdTopWorld: this._worldPos(this.pelvisProbeNodes.rectusAbdTop),
      pectinealFemurWorld: this._worldPos(this.femurProbeNodes.pectinealFemur),
      lineaAsperaProxWorld: this._worldPos(this.femurProbeNodes.lineaAsperaProx),
      lineaAsperaAlTopWorld: this._worldPos(this.femurProbeNodes.lineaAsperaAlTop),
      lineaAsperaMidWorld: this._worldPos(this.femurProbeNodes.lineaAsperaMid),
      lineaAsperaAlBotWorld: this._worldPos(this.femurProbeNodes.lineaAsperaAlBot),
      lineaAsperaDistWorld: this._worldPos(this.femurProbeNodes.lineaAsperaDist),
      adductorTubercleWorld: this._worldPos(this.femurProbeNodes.adductorTubercle),
      gracilisKneeGuideWorld: this._worldPos(this.femurProbeNodes.gracilisKneeGuide),
      soleusFibHeadWorld: this._worldPos(this.tibiaProbes.soleusFibHead),
      soleusTibLineWorld: this._worldPos(this.tibiaProbes.soleusTibLine),
      soleusMidPostWorld: this._worldPos(this.tibiaProbes.soleusMidPost),
      soleusDistPostWorld: this._worldPos(this.tibiaProbes.soleusDistPost),
      ankleJointCenterWorld: this._worldPos(this.tibiaProbes.ankleJointCenter),
      suralProxWorld: this._worldPos(this.tibiaProbes.suralProx),
      suralDistWorld: this._worldPos(this.tibiaProbes.suralDist),
      calcanealTubPostWorld: this._worldPos(this.ankleProbes.calcanealTubPost),
      calcanealTubMedWorld: this._worldPos(this.ankleProbes.calcanealTubMed),
      calcanealTubLatWorld: this._worldPos(this.ankleProbes.calcanealTubLat),
      forefootPlantarWorld: this._worldPos(this.ankleProbes.forefootPlantar),
      shinMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(tibiaWorldQuat),
      shinAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(tibiaWorldQuat),
    };
  }

  syncActiveRig() {
    if (!this.activePlugin || !this.activeRig) return;
    this.activePlugin.update(this.activeRig, this.getWorldAnchors(), {
      ...this.state.moduleState,
      injuryVizMode: this.state.injuryVizMode,
      pose: this.state.pose,
      animTimeSec: this.animTimeSec,
    });
    this.injuryCalloutSpec = this.activeRig.lastInjuryCallout || null;
    this._syncMriStageClass();
  }

  _updateInjuryCalloutOverlay() {
    if (typeof document === 'undefined') return;
    const layer = document.getElementById('injury-callout-layer');
    if (!layer) return;
    const spec = this.injuryCalloutSpec;
    if (!spec || !spec.visible || !this.state.showInjuryCallout || !this.state.moduleState?.activeInjuryId) {
      layer.classList.add('hidden');
      return;
    }
    const parent = this.canvas?.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w < 100 || h < 100) return;

    const proj = spec.worldPos.clone().project(this.camera);
    if (proj.z > 1 || proj.z < -1) {
      layer.classList.add('hidden');
      return;
    }

    const ax = (proj.x * 0.5 + 0.5) * w;
    const ay = (-proj.y * 0.5 + 0.5) * h;

    layer.classList.remove('hidden');
    const cardEl = document.getElementById('injury-callout-card');
    const lineEl = document.getElementById('callout-line');
    const dotEl = document.getElementById('callout-dot');
    const modeTagEl = document.getElementById('callout-mode-tag');
    const titleEl = document.getElementById('callout-title');
    const subEl = document.getElementById('callout-sub');

    if (modeTagEl) {
      modeTagEl.textContent = spec.modeTag || '';
      modeTagEl.style.color = spec.isMri ? '#7dd3fc' : spec.accent === '#f59e0b' ? '#fcd34d' : '#fda4af';
    }
    if (titleEl) titleEl.textContent = spec.title || '';
    if (subEl) subEl.textContent = spec.sub || '';
    if (cardEl) cardEl.style.borderLeftColor = spec.accent || '#f43f5e';

    const cardW = cardEl?.offsetWidth || 190;
    const cardH = cardEl?.offsetHeight || 54;
    const isMobile = w < 640;
    const preferRight = ax < w * 0.52;
    const offX = preferRight ? (isMobile ? 42 : 76) : -(cardW + (isMobile ? 42 : 76));
    const offY = ay < h * 0.45 ? 36 : -(cardH + 36);

    const cx = Math.max(12, Math.min(w - cardW - 12, ax + offX));
    const cy = Math.max(isMobile ? 102 : 90, Math.min(h - cardH - (isMobile ? 96 : 112), ay + offY));
    if (cardEl) cardEl.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;

    const lx = preferRight ? cx : cx + cardW;
    const ly = cy + cardH * 0.5;
    if (lineEl) {
      lineEl.setAttribute('x1', ax.toFixed(1));
      lineEl.setAttribute('y1', ay.toFixed(1));
      lineEl.setAttribute('x2', lx.toFixed(1));
      lineEl.setAttribute('y2', ly.toFixed(1));
      lineEl.setAttribute('stroke', spec.isMri ? '#38bdf8' : spec.accent || '#f43f5e');
      lineEl.setAttribute('stroke-opacity', '0.85');
    }
    if (dotEl) {
      dotEl.setAttribute('cx', ax.toFixed(1));
      dotEl.setAttribute('cy', ay.toFixed(1));
      dotEl.setAttribute('fill', spec.isMri ? '#e0f2fe' : spec.accent || '#f43f5e');
      dotEl.setAttribute('stroke', '#09101d');
      dotEl.setAttribute('stroke-width', '1.4');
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

      if (this.activePlugin?.needsContinuousSync && this.activePlugin.needsContinuousSync(this)) {
        this.syncActiveRig();
      }

      this.controls.update();
      this._updateInjuryCalloutOverlay();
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
