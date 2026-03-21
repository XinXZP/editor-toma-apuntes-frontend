import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Registro from "./pages/Registro.jsx";
import './App.css'

function App() {
  return (
      <Router>
        <Routes>
          <Route path="/" element={<h1>Inicio</h1>} />
          <Route path="/register" element={<Registro />} />
        </Routes>
      </Router>
  );
}

export default App
