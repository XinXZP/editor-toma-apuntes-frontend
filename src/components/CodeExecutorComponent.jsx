// extensions/CodeExecutorComponent.jsx
import { NodeViewWrapper } from '@tiptap/react';
import { useState, useEffect, useRef } from 'react';
import {
    Play,
    Loader2,
    Trash2,
    Edit3,
    Check,
    X,
    ChevronDown,
    Terminal,
    Maximize2,
    Minimize2,
    Clock,
    MemoryStick
} from 'lucide-react';
import { ejecutarCodigo } from '../services/codigoEjecucionService';
import './CodeExecutorComponent.css';

const LENGUAJES = [
    { id: 45, nombre: "Assembly (NASM)", extension: "asm", color: "#6E7681" },
    { id: 46, nombre: "Bash", extension: "sh", color: "#4EAA25" },
    { id: 47, nombre: "Basic (FBC)", extension: "bas", color: "#0080FF" },
    { id: 50, nombre: "C (GCC 9.2.0)", extension: "c", color: "#A8B9CC" },
    { id: 54, nombre: "C++ (GCC 9.2.0)", extension: "cpp", color: "#00599C" },
    { id: 76, nombre: "C++ (Clang 7.0.1)", extension: "cpp", color: "#00599C" },
    { id: 86, nombre: "Clojure", extension: "clj", color: "#5881D8" },
    { id: 51, nombre: "C# (Mono)", extension: "cs", color: "#239120" },
    { id: 77, nombre: "COBOL", extension: "cob", color: "#004B8D" },
    { id: 55, nombre: "Common Lisp (SBCL)", extension: "lisp", color: "#3FB68B" },
    { id: 56, nombre: "D", extension: "d", color: "#BA595E" },
    { id: 57, nombre: "Elixir", extension: "ex", color: "#6E4A7E" },
    { id: 58, nombre: "Erlang", extension: "erl", color: "#A90533" },
    { id: 44, nombre: "Executable", extension: "bin", color: "#6E7681" },
    { id: 87, nombre: "F#", extension: "fs", color: "#378BBA" },
    { id: 59, nombre: "Fortran", extension: "f90", color: "#734F96" },
    { id: 60, nombre: "Go", extension: "go", color: "#00ADD8" },
    { id: 88, nombre: "Groovy", extension: "groovy", color: "#4298B8" },
    { id: 61, nombre: "Haskell", extension: "hs", color: "#5E5086" },
    { id: 62, nombre: "Java (OpenJDK 13)", extension: "java", color: "#007396" },
    { id: 63, nombre: "JavaScript (Node.js)", extension: "js", color: "#F7DF1E" },
    { id: 78, nombre: "Kotlin", extension: "kt", color: "#7F52FF" },
    { id: 64, nombre: "Lua", extension: "lua", color: "#000080" },
    { id: 89, nombre: "Multi-file program", extension: "zip", color: "#6E7681" },
    { id: 79, nombre: "Objective-C", extension: "m", color: "#438EFF" },
    { id: 65, nombre: "OCaml", extension: "ml", color: "#EC6813" },
    { id: 66, nombre: "Octave", extension: "m", color: "#0790C0" },
    { id: 67, nombre: "Pascal (FPC)", extension: "pas", color: "#E3F171" },
    { id: 85, nombre: "Perl", extension: "pl", color: "#39457E" },
    { id: 68, nombre: "PHP", extension: "php", color: "#777BB4" },
    { id: 43, nombre: "Plain Text", extension: "txt", color: "#6E7681" },
    { id: 69, nombre: "Prolog", extension: "pl", color: "#74283C" },
    { id: 71, nombre: "Python 3", extension: "py", color: "#3776AB" },
    { id: 80, nombre: "R", extension: "r", color: "#276DC3" },
    { id: 72, nombre: "Ruby", extension: "rb", color: "#CC342D" },
    { id: 73, nombre: "Rust", extension: "rs", color: "#DEA584" },
    { id: 81, nombre: "Scala", extension: "scala", color: "#DC322F" },
    { id: 82, nombre: "SQL (SQLite)", extension: "sql", color: "#003B57" },
    { id: 83, nombre: "Swift", extension: "swift", color: "#FFAC45" },
    { id: 74, nombre: "TypeScript", extension: "ts", color: "#3178C6" },
    { id: 84, nombre: "Visual Basic .NET", extension: "vb", color: "#945DB7" },
];

