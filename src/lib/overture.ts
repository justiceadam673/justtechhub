/**
 * Reads Overture Maps, an open map published as large files on Amazon S3. Each file is split into groups of places
 * that lie close together, so a search downloads only the few groups around a town.
 */
import { zstdDecompressSync } from "node:zlib";
import { type AsyncBuffer, type FileMetaData, parquetMetadata, parquetReadObjects } from "hyparquet";

export const OVERTURE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/";

export interface Box {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** Where to find one group of places, and the area it covers. */
export interface Part extends Box {
  key: string;
  size: number;
  group: number;
}

const compressors = {
  ZSTD: (input: Uint8Array) => {
    const out = zstdDecompressSync(input);
    return new Uint8Array(out.buffer, out.byteOffset, out.length);
  },
};

async function get(path: string, signal: AbortSignal, range?: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(OVERTURE + path, { headers: range ? { Range: range } : {}, signal, cache: "no-store" });
      if (!response.ok) throw new Error(`Overture Maps answered ${response.status} for ${path}`);
      return response;
    } catch (error) {
      if (attempt === 3 || signal.aborted) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
}

export const overlaps = (a: Box, b: Box) => a.west <= b.east && a.east >= b.west && a.south <= b.north && a.north >= b.south;

export async function latestRelease(signal: AbortSignal): Promise<string> {
  const list = await (await get("?list-type=2&prefix=release/&delimiter=/", signal)).text();
  const releases = [...list.matchAll(/<Prefix>release\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1]).sort();
  if (!releases.length) throw new Error("Overture Maps lists no releases");
  return releases.at(-1)!;
}

export async function listFiles(release: string, folder: string, signal: AbortSignal) {
  const list = await (await get(`?list-type=2&prefix=release/${release}/${folder}/`, signal)).text();
  const files = [...list.matchAll(/<Key>([^<]+\.parquet)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)].map((m) => ({ key: m[1], size: Number(m[2]) }));
  if (!files.length) throw new Error(`Overture Maps lists no files in ${folder}`);
  return files;
}

const openFile = (file: { key: string; size: number }, signal: AbortSignal): AsyncBuffer => ({
  byteLength: file.size,
  slice: async (start, end = file.size) => (await get(file.key, signal, `bytes=${start}-${end - 1}`)).arrayBuffer(),
});

/** A file's own index sits at its end: the index, then its length, then four letters. */
export async function readIndex(file: { key: string; size: number }, signal: AbortSignal): Promise<FileMetaData> {
  const buffer = openFile(file, signal);
  const length = new DataView(await buffer.slice(file.size - 8, file.size)).getUint32(0, true);
  return parquetMetadata(await buffer.slice(file.size - 8 - length, file.size));
}

export function readParts(file: { key: string; size: number }, index: FileMetaData): Part[] {
  return index.row_groups.map((row, group) => {
    const edge = (name: string, side: "min_value" | "max_value") => {
      const value = row.columns.find((c) => c.meta_data?.path_in_schema.join(".") === `bbox.${name}`)?.meta_data?.statistics?.[side];
      if (typeof value !== "number") throw new Error(`Overture Maps no longer says where the places in ${file.key} are`);
      return value;
    };
    return {
      ...file,
      group,
      west: edge("xmin", "min_value"),
      east: edge("xmax", "max_value"),
      south: edge("ymin", "min_value"),
      north: edge("ymax", "max_value"),
    };
  });
}

export async function readRows<Row>(file: { key: string; size: number }, index: FileMetaData, groups: number[], columns: string[], signal: AbortSignal) {
  const starts: number[] = [];
  let row = 0;
  for (const group of index.row_groups) {
    starts.push(row);
    row += Number(group.num_rows);
  }
  const buffer = openFile(file, signal);
  const read = await Promise.all(
    groups.map((g) =>
      parquetReadObjects({
        file: buffer,
        metadata: index,
        compressors,
        columns,
        rowStart: starts[g],
        rowEnd: starts[g] + Number(index.row_groups[g].num_rows),
      }),
    ),
  );
  return read.flat() as Row[];
}
