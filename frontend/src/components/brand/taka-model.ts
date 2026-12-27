import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
  type Object3D,
} from 'three';

// The seed, hood and face share a single surface. Start at the nose, follow the
// heart-shaped inset around the face, then wrap the outer rings around the back.
const radius = (y: number) => (1 - 0.29 * y - 0.06 * y * y) * 0.84;
const depth = (x: number, y: number) => 0.91 * Math.sqrt(radius(y) ** 2 * (1 - y * y) - x * x);
const inset = 0.045;
const palette = {
  sage: new Color('#8fbb9b'),
  amber: new Color('#edb565'),
  rose: new Color('#e78b85'),
  walnut: new Color('#8a6345'),
  honey: new Color('#b57732'),
};

function seedGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const segments = 80;
  const crown = new Color('#24663d');
  const belly = new Color('#17492b');
  const mint = new Color('#e2efe4');
  const edge = new Color('#a4bda3');
  const color = new Color();
  const rounded = (v: number) => Math.sign(v) * Math.abs(v) ** 0.82;

  for (let i = 0; i < segments; i++) {
    const angle = (i * 2 * Math.PI) / segments;
    const x = 0.635 * rounded(Math.cos(angle));
    const y =
      0.43 * rounded(Math.sin(angle)) -
      0.088 -
      (Math.sin(angle) > 0 ? 0.107 * Math.exp(-35 * x * x) : 0);
    const azimuth = Math.atan2(y, x / radius(y));
    const polar = Math.asin(Math.hypot(x / radius(y), y));

    // A rolled green lip rises just above the mint insert.
    for (let row = 0; row <= 60; row++) {
      if (row <= 16) {
        const t = row / 16;
        positions.push(x * t, y * t, depth(x * t, y * t) - inset);
        color.copy(row === 16 ? edge : mint);
      } else {
        const t = (row - 17) / 43;
        const a = polar + (Math.PI - polar) * t;
        const h = Math.sin(a) * Math.sin(azimuth);
        const r = radius(h);
        const lip = row === 17 ? -inset : row === 18 ? 0.014 : 0;
        positions.push(r * Math.sin(a) * Math.cos(azimuth), h, 0.91 * r * Math.cos(a) + lip);
        color.copy(belly).lerp(crown, (h + 1) / 2);
        if (row === 17) color.multiplyScalar(0.45);
      }
      colors.push(color.r, color.g, color.b);
      if (row === 0 || row === 17) continue;
      const a = i * 61 + row;
      const b = ((i + 1) % segments) * 61 + row;
      indices.push(a - 1, a, b, a - 1, b, b - 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function leafGeometry() {
  const geometry = new SphereGeometry(1, 32, 20);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i);
    const taper = 1 + 0.24 * y - 0.32 * y * y;
    const x = points.getX(i) * taper;
    // Fold the blade along the vein and draw the lower pole into a point.
    points.setXYZ(
      i,
      0.218 * x,
      0.29 * y,
      points.getZ(i) * 0.077 * taper + 0.055 * Math.abs(x) - 0.034 * y * y
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createTaka() {
  const root = new Group();
  const head = new Group();
  root.add(head);

  const sphere = new SphereGeometry(1, 24, 16);
  const green = new MeshStandardMaterial({ color: '#24663d', roughness: 0.5 });
  const feet = new MeshStandardMaterial({ color: '#19482c', roughness: 0.6 });
  const sage = new MeshStandardMaterial({ color: '#58986d', roughness: 0.6 });
  const vein = new MeshStandardMaterial({ color: '#48845b', roughness: 0.64 });
  const wood = new MeshStandardMaterial({ color: palette.walnut, roughness: 0.65 });
  const ink = new MeshStandardMaterial({ color: '#122b1c', roughness: 0.58 });
  const gloss = new MeshPhysicalMaterial({
    color: '#122b1c',
    roughness: 0.35,
    clearcoat: 0.12,
    specularIntensity: 0.42,
    envMapIntensity: 0.13,
  });
  const shine = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const blush = new MeshStandardMaterial({ color: palette.sage, roughness: 0.8 });

  function part(
    parent: Object3D,
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0
  ) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function oval(
    parent: Object3D,
    material: Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    thickness: number
  ) {
    const mesh = part(parent, sphere, material, x, y, z);
    mesh.scale.set(width, height, thickness);
    return mesh;
  }

  part(
    head,
    seedGeometry(),
    new MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.56,
      clearcoat: 0.13,
      clearcoatRoughness: 0.55,
    })
  );

  const smile = part(
    head,
    new TubeGeometry(
      new QuadraticBezierCurve3(
        new Vector3(-0.137, 0.034, -0.014),
        new Vector3(0, -0.11, 0.014),
        new Vector3(0.137, 0.034, -0.014)
      ),
      24,
      0.023,
      8,
      false
    ),
    ink,
    0,
    -0.195,
    depth(0, -0.195) - inset + 0.009
  );
  const mouth = oval(head, ink, 0, -0.22, depth(0, -0.22) - inset, 0.065, 0.08, 0.026);

  part(head, new CapsuleGeometry(0.08, 0.54, 6, 20), green, 0, 1.19);
  oval(head, green, 0, 1.465, 0, 0.091, 0.092, 0.091);
  const beam = new Group();
  head.add(beam);
  beam.position.set(0, 1.37, -0.025);
  part(beam, new CapsuleGeometry(0.066, 1.76, 6, 20), wood).rotation.z = Math.PI / 2;
  const blade = leafGeometry();
  const loop = new TorusGeometry(0.091, 0.039, 10, 24);
  const rib = new TubeGeometry(
    new QuadraticBezierCurve3(
      new Vector3(0, 0.43, 0.005),
      new Vector3(0, 0.2, 0.098),
      new Vector3(0, -0.09, 0.073)
    ),
    16,
    0.022,
    8,
    false
  );

  const crescent = new TubeGeometry(
    new QuadraticBezierCurve3(
      new Vector3(-0.092, -0.025, 0.01),
      new Vector3(0, 0.093, 0.01),
      new Vector3(0.092, -0.025, 0.01)
    ),
    12,
    0.021,
    8,
    false
  );
  const sides = [-1, 1].map(side => {
    const foot = oval(root, feet, side * 0.365, -0.975, 0.09, 0.19, 0.118, 0.23);
    foot.rotation.z = -side * 0.12;
    oval(smile, ink, side * 0.137, 0.034, -0.014, 0.023, 0.023, 0.023);

    const eye = new Group();
    head.add(eye);
    const iris = new Group();
    eye.add(iris);
    oval(iris, gloss, 0, 0, 0, 0.088, 0.12, 0.057);
    oval(iris, shine, -0.024, 0.046, 0.052, 0.022, 0.026, 0.012);
    oval(iris, shine, 0.023, 0.016, 0.057, 0.009, 0.009, 0.007);
    const lid = part(eye, crescent, ink);
    lid.visible = false;
    const cheek = oval(
      head,
      blush,
      side * 0.46,
      -0.2,
      depth(0.46, -0.2) - inset,
      0.112,
      0.065,
      0.018
    );
    cheek.rotation.y = side * 0.54;
    const brow = part(
      head,
      new CapsuleGeometry(0.024, 0.135, 4, 12),
      ink,
      side * 0.335,
      0.18,
      depth(0.335, 0.18) - inset + 0.011
    );
    brow.rotation.order = 'YXZ';
    brow.rotation.y = side * 0.43;
    brow.rotation.x = -0.37;

    const hanger = new Group();
    beam.add(hanger);
    hanger.position.x = 0.77 * side;
    part(hanger, loop, sage).rotation.y = Math.PI / 2;
    const leaf = new Group();
    hanger.add(leaf);
    leaf.position.set(0, -0.105, 0.075);
    part(leaf, blade, sage, 0, -0.39, 0);
    part(leaf, rib, vein, 0, -0.39, 0);
    return { eye, iris, lid, brow, leaf, hanger, foot, side };
  });

  return { root, head, beam, sides, wood, blush, smile, mouth, palette, positionEye };
}

export function positionEye(eye: Group, x: number, y: number) {
  eye.position.set(x, y, depth(x, y) - inset + 0.012);
  eye.rotation.y = x * 1.04;
}
