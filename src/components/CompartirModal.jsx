import { useState, useEffect, useRef } from "react";
import {
    X, Share2, UserPlus, Shield, ShieldAlert, ShieldX,
    Trash2, Search, AlertCircle, Check, Loader2, Users,
    FolderOpen, FileText, Crown
} from "lucide-react";
import {
    compartirRecurso, obtenerPermisosRecurso, actualizarPermiso,
    revocarPermiso, buscarUsuarios,
    obtenerPropietario  // ← NUEVO
} from "../services/compartirService";
import "./CompartirModal.css";

const NIVELES_PERMISO = [
    { value: "LECTURA", label: "Lectura", descripcion: "Solo puede ver el contenido", icono: <Shield size={16} />, color: "#3b82f6" },
    { value: "EDICION", label: "Edición", descripcion: "Puede editar el contenido", icono: <ShieldAlert size={16} />, color: "#f59e0b" },
    { value: "ADMINISTRACION", label: "Administración", descripcion: "Control total, puede compartir y eliminar", icono: <ShieldX size={16} />, color: "#ef4444" }
];

export default function CompartirModal({
                                           isOpen, onClose, recursoId, tipoRecurso,
                                           tituloRecurso, usuarioActualId, puedeAdministrar
                                       }) {
    const [permisos, setPermisos] = useState([]);
    const [cargando, setCargando] = useState(false);
    const [cargandoPermisos, setCargandoPermisos] = useState(false);
    const [error, setError] = useState(null);
    const [exito, setExito] = useState(null);

    // ← NUEVO: Estado para el nombre del propietario
    const [nombrePropietario, setNombrePropietario] = useState("");

    const [busqueda, setBusqueda] = useState("");
    const [usuariosEncontrados, setUsuariosEncontrados] = useState([]);
    const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
    const [nivelPermisoSeleccionado, setNivelPermisoSeleccionado] = useState("LECTURA");
    const [mostrarDropdownNivel, setMostrarDropdownNivel] = useState(false);
    const [buscandoUsuarios, setBuscandoUsuarios] = useState(false);
    const [dropdownsAbiertos, setDropdownsAbiertos] = useState({});

    const busquedaTimeout = useRef(null);
    const modalRef = useRef(null);

    const esDocumento = tipoRecurso === "DOCUMENTO";
    const tipoLabel = esDocumento ? "documento" : "carpeta";
    const TipoIcono = esDocumento ? FileText : FolderOpen;

    // Cargar permisos Y nombre del propietario al abrir
    useEffect(() => {
        if (isOpen && recursoId && usuarioActualId) {
            cargarPermisos();
            cargarNombrePropietario();  // ← NUEVO
        }
    }, [isOpen, recursoId, usuarioActualId]);

    // ← NUEVO: Función para cargar nombre del propietario
    const cargarNombrePropietario = async () => {
        try {
            const data = await obtenerPropietario(usuarioActualId, recursoId, tipoRecurso);
            setNombrePropietario(data.nombrePropietario);
        } catch (err) {
            setNombrePropietario("Propietario");
        }
    };

    // Limpiar estados al cerrar
    useEffect(() => {
        if (!isOpen) {
            setBusqueda("");
            setUsuariosEncontrados([]);
            setUsuarioSeleccionado(null);
            setNivelPermisoSeleccionado("LECTURA");
            setError(null);
            setExito(null);
            setDropdownsAbiertos({});
            setNombrePropietario("");  // ← NUEVO
        }
    }, [isOpen]);

    // Cerrar al hacer click fuera
    useEffect(() => {
        function handleClickOutside(event) {
            if (modalRef.current && !modalRef.current.contains(event.target)) onClose();
        }
        if (isOpen) document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen, onClose]);

    // Cerrar con Escape
    useEffect(() => {
        function handleEscape(event) {
            if (event.key === "Escape") onClose();
        }
        if (isOpen) document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [isOpen, onClose]);

    const cargarPermisos = async () => {
        setCargandoPermisos(true);
        setError(null);
        try {
            const data = await obtenerPermisosRecurso(usuarioActualId, recursoId, tipoRecurso);
            setPermisos(data || []);
        } catch (err) {
            setError(typeof err === "string" ? err : "Error al cargar los permisos");
        } finally {
            setCargandoPermisos(false);
        }
    };

    // Búsqueda de usuarios con debounce
    useEffect(() => {
        if (busquedaTimeout.current) clearTimeout(busquedaTimeout.current);

        if (busqueda.trim().length < 2) {
            setUsuariosEncontrados([]);
            return;
        }

        setBuscandoUsuarios(true);
        busquedaTimeout.current = setTimeout(async () => {
            try {
                const usuarios = await buscarUsuarios(usuarioActualId, busqueda.trim());
                const idsConPermiso = new Set(permisos.map(p => p.usuarioDestinoId));
                const filtrados = usuarios.filter(u =>
                    String(u.id) !== String(usuarioActualId) && !idsConPermiso.has(u.id)
                );
                setUsuariosEncontrados(filtrados);
            } catch (err) {
                setUsuariosEncontrados([]);
            } finally {
                setBuscandoUsuarios(false);
            }
        }, 400);

        return () => {
            if (busquedaTimeout.current) clearTimeout(busquedaTimeout.current);
        };
    }, [busqueda, permisos, usuarioActualId]);

    const handleCompartir = async () => {
        if (!usuarioSeleccionado) {
            setError("Selecciona un usuario para compartir");
            return;
        }

        setCargando(true);
        setError(null);
        setExito(null);

        try {
            await compartirRecurso(usuarioActualId, {
                recursoId: recursoId,
                tipoRecurso: tipoRecurso,
                usuarioDestinoId: usuarioSeleccionado.id,
                nivelPermiso: nivelPermisoSeleccionado
            });

            const nombreMostrado = usuarioSeleccionado.display ||
                usuarioSeleccionado.nombre ||
                usuarioSeleccionado.email || "Usuario";
            setExito(`${esDocumento ? "Documento" : "Carpeta"} compartido con ${nombreMostrado}`);
            setUsuarioSeleccionado(null);
            setBusqueda("");
            setUsuariosEncontrados([]);
            setNivelPermisoSeleccionado("LECTURA");

            await cargarPermisos();
            setTimeout(() => setExito(null), 3000);
        } catch (err) {
            setError(typeof err === "string" ? err : `Error al compartir el ${tipoLabel}`);
        } finally {
            setCargando(false);
        }
    };

    const handleActualizarPermiso = async (permisoId, nuevoNivel) => {
        setCargando(true);
        setError(null);
        try {
            await actualizarPermiso(usuarioActualId, permisoId, nuevoNivel);
            await cargarPermisos();
            setExito("Permiso actualizado correctamente");
            setTimeout(() => setExito(null), 3000);
        } catch (err) {
            setError(typeof err === "string" ? err : "Error al actualizar el permiso");
        } finally {
            setCargando(false);
        }
    };

    const handleRevocar = async (permisoId, nombreUsuario) => {
        if (!window.confirm(`¿Estás seguro de que quieres revocar el acceso de ${nombreUsuario}?`)) return;

        setCargando(true);
        setError(null);
        try {
            await revocarPermiso(usuarioActualId, permisoId);
            await cargarPermisos();
            setExito("Acceso revocado correctamente");
            setTimeout(() => setExito(null), 3000);
        } catch (err) {
            setError(typeof err === "string" ? err : "Error al revocar el permiso");
        } finally {
            setCargando(false);
        }
    };

    const getNivelInfo = (valor) => {
        return NIVELES_PERMISO.find(n => n.value === valor) || NIVELES_PERMISO[0];
    };

    const getDisplayText = (usuario) => {
        if (!usuario) return "Usuario";
        if (usuario.nombreDestinatario) return usuario.nombreDestinatario;
        if (usuario.emailDestinatario) return usuario.emailDestinatario;
        if (usuario.display) return usuario.display;
        if (usuario.nombre) return usuario.nombre;
        if (usuario.email) return usuario.email;
        return "Usuario";
    };

    // ← NUEVO: Obtener inicial del propietario
    const getInicialPropietario = () => {
        return nombrePropietario ? nombrePropietario[0].toUpperCase() : "P";
    };

    if (!isOpen) return null;

    return (
        <div className="modal-overlay-compartir">
            <div className="modal-compartir" ref={modalRef}>
                {/* Header */}
                <div className="modal-header-compartir">
                    <div className="modal-title-compartir">
                        <Share2 size={20} />
                        <h3>Compartir {tipoLabel}</h3>
                    </div>
                    <button className="modal-close-compartir" onClick={onClose} title="Cerrar">
                        <X size={20} />
                    </button>
                </div>

                {/* Info del recurso */}
                <div className="documento-info-compartir">
                    <p className="documento-titulo">
                        <TipoIcono size={16} style={{ marginRight: 8, verticalAlign: "middle" }} />
                        {tituloRecurso || `${esDocumento ? "Documento" : "Carpeta"} sin título`}
                    </p>
                </div>

                {/* Mensajes */}
                {error && (
                    <div className="mensaje-error-compartir">
                        <AlertCircle size={16} />
                        <span>{error}</span>
                    </div>
                )}
                {exito && (
                    <div className="mensaje-exito-compartir">
                        <Check size={16} />
                        <span>{exito}</span>
                    </div>
                )}

                {/* Sección: Añadir persona */}
                {puedeAdministrar && (
                    <div className="seccion-anadir">
                        <h4 className="seccion-titulo">
                            <UserPlus size={16} />
                            Añadir personas
                        </h4>

                        <div className="busqueda-container">
                            <div className="busqueda-input-wrapper">
                                <Search size={16} className="busqueda-icono" />
                                <input
                                    type="text"
                                    className="busqueda-input"
                                    placeholder="Buscar por nombre o email..."
                                    value={busqueda}
                                    onChange={(e) => {
                                        setBusqueda(e.target.value);
                                        setUsuarioSeleccionado(null);
                                        setError(null);
                                    }}
                                    disabled={cargando}
                                />
                                {buscandoUsuarios && <Loader2 size={16} className="busqueda-spinner" />}
                            </div>

                            {usuariosEncontrados.length > 0 && !usuarioSeleccionado && (
                                <div className="usuarios-dropdown">
                                    {usuariosEncontrados.map((usuario) => {
                                        const displayText = getDisplayText(usuario);
                                        return (
                                            <button
                                                key={usuario.id}
                                                className="usuario-item"
                                                onClick={() => {
                                                    setUsuarioSeleccionado(usuario);
                                                    setBusqueda(displayText);
                                                    setUsuariosEncontrados([]);
                                                    setError(null);
                                                }}
                                            >
                                                <div className="usuario-avatar">
                                                    {displayText[0]?.toUpperCase() || "?"}
                                                </div>
                                                <div className="usuario-info">
                                                    <span className="usuario-nombre">{displayText}</span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {busqueda.trim().length >= 2 && !buscandoUsuarios && usuariosEncontrados.length === 0 && !usuarioSeleccionado && (
                                <div className="usuarios-dropdown vacio">
                                    <span className="sin-resultados">No se encontraron usuarios</span>
                                </div>
                            )}
                        </div>

                        {/* Selector de nivel de permiso */}
                        {usuarioSeleccionado && (
                            <div className="permiso-selector">
                                <span className="permiso-label">Nivel de acceso:</span>
                                <div className="permiso-dropdown-container">
                                    <button
                                        className="permiso-dropdown-btn"
                                        onClick={() => setMostrarDropdownNivel(!mostrarDropdownNivel)}
                                    >
                                        {(() => {
                                            const info = getNivelInfo(nivelPermisoSeleccionado);
                                            return (
                                                <>
                                                    <span style={{ color: info.color }}>{info.icono}</span>
                                                    <span>{info.label}</span>
                                                </>
                                            );
                                        })()}
                                    </button>

                                    {mostrarDropdownNivel && (
                                        <div className="permiso-dropdown-menu">
                                            {NIVELES_PERMISO.map((nivel) => (
                                                <button
                                                    key={nivel.value}
                                                    className={`permiso-dropdown-item ${nivelPermisoSeleccionado === nivel.value ? "active" : ""}`}
                                                    onClick={() => {
                                                        setNivelPermisoSeleccionado(nivel.value);
                                                        setMostrarDropdownNivel(false);
                                                    }}
                                                >
                                                    <span style={{ color: nivel.color }}>{nivel.icono}</span>
                                                    <div className="permiso-dropdown-info">
                                                        <span className="permiso-dropdown-label">{nivel.label}</span>
                                                        <span className="permiso-dropdown-desc">{nivel.descripcion}</span>
                                                    </div>
                                                    {nivelPermisoSeleccionado === nivel.value && <Check size={14} />}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <button className="btn-compartir" onClick={handleCompartir} disabled={cargando}>
                                    {cargando ? (
                                        <><Loader2 size={16} className="spinner" /> Compartiendo...</>
                                    ) : (
                                        <><Share2 size={16} /> Compartir</>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Sección: Personas con acceso */}
                <div className="seccion-permisos">
                    <h4 className="seccion-titulo">
                        <Users size={16} />
                        Personas con acceso
                        {cargandoPermisos && <Loader2 size={14} className="spinner-inline" />}
                    </h4>

                    {permisos.length === 0 && !cargandoPermisos ? (
                        <div className="sin-permisos">
                            <Shield size={32} />
                            <p>Esta {tipoLabel} no está compartida con nadie</p>
                            <span>Solo el propietario tiene acceso</span>
                        </div>
                    ) : (
                        <div className="lista-permisos">
                            {/* ← CORREGIDO: Propietario con nombre real */}
                            <div className="permiso-item propietario">
                                <div className="permiso-usuario">
                                    <div className="usuario-avatar propietario-avatar">
                                        {getInicialPropietario()}
                                    </div>
                                    <div className="usuario-info">
                                        <span className="usuario-nombre">
                                            {nombrePropietario || "..."} (propietario)
                                        </span>
                                        <span className="usuario-email">Control total</span>
                                    </div>
                                </div>
                                <span className="permiso-nivel propietario">
                                    <Crown size={14} style={{ marginRight: 4 }} />
                                    Propietario
                                </span>
                            </div>

                            {/* Usuarios compartidos */}
                            {permisos.map((permiso) => {
                                const nivelInfo = getNivelInfo(permiso.nivelPermiso);
                                const displayName = getDisplayText(permiso);

                                return (
                                    <div key={permiso.id} className="permiso-item">
                                        <div className="permiso-usuario">
                                            <div className="usuario-avatar">
                                                {displayName[0]?.toUpperCase() || "?"}
                                            </div>
                                            <div className="usuario-info">
                                                <span className="usuario-nombre">{displayName}</span>
                                                <span className="compartido-por">
                                                    Compartido por {permiso.compartidoPor || "ti"}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="permiso-acciones">
                                            {puedeAdministrar ? (
                                                <>
                                                    <div className="permiso-dropdown-container">
                                                        <button
                                                            className="permiso-nivel-btn"
                                                            onClick={() => {
                                                                setDropdownsAbiertos(prev => ({
                                                                    ...prev,
                                                                    [permiso.id]: !prev[permiso.id]
                                                                }));
                                                            }}
                                                            style={{ color: nivelInfo.color }}
                                                        >
                                                            {nivelInfo.icono}
                                                            <span>{nivelInfo.label}</span>
                                                        </button>

                                                        {dropdownsAbiertos[permiso.id] && (
                                                            <div className="permiso-dropdown-menu permiso-cambio">
                                                                {NIVELES_PERMISO.map((nivel) => (
                                                                    <button
                                                                        key={nivel.value}
                                                                        className={`permiso-dropdown-item ${permiso.nivelPermiso === nivel.value ? "active" : ""}`}
                                                                        onClick={() => {
                                                                            handleActualizarPermiso(permiso.id, nivel.value);
                                                                            setDropdownsAbiertos({});
                                                                        }}
                                                                    >
                                                                        <span style={{ color: nivel.color }}>{nivel.icono}</span>
                                                                        <span>{nivel.label}</span>
                                                                        {permiso.nivelPermiso === nivel.value && <Check size={14} />}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <button
                                                        className="btn-revocar"
                                                        onClick={() => handleRevocar(permiso.id, displayName)}
                                                        title="Revocar acceso"
                                                        disabled={cargando}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </>
                                            ) : (
                                                <span className="permiso-nivel" style={{ color: nivelInfo.color }}>
                                                    {nivelInfo.icono} {nivelInfo.label}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}