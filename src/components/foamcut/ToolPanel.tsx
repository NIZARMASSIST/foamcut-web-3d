'use client';

import React from 'react';
import {
  MousePointer2, Minus, CornerDownRight, Circle, Square, MoreHorizontal,
  Spline, Scissors, RotateCcw, MoveHorizontal, Copy, RotateCw, Maximize2,
  Type, Ruler, Magnet, Grid3X3, Grid2X2, XCircle,
} from 'lucide-react';
import { DrawingTool, SnapMode } from './CADTypes';
import { Separator } from '@/components/ui/separator';

interface ToolPanelProps {
  activeTool: DrawingTool;
  snapMode: SnapMode;
  showGrid: boolean;
  snapToGrid: boolean;
  onToolChange: (tool: DrawingTool) => void;
  onSnapChange: (mode: SnapMode) => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
}

interface ToolButton {
  tool: DrawingTool;
  icon: React.ReactNode;
  label: string;
}

const DRAWING_TOOLS: ToolButton[] = [
  { tool: 'select', icon: <MousePointer2 size={18} />, label: 'تحديد' },
  { tool: 'move', icon: <MoveHorizontal size={18} />, label: 'تحريك' },
  { tool: 'scissors', icon: <Scissors size={18} />, label: 'قص' },
  { tool: 'line', icon: <Minus size={18} />, label: 'خط' },
  { tool: 'polyline', icon: <CornerDownRight size={18} />, label: 'خط متعدد' },
  { tool: 'arc', icon: <RotateCcw size={18} />, label: 'قوس' },
  { tool: 'circle', icon: <Circle size={18} />, label: 'دائرة' },
  { tool: 'rectangle', icon: <Square size={18} />, label: 'مستطيل' },
  { tool: 'ellipse', icon: <RotateCw size={18} />, label: 'قطع ناقص' },
  { tool: 'spline', icon: <Spline size={18} />, label: 'منحنى' },
  { tool: 'text', icon: <Type size={18} />, label: 'نص' },
];

const SNAP_MODES: { mode: SnapMode; icon: React.ReactNode; label: string }[] = [
  { mode: 'none', icon: <XCircle size={16} />, label: 'بدون' },
  { mode: 'endpoint', icon: <Ruler size={16} />, label: 'نقطة نهاية' },
  { mode: 'midpoint', icon: <Ruler size={16} />, label: 'نقطة وسط' },
  { mode: 'center', icon: <Maximize2 size={16} />, label: 'مركز' },
  { mode: 'grid', icon: <Grid3X3 size={16} />, label: 'شبكة' },
  { mode: 'nearest', icon: <Magnet size={16} />, label: 'أقرب نقطة' },
];

export default function ToolPanel({
  activeTool, snapMode, showGrid, snapToGrid,
  onToolChange, onSnapChange, onToggleGrid, onToggleSnap,
}: ToolPanelProps) {
  return (
    <div className="w-14 flex flex-col items-center py-3 gap-1 bg-[#252525] border-l border-[#3d3d3d] overflow-y-auto">
      {/* Drawing Tools */}
      <div className="flex flex-col gap-1 w-full px-1.5">
        {DRAWING_TOOLS.map((item) => (
          <button
            key={item.tool}
            onClick={() => onToolChange(item.tool)}
            title={item.label}
            className={`
              w-10 h-10 mx-auto flex items-center justify-center rounded transition-all duration-150
              ${activeTool === item.tool
                ? 'bg-amber-500/20 text-amber-400 shadow-inner border border-amber-500/40'
                : 'text-gray-400 hover:bg-[#3d3d3d] hover:text-gray-200 border border-transparent'
              }
            `}
          >
            {item.icon}
          </button>
        ))}
      </div>

      <Separator className="my-2 w-8 bg-[#3d3d3d]" />

      {/* Snap Modes */}
      <div className="flex flex-col gap-1 w-full px-1.5">
        <span className="text-[9px] text-gray-500 text-center mb-0.5">التقاط</span>
        {SNAP_MODES.map((item) => (
          <button
            key={item.mode}
            onClick={() => onSnapChange(item.mode)}
            title={item.label}
            className={`
              w-10 h-8 mx-auto flex items-center justify-center rounded transition-all duration-150 text-sm
              ${snapMode === item.mode
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'text-gray-500 hover:bg-[#3d3d3d] hover:text-gray-300 border border-transparent'
              }
            `}
          >
            {item.icon}
          </button>
        ))}
      </div>

      <Separator className="my-2 w-8 bg-[#3d3d3d]" />

      {/* Grid Controls */}
      <div className="flex flex-col gap-1.5 w-full px-1.5">
        <button
          onClick={onToggleGrid}
          title="إظهار/إخفاء الشبكة"
          className={`w-10 h-8 mx-auto flex items-center justify-center rounded transition-all duration-150 ${
            showGrid ? 'text-amber-400' : 'text-gray-500'
          } hover:bg-[#3d3d3d]`}
        >
          <Grid2X2 size={16} />
        </button>
        <button
          onClick={onToggleSnap}
          title="التقاط للشبكة"
          className={`w-10 h-8 mx-auto flex items-center justify-center rounded transition-all duration-150 ${
            snapToGrid ? 'text-amber-400' : 'text-gray-500'
          } hover:bg-[#3d3d3d]`}
        >
          <Magnet size={16} />
        </button>
      </div>
    </div>
  );
}
