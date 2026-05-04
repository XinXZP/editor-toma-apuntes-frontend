import React, { useState, useRef, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Text as DreiText, Line as DreiLine, Html } from '@react-three/drei';
import { ArrowRight, Box, Plane as PlaneIcon, Axis3D, Plus, Trash2 } from 'lucide-react';
import * as THREE from 'three';

// Componente para un vector 3D
function Vector3D({ origin, direction, color = '#ef4444', label }) {
    const end = [
        origin[0] + direction[0],
        origin[1] + direction[1],
        origin[2] + direction[2]
    ];

    // Calcular la rotación para que la flecha apunte en la dirección del vector
    const directionVec = new THREE.Vector3(...direction).normalize();
    const defaultUp = new THREE.Vector3(0, 1, 0);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(defaultUp, directionVec);
    const euler = new THREE.Euler().setFromQuaternion(quaternion);

    return (
        <group>
            <DreiLine
                points={[origin, end]}
                color={color}
                lineWidth={3}
            />
            {/* Punta de flecha */}
            <mesh position={end} rotation={[euler.x, euler.y, euler.z]}>
                <coneGeometry args={[0.1, 0.3, 8]} />
                <meshStandardMaterial color={color} />
            </mesh>
            {label && (
                <Html position={end}>
                    <div style={{ color, fontSize: '14px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                        {label}
                    </div>
                </Html>
            )}
        </group>
    );
}

// Componente para un plano
function Plane3D({ normal, point, size = 5, color = '#3b82f620' }) {
    const meshRef = useRef();

    // Calcular rotación del plano a partir de la normal
    const normalVec = new THREE.Vector3(...normal).normalize();
    const defaultNormal = new THREE.Vector3(0, 1, 0);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(defaultNormal, normalVec);

    return (
        <mesh ref={meshRef} position={point} quaternion={quaternion}>
            <planeGeometry args={[size, size]} />
            <meshStandardMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.3} />
            <gridHelper args={[size, 10, '#3b82f6', '#3b82f640']} rotation={[Math.PI / 2, 0, 0]} />
        </mesh>
    );
}

// Ejes coordenados
function Axes() {
    return (
        <group>
            <Vector3D origin={[0,0,0]} direction={[3,0,0]} color="#ef4444" label="X" />
            <Vector3D origin={[0,0,0]} direction={[0,3,0]} color="#22c55e" label="Y" />
            <Vector3D origin={[0,0,0]} direction={[0,0,3]} color="#3b82f6" label="Z" />
        </group>
    );
}

// Escena principal
function Scene({ objects }) {
    return (
        <>
            <ambientLight intensity={0.5} />
            <pointLight position={[10, 10, 10]} />
            <OrbitControls makeDefault />
            <Axes />
            <Grid infiniteGrid cellSize={1} cellThickness={0.5} sectionSize={5} />

            {objects.map((obj, i) => {
                switch (obj.type) {
                    case 'vector':
                        return <Vector3D key={i} {...obj} />;
                    case 'plane':
                        return <Plane3D key={i} {...obj} />;
                    case 'point':
                        return (
                            <mesh key={i} position={obj.position}>
                                <sphereGeometry args={[0.1, 16, 16]} />
                                <meshStandardMaterial color={obj.color || '#f97316'} />
                                {obj.label && (
                                    <Html position={[0, 0.3, 0]}>
                                        <div style={{ color: '#333', fontSize: '12px' }}>{obj.label}</div>
                                    </Html>
                                )}
                            </mesh>
                        );
                    default:
                        return null;
                }
            })}
        </>
    );
}

export default function Drawing3D({ objects, width, height, onUpdate }) {
    const [showAddModal, setShowAddModal] = useState(false);
    const [newObjectType, setNewObjectType] = useState('vector');

    const addObject = (config) => {
        const newObj = {
            id: Date.now(),
            type: newObjectType,
            ...config,
        };
        onUpdate([...objects, newObj]);
        setShowAddModal(false);
    };

    const removeObject = (id) => {
        onUpdate(objects.filter(o => o.id !== id));
    };

    return (
        <div className="drawing-3d-container">
            {/* Toolbar 3D */}
            <div className="shapes-toolbar">
                <button className="shape-btn" onClick={() => setShowAddModal(true)} title="Añadir objeto">
                    <Plus size={14} />
                </button>
                <button
                    className="shape-btn danger"
                    onClick={() => objects.length > 0 && removeObject(objects[objects.length - 1].id)}
                    disabled={objects.length === 0}
                    title="Eliminar último"
                >
                    <Trash2 size={14} />
                </button>
            </div>

            <Canvas
                className="drawing-canvas-3d"
                style={{ width, height, background: '#f8fafc' }}
                camera={{ position: [5, 5, 5], fov: 50 }}
            >
                <Suspense fallback={null}>
                    <Scene objects={objects} />
                </Suspense>
            </Canvas>

            {/* Modal para añadir objetos */}
            {showAddModal && (
                <div className="modal-3d-overlay" onClick={() => setShowAddModal(false)}>
                    <div className="modal-3d" onClick={e => e.stopPropagation()}>
                        <h4>Añadir objeto 3D</h4>

                        <select value={newObjectType} onChange={e => setNewObjectType(e.target.value)}>
                            <option value="vector">Vector</option>
                            <option value="plane">Plano</option>
                            <option value="point">Punto</option>
                        </select>

                        {newObjectType === 'vector' && (
                            <VectorForm onSubmit={addObject} />
                        )}
                        {newObjectType === 'plane' && (
                            <PlaneForm onSubmit={addObject} />
                        )}
                        {newObjectType === 'point' && (
                            <PointForm onSubmit={addObject} />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// Formularios para cada tipo de objeto
function VectorForm({ onSubmit }) {
    const [origin, setOrigin] = useState([0, 0, 0]);
    const [direction, setDirection] = useState([1, 1, 1]);
    const [label, setLabel] = useState('v');

    return (
        <div className="form-3d">
            <label>Origen: <input value={origin.join(',')} onChange={e => setOrigin(e.target.value.split(',').map(Number))} /></label>
            <label>Dirección: <input value={direction.join(',')} onChange={e => setDirection(e.target.value.split(',').map(Number))} /></label>
            <label>Etiqueta: <input value={label} onChange={e => setLabel(e.target.value)} /></label>
            <button onClick={() => onSubmit({ origin, direction, label })}>Añadir</button>
        </div>
    );
}

function PlaneForm({ onSubmit }) {
    const [normal, setNormal] = useState([0, 1, 0]);
    const [point, setPoint] = useState([0, 0, 0]);
    const [size, setSize] = useState(5);

    return (
        <div className="form-3d">
            <label>Normal: <input value={normal.join(',')} onChange={e => setNormal(e.target.value.split(',').map(Number))} /></label>
            <label>Punto: <input value={point.join(',')} onChange={e => setPoint(e.target.value.split(',').map(Number))} /></label>
            <label>Tamaño: <input type="number" value={size} onChange={e => setSize(Number(e.target.value))} /></label>
            <button onClick={() => onSubmit({ normal, point, size })}>Añadir</button>
        </div>
    );
}

function PointForm({ onSubmit }) {
    const [position, setPosition] = useState([1, 1, 1]);
    const [label, setLabel] = useState('P');

    return (
        <div className="form-3d">
            <label>Posición: <input value={position.join(',')} onChange={e => setPosition(e.target.value.split(',').map(Number))} /></label>
            <label>Etiqueta: <input value={label} onChange={e => setLabel(e.target.value)} /></label>
            <button onClick={() => onSubmit({ position, label })}>Añadir</button>
        </div>
    );
}