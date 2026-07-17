import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import './FormularioEncuesta.css';
import { API_BASE_URL } from '../config';

const API_SAVE_URL = `${API_BASE_URL}/api/save_data`;

const terminales = [
  "Acambay", "Atlacomulco", "Cadereyta", "Chalma", "Cuernavaca",
  "El Yaqui", "Ixtlahuaca", "Ixtapan de la Sal", "Mexico Poniente",
  "Mexico Norte", "Naucalpan", "Querétaro", "San Juan del Rio",
  "Taxco", "Tenancingo", "Tepotzotlán", "Tenango", "Temoaya",
  "Toluca", "Santiago Tianguistengo", "San Mateo Atenco", "Xalatlaco"
];

const mediosAdquisicion = [
  "Taquilla", "Internet/Web", "App Móvil", "Abordo", "Otro"
];

const calificaciones = ["Muy Buena", "Buena", "Regular", "Mala", "Muy Mala"];

interface FormularioProps {
  onClose: () => void;
  onSuccess: () => void;
}

const FormularioEncuesta: React.FC<FormularioProps> = ({ onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    claveEncuestador: "",
    fecha: new Date().toISOString().split('T')[0],
    noEco: "",
    folioBoleto: "",
    origenViaje: "",
    destinoFinal: "",
    medioAdquisicion: "",
    califExperienciaCompra: "",
    comentExperienciaCompra: "",
    califServicioConductor: "",
    comentServicioConductor: "",
    califComodidad: "",
    comentComodidad: "",
    califLimpieza: "",
    comentLimpieza: "",
    califSeguridad: "",
    especifSeguridad: "",
    cumplioExpectativas: "",
    especificarMotivo: ""
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{text: string, type: 'success' | 'error'} | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(API_SAVE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        setMessage({ text: '¡Encuesta guardada con éxito!', type: 'success' });
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1500);
      } else {
        setMessage({ text: 'Error al guardar la encuesta.', type: 'error' });
      }
    } catch (error) {
      setMessage({ text: 'Error de conexión con el servidor.', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content form-modal">
        <div className="modal-header">
          <h2>Nueva Encuesta de Satisfacción</h2>
          <button className="close-btn" onClick={onClose}><X size={24} /></button>
        </div>
        
        <form onSubmit={handleSubmit} className="survey-form">
          <div className="form-section">
            <h3>1. Datos Generales</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Clave del Encuestador *</label>
                <input type="text" name="claveEncuestador" value={formData.claveEncuestador} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Fecha *</label>
                <input type="date" name="fecha" value={formData.fecha} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>No. Eco (Autobús) *</label>
                <input type="text" name="noEco" value={formData.noEco} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Folio del Boleto *</label>
                <input type="text" name="folioBoleto" value={formData.folioBoleto} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Origen del Viaje *</label>
                <select name="origenViaje" value={formData.origenViaje} onChange={handleChange} required>
                  <option value="">Seleccione...</option>
                  {terminales.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Destino Final *</label>
                <select name="destinoFinal" value={formData.destinoFinal} onChange={handleChange} required>
                  <option value="">Seleccione...</option>
                  {terminales.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Medio de Adquisición *</label>
                <select name="medioAdquisicion" value={formData.medioAdquisicion} onChange={handleChange} required>
                  <option value="">Seleccione...</option>
                  {mediosAdquisicion.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3>2. Calificaciones (1-5)</h3>
            <p className="help-text">Evalúe los siguientes aspectos seleccionando una opción.</p>
            
            {[
              { id: 'califExperienciaCompra', label: 'Experiencia de Compra', comment: 'comentExperienciaCompra' },
              { id: 'califServicioConductor', label: 'Servicio del Conductor', comment: 'comentServicioConductor' },
              { id: 'califComodidad', label: 'Comodidad', comment: 'comentComodidad' },
              { id: 'califLimpieza', label: 'Limpieza del Autobús', comment: 'comentLimpieza' },
              { id: 'califSeguridad', label: 'Seguridad', comment: 'especifSeguridad' }
            ].map(pregunta => (
              <div key={pregunta.id} className="rating-group">
                <label className="rating-label">{pregunta.label} *</label>
                <div className="rating-options">
                  {calificaciones.map(cal => (
                    <label key={cal} className="radio-label">
                      <input 
                        type="radio" 
                        name={pregunta.id} 
                        value={cal} 
                        checked={formData[pregunta.id as keyof typeof formData] === cal}
                        onChange={handleChange}
                        required
                      />
                      <span>{cal}</span>
                    </label>
                  ))}
                </div>
                <input 
                  type="text" 
                  name={pregunta.comment}
                  placeholder={`Comentarios sobre ${pregunta.label.toLowerCase()} (opcional)`} 
                  value={formData[pregunta.comment as keyof typeof formData]} 
                  onChange={handleChange}
                  className="comment-input"
                />
              </div>
            ))}
          </div>

          <div className="form-section">
            <h3>3. Expectativas</h3>
            <div className="rating-group">
              <label className="rating-label">¿El viaje cumplió con sus expectativas? *</label>
              <div className="rating-options">
                <label className="radio-label"><input type="radio" name="cumplioExpectativas" value="Sí" onChange={handleChange} required /> Sí</label>
                <label className="radio-label"><input type="radio" name="cumplioExpectativas" value="No" onChange={handleChange} required /> No</label>
              </div>
              <textarea 
                name="especificarMotivo" 
                placeholder="Especifique el motivo (opcional)" 
                value={formData.especificarMotivo} 
                onChange={handleChange}
                className="comment-textarea"
                rows={3}
              />
            </div>
          </div>

          {message && (
            <div className={`message-banner ${message.type}`}>
              {message.text}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-submit" disabled={isLoading}>
              <Save size={18} style={{marginRight: '8px'}} />
              {isLoading ? 'Guardando...' : 'Guardar Encuesta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FormularioEncuesta;
