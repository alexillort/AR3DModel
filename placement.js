// La segunda columna de la matriz WebXR es la normal de la superficie.
export function matches(mode, matrix, eyeY) {
  const y = matrix[5];
  if (mode === 'wall') return Math.abs(y) < 0.25;
  if (mode === 'ceiling') return y < -0.9 && matrix[13] > eyeY;
  return y > 0.9 && matrix[13] < eyeY;
}

// El modelo mira hacia +Z. El desplazamiento vertical se aplica en el mundo.
export function positionModel(group, bounds, mode, matrix, eye, height, scale) {
  const {min, max} = bounds;
  const wall = mode === 'wall';
  const x = (min.x + max.x) / 2;
  const y = wall ? (min.y + max.y) / 2 : mode === 'floor' ? min.y : max.y;
  const z = wall ? min.z : (min.z + max.z) / 2;
  const yaw = wall ? Math.atan2(matrix[4], matrix[6])
    : Math.atan2(eye.x - matrix[12], eye.z - matrix[14]);
  group.rotation.y = yaw;
  group.scale.setScalar(scale);
  group.position.set(x,y,z).multiplyScalar(-scale).applyQuaternion(group.quaternion);
  group.position.x += matrix[12];
  group.position.y += matrix[13] + height;
  group.position.z += matrix[14];
}
