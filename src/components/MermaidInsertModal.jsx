import { useState } from 'react';
import { X, Sparkles, Lightbulb } from 'lucide-react';
import './MermaidInsertModal.css';

const TEMPLATES = [
    {
        name: 'Flujo simple',
        code: `graph TD;
    A[Inicio] --> B{¿Decisión?};
    B -->|Sí| C[Acción A];
    B -->|No| D[Acción B];
    C --> E[Fin];
    D --> E;`
    },
    {
        name: 'Diagrama de secuencia',
        code: `sequenceDiagram
    participant A as Usuario
    participant B as Sistema
    participant C as Base de Datos
    
    A->>B: Solicitar datos
    B->>C: Consultar
    C-->>B: Resultados
    B-->>A: Mostrar datos`
    },
    {
        name: 'Diagrama de clases',
        code: `classDiagram
    class Usuario {
        +String nombre
        +String email
        +login()
        +logout()
    }
    
    class Admin {
        +gestionarUsuarios()
    }
    
    Usuario <|-- Admin`
    },
    {
        name: 'Diagrama de estados',
        code: `stateDiagram-v2
    [*] --> Inactivo
    Inactivo --> Activo: iniciar
    Activo --> Pausado: pausar
    Pausado --> Activo: reanudar
    Activo --> Inactivo: detener
    Inactivo --> [*]`
    },
    {
        name: 'Diagrama de Gantt',
        code: `gantt
    title Plan de Proyecto
    dateFormat  YYYY-MM-DD
    section Diseño
    Diseño UI           :a1, 2024-01-01, 10d
    Prototipado         :after a1, 5d
    section Desarrollo
    Backend             :2024-01-15, 15d
    Frontend            :2024-01-20, 10d
    section Testing
    QA                  :2024-02-05, 10d`
    }
];

export default function MermaidInsertModal({ isOpen, onClose, onInsert }) {
    const [code, setCode] = useState(TEMPLATES[0].code);
    const [selectedTemplate, setSelectedTemplate] = useState(0);

    if (!isOpen) return null;

    const handleInsert = () => {
        onInsert(code);
        onClose();
    };

    const handleTemplateChange = (index) => {
        setSelectedTemplate(index);
        setCode(TEMPLATES[index].code);
    };

    return (
        <div className="mermaid-modal-overlay" onClick={onClose}>
            <div className="mermaid-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title">
                        <Sparkles size={20} className="icon-sparkle" />
                        <h3>Insertar Diagrama Mermaid</h3>
                    </div>
                    <button onClick={onClose} className="close-btn">
                        <X size={20} />
                    </button>
                </div>

                <div className="modal-body">
                    <div className="templates-section">
                        <label className="section-label">
                            <Lightbulb size={16} />
                            Plantillas rápidas
                        </label>
                        <div className="templates-grid">
                            {TEMPLATES.map((template, index) => (
                                <button
                                    key={index}
                                    className={`template-btn ${selectedTemplate === index ? 'active' : ''}`}
                                    onClick={() => handleTemplateChange(index)}
                                >
                                    {template.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="code-section">
                        <label className="section-label">Código del diagrama</label>
                        <textarea
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="Escribe tu código Mermaid aquí..."
                            spellCheck={false}
                        />
                    </div>

                    {/* <div className="help-section">
                        <a
                            href="https://mermaid.js.org/syntax/flowchart.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="help-link"
                        >
                            📚 Ver sintaxis completa de Mermaid
                        </a>
                    </div> */}
                </div>

                <div className="modal-footer">
                    <button onClick={onClose} className="btn-secondary">
                        Cancelar
                    </button>
                    <button onClick={handleInsert} className="btn-primary">
                        Insertar Diagrama
                    </button>
                </div>
            </div>
        </div>
    );
}