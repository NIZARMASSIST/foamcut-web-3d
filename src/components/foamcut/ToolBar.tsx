'use client';

import React from 'react';
import {
  FilePlus, FolderOpen, Save, Download, Upload, ZoomIn, ZoomOut,
  Maximize, Trash2, Copy, Import, Settings, Box,
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { ProfileType } from './CADTypes';

interface ToolBarProps {
  activeProfile: ProfileType;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExportDXF: () => void;
  onImportDXF: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSelectAll: () => void;
  onSwitchProfile: (profile: ProfileType) => void;
}

export default function ToolBar({
  activeProfile, onNew, onOpen, onSave, onExportDXF, onImportDXF,
  onZoomIn, onZoomOut, onZoomFit, onDelete, onDuplicate, onSelectAll, onSwitchProfile,
}: ToolBarProps) {
  return (
    <div className="flex items-center px-3 py-1.5 bg-[#252525] border-b border-[#3d3d3d] gap-1 select-none" style={{ minHeight: '40px' }}>
      {/* File Operations */}
      <div className="flex items-center gap-0.5">
        <ToolbarButton icon={<FilePlus size={16} />} label="جديد" onClick={onNew} />
        <ToolbarButton icon={<FolderOpen size={16} />} label="فتح" onClick={onOpen} />
        <ToolbarButton icon={<Save size={16} />} label="حفظ" onClick={onSave} />
      </div>

      <Separator className="h-6 mx-1 bg-[#3d3d3d]" orientation="vertical" />

      {/* Import/Export */}
      <div className="flex items-center gap-0.5">
        <ToolbarButton icon={<Upload size={16} />} label="استيراد DXF" onClick={onImportDXF} />
        <ToolbarButton icon={<Download size={16} />} label="تصدير DXF" onClick={onExportDXF} />
      </div>

      <Separator className="h-6 mx-1 bg-[#3d3d3d]" orientation="vertical" />

      {/* Edit Operations */}
      <div className="flex items-center gap-0.5">
        <ToolbarButton icon={<Copy size={16} />} label="نسخ" onClick={onDuplicate} />
        <ToolbarButton icon={<Trash2 size={16} />} label="حذف" onClick={onDelete} />
      </div>

      <Separator className="h-6 mx-1 bg-[#3d3d3d]" orientation="vertical" />

      {/* View Operations */}
      <div className="flex items-center gap-0.5">
        <ToolbarButton icon={<ZoomIn size={16} />} label="تكبير" onClick={onZoomIn} />
        <ToolbarButton icon={<ZoomOut size={16} />} label="تصغير" onClick={onZoomOut} />
        <ToolbarButton icon={<Maximize size={16} />} label="ملائمة" onClick={onZoomFit} />
      </div>

      <Separator className="h-6 mx-1 bg-[#3d3d3d]" orientation="vertical" />

      {/* Profile Switch */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onSwitchProfile('xy')}
          className={`px-3 py-1 text-xs rounded transition-all ${
            activeProfile === 'xy'
              ? 'bg-amber-500 text-black font-bold'
              : 'bg-[#3d3d3d] text-gray-400 hover:text-gray-200'
          }`}
        >
          X-Y يسار
        </button>
        <button
          onClick={() => onSwitchProfile('uv')}
          className={`px-3 py-1 text-xs rounded transition-all ${
            activeProfile === 'uv'
              ? 'bg-amber-500 text-black font-bold'
              : 'bg-[#3d3d3d] text-gray-400 hover:text-gray-200'
          }`}
        >
          U-V يمين
        </button>
      </div>

      {/* Title */}
      <div className="flex-1 text-center">
        <span className="text-sm font-bold text-gray-300 tracking-wide">
          <Box size={16} className="inline ml-1 -mt-0.5" />
          Foamcut CNC
        </span>
      </div>
    </div>
  );
}

function ToolbarButton({
  icon, label, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className="w-8 h-8 flex items-center justify-center rounded text-gray-400 hover:bg-[#3d3d3d] hover:text-gray-200 transition-all duration-150"
    >
      {icon}
    </button>
  );
}
