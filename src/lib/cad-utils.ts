// cad-utils.ts - CAD utilities, defaults, and helper functions

import { Point2D, CADEntity, Layer, MachineSettings, GCodeSettings, CADProfile } from '@/components/foamcut/CADTypes';

export function generateId(): string {
  return 'fc_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

// ==================== DEFAULT SETTINGS ====================

export const DEFAULT_LAYERS: Layer[] = [
  { id: 'layer_default', name: 'الطبقة ٠', color: '#ffffff', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
  { id: 'layer_1', name: 'الطبقة ١', color: '#f59e0b', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
  { id: 'layer_2', name: 'الطبقة ٢', color: '#22c55e', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
  { id: 'layer_3', name: 'الطبقة ٣', color: '#3b82f6', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
  { id: 'layer_4', name: 'الطبقة ٤', color: '#ef4444', visible: true, locked: false, lineWidth: 1, lineType: 'dashed' },
  { id: 'layer_construction', name: 'بناء', color: '#888888', visible: true, locked: false, lineWidth: 0.5, lineType: 'dashed' },
];

export const DEFAULT_MACHINE_SETTINGS: MachineSettings = {
  workWidth: 1200,
  workHeight: 600,
  workDepth: 1000,
  maxFeedRate: 6000,
  defaultFeedRate: 2000,
  rapidFeedRate: 5000,
  wireHeat: 150,
  acceleration: 500,
  stepsPerMmX: 80,
  stepsPerMmY: 80,
  stepsPerMmU: 80,
  stepsPerMmV: 80,
};

export const DEFAULT_GCODE_SETTINGS: GCodeSettings = {
  safeHeight: 50,
  plungeRate: 500,
  cutFeedRate: 2000,
  rapidRate: 5000,
  spindleOn: true,
  coolantOn: false,
  preheatTime: 2,
  units: 'mm',
  arcResolution: 1.0,
  enableKerf: false,
  kerfWidth: 0.5,
};

export function createDefaultProfile(type: 'xy' | 'uv'): CADProfile {
  return {
    id: generateId(),
    name: type === 'xy' ? 'ملف X-Y (يسار)' : 'ملف U-V (يمين)',
    type,
    entities: [],
    layers: DEFAULT_LAYERS.map(l => ({ ...l })),
    viewport: { offsetX: 0, offsetY: 0, zoom: 1 },
  };
}

// ==================== GEOMETRY UTILITIES ====================

export function distanceBetween(a: Point2D, b: Point2D): number {
  return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
}

export function midpoint(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function angleBetween(a: Point2D, b: Point2D): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function normalizeAngle(angle: number): number {
  while (angle < 0) angle += Math.PI * 2;
  while (angle >= Math.PI * 2) angle -= Math.PI * 2;
  return angle;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ==================== COORDINATE TRANSFORMS ====================

export function worldToScreen(
  worldPoint: Point2D,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  canvasWidth: number,
  canvasHeight: number
): Point2D {
  return {
    x: (worldPoint.x - viewport.offsetX) * viewport.zoom + canvasWidth / 2,
    y: -(worldPoint.y - viewport.offsetY) * viewport.zoom + canvasHeight / 2,
  };
}

export function screenToWorld(
  screenPoint: Point2D,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  canvasWidth: number,
  canvasHeight: number
): Point2D {
  return {
    x: (screenPoint.x - canvasWidth / 2) / viewport.zoom + viewport.offsetX,
    y: -(screenPoint.y - canvasHeight / 2) / viewport.zoom + viewport.offsetY,
  };
}

// ==================== ENTITY BOUNDS ====================

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function getEntityBounds(entity: CADEntity): BoundingBox | null {
  switch (entity.type) {
    case 'line':
      return {
        minX: Math.min(entity.start.x, entity.end.x),
        minY: Math.min(entity.start.y, entity.end.y),
        maxX: Math.max(entity.start.x, entity.end.x),
        maxY: Math.max(entity.start.y, entity.end.y),
      };
    case 'polyline': {
      if (entity.points.length === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of entity.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      return { minX, minY, maxX, maxY };
    }
    case 'arc': {
      const startRad = normalizeAngle(entity.startAngle);
      const endRad = normalizeAngle(entity.endAngle);
      const points: Point2D[] = [
        {
          x: entity.center.x + entity.radius * Math.cos(startRad),
          y: entity.center.y + entity.radius * Math.sin(startRad),
        },
        {
          x: entity.center.x + entity.radius * Math.cos(endRad),
          y: entity.center.y + entity.radius * Math.sin(endRad),
        },
      ];
      if (endRad < startRad) {
        for (let a = startRad; a < startRad + Math.PI * 2; a += Math.PI / 4) {
          if (a >= startRad || a <= endRad + Math.PI * 2) {
            const na = normalizeAngle(a);
            if (na >= startRad || na <= endRad) {
              points.push({
                x: entity.center.x + entity.radius * Math.cos(na),
                y: entity.center.y + entity.radius * Math.sin(na),
              });
            }
          }
        }
      }
      const cardinalAngles = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
      for (const a of cardinalAngles) {
        if (isAngleInArc(a, startRad, endRad)) {
          points.push({
            x: entity.center.x + entity.radius * Math.cos(a),
            y: entity.center.y + entity.radius * Math.sin(a),
          });
        }
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      return { minX, minY, maxX, maxY };
    }
    case 'circle':
      return {
        minX: entity.center.x - entity.radius,
        minY: entity.center.y - entity.radius,
        maxX: entity.center.x + entity.radius,
        maxY: entity.center.y + entity.radius,
      };
    case 'rectangle':
      return {
        minX: Math.min(entity.start.x, entity.end.x),
        minY: Math.min(entity.start.y, entity.end.y),
        maxX: Math.max(entity.start.x, entity.end.x),
        maxY: Math.max(entity.start.y, entity.end.y),
      };
    case 'ellipse':
      return {
        minX: entity.center.x - entity.radiusX,
        minY: entity.center.y - entity.radiusY,
        maxX: entity.center.x + entity.radiusX,
        maxY: entity.center.y + entity.radiusY,
      };
    case 'spline': {
      if (entity.controlPoints.length === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of entity.controlPoints) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      return { minX, minY, maxX, maxY };
    }
    case 'text': {
      const approxWidth = entity.content.length * entity.fontSize * 0.6;
      return {
        minX: entity.position.x,
        minY: entity.position.y - entity.fontSize,
        maxX: entity.position.x + approxWidth,
        maxY: entity.position.y,
      };
    }
    default:
      return null;
  }
}

function isAngleInArc(angle: number, startAngle: number, endAngle: number): boolean {
  const a = normalizeAngle(angle);
  const s = normalizeAngle(startAngle);
  const e = normalizeAngle(endAngle);
  if (s <= e) {
    return a >= s && a <= e;
  } else {
    return a >= s || a <= e;
  }
}

// ==================== ENTITY TO POLYLINE POINTS ====================

export function entityToPolylinePoints(entity: CADEntity, resolution: number = 1.0): Point2D[] {
  switch (entity.type) {
    case 'line':
      return [{ ...entity.start }, { ...entity.end }];

    case 'polyline':
      return entity.points.map(p => ({ ...p }));

    case 'rectangle': {
      const { start, end, cornerRadius } = entity;
      const x1 = Math.min(start.x, end.x);
      const y1 = Math.min(start.y, end.y);
      const x2 = Math.max(start.x, end.x);
      const y2 = Math.max(start.y, end.y);
      if (cornerRadius <= 0) {
        return [
          { x: x1, y: y1 },
          { x: x2, y: y1 },
          { x: x2, y: y2 },
          { x: x1, y: y2 },
          { x: x1, y: y1 },
        ];
      }
      const cr = Math.min(cornerRadius, (x2 - x1) / 2, (y2 - y1) / 2);
      const pts: Point2D[] = [];
      const steps = Math.max(4, Math.round(Math.PI * 2 * cr * resolution / 2));
      // bottom-right corner
      for (let i = 0; i <= steps; i++) {
        const a = (Math.PI * 1.5 * i) / steps + Math.PI;
        pts.push({ x: x2 - cr + cr * Math.cos(a), y: y1 + cr + cr * Math.sin(a) });
      }
      // bottom-left corner
      for (let i = 0; i <= steps; i++) {
        const a = (Math.PI * 0.5 * i) / steps + Math.PI * 1.5;
        pts.push({ x: x1 + cr + cr * Math.cos(a), y: y1 + cr + cr * Math.sin(a) });
      }
      // top-left corner
      for (let i = 0; i <= steps; i++) {
        const a = (Math.PI * 0.5 * i) / steps + Math.PI;
        pts.push({ x: x1 + cr + cr * Math.cos(a), y: y2 - cr + cr * Math.sin(a) });
      }
      // top-right corner
      for (let i = 0; i <= steps; i++) {
        const a = (Math.PI * 0.5 * i) / steps + Math.PI * 0.5;
        pts.push({ x: x2 - cr + cr * Math.cos(a), y: y2 - cr + cr * Math.sin(a) });
      }
      pts.push({ ...pts[0] });
      return pts;
    }

    case 'circle': {
      const { center, radius } = entity;
      const circumference = 2 * Math.PI * radius;
      const steps = Math.max(16, Math.round(circumference * resolution));
      const pts: Point2D[] = [];
      for (let i = 0; i < steps; i++) {
        const a = (2 * Math.PI * i) / steps;
        pts.push({ x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) });
      }
      pts.push({ ...pts[0] });
      return pts;
    }

    case 'arc': {
      const { center, radius, startAngle, endAngle } = entity;
      const arcLength = Math.abs(endAngle - startAngle) * radius;
      const steps = Math.max(8, Math.round(arcLength * resolution));
      const pts: Point2D[] = [];
      const dir = endAngle > startAngle ? 1 : -1;
      const totalAngle = Math.abs(endAngle - startAngle);
      for (let i = 0; i <= steps; i++) {
        const a = startAngle + (totalAngle * i * dir) / steps;
        pts.push({ x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) });
      }
      return pts;
    }

    case 'ellipse': {
      const { center, radiusX, radiusY, rotation } = entity;
      const circumference = Math.PI * (3 * (radiusX + radiusY) - Math.sqrt((3 * radiusX + radiusY) * (radiusX + 3 * radiusY)));
      const steps = Math.max(24, Math.round(circumference * resolution));
      const pts: Point2D[] = [];
      const cosR = Math.cos(rotation);
      const sinR = Math.sin(rotation);
      for (let i = 0; i < steps; i++) {
        const a = (2 * Math.PI * i) / steps;
        const ex = radiusX * Math.cos(a);
        const ey = radiusY * Math.sin(a);
        pts.push({
          x: center.x + ex * cosR - ey * sinR,
          y: center.y + ex * sinR + ey * cosR,
        });
      }
      pts.push({ ...pts[0] });
      return pts;
    }

    case 'spline': {
      const { controlPoints, tension } = entity;
      if (controlPoints.length < 2) return controlPoints.map(p => ({ ...p }));
      return catmullRomToPoints(controlPoints, tension, resolution);
    }

    case 'text':
      return [];

    default:
      return [];
  }
}

function catmullRomToPoints(controlPoints: Point2D[], tension: number, resolution: number): Point2D[] {
  const points: Point2D[] = [];
  const t = clamp(tension, 0, 1);
  const segments = 20;

  for (let i = 0; i < controlPoints.length - 1; i++) {
    const p0 = controlPoints[Math.max(0, i - 1)];
    const p1 = controlPoints[i];
    const p2 = controlPoints[Math.min(controlPoints.length - 1, i + 1)];
    const p3 = controlPoints[Math.min(controlPoints.length - 1, i + 2)];

    for (let s = 0; s <= segments; s++) {
      const st = s / segments;
      const st2 = st * st;
      const st3 = st2 * st;

      const x =
        0.5 * ((2 * p1.x) +
          (-p0.x + p2.x) * st * (1 - t) +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * st2 * (1 - t) +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * st3);

      const y =
        0.5 * ((2 * p1.y) +
          (-p0.y + p2.y) * st * (1 - t) +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * st2 * (1 - t) +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * st3);

      points.push({ x, y });
    }
  }

  return points;
}

// ==================== CLONE ENTITY ====================

export function cloneEntity(entity: CADEntity): CADEntity {
  return JSON.parse(JSON.stringify(entity));
}

// ==================== SNAP FUNCTIONS ====================

export interface SnapResult {
  point: Point2D;
  type: string;
  entity?: CADEntity;
}

export function snapToGrid(point: Point2D, gridSize: number): SnapResult {
  const snapped = {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize,
  };
  return { point: snapped, type: 'شبكة' };
}

export function snapToEntityEndpoints(
  point: Point2D,
  entities: CADEntity[],
  threshold: number
): SnapResult | null {
  let closest: SnapResult | null = null;
  let minDist = threshold;

  for (const entity of entities) {
    const endpoints = getEntityEndpoints(entity);
    for (const ep of endpoints) {
      const dist = distanceBetween(point, ep);
      if (dist < minDist) {
        minDist = dist;
        closest = { point: ep, type: 'نقطة نهاية', entity };
      }
    }
  }

  return closest;
}

export function snapToEntityMidpoints(
  point: Point2D,
  entities: CADEntity[],
  threshold: number
): SnapResult | null {
  let closest: SnapResult | null = null;
  let minDist = threshold;

  for (const entity of entities) {
    const mids = getEntityMidpoints(entity);
    for (const mp of mids) {
      const dist = distanceBetween(point, mp);
      if (dist < minDist) {
        minDist = dist;
        closest = { point: mp, type: 'نقطة وسط', entity };
      }
    }
  }

  return closest;
}

export function snapToEntityCenters(
  point: Point2D,
  entities: CADEntity[],
  threshold: number
): SnapResult | null {
  let closest: SnapResult | null = null;
  let minDist = threshold;

  for (const entity of entities) {
    if (entity.type === 'circle' || entity.type === 'arc' || entity.type === 'ellipse') {
      const center = getEntityCenter(entity);
      if (center) {
        const dist = distanceBetween(point, center);
        if (dist < minDist) {
          minDist = dist;
          closest = { point: center, type: 'مركز', entity };
        }
      }
    }
  }

  return closest;
}

export function snapToNearestEntity(
  point: Point2D,
  entities: CADEntity[],
  threshold: number
): SnapResult | null {
  let closest: SnapResult | null = null;
  let minDist = threshold;

  for (const entity of entities) {
    const nearest = nearestPointOnEntity(point, entity);
    if (nearest) {
      const dist = distanceBetween(point, nearest);
      if (dist < minDist) {
        minDist = dist;
        closest = { point: nearest, type: 'أقرب نقطة', entity };
      }
    }
  }

  return closest;
}

// ==================== HIT TEST ====================

export function hitTest(point: Point2D, entity: CADEntity, threshold: number): boolean {
  switch (entity.type) {
    case 'line': {
      const dist = pointToLineDistance(point, entity.start, entity.end);
      return dist <= threshold;
    }
    case 'polyline': {
      for (let i = 0; i < entity.points.length - 1; i++) {
        const dist = pointToLineDistance(point, entity.points[i], entity.points[i + 1]);
        if (dist <= threshold) return true;
      }
      if (entity.closed && entity.points.length > 2) {
        const dist = pointToLineDistance(point, entity.points[entity.points.length - 1], entity.points[0]);
        if (dist <= threshold) return true;
      }
      return false;
    }
    case 'arc': {
      const distToCenter = distanceBetween(point, entity.center);
      if (Math.abs(distToCenter - entity.radius) <= threshold) {
        const angle = Math.atan2(point.y - entity.center.y, point.x - entity.center.x);
        return isAngleInArc(angle, entity.startAngle, entity.endAngle);
      }
      return false;
    }
    case 'circle': {
      const dist = Math.abs(distanceBetween(point, entity.center) - entity.radius);
      return dist <= threshold;
    }
    case 'rectangle': {
      const x1 = Math.min(entity.start.x, entity.end.x);
      const y1 = Math.min(entity.start.y, entity.end.y);
      const x2 = Math.max(entity.start.x, entity.end.x);
      const y2 = Math.max(entity.start.y, entity.end.y);
      const corners = [
        { x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }, { x: x1, y: y1 },
      ];
      for (let i = 0; i < corners.length - 1; i++) {
        const dist = pointToLineDistance(point, corners[i], corners[i + 1]);
        if (dist <= threshold) return true;
      }
      return false;
    }
    case 'ellipse': {
      const dx = point.x - entity.center.x;
      const dy = point.y - entity.center.y;
      const cosR = Math.cos(-entity.rotation);
      const sinR = Math.sin(-entity.rotation);
      const rx = dx * cosR - dy * sinR;
      const ry = dx * sinR + dy * cosR;
      const normalizedDist = (rx * rx) / (entity.radiusX * entity.radiusX) + (ry * ry) / (entity.radiusY * entity.radiusY);
      return Math.abs(Math.sqrt(normalizedDist) - 1) <= threshold / Math.min(entity.radiusX, entity.radiusY);
    }
    case 'spline': {
      const pts = entityToPolylinePoints(entity);
      for (let i = 0; i < pts.length - 1; i++) {
        const dist = pointToLineDistance(point, pts[i], pts[i + 1]);
        if (dist <= threshold) return true;
      }
      return false;
    }
    case 'text': {
      const bounds = getEntityBounds(entity);
      if (!bounds) return false;
      return point.x >= bounds.minX && point.x <= bounds.maxX && point.y >= bounds.minY && point.y <= bounds.maxY;
    }
    default:
      return false;
  }
}

export function pointToLineDistance(point: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return distanceBetween(point, a);
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq;
  t = clamp(t, 0, 1);
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return distanceBetween(point, { x: projX, y: projY });
}

// ==================== ENTITY HELPERS ====================

function getEntityEndpoints(entity: CADEntity): Point2D[] {
  switch (entity.type) {
    case 'line':
      return [{ ...entity.start }, { ...entity.end }];
    case 'polyline':
      return entity.points.length > 0 ? [{ ...entity.points[0] }, { ...entity.points[entity.points.length - 1] }] : [];
    case 'rectangle':
      return [{ ...entity.start }, { ...entity.end }];
    case 'arc': {
      return [
        { x: entity.center.x + entity.radius * Math.cos(entity.startAngle), y: entity.center.y + entity.radius * Math.sin(entity.startAngle) },
        { x: entity.center.x + entity.radius * Math.cos(entity.endAngle), y: entity.center.y + entity.radius * Math.sin(entity.endAngle) },
      ];
    }
    case 'spline':
      return entity.controlPoints.length > 0 ? [{ ...entity.controlPoints[0] }, { ...entity.controlPoints[entity.controlPoints.length - 1] }] : [];
    default:
      return [];
  }
}

function getEntityMidpoints(entity: CADEntity): Point2D[] {
  switch (entity.type) {
    case 'line':
      return [midpoint(entity.start, entity.end)];
    case 'polyline': {
      const mids: Point2D[] = [];
      for (let i = 0; i < entity.points.length - 1; i++) {
        mids.push(midpoint(entity.points[i], entity.points[i + 1]));
      }
      return mids;
    }
    case 'rectangle':
      return [midpoint(entity.start, entity.end)];
    default:
      return [];
  }
}

function getEntityCenter(entity: CADEntity): Point2D | null {
  switch (entity.type) {
    case 'circle':
    case 'arc':
    case 'ellipse':
      return { ...entity.center };
    default:
      return null;
  }
}

function nearestPointOnEntity(point: Point2D, entity: CADEntity): Point2D | null {
  switch (entity.type) {
    case 'line': {
      const dx = entity.end.x - entity.start.x;
      const dy = entity.end.y - entity.start.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return { ...entity.start };
      let t = ((point.x - entity.start.x) * dx + (point.y - entity.start.y) * dy) / lenSq;
      t = clamp(t, 0, 1);
      return { x: entity.start.x + t * dx, y: entity.start.y + t * dy };
    }
    case 'polyline': {
      let closest: Point2D | null = null;
      let minDist = Infinity;
      const pts = entity.closed ? [...entity.points, entity.points[0]] : entity.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const np = nearestPointOnLineSegment(point, pts[i], pts[i + 1]);
        const dist = distanceBetween(point, np);
        if (dist < minDist) {
          minDist = dist;
          closest = np;
        }
      }
      return closest;
    }
    case 'circle': {
      const dx = point.x - entity.center.x;
      const dy = point.y - entity.center.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist === 0) return { x: entity.center.x + entity.radius, y: entity.center.y };
      return {
        x: entity.center.x + (dx / dist) * entity.radius,
        y: entity.center.y + (dy / dist) * entity.radius,
      };
    }
    default: {
      const pts = entityToPolylinePoints(entity);
      if (pts.length === 0) return null;
      let closest: Point2D | null = null;
      let minDist = Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const np = nearestPointOnLineSegment(point, pts[i], pts[i + 1]);
        const dist = distanceBetween(point, np);
        if (dist < minDist) {
          minDist = dist;
          closest = np;
        }
      }
      return closest;
    }
  }
}

function nearestPointOnLineSegment(point: Point2D, a: Point2D, b: Point2D): Point2D {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { ...a };
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

// ==================== LINE STYLE HELPERS ====================

export function applyLineStyle(ctx: CanvasRenderingContext2D, lineType: string, lineWidth: number): void {
  ctx.lineWidth = lineWidth;
  ctx.setLineDash([]);
  switch (lineType) {
    case 'dashed':
      ctx.setLineDash([8, 4]);
      break;
    case 'dotted':
      ctx.setLineDash([2, 4]);
      break;
    case 'dashdot':
      ctx.setLineDash([8, 4, 2, 4]);
      break;
    default:
      ctx.setLineDash([]);
  }
}
