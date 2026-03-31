// DXFParser.ts - Basic DXF import/export for the Foamcut CNC application

import { CADEntity, LineEntity, PolylineEntity, CircleEntity, ArcEntity, Layer } from './CADTypes';
import { generateId } from '@/lib/cad-utils';

interface DXFEntity {
  type: string;
  data: Record<number, string | number>;
}

interface DXFSection {
  name: string;
  entities: DXFEntity[];
  tables?: Record<string, unknown>;
}

function parseDXFLine(line: string): [number, string] | null {
  const groupCode = parseInt(line.trim());
  if (isNaN(groupCode)) return null;
  return [groupCode, line.trim()];
}

export function parseDXF(content: string): { entities: CADEntity[]; layers: Layer[] } {
  const lines = content.split(/\r?\n/);
  const entities: CADEntity[] = [];
  const layers: Layer[] = [{ id: 'layer_default', name: 'الطبقة ٠', color: '#ffffff', visible: true, locked: false, lineWidth: 1, lineType: 'solid' }];

  const sectionStack: string[] = [];
  let currentSection = '';
  let currentEntity: DXFEntity | null = null;
  let lastGroupCode = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line.trim() === '') continue;

    const parsed = parseDXFLine(line);
    if (!parsed) continue;

    // Every other line is a group code, the next is a value
    if (i + 1 >= lines.length) break;
    const valueLine = lines[i + 1].trim();
    i++;

    const groupCode = parsed[0];
    const value = valueLine;

    if (groupCode === 0 && value === 'SECTION') {
      continue;
    }
    if (groupCode === 0 && value === 'ENDSEC') {
      if (currentEntity) {
        const entity = convertDXFEntity(currentEntity);
        if (entity) entities.push(entity);
        currentEntity = null;
      }
      continue;
    }
    if (groupCode === 2 && lastGroupCode === 0) {
      currentSection = value.toUpperCase();
      continue;
    }

    if (currentSection === 'ENTITIES') {
      if (groupCode === 0) {
        if (currentEntity) {
          const entity = convertDXFEntity(currentEntity);
          if (entity) entities.push(entity);
        }
        currentEntity = { type: value.toUpperCase(), data: {} };
      } else if (currentEntity) {
        currentEntity.data[groupCode] = isNaN(Number(value)) ? value : Number(value);
      }
    }

    lastGroupCode = groupCode;
  }

  // Handle remaining entity
  if (currentEntity) {
    const entity = convertDXFEntity(currentEntity);
    if (entity) entities.push(entity);
  }

  return { entities, layers };
}