const TEMPLATES = {
    45: `; Assembly (NASM)
section .data
    msg db '¡Hola, Mundo!', 0xa
    len equ $ - msg

section .text
    global _start

_start:
    mov eax, 4
    mov ebx, 1
    mov ecx, msg
    mov edx, len
    int 0x80

    mov eax, 1
    xor ebx, ebx
    int 0x80`,

    46: `#!/bin/bash
echo "¡Hola, Mundo!"`,

    47: `' Basic (FBC)
PRINT "¡Hola, Mundo!"`,

    50: `#include <stdio.h>

int main() {
    printf("¡Hola, Mundo!\\n");
    return 0;
}`,

    54: `#include <iostream>

int main() {
    std::cout << "¡Hola, Mundo!" << std::endl;
    return 0;
}`,

    76: `#include <iostream>

int main() {
    std::cout << "¡Hola, Mundo!" << std::endl;
    return 0;
}`,

    86: `; Clojure
(println "¡Hola, Mundo!")`,

    51: `using System;

class Program {
    static void Main() {
        Console.WriteLine("¡Hola, Mundo!");
    }
}`,

    77: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. HolaMundo.
       PROCEDURE DIVISION.
           DISPLAY "¡Hola, Mundo!".
           STOP RUN.`,

    55: `; Common Lisp
(format t "¡Hola, Mundo!~%")`,

    56: `import std.stdio;

void main() {
    writeln("¡Hola, Mundo!");
}`,

    57: `# Elixir
IO.puts "¡Hola, Mundo!"`,

    58: `-module(hola).
-export([main/0]).

main() ->
    io:format("¡Hola, Mundo!~n").`,

    44: `#!/bin/sh
echo "Executable file"`,

    87: `open System

printfn "¡Hola, Mundo!"`,

    59: `program hola_mundo
    print *, "¡Hola, Mundo!"
end program hola_mundo`,

    60: `package main

import "fmt"

func main() {
    fmt.Println("¡Hola, Mundo!")
}`,

    88: `println "¡Hola, Mundo!"`,

    61: `main :: IO ()
main = putStrLn "¡Hola, Mundo!"`,

    62: `public class Main {
    public static void main(String[] args) {
        System.out.println("¡Hola, Mundo!");
    }
}`,

    63: `console.log("¡Hola, Mundo!");`,

    78: `fun main() {
    println("¡Hola, Mundo!")
}`,

    64: `-- Lua
print("¡Hola, Mundo!")`,

    89: `# Multi-file program
# Suba un archivo ZIP con el código fuente`,

    79: `#import <stdio.h>

int main() {
    printf("¡Hola, Mundo!\\n");
    return 0;
}`,

    65: `print_endline "¡Hola, Mundo!";;`,

    66: `disp("¡Hola, Mundo!");`,

    67: `program HolaMundo;
begin
    writeln('¡Hola, Mundo!');
end.`,

    85: `#!/usr/bin/perl
print "¡Hola, Mundo!\\n";`,

    68: `<?php
echo "¡Hola, Mundo!";`,

    43: `¡Hola, Mundo!`,

    69: `:- initialization(main).
main :- write('¡Hola, Mundo!'), nl.`,

    71: `print("¡Hola, Mundo!")`,

    80: `cat("¡Hola, Mundo!\\n")`,

    72: `puts "¡Hola, Mundo!"`,

    73: `fn main() {
    println!("¡Hola, Mundo!");
}`,

    81: `object HolaMundo extends App {
    println("¡Hola, Mundo!")
}`,

    82: `SELECT '¡Hola, Mundo!' AS mensaje;`,

    83: `print("¡Hola, Mundo!")`,

    74: `const mensaje: string = "¡Hola, Mundo!";
console.log(mensaje);`,

    84: `Module HolaMundo
    Sub Main()
        Console.WriteLine("¡Hola, Mundo!")
    End Sub
End Module`,
};

