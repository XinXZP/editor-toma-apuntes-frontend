import React, { useState, useRef, useEffect } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {flushSync} from "react-dom";

export default function FormulaInput({ mode, onInsert, onClose }) {
    const [latex, setLatex] = useState('');
    const [preview, setPreview] = useState('');
    const previewRef = useRef(null);

    useEffect(() => {
        if (latex && previewRef.current) {
            try {
                katex.render(latex, previewRef.current, {
                    throwOnError: false,
                    displayMode: true,
                });
                flushSync(() => {
                    setPreview('ok');
                });
            } catch (e) {
                flushSync(() => {
                    setPreview('error');
                });
            }
        }
    }, [latex]);

    const formulasRapidas = [
        { label: 'Área círculo', latex: 'A = \\pi r^{2}' },
        { label: 'Teorema Pitágoras', latex: 'a^{2} + b^{2} = c^{2}' },
        { label: 'Ecuación cuadrática', latex: 'x = \\frac{-b \\pm \\sqrt{b^{2}-4ac}}{2a}' },
        { label: 'Derivada', latex: '\\frac{d}{dx}f(x)' },
        { label: 'Integral', latex: '\\int_{a}^{b} f(x)\\,dx' },
        { label: 'Vector', latex: '\\vec{v} = (x, y, z)' },
        { label: 'Matriz 2x2', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
        { label: 'Límite', latex: '\\lim_{x \\to \\infty} f(x)' },
    ];

    return (
        <div className="formula-input-panel">
            <div className="formula-header">
                <h4>Insertar fórmula {mode === '3d' ? '3D' : '2D'}</h4>
                <button onClick={onClose}>×</button>
            </div>

            <div className="formula-quick">
                {formulasRapidas.map((f, i) => (
                    <button key={i} onClick={() => setLatex(f.latex)} title={f.label}>
                        <span dangerouslySetInnerHTML={{
                            __html: katex.renderToString(f.latex, { throwOnError: false, displayMode: false })
                        }} />
                    </button>
                ))}
            </div>

            <textarea
                value={latex}
                onChange={e => setLatex(e.target.value)}
                placeholder="Escribe LaTeX aquí... Ej: x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}"
                rows={3}
            />

            <div className="formula-preview" ref={previewRef}>
                {preview === 'error' && <span style={{ color: 'red' }}>Error en sintaxis LaTeX</span>}
            </div>

            <div className="formula-actions">
                <button onClick={onClose}>Cancelar</button>
                <button
                    className="btn-primary"
                    onClick={() => onInsert(latex)}
                    disabled={!latex || preview === 'error'}
                >
                    Insertar
                </button>
            </div>
        </div>
    );
}