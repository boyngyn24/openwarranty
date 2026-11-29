import { EDGES, NODES, type FlowEdge, type FlowNode } from './flowDef'

export const NW = 132
export const NH = 60
export const COLW = 204
export const PADX = 44
export const LANE_H = 116
export const GAP = 34
export const TOP = 20
export const LANE_COUNT = 7

export const WIDTH = PADX * 2 + 4 * COLW + NW
export const HEIGHT = TOP + LANE_COUNT * LANE_H + (LANE_COUNT - 1) * GAP + 24

export interface Box {
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
}

export function laneBand(i: number) {
  return { x: 14, y: TOP + i * (LANE_H + GAP), w: WIDTH - 28, h: LANE_H }
}

export function nodeBox(n: FlowNode): Box {
  const x = PADX + n.col * COLW
  const y = laneBand(n.lane).y + 46
  return { x, y, w: NW, h: NH, cx: x + NW / 2, cy: y + NH / 2 }
}

export interface Route {
  edge: FlowEdge
  pts: [number, number][]
  label: { x: number; y: number; anchor: 'middle' | 'start' }
}

const byId = new Map(NODES.map((n) => [n.id, n]))

function route(edge: FlowEdge): Route {
  const a = byId.get(edge.from) as FlowNode
  const b = byId.get(edge.to) as FlowNode
  const A = nodeBox(a)
  const B = nodeBox(b)

  if (a.lane === b.lane) {
    const right = b.col > a.col
    const sx = right ? A.x + A.w : A.x
    const ex = right ? B.x : B.x + B.w
    return { edge, pts: [[sx, A.cy], [ex, B.cy]], label: { x: (sx + ex) / 2, y: A.cy - 7, anchor: 'middle' } }
  }

  const sx = A.cx + (edge.fromDx ?? 0)
  const ex = B.cx + (edge.toDx ?? 0)
  const down = b.lane > a.lane
  const sy = down ? A.y + A.h : A.y
  const ey = down ? B.y : B.y + B.h
  // Horizontal run goes in the gap right above the target (down) or right below it (up), so it never crosses a lane's nodes.
  const gapY = down ? laneBand(b.lane).y - GAP / 2 : laneBand(b.lane).y + LANE_H + GAP / 2

  if (sx === ex) {
    return { edge, pts: [[sx, sy], [ex, ey]], label: { x: sx + 10, y: down ? gapY + 4 : gapY - 4, anchor: 'start' } }
  }
  return {
    edge,
    pts: [[sx, sy], [sx, gapY], [ex, gapY], [ex, ey]],
    label: { x: (sx + ex) / 2, y: gapY - 8, anchor: 'middle' },
  }
}

export const ROUTES: Route[] = EDGES.map(route)

/** Polyline with rounded corners, as an SVG path. */
export function toPath(pts: [number, number][], r = 12): string {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]
    const [cx, cy] = pts[i]
    const [nx, ny] = pts[i + 1]
    const l1 = Math.hypot(cx - px, cy - py)
    const l2 = Math.hypot(nx - cx, ny - cy)
    const rad = Math.min(r, l1 / 2, l2 / 2)
    const sx = cx - ((cx - px) / l1) * rad
    const sy = cy - ((cy - py) / l1) * rad
    const ex = cx + ((nx - cx) / l2) * rad
    const ey = cy + ((ny - cy) / l2) * rad
    d += ` L ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`
  }
  const last = pts[pts.length - 1]
  return `${d} L ${last[0]} ${last[1]}`
}
