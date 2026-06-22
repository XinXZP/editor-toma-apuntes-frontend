import React, { useState } from "react";
import "./Registro.css";
import { loginUsuario } from "../services/usuarioService.jsx";
import GoogleLogo from '../assets/IconoGoogle.jpg';

export default function Login() {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");

        try {
            const usuario = { nombre, email, password };
            const usuario_id = await loginUsuario(usuario);

            // Si por alguna razón el backend devuelve null/undefined
            if (!usuario_id) {
                setErrorMsg("Nombre o contraseña incorrectos");
                return;
            }

            window.location.href = `/usuario/${usuario_id}/carpeta/0`;
        } catch (error) {
            const status = error.response?.status;
            let mensaje = "Error al iniciar sesión";

            if (status === 401 || status === 403) {
                mensaje = "Nombre o contraseña incorrectos";
            } else if (status === 404) {
                mensaje = "Usuario no encontrado";
            } else if (error.response?.data?.message) {
                mensaje = error.response.data.message;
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
                <h2>Iniciar sesión</h2>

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
                    />

                    <button
                        type="submit"
                        className="btn-primary"
                        onClick={() => setEmail("0")}
                    >
                        Iniciar sesión
                    </button>
                </form>

                <p
                    className="text-link"
                    onClick={() => window.location.href = "/register"}
                >
                    ¿No tienes cuenta? Regístrate aquí
                </p>

                <div className="divider">o</div>

                <button
                    className="btn-google"
                    onClick={() => window.location.href = "http://localhost:8080/oauth2/authorization/google"}
                >
                    <img
                        src={GoogleLogo}
                        alt="Google logo"
                        className="google-logo"
                    />
                    Iniciar sesión con Google
                </button>
            </div>
        </div>
    );
}