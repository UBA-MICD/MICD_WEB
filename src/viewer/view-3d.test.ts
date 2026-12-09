import test from "node:test";
import assert from "node:assert/strict";
import {
  Matrix4,
  View3DViewer,
  view3DViewer,
  MPR3DViewer,
  mpr3DViewer,
} from "./view-3d.js";
import { state } from "./state.js";

// ── WebGL2 Context Mock ──────────────────────────────────────────────────────

function createMockWebGL2Context(): any {
  return {
    canvas: {},
    TEXTURE_3D: 0x806f,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_MIN_FILTER: 0x2801,
    LINEAR: 0x2601,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    TEXTURE_WRAP_R: 0x8072,
    CLAMP_TO_EDGE: 0x812f,
    R8: 0x8229,
    RED: 0x1903,
    UNSIGNED_BYTE: 0x1401,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    TRIANGLES: 0x0004,
    FLOAT: 0x1406,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    TEXTURE0: 0x84c0,
    UNPACK_ALIGNMENT: 0x0cf5,
    DEPTH_TEST: 0x0b71,
    CULL_FACE: 0x0b44,
    BLEND: 0x0be2,
    SRC_ALPHA: 0x0302,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    LEQUAL: 0x0203,

    enable: () => {},
    disable: () => {},
    blendFunc: () => {},
    depthFunc: () => {},
    pixelStorei: () => {},
    generateMipmap: () => {},
    createShader: () => ({}),
    shaderSource: () => {},
    compileShader: () => {},
    getShaderParameter: () => true,
    getShaderInfoLog: () => "",
    createProgram: () => ({}),
    attachShader: () => {},
    linkProgram: () => {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => "",
    useProgram: () => {},
    createBuffer: () => ({}),
    bindBuffer: () => {},
    bufferData: () => {},
    createVertexArray: () => ({}),
    bindVertexArray: () => {},
    enableVertexAttribArray: () => {},
    vertexAttribPointer: () => {},
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    uniformMatrix4fv: () => {},
    uniform3fv: () => {},
    uniform3f: () => {},
    uniform1f: () => {},
    uniform1i: () => {},
    activeTexture: () => {},
    bindTexture: () => {},
    texParameteri: () => {},
    texImage3D: () => {},
    createTexture: () => ({}),
    deleteTexture: () => {},
    deleteProgram: () => {},
    deleteShader: () => {},
    deleteBuffer: () => {},
    deleteVertexArray: () => {},
    viewport: () => {},
    clearColor: () => {},
    clear: () => {},
    drawArrays: () => {},
  };
}

test("View3DViewer is instantiated and aliased to MPR3DViewer", () => {
  assert.equal(View3DViewer, MPR3DViewer);
  assert.equal(view3DViewer, mpr3DViewer);
  const viewer = new View3DViewer();
  assert.ok(viewer instanceof View3DViewer);
  assert.ok(viewer instanceof MPR3DViewer);
});

test("View3DViewer state is fully decoupled from state.viewport", () => {
  const viewer = new View3DViewer();
  state.viewport.zoom = 4.2;
  state.viewport.panX = 150;
  state.viewport.panY = -75;
  state.viewport.windowWidth = 2000;
  state.viewport.windowCenter = 400;

  viewer.camera.zoom = 1.5;
  viewer.camera.panX = 10;
  viewer.camera.panY = 20;

  assert.equal(viewer.camera.zoom, 1.5);
  assert.equal(viewer.camera.panX, 10);
  assert.equal(viewer.camera.panY, 20);

  // Reset camera does not touch state.viewport
  viewer.resetCamera();
  assert.equal(viewer.camera.zoom, 1.0);
  assert.equal(viewer.camera.panX, 0);
  assert.equal(viewer.camera.panY, 0);
  assert.equal(state.viewport.zoom, 4.2);
  assert.equal(state.viewport.panX, 150);
});

test("View3DViewer renders with decoupled camera and mock context", () => {
  const viewer = new View3DViewer();
  viewer.volume = {
    depth: 4,
    rows: 32,
    cols: 32,
    data: new Int16Array(4 * 32 * 32),
    pixelSpacing: [1, 1],
    sliceSpacing: 1,
    rescaleSlope: 1,
    rescaleIntercept: 0,
    windowCenter: 40,
    windowWidth: 400,
  };

  const mockCtx = createMockWebGL2Context();
  const mockCanvas: any = {
    getContext: (type: string) => (type === "webgl2" ? mockCtx : null),
    clientWidth: 400,
    clientHeight: 400,
    width: 400,
    height: 400,
  };

  assert.doesNotThrow(() => {
    viewer.render(mockCanvas);
  });
});

test("renderGizmo renders high-contrast orientation cube to 2D context", () => {
  const viewer = new View3DViewer();
  const strokes: any[] = [];
  const fills: any[] = [];
  const textStrokes: string[] = [];

  const mock2dCtx: any = {
    save: () => {},
    restore: () => {},
    clearRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    rect: () => {},
    closePath: () => {},
    stroke: () => strokes.push(true),
    fill: () => fills.push(true),
    strokeText: (text: string) => textStrokes.push(text),
    fillText: () => {},
    set strokeStyle(v: any) {},
    set fillStyle(v: any) {},
    set lineWidth(v: any) {},
    set font(v: any) {},
    set textAlign(v: any) {},
    set textBaseline(v: any) {},
    set lineJoin(v: any) {},
    set miterLimit(v: any) {},
  };

  const mockCubeCanvas: any = {
    getContext: (type: string) => (type === "2d" ? mock2dCtx : null),
    width: 120,
    height: 120,
  };

  viewer.renderGizmo(mockCubeCanvas);
  assert.ok(strokes.length > 0, "Cube edges stroked");
  assert.ok(fills.length > 0, "Cube faces filled");
  assert.ok(textStrokes.length > 0, "High contrast text outline stroked");
});

test("View3DViewer.setVolume updates volume and resets active texture", () => {
  const viewer = new View3DViewer();
  const mockGL = createMockWebGL2Context();
  (viewer as any).gl = mockGL;

  const mockVol = {
    data: new Uint8Array([10, 20, 30, 40]),
    depth: 2,
    rows: 2,
    cols: 1,
    pixelSpacing: [1, 1] as [number, number],
    sliceSpacing: 1,
    windowCenter: 40,
    windowWidth: 400,
  };

  viewer.setVolume(mockVol);
  assert.equal(viewer.volume, mockVol);
});

test("View3DViewer.startRenderLoop and stopRenderLoop control requestAnimationFrame loop", () => {
  const viewer = new View3DViewer();
  let rafCalled = false;
  let cancelCalled = false;
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCancel = globalThis.cancelAnimationFrame;

  globalThis.requestAnimationFrame = ((cb: any) => {
    rafCalled = true;
    return 123;
  }) as any;
  globalThis.cancelAnimationFrame = ((id: any) => {
    cancelCalled = true;
  }) as any;

  try {
    viewer.isActive = true;
    viewer.startRenderLoop();
    assert.equal(rafCalled, true);

    viewer.stopRenderLoop();
    assert.equal(cancelCalled, true);
  } finally {
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCancel;
  }
});

test("startRenderLoop renders on demand: redraws only when the scene changed", () => {
  const viewer = new View3DViewer();
  let renderCount = 0;
  (viewer as any).render = () => {
    renderCount++;
  };

  let loopCb: ((t: number) => void) | null = null;
  const originalRaf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = ((cb: any) => {
    loopCb = cb;
    return 1;
  }) as any;

  try {
    viewer.isActive = true;
    const canvas: any = {
      clientWidth: 400,
      clientHeight: 400,
      width: 400,
      height: 400,
    };
    viewer.startRenderLoop(canvas);

    loopCb!(0); // first frame always draws
    loopCb!(0); // nothing changed → no extra GPU work
    assert.equal(renderCount, 1, "an idle scene must not redraw every frame");

    viewer.camera.zoom = 2; // the scene changed
    loopCb!(0);
    assert.equal(
      renderCount,
      2,
      "a camera change must trigger exactly one redraw",
    );
  } finally {
    globalThis.requestAnimationFrame = originalRaf;
  }
});

test("View3DViewer.render safely handles canvas with 0 dimensions without throwing", () => {
  const viewer = new View3DViewer();
  const mockGL = createMockWebGL2Context();
  (viewer as any).gl = mockGL;
  (viewer as any).program = {};
  (viewer as any).volumeTexture = {};
  (viewer as any).vao = {};

  const zeroCanvas: any = {
    width: 0,
    height: 0,
    clientWidth: 0,
    clientHeight: 0,
    getContext: (type: string) => (type === "webgl2" ? mockGL : null),
  };

  assert.doesNotThrow(() => {
    viewer.render(zeroCanvas);
  });
  // Canvas should have been defaulted safely to >= 512
  assert.equal(zeroCanvas.width, 512);
  assert.equal(zeroCanvas.height, 512);
});

test("View3DViewer: setWindowLevel updates window parameters", () => {
  const viewer = new View3DViewer();
  viewer.setWindowLevel(50, 350);
  assert.equal(viewer.windowCenter, 50);
  assert.equal(viewer.windowWidth, 350);
});

test("View3DViewer: render disables CULL_FACE, sets TEXTURE0, and binds 3D texture", () => {
  const viewer = new View3DViewer();
  const disabledFeatures: number[] = [];
  let activeTexUnit = -1;
  let boundTexture3D: any = null;

  const mockGL = {
    ...createMockWebGL2Context(),
    disable: (cap: number) => {
      disabledFeatures.push(cap);
    },
    activeTexture: (unit: number) => {
      activeTexUnit = unit;
    },
    bindTexture: (target: number, tex: any) => {
      if (target === 0x806f) {
        // TEXTURE_3D
        boundTexture3D = tex;
      }
    },
  };

  (viewer as any).gl = mockGL;
  (viewer as any).program = {};
  const mockTex = { id: "test-volume-texture" };
  (viewer as any).volumeTexture = mockTex;
  (viewer as any).vao = {};
  viewer.volume = {
    data: new Uint8Array(8),
    depth: 2,
    rows: 2,
    cols: 2,
    pixelSpacing: [1, 1],
    sliceSpacing: 1,
    windowCenter: 40,
    windowWidth: 400,
  };

  const canvas: any = {
    width: 512,
    height: 512,
    clientWidth: 512,
    clientHeight: 512,
    getContext: () => mockGL,
  };
  mockGL.canvas = canvas;

  viewer.render(canvas);

  // Verifies CULL_FACE (0x0b44) is explicitly disabled
  assert.ok(
    disabledFeatures.includes(mockGL.CULL_FACE),
    "CULL_FACE must be disabled during volume raymarching",
  );
  // Verifies TEXTURE0 (0x84c0) is activated
  assert.equal(
    activeTexUnit,
    mockGL.TEXTURE0,
    "TEXTURE0 must be activated every frame",
  );
  // Verifies volume texture is bound to TEXTURE_3D
  assert.equal(
    boundTexture3D,
    mockTex,
    "volumeTexture must be bound every active frame",
  );
});

test("View3DViewer.initGL attaches both vertex and fragment shaders before linking", () => {
  const viewer = new View3DViewer();
  const attachedShaders: any[] = [];
  const mockGL = {
    ...createMockWebGL2Context(),
    attachShader: (_prog: any, shader: any) => {
      attachedShaders.push(shader);
    },
  };
  const canvas: any = {
    getContext: (type: string) => (type === "webgl2" ? mockGL : null),
  };

  const ok = viewer.initGL(canvas);
  assert.equal(ok, true);
  assert.equal(
    attachedShaders.length,
    2,
    "Both VS and FS must be attached to the program",
  );
});

test("View3DViewer.initGL reuses the program on re-entry (no per-entry GPU leak)", () => {
  const viewer = new View3DViewer();
  let programsCreated = 0;
  const mockGL = {
    ...createMockWebGL2Context(),
    createProgram: () => {
      programsCreated++;
      return {};
    },
  };
  const canvas: any = {
    getContext: (type: string) => (type === "webgl2" ? mockGL : null),
  };

  assert.equal(viewer.initGL(canvas), true);
  assert.equal(viewer.initGL(canvas), true); // simulates leaving and re-entering 3D
  assert.equal(
    programsCreated,
    1,
    "the shader program must be built once per context, not rebuilt on every 3D entry",
  );
});

test("Matrix4.scale multiplies matrix by scaling factors", () => {
  const m = Matrix4.identity();
  const scaled = Matrix4.scale(m, [2, -1, 3]);
  assert.equal(scaled[0], 2);
  assert.equal(scaled[5], -1);
  assert.equal(scaled[10], 3);
  assert.equal(scaled[15], 1);
});

test("View3DViewer.buildVolume extracts imageOrientationPatient and computes canonical flip", () => {
  const viewer = new View3DViewer();
  const mockSlices: any[] = [
    {
      pixelData: new Int16Array(16),
      columns: 4,
      rows: 4,
      metadata: {
        rows: 4,
        columns: 4,
        imageOrientationPatient: [-1, 0, 0, 0, -1, 0],
        pixelSpacing: [1, 1],
        sliceThickness: 1,
        rescaleSlope: 1,
        rescaleIntercept: 0,
        windowCenter: 40,
        windowWidth: 400,
      },
    },
  ];

  const vol = viewer.buildVolume(mockSlices);
  assert.equal(vol.flipX, true);
  assert.equal(vol.flipY, true);
  assert.deepEqual(vol.imageOrientationPatient, [-1, 0, 0, 0, -1, 0]);
});

test("View3DViewer.render passes u_flipY uniform and unscaled camera coordinates", () => {
  const viewer = new View3DViewer();
  let passedUniforms: Record<string, any> = {};

  const mockGL = {
    ...createMockWebGL2Context(),
    uniformMatrix4fv: (loc: any, transpose: boolean, value: Float32Array) => {
      passedUniforms.mvp = value;
    },
    uniform3f: (loc: any, x: number, y: number, z: number) => {
      if (loc && loc.name === "u_cameraPos") {
        passedUniforms.cameraPos = [x, y, z];
      }
    },
    uniform1i: (loc: any, val: number) => {
      if (loc && loc.name === "u_flipY") {
        passedUniforms.flipY = val;
      }
    },
    getUniformLocation: (_prog: any, name: string) => ({ name }),
  };

  (viewer as any).gl = mockGL;
  (viewer as any).program = {};
  (viewer as any).volumeTexture = {};
  (viewer as any).vao = {};
  (viewer as any).uniformLocations = {
    u_mvp: { name: "u_mvp" } as any,
    u_cameraPos: { name: "u_cameraPos" } as any,
    u_flipY: { name: "u_flipY" } as any,
  };
  viewer.volume = {
    data: new Uint8Array(8),
    depth: 2,
    rows: 2,
    cols: 2,
    pixelSpacing: [1, 1],
    sliceSpacing: 1,
    windowCenter: 40,
    windowWidth: 400,
    flipX: false,
    flipY: true,
  };

  const canvas: any = {
    width: 512,
    height: 512,
    clientWidth: 512,
    clientHeight: 512,
    getContext: () => mockGL,
  };
  mockGL.canvas = canvas;

  viewer.render(canvas);

  // u_flipY should be passed as 1 when flipY is true
  assert.equal(passedUniforms.flipY, 1);
  // cameraPos y must be strictly unscaled positive world coordinate
  assert.ok(passedUniforms.cameraPos);
  assert.ok(passedUniforms.cameraPos[1] > 0);
  assert.ok(passedUniforms.mvp);
});

test("View3DViewer: setPresetMode updates preset state and clamps bounds [0..3]", () => {
  const viewer = new View3DViewer();
  assert.equal(viewer.presetMode, 0);

  viewer.setPresetMode(1); // Bone
  assert.equal(viewer.presetMode, 1);

  viewer.setPresetMode(2); // Soft tissue
  assert.equal(viewer.presetMode, 2);

  viewer.setPresetMode(3); // MIP
  assert.equal(viewer.presetMode, 3);

  viewer.setPresetMode(99); // Clamps to 3
  assert.equal(viewer.presetMode, 3);

  viewer.setPresetMode(-5); // Clamps to 0
  assert.equal(viewer.presetMode, 0);
});

test("View3DViewer: getTargetAnglesForFace returns canonical clinical viewing angles", () => {
  const viewer = new View3DViewer();

  const anglesA = viewer.getTargetAnglesForFace("A");
  assert.deepEqual(anglesA, { theta: 0, phi: 0 });

  const anglesP = viewer.getTargetAnglesForFace("P");
  assert.deepEqual(anglesP, { theta: 0, phi: Math.PI });

  const anglesR = viewer.getTargetAnglesForFace("R");
  assert.deepEqual(anglesR, { theta: 0, phi: Math.PI / 2 });

  const anglesL = viewer.getTargetAnglesForFace("L");
  assert.deepEqual(anglesL, { theta: 0, phi: -Math.PI / 2 });

  const anglesS = viewer.getTargetAnglesForFace("S");
  assert.ok(anglesS);
  assert.ok(Math.abs(anglesS.theta - Math.PI / 2) < 0.01);
  assert.equal(anglesS.phi, 0);

  const anglesI = viewer.getTargetAnglesForFace("I");
  assert.ok(anglesI);
  assert.ok(Math.abs(anglesI.theta - -Math.PI / 2) < 0.01);
  assert.equal(anglesI.phi, 0);

  assert.equal(viewer.getTargetAnglesForFace("INVALID"), null);
});

test("View3DViewer: hitTestGizmoFace correctly identifies front-facing face clicked", () => {
  const viewer = new View3DViewer();
  // Camera facing Anterior (+Z): theta = 0, phi = 0
  viewer.camera.theta = 0;
  viewer.camera.phi = 0;

  const mockCanvas: any = {
    width: 200,
    height: 200,
  };

  // Center of the canvas (100, 100) should hit Anterior face "A"
  const hit = viewer.hitTestGizmoFace(100, 100, mockCanvas);
  assert.equal(hit, "A");

  // Far outside the cube should return null
  const miss = viewer.hitTestGizmoFace(5, 5, mockCanvas);
  assert.equal(miss, null);
});

test("View3DViewer.render performs soft cleanup of old WebGL resources when canvas changes without losing context", () => {
  const viewer = new View3DViewer();
  let loseContextCalled = false;
  let deleteProgramCalled = false;
  let deleteBufferCalled = false;

  const mockContext1: any = {
    ...createMockWebGL2Context(),
    deleteProgram: () => {
      deleteProgramCalled = true;
    },
    deleteBuffer: () => {
      deleteBufferCalled = true;
    },
    getExtension: (name: string) => {
      if (name === "WEBGL_lose_context") {
        return {
          loseContext: () => {
            loseContextCalled = true;
          },
        };
      }
      return null;
    },
  };

  const canvas1: any = {
    width: 256,
    height: 256,
    clientWidth: 256,
    clientHeight: 256,
    getContext: () => mockContext1,
  };
  mockContext1.canvas = canvas1;

  viewer.render(canvas1);
  assert.equal(loseContextCalled, false);
  assert.equal(deleteProgramCalled, false);

  const mockContext2: any = {
    ...createMockWebGL2Context(),
  };
  const canvas2: any = {
    width: 256,
    height: 256,
    clientWidth: 256,
    clientHeight: 256,
    getContext: () => mockContext2,
  };
  mockContext2.canvas = canvas2;

  viewer.render(canvas2);
  // Must NOT lose context destructively
  assert.equal(loseContextCalled, false);
  // Must perform soft cleanup
  assert.equal(deleteProgramCalled, true);
  assert.equal(deleteBufferCalled, true);
  assert.equal(viewer.gl, mockContext2);
});

test("View3DViewer.initGL caches uniform locations and render uses them without calling getUniformLocation", () => {
  const viewer = new View3DViewer();
  let getUniformCalls = 0;

  const queriedLocations: string[] = [];
  const mockGL: any = {
    ...createMockWebGL2Context(),
    getUniformLocation: (_prog: any, name: string) => {
      getUniformCalls++;
      queriedLocations.push(name);
      return { name };
    },
  };

  const canvas: any = {
    width: 256,
    height: 256,
    clientWidth: 256,
    clientHeight: 256,
    getContext: () => mockGL,
  };
  mockGL.canvas = canvas;

  viewer.initGL(canvas);

  // During initGL, all 14 uniforms should be queried and cached
  assert.ok(getUniformCalls >= 14);
  assert.ok(queriedLocations.includes("u_mvp"));
  assert.ok(queriedLocations.includes("u_volume"));
  assert.ok(queriedLocations.includes("u_flipY"));
  assert.ok(queriedLocations.includes("u_cameraPos"));
  assert.ok(queriedLocations.includes("u_presetMode"));

  const callsAfterInit = getUniformCalls;

  // Set up volume so render proceeds past checks
  viewer.volume = {
    data: new Uint8Array(8),
    depth: 2,
    rows: 2,
    cols: 2,
    pixelSpacing: [1, 1],
    sliceSpacing: 1,
    windowCenter: 40,
    windowWidth: 400,
  };

  viewer.render(canvas);

  // During render, getUniformLocation should NOT be called again
  assert.equal(getUniformCalls, callsAfterInit);
});

test("View3DViewer.buildVolume strictly types imageOrientationPatient as 6-tuple and handles malformed data", () => {
  const viewer = new View3DViewer();
  const validSlice: any = [
    {
      pixelData: new Int16Array(4),
      metadata: {
        rows: 2,
        columns: 2,
        imageOrientationPatient: [1, 0, 0, 0, 1, 0],
      },
    },
  ];
  const volValid = viewer.buildVolume(validSlice);
  assert.deepEqual(volValid.imageOrientationPatient, [1, 0, 0, 0, 1, 0]);

  const invalidSlice: any = [
    {
      pixelData: new Int16Array(4),
      metadata: {
        rows: 2,
        columns: 2,
        imageOrientationPatient: [1, 0],
      },
    },
  ];
  const volInvalid = viewer.buildVolume(invalidSlice);
  assert.equal(volInvalid.imageOrientationPatient, undefined);
});

test("View3DViewer strictly binds texture cache to native WebGL context and invalidates across contexts", () => {
  const viewer = new View3DViewer();
  const mockGL1: any = createMockWebGL2Context();
  const mockGL2: any = createMockWebGL2Context();

  viewer.volume = {
    data: new Uint8Array(8),
    depth: 2,
    rows: 2,
    cols: 2,
    pixelSpacing: [1, 1],
    sliceSpacing: 1,
    windowCenter: 40,
    windowWidth: 400,
  };

  (viewer as any).gl = mockGL1;
  (viewer as any).uploadVolumeTexture();
  const tex1 = (viewer as any).volumeTexture;
  assert.ok(tex1, "Texture must be created on first context");
  assert.equal(
    (viewer as any).textureContextId,
    mockGL1,
    "textureContextId must match first context",
  );

  // Calling upload again on the same context should reuse tex1
  (viewer as any).uploadVolumeTexture();
  assert.equal(
    (viewer as any).volumeTexture,
    tex1,
    "Texture must be reused for the same context",
  );

  // Switching to a second context must re-upload and rebind textureContextId
  (viewer as any).gl = mockGL2;
  (viewer as any).uploadVolumeTexture();
  const tex2 = (viewer as any).volumeTexture;
  assert.ok(tex2, "Texture must be recreated on new context");
  assert.notEqual(
    tex2,
    tex1,
    "Texture must not be shared across different WebGL contexts",
  );
  assert.equal(
    (viewer as any).textureContextId,
    mockGL2,
    "textureContextId must update to second context",
  );

  // releaseContext cleans up everything
  viewer.releaseContext();
  assert.equal((viewer as any).volumeTexture, null);
  assert.equal((viewer as any).textureContextId, null);
  assert.equal((viewer as any).isUploadingTexture, false);
});

// ── buildVolume: spatial order whatever the arrival order ────────────────────

function volumeSlice(
  ipp: [number, number, number],
  iop: number[],
  fill: number,
): any {
  return {
    pixelData: new Uint16Array(4).fill(fill),
    metadata: {
      rows: 2,
      columns: 2,
      instanceNumber: "",
      imagePositionPatient: ipp,
      imageOrientationPatient: iop,
      pixelSpacing: [0.9, 0.9],
      sliceThickness: 5, // deliberately wrong: spacing must come from IPP
      rescaleSlope: 1,
      rescaleIntercept: 0,
      windowCenter: 40,
      windowWidth: 400,
    },
  };
}

test("View3DViewer.buildVolume stacks scrambled slices in spatial order", () => {
  const viewer = new View3DViewer();
  const axial = [1, 0, 0, 0, 1, 0];
  // Arrival (upload) order z = 4, 0, 6, 2; each slice's pixels carry its z.
  const vol = viewer.buildVolume(
    [4, 0, 6, 2].map((z) => volumeSlice([0, 0, z], axial, z)),
  );

  const perSlice = Array.from({ length: vol.depth }, (_, k) => vol.data[k * 4]);
  assert.deepEqual(perSlice, [0, 2, 4, 6]);
  assert.equal(vol.sliceSpacing, 2);
});

test("View3DViewer.buildVolume measures spacing along the normal of a sagittal stack", () => {
  const viewer = new View3DViewer();
  const sagittal = [0, 1, 0, 0, 0, -1];
  // Z is constant; slices are 1.5 mm apart along X.
  const vol = viewer.buildVolume(
    [3, 0, 1.5, 4.5].map((x) => volumeSlice([x, 0, 50], sagittal, x * 10)),
  );

  const perSlice = Array.from({ length: vol.depth }, (_, k) => vol.data[k * 4]);
  // normal = R x C = [-1, 0, 0] → ascending distance is descending x
  // (fill = x * 10).
  assert.deepEqual(perSlice, [45, 30, 15, 0]);
  assert.equal(vol.sliceSpacing, 1.5);
});

test("View3DViewer.buildVolume measures spacing with the reference IOP even if slice[0] lacks one", () => {
  const viewer = new View3DViewer();
  const axial = [1, 0, 0, 0, 1, 0];
  // No IOP and the lowest position: it sorts to slot 0 after ordering.
  const noIop = volumeSlice([0, 0, 0], axial, 0);
  delete noIop.metadata.imageOrientationPatient;
  const input = [
    volumeSlice([0, 0, 6], axial, 6),
    noIop,
    volumeSlice([0, 0, 3], axial, 3),
  ];
  const vol = viewer.buildVolume(input);
  // Spacing comes from IPP along the reference normal (3 mm), not the
  // deliberately wrong sliceThickness of 5.
  assert.equal(vol.sliceSpacing, 3);
});

test("View3DViewer.buildVolume does not reorder the caller's array", () => {
  const viewer = new View3DViewer();
  const axial = [1, 0, 0, 0, 1, 0];
  const input = [4, 0, 2].map((z) => volumeSlice([0, 0, z], axial, z));
  const before = [...input];
  viewer.buildVolume(input);
  assert.deepEqual(input, before);
});
