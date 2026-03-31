// GCodeEngine.ts - G-Code generation engine for 4-axis hot wire foam cutting

import { CADEntity, MachineSettings, GCodeSettings, Point2D } from './CADTypes';
import { entityToPolylinePoints } from '@/lib/cad-utils';

export interface GCodeLine {
  line: string;
  description: string;
}

export interface GCodeResult {
  lines: GCodeLine[];
  totalDistance: number;
  estimatedTime: number;
  pointCount: number;
}

export function generateGCode(
  leftEntities: CADEntity[],
  rightEntities: CADEntity[],
  machineSettings: MachineSettings,
  gcodeSettings: GCodeSettings
): GCodeResult {
  const lines: GCodeLine[] = [];
  const leftPoints = interpolateProfiles(leftEntities, gcodeSettings.arcResolution);
  const rightPoints = interpolateProfiles(rightEntities, gcodeSettings.arcResolution);

  // Make sure both profiles have the same number of points by interpolation
  const { left: lPts, right: rPts } = equalizePointCount(leftPoints, rightPoints);

  // Header
  lines.push({ line: '; ============================================', description: '' });
  lines.push({ line: '; Foamcut CNC - G-Code 4-Axis Hot Wire', description: '' });
  lines.push({ line: `; Generated: ${new Date().toLocaleString('ar-EG')}`, description: '' });
  lines.push({ line: `; Left profile points: ${lPts.length}`, description: '' });
  lines.push({ line: `; Right profile points: ${rPts.length}`, description: '' });
  lines.push({ line: '; ============================================', description: '' });
  lines.push({ line: '', description: '' });

  // Initialization
  lines.push({ line: 'G90', description: 'وضعية الإحداثيات المطلقة' });
  lines.push({ line: 'G21', description: 'الوحدات بالمليمتر' });
  lines.push({ line: `G1 F${gcodeSettings.rapidRate}`, description: 'سرعة حركة سريعة' });
  lines.push({ line: '', description: '' });

  // Preheat
  if (gcodeSettings.spindleOn) {
    lines.push({ line: `M3 S${machineSettings.wireHeat}`, description: 'تشغيل السخان - التسخين المسبق' });
    lines.push({ line: `G4 P${(gcodeSettings.preheatTime * 1000).toFixed(0)}`, description: `انتظار تسخين ${gcodeSettings.preheatTime} ثانية` });
    lines.push({ line: '', description: '' });
  }

  // Move to start position
  if (lPts.length > 0 && rPts.length > 0) {
    lines.push({ line: `G0 X${lPts[0].x.toFixed(3)} Y${lPts[0].y.toFixed(3)}`, description: 'تحريك سريع إلى نقطة البداية (يسار)' });
    lines.push({ line: `G0 U${rPts[0].x.toFixed(3)} V${rPts[0].y.toFixed(3)}`, description: 'تحريك سريع إلى نقطة البداية (يمين)' });
    lines.push({ line: '', description: '' });

    // Set cutting feed rate
    lines.push({ line: `G1 F${gcodeSettings.cutFeedRate}`, description: 'سرعة القطع' });
    lines.push({ line: '', description: '' });

    // Cutting path
    let totalDistance = 0;
    for (let i = 1; i < lPts.length; i++) {
      const dx = lPts[i].x - lPts[i - 1].x;
      const dy = lPts[i].y - lPts[i - 1].y;
      const du = rPts[i].x - rPts[i - 1].x;
      const dv = rPts[i].y - rPts[i - 1].y;
      totalDistance += Math.sqrt(dx * dx + dy * dy + du * du + dv * dv);

      lines.push({
        line: `G1 X${lPts[i].x.toFixed(3)} Y${lPts[i].y.toFixed(3)} U${rPts[i].x.toFixed(3)} V${rPts[i].y.toFixed(3)}`,
        description: `نقطة ${i}/${lPts.length - 1}`,
      });
    }

    // Calculate estimated time
    const estimatedTime = totalDistance / gcodeSettings.cutFeedRate; // in minutes

    lines.push({ line: '', description: '' });

    // Return to safe position
    lines.push({ line: `G0 X${lPts[0].x.toFixed(3)} Y${lPts[0].y.toFixed(3)}`, description: 'العودة إلى نقطة البداية (يسار)' });
    lines.push({ line: `G0 U${rPts[0].x.toFixed(3)} V${rPts[0].y.toFixed(3)}`, description: 'العودة إلى نقطة البداية (يمين)' });

    lines.push({ line: '', description: '' });
    lines.push({ line: 'M5', description: 'إيقاف السخان' });
    lines.push({ line: 'G0 X0 Y0 U0 V0', description: 'العودة إلى الموضع الأصلي' });
    lines.push({ line: 'M2', description: 'نهاية البرنامج' });

    return {
      lines,
      totalDistance,
      estimatedTime,
      pointCount: lPts.length,
    };
  }

  lines.push({ line: '; خطأ: لا توجد نقاط للقطع', description: '' });
  lines.push({ line: 'M2', description: 'نهاية البرنامج' });

  return {
    lines,
    totalDistance: 0,
    estimatedTime: 0,
    pointCount: 0,
  };
}

function interpolateProfiles(entities: CADEntity[], resolution: number): Point2D[] {
  const allPoints: Point2D[] = [];
  for (const entity of entities) {
    const pts = entityToPolylinePoints(entity, resolution);
    if (pts.length > 0) {
      allPoints.push(...pts);
    }
  }
  return allPoints;
}

function equalizePointCount(left: Point2D[], right: Point2D[]): { left: Point2D[]; right: Point2D[] } {
  if (left.length === 0 && right.length === 0) return { left: [], right: [] };
  if (left.length === 0) {
    return { left: right.map(p => ({ x: 0, y: 0 })), right };
  }
  if (right.length === 0) {
    return { left, right: left.map(p => ({ x: 0, y: 0 })) };
  }

  const targetCount = Math.max(left.length, right.length);
  const resultLeft = resamplePoints(left, targetCount);
  const resultRight = resamplePoints(right, targetCount);

  return { left: resultLeft, right: resultRight };
}

function resamplePoints(points: Point2D[], targetCount: number): Point2D[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array(targetCount).fill({ ...points[0] });
  if (points.length >= targetCount) return points.slice(0, targetCount);

  // Calculate cumulative distances
  const distances: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    distances.push(distances[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }

  const totalDist = distances[distances.length - 1];
  const result: Point2D[] = [];

  for (let i = 0; i < targetCount; i++) {
    const targetDist = (i / (targetCount - 1)) * totalDist;

    // Find the segment
    let segIdx = 0;
    for (let j = 1; j < distances.length; j++) {
      if (distances[j] >= targetDist) {
        segIdx = j - 1;
        break;
      }
      segIdx = j - 1;
    }

    const segStart = distances[segIdx];
    const segEnd = distances[segIdx + 1] || distances[segIdx];
    const segLen = segEnd - segStart;

    if (segLen === 0) {
      result.push({ ...points[segIdx] });
    } else {
      const t = (targetDist - segStart) / segLen;
      result.push({
        x: points[segIdx].x + t * (points[segIdx + 1].x - points[segIdx].x),
        y: points[segIdx].y + t * (points[segIdx + 1].y - points[segIdx].y),
      });
    }
  }

  return result;
}

export function gcodeToString(result: GCodeResult): string {
  return result.lines.map((l) => l.line).join('\n');
}
