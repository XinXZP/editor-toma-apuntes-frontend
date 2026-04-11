// components/CodeExecutor.jsx
import { useState, useRef, useEffect } from "react";
import {Play, Loader2, Terminal, AlertCircle, CheckCircle2, XCircle, Code2, Settings, Copy, Trash2, Clock, MemoryStick} from 'lucide-react';
import "./CodeExecutor.css";
import { ejecutarCodigo } from "../services/codigoEjecucionService";

const LENGUAJES = [
    { id: 63, nombre: "JavaScript (Node.js)", extension: "js", color: "#f7df1e" },
    { id: 71, nombre: "Python 3", extension: "py", color: "#3776ab" },
    { id: 62, nombre: "Java", extension: "java", color: "#007396" },
    { id: 54, nombre: "C++ (GCC)", extension: "cpp", color: "#00599c" },
    { id: 50, nombre: "C (GCC)", extension: "c", color: "#a8b9cc" },
    { id: 60, nombre: "Go", extension: "go", color: "#00add8" },
    { id: 72, nombre: "Ruby", extension: "rb", color: "#cc342d" },
    { id: 73, nombre: "Rust", extension: "rs", color: "#dea584" },
    { id: 82, nombre: "SQL (SQLite)", extension: "sql", color: "#003b57" },
    { id: 68, nombre: "PHP", extension: "php", color: "#777bb4" },
    { id: 51, nombre: "C#", extension: "cs", color: "#239120" },
    { id: 74, nombre: "TypeScript", extension: "ts", color: "#3178c6" },
    { id: 76, nombre: "Kotlin", extension: "kt", color: "#7f52ff" },
    { id: 78, nombre: "Swift", extension: "swift", color: "#ffac45" },
    { id: 46, nombre: "Bash", extension: "sh", color: "#4eaa25" },
];

// Templates de ejemplo por lenguaje
const TEMPLATES = {
    63: `// JavaScript (Node.js)
console.log("¡Hola, Mundo!");`,

    71: `# Python 3
print("Hola, Mundo")`,

    62: `// Java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hola, Mundo");
    }
}`,

    54: `#include <iostream>

int main() {
    std::cout << "Hola Mundo" << std::endl;
    return 0;
}`,

    50: `// C
#include <stdio.h>

int main() {
    printf("Hola, Mundo\\n");
    return 0;
}`,

    60: `// Go
package main

import "fmt"

func main() {
    fmt.Println("Hola, Mundo")
}`,

    72: `# Ruby
puts "Hola, Mundo"`,

    73: `// Rust
fn main() {
    println!("Hola, Mundo");
}`,

    82: `-- SQL (SQLite)
SELECT 'Hola, Mundo' as mensaje;`,

    68: `<?php
echo "Hola, Mundo";
?>`,

    51: `// C#
using System;

class Program {
    static void Main() {
        Console.WriteLine("Hola, Mundo");
    }
}`,

    74: `// TypeScript
const mensaje: string = "Hola, Mundo";
console.log(mensaje);`,

    76: `// Kotlin
fun main() {
    println("Hola, Mundo")
}`,

    78: `// Swift
print("Hola, Mundo")`,

    46: `#!/bin/bash
echo "Hola, Mundo"`,
};

