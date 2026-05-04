import React, { useState, useRef, useEffect } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { flushSync } from 'react-dom';
import { X, Sigma, Check } from 'lucide-react';

const FORMULAS_RAPIDAS = [
    { label: 'Área círculo', latex: 'A = \\pi r^{2}' },
    { label: 'Teorema Pitágoras', latex: 'a^{2} + b^{2} = c^{2}' },
    { label: 'Ecuación cuadrática', latex: 'x = \\frac{-b \\pm \\sqrt{b^{2}-4ac}}{2a}' },
    { label: 'Derivada', latex: '\\frac{d}{dx}f(x)' },
    { label: 'Integral', latex: '\\int_{a}^{b} f(x)\\,dx' },
    { label: 'Vector', latex: '\\vec{v} = (x, y, z)' },
    { label: 'Matriz 2x2', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
    { label: 'Límite', latex: '\\lim_{x \\to \\infty} f(x)' },
    { label: 'Suma', latex: '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}' },
    { label: 'Raíz cuadrada', latex: '\\sqrt{x^{2} + y^{2}}' },
    { label: 'Fracción', latex: '\\frac{a}{b}' },
    { label: 'Potencia', latex: 'x^{n}' },
];

export default function FormulaInput({ onInsert, onClose }) {
    const [latex, setLatex] = useState('');
    const [previewStatus, setPreviewStatus] = useState(''); // 'ok' | 'error' | ''
    const previewRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        if (!latex.trim()) {
            flushSync(() => {
                setPreviewStatus('');
            });
            if (previewRef.current) previewRef.current.innerHTML = '';
            return;
        }

        if (previewRef.current) {
            try {
                katex.render(latex, previewRef.current, {
                    throwOnError: false,
                    displayMode: true,
                });
                flushSync(() => {
                    setPreviewStatus('ok');
                });
            } catch (e) {
                flushSync(() => {
                    setPreviewStatus('error');
                });
            }
        }
    }, [latex]);

    // Focus automático al abrir
    useEffect(() => {
        textareaRef.current?.focus();
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (latex.trim() && previewStatus !== 'error') {
                onInsert(latex);
            }
        }
        if (e.key === 'Escape') {
            onClose();
        }
    };

    const handleInsert = () => {
        if (latex.trim() && previewStatus !== 'error') {
            onInsert(latex);
        }
    };

    return (
        <div className="formula-input-overlay" onClick={onClose}>
            <div className="formula-input-panel" onClick={e => e.stopPropagation()}>
                <div className="formula-header">
                    <div className="formula-title">
                        <Sigma size={18} />
                        <h4>Insertar fórmula matemática</h4>
                    </div>
                    <button className="formula-close-btn" onClick={onClose}>
                        <X size={18} />
                    </button>
                </div>

                {/* Fórmulas rápidas */}
                <div className="formula-quick-section">
                    <span className="formula-section-label">Fórmulas rápidas</span>
                    <div className="formula-quick-grid">
                        {FORMULAS_RAPIDAS.map((f, i) => (
                            <button
                                key={i}
                                className="formula-quick-btn"
                                onClick={() => setLatex(f.latex)}
                                title={f.label}
                            >
                                <span
                                    dangerouslySetInnerHTML={{
                                        __html: katex.renderToString(f.latex, {
                                            throwOnError: false,
                                            displayMode: false,
                                        })
                                    }}
                                />
                            </button>
                        ))}
                    </div>
                </div>

                {/* Editor LaTeX */}
                <div className="formula-editor-section">
                    <span className="formula-section-label">LaTeX</span>
                    <textarea
                        ref={textareaRef}
                        value={latex}
                        onChange={e => setLatex(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Escribe LaTeX aquí... Ej: x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}"
                        rows={3}
                        className="formula-textarea"
                    />
                    <span className="formula-hint">
                        Ctrl+Enter para insertar · Escape para cerrar
                    </span>
                </div>

                {/* Preview */}
                <div className="formula-preview-section">
                    <span className="formula-section-label">Vista previa</span>
                    <div
                        className={`formula-preview ${previewStatus === 'error' ? 'error' : ''}`}
                        ref={previewRef}
                    >
                        {!latex.trim() && (
                            <span className="formula-preview-placeholder">
                                La vista previa aparecerá aquí...
                            </span>
                        )}
                        {previewStatus === 'error' && (
                            <span className="formula-preview-error">
                                Error en sintaxis LaTeX
                            </span>
                        )}
                    </div>
                </div>

                {/* Acciones */}
                <div className="formula-actions">
                    <button className="formula-btn formula-btn-secondary" onClick={onClose}>
                        Cancelar
                    </button>
                    <button
                        className="formula-btn formula-btn-primary"
                        onClick={handleInsert}
                        disabled={!latex.trim() || previewStatus === 'error'}
                    >
                        <Check size={16} />
                        Insertar fórmula
                    </button>
                </div>
            </div>
        </div>
    );
}