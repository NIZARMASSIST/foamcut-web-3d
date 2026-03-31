// CADTypes.ts - Core TypeScript types for the Foamcut CNC CAD system

export interface Point2D {
  x: number;
  y: number;
}

export interface Viewport {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export type EntityType = 'line' | 'polyline' | 'arc' | 'circle' | 'rectangle' | 'ellipse' | 'spline' | 'text';

export type DrawingTool = 'select' | 'move' | 'line' | 'polyline' | 'arc' | 'circle' | 'rectangle' | 'ellipse' | 'spline' | 'text' | 'scissors';

export type SnapMode = 'none' | 'endpoint' | 'midpoint' | 'center' | 'grid' | 'nearest';

export type ProfileType = 'xy' | 'uv';

export interface Layer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  lineWidth: number;
  lineType: 'solid' | 'dashed' | 'dotted' | 'dashdot';
}

export interface BaseCADEntity {
  id: string;
  type: EntityType;
  layerId: string;
  color?: string;
  lineWidth?: number;
  lineType?: string;
}

export interface LineEntity extends BaseCADEntity {
  type: 'line';
  start: Point2D;
  end: Point2D;
}

export interface PolylineEntity extends BaseCADEntity {
  type: 'polyline';
  points: Point2D[];
  closed: boolean;
}

export interface ArcEntity extends BaseCADEntity {
  type: 'arc';
  center: Point2D;
  radius: number;
  startAngle: number;
  endAngle: number;
}

export interface CircleEntity extends BaseCADEntity {
  type: 'circle';
  center: Point2D;
  radius: number;
}

export interface RectangleEntity extends BaseCADEntity {
  type: 'rectangle';
  start: Point2D;
  end: Point2D;
  cornerRadius: number;
}

export interface EllipseEntity extends BaseCADEntity {
  type: 'ellipse';
  center: Point2D;
  radiusX: number;
  radiusY: number;
  rotation: number;
}

export interface SplineEntity extends BaseCADEntity {
  type: 'spline';
  controlPoints: Point2D[];
  tension: number;
}

export interface TextEntity extends BaseCADEntity {
  type: 'text';
  position: Point2D;
  content: string;
  fontSize: number;
  rotation: number;
}

export type CADEntity =
  | LineEntity
  | PolylineEntity
  | ArcEntity
  | CircleEntity
  | RectangleEntity
  | EllipseEntity
  | SplineEntity
  | TextEntity;

export interface CADProfile {
  id: string;
  name: string;
  type: ProfileType;
  entities: CADEntity[];
  layers: Layer[];
  viewport: Viewport;
}

export interface MachineSettings {
  workWidth: number;
  workHeight: number;
  workDepth: number;
  maxFeedRate: number;
  defaultFeedRate: number;
  rapidFeedRate: number;
  wireHeat: number;
  acceleration: number;
  stepsPerMmX: number;
  stepsPerMmY: number;
  stepsPerMmU: number;
  stepsPerMmV: number;
}

export interface GCodeSettings {
  safeHeight: number;
  plungeRate: number;
  cutFeedRate: number;
  rapidRate: number;
  spindleOn: boolean;
  coolantOn: boolean;
  preheatTime: number;
  units: 'mm' | 'inches';
  arcResolution: number;
  enableKerf: boolean;
  kerfWidth: number;
}

export interface CADState {
  leftProfile: CADProfile;
  rightProfile: CADProfile;
  activeProfile: ProfileType;
  selectedIds: string[];
  activeTool: DrawingTool;
  snapMode: SnapMode;
  machineSettings: MachineSettings;
  gcodeSettings: GCodeSettings;
  showGrid: boolean;
  gridSize: number;
  snapToGrid: boolean;
  zoomLevel: number;
}

export function generateId(): string {
  return 'fc_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}