export default function CodeExecutor() {
    const [codigo, setCodigo] = useState(TEMPLATES[71]);
    const [lenguajeId, setLenguajeId] = useState(71); // Python por defecto
    const [entrada, setEntrada] = useState(""); // stdin
    const [cargando, setCargando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [error, setError] = useState(null);
    const [mostrarConfig, setMostrarConfig] = useState(false);
    const [tiempoLimite, setTiempoLimite] = useState(5); // segundos
    const [memoriaLimite, setMemoriaLimite] = useState(128); // MB

    const textareaRef = useRef(null);

    // Cambiar template cuando cambia el lenguaje
    useEffect(() => {
        setCodigo(TEMPLATES[lenguajeId] || "");
        setResultado(null);
        setError(null);
    }, [lenguajeId]);

    const handleEjecutar = async () => {
        if (!codigo.trim()) {
            setError("El código no puede estar vacío");
            return;
        }

        setCargando(true);
        setResultado(null);
        setError(null);

        try {
            // Llamada a tu servicio backend
            //console.log(codigo);
            const response = await ejecutarCodigo({
                source_code: codigo,
                language_id: parseInt(lenguajeId),
                stdin: entrada,
                cpu_time_limit: tiempoLimite,
                memory_limit: memoriaLimite * 1024,
            });
            console.log(response.output);
            console.log(response.error);
            console.log(response.status);

            setResultado(response);
        } catch (err) {
            setError(err.message || "Error al ejecutar el código");
        } finally {
            setCargando(false);
        }
    };

    const handleLimpiar = () => {
        setCodigo("");
        setResultado(null);
        setError(null);
    };

    const handleCopiarCodigo = () => {
        navigator.clipboard.writeText(codigo);
        // Podrías añadir un toast de confirmación aquí
    };

    const lenguajeActual = LENGUAJES.find(l => l.id === parseInt(lenguajeId));

    // Función para determinar el estado del resultado
    const getEstadoEjecucion = () => {
        if (!resultado) return null;

        const status  = resultado.status?.toLowerCase();

        if (status === 'success' || status === 'accepted') {
            return { tipo: 'exito', icono: <CheckCircle2 size={18} />, texto: 'Ejecución exitosa' };
        } else if (status === 'error' || status === 'runtime_error') {
            return { tipo: 'error', icono: <XCircle size={18} />, texto: 'Error en ejecución' };
        } else if (status === 'compilation_error') {
            return { tipo: 'error', icono: <AlertCircle size={18} />, texto: 'Error de compilación' };
        } else if (status === 'timeout') {
            return { tipo: 'warning', icono: <Clock size={18} />, texto: 'Tiempo límite excedido' };
        } else {
            return { tipo: 'info', icono: <AlertCircle size={18} />, texto: resultado.status || 'Estado desconocido' };
        }
    };

    const estadoEjecucion = getEstadoEjecucion();

    return (
        <div className="code-executor-container">
            {/* Header */}
            <div className="executor-header">
                <div className="executor-title">
                    <Code2 size={24} className="executor-icon" />
                    <h2>Ejecutor de Código</h2>
                </div>

                <div className="executor-actions">
                    <button
                        className="btn-config"
                        onClick={() => setMostrarConfig(!mostrarConfig)}
                        title="Configuración"
                    >
                        <Settings size={18} />
                    </button>
                </div>
            </div>

            {/* Panel de configuración */}
            {mostrarConfig && (
                <div className="config-panel">
                    <div className="config-item">
                        <label>
                            <Clock size={14} />
                            Tiempo límite (s)
                        </label>
                        <input
                            type="number"
                            min="1"
                            max="15"
                            value={tiempoLimite}
                            onChange={(e) => setTiempoLimite(parseInt(e.target.value))}
                        />
                    </div>
                    <div className="config-item">
                        <label>
                            <MemoryStick size={14} />
                            Memoria límite (MB)
                        </label>
                        <input
                            type="number"
                            min="64"
                            max="512"
                            step="64"
                            value={memoriaLimite}
                            onChange={(e) => setMemoriaLimite(parseInt(e.target.value))}
                        />
                    </div>
                </div>
            )}

            {/* Toolbar principal */}
            <div className="executor-toolbar">
                <div className="toolbar-left">
                    {/* Selector de lenguaje */}
                    <div className="language-selector">
                        <select
                            value={lenguajeId}
                            onChange={(e) => setLenguajeId(parseInt(e.target.value))}
                            className="language-select"
                        >
                            {LENGUAJES.map((lang) => (
                                <option key={lang.id} value={lang.id}>
                                    {lang.nombre}
                                </option>
                            ))}
                        </select>
                        <span
                            className="language-dot"
                            style={{ backgroundColor: lenguajeActual?.color }}
                        />
                    </div>

                    <div className="toolbar-divider" />

                    {/* Botones de acción */}
                    <button
                        className="btn-limpiar"
                        onClick={handleLimpiar}
                        title="Limpiar código"
                    >
                        <Trash2 size={16} />
                        <span>Limpiar</span>
                    </button>

                    <button
                        className="btn-copiar"
                        onClick={handleCopiarCodigo}
                        title="Copiar código"
                    >
                        <Copy size={16} />
                        <span>Copiar</span>
                    </button>
                </div>

                <button
                    className={`btn-ejecutar ${cargando ? 'cargando' : ''}`}
                    onClick={handleEjecutar}
                    disabled={cargando}
                >
                    {cargando ? (
                        <>
                            <Loader2 size={18} className="spin" />
                            <span>Ejecutando...</span>
                        </>
                    ) : (
                        <>
                            <Play size={18} fill="currentColor" />
                            <span>Ejecutar</span>
                        </>
                    )}
                </button>
            </div>

            {/* Área principal: Editor + Entrada/Salida */}
            <div className="executor-main">
                {/* Editor de código */}
                <div className="code-section">
                    <div className="section-header">
                        <span className="section-label">Código fuente</span>
                        <span className="file-extension">.{lenguajeActual?.extension}</span>
                    </div>
                    <textarea
                        ref={textareaRef}
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                        placeholder={`Escribe tu código ${lenguajeActual?.nombre} aquí...`}
                        className="code-textarea"
                        spellCheck={false}
                        onKeyDown={(e) => {
                            if (e.key === 'Tab') {
                                e.preventDefault();
                                const start = e.target.selectionStart;
                                const end = e.target.selectionEnd;
                                const newValue = codigo.substring(0, start) + '    ' + codigo.substring(end);
                                setCodigo(newValue);
                                setTimeout(() => {
                                    e.target.selectionStart = e.target.selectionEnd = start + 4;
                                }, 0);
                            }
                        }}
                    />
                </div>

                {/* Panel derecho: Entrada y Salida */}
                <div className="io-section">
                    {/* Entrada (stdin) */}
                    <div className="input-section">
                        <div className="section-header">
                            <Terminal size={14} />
                            <span className="section-label">Entrada (stdin)</span>
                        </div>
                        <textarea
                            value={entrada}
                            onChange={(e) => setEntrada(e.target.value)}
                            placeholder="Datos de entrada para tu programa..."
                            className="io-textarea input-textarea"
                        />
                    </div>

                    {/* Salida */}
                    <div className="output-section">
                        <div className="section-header">
                            <Terminal size={14} />
                            <span className="section-label">Salida</span>
                            {resultado && (
                                <span className={`estado-badge ${estadoEjecucion?.tipo}`}>
                  {estadoEjecucion?.icono}
                                    {estadoEjecucion?.texto}
                </span>
                            )}
                        </div>

                        <div className="output-content">
                            {cargando ? (
                                <div className="output-loading">
                                    <Loader2 size={32} className="spin" />
                                    <p>Compilando y ejecutando...</p>
                                </div>
                            ) : error ? (
                                <div className="output-error">
                                    <AlertCircle size={24} />
                                    <pre>{error}</pre>
                                </div>
                            ) : resultado ? (
                                <div className="output-result">
                                    {/* Salida estándar */}
                                    {resultado.output && (
                                        <div className="output-block stdout">
                                            <label>Salida estándar:</label>
                                            <pre>{resultado.output}</pre>
                                        </div>
                                    )}

                                    {/* Salida de error */}
                                    {resultado.error && (
                                        <div className="output-block stderr">
                                            <label>Error:</label>
                                            <pre>{resultado.error}</pre>
                                        </div>
                                    )}

                                    {/* Mensaje de compilación
                                    {resultado.compile_output && (
                                        <div className="output-block compile">
                                            <label>Salida de compilación:</label>
                                            <pre>{resultado.compile_output}</pre>
                                        </div>
                                    )}

                                    {/* Mensaje del sistema
                                    {resultado.message && (
                                        <div className="output-block message">
                                            <label>Mensaje:</label>
                                            <pre>{resultado.message}</pre>
                                        </div>
                                    )}*/}

                                    {/* Sin salida */}
                                    {!resultado.output && !resultado.error && (
                                        <div className="output-empty">
                                            <span>(Sin salida)</span>
                                        </div>
                                    )}

                                    {/* Estadísticas */}
                                    <div className="output-stats">
                                        <span title="Tiempo de ejecución">
                                          <Clock size={12} />
                                            {resultado.time ? `${resultado.time}s` : 'N/A'}
                                        </span>
                                        <span title="Memoria utilizada">
                                          <MemoryStick size={12} />
                                            {resultado.memory ? `${(resultado.memory / 1024).toFixed(2)} MB` : 'N/A'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="output-placeholder">
                                    <Terminal size={48} opacity={0.3} />
                                    <p>La salida aparecerá aquí</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}