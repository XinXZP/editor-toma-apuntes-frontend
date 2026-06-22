import React, { useState } from "react";
import "./Registro.css";
import { registrarUsuario } from "../services/usuarioService.jsx";
import GoogleLogo from '../assets/IconoGoogle.jpg';
import { useNavigate } from "react-router-dom";

export default function Registro() {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [copassword, setCopassword] = useState("");
    const [errorMsg, setErrorMsg] = useState(""); // ← Estado para mostrar errores

    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg(""); // ← Limpiar error anterior

        if (password !== copassword) {
            setErrorMsg("Las contraseñas no coinciden"); // ← Mostrar en pantalla
            return;
        }

        try {
            const usuario = { nombre, email, password };
            await registrarUsuario(usuario);
            navigate(`/login`);
        } catch (error) {
            // ← Mostrar error del backend en pantalla
            let mensaje = "Error al registrar usuario";

            if (error.response?.data?.message) {
                mensaje = error.response.data.message;
            } else if (error.response?.data) {
                mensaje = error.response.data;
            } else if (typeof error === "string") {
                mensaje = error;
            } else if (error.message) {
                mensaje = error.message;
            }

            setErrorMsg(mensaje);
        }
    };

    return (
        <div className="container">
            <div className="card">
                <h2>Crear cuenta nueva</h2>

                {/* ← Mensaje de error visible en la UI */}
                {errorMsg && (
                    <div className="error-message">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <input
                        type="text"
                        placeholder="Nombre"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        required
                    />

                    <input
                        type="password"
                        placeholder="Contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$"
                        title="Mínimo 8 caracteres, con mayúsculas, minúsculas, número y símbolo"
                    />

                    <input
                        type="password"
                        placeholder="Confirmar contraseña"
                        value={copassword}
                        onChange={(e) => setCopassword(e.target.value)}
                        required
                    />

                    <button type="submit" className="btn-primary" onClick={() => setEmail("0")}>
                        Registrarse
                    </button>
                </form>

                <p
                    className="text-link"
                    onClick={() => window.location.href = "/login"}
                >
                    ¿Quieres iniciar sesión?
                </p>

                <div className="divider">o</div>

                <button className="btn-google" onClick={() => window.location.href = "http://localhost:8080/oauth2/authorization/google"}>
                    <img
                        src={GoogleLogo}
                        alt="Google logo"
                        className="google-logo"
                    />
                    Registrarse con Google
                </button>
            </div>
        </div>
    );
}