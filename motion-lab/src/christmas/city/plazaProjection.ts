import { OrthographicCamera } from 'three';
import { ISO_ELEVATION, type Metric } from './isometric';

/**
 * Match the map's projected world axes, not a separately sized illustration.
 * The WebGL canvas crops the square, but its canvas point and the underlying
 * map point represent the same world location at every viewport.
 */
export function plazaFrame(metric: Metric) {
  const {ox,oy,unit:a}=metric;
  const b=a/Math.sqrt(3),c=2*b;
  const elevation=ISO_ELEVATION;
  const pixelsPerUnit=Math.SQRT2*a;
  // Respect the full silhouette (the earned star reaches 5.5 world units)
  // and leave room for nearby lamps and their soft contact shadows.
  const pad = 8;
  const width = Math.ceil(8.7 * a + 2 * pad);
  const upper = Math.ceil(5.83 * c + 4.25 * b + pad);
  const lower = Math.ceil(4.25 * b + pad);
  return {
    left: ox - width / 2, top: oy - upper, width, height: upper + lower,
    right: width / (2 * pixelsPerUnit), upper: upper / pixelsPerUnit, lower: lower / pixelsPerUnit,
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