export default function CodeExecutorComponent({ node, updateAttributes, deleteNode, selected, editor }) {
    const { languageId, code, stdin, output, error, status, conservarCodigo: conservarCodigoAttr, tiempoLimite: tiempoLimiteAttr,
        memoriaLimite: memoriaLimiteAttr, tiempoEjecucion, memoriaUsada } = node.attrs;

    const [isEditing, setIsEditing] = useState(!code);
    const [isExpanded, setIsExpanded] = useState(true);
    const [isExecuting, setIsExecuting] = useState(false);
    const [showOutput, setShowOutput] = useState(!!output || !!error);

    const [editLanguageId, setEditLanguageId] = useState(languageId);
    const [editCode, setEditCode] = useState(code || TEMPLATES[languageId] || '');
    const [editStdin, setEditStdin] = useState(stdin || '');
    const [conservarCodigo, setConservarCodigo] = useState(conservarCodigoAttr !== undefined ? conservarCodigoAttr : false);

    const wrapperRef = useRef(null);
    const isInitialMount = useRef(true);
    const lenguajeActual = LENGUAJES.find(l => l.id === parseInt(languageId)) || LENGUAJES[1];
    const prevConservarCodigo = useRef(conservarCodigo);

    const [editTiempoLimite, setEditTiempoLimite] = useState(tiempoLimiteAttr || 5);
    const [editMemoriaLimite, setEditMemoriaLimite] = useState(memoriaLimiteAttr || 128);

    // Deseleccionar completamente al montar y cuando se selecciona
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false;

            if (editor && editor.view) {
                editor.commands.focus();
                const endPos = editor.state.doc.content.size;
                editor.commands.setTextSelection(endPos);
            }
        }

        if (selected && editor) {
            setTimeout(() => {
                editor.commands.focus();
                editor.commands.setTextSelection(editor.state.selection.$anchor.pos + 1);
            }, 0);
        }
    }, [selected, editor]);

    const handleGuardar = () => {
        updateAttributes({
            languageId: parseInt(editLanguageId),
            code: editCode,
            stdin: editStdin,
            output: '',
            error: '',
            status: '',
            conservarCodigo: conservarCodigo,
            tiempoLimite: parseInt(editTiempoLimite),
            memoriaLimite: parseInt(editMemoriaLimite),

        });
        setIsEditing(false);
    };

    const handleCancelar = () => {
        if (!code) {
            deleteNode();
        } else {
            setEditLanguageId(languageId);
            setEditCode(code);
            setEditStdin(stdin || '');
            setIsEditing(false);
            setConservarCodigo(conservarCodigoAttr !== undefined ? conservarCodigoAttr : true);
            setEditTiempoLimite(tiempoLimiteAttr || 5);
            setEditMemoriaLimite(memoriaLimiteAttr || 128);
        }
    };

    const handleEjecutar = async () => {
        setIsExecuting(true);
        setShowOutput(true);

        try {
            const resultado = await ejecutarCodigo({
                source_code: code,
                language_id: parseInt(languageId),
                stdin: stdin || '',
            });

            updateAttributes({
                output: resultado.output || '',
                error: resultado.error || '',
                status: resultado.status || '',
                tiempoEjecucion: resultado.time || '',
                memoriaUsada: resultado.memory || '',
            });
        } catch (err) {
            updateAttributes({
                output: '',
                error: err.message || 'Error de conexión',
                status: 'error',
                tiempoEjecucion: '',
                memoriaUsada: '',
            });
        } finally {
            setIsExecuting(false);
        }
    };

    const handleEliminar = () => {
        deleteNode();
    };

    // Solo prevenir selección en áreas de texto, NO en elementos interactivos
    const handleMouseDown = (e) => {
        if (e.target.closest('select, button, input, textarea, label')) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
    };

    const handleClick = (e) => {
        if (e.target.closest('select, button, input, textarea, label')) {
            return;
        }
        e.stopPropagation();
        if (editor) {
            editor.commands.focus();
        }
    };

    const handleSelectStart = (e) => {
        if (!e.target.closest('input, textarea, select')) {
            e.preventDefault();
        }
    };

    useEffect(() => {
        setConservarCodigo(conservarCodigoAttr !== undefined ? conservarCodigoAttr : true);
    }, [conservarCodigoAttr]);

    useEffect(() => {
        // Si acaba de cambiar de true a false, y el código NO es el template del lenguaje actual
        if (prevConservarCodigo.current === true && conservarCodigo === false) {
            // Verificar si el código actual NO es el template del lenguaje seleccionado
            const templateActual = TEMPLATES[editLanguageId];
            if (editCode !== templateActual) {
                // Forzar el cambio al template del lenguaje actual
                setEditCode(templateActual || '');
            }
        }
        prevConservarCodigo.current = conservarCodigo;
    }, [conservarCodigo, editLanguageId, editCode]);

    useEffect(() => {
        setConservarCodigo(conservarCodigoAttr !== undefined ? conservarCodigoAttr : true);
        setEditTiempoLimite(tiempoLimiteAttr || 5);
        setEditMemoriaLimite(memoriaLimiteAttr || 128);
    }, [conservarCodigoAttr, tiempoLimiteAttr, memoriaLimiteAttr]);



    if (isEditing) {
        return (
            <NodeViewWrapper
                ref={wrapperRef}
                className="code-executor-node editing"
                data-drag-handle={false}
            >
                <div
                    className="code-executor-inner"
                    onMouseDown={handleMouseDown}
                    onClick={handleClick}
                    onSelectStart={handleSelectStart}
                >
                    <div className="code-executor-edit-header">
                        <div className="edit-title">
                            <Terminal size={18} />
                            <span>Editar bloque de código</span>
                        </div>
                        <div className="edit-actions">
                            <button className="btn-icon success" onClick={handleGuardar} title="Guardar">
                                <Check size={18} />
                            </button>
                            <button className="btn-icon danger" onClick={handleCancelar} title="Cancelar">
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="code-executor-edit-body">
                        {/*tiempo de ejecución y memoria usada*/}
                        <div className="form-row">
                            <div className="form-group form-group-small">
                                <label>Tiempo límite (segundos):</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="15"
                                    value={editTiempoLimite}
                                    onChange={(e) => setEditTiempoLimite(Math.max(1, Math.min(15, parseInt(e.target.value) || 1)))}
                                    className="number-input"
                                />
                            </div>

                            <div className="form-group form-group-small">
                                <label>Memoria límite (MB):</label>
                                <input
                                    type="number"
                                    min="64"
                                    max="512"
                                    step="64"
                                    value={editMemoriaLimite}
                                    onChange={(e) => setEditMemoriaLimite(Math.max(64, Math.min(512, parseInt(e.target.value) || 64)))}
                                    className="number-input"
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Lenguaje:</label>
                            <select
                                value={editLanguageId}
                                onChange={(e) => {
                                    const newId = parseInt(e.target.value);
                                    const newTemplate = TEMPLATES[newId] || '';
                                    setEditLanguageId(newId);
                                    if (!conservarCodigo) {
                                        // NO conservar: siempre poner el template del nuevo lenguaje
                                        setEditCode(newTemplate);
                                    } else {
                                        // Conservar: solo poner template si el código está vacío
                                        if (!editCode || editCode.trim() === '') {
                                            setEditCode(newTemplate);
                                        }
                                        // Si hay código, se mantiene (no hacer nada)
                                    }
                                    /*
                                    // Solo cambiar el código si NO está marcado "conservar código" y el código actual es vacío o es template del lenguaje anterior
                                    if (!conservarCodigo && (!editCode || editCode === TEMPLATES[editLanguageId])) {
                                        setEditCode(TEMPLATES[newId] || '');
                                    }*/
                                }}
                                className="language-select"
                            >
                                {LENGUAJES.map(lang => (
                                    <option key={lang.id} value={lang.id}>
                                        {lang.nombre}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Checkbox para conservar código */}
                        <div className="form-group checkbox-group">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={conservarCodigo}
                                    onChange={(e) => setConservarCodigo(e.target.checked)}
                                    className="checkbox-input"
                                />
                                <span className="checkbox-text">Conservar código actual al cambiar de lenguaje</span>
                            </label>
                        </div>

                        <div className="form-group">
                            <label>Código:</label>
                            <textarea
                                value={editCode}
                                onChange={(e) => setEditCode(e.target.value)}
                                className="code-edit-textarea"
                                placeholder="Escribe tu código aquí..."
                                spellCheck={false}
                                onKeyDown={(e) => {
                                    if (e.key === 'Tab') {
                                        e.preventDefault();
                                        const start = e.target.selectionStart;
                                        const end = e.target.selectionEnd;
                                        const newValue = editCode.substring(0, start) + '    ' + editCode.substring(end);
                                        setEditCode(newValue);
                                        setTimeout(() => {
                                            e.target.selectionStart = e.target.selectionEnd = start + 4;
                                        }, 0);
                                    }
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label>Entrada (stdin):</label>
                            <textarea
                                value={editStdin}
                                onChange={(e) => setEditStdin(e.target.value)}
                                className="stdin-edit-textarea"
                                placeholder="Datos de entrada para el programa..."
                            />
                        </div>
                    </div>
                </div>
            </NodeViewWrapper>
        );
    }

    return (
        <NodeViewWrapper
            ref={wrapperRef}
            className="code-executor-node"
            data-drag-handle={false}
        >
            <div
                className="code-executor-inner"
                onMouseDown={handleMouseDown}
                onClick={handleClick}
                onSelectStart={handleSelectStart}
            >
                <div className="code-executor-header">
                    <div className="header-left">
            <span
                className="language-badge"
                style={{ backgroundColor: lenguajeActual.color + '20', color: lenguajeActual.color }}
            >
              {lenguajeActual.nombre}
            </span>
                        <span className="code-preview" onClick={() => setIsExpanded(!isExpanded)}>
              {code?.split('\n')[0]?.substring(0, 40) || 'Sin código'}...
            </span>
                    </div>

                    <div className="header-actions">
                        <button
                            className="btn-icon"
                            onClick={() => setIsExpanded(!isExpanded)}
                            title={isExpanded ? "Colapsar" : "Expandir"}
                        >
                            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                        </button>
                        <button
                            className="btn-icon"
                            onClick={() => setIsEditing(true)}
                            title="Editar"
                        >
                            <Edit3 size={16} />
                        </button>
                        <button
                            className="btn-icon danger"
                            onClick={handleEliminar}
                            title="Eliminar"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                </div>

                {isExpanded && (
                    <>
                        <div className="code-executor-code">
              <pre>
                <code>{code}</code>
              </pre>
                        </div>

                        {stdin && (
                            <div className="code-executor-stdin">
                                <label>Entrada:</label>
                                <pre>{stdin}</pre>
                            </div>
                        )}

                        <div className="code-executor-toolbar">
                            <button
                                className={`btn-ejecutar ${isExecuting ? 'executing' : ''}`}
                                onClick={handleEjecutar}
                                disabled={isExecuting}
                            >
                                {isExecuting ? (
                                    <>
                                        <Loader2 size={16} className="spin" />
                                        <span>Ejecutando...</span>
                                    </>
                                ) : (
                                    <>
                                        <Play size={16} fill="currentColor" />
                                        <span>Ejecutar</span>
                                    </>
                                )}
                            </button>

                            {(output || error) && (
                                <button
                                    className="btn-toggle-output"
                                    onClick={() => setShowOutput(!showOutput)}
                                >
                                    {showOutput ? 'Ocultar salida' : 'Ver salida'}
                                    <ChevronDown size={14} className={showOutput ? 'open' : ''} />
                                </button>
                            )}
                        </div>

                        {showOutput && (output || error) && (
                            <div className="code-executor-output">
                                {status && (
                                    <div className={`status-badge ${status.toLowerCase()}`}>
                                        {status}
                                    </div>
                                )}

                                {output && (
                                    <div className="output-section">
                                        <label>Salida:</label>
                                        <pre className="output-stdout">{output}</pre>
                                    </div>
                                )}

                                {error && (
                                    <div className="output-section">
                                        <label>Error:</label>
                                        <pre className="output-stderr">{error}</pre>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
                {(tiempoEjecucion || memoriaUsada) && (
                    <div className="execution-stats">
                        {tiempoEjecucion && (
                            <span className="stat-item" title="Tiempo de ejecución">
                                <Clock size={14} />
                                {parseFloat(tiempoEjecucion).toFixed(3)}s
                            </span>
                        )}
                        {memoriaUsada && (
                            <span className="stat-item" title="Memoria utilizada">
                                <MemoryStick size={14} />
                                {(parseInt(memoriaUsada) / 1024).toFixed(2)} MB
                            </span>
                        )}
                    </div>
                )}
            </div>
        </NodeViewWrapper>
    );
}