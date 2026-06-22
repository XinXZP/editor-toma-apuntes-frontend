// components/SpreadsheetComponent.jsx
import React, { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import {
    Upload, Download, FileSpreadsheet, Table, File as FileIcon,
    GripVertical, FilePlus, Plus, Maximize2, Minimize2,
    Bold, Italic, AlignLeft, AlignCenter, AlignRight,
    Undo2, Redo2, Sigma, Trash2,
    ArrowDownToLine, ArrowRightToLine, Copy, Scissors, ClipboardPaste,
    Hash, Percent, DollarSign, Trash,
    BarChart3, LineChart, PieChart, Radar, X, TrendingUp, Activity
} from 'lucide-react';
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
    PointElement, ArcElement, RadialLinearScale, Filler, Title, Tooltip, Legend,
} from 'chart.js';
import { Bar, Line, Pie, Doughnut, Radar as RadarChart, PolarArea } from 'react-chartjs-2';
import './SpreadsheetComponent.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, RadialLinearScale, Filler, Title, Tooltip, Legend);

const colIndexToKey = (index) => {
    let result = '';
    let n = index;
    do {
        result = String.fromCharCode(65 + (n % 26)) + result;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return result || 'A';
};

const colKeyToIndex = (key) => {
    let result = 0;
    for (let i = 0; i < key.length; i++) {
        result = result * 26 + (key.charCodeAt(i) - 65);
    }
    return result;
};

const parseCellRef = (ref) => {
    const match = ref.match(/([A-Z]+)(\d+)/);
    if (!match) return null;
    return { col: match[1], row: parseInt(match[2]) - 1 };
};

const getCellRef = (row, colKey) => `${colKey}${row + 1}`;

const splitIfArgs = (args) => {
    const parts = []; let depth = 0; let current = '';
    for (let i = 0; i < args.length; i++) {
        const char = args[i];
        if (char === '(') depth++;
        else if (char === ')') depth--;
        else if (char === ',' && depth === 0) { parts.push(current.trim()); current = ''; continue; }
        current += char;
    }
    parts.push(current.trim()); return parts;
};

const getRangeValues = (range, allData) => {
    const values = [];
    if (range.includes(':')) {
        const [start, end] = range.split(':');
        const startRef = parseCellRef(start); const endRef = parseCellRef(end);
        if (!startRef || !endRef) return values;
        for (let r = startRef.row; r <= endRef.row; r++) {
            for (let c = colKeyToIndex(startRef.col); c <= colKeyToIndex(endRef.col); c++) {
                const val = parseFloat(allData[r]?.[colIndexToKey(c)]);
                if (!isNaN(val)) values.push(val);
            }
        }
    } else {
        range.split(',').map(s => s.trim()).forEach(cell => {
            const ref = parseCellRef(cell);
            if (ref) { const val = parseFloat(allData[ref.row]?.[ref.col]); if (!isNaN(val)) values.push(val); }
        });
    }
    return values;
};

const evaluateFormula = (formula, allData) => {
    if (!formula || !formula.startsWith('=')) return formula;
    try {
        const expr = formula.substring(1).toUpperCase().trim();
        if (expr.startsWith('SUM(')) return getRangeValues(expr.slice(4, -1), allData).reduce((a, b) => a + b, 0);
        if (expr.startsWith('AVERAGE(') || expr.startsWith('AVG(')) {
            const range = expr.includes('AVERAGE(') ? expr.slice(8, -1) : expr.slice(4, -1);
            const vals = getRangeValues(range, allData);
            return vals.length > 0 ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 0;
        }
        if (expr.startsWith('COUNT(')) return getRangeValues(expr.slice(6, -1), allData).length;
        if (expr.startsWith('MAX(')) { const vals = getRangeValues(expr.slice(4, -1), allData); return vals.length > 0 ? Math.max(...vals) : 0; }
        if (expr.startsWith('MIN(')) { const vals = getRangeValues(expr.slice(4, -1), allData); return vals.length > 0 ? Math.min(...vals) : 0; }
        if (expr.startsWith('IF(')) {
            const parts = splitIfArgs(expr.slice(3, -1));
            if (parts.length < 3) return '#ERROR';
            const condition = parts[0].replace(/([A-Z]+)(\d+)/g, (match, col, row) => {
                const r = parseInt(row) - 1; const val = parseFloat(allData[r]?.[col]);
                return isNaN(val) ? 0 : val;
            });
            try { const result = new Function('return ' + condition)(); return result ? parts[1] : parts[2]; }
            catch (e) { return '#ERROR'; }
        }
        if (expr.startsWith('ROUND(')) {
            const args = expr.slice(6, -1).split(',');
            const val = parseFloat(args[0]); const decimals = parseInt(args[1]) || 0;
            return !isNaN(val) ? val.toFixed(decimals) : '#ERROR';
        }
        if (expr.startsWith('CONCATENATE(') || expr.startsWith('CONCAT(')) {
            const args = expr.includes('CONCATENATE(') ? expr.slice(12, -1) : expr.slice(7, -1);
            return splitIfArgs(args).map(p => {
                p = p.trim().replace(/^["']|["']$/g, '');
                if (/^[A-Z]+\d+$/.test(p)) { const ref = parseCellRef(p); if (ref) return allData[ref.row]?.[ref.col] || ''; }
                return p;
            }).join('');
        }
        const simpleExpr = expr.replace(/([A-Z]+)(\d+)/g, (match, col, row) => {
            const r = parseInt(row) - 1; const val = parseFloat(allData[r]?.[col]);
            return isNaN(val) ? 0 : val;
        });
        const result = new Function('return ' + simpleExpr)();
        return isNaN(result) ? '#ERROR' : result;
    } catch (e) { return '#ERROR'; }
};

const formatValue = (value, format) => {
    if (value === '' || value === undefined || value === null) return '';
    const num = parseFloat(value);
    if (isNaN(num)) return value;
    switch (format?.type) {
        case 'number': return num.toFixed(format.decimals || 0);
        case 'currency': return new Intl.NumberFormat('es-ES', { style: 'currency', currency: format.currency || 'EUR', minimumFractionDigits: format.decimals || 2 }).format(num);
        case 'percentage': return (num * 100).toFixed(format.decimals || 0) + '%';
        default: return value;
    }
};

const adjustFormula = (formula, fromRow, toRow, fromCol, toCol) => {
    const rowDiff = toRow - fromRow; const colDiff = toCol - fromCol;
    return formula.replace(/([A-Z]+)(\d+)/g, (match, col, row) => {
        const r = parseInt(row) - 1; const c = colKeyToIndex(col);
        return `${colIndexToKey(c + colDiff)}${r + rowDiff + 1}`;
    });
};

const DEFAULT_ROWS = 30; const DEFAULT_COLS = 12;
const DEFAULT_COL_WIDTH = 100; const DEFAULT_ROW_HEIGHT = 28;
const DRAG_THRESHOLD = 5;

const CHART_TYPES = [
    { id: 'bar', label: 'Barras', icon: BarChart3, component: Bar },
    { id: 'line', label: 'Líneas', icon: LineChart, component: Line },
    { id: 'pie', label: 'Circular', icon: PieChart, component: Pie },
    { id: 'doughnut', label: 'Anillo', icon: PieChart, component: Doughnut },
    { id: 'radar', label: 'Radar', icon: Radar, component: RadarChart },
    { id: 'polarArea', label: 'Área Polar', icon: Activity, component: PolarArea },
];

const CHART_COLORS = [
    'rgba(37, 99, 235, 0.7)', 'rgba(239, 68, 68, 0.7)', 'rgba(34, 197, 94, 0.7)',
    'rgba(245, 158, 11, 0.7)', 'rgba(168, 85, 247, 0.7)', 'rgba(236, 72, 153, 0.7)',
    'rgba(14, 165, 233, 0.7)', 'rgba(249, 115, 22, 0.7)', 'rgba(20, 184, 166, 0.7)',
    'rgba(99, 102, 241, 0.7)',
];

const CHART_BORDERS = CHART_COLORS.map(c => c.replace('0.7', '1'));

// ============================================
// PANEL DE GRÁFICOS
// ============================================

const ChartPanel = ({ data, getDisplayValue, onClose, selectedRange, selectedCell, onEmbedChart }) => {
    const [chartType, setChartType] = useState('bar');
    const [dataRange, setDataRange] = useState('');
    const [chartTitle, setChartTitle] = useState('Gráfico');
    const [useFirstRowAsLabels, setUseFirstRowAsLabels] = useState(true);
    const [useFirstColAsLabels, setUseFirstColAsLabels] = useState(false);
    const [chartData, setChartData] = useState(null);
    const [chartOptions, setChartOptions] = useState(null);

    useEffect(() => {
        if (selectedRange) {
            const start = getCellRef(selectedRange.start.row, selectedRange.start.col);
            const end = getCellRef(selectedRange.end.row, selectedRange.end.col);
            setDataRange(`${start}:${end}`);
        } else if (selectedCell) {
            const { row, col } = selectedCell;
            const colIdx = colKeyToIndex(col);
            let maxRow = row;
            while (maxRow < data.length - 1 && data[maxRow + 1]?.[col] !== undefined && data[maxRow + 1]?.[col] !== '') {
                maxRow++;
            }
            let maxCol = colIdx;
            while (maxCol < 26) {
                const nextCol = colIndexToKey(maxCol + 1);
                let hasData = false;
                for (let r = row; r <= maxRow; r++) {
                    if (data[r]?.[nextCol] !== undefined && data[r]?.[nextCol] !== '') {
                        hasData = true; break;
                    }
                }
                if (!hasData) break;
                maxCol++;
            }
            const end = getCellRef(maxRow, colIndexToKey(maxCol));
            setDataRange(`${getCellRef(row, col)}:${end}`);
        }
    }, [selectedRange, selectedCell, data]);

    const parseRange = (rangeStr) => {
        if (!rangeStr.includes(':')) return null;
        const [start, end] = rangeStr.split(':');
        const startRef = parseCellRef(start);
        const endRef = parseCellRef(end);
        if (!startRef || !endRef) return null;
        return {
            startRow: startRef.row,
            startCol: colKeyToIndex(startRef.col),
            endRow: endRef.row,
            endCol: colKeyToIndex(endRef.col),
        };
    };

    const generateChart = useCallback(() => {
        const range = parseRange(dataRange);
        if (!range) return;

        const { startRow, startCol, endRow, endCol } = range;
        const datasets = [];
        const labels = [];

        const labelRow = useFirstRowAsLabels ? startRow : null;
        const labelCol = useFirstColAsLabels ? startCol : null;

        for (let r = startRow; r <= endRow; r++) {
            if (labelRow !== null && r === labelRow) continue;
            if (labelCol !== null) {
                const labelVal = data[r]?.[colIndexToKey(labelCol)] || `Fila ${r + 1}`;
                labels.push(labelVal);
            } else {
                labels.push(`Fila ${r + 1}`);
            }
        }

        for (let c = startCol; c <= endCol; c++) {
            if (labelCol !== null && c === labelCol) continue;

            const seriesData = [];
            for (let r = startRow; r <= endRow; r++) {
                if (labelRow !== null && r === labelRow) continue;
                const displayVal = getDisplayValue(r, colIndexToKey(c));
                const numVal = parseFloat(displayVal.toString().replace(/[^0-9.-]/g, ''));
                seriesData.push(isNaN(numVal) ? 0 : numVal);
            }

            let seriesName = `Serie ${c - startCol + 1}`;
            if (labelRow !== null) {
                seriesName = data[labelRow]?.[colIndexToKey(c)] || seriesName;
            } else if (labelCol !== null) {
                seriesName = `Columna ${colIndexToKey(c)}`;
            }

            const colorIdx = datasets.length % CHART_COLORS.length;
            datasets.push({
                label: seriesName,
                data: seriesData,
                backgroundColor: chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea'
                    ? seriesData.map((_, i) => CHART_COLORS[i % CHART_COLORS.length])
                    : CHART_COLORS[colorIdx],
                borderColor: chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea'
                    ? seriesData.map((_, i) => CHART_BORDERS[i % CHART_BORDERS.length])
                    : CHART_BORDERS[colorIdx],
                borderWidth: 2,
                tension: chartType === 'line' ? 0.3 : 0,
                fill: chartType === 'line' ? false : undefined,
            });
        }

        const finalDatasets = (chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea')
            ? [datasets[0]].filter(Boolean)
            : datasets;

        const newChartData = { labels, datasets: finalDatasets };

        const newOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, padding: 15 } },
                title: { display: true, text: chartTitle, font: { size: 16, weight: 'bold' } },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const label = context.dataset.label || '';
                            const value = context.parsed.y !== undefined ? context.parsed.y : context.parsed;
                            return `${label}: ${value}`;
                        }
                    }
                }
            },
            scales: (chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea' || chartType === 'radar') ? {} : {
                y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                x: { grid: { display: false } }
            },
        };

        setChartData(newChartData);
        setChartOptions(newOptions);
    }, [dataRange, data, chartType, chartTitle, useFirstRowAsLabels, useFirstColAsLabels, getDisplayValue]);

    // CORRECCIÓN: Evitar loop infinito usando ref para controlar ejecución
    const chartGeneratedRef = useRef(false);
    useEffect(() => {
        if (!chartGeneratedRef.current) {
            generateChart();
            chartGeneratedRef.current = true;
        }
    }, [generateChart]);

    // Resetear ref cuando cambian parámetros clave
    useEffect(() => {
        chartGeneratedRef.current = false;
    }, [dataRange, chartType, chartTitle, useFirstRowAsLabels, useFirstColAsLabels]);

    const ChartComponent = CHART_TYPES.find(t => t.id === chartType)?.component || Bar;

    const handleEmbed = () => {
        if (!chartData || !chartOptions) return;

        const canvas = document.querySelector('.ss-chart-preview canvas');
        let imageBase64 = null;
        if (canvas) {
            try {
                imageBase64 = canvas.toDataURL('image/png');
            } catch (e) {
                console.warn('Error capturando imagen:', e);
            }
        }


        onEmbedChart({
            type: chartType,
            title: chartTitle,
            data: chartData,
            options: chartOptions,
            range: dataRange,
            imageBase64: imageBase64,
        });
    };

    return (
        <div className="ss-chart-panel">
            <div className="ss-chart-header">
                <h3><BarChart3 size={18} /> Generador de Gráficos</h3>
                <button className="ss-btn icon" onClick={onClose}><X size={16} /></button>
            </div>
            <div className="ss-chart-config">
                <div className="ss-chart-field">
                    <label>Tipo de gráfico:</label>
                    <div className="ss-chart-type-selector">
                        {CHART_TYPES.map(type => (
                            <button key={type.id} className={`ss-chart-type-btn ${chartType === type.id ? 'active' : ''}`}
                                    onClick={() => setChartType(type.id)} title={type.label}>
                                <type.icon size={16} />
                                <span>{type.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
                <div className="ss-chart-field-row">
                    <div className="ss-chart-field">
                        <label>Rango de datos:</label>
                        <input type="text" value={dataRange} onChange={(e) => setDataRange(e.target.value)}
                               placeholder="A1:D10" className="ss-chart-input" />
                    </div>
                    <div className="ss-chart-field">
                        <label>Título:</label>
                        <input type="text" value={chartTitle} onChange={(e) => setChartTitle(e.target.value)}
                               placeholder="Título del gráfico" className="ss-chart-input" />
                    </div>
                </div>
                <div className="ss-chart-field-row">
                    <label className="ss-chart-checkbox">
                        <input type="checkbox" checked={useFirstRowAsLabels}
                               onChange={(e) => setUseFirstRowAsLabels(e.target.checked)} />
                        <span>Primera fila como etiquetas de serie</span>
                    </label>
                    <label className="ss-chart-checkbox">
                        <input type="checkbox" checked={useFirstColAsLabels}
                               onChange={(e) => setUseFirstColAsLabels(e.target.checked)} />
                        <span>Primera columna como etiquetas de eje X</span>
                    </label>
                </div>
                <div className="ss-chart-actions">
                    <button className="ss-btn primary" onClick={() => { chartGeneratedRef.current = false; generateChart(); }}>
                        <TrendingUp size={14} /> Actualizar
                    </button>
                    <button className="ss-btn primary" onClick={handleEmbed} disabled={!chartData}>
                        <BarChart3 size={14} /> Insertar en hoja
                    </button>
                </div>
            </div>
            <div className="ss-chart-preview">
                {chartData && chartOptions ? (
                    <div className="ss-chart-canvas-wrapper">
                        <ChartComponent data={chartData} options={chartOptions} />
                    </div>
                ) : (
                    <div className="ss-chart-placeholder">
                        <BarChart3 size={48} opacity={0.3} />
                        <p>Selecciona un rango de datos para generar el gráfico</p>
                    </div>
                )}
            </div>
        </div>
    );
};

// ============================================
// GRÁFICO EMBEBIDO
// ============================================

const EmbeddedChart = ({ chartConfig, onDelete, isReadOnly }) => {
    const ChartComponent = CHART_TYPES.find(t => t.id === chartConfig.type)?.component || Bar;

    return (
        <div className="ss-embedded-chart">
            <div className="ss-embedded-chart-header">
                <span className="ss-embedded-chart-title">{chartConfig.title}</span>
                <button className="ss-btn icon" onClick={onDelete} disabled={isReadOnly} title="Eliminar gráfico">
                    <X size={14} />
                </button>
            </div>
            <div className="ss-embedded-chart-canvas">
                <ChartComponent data={chartConfig.data} options={chartConfig.options} plugins={[
                    {
                        id: `export-plugin-${chartConfig.id}`,
                        afterRender(chartInstance) {

                            if (!chartInstance?.canvas) return;

                            chartInstance.canvas.setAttribute(
                                'data-chart-id',
                                chartConfig.id
                            );
                        }
                    }
                ]} />
            </div>
        </div>
    );
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================

const SpreadsheetComponent = ({ node, updateAttributes, deleteNode, editor }) => {

    // Determinar si el editor está en modo solo lectura
    const isReadOnly = !editor?.isEditable;

    const tableRef = useRef(null);
    const fileInputRef = useRef(null);
    const inputRef = useRef(null);
    const [exportMenuOpen, setExportMenuOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [selectedCell, setSelectedCell] = useState(null);
    const [selectedRange, setSelectedRange] = useState(null);
    const [editingCell, setEditingCell] = useState(null);
    const [editValue, setEditValue] = useState('');
    const [formulaValue, setFormulaValue] = useState('');
    const [history, setHistory] = useState([]);
    const [historyIndex, setHistoryIndex] = useState(-1);
    const [rowCount, setRowCount] = useState(DEFAULT_ROWS);
    const [colCount, setColCount] = useState(DEFAULT_COLS);
    const [colWidths, setColWidths] = useState({});
    const [rowHeights, setRowHeights] = useState({});
    const [contextMenu, setContextMenu] = useState(null);
    const [clipboard, setClipboard] = useState(null);
    const [resizing, setResizing] = useState(null);
    const [resizeStart, setResizeStart] = useState(null);
    const [cellFormats, setCellFormats] = useState({});
    const [mouseDownPos, setMouseDownPos] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStartCell, setDragStartCell] = useState(null);
    const [showChartPanel, setShowChartPanel] = useState(false);
    const [embeddedCharts, setEmbeddedCharts] = useState([]);

    // CORRECCIÓN: Usar ref para acceder siempre a los datos más recientes de node.attrs
    const nodeRef = useRef(node);
    useEffect(() => { nodeRef.current = node; }, [node]);

    const { data: initialData } = node.attrs;

    const resizingRef = useRef(null);
    const resizeStartRef = useRef(null);

    useEffect(() => { resizingRef.current = resizing; }, [resizing]);
    useEffect(() => { resizeStartRef.current = resizeStart; }, [resizeStart]);

    const [resizePreview, setResizePreview] = useState(null);

    // CORRECCIÓN: Función robusta para inicializar datos desde node.attrs
    const initData = useCallback(() => {
        const currentNode = nodeRef.current || node;
        const savedData = currentNode?.attrs?.data;

        // Intentar restaurar desde la estructura completa de sheets
        if (savedData && savedData.sheets && savedData.sheets['sheet-1']) {
            const sheet = savedData.sheets['sheet-1'];
            const cellData = sheet.cellData || {};
            const savedCharts = sheet.charts || [];

            // Calcular dimensiones
            let maxRow = DEFAULT_ROWS;
            let maxCol = DEFAULT_COLS;

            Object.keys(cellData).forEach(key => {
                const [r, c] = key.split(',').map(Number);
                maxRow = Math.max(maxRow, r + 3);
                maxCol = Math.max(maxCol, c + 3);
            });

            // Restaurar datos de celdas
            const data = Array(maxRow).fill(null).map(() => ({}));
            const formats = {};

            Object.entries(cellData).forEach(([key, cell]) => {
                const [r, c] = key.split(',').map(Number);
                const colKey = colIndexToKey(c);
                if (data[r]) {
                    data[r][colKey] = cell.v?.toString() || '';
                    if (cell.format) formats[key] = cell.format;
                }
            });

            // Restaurar gráficos
            if (savedCharts.length > 0) {
                setEmbeddedCharts(savedCharts);
            }

            // Restaurar metadatos si existen
            if (sheet.metadata) {
                if (sheet.metadata.colWidths) setColWidths(sheet.metadata.colWidths);
                if (sheet.metadata.rowHeights) setRowHeights(sheet.metadata.rowHeights);
            }

            setRowCount(maxRow);
            setColCount(maxCol);
            setCellFormats(formats);

            return data;
        }

        // Fallback: estructura antigua o vacía
        if (savedData && savedData.cellData) {
            const maxRow = Math.max(...Object.keys(savedData.cellData).map(k => parseInt(k.split(',')[0])), 0) + 3;
            const maxCol = Math.max(...Object.keys(savedData.cellData).map(k => parseInt(k.split(',')[1])), 0) + 3;
            const rows = Math.max(maxRow, DEFAULT_ROWS);
            const cols = Math.max(maxCol, DEFAULT_COLS);
            setRowCount(rows);
            setColCount(cols);
            const data = Array(rows).fill(null).map(() => ({}));
            const formats = {};
            Object.entries(savedData.cellData).forEach(([key, cell]) => {
                const [r, c] = key.split(',').map(Number);
                const colKey = colIndexToKey(c);
                if (data[r]) {
                    data[r][colKey] = cell.v?.toString() || '';
                    if (cell.format) formats[key] = cell.format;
                }
            });
            setCellFormats(formats);
            return data;
        }

        return Array(DEFAULT_ROWS).fill(null).map(() => ({}));
    }, [node]);

    // CORRECCIÓN: Inicializar estado con useEffect para reaccionar a cambios en node.attrs
    const [data, setData] = useState(() => {
        // Inicialización lazy - solo se ejecuta una vez
        return Array(DEFAULT_ROWS).fill(null).map(() => ({}));
    });

    // Efecto para sincronizar con node.attrs al montar y cuando cambie
    useEffect(() => {
        const restoredData = initData();
        setData(restoredData);

        // Inicializar historial con estado restaurado
        const initialFormats = { ...cellFormats };
        const initialCharts = [...embeddedCharts];
        const state = {
            data: JSON.parse(JSON.stringify(restoredData)),
            formats: initialFormats,
            colWidths: { ...colWidths },
            rowHeights: { ...rowHeights },
            rowCount: restoredData.length,
            colCount: Math.max(...restoredData.map(row => Object.keys(row).length), DEFAULT_COLS),
            charts: initialCharts
        };
        setHistory([state]);
        setHistoryIndex(0);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialData?.id]); // Dependencia en ID para detectar cambios reales

    // HISTORIAL
    const saveToHistory = useCallback((newData, newFormats, newColWidths, newRowHeights, newCharts) => {
        if (isReadOnly) return;
        const state = {
            data: JSON.parse(JSON.stringify(newData)),
            formats: { ...newFormats },
            colWidths: { ...newColWidths },
            rowHeights: { ...newRowHeights },
            rowCount: newData.length,
            colCount: Math.max(...newData.map(row => Object.keys(row).length), DEFAULT_COLS),
            charts: newCharts ? [...newCharts] : undefined
        };
        setHistory(prev => {
            const sliced = prev.slice(0, historyIndex + 1);
            sliced.push(state);
            return sliced.slice(-50);
        });
        setHistoryIndex(prev => Math.min(prev + 1, 49));
    }, [historyIndex]);

    const handleUndo = useCallback(() => {
        if (isReadOnly || historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        const state = history[newIndex];
        setHistoryIndex(newIndex);
        setData(JSON.parse(JSON.stringify(state.data)));
        setCellFormats({ ...state.formats });
        setColWidths({ ...state.colWidths });
        setRowHeights({ ...state.rowHeights });
        setRowCount(state.rowCount);
        setColCount(state.colCount);
        if (state.charts) setEmbeddedCharts(state.charts);
    }, [historyIndex, history]);

    const handleRedo = useCallback(() => {
        if (isReadOnly || historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        const state = history[newIndex];
        setHistoryIndex(newIndex);
        setData(JSON.parse(JSON.stringify(state.data)));
        setCellFormats({ ...state.formats });
        setColWidths({ ...state.colWidths });
        setRowHeights({ ...state.rowHeights });
        setRowCount(state.rowCount);
        setColCount(state.colCount);
        if (state.charts) setEmbeddedCharts(state.charts);
    }, [historyIndex, history]);

    // CORRECCIÓN: notifyChange ahora guarda de forma robusta incluyendo gráficos
    const notifyChange = useCallback((newData, newFormats, newCharts) => {
        if (isReadOnly) return;
        const cellData = {};
        newData.forEach((row, r) => {
            Object.entries(row).forEach(([colKey, value]) => {
                if (value !== '' && value !== undefined && value !== null) {
                    const c = colKeyToIndex(colKey);
                    const key = `${r},${c}`;
                    cellData[key] = {
                        v: value,
                        t: typeof value === 'number' ? 'n' : 's',
                        format: newFormats?.[key]
                    };
                }
            });
        });

        const chartsToSave = newCharts !== undefined ? newCharts : embeddedCharts;

        updateAttributes({
            data: {
                id: initialData?.id || 'sheet-' + Date.now(),
                name: 'Hoja 1',
                sheetOrder: ['sheet-1'],
                sheets: {
                    'sheet-1': {
                        id: 'sheet-1',
                        name: 'Hoja 1',
                        rowCount: newData.length,
                        columnCount: colCount,
                        cellData,
                        charts: chartsToSave,
                        // Guardar también metadatos adicionales para restauración completa
                        metadata: {
                            colWidths,
                            rowHeights,
                            lastModified: new Date().toISOString()
                        }
                    }
                }
            }
        });
    }, [initialData, colCount, colWidths, rowHeights, updateAttributes, embeddedCharts]);

    // VALORES Y FORMATOS
    const getCellFormat = useCallback((rowIndex, colKey) => cellFormats[`${rowIndex},${colKeyToIndex(colKey)}`], [cellFormats]);

    const getDisplayValue = useCallback((rowIndex, colKey) => {
        const rawValue = data[rowIndex]?.[colKey] || '';
        const format = getCellFormat(rowIndex, colKey);
        if (typeof rawValue === 'string' && rawValue.startsWith('=')) {
            const result = evaluateFormula(rawValue, data);
            return format ? formatValue(result, format) : result;
        }
        return format ? formatValue(rawValue, format) : rawValue;
    }, [data, getCellFormat]);

    const getRawValue = useCallback((rowIndex, colKey) => data[rowIndex]?.[colKey] || '', [data]);

    const isInRange = useCallback((row, colKey) => {
        if (!selectedRange) return false;
        const colIdx = colKeyToIndex(colKey);
        const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
        const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
        const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        return row >= minRow && row <= maxRow && colIdx >= minCol && colIdx <= maxCol;
    }, [selectedRange]);

    // EDICIÓN DE CELDAS
    const handleCellChange = useCallback((rowIndex, colKey, newValue) => {
        if (isReadOnly) return;
        const newData = data.map((row, r) => r === rowIndex ? { ...row, [colKey]: newValue } : row);
        setData(newData);
        saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, cellFormats, embeddedCharts);
        setFormulaValue(newValue);
    }, [data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const handleEditSubmit = useCallback(() => {
        if (isReadOnly) { setEditingCell(null); return; }
        if (editingCell) {
            handleCellChange(editingCell.row, editingCell.col, editValue);
            setEditingCell(null);
        }
    }, [editingCell, editValue, handleCellChange]);

    const handleEditCancel = useCallback(() => {
        setEditingCell(null);
        setEditValue('');
    }, []);

    // PORTAPAPELES
    const handleCopy = useCallback(() => {
        if (!selectedCell) return;
        if (selectedRange) {
            const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
            const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
            const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const copiedData = [];
            const copiedFormats = [];
            for (let r = minRow; r <= maxRow; r++) {
                const rowData = [];
                const rowFormats = [];
                for (let c = minCol; c <= maxCol; c++) {
                    rowData.push(data[r]?.[colIndexToKey(c)] || '');
                    rowFormats.push(cellFormats[`${r},${c}`] || null);
                }
                copiedData.push(rowData);
                copiedFormats.push(rowFormats);
            }
            setClipboard({ type: 'range', data: copiedData, formats: copiedFormats, rows: maxRow - minRow + 1, cols: maxCol - minCol + 1 });
        } else {
            const raw = getRawValue(selectedCell.row, selectedCell.col);
            const format = getCellFormat(selectedCell.row, selectedCell.col);
            setClipboard({ type: 'cell', data: raw, format, row: selectedCell.row, col: selectedCell.col });
        }
    }, [selectedCell, selectedRange, data, cellFormats, getRawValue, getCellFormat]);

    const handleCut = useCallback(() => {
        if (isReadOnly) return;
        handleCopy();
        if (selectedRange) {
            const newData = [...data];
            const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
            const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
            const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            for (let r = minRow; r <= maxRow; r++) {
                for (let c = minCol; c <= maxCol; c++) {
                    if (newData[r]) delete newData[r][colIndexToKey(c)];
                }
            }
            setData(newData);
            saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
            notifyChange(newData, cellFormats, embeddedCharts);
        } else if (selectedCell) {
            handleCellChange(selectedCell.row, selectedCell.col, '');
        }
    }, [handleCopy, selectedCell, selectedRange, data, cellFormats, colWidths, rowHeights, embeddedCharts, handleCellChange, saveToHistory, notifyChange]);

    const handlePaste = useCallback((externalData = null) => {
        if (isReadOnly || !selectedCell) return;
        const newData = [...data];
        const newFormats = { ...cellFormats };

        // Handle external paste (from browser/OS clipboard)
        if (externalData) {
            for (let r = 0; r < externalData.length; r++) {
                const targetRow = selectedCell.row + r;
                if (targetRow >= rowCount) break;
                for (let c = 0; c < externalData[r].length; c++) {
                    const targetCol = colKeyToIndex(selectedCell.col) + c;
                    if (targetCol >= colCount) break;
                    const colKey = colIndexToKey(targetCol);
                    let cellValue = externalData[r][c];
                    if (cellValue && !isNaN(parseFloat(cellValue)) && cellValue.toString().match(/^-?\d+(\.\d+)?$/)) {
                        cellValue = parseFloat(cellValue);
                    }
                    newData[targetRow] = { ...newData[targetRow], [colKey]: cellValue !== undefined ? String(cellValue) : '' };
                }
            }
            setData(newData);
            saveToHistory(newData, newFormats, colWidths, rowHeights, embeddedCharts);
            notifyChange(newData, newFormats, embeddedCharts);
            return;
        }

        // Handle internal paste (from component clipboard)
        if (!clipboard) return;
        if (clipboard.type === 'range') {
            for (let r = 0; r < clipboard.rows; r++) {
                const targetRow = selectedCell.row + r;
                if (targetRow >= rowCount) break;
                for (let c = 0; c < clipboard.cols; c++) {
                    const targetCol = colKeyToIndex(selectedCell.col) + c;
                    if (targetCol >= colCount) break;
                    const colKey = colIndexToKey(targetCol);
                    newData[targetRow] = { ...newData[targetRow], [colKey]: clipboard.data[r][c] };
                    if (clipboard.formats[r][c]) newFormats[`${targetRow},${targetCol}`] = clipboard.formats[r][c];
                }
            }
        } else {
            const colIdx = colKeyToIndex(selectedCell.col);
            newData[selectedCell.row] = { ...newData[selectedCell.row], [selectedCell.col]: clipboard.data };
            if (clipboard.format) newFormats[`${selectedCell.row},${colIdx}`] = clipboard.format;
        }
        setData(newData);
        setCellFormats(newFormats);
        saveToHistory(newData, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, newFormats, embeddedCharts);
    }, [clipboard, selectedCell, data, cellFormats, colWidths, rowHeights, rowCount, colCount, embeddedCharts, saveToHistory, notifyChange]);

    // FILL DOWN / FILL RIGHT
    const handleFillDown = useCallback(() => {
        if (isReadOnly || !selectedRange) return;
        const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
        const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
        const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const newData = [...data];
        for (let c = minCol; c <= maxCol; c++) {
            const colKey = colIndexToKey(c);
            const sourceValue = data[minRow]?.[colKey] || '';
            for (let r = minRow + 1; r <= maxRow; r++) {
                let value = sourceValue;
                if (typeof sourceValue === 'string' && sourceValue.startsWith('=')) value = adjustFormula(sourceValue, minRow, r, c, c);
                newData[r] = { ...newData[r], [colKey]: value };
            }
        }
        setData(newData);
        saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, cellFormats, embeddedCharts);
    }, [selectedRange, data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const handleFillRight = useCallback(() => {
        if (isReadOnly || !selectedRange) return;
        const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
        const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
        const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const newData = [...data];
        for (let r = minRow; r <= maxRow; r++) {
            const sourceColKey = colIndexToKey(minCol);
            const sourceValue = data[r]?.[sourceColKey] || '';
            for (let c = minCol + 1; c <= maxCol; c++) {
                const colKey = colIndexToKey(c);
                let value = sourceValue;
                if (typeof sourceValue === 'string' && sourceValue.startsWith('=')) value = adjustFormula(sourceValue, r, r, minCol, c);
                newData[r] = { ...newData[r], [colKey]: value };
            }
        }
        setData(newData);
        saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, cellFormats, embeddedCharts);
    }, [selectedRange, data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    // NAVEGACIÓN CON TECLADO
    const handleTableKeyDown = useCallback((e) => {
        if (isReadOnly) return;
        if (editingCell) {
            if (e.key === 'Escape') {
                e.preventDefault();
                handleEditCancel();
                setTimeout(() => { if (tableRef.current) tableRef.current.focus({ preventScroll: true }); }, 0);
            }
            return;
        }

        if (!selectedCell) return;
        const { row, col } = selectedCell;
        const colIdx = colKeyToIndex(col);

        if (e.key === 'ArrowUp' && row > 0) {
            e.preventDefault();
            setSelectedCell({ row: row - 1, col });
            setSelectedRange(null);
            setFormulaValue(getRawValue(row - 1, col));
        }
        else if (e.key === 'ArrowDown' && row < rowCount - 1) {
            e.preventDefault();
            setSelectedCell({ row: row + 1, col });
            setSelectedRange(null);
            setFormulaValue(getRawValue(row + 1, col));
        }
        else if (e.key === 'ArrowLeft' && colIdx > 0) {
            e.preventDefault();
            setSelectedCell({ row, col: colIndexToKey(colIdx - 1) });
            setSelectedRange(null);
            setFormulaValue(getRawValue(row, colIndexToKey(colIdx - 1)));
        }
        else if (e.key === 'ArrowRight' && colIdx < colCount - 1) {
            e.preventDefault();
            setSelectedCell({ row, col: colIndexToKey(colIdx + 1) });
            setSelectedRange(null);
            setFormulaValue(getRawValue(row, colIndexToKey(colIdx + 1)));
        }
        else if (e.key === 'Enter') {
            e.preventDefault();
            setEditingCell({ row, col });
            setEditValue(getRawValue(row, col));
            setFormulaValue(getRawValue(row, col));
        }
        else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            if (selectedRange) {
                const newData = [...data];
                const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
                const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
                const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
                const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
                for (let r = minRow; r <= maxRow; r++) {
                    for (let c = minCol; c <= maxCol; c++) {
                        if (newData[r]) delete newData[r][colIndexToKey(c)];
                    }
                }
                setData(newData);
                saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
                notifyChange(newData, cellFormats, embeddedCharts);
            } else {
                handleCellChange(row, col, '');
            }
            setFormulaValue('');
        }
        else if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) { e.preventDefault(); handleCopy(); }
        else if (e.ctrlKey && (e.key === 'v' || e.key === 'V')) {
            e.preventDefault();
            if (clipboard) {
                handlePaste();
            } else {
                navigator.clipboard.readText().then(text => {
                    if (text && selectedCell) {
                        const rows = text.split(/\r?\n/).filter(row => row.length > 0);
                        const parsedData = rows.map(row => row.split('\t'));
                        if (parsedData.length > 0 && parsedData[0].length > 0) {
                            handlePaste(parsedData);
                        }
                    }
                }).catch(() => {
                    handlePaste();
                });
            }
        }
        else if (e.ctrlKey && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); handleCut(); }
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            setEditingCell({ row, col });
            setEditValue(e.key);
            setFormulaValue(e.key);
        }
    }, [selectedCell, editingCell, selectedRange, rowCount, colCount, data, cellFormats, colWidths, rowHeights, embeddedCharts, getRawValue, handleCellChange, saveToHistory, notifyChange, handleCopy, handlePaste, handleCut, handleEditCancel]);

    // BARRA DE FÓRMULAS
    const handleFormulaBarChange = useCallback((e) => {
        if (isReadOnly) return;
        const newValue = e.target.value;
        setFormulaValue(newValue);
        if (selectedCell) {
            if (!editingCell) {
                setEditingCell({ row: selectedCell.row, col: selectedCell.col });
            }
            setEditValue(newValue);
        }
    }, [selectedCell, editingCell]);

    // CLIC Y ARRASTRE
    const handleCellMouseDown = useCallback((rowIndex, colKey, e) => {
        e.preventDefault();
        e.stopPropagation();

        if (isReadOnly) {
            setSelectedCell({ row: rowIndex, col: colKey });
            setSelectedRange(null);
            const raw = getRawValue(rowIndex, colKey);
            setFormulaValue(raw);
            setEditingCell(null);
            setContextMenu(null);
            setTimeout(() => {
                if (tableRef.current) tableRef.current.focus({ preventScroll: true });
            }, 0);
            return;
        }

        if (editingCell) {
            handleEditSubmit();
        }

        if (e.shiftKey && selectedCell) {
            setSelectedRange({ start: selectedCell, end: { row: rowIndex, col: colKey } });
            setSelectedCell({ row: rowIndex, col: colKey });
            setMouseDownPos(null);
            setIsDragging(false);
            return;
        }

        setMouseDownPos({ x: e.clientX, y: e.clientY });
        setDragStartCell({ row: rowIndex, col: colKey });
        setIsDragging(false);
        setSelectedCell({ row: rowIndex, col: colKey });
        setSelectedRange(null);
        const raw = getRawValue(rowIndex, colKey);
        setFormulaValue(raw);
        setEditingCell(null);
        setContextMenu(null);

        setTimeout(() => {
            if (tableRef.current) {
                tableRef.current.focus({ preventScroll: true });
            }
        }, 0);
    }, [getRawValue, selectedCell, editingCell, handleEditSubmit]);

    const handleCellMouseMove = useCallback((rowIndex, colKey, e) => {
        if (!mouseDownPos || !dragStartCell) return;
        const dx = Math.abs(e.clientX - mouseDownPos.x);
        const dy = Math.abs(e.clientY - mouseDownPos.y);
        if (!isDragging && (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD)) {
            setIsDragging(true);
        }
        if (isDragging || (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD)) {
            setSelectedRange({ start: dragStartCell, end: { row: rowIndex, col: colKey } });
            setSelectedCell({ row: rowIndex, col: colKey });
        }
    }, [mouseDownPos, dragStartCell, isDragging]);

    const handleCellMouseUp = useCallback(() => {
        setMouseDownPos(null);
        setDragStartCell(null);
        setIsDragging(false);
    }, []);

    useEffect(() => {
        if (mouseDownPos) {
            const handleGlobalMouseUp = () => handleCellMouseUp();
            window.addEventListener('mouseup', handleGlobalMouseUp);
            return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
        }
    }, [mouseDownPos, handleCellMouseUp]);

    const handleCellDoubleClick = useCallback((rowIndex, colKey) => {
        if (isReadOnly) return;
        setSelectedCell({ row: rowIndex, col: colKey });
        setEditingCell({ row: rowIndex, col: colKey });
        const raw = getRawValue(rowIndex, colKey);
        setEditValue(raw);
        setFormulaValue(raw);
        setSelectedRange(null);
    }, [getRawValue]);

    // EDICIÓN - CORREGIDO: flechas navegan entre celdas en modo edición
    const handleEditKeyDown = useCallback((e) => {
        if (isReadOnly) return;
        if (e.key === 'Enter') {
            e.preventDefault();
            handleEditSubmit();
            if (editingCell && editingCell.row < rowCount - 1) {
                const nextRow = editingCell.row + 1;
                const nextCol = editingCell.col;
                setTimeout(() => {
                    setSelectedCell({ row: nextRow, col: nextCol });
                    setSelectedRange(null);
                    const nextRaw = getRawValue(nextRow, nextCol);
                    setFormulaValue(nextRaw);
                    setEditingCell({ row: nextRow, col: nextCol });
                    setEditValue(nextRaw);
                }, 0);
            } else {
                setTimeout(() => {
                    if (tableRef.current) tableRef.current.focus({ preventScroll: true });
                }, 0);
            }
        }
        else if (e.key === 'Escape') {
            e.preventDefault();
            handleEditCancel();
            setTimeout(() => {
                if (tableRef.current) tableRef.current.focus({ preventScroll: true });
            }, 0);
        }
        else if (e.key === 'Tab') {
            e.preventDefault();
            handleEditSubmit();
            if (editingCell) {
                const nextColIndex = colKeyToIndex(editingCell.col) + (e.shiftKey ? -1 : 1);
                if (nextColIndex >= 0 && nextColIndex < colCount) {
                    const nextCol = colIndexToKey(nextColIndex);
                    setTimeout(() => {
                        setEditingCell({ row: editingCell.row, col: nextCol });
                        const nextRaw = getRawValue(editingCell.row, nextCol);
                        setEditValue(nextRaw);
                        setFormulaValue(nextRaw);
                    }, 0);
                }
            }
        }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            const input = e.target;
            const isAtStart = input.selectionStart === 0 && input.selectionEnd === 0;
            const isAtEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
            const colIdx = colKeyToIndex(editingCell.col);

            if (e.key === 'ArrowUp' && isAtStart) {
                e.preventDefault();
                handleEditSubmit();
                if (editingCell.row > 0) {
                    setTimeout(() => {
                        const nextRow = editingCell.row - 1;
                        setSelectedCell({ row: nextRow, col: editingCell.col });
                        setSelectedRange(null);
                        const nextRaw = getRawValue(nextRow, editingCell.col);
                        setFormulaValue(nextRaw);
                        setEditingCell({ row: nextRow, col: editingCell.col });
                        setEditValue(nextRaw);
                    }, 0);
                }
            }
            else if (e.key === 'ArrowDown' && isAtEnd) {
                e.preventDefault();
                handleEditSubmit();
                if (editingCell.row < rowCount - 1) {
                    setTimeout(() => {
                        const nextRow = editingCell.row + 1;
                        setSelectedCell({ row: nextRow, col: editingCell.col });
                        setSelectedRange(null);
                        const nextRaw = getRawValue(nextRow, editingCell.col);
                        setFormulaValue(nextRaw);
                        setEditingCell({ row: nextRow, col: editingCell.col });
                        setEditValue(nextRaw);
                    }, 0);
                }
            }
            else if (e.key === 'ArrowLeft' && isAtStart) {
                e.preventDefault();
                handleEditSubmit();
                if (colIdx > 0) {
                    setTimeout(() => {
                        const nextCol = colIndexToKey(colIdx - 1);
                        setSelectedCell({ row: editingCell.row, col: nextCol });
                        setSelectedRange(null);
                        const nextRaw = getRawValue(editingCell.row, nextCol);
                        setFormulaValue(nextRaw);
                        setEditingCell({ row: editingCell.row, col: nextCol });
                        setEditValue(nextRaw);
                    }, 0);
                }
            }
            else if (e.key === 'ArrowRight' && isAtEnd) {
                e.preventDefault();
                handleEditSubmit();
                if (colIdx < colCount - 1) {
                    setTimeout(() => {
                        const nextCol = colIndexToKey(colIdx + 1);
                        setSelectedCell({ row: editingCell.row, col: nextCol });
                        setSelectedRange(null);
                        const nextRaw = getRawValue(editingCell.row, nextCol);
                        setFormulaValue(nextRaw);
                        setEditingCell({ row: editingCell.row, col: nextCol });
                        setEditValue(nextRaw);
                    }, 0);
                }
            }
        }
    }, [editingCell, rowCount, colCount, handleEditSubmit, handleEditCancel, getRawValue]);

    // REDIMENSIONAR
    const handleColResizeStart = useCallback((colIndex, clientX) => {
        if (isReadOnly) return;
        const startWidth = colWidths[colIndex] || DEFAULT_COL_WIDTH;
        setResizing({ type: 'col', index: colIndex });
        setResizeStart({ x: clientX, width: startWidth });
        resizingRef.current = { type: 'col', index: colIndex };
        resizeStartRef.current = { x: clientX, width: startWidth };

        const handleMouseMove = (e) => {
            const start = resizeStartRef.current;
            const resizeInfo = resizingRef.current;
            if (!start || !resizeInfo) return;
            const diff = e.clientX - start.x;
            const newWidth = Math.max(30, start.width + diff);
            setColWidths(prev => ({ ...prev, [resizeInfo.index]: newWidth }));
        };

        const handleMouseUp = () => {
            setResizing(null);
            setResizeStart(null);
            resizingRef.current = null;
            resizeStartRef.current = null;
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }, [colWidths]);

    const handleRowResizeStart = useCallback((rowIndex, clientY) => {
        if (isReadOnly) return;
        const startHeight = rowHeights[rowIndex] || DEFAULT_ROW_HEIGHT;
        setResizing({ type: 'row', index: rowIndex });
        setResizeStart({ y: clientY, height: startHeight });
        resizingRef.current = { type: 'row', index: rowIndex };
        resizeStartRef.current = { y: clientY, height: startHeight };

        const handleMouseMove = (e) => {
            const start = resizeStartRef.current;
            const resizeInfo = resizingRef.current;
            if (!start || !resizeInfo) return;
            const diff = e.clientY - start.y;
            const newHeight = Math.max(16, start.height + diff);
            setRowHeights(prev => ({ ...prev, [resizeInfo.index]: newHeight }));
        };

        const handleMouseUp = () => {
            setResizing(null);
            setResizeStart(null);
            resizingRef.current = null;
            resizeStartRef.current = null;
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }, [rowHeights]);

    // DETECCIÓN DE ZONA DE RESIZE
    useEffect(() => {
        const tableWrapper = tableRef.current;
        if (!tableWrapper) return;

        const handleMouseMove = (e) => {
            if (resizingRef.current) {
                if (resizePreview) setResizePreview(null);
                return;
            }

            const table = tableWrapper.querySelector('.ss-table');
            if (!table) return;

            const colHeaders = table.querySelectorAll('thead th.ss-col-header');
            for (let i = 0; i < colHeaders.length; i++) {
                const rect = colHeaders[i].getBoundingClientRect();
                const isOverHeaderVertically = e.clientY >= rect.top && e.clientY <= rect.bottom;
                const distToRight = Math.abs(e.clientX - rect.right);

                if (isOverHeaderVertically && distToRight <= 6) {
                    setResizePreview({ type: 'col', index: i, pos: rect.right });
                    return;
                }
            }

            const rowHeaders = table.querySelectorAll('tbody td.ss-row-header');
            for (let i = 0; i < rowHeaders.length; i++) {
                const rect = rowHeaders[i].getBoundingClientRect();
                const isOverHeaderHorizontally = e.clientX >= rect.left && e.clientX <= rect.right;
                const distToBottom = Math.abs(e.clientY - rect.bottom);

                if (isOverHeaderHorizontally && distToBottom <= 6) {
                    setResizePreview({ type: 'row', index: i, pos: rect.bottom });
                    return;
                }
            }

            if (resizePreview) setResizePreview(null);
        };

        tableWrapper.addEventListener('mousemove', handleMouseMove);
        return () => tableWrapper.removeEventListener('mousemove', handleMouseMove);
    }, [resizePreview]);

    // INICIO DE RESIZE
    useEffect(() => {
        const tableWrapper = tableRef.current;
        if (!tableWrapper) return;

        const handleMouseDown = (e) => {
            if (!resizePreview) return;
            e.preventDefault();
            e.stopPropagation();

            if (resizePreview.type === 'col') {
                handleColResizeStart(resizePreview.index, e.clientX);
            } else {
                handleRowResizeStart(resizePreview.index, e.clientY);
            }
        };

        tableWrapper.addEventListener('mousedown', handleMouseDown, true);
        return () => tableWrapper.removeEventListener('mousedown', handleMouseDown, true);
    }, [resizePreview, handleColResizeStart, handleRowResizeStart]);

    // LIMPIAR RESIZE
    useEffect(() => {
        return () => {
            if (resizingRef.current) {
                resizingRef.current = null;
                resizeStartRef.current = null;
            }
        };
    }, []);

    const handleAutoFitCol = useCallback((colIndex) => {
        if (isReadOnly) return;
        const colKey = colIndexToKey(colIndex);
        let maxWidth = 50;
        for (let r = 0; r < rowCount; r++) {
            const value = getDisplayValue(r, colKey);
            const approxWidth = value.toString().length * 8 + 20;
            maxWidth = Math.max(maxWidth, approxWidth);
        }
        const newWidths = { ...colWidths, [colIndex]: Math.min(maxWidth, 300) };
        setColWidths(newWidths);
        saveToHistory(data, cellFormats, newWidths, rowHeights, embeddedCharts);
    }, [rowCount, getDisplayValue, data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory]);

    // INSERTAR / ELIMINAR
    const insertRow = useCallback((atIndex, count = 1) => {
        if (isReadOnly) return;
        const newData = [...data];
        const newRows = Array(count).fill(null).map(() => ({}));
        newData.splice(atIndex, 0, ...newRows);
        const newFormats = {};
        Object.entries(cellFormats).forEach(([key, format]) => {
            const [r, c] = key.split(',').map(Number);
            if (r >= atIndex) newFormats[`${r + count},${c}`] = format;
            else newFormats[key] = format;
        });
        setData(newData);
        setRowCount(prev => prev + count);
        setCellFormats(newFormats);
        saveToHistory(newData, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, newFormats, embeddedCharts);
    }, [data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const deleteRow = useCallback((atIndex, count = 1) => {
        if (isReadOnly || rowCount <= count) return;
        const newData = [...data];
        newData.splice(atIndex, count);
        const newFormats = {};
        Object.entries(cellFormats).forEach(([key, format]) => {
            const [r, c] = key.split(',').map(Number);
            if (r < atIndex) newFormats[key] = format;
            else if (r >= atIndex + count) newFormats[`${r - count},${c}`] = format;
        });
        setData(newData);
        setRowCount(prev => prev - count);
        setCellFormats(newFormats);
        saveToHistory(newData, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, newFormats, embeddedCharts);
    }, [data, cellFormats, rowCount, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const insertCol = useCallback((atIndex, count = 1) => {
        if (isReadOnly) return;
        const newData = data.map(row => {
            const newRow = {};
            Object.entries(row).forEach(([colKey, value]) => {
                const c = colKeyToIndex(colKey);
                if (c >= atIndex) newRow[colIndexToKey(c + count)] = value;
                else newRow[colKey] = value;
            });
            return newRow;
        });
        const newFormats = {};
        Object.entries(cellFormats).forEach(([key, format]) => {
            const [r, c] = key.split(',').map(Number);
            if (c >= atIndex) newFormats[`${r},${c + count}`] = format;
            else newFormats[key] = format;
        });
        const newColWidths = {};
        Object.entries(colWidths).forEach(([idx, width]) => {
            const i = parseInt(idx);
            if (i >= atIndex) newColWidths[i + count] = width;
            else newColWidths[i] = width;
        });
        setData(newData);
        setColCount(prev => prev + count);
        setCellFormats(newFormats);
        setColWidths(newColWidths);
        saveToHistory(newData, newFormats, newColWidths, rowHeights, embeddedCharts);
        notifyChange(newData, newFormats, embeddedCharts);
    }, [data, cellFormats, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const deleteCol = useCallback((atIndex, count = 1) => {
        if (isReadOnly || colCount <= count) return;
        const newData = data.map(row => {
            const newRow = {};
            Object.entries(row).forEach(([colKey, value]) => {
                const c = colKeyToIndex(colKey);
                if (c < atIndex) newRow[colKey] = value;
                else if (c >= atIndex + count) newRow[colIndexToKey(c - count)] = value;
            });
            return newRow;
        });
        const newFormats = {};
        Object.entries(cellFormats).forEach(([key, format]) => {
            const [r, c] = key.split(',').map(Number);
            if (c < atIndex) newFormats[key] = format;
            else if (c >= atIndex + count) newFormats[`${r},${c - count}`] = format;
        });
        const newColWidths = {};
        Object.entries(colWidths).forEach(([idx, width]) => {
            const i = parseInt(idx);
            if (i < atIndex) newColWidths[i] = width;
            else if (i >= atIndex + count) newColWidths[i - count] = width;
        });
        setData(newData);
        setColCount(prev => prev - count);
        setCellFormats(newFormats);
        setColWidths(newColWidths);
        saveToHistory(newData, newFormats, newColWidths, rowHeights, embeddedCharts);
        notifyChange(newData, newFormats, embeddedCharts);
    }, [data, cellFormats, colCount, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    // FORMATO
    const applyFormat = useCallback((format) => {
        if (isReadOnly || !selectedCell) return;
        const newFormats = { ...cellFormats };
        if (selectedRange) {
            const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
            const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
            const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            for (let r = minRow; r <= maxRow; r++) {
                for (let c = minCol; c <= maxCol; c++) {
                    const key = `${r},${c}`;
                    newFormats[key] = { ...newFormats[key], ...format };
                }
            }
        } else {
            const key = `${selectedCell.row},${colKeyToIndex(selectedCell.col)}`;
            newFormats[key] = { ...newFormats[key], ...format };
        }
        setCellFormats(newFormats);
        saveToHistory(data, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(data, newFormats, embeddedCharts);
    }, [selectedCell, selectedRange, cellFormats, data, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const applyNumberFormat = useCallback((decimals) => applyFormat({ type: 'number', decimals }), [applyFormat]);
    const applyCurrencyFormat = useCallback((currency = 'EUR') => applyFormat({ type: 'currency', currency, decimals: 2 }), [applyFormat]);
    const applyPercentageFormat = useCallback((decimals = 0) => applyFormat({ type: 'percentage', decimals }), [applyFormat]);
    const applyAlignment = useCallback((align) => applyFormat({ align }), [applyFormat]);
    const applyBold = useCallback(() => applyFormat({ bold: true }), [applyFormat]);
    const applyItalic = useCallback(() => applyFormat({ italic: true }), [applyFormat]);

    const increaseDecimals = useCallback(() => {
        if (isReadOnly || !selectedCell) return;
        const newFormats = { ...cellFormats };
        const applyToKey = (key) => {
            const currentFormat = newFormats[key] || {};
            const currentType = currentFormat.type || 'number';
            const currentDecimals = currentFormat.decimals !== undefined ? currentFormat.decimals : 2;
            newFormats[key] = { ...currentFormat, type: currentType, decimals: Math.min(currentDecimals + 1, 10) };
        };
        if (selectedRange) {
            const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
            const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
            const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            for (let r = minRow; r <= maxRow; r++) {
                for (let c = minCol; c <= maxCol; c++) {
                    applyToKey(`${r},${c}`);
                }
            }
        } else {
            applyToKey(`${selectedCell.row},${colKeyToIndex(selectedCell.col)}`);
        }
        setCellFormats(newFormats);
        saveToHistory(data, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(data, newFormats, embeddedCharts);
    }, [selectedCell, selectedRange, cellFormats, data, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    const decreaseDecimals = useCallback(() => {
        if (isReadOnly || !selectedCell) return;
        const newFormats = { ...cellFormats };
        const applyToKey = (key) => {
            const currentFormat = newFormats[key] || {};
            const currentType = currentFormat.type || 'number';
            const currentDecimals = currentFormat.decimals !== undefined ? currentFormat.decimals : 2;
            newFormats[key] = { ...currentFormat, type: currentType, decimals: Math.max(currentDecimals - 1, 0) };
        };
        if (selectedRange) {
            const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
            const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
            const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
            for (let r = minRow; r <= maxRow; r++) {
                for (let c = minCol; c <= maxCol; c++) {
                    applyToKey(`${r},${c}`);
                }
            }
        } else {
            applyToKey(`${selectedCell.row},${colKeyToIndex(selectedCell.col)}`);
        }
        setCellFormats(newFormats);
        saveToHistory(data, newFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(data, newFormats, embeddedCharts);
    }, [selectedCell, selectedRange, cellFormats, data, colWidths, rowHeights, embeddedCharts, saveToHistory, notifyChange]);

    // RELLENAR FÓRMULA
    const handleFillFormula = useCallback(() => {
        if (isReadOnly || !selectedRange || !selectedCell) return;
        const rawValue = getRawValue(selectedCell.row, selectedCell.col);
        if (typeof rawValue !== 'string' || !rawValue.startsWith('=')) return;

        const minRow = Math.min(selectedRange.start.row, selectedRange.end.row);
        const maxRow = Math.max(selectedRange.start.row, selectedRange.end.row);
        const minCol = Math.min(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));
        const maxCol = Math.max(colKeyToIndex(selectedRange.start.col), colKeyToIndex(selectedRange.end.col));

        const newData = [...data];
        for (let r = minRow; r <= maxRow; r++) {
            for (let c = minCol; c <= maxCol; c++) {
                if (r === selectedCell.row && c === colKeyToIndex(selectedCell.col)) continue;
                const colKey = colIndexToKey(c);
                const adjustedFormula = adjustFormula(rawValue, selectedCell.row, r, colKeyToIndex(selectedCell.col), c);
                newData[r] = { ...newData[r], [colKey]: adjustedFormula };
            }
        }
        setData(newData);
        saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
        notifyChange(newData, cellFormats, embeddedCharts);
    }, [selectedRange, selectedCell, data, cellFormats, colWidths, rowHeights, embeddedCharts, getRawValue, saveToHistory, notifyChange]);

    // MENÚ CONTEXTUAL
    const handleContextMenu = useCallback((e, type, index = null) => {
        if (isReadOnly) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = tableRef.current?.getBoundingClientRect();
        if (!rect) return;
        setContextMenu({ x: e.clientX - rect.left, y: e.clientY - rect.top, type, index, row: selectedCell?.row, col: selectedCell?.col });
    }, [selectedCell]);

    const closeContextMenu = useCallback(() => setContextMenu(null), []);

    useEffect(() => {
        if (contextMenu) {
            const handleClick = () => closeContextMenu();
            setTimeout(() => window.addEventListener('click', handleClick), 0);
            return () => window.removeEventListener('click', handleClick);
        }
    }, [contextMenu, closeContextMenu]);

    // NATIVE PASTE - Handle paste from browser/OS clipboard when table has focus
    // CORRECCIÓN: Unificado en un solo useEffect para evitar duplicados
    useEffect(() => {
        const handleNativePaste = (e) => {
            if (isReadOnly) return;
            // CRITICAL: Don't intercept if we're editing a cell (input is focused)
            if (editingCell) return;

            // Don't intercept if focus is inside an input/textarea outside our table
            const activeEl = document.activeElement;
            if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) return;

            // Only handle if the table wrapper or a cell inside it has focus
            const tableWrapper = tableRef.current;
            if (!tableWrapper) return;

            const isTableFocused = tableWrapper === activeEl || tableWrapper.contains(activeEl);
            if (!isTableFocused) return;

            // Don't handle if we have internal clipboard data (Ctrl+V already handled it)
            if (clipboard) return;

            e.preventDefault();
            e.stopPropagation();

            const clipboardData = e.clipboardData || window.clipboardData;
            if (!clipboardData) return;

            const text = clipboardData.getData('text/plain');
            if (!text) return;

            // Parse TSV data
            const rows = text.split(/\r?\n/);
            const parsedData = rows.map(row => row.split('\t'));

            if (parsedData.length > 0 && parsedData[0].length > 0 && selectedCell) {
                handlePaste(parsedData);
            }
        };

        // Use capture phase on document to intercept before other handlers
        document.addEventListener('paste', handleNativePaste, true);
        return () => document.removeEventListener('paste', handleNativePaste, true);
    }, [editingCell, clipboard, selectedCell, handlePaste]);

    // IMPORTAR / EXPORTAR
    const handleCreateEmpty = useCallback(() => {
        if (isReadOnly) return;
        const empty = Array(DEFAULT_ROWS).fill(null).map(() => ({}));
        setData(empty);
        setRowCount(DEFAULT_ROWS);
        setColCount(DEFAULT_COLS);
        setSelectedCell(null);
        setSelectedRange(null);
        setFormulaValue('');
        setCellFormats({});
        setColWidths({});
        setRowHeights({});
        setEmbeddedCharts([]);
        saveToHistory(empty, {}, {}, {}, []);
        notifyChange(empty, {}, []);
    }, [saveToHistory, notifyChange]);

    const handleImport = useCallback(async (file) => {
        if (isReadOnly) return;
        try {
            const arrayBuffer = await file.arrayBuffer();
            const workbook = XLSX.read(arrayBuffer, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
            const maxCols = Math.max(...jsonData.map(row => row.length), DEFAULT_COLS);
            const newData = jsonData.map(row => {
                const newRow = {};
                for (let c = 0; c < maxCols; c++) {
                    const val = row[c];
                    newRow[colIndexToKey(c)] = val !== undefined ? String(val) : '';
                }
                return newRow;
            });
            while (newData.length < DEFAULT_ROWS) newData.push({});
            setData(newData);
            setRowCount(newData.length);
            setColCount(maxCols);
            saveToHistory(newData, cellFormats, colWidths, rowHeights, embeddedCharts);
            notifyChange(newData, cellFormats, embeddedCharts);
        } catch (error) {
            console.error('Error importando:', error);
            alert('Error al importar el archivo');
        }
    }, [saveToHistory, notifyChange, cellFormats, colWidths, rowHeights, embeddedCharts]);

    // CORRECCIÓN: Exportar incluyendo gráficos como hoja adicional de metadatos
    const handleExport = useCallback(async () => {

        const ExcelJS = await import('exceljs');

        const workbook = new ExcelJS.Workbook();

        // ============================================
        // HOJA PRINCIPAL
        // ============================================

        const worksheet = workbook.addWorksheet('Hoja 1');

        for (let r = 0; r < rowCount; r++) {

            const row = [];

            for (let c = 0; c < colCount; c++) {

                row.push(
                    getDisplayValue(
                        r,
                        colIndexToKey(c)
                    )
                );
            }

            worksheet.addRow(row);
        }

        // ============================================
        // EXPORTAR GRÁFICOS COMO IMAGEN
        // ============================================

        for (let i = 0; i < embeddedCharts.length; i++) {

            const chart = embeddedCharts[i];

            const chartSheet = workbook.addWorksheet(
                chart.title || `Grafico_${i + 1}`
            );

            // ========================================
            // DATOS DEL GRÁFICO
            // ========================================

            const labels = chart.data?.labels || [];
            const datasets = chart.data?.datasets || [];

            const headers = [
                'Etiqueta',
                ...datasets.map(ds => ds.label || 'Serie')
            ];

            chartSheet.addRow(headers);

            for (let j = 0; j < labels.length; j++) {

                const row = [labels[j]];

                datasets.forEach(ds => {
                    row.push(ds.data?.[j] ?? '');
                });

                chartSheet.addRow(row);
            }

            // ========================================
            // BUSCAR CANVAS DEL GRÁFICO
            // ========================================

            const canvas = document.querySelector(
                `canvas[data-chart-id="${chart.id}"]`
            );

            if (!canvas) continue;

            // ========================================
            // CONVERTIR A IMAGEN
            // ========================================

            const base64Image = canvas.toDataURL('image/png');

            const imageId = workbook.addImage({
                base64: base64Image,
                extension: 'png'
            });

            // ========================================
            // INSERTAR IMAGEN
            // ========================================

            chartSheet.addImage(imageId, {
                tl: { col: 5, row: 1 },
                ext: { width: 600, height: 350 }
            });
        }

        // ============================================
        // GENERAR XLSX
        // ============================================

        const buffer = await workbook.xlsx.writeBuffer();

        const blob = new Blob(
            [buffer],
            {
                type:
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            }
        );

        saveAs(blob, 'hoja-calculo.xlsx');

    }, [
        rowCount,
        colCount,
        getDisplayValue,
        embeddedCharts
    ]);



    // GRÁFICOS
    const handleEmbedChart = useCallback((chartConfig) => {
        if (isReadOnly) return;
        const chartCanvas = document.querySelector('.ss-chart-preview canvas');

        let chartImageBase64 = null;
        if (chartCanvas) {
            try {
                chartImageBase64 = chartCanvas.toDataURL('image/png');
            } catch (e) {
                console.warn('No se pudo capturar imagen:', e);
            }
        }

        const newCharts = [...embeddedCharts, { ...chartConfig, id: Date.now(), imageBase64: chartImageBase64, }];
        setEmbeddedCharts(newCharts);
        saveToHistory(data, cellFormats, colWidths, rowHeights, newCharts);
        notifyChange(data, cellFormats, newCharts);
        setShowChartPanel(false);
    }, [embeddedCharts, data, cellFormats, colWidths, rowHeights, saveToHistory, notifyChange]);

    const handleDeleteChart = useCallback((chartId) => {
        if (isReadOnly) return;
        const newCharts = embeddedCharts.filter(c => c.id !== chartId);
        setEmbeddedCharts(newCharts);
        saveToHistory(data, cellFormats, colWidths, rowHeights, newCharts);
        notifyChange(data, cellFormats, newCharts);
    }, [embeddedCharts, data, cellFormats, colWidths, rowHeights, saveToHistory, notifyChange]);

    // RENDER
    const isEmpty = !data.some(row => Object.values(row).some(v => v !== ''));
    const exportOptions = [
        { id: 'xlsx', label: 'Microsoft Excel (.xlsx)', icon: <FileSpreadsheet size={14} /> },
        { id: 'xls', label: 'Excel 97-2003 (.xls)', icon: <FileSpreadsheet size={14} /> },
        { id: 'ods', label: 'LibreOffice Calc (.ods)', icon: <Table size={14} /> },
        { id: 'csv', label: 'CSV', icon: <FileIcon size={14} /> },
    ];
    const columns = useMemo(() => Array.from({ length: colCount }, (_, i) => colIndexToKey(i)), [colCount]);
    const toggleExpand = () => { setIsExpanded(!isExpanded); setExportMenuOpen(false); setContextMenu(null); };

    return (
        <NodeViewWrapper className="spreadsheet-node-wrapper" data-drag-handle>
            {isExpanded && <div className="spreadsheet-expanded-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); setIsExpanded(false); } }} />}
            <div className={`spreadsheet-container ${isExpanded ? 'expanded' : ''} ${isReadOnly ? 'read-only' : ''}`} onMouseDown={(e) => { if (isExpanded) e.stopPropagation(); }}>
                {isReadOnly && <div className="ss-read-only-badge">Solo lectura</div>}
                {/* TOOLBAR */}
                <div className="ss-toolbar">
                    <div className="ss-toolbar-left">
                        <GripVertical size={16} className="drag-handle" />
                        <button className="ss-btn" onClick={handleCreateEmpty} disabled={isReadOnly} title="Nueva hoja"><FilePlus size={14} /><span>Nueva</span></button>
                        <button className="ss-btn" onClick={() => fileInputRef.current?.click()} disabled={isReadOnly} title="Importar"><Upload size={14} /><span>Importar</span></button>
                        <input type="file" ref={fileInputRef} onChange={(e) => { if (e.target.files?.[0]) handleImport(e.target.files[0]); e.target.value = ''; }} accept=".xlsx,.xls,.ods,.csv" style={{ display: 'none' }} />
                        <div className="ss-divider" />
                        <button className="ss-btn icon" onClick={handleUndo} disabled={isReadOnly || historyIndex <= 0} title="Deshacer (Ctrl+Z)"><Undo2 size={14} /></button>
                        <button className="ss-btn icon" onClick={handleRedo} disabled={isReadOnly || historyIndex >= history.length - 1} title="Rehacer (Ctrl+Y)"><Redo2 size={14} /></button>
                        <div className="ss-divider" />
                        <button className="ss-btn icon" onClick={applyBold} disabled={isReadOnly} title="Negrita"><Bold size={14} /></button>
                        <button className="ss-btn icon" onClick={applyItalic} disabled={isReadOnly} title="Cursiva"><Italic size={14} /></button>
                        <div className="ss-divider" />
                        <button className="ss-btn icon" onClick={() => applyAlignment('left')} disabled={isReadOnly} title="Alinear izquierda"><AlignLeft size={14} /></button>
                        <button className="ss-btn icon" onClick={() => applyAlignment('center')} disabled={isReadOnly} title="Centrar"><AlignCenter size={14} /></button>
                        <button className="ss-btn icon" onClick={() => applyAlignment('right')} disabled={isReadOnly} title="Alinear derecha"><AlignRight size={14} /></button>
                    </div>
                    <div className="ss-toolbar-right">
                        <div className="ss-export-dropdown">
                            <button className="ss-btn primary" onClick={() => setExportMenuOpen(!exportMenuOpen)} disabled={isEmpty}><Download size={14} /><span>Descargar</span></button>
                            {exportMenuOpen && !isEmpty && (
                                <div className="ss-export-menu">
                                    <div className="ss-export-header">Seleccionar formato</div>
                                    {exportOptions.map(opt => <button key={opt.id} className="ss-export-option" onClick={() => handleExport(opt.id)}><div className="ss-export-icon">{opt.icon}</div><span>{opt.label}</span></button>)}
                                </div>
                            )}
                        </div>
                        <button className="ss-btn icon" onClick={toggleExpand} title={isExpanded ? 'Contraer' : 'Expandir'}>{isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button>
                        <button className="ss-btn icon danger" onClick={() => deleteNode()} disabled={isReadOnly} title="Eliminar"><Trash2 size={14} /></button>
                    </div>
                </div>

                {/* TOOLBAR DE FORMATO */}
                <div className="ss-format-toolbar">
                    <div className="ss-format-group">
                        <span className="ss-format-label">Número:</span>
                        <button className="ss-btn icon" onClick={() => applyNumberFormat(0)} disabled={isReadOnly} title="Entero"><Hash size={14} /></button>
                        <button className="ss-btn icon" onClick={() => applyNumberFormat(2)} disabled={isReadOnly} title="2 decimales">0.00</button>
                        <button className="ss-btn icon" onClick={() => applyCurrencyFormat('EUR')} disabled={isReadOnly} title="Moneda EUR"><DollarSign size={14} /></button>
                        <button className="ss-btn icon" onClick={() => applyPercentageFormat(0)} disabled={isReadOnly} title="Porcentaje"><Percent size={14} /></button>
                    </div>
                    <div className="ss-format-group">
                        <span className="ss-format-label">Decimales:</span>
                        <button className="ss-btn icon" onClick={increaseDecimals} disabled={isReadOnly} title="Aumentar decimales" style={{ fontWeight: 'bold', fontSize: '16px' }}>.0+</button>
                        <button className="ss-btn icon" onClick={decreaseDecimals} disabled={isReadOnly} title="Disminuir decimales" style={{ fontWeight: 'bold', fontSize: '16px' }}>.0-</button>
                    </div>
                    <div className="ss-format-group">
                        <span className="ss-format-label">Relleno:</span>
                        <button className="ss-btn icon" onClick={handleFillDown} disabled={isReadOnly || !selectedRange} title="Rellenar hacia abajo (Ctrl+D)"><ArrowDownToLine size={14} /></button>
                        <button className="ss-btn icon" onClick={handleFillRight} disabled={isReadOnly || !selectedRange} title="Rellenar hacia la derecha (Ctrl+R)"><ArrowRightToLine size={14} /></button>
                        <button className="ss-btn icon" onClick={handleFillFormula} disabled={isReadOnly || !selectedRange || !selectedCell || !(typeof getRawValue(selectedCell?.row, selectedCell?.col) === 'string' && getRawValue(selectedCell?.row, selectedCell?.col)?.startsWith('='))} title="Rellenar fórmula en área"><Sigma size={14} /></button>
                    </div>
                    <div className="ss-format-group">
                        <span className="ss-format-label">Portapapeles:</span>
                        <button className="ss-btn icon" onClick={handleCopy} title="Copiar (Ctrl+C)"><Copy size={14} /></button>
                        <button className="ss-btn icon" onClick={handleCut} disabled={isReadOnly} title="Cortar (Ctrl+X)"><Scissors size={14} /></button>
                        <button className="ss-btn icon" onClick={handlePaste} disabled={isReadOnly || !clipboard} title="Pegar (Ctrl+V)"><ClipboardPaste size={14} /></button>
                    </div>
                    <div className="ss-format-group">
                        <span className="ss-format-label">Gráficos:</span>
                        <button className="ss-btn" onClick={() => setShowChartPanel(!showChartPanel)} disabled={isReadOnly} title="Gráficos">
                            <BarChart3 size={14} /><span>Gráficos</span>
                        </button>
                    </div>
                </div>

                {/* BARRA DE FÓRMULAS */}
                <div className="ss-formula-bar">
                    <div className="ss-cell-ref">{selectedCell ? `${selectedCell.col}${selectedCell.row + 1}` : ''}{selectedRange && ` : ${selectedRange.end.col}${selectedRange.end.row + 1}`}</div>
                    <div className="ss-formula-input-wrapper"><Sigma size={14} className="ss-formula-icon" /><input type="text" value={formulaValue} onChange={handleFormulaBarChange} readOnly={isReadOnly} placeholder={isReadOnly ? "Solo lectura" : "=SUM(A1:A5) o escribe un valor..."} className="ss-formula-input" /></div>
                    {selectedRange && <div className="ss-range-info">{Math.abs(selectedRange.end.row - selectedRange.start.row) + 1} × {Math.abs(colKeyToIndex(selectedRange.end.col) - colKeyToIndex(selectedRange.start.col)) + 1}</div>}
                </div>

                {/* PANEL DE GRÁFICOS */}
                {showChartPanel && !isReadOnly && (
                    <ChartPanel
                        data={data}
                        getDisplayValue={getDisplayValue}
                        onClose={() => setShowChartPanel(false)}
                        selectedRange={selectedRange}
                        selectedCell={selectedCell}
                        onEmbedChart={handleEmbedChart}
                    />
                )}

                {/* GRÁFICOS EMBEBIDOS */}
                {embeddedCharts.length > 0 && (
                    <div className="ss-embedded-charts-container">
                        {embeddedCharts.map(chart => (
                            <EmbeddedChart
                                key={chart.id}
                                chartConfig={chart}
                                onDelete={() => handleDeleteChart(chart.id)}
                                isReadOnly={isReadOnly}
                            />
                        ))}
                    </div>
                )}

                {/* TABLA */}
                <div className="ss-table-wrapper" style={{ height: isExpanded ? 'calc(100vh - 320px)' : '400px' }} tabIndex={0} onKeyDown={handleTableKeyDown} ref={tableRef}>
                    {!isReadOnly && (
                        <div className="ss-resize-overlay" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, pointerEvents: 'none' }}>
                            {columns.map((col, colIdx) =>{
                                let leftPos = 50;
                                for (let i = 0; i < colIdx; i++) {
                                    leftPos += (colWidths[i] || DEFAULT_COL_WIDTH);
                                }
                                leftPos += (colWidths[colIdx] || DEFAULT_COL_WIDTH);
                                return (
                                    <div key={`col-resize-${colIdx}`} className="ss-resize-zone-col" style={{ position: 'absolute', left: `${leftPos - 3}px`, top: 0, width: '6px', height: '28px', cursor: 'col-resize', pointerEvents: 'auto' }} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); handleColResizeStart(colIdx, e.clientX); }} title={`Redimensionar columna ${col}`} />
                                );
                            })}
                            {Array.from({ length: rowCount }, (_, r) => {
                                let topPos = 28;
                                for (let i = 0; i < r; i++) {
                                    topPos += (rowHeights[i] || DEFAULT_ROW_HEIGHT);
                                }
                                topPos += (rowHeights[r] || DEFAULT_ROW_HEIGHT);
                                return (
                                    <div key={`row-resize-${r}`} className="ss-resize-zone-row" style={{ position: 'absolute', top: `${topPos - 3}px`, left: 0, width: '50px', height: '6px', cursor: 'row-resize', pointerEvents: 'auto' }} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); handleRowResizeStart(r, e.clientY); }} title={`Redimensionar fila ${r + 1}`} />
                                );
                            })}
                        </div>
                    )}

                    <div className="ss-table-container">
                        <table className="ss-table">
                            <thead>
                            <tr>
                                <th className="ss-corner-header" onContextMenu={(e) => handleContextMenu(e, 'corner')}></th>
                                {columns.map((col, colIdx) => (
                                    <th key={col} className="ss-col-header" style={{
                                        width: `${colWidths[colIdx] || DEFAULT_COL_WIDTH}px`,
                                        minWidth: `${colWidths[colIdx] || DEFAULT_COL_WIDTH}px`,
                                        maxWidth: `${colWidths[colIdx] || DEFAULT_COL_WIDTH}px`
                                    }} onContextMenu={(e) => handleContextMenu(e, 'col', colIdx)} onDoubleClick={() => handleAutoFitCol(colIdx)}>
                                        {col}
                                    </th>
                                ))}
                            </tr>
                            </thead>
                            <tbody>
                            {Array.from({ length: rowCount }, (_, r) => (
                                <tr key={r} style={{ height: rowHeights[r] || DEFAULT_ROW_HEIGHT }}>
                                    <td className="ss-row-header" onContextMenu={(e) => handleContextMenu(e, 'row', r)}>
                                        {r + 1}
                                    </td>
                                    {columns.map((col, colIdx) => {
                                        const isSelected = selectedCell?.row === r && selectedCell?.col === col;
                                        const isInSelection = isInRange(r, col);
                                        const isEditing = editingCell?.row === r && editingCell?.col === col;
                                        const displayValue = getDisplayValue(r, col);
                                        const rawValue = getRawValue(r, col);
                                        const isFormula = typeof rawValue === 'string' && rawValue.startsWith('=');
                                        const format = getCellFormat(r, col);
                                        return (
                                            <td key={col} className={`ss-cell ${isSelected ? 'selected' : ''} ${isInSelection ? 'in-range' : ''} ${isFormula ? 'formula' : ''}`} style={{ textAlign: format?.align || 'left', fontWeight: format?.bold ? 'bold' : 'normal', fontStyle: format?.italic ? 'italic' : 'normal', width: colWidths[colIdx] || DEFAULT_COL_WIDTH }} onMouseDown={(e) => handleCellMouseDown(r, col, e)} onMouseMove={(e) => handleCellMouseMove(r, col, e)} onDoubleClick={() => handleCellDoubleClick(r, col)} onContextMenu={(e) => handleContextMenu(e, 'cell', { row: r, col: colIdx })}>
                                                {isEditing && !isReadOnly ? (
                                                    <input ref={inputRef} type="text" value={editValue} onChange={(e) => { setEditValue(e.target.value); setFormulaValue(e.target.value); }} onBlur={handleEditSubmit} onKeyDown={handleEditKeyDown} autoFocus className="ss-cell-input" />
                                                ) : (
                                                    <span className="ss-cell-value">{displayValue}</span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* MENÚ CONTEXTUAL */}
                {contextMenu && (
                    <div className="ss-context-menu" style={{ left: contextMenu.x, top: contextMenu.y, position: 'absolute' }} onClick={(e) => e.stopPropagation()}>
                        {contextMenu.type === 'cell' && (
                            <>
                                <div className="ss-context-header">Celda {getCellRef(contextMenu.index?.row || selectedCell?.row, colIndexToKey(contextMenu.index?.col || colKeyToIndex(selectedCell?.col)))}</div>
                                <button className="ss-context-item" onClick={() => { handleCopy(); closeContextMenu(); }}><Copy size={14} /> Copiar</button>
                                <button className="ss-context-item" onClick={() => { handleCut(); closeContextMenu(); }}><Scissors size={14} /> Cortar</button>
                                <button className="ss-context-item" onClick={() => { handlePaste(); closeContextMenu(); }} disabled={!clipboard}><ClipboardPaste size={14} /> Pegar</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item" onClick={() => { applyFormat({ type: 'number', decimals: 2 }); closeContextMenu(); }}><Hash size={14} /> Número (2 dec.)</button>
                                <button className="ss-context-item" onClick={() => { applyCurrencyFormat(); closeContextMenu(); }}><DollarSign size={14} /> Moneda</button>
                                <button className="ss-context-item" onClick={() => { applyPercentageFormat(); closeContextMenu(); }}><Percent size={14} /> Porcentaje</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item" onClick={() => { applyAlignment('left'); closeContextMenu(); }}><AlignLeft size={14} /> Alinear izquierda</button>
                                <button className="ss-context-item" onClick={() => { applyAlignment('center'); closeContextMenu(); }}><AlignCenter size={14} /> Centrar</button>
                                <button className="ss-context-item" onClick={() => { applyAlignment('right'); closeContextMenu(); }}><AlignRight size={14} /> Alinear derecha</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item" onClick={() => { handleCellChange(contextMenu.index?.row || selectedCell?.row, colIndexToKey(contextMenu.index?.col || colKeyToIndex(selectedCell?.col)), ''); closeContextMenu(); }}><Trash size={14} /> Limpiar contenido</button>
                                {selectedRange && selectedCell && typeof getRawValue(selectedCell.row, selectedCell.col) === 'string' && getRawValue(selectedCell.row, selectedCell.col).startsWith('=') && (
                                    <>
                                        <div className="ss-context-divider" />
                                        <button className="ss-context-item" onClick={() => { handleFillFormula(); closeContextMenu(); }}><Sigma size={14} /> Rellenar fórmula en área</button>
                                    </>
                                )}
                            </>
                        )}
                        {contextMenu.type === 'col' && (
                            <>
                                <div className="ss-context-header">Columna {colIndexToKey(contextMenu.index)}</div>
                                <button className="ss-context-item" onClick={() => { insertCol(contextMenu.index, 1); closeContextMenu(); }}><Plus size={14} /> Insertar columna antes</button>
                                <button className="ss-context-item" onClick={() => { insertCol(contextMenu.index + 1, 1); closeContextMenu(); }}><Plus size={14} /> Insertar columna después</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item" onClick={() => { handleAutoFitCol(contextMenu.index); closeContextMenu(); }}><ArrowDownToLine size={14} /> Autoajustar ancho</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item danger" onClick={() => { deleteCol(contextMenu.index, 1); closeContextMenu(); }}><Trash2 size={14} /> Eliminar columna</button>
                            </>
                        )}
                        {contextMenu.type === 'row' && (
                            <>
                                <div className="ss-context-header">Fila {contextMenu.index + 1}</div>
                                <button className="ss-context-item" onClick={() => { insertRow(contextMenu.index, 1); closeContextMenu(); }}><Plus size={14} /> Insertar fila antes</button>
                                <button className="ss-context-item" onClick={() => { insertRow(contextMenu.index + 1, 1); closeContextMenu(); }}><Plus size={14} /> Insertar fila después</button>
                                <div className="ss-context-divider" />
                                <button className="ss-context-item danger" onClick={() => { deleteRow(contextMenu.index, 1); closeContextMenu(); }}><Trash2 size={14} /> Eliminar fila</button>
                            </>
                        )}
                        {contextMenu.type === 'corner' && (
                            <>
                                <div className="ss-context-header">Hoja de cálculo</div>
                                <button className="ss-context-item" onClick={() => { handleCreateEmpty(); closeContextMenu(); }}><FilePlus size={14} /> Nueva hoja vacía</button>
                                <button className="ss-context-item" onClick={() => { fileInputRef.current?.click(); closeContextMenu(); }}><Upload size={14} /> Importar archivo</button>
                            </>
                        )}
                    </div>
                )}

                {/* Indicador visual de zona de resize */}
                {!isReadOnly && resizePreview && !resizing && (
                    <div style={{ position: 'fixed', zIndex: 100, background: 'rgba(37, 99, 235, 0.5)', pointerEvents: 'none', ...(resizePreview.type === 'col' ? { left: resizePreview.pos, top: 0, width: '4px', height: '100vh' } : { top: resizePreview.pos, left: 0, height: '4px', width: '100vw' }) }} />
                )}

                {/* FOOTER */}
                <div className="ss-footer">
                    <span>{rowCount} filas × {colCount} columnas</span>
                    <span>
                        {data.filter(r => Object.values(r).some(v => v !== '')).length} filas con datos
                        {selectedCell && ` | Celda: ${selectedCell.col}${selectedCell.row + 1}`}
                        {selectedRange && ` | Rango: ${selectedRange.start.col}${selectedRange.start.row + 1}:${selectedRange.end.col}${selectedRange.end.row + 1}`}
                        {clipboard && ` | Portapapeles: ${clipboard.type === 'range' ? clipboard.rows + '×' + clipboard.cols : '1 celda'}`}
                        {embeddedCharts.length > 0 && ` | Gráficos: ${embeddedCharts.length}`}
                    </span>
                </div>
            </div>
        </NodeViewWrapper>
    );
};

export default SpreadsheetComponent;
