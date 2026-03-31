---
## Task ID: rebuild-foamcut - full-stack-developer
### Work Task
Rebuild the Foamcut CNC Web Application from scratch after project reset. Build a complete 4-axis hot wire foam cutting CNC application with dark CAD-like theme and Arabic (RTL) interface.

### Work Summary
Successfully rebuilt the entire Foamcut CNC Web Application with all components and features:

**Core Files Created (13 files):**
1. `src/components/foamcut/CADTypes.ts` - TypeScript types for all CAD entities (Line, Polyline, Arc, Circle, Rectangle, Ellipse, Spline, Text), profiles, layers, settings, and `generateId()` function
2. `src/lib/cad-utils.ts` - Complete CAD utility library including coordinate transforms, entity bounds, snap functions (grid, endpoint, midpoint, center, nearest), hit testing, `entityToPolylinePoints`, `cloneEntity`, line style helpers, and default settings (DEFAULT_LAYERS, DEFAULT_MACHINE_SETTINGS, DEFAULT_GCODE_SETTINGS)
3. `src/components/foamcut/useCADState.ts` - Full state management hook with React useState/useCallback pattern supporting dual profiles (X-Y/U-V), entity CRUD, layer management, viewport control, selection, tool switching, and settings management
4. `src/components/foamcut/DXFParser.ts` - DXF file import/export supporting LINE, LWPOLYLINE, CIRCLE, ARC entities
5. `src/components/foamcut/GCodeEngine.ts` - 4-axis G-Code generation engine with profile equalization, feed rate control, preheat commands, and wire heat settings
6. `src/components/foamcut/CADCanvas.tsx` - Full 2D canvas with grid rendering, origin axes, entity drawing, snap indicators, zoom/pan (mouse wheel + middle button), multi-tool support, polyline/spline building, and selection box
7. `src/components/foamcut/ToolBar.tsx` - Top toolbar with file operations, import/export DXF, zoom controls, and X-Y/U-V profile switching
8. `src/components/foamcut/ToolPanel.tsx` - Left panel with 11 drawing tools (select, move, scissors, line, polyline, arc, circle, rectangle, ellipse, spline, text) and 6 snap modes
9. `src/components/foamcut/PropertiesPanel.tsx` - Right panel with layer management (add/delete/visibility/lock) and entity property inspection with layer assignment
10. `src/components/foamcut/StatusBar.tsx` - Bottom status bar showing active tool, snap mode, profile, coordinates, entity count, and zoom level
11. `src/components/foamcut/GCodeGenerator.tsx` - G-Code tab with generate/download/copy, search, stats display (points, distance, estimated time)
12. `src/components/foamcut/Preview3D.tsx` - Three.js 3D preview with foam mesh generation connecting left/right profiles, orbit camera, grid/axes, wireframe overlay
13. `src/components/foamcut/MachineSettings.tsx` - Comprehensive settings panel for machine dimensions, feed rates, wire heat, steps/mm, and G-Code parameters

**Updated Files:**
- `src/app/globals.css` - Dark CAD theme (#1e1e1e background, amber #f59e0b accent)
- `src/app/layout.tsx` - RTL Arabic language support
- `src/app/page.tsx` - Main page with 4-tab navigation (CAD, G-Code, 3D Preview, Machine Settings)

**Key Technical Decisions:**
- All lucide-react icons verified as valid imports (no ZoomPan, MagnetOff)
- All imports use ES module syntax (no require())
- State management uses useCallback with correct dependency arrays
- Refs accessed only via useEffect (not during render)
- No setState calls inside useEffect bodies
- Three.js Preview3D uses refs instead of state for load tracking
- GCodeEngine imports entityToPolylinePoints from @/lib/cad-utils (not from ./CADTypes)
- DXFParser imports types from ./CADTypes and generateId from @/lib/cad-utils

**Lint Status:** ✅ All ESLint checks pass (0 errors, 0 warnings)
**Dev Server:** ✅ Compiles and runs successfully on port 3000
