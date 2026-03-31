'use client';

import React, { useState, useMemo } from 'react';
import { Play, Download, Copy, FileText, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MachineSettings, GCodeSettings, CADEntity } from './CADTypes';
import { generateGCode, gcodeToString, GCodeResult } from './GCodeEngine';

interface GCodeGeneratorProps {
  leftEntities: CADEntity[];
  rightEntities: CADEntity[];
  machineSettings: MachineSettings;
  gcodeSettings: GCodeSettings;
}

export default function GCodeGenerator({
  leftEntities, rightEntities, machineSettings, gcodeSettings,
}: GCodeGeneratorProps) {
  const [gcode, setGcode] = useState<GCodeResult | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const handleGenerate = () => {
    const result = generateGCode(leftEntities, rightEntities, machineSettings, gcodeSettings);
    setGcode(result);
  };

  const handleDownload = () => {
    if (!gcode) return;
    const content = gcodeToString(gcode);
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'foamcut_4axis.nc';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    if (!gcode) return;
    const content = gcodeToString(gcode);
    navigator.clipboard.writeText(content);
  };

  const filteredLines = useMemo(() => {
    if (!gcode || !searchTerm) return gcode?.lines || [];
    return gcode.lines.filter(l =>
      l.line.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.description.includes(searchTerm)
    );
  }, [gcode, searchTerm]);

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e]" dir="rtl">
      {/* Header Controls */}
      <div className="flex items-center gap-3 px-4 py-3 bg-[#252525] border-b border-[#3d3d3d]">
        <Button
          onClick={handleGenerate}
          className="gap-2 bg-amber-500 hover:bg-amber-600 text-black font-bold"
        >
          <Play size={16} />
          إنشاء G-Code
        </Button>
        <Button
          onClick={handleDownload}
          disabled={!gcode}
          variant="outline"
          className="gap-2 border-[#3d3d3d] bg-[#2d2d2d] text-gray-300 hover:bg-[#3d3d3d] hover:text-white"
        >
          <Download size={16} />
          تحميل .nc
        </Button>
        <Button
          onClick={handleCopy}
          disabled={!gcode}
          variant="outline"
          className="gap-2 border-[#3d3d3d] bg-[#2d2d2d] text-gray-300 hover:bg-[#3d3d3d] hover:text-white"
        >
          <Copy size={16} />
          نسخ
        </Button>

        {/* Stats */}
        {gcode && (
          <div className="flex items-center gap-4 mr-auto text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <FileText size={14} className="text-amber-400" />
              {gcode.pointCount} نقطة
            </span>
            <span>المسافة: {gcode.totalDistance.toFixed(1)} مم</span>
            <span className="flex items-center gap-1">
              <Zap size={14} className="text-amber-400" />
              الزمن المقدر: {formatTime(gcode.estimatedTime)}
            </span>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="px-4 py-2 bg-[#252525] border-b border-[#3d3d3d]">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="بحث في G-Code..."
          className="w-full h-8 px-3 text-sm bg-[#1e1e1e] border border-[#3d3d3d] rounded text-gray-300 placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
          dir="ltr"
        />
      </div>

      {/* G-Code Content */}
      <div className="flex-1 overflow-y-auto p-4 font-mono text-sm" dir="ltr" style={{ maxHeight: 'calc(100vh - 280px)' }}>
        {!gcode ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-3">
            <FileText size={48} className="opacity-30" />
            <p className="text-sm">اضغط &quot;إنشاء G-Code&quot; لتوليد كود التحكم</p>
            <p className="text-xs text-gray-600">
              تأكد من وجود أشكال في كل من ملف X-Y وملف U-V
            </p>
            <div className="flex gap-6 mt-4 text-xs">
              <div className="text-center">
                <div className="text-amber-400 font-bold text-lg">{leftEntities.length}</div>
                <div>عناصر X-Y</div>
              </div>
              <div className="text-center">
                <div className="text-green-400 font-bold text-lg">{rightEntities.length}</div>
                <div>عناصر U-V</div>
              </div>
            </div>
          </div>
        ) : filteredLines.length === 0 ? (
          <div className="text-gray-500 text-center py-8">لا توجد نتائج</div>
        ) : (
          <div className="space-y-0">
            {filteredLines.map((line, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 py-0.5 px-2 rounded hover:bg-[#2a2a2a] transition-colors ${
                  line.line.startsWith(';') ? 'text-gray-600' :
                  line.line.startsWith('G') ? 'text-blue-300' :
                  line.line.startsWith('M') ? 'text-green-300' :
                  'text-gray-300'
                }`}
              >
                <span className="text-gray-600 w-10 text-right flex-shrink-0 select-none">
                  {line.line ? (idx + 1).toString().padStart(4, ' ') : ''}
                </span>
                <span className="flex-1 whitespace-pre">{line.line}</span>
                {line.description && (
                  <span className="text-gray-700 text-xs flex-shrink-0 mr-4">
                    {line.description}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function formatTime(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)} ثانية`;
  if (minutes < 60) return `${minutes.toFixed(1)} دقيقة`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hours} ساعة ${mins} دقيقة`;
}
