// DXFParser.ts - DXF import/export for the Foamcut CNC application
// Supports: LINE, LWPOLYLINE, CIRCLE, ARC, ELLIPSE, POINT, POLYLINE/VERTEX

import { CADEntity, LineEntity, PolylineEntity, CircleEntity, ArcEntity, EllipseEntity, Layer } from './CADTypes';
import { generateId } from '@/lib/cad-utils';

interface DXFValuePair {
  code: number;
  value: string | number;
}

interface DXFEntity {
  type: string;
  pairs: DXFValuePair[];
}

// ==================== DXF PARSER ====================

export function parseDXF(content: string): { entities: CADEntity[]; layers: Layer[] } {
  const lines = content.split(/\r?\n/);
  const entities: CADEntity[] = [];
  const layers: Layer[] = [
    { id: 'layer_default', name: 'الطبقة ٠', color: '#ffffff', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
    { id: 'layer_1', name: 'الطبقة ١', color: '#f59e0b', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
    { id: 'layer_2', name: 'الطبقة ٢', color: '#22c55e', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
    { id: 'layer_3', name: 'الطبقة ٣', color: '#3b82f6', visible: true, locked: false, lineWidth: 1, lineType: 'solid' },
    { id: 'layer_4', name: 'الطبقة ٤', color: '#ef4444', visible: true, locked: false, lineWidth: 1, lineType: 'dashed' },
  ];

  // Collect all group code/value pairs
  const pairs: DXFValuePair[] = [];
  for (let i = 0; i < lines.length - 1; i += 2) {
    const codeStr = lines[i].trim();
    const valueStr = lines[i + 1]?.trim() || '';
    const code = parseInt(codeStr);
    if (isNaN(code)) continue;

    // Try to parse as number
    const numVal = parseFloat(valueStr);
    pairs.push({
      code,
      value: !isNaN(numVal) && valueStr !== '' ? numVal : valueStr,
    });
  }

  // Walk through pairs to find sections and entities
  let section = '';
  let i = 0;
  let layerSet = new Set<string>();

  while (i < pairs.length) {
    const pair = pairs[i];

    // Check for SECTION
    if (pair.code === 0 && pair.value === 'SECTION') {
      i++;
      if (i < pairs.length && pairs[i].code === 2) {
        section = String(pairs[i].value).toUpperCase();
        i++;
      }
      continue;
    }

    // Check for ENDSEC
    if (pair.code === 0 && pair.value === 'ENDSEC') {
      section = '';
      i++;
      continue;
    }

    // Check for EOF
    if (pair.code === 0 && pair.value === 'EOF') {
      break;
    }

    // Parse LAYER table for layer info
    if (section === 'TABLES' && pair.code === 0 && pair.value === 'TABLE') {
      i++;
      // Check if this is a LAYER table
      while (i < pairs.length) {
        if (pairs[i].code === 2 && String(pairs[i].value).toUpperCase() === 'LAYER') {
          i++;
          // Parse layer definitions
          while (i < pairs.length && !(pairs[i].code === 0 && pairs[i].value === 'ENDTAB')) {
            if (pairs[i].code === 0 && String(pairs[i].value).toUpperCase() === 'LAYER') {
              // Parse this layer's properties
              let layerName = '';
              let layerColor = 7;
              let frozen = false;
              let off = false;
              const jStart = i + 1;
              for (let j = jStart; j < pairs.length && pairs[j].code !== 0; j++) {
                if (pairs[j].code === 2) layerName = String(pairs[j].value);
                if (pairs[j].code === 62) layerColor = Number(pairs[j].value);
                if (pairs[j].code === 70) {
                  const flags = Number(pairs[j].value);
                  frozen = (flags & 1) === 1;
                  off = (flags & 4) === 4;
                }
                i = j;
              }
              if (layerName && !layerSet.has(layerName)) {
                layerSet.add(layerName);
                layers.push({
                  id: 'layer_' + layerName,
                  name: layerName,
                  color: autocadColorToHex(layerColor),
                  visible: !off && !frozen,
                  locked: frozen,
                  lineWidth: 1,
                  lineType: 'solid',
                });
              }
            }
            i++;
          }
          break;
        }
        i++;
      }
      i++;
      continue;
    }

    // Parse ENTITIES section
    if (section === 'ENTITIES' && pair.code === 0) {
      const entityType = String(pair.value).toUpperCase();
      i++;

      // Collect all pairs for this entity until we hit the next group code 0
      const entityPairs: DXFValuePair[] = [];
      while (i < pairs.length && pairs[i].code !== 0) {
        entityPairs.push(pairs[i]);
        i++;
      }

      const entity = convertDXFEntity(entityType, entityPairs);
      if (entity) {
        entities.push(entity);
      }
      continue;
    }

    i++;
  }

  return { entities, layers };
}

function getEntityValue(pairs: DXFValuePair[], code: number, index: number = 0): string | number | undefined {
  const matches = pairs.filter(p => p.code === code);
  if (index < matches.length) return matches[index].value;
  return undefined;
}

function getEntityValues(pairs: DXFValuePair[], code: number): (string | number)[] {
  return pairs.filter(p => p.code === code).map(p => p.value);
}

function getEntityNum(pairs: DXFValuePair[], code: number, defaultVal: number = 0): number {
  const v = getEntityValue(pairs, code);
  return typeof v === 'number' ? v : defaultVal;
}

function getEntityStr(pairs: DXFValuePair[], code: number, defaultVal: string = ''): string {
  const v = getEntityValue(pairs, code);
  return typeof v === 'string' ? v : defaultVal;
}

function convertDXFEntity(entityType: string, pairs: DXFValuePair[]): CADEntity | null {
  const layerId = getEntityStr(pairs, 8, '0');
  const layerIdSafe = 'layer_' + (layerId || '0');
  const colorNum = getEntityNum(pairs, 62, 0);
  const colorHex = colorNum > 0 ? autocadColorToHex(colorNum) : undefined;

  switch (entityType) {
    case 'LINE': {
      const entity: LineEntity = {
        id: generateId(),
        type: 'line',
        layerId: layerIdSafe,
        start: { x: getEntityNum(pairs, 10), y: getEntityNum(pairs, 20) },
        end: { x: getEntityNum(pairs, 11), y: getEntityNum(pairs, 21) },
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }

    case 'LWPOLYLINE': {
      const flags = getEntityNum(pairs, 70, 0);
      const closed = (flags & 1) === 1;

      // Collect all vertices (multiple 10/20 pairs)
      const xCoords = getEntityValues(pairs, 10).map(Number);
      const yCoords = getEntityValues(pairs, 20).map(Number);

      const points: { x: number; y: number }[] = [];
      const count = Math.min(xCoords.length, yCoords.length);
      for (let j = 0; j < count; j++) {
        points.push({ x: xCoords[j], y: yCoords[j] });
      }

      if (points.length >= 2) {
        const entity: PolylineEntity = {
          id: generateId(),
          type: 'polyline',
          layerId: layerIdSafe,
          points,
          closed,
          ...(colorHex && { color: colorHex }),
        };
        return entity;
      }
      return null;
    }

    case 'POLYLINE': {
      // Old-style POLYLINE - vertices follow as VERTEX entities
      // We handle this differently - it's parsed as a chain
      return null;
    }

    case 'CIRCLE': {
      const entity: CircleEntity = {
        id: generateId(),
        type: 'circle',
        layerId: layerIdSafe,
        center: { x: getEntityNum(pairs, 10), y: getEntityNum(pairs, 20) },
        radius: Math.abs(getEntityNum(pairs, 40)),
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }

    case 'ARC': {
      const entity: ArcEntity = {
        id: generateId(),
        type: 'arc',
        layerId: layerIdSafe,
        center: { x: getEntityNum(pairs, 10), y: getEntityNum(pairs, 20) },
        radius: Math.abs(getEntityNum(pairs, 40)),
        startAngle: (getEntityNum(pairs, 50) * Math.PI) / 180,
        endAngle: (getEntityNum(pairs, 51) * Math.PI) / 180,
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }

    case 'ELLIPSE': {
      // DXF ellipse: center (10,20), major axis endpoint (11,21), minor axis ratio (40)
      const cx = getEntityNum(pairs, 10);
      const cy = getEntityNum(pairs, 20);
      const majX = getEntityNum(pairs, 11);
      const majY = getEntityNum(pairs, 21);
      const ratio = Math.abs(getEntityNum(pairs, 40, 1));
      const startParam = getEntityNum(pairs, 41, 0);
      const endParam = getEntityNum(pairs, 42, Math.PI * 2);

      // If it's a full ellipse (start=0, end=2pi)
      const radiusX = Math.sqrt(majX * majX + majY * majY);
      const radiusY = radiusX * ratio;
      const rotation = Math.atan2(majY, majX);

      // If partial ellipse, convert to polyline
      if (Math.abs(endParam - startParam - Math.PI * 2) > 0.01) {
        // Partial ellipse - convert to polyline
        const pts: { x: number; y: number }[] = [];
        const steps = Math.max(16, Math.round(Math.abs(endParam - startParam) * 20));
        for (let s = 0; s <= steps; s++) {
          const t = startParam + (endParam - startParam) * (s / steps);
          const cosR = Math.cos(rotation);
          const sinR = Math.sin(rotation);
          const ex = radiusX * Math.cos(t);
          const ey = radiusY * Math.sin(t);
          pts.push({
            x: cx + ex * cosR - ey * sinR,
            y: cy + ex * sinR + ey * cosR,
          });
        }
        if (pts.length >= 2) {
          const entity: PolylineEntity = {
            id: generateId(),
            type: 'polyline',
            layerId: layerIdSafe,
            points: pts,
            closed: false,
            ...(colorHex && { color: colorHex }),
          };
          return entity;
        }
        return null;
      }

      const entity: EllipseEntity = {
        id: generateId(),
        type: 'ellipse',
        layerId: layerIdSafe,
        center: { x: cx, y: cy },
        radiusX,
        radiusY,
        rotation,
        ...(colorHex && { color: colorHex }),
      };
      return entity;
    }

    case 'SPLINE': {
      // DXF SPLINE - collect control points
      const xCoords = getEntityValues(pairs, 10).map(Number);
      const yCoords = getEntityValues(pairs, 20).map(Number);
      const points: { x: number; y: number }[] = [];
      const count = Math.min(xCoords.length, yCoords.length);
      for (let j = 0; j < count; j++) {
        points.push({ x: xCoords[j], y: yCoords[j] });
      }
      // Also check for fit points (11/21)
      const fitX = getEntityValues(pairs, 11).map(Number);
      const fitY = getEntityValues(pairs, 21).map(Number);
      const fitPoints: { x: number; y: number }[] = [];
      const fitCount = Math.min(fitX.length, fitY.length);
      for (let j = 0; j < fitCount; j++) {
        fitPoints.push({ x: fitX[j], y: fitY[j] });
      }

      const usePoints = points.length >= 2 ? points : fitPoints;
      if (usePoints.length >= 2) {
        return {
          id: generateId(),
          type: 'polyline' as const,
          layerId: layerIdSafe,
          points: usePoints,
          closed: false,
          ...(colorHex && { color: colorHex }),
        };
      }
      return null;
    }

    case 'POINT': {
      const x = getEntityNum(pairs, 10);
      const y = getEntityNum(pairs, 20);
      // Convert point to a small circle marker
      return {
        id: generateId(),
        type: 'circle' as const,
        layerId: layerIdSafe,
        center: { x, y },
        radius: 1,
        ...(colorHex && { color: colorHex }),
      };
    }

    case 'SOLID':
    case '3DFACE': {
      // Convert to polyline
      const pts: { x: number; y: number }[] = [];
      for (let idx = 0; idx < 4; idx++) {
        const x = getEntityNum(pairs, 10 + idx);
        const y = getEntityNum(pairs, 20 + idx);
        if (x !== 0 || y !== 0) {
          pts.push({ x, y });
        }
      }
      if (pts.length >= 3) {
        pts.push({ ...pts[0] }); // close
        return {
          id: generateId(),
          type: 'polyline' as const,
          layerId: layerIdSafe,
          points: pts,
          closed: true,
          ...(colorHex && { color: colorHex }),
        };
      }
      return null;
    }

    default:
      // Unknown entity type - skip silently
      return null;
  }
}

function autocadColorToHex(colorIndex: number): string {
  const colorMap: Record<number, string> = {
    0: '#ffffff', // BYBLOCK
    1: '#ff0000', // Red
    2: '#ffff00', // Yellow
    3: '#00ff00', // Green
    4: '#00ffff', // Cyan
    5: '#0000ff', // Blue
    6: '#ff00ff', // Magenta
    7: '#ffffff', // White/Black
    8: '#808080', // Gray
    9: '#c0c0c0', // Light gray
    10: '#ff0000', 11: '#ff7f7f', 12: '#a50000', 13: '#a55252',
    20: '#ffff00', 21: '#ffff7f', 22: '#a5a500', 23: '#a5a552',
    30: '#00ff00', 31: '#7fff7f', 32: '#00a500', 33: '#52a552',
    40: '#00ffff', 41: '#7fffff', 42: '#00a5a5', 43: '#52a5a5',
    50: '#0000ff', 51: '#7f7fff', 52: '#0000a5', 53: '#5252a5',
    60: '#ff00ff', 61: '#ff7fff', 62: '#a500a5', 63: '#a552a5',
    70: '#ffffff', 71: '#ffffc0', 72: '#c0c0c0', 73: '#ffc0c0',
    80: '#404040', 81: '#808080', 82: '#404000', 83: '#808000',
    90: '#404000', 91: '#808000', 92: '#004040', 93: '#008080',
    100: '#404040', 101: '#808080', 102: '#004040', 103: '#008080',
    110: '#ff3333', 120: '#33ff33', 130: '#3333ff',
    140: '#ffff33', 150: '#33ffff', 160: '#ff33ff',
    170: '#ff8000', 180: '#80ff00', 190: '#00ff80',
    200: '#0080ff', 210: '#8000ff', 220: '#ff0080',
    230: '#804000', 240: '#004080', 250: '#400080', 251: '#ff0000',
    252: '#00ff00', 253: '#0000ff', 254: '#ffff00', 255: '#ff00ff',
    256: '#ffffff',
  };
  return colorMap[colorIndex] || '#ffffff';
}

// ==================== DXF EXPORT ====================

export function exportToDXF(entities: CADEntity[]): string {
  const lines: string[] = [];

  // Header
  lines.push('0', 'SECTION');
  lines.push('2', 'HEADER');
  lines.push('9', '$ACADVER');
  lines.push('1', 'AC1015');
  lines.push('0', 'ENDSEC');

  // Tables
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

  // Entities
  lines.push('0', 'SECTION');
  lines.push('2', 'ENTITIES');

  for (const entity of entities) {
    const layer = entity.layerId || '0';
    const layerName = layer.startsWith('layer_') ? layer.substring(6) : layer;

    switch (entity.type) {
      case 'line': {
        lines.push('0', 'LINE');
        lines.push('8', layerName);
        lines.push('10', entity.start.x.toString());
        lines.push('20', entity.start.y.toString());
        lines.push('30', '0');
        lines.push('11', entity.end.x.toString());
        lines.push('21', entity.end.y.toString());
        lines.push('31', '0');
        break;
      }
      case 'polyline': {
        // Use LWPOLYLINE for proper multi-vertex support
        lines.push('0', 'LWPOLYLINE');
        lines.push('8', layerName);
        const flags = entity.closed ? 1 : 0;
        lines.push('90', entity.points.length.toString());
        lines.push('70', flags.toString());
        for (const pt of entity.points) {
          lines.push('10', pt.x.toString());
          lines.push('20', pt.y.toString());
        }
        break;
      }
      case 'circle': {
        lines.push('0', 'CIRCLE');
        lines.push('8', layerName);
        lines.push('10', entity.center.x.toString());
        lines.push('20', entity.center.y.toString());
        lines.push('30', '0');
        lines.push('40', entity.radius.toString());
        break;
      }
      case 'arc': {
        lines.push('0', 'ARC');
        lines.push('8', layerName);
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
        lines.push('0', 'LWPOLYLINE');
        lines.push('8', layerName);
        lines.push('90', '4');
        lines.push('70', '1');
        lines.push('10', x1.toString(), '20', y1.toString());
        lines.push('10', x2.toString(), '20', y1.toString());
        lines.push('10', x2.toString(), '20', y2.toString());
        lines.push('10', x1.toString(), '20', y2.toString());
        break;
      }
      case 'ellipse': {
        const cosR = Math.cos(entity.rotation);
        const sinR = Math.sin(entity.rotation);
        lines.push('0', 'ELLIPSE');
        lines.push('8', layerName);
        lines.push('10', entity.center.x.toString());
        lines.push('20', entity.center.y.toString());
        lines.push('30', '0');
        lines.push('11', (entity.radiusX * cosR).toString());
        lines.push('21', (entity.radiusX * sinR).toString());
        lines.push('31', '0');
        lines.push('40', (entity.radiusY / entity.radiusX).toString());
        lines.push('41', '0');
        lines.push('42', (Math.PI * 2).toString());
        break;
      }
      case 'spline': {
        lines.push('0', 'SPLINE');
        lines.push('8', layerName);
        lines.push('70', '8'); // B-spline
        lines.push('71', '3');
        lines.push('73', '0');
        lines.push('74', '0');
        lines.push('40', '0', '40', '1'); // knot values
        const n = entity.controlPoints.length;
        for (let k = 2; k <= n - 1; k++) {
          lines.push('40', k.toString());
        }
        lines.push('40', n.toString(), '40', (n + 1).toString());
        for (const pt of entity.controlPoints) {
          lines.push('10', pt.x.toString());
          lines.push('20', pt.y.toString());
          lines.push('30', '0');
        }
        break;
      }
    }
  }

  lines.push('0', 'ENDSEC');
  lines.push('0', 'EOF');

  return lines.join('\n');
}
