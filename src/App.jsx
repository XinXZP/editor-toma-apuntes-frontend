import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Registro from "./pages/Registro.jsx";
import './App.css'
import Login from "./pages/Login.jsx";
import Principal from "./pages/Principal.jsx";
import OAuthSuccess from "./pages/OAuthSuccess.jsx";

function App() {
  return (
      <Router>
        <Routes>
          <Route path="/register" element={<Registro />} />
            <Route path="/login" element={<Login />} />
            <Route path="/userid/:usuario_id/principal" element={<Principal />} />
            <Route path="/oauth-success" element={<OAuthSuccess />} />
        </Routes>
      </Router>
  );
}

export default App
