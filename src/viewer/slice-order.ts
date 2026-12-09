/**
 * slice-order.ts — puts the loaded stack in spatial order before the MPR/3D
 * volume is built from it.
 *
 * Local files are already ordered by StudyBuilder, but a server study arrives
 * in whatever order the API lists it — upload order when InstanceNumber is
 * missing. The axial quadrant scrolls that list by index while the coronal,
 * sagittal and 3D views read the volume, so the list itself is permuted (not
 * just a copy) and the stack and the volume keep sharing one slice index.
 */

import { ParsedDicom } from "../dicom/dicom-parser-util.js";
import { isIdentityOrder, spatialSliceOrder } from "../dicom/study-builder.js";
import { dicomCache } from "./cache.js";
import { state, itemCount } from "./state.js";
import type { ViewportData } from "./viewport-manager.js";

/** Permute `arr` in place so that `arr[k]` becomes the old `arr[order[k]]`. */
export function permuteInPlace<T>(arr: T[], order: readonly number[]): void {
  const copy = order.map((i) => arr[i]);
  for (let k = 0; k < copy.length; k++) arr[k] = copy[k];
}

/** Log why the stack was left as is (no user-visible message), then return false. */
function skip(reason: string): false {
  console.debug(`[slice-order] not reordering: ${reason}`);
  return false;
}

/**
 * Fetch every slice of the current series, then reorder the source list, the
 * cache and each viewport's index spatially. Every viewport keeps showing the
 * same image (its index follows the image). Returns true if anything moved.
 */
export async function ensureSpatialSliceOrder(
  viewports: ReadonlyArray<{ data: ViewportData }>,
): Promise<boolean> {
  const count = itemCount();
  if (count <= 1) return false;

  for (let i = 0; i < count; i++) {
    if (!(await dicomCache.getOrFetch(i))) {
      return skip(`slice ${i} could not be fetched`);
    }
  }
  // The study may have changed while slices were downloading.
  if (itemCount() !== count) return skip("study changed while fetching");

  // Re-read the cache only now, with no await until the permutation is applied:
  // a concurrent call may already have reordered it while we were fetching,
  // and computing from a stale snapshot would permute everything twice.
  const slices: ParsedDicom[] = [];
  for (let i = 0; i < count; i++) {
    const parsed = dicomCache.get(i);
    if (!parsed) return skip(`slice ${i} missing from cache`);
    slices.push(parsed);
  }

  const order = spatialSliceOrder(slices);
  if (isIdentityOrder(order)) return false;
  if (!dicomCache.reorder(order)) {
    return skip("cache refused to reorder (fetch pending or stale)");
  }

  const source: unknown[] =
    state.source === "server" ? state.serverInstances : state.files;
  permuteInPlace(source, order);

  // newIndex[old] = new position of the image that was at `old`.
  const newIndex = new Array<number>(order.length);
  order.forEach((oldIdx, k) => (newIndex[oldIdx] = k));
  const remap = (i: number) => newIndex[i] ?? i;

  state.currentIndex = remap(state.currentIndex);
  for (const vp of viewports) {
    // Viewports showing this series share the very same array reference.
    if (vp.data.serverInstances === source || vp.data.files === source) {
      vp.data.currentIndex = remap(vp.data.currentIndex);
    }
  }
  return true;
}
