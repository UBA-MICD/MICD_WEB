/**
 * Tests for slice-order.ts: putting a server-ordered stack in spatial order
 * while keeping the source list, the cache and every viewport's index in step.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { ensureSpatialSliceOrder, permuteInPlace } from "./slice-order.js";
import { dicomCache } from "./cache.js";
import { state } from "./state.js";
import type { ParsedDicom } from "../dicom/dicom-parser-util.js";
import type { ViewportData } from "./viewport-manager.js";

function sliceAt(z: number): ParsedDicom {
  return {
    metadata: {
      instanceNumber: "",
      imagePositionPatient: [0, 0, z],
      imageOrientationPatient: [1, 0, 0, 0, 1, 0],
    } as any,
    pixelData: new Uint16Array(4).fill(z),
    rawDataSet: {},
  };
}

/** Load a server study whose listing is in the given (scrambled) z order. */
function loadServerStack(zs: number[]): string[] {
  dicomCache.clear();
  state.source = "server";
  state.serverStudyId = "study-1";
  state.files = [];
  state.serverInstances = zs.map((z) => `inst-z${z}`);
  zs.forEach((z, i) => dicomCache.set(i, sliceAt(z)));
  return state.serverInstances;
}

function viewportFor(
  serverInstances: string[],
  currentIndex: number,
): { data: ViewportData } {
  return {
    data: {
      source: "server",
      files: [],
      serverStudyId: "study-1",
      serverInstances,
      currentIndex,
      parsed: null,
      viewport: { windowCenter: 0, windowWidth: 0, zoom: 1, panX: 0, panY: 0 },
    },
  };
}

test.afterEach(() => {
  dicomCache.clear();
  state.source = "local";
  state.serverInstances = [];
  state.serverStudyId = null;
  state.currentIndex = 0;
});

test("permuteInPlace keeps the array identity", () => {
  const arr = ["a", "b", "c"];
  const ref = arr;
  permuteInPlace(arr, [2, 0, 1]);
  assert.equal(arr, ref);
  assert.deepEqual(arr, ["c", "a", "b"]);
});

test("reorders a scrambled server listing, cache included", async () => {
  loadServerStack([4, 0, 6, 2]);

  assert.equal(await ensureSpatialSliceOrder([]), true);

  assert.deepEqual(state.serverInstances, [
    "inst-z0",
    "inst-z2",
    "inst-z4",
    "inst-z6",
  ]);
  for (let i = 0; i < 4; i++) {
    // Cache entry i is now the slice at z = 2i, matching serverInstances[i].
    assert.equal(dicomCache.get(i)!.metadata.imagePositionPatient![2], 2 * i);
  }
});

test("every viewport keeps showing the same image", async () => {
  const shared = loadServerStack([4, 0, 6, 2]);
  state.currentIndex = 2; // z = 6
  const vpA = viewportFor(shared, 0); // z = 4
  const vpB = viewportFor(shared, 3); // z = 2

  await ensureSpatialSliceOrder([vpA, vpB]);

  assert.equal(state.serverInstances[state.currentIndex], "inst-z6");
  assert.equal(vpA.data.serverInstances[vpA.data.currentIndex], "inst-z4");
  assert.equal(vpB.data.serverInstances[vpB.data.currentIndex], "inst-z2");
  assert.equal(state.currentIndex, 3);
  assert.equal(vpA.data.currentIndex, 2);
  assert.equal(vpB.data.currentIndex, 1);
});

test("leaves a viewport showing a different series alone", async () => {
  loadServerStack([4, 0, 6, 2]);
  const other = viewportFor(["x", "y", "z", "w"], 1);

  await ensureSpatialSliceOrder([other]);

  assert.deepEqual(other.data.serverInstances, ["x", "y", "z", "w"]);
  assert.equal(other.data.currentIndex, 1);
});

test("is a no-op when the listing is already in spatial order", async () => {
  const before = [...loadServerStack([0, 2, 4, 6])];
  state.currentIndex = 1;

  assert.equal(await ensureSpatialSliceOrder([]), false);
  assert.deepEqual(state.serverInstances, before);
  assert.equal(state.currentIndex, 1);
});

test("reorders local files the same way", async () => {
  dicomCache.clear();
  state.source = "local";
  state.serverInstances = [];
  const files = [4, 0, 2].map((z) => new File([], `z${z}.dcm`));
  state.files = files;
  [4, 0, 2].forEach((z, i) => dicomCache.set(i, sliceAt(z)));

  assert.equal(await ensureSpatialSliceOrder([]), true);
  assert.deepEqual(
    state.files.map((f) => f.name),
    ["z0.dcm", "z2.dcm", "z4.dcm"],
  );
});

test("concurrent calls permute only once", async () => {
  loadServerStack([4, 0, 6, 2]);
  state.currentIndex = 0; // z = 4

  // e.g. the background volume load plus the user pressing MPR.
  const results = await Promise.all([
    ensureSpatialSliceOrder([]),
    ensureSpatialSliceOrder([]),
  ]);

  assert.deepEqual(results.sort(), [false, true]);
  assert.deepEqual(state.serverInstances, [
    "inst-z0",
    "inst-z2",
    "inst-z4",
    "inst-z6",
  ]);
  assert.equal(state.serverInstances[state.currentIndex], "inst-z4");
});

test("does nothing for a single image", async () => {
  loadServerStack([5]);
  assert.equal(await ensureSpatialSliceOrder([]), false);
});

test("returns false and leaves state untouched when a slice cannot be fetched", async () => {
  const before = [...loadServerStack([4, 0, 6, 2])];
  state.currentIndex = 2;
  const realGet = dicomCache.getOrFetch;
  const realDebug = console.debug;
  const debug: string[] = [];
  console.debug = (...a: unknown[]) => void debug.push(a.join(" "));
  dicomCache.getOrFetch = async () => null;
  try {
    assert.equal(await ensureSpatialSliceOrder([]), false);
  } finally {
    dicomCache.getOrFetch = realGet;
    console.debug = realDebug;
  }
  assert.deepEqual(state.serverInstances, before);
  assert.equal(state.currentIndex, 2);
  assert.equal(dicomCache.get(0)!.metadata.imagePositionPatient![2], 4);
  assert.ok(debug.some((l) => l.includes("could not be fetched")));
});

test("returns false and leaves state untouched when the cache refuses to reorder", async () => {
  const before = [...loadServerStack([4, 0, 6, 2])];
  state.currentIndex = 2;
  // A fetch in flight makes DicomCache.reorder refuse.
  const pending = (dicomCache as any).pending as Map<number, Promise<unknown>>;
  pending.set(99, new Promise(() => {}));
  const realDebug = console.debug;
  const debug: string[] = [];
  console.debug = (...a: unknown[]) => void debug.push(a.join(" "));
  try {
    assert.equal(await ensureSpatialSliceOrder([]), false);
  } finally {
    pending.delete(99);
    console.debug = realDebug;
  }
  assert.deepEqual(state.serverInstances, before);
  assert.equal(state.currentIndex, 2);
  assert.equal(dicomCache.get(0)!.metadata.imagePositionPatient![2], 4);
  assert.ok(debug.some((l) => l.includes("refused")));
});
