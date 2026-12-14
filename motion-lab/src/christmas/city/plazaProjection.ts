import { OrthographicCamera } from 'three';
import { project, type Metric } from './model';

/**
 * Match the map's projected world axes, not a separately sized illustration.
 * The WebGL canvas crops the square, but its canvas point and the underlying
 * map point represent the same world location at every viewport.
 */
export function plazaFrame(metric: Metric) {
  const [ox, oy] = project(metric, 0, 0, 0);
  const [x, z] = project(metric, 1, 0, 0);
  const [, y] = project(metric, 0, 0, 1);
  const a = x - ox, b = z - oy, c = oy - y;
  const elevation = Math.atan2(Math.SQRT2 * b, c);
  const horizontal = Math.SQRT2 * a;
  const vertical = c / Math.cos(elevation);
  // Respect the full silhouette (the earned star reaches 5.5 world units)
  // and leave room for nearby lamps and their soft contact shadows.
  const pad = 8;
  const width = Math.ceil(8.7 * a + 2 * pad);
  const upper = Math.ceil(5.83 * c + 4.25 * b + pad);
  const lower = Math.ceil(4.25 * b + pad);
  return {
    left: ox - width / 2, top: oy - upper, width, height: upper + lower,
    right: width / (2 * horizontal), upper: upper / vertical, lower: lower / vertical,
    elevation,
  };
}

export function matchPlazaCamera(camera: OrthographicCamera, frame: ReturnType<typeof plazaFrame>) {
  camera.left = -frame.right;
  camera.right = frame.right;
  camera.top = frame.upper;
  camera.bottom = -frame.lower;
  const arm = Math.cos(frame.elevation) * 28 / Math.SQRT2;
  camera.position.set(arm, Math.sin(frame.elevation) * 28, arm);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