function convertDXFEntity(dxfEntity: DXFEntity): CADEntity | null {
  const d = dxfEntity.data;
  const layerId = typeof d[8] === 'string' ? d[8] : 'layer_default';
  const colorHex = typeof d[62] === 'number' ? autocadColorToHex(d[62]) : undefined;

  switch (dxfEntity.type) {
    case 'LINE': {
      const entity: LineEntity = {
        id: generateId(),
        type: 'line',
        layerId,
        start: { x: Number(d[10]) || 0, y: Number(d[20]) || 0 },
        end: { x: Number(d[11]) || 0, y: Number(d[21]) || 0 },
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }
    case 'LWPOLYLINE': {
      // Parse polyline with multiple vertices
      const points: { x: number; y: number }[] = [];
      let closed = false;

      // Group codes 10/20 are x/y coordinates, 70 is flags (1 = closed)
      if (typeof d[70] === 'number') {
        closed = (d[70] & 1) === 1;
      }

      // For simple parsing, check for at least some point pairs
      // In a real implementation, we'd need to handle the full structure
      if (typeof d[10] === 'number' && typeof d[20] === 'number') {
        points.push({ x: d[10], y: d[20] });
      }

      // Check for additional points stored in sequence
      const keys = Object.keys(d).map(Number).filter(k => k >= 10 && k <= 39).sort((a, b) => a - b);
      const xKeys = keys.filter(k => k % 10 === 0);
      const yKeys = keys.filter(k => k % 10 === 0);
      
      const allPoints: { x: number; y: number }[] = [];
      for (const xk of xKeys) {
        const yk = xk + 10;
        if (typeof d[xk] === 'number' && typeof d[yk] === 'number') {
          allPoints.push({ x: d[xk] as number, y: d[yk] as number });
        }
      }

      if (allPoints.length >= 2) {
        const entity: PolylineEntity = {
          id: generateId(),
          type: 'polyline',
          layerId,
          points: allPoints,
          closed,
          ...(colorHex && { color: colorHex }),
        };
        return entity;
      }

      return null;
    }
    case 'CIRCLE': {
      const entity: CircleEntity = {
        id: generateId(),
        type: 'circle',
        layerId,
        center: { x: Number(d[10]) || 0, y: Number(d[20]) || 0 },
        radius: Math.abs(Number(d[40]) || 0),
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }
    case 'ARC': {
      const entity: ArcEntity = {
        id: generateId(),
        type: 'arc',
        layerId,
        center: { x: Number(d[10]) || 0, y: Number(d[20]) || 0 },
        radius: Math.abs(Number(d[40]) || 0),
        startAngle: ((Number(d[50]) || 0) * Math.PI) / 180,
        endAngle: ((Number(d[51]) || 0) * Math.PI) / 180,
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }
    default:
      return null;
  }
}

function autocadColorToHex(colorIndex: number): string {
  const colorMap: Record<number, string> = {
    1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff',
    5: '#0000ff', 6: '#ff00ff', 7: '#ffffff', 8: '#808080',
    9: '#c0c0c0',
  };
  return colorMap[colorIndex] || '#ffffff';
}

// ==================== DXF EXPORT ====================

export function exportToDXF(entities: CADEntity[]): string {
  const lines: string[] = [];

  lines.push('0', 'SECTION');
  lines.push('2', 'HEADER');
  lines.push('0', 'ENDSEC');

  lines.push('0', 'SECTION');
  lines.push('2', 'TABLES');
  lines.push('0', 'TABLE');
  lines.push('2', 'LTYPE');
  lines.push('70', '1');
  lines.push('0', 'LTYPE');
  lines.push('2', 'CONTINUOUS');
  lines.push('70', '0');
  lines.push('3', 'Solid line');
  lines.push('72', '65');
  lines.push('73', '0');
  lines.push('40', '0.0');
  lines.push('0', 'ENDTAB');
  lines.push('0', 'ENDSEC');

  lines.push('0', 'SECTION');
  lines.push('2', 'ENTITIES');

  for (const entity of entities) {
    switch (entity.type) {
      case 'line': {
        lines.push('0', 'LINE');
        lines.push('8', entity.layerId);
        lines.push('10', entity.start.x.toString());
        lines.push('20', entity.start.y.toString());
        lines.push('30', '0');
        lines.push('11', entity.end.x.toString());
        lines.push('21', entity.end.y.toString());
        lines.push('31', '0');
        break;
      }
      case 'polyline': {
        for (let i = 0; i < entity.points.length - 1; i++) {
          lines.push('0', 'LINE');
          lines.push('8', entity.layerId);
          lines.push('10', entity.points[i].x.toString());
          lines.push('20', entity.points[i].y.toString());
          lines.push('30', '0');
          lines.push('11', entity.points[i + 1].x.toString());
          lines.push('21', entity.points[i + 1].y.toString());
          lines.push('31', '0');
        }
        if (entity.closed && entity.points.length > 2) {
          const last = entity.points[entity.points.length - 1];
          const first = entity.points[0];
          lines.push('0', 'LINE');
          lines.push('8', entity.layerId);
          lines.push('10', last.x.toString());
          lines.push('20', last.y.toString());
          lines.push('30', '0');
          lines.push('11', first.x.toString());
          lines.push('21', first.y.toString());
          lines.push('31', '0');
        }
        break;
      }
      case 'circle': {
        lines.push('0', 'CIRCLE');
        lines.push('8', entity.layerId);
        lines.push('10', entity.center.x.toString());
        lines.push('20', entity.center.y.toString());
        lines.push('30', '0');
        lines.push('40', entity.radius.toString());
        break;
      }
      case 'arc': {
        lines.push('0', 'ARC');
        lines.push('8', entity.layerId);
        lines.push('10', entity.center.x.toString());
        lines.push('20', entity.center.y.toString());
        lines.push('30', '0');
        lines.push('40', entity.radius.toString());
        lines.push('50', ((entity.startAngle * 180) / Math.PI).toString());
        lines.push('51', ((entity.endAngle * 180) / Math.PI).toString());
        break;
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
          lines.push('0', 'LINE');
          lines.push('8', entity.layerId);
          lines.push('10', corners[i].x.toString());
          lines.push('20', corners[i].y.toString());
          lines.push('30', '0');
          lines.push('11', corners[i + 1].x.toString());
          lines.push('21', corners[i + 1].y.toString());
          lines.push('31', '0');
        }
        break;
      }
      case 'ellipse': {
        // Export as a polyline approximation
        const pts = getEllipsePoints(entity);
        for (let i = 0; i < pts.length - 1; i++) {
          lines.push('0', 'LINE');
          lines.push('8', entity.layerId);
          lines.push('10', pts[i].x.toString());
          lines.push('20', pts[i].y.toString());
          lines.push('30', '0');
          lines.push('11', pts[i + 1].x.toString());
          lines.push('21', pts[i + 1].y.toString());
          lines.push('31', '0');
        }
        break;
      }
    }
  }

  lines.push('0', 'ENDSEC');
  lines.push('0', 'EOF');

  return lines.join('\n');
}

function getEllipsePoints(entity: { center: { x: number; y: number }; radiusX: number; radiusY: number; rotation: number }): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const steps = 48;
  const cosR = Math.cos(entity.rotation);
  const sinR = Math.sin(entity.rotation);
  for (let i = 0; i <= steps; i++) {
    const a = (2 * Math.PI * i) / steps;
    const ex = entity.radiusX * Math.cos(a);
    const ey = entity.radiusY * Math.sin(a);
    pts.push({
      x: entity.center.x + ex * cosR - ey * sinR,
      y: entity.center.y + ex * sinR + ey * cosR,
    });
  }
  return pts;
}
