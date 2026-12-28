/** Where the pieces of a mesh lie, as whole numbers that the graphics card turns into fractions. */
export interface MeshData {
  /** x, y, z and an unused zero for each corner; 32767 stands for `VehicleMesh.extent` metres. */
  positions: Int16Array;
  /** Three for each triangle. */
  indices: Uint16Array;
}

export interface SurfaceData extends MeshData {
  /** x, y, z and an unused zero for each corner; 127 stands for 1. */
  normals: Int8Array;
  /** Two for each corner; 65535 stands for the far edge of the texture. */
  textureCoords: Uint16Array;
}

/** A vehicle in metres: x points ahead of its middle, y to its left, and z up from the ground. */
export interface VehicleMesh {
  extent: number;
  body: SurfaceData;
  /** The same shape with far fewer triangles, enough for the shadow. */
  shadow: MeshData;
}

/** The part of glTF 2.0 that `tools/blender/blacha/glb.py` writes. */
interface GltfDocument {
  nodes: readonly { name: string; mesh?: number; scale?: readonly number[] }[];
  meshes: readonly {
    primitives: readonly { attributes: Readonly<Record<string, number>>; indices: number }[];
  }[];
  accessors: readonly { bufferView: number; componentType: number }[];
  bufferViews: readonly { byteOffset: number; byteLength: number }[];
}

const GLTF_MAGIC = 0x46546c67;
const HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;
const ARRAY_TYPES = { 5120: Int8Array, 5122: Int16Array, 5123: Uint16Array } as const;
type ComponentType = keyof typeof ARRAY_TYPES;

export function parseVehicleMesh(file: ArrayBuffer): VehicleMesh {
  const { document, binaryStart } = readChunks(file);

  function read<Type extends ComponentType>(accessor: number | undefined, type: Type) {
    const { bufferView, componentType } = document.accessors[accessor ?? -1] ?? {};
    const view = document.bufferViews[bufferView ?? -1];
    if (!view || componentType !== type) throw new Error('The model lacks a part of its mesh');
    const start = binaryStart + view.byteOffset;
    const bytes = file.slice(start, start + view.byteLength);
    return new ARRAY_TYPES[type](bytes) as InstanceType<(typeof ARRAY_TYPES)[Type]>;
  }

  function meshOf(isWanted: (name: string) => boolean) {
    const node = document.nodes.find(({ name, mesh }) => mesh !== undefined && isWanted(name));
    const primitive = document.meshes[node?.mesh ?? -1]?.primitives[0];
    if (!node || !primitive) throw new Error('The model lacks a mesh');
    const positions = read(primitive.attributes.POSITION, 5122);
    const indices = read(primitive.indices, 5123);
    return { extent: node.scale?.[0] ?? 1, primitive, positions, indices };
  }

  const body = meshOf((name) => name !== 'shadow');
  const shadow = meshOf((name) => name === 'shadow');
  return {
    extent: body.extent,
    body: {
      positions: body.positions,
      indices: body.indices,
      normals: read(body.primitive.attributes.NORMAL, 5120),
      textureCoords: read(body.primitive.attributes.TEXCOORD_0, 5123),
    },
    shadow: { positions: shadow.positions, indices: shadow.indices },
  };
}

function readChunks(file: ArrayBuffer): { document: GltfDocument; binaryStart: number } {
  const view = new DataView(file);
  if (file.byteLength < HEADER_BYTES || view.getUint32(0, true) !== GLTF_MAGIC) {
    throw new Error('Not a .glb file');
  }
  const jsonStart = HEADER_BYTES + CHUNK_HEADER_BYTES;
  const json = new Uint8Array(file, jsonStart, view.getUint32(HEADER_BYTES, true));
  return {
    document: JSON.parse(new TextDecoder().decode(json)) as GltfDocument,
    binaryStart: jsonStart + json.byteLength + CHUNK_HEADER_BYTES,
  };
}
