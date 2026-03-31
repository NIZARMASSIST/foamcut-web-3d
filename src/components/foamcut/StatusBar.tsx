'use client';

import React from 'react';
import { CADState, DrawingTool, SnapMode, ProfileType } from './CADTypes';

interface StatusBarProps {
  state: CADState;
  mouseWorld: { x: number; y: number } | null;
  snapResult: string | null;
}

const TOOL_NAMES: Record<DrawingTool, string> = {
  select: 'تحديد',
  move: 'تحريك',
  line: 'خط',
  polyline: 'خط متعدد',
  arc: 'قوس',
  circle: 'دائرة',
  rectangle: 'مستطيل',
  ellipse: 'قطع ناقص',
  spline: 'منحنى',
  text: 'نص',
  scissors: 'قص',
};

const SNAP_NAMES: Record<SnapMode, string> = {
  none: 'بدون',
  endpoint: 'نقطة نهاية',
  midpoint: 'نقطة وسط',
  center: 'مركز',
  grid: 'شبكة',
  nearest: 'أقرب نقطة',
};

const PROFILE_NAMES: Record<ProfileType, string> = {
  xy: 'ملف X-Y (يسار)',
  uv: 'ملف U-V (يمين)',
};

export default function StatusBar({ state, mouseWorld, snapResult }: StatusBarProps) {
  const profile = state.activeProfile === 'xy' ? state.leftProfile : state.rightProfile;
  const visibleEntities = profile.entities.filter((e) => {
    const layer = profile.layers.find((l) => l.id === e.layerId);
    return layer?.visible !== false;
  });

  return (
    <div className="flex items-center justify-between px-4 py-1.5 text-xs bg-[#1a1a1a] border-t border-[#3d3d3d] text-gray-400 select-none" style={{ minHeight: '28px' }}>
      <div className="flex items-center gap-6">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          {TOOL_NAMES[state.activeTool]}
        </span>
        <span className="text-gray-500">|</span>
        <span>الالتقاط: {SNAP_NAMES[state.snapMode]}</span>
        {snapResult && (
          <>
            <span className="text-gray-500">|</span>
            <span className="text-amber-400">{snapResult}</span>
          </>
        )}
      </div>
      <div className="flex items-center gap-6">
        <span className="px-2 py-0.5 rounded bg-[#2d2d2d] border border-[#3d3d3d]">
          {PROFILE_NAMES[state.activeProfile]}
        </span>
        <span className="text-gray-500">|</span>
        {mouseWorld && (
          <span>
            X: {mouseWorld.x.toFixed(2)} Y: {mouseWorld.y.toFixed(2)}
          </span>
        )}
        <span className="text-gray-500">|</span>
        <span>العناصر: {visibleEntities.length}</span>
        <span className="text-gray-500">|</span>
        <span>المحدد: {state.selectedIds.length}</span>
        <span className="text-gray-500">|</span>
        <span>التكبير: {(profile.viewport.zoom * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}
