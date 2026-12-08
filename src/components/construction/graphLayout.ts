import type { ConstructionGroup } from '../../api/types';

/*
 * Where the construction graph draws each group and each line between them. The groups that are not defect blocks run
 * in a trunk from left to right; each block sits one column after its parent, above or below the trunk, and joins the
 * group that merges it. Blocks whose parent comes later take the lanes nearer the trunk, and a block in an outer lane
 * meets the merging group further right, so the lines of one side never cross.
 */

/** The width of a group's card, the room between two columns and between two lanes, and where a line meets a card, in pixels. */
export const NODE_WIDTH = 200;
const COLUMN_GAP = 56;
const LANE_GAP = 40;
const ATTACH = 22;

export interface PlacedGroup {
  group: ConstructionGroup;
  x: number;
  y: number;
  height: number;
}

export interface GraphLayout {
  width: number;
  height: number;
  nodes: PlacedGroup[];

  /** Each line as the corners it turns at, from the parent to the child */
  lines: { id: string; points: [number, number][] }[];
}

/** Lays out the groups; `heightOf` gives each card's height, which grows when it lists its commits. */
export function layoutGraph(groups: ConstructionGroup[], heightOf: (group: ConstructionGroup) => number): GraphLayout {
  const byId = new Map(groups.map(group => [group.id, group]));
  const columns = new Map<string, number>();
  const columnOf = (group: ConstructionGroup): number => {
    const known = columns.get(group.id);
    if (known !== undefined) {
      return known;
    }
    const column = group.parents.length === 0 ? 0 : Math.max(...group.parents.map(id => columnOf(groupNamed(byId, id)))) + 1;
    columns.set(group.id, column);
    return column;
  };
  groups.forEach(columnOf);

  // Blocks whose parent comes later lie nearer the trunk; they alternate above and below it.
  const blocks = groups.filter(group => group.kind === 'block').sort((a, b) => columnOf(b) - columnOf(a));
  const lanes = new Map<string, number>(groups.map(group => [group.id, 0]));
  blocks.forEach((block, index) => lanes.set(block.id, (index % 2 === 0 ? -1 : 1) * (Math.floor(index / 2) + 1)));

  const laneHeights = new Map<number, number>();
  for (const group of groups) {
    const lane = lanes.get(group.id) ?? 0;
    laneHeights.set(lane, Math.max(laneHeights.get(lane) ?? 0, heightOf(group)));
  }
  const laneNumbers = [...laneHeights.keys()].sort((a, b) => a - b);
  const laneTops = new Map<number, number>();
  let top = 0;
  for (const lane of laneNumbers) {
    laneTops.set(lane, top);
    top += (laneHeights.get(lane) ?? 0) + LANE_GAP;
  }

  const nodes = groups.map(group => ({
    group,
    x: columnOf(group) * (NODE_WIDTH + COLUMN_GAP),
    y: laneTops.get(lanes.get(group.id) ?? 0) ?? 0,
    height: heightOf(group),
  }));
  const placed = new Map(nodes.map(node => [node.group.id, node]));
  const trunkTop = laneTops.get(0) ?? 0;

  // A block meets the group that merges it at a point along that card's edge: the outer its lane, the further right.
  const entryOf = (child: PlacedGroup, block: ConstructionGroup): number => {
    const lane = lanes.get(block.id) ?? 0;
    const sameSide = child.group.parents
      .map(id => groupNamed(byId, id))
      .filter(parent => Math.sign(lanes.get(parent.id) ?? 0) === Math.sign(lane) && lane !== 0)
      .map(parent => Math.abs(lanes.get(parent.id) ?? 0))
      .sort((a, b) => a - b);
    const rank = sameSide.indexOf(Math.abs(lane));
    return child.x + (NODE_WIDTH * (rank + 1)) / (sameSide.length + 1);
  };

  const lines = groups.flatMap(child => child.parents.map(parentId => {
    const from = placedNamed(placed, parentId);
    const to = placedNamed(placed, child.id);
    const fromLane = lanes.get(parentId) ?? 0;
    const toLane = lanes.get(child.id) ?? 0;
    const start: [number, number] = [from.x + NODE_WIDTH, from.y + ATTACH];
    let points: [number, number][];
    if (fromLane === toLane) {
      points = [start, [to.x, to.y + ATTACH]];
    } else if (toLane !== 0) {
      // Out to a block: along the parent's lane, then across to the block's lane just before it.
      const turn = to.x - COLUMN_GAP / 2;
      points = [start, [turn, start[1]], [turn, to.y + ATTACH], [to.x, to.y + ATTACH]];
    } else {
      // Back from a block: along its lane, then into the merging card from above or below.
      const entry = entryOf(to, from.group);
      points = [start, [entry, start[1]], [entry, fromLane < 0 ? trunkTop : trunkTop + to.height]];
    }
    return { id: `${parentId}-${child.id}`, points };
  }));

  return {
    width: Math.max(...nodes.map(node => node.x + NODE_WIDTH)),
    height: top - LANE_GAP,
    nodes,
    lines,
  };
}

function groupNamed(byId: Map<string, ConstructionGroup>, id: string): ConstructionGroup {
  const group = byId.get(id);
  if (!group) {
    throw new Error(`construction group names a parent ${id} it does not have`);
  }
  return group;
}

function placedNamed(placed: Map<string, PlacedGroup>, id: string): PlacedGroup {
  const node = placed.get(id);
  if (!node) {
    throw new Error(`construction graph has no group ${id}`);
  }
  return node;
}
