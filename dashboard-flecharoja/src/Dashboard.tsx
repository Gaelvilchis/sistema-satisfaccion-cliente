"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import "./Dashboard.css"
import { Star, FileText, CheckCircle, XCircle, Lightbulb } from "lucide-react"
import Chart from "chart.js/auto"
import "chartjs-plugin-annotation"
import type { AnnotationOptions } from "chartjs-plugin-annotation"
import ChartDataLabels from "chartjs-plugin-datalabels"
import FormularioEncuesta from "./components/FormularioEncuesta"
import { API_BASE_URL } from "./config"

// =======================================================
// CONFIGURACIÓN DE RUTAS Y CONSTANTES (CORREGIDA)
// =======================================================
const navItems = ["ENCUESTAS", "ANÁLISIS", "RESULTADOS", "RESUMEN", "PERIODOS"]

// 2. Definimos la ruta para el nuevo botón
const tabRoutes: { [key: string]: string } = {
  ENCUESTAS: "/dashboard/encuestas",
  ANÁLISIS: "/dashboard/analisis",
  RESULTADOS: "/dashboard/resultados",
  RESUMEN: "/dashboard/resumen",
  PERIODOS: "/dashboard/periodos", // Esto direccionará a tu nueva página
}

const API_METRICS_URL = `${API_BASE_URL}/api/metrics`

// =======================================================
// TIPOS DE DATOS
// =======================================================
interface Survey {
  claveEncuestador: string
  fecha: string
  califExperienciaCompra: string
  califServicioConductor: string
  califComodidad: string
  califLimpieza: string
  califSeguridad: string
  validado?: string
  comentExperienciaCompra?: string
  comentServicioConductor?: string
  comentComodidad?: string
  comentLimpieza?: string
  especifSeguridad?: string
  cumplioExpectativas?: string
}

interface MetricsState {
  totalEncuestas: number
  globalAverage: number
  overallSatisfiedPercentage: number
  isOverallSatisfied: boolean
  encuestasValidadas: number
  encuestasInvalidadas: number
  isLoading: boolean
  error: string | null
  data: Survey[] | null
}

// Binary satisfaction: "Muy Buena" and "Buena" = SATISFIED, rest = UNSATISFIED
const SATISFIED_RATINGS = ["Muy Buena", "Buena"]

const RATING_FIELDS: (keyof Survey)[] = [
  "califExperienciaCompra",
  "califServicioConductor",
  "califComodidad",
  "califLimpieza",
  "califSeguridad",
]

// =======================================================
// LÓGICA DE CÁLCULO DE DATOS
// =======================================================
const chartLabels: { [key: string]: string } = {
  califExperienciaCompra: "Experiencia de Compra",
  califServicioConductor: "Servicio del Conductor",
  califComodidad: "Comodidad",
  califLimpieza: "Limpieza",
  califSeguridad: "Seguridad",
}

const ratingToScore = (ratingText: string): number => {
  const lowerCaseText = String(ratingText).toLowerCase().trim()
  switch (lowerCaseText) {
    case "muy buena":
      return 10
    case "buena":
      return 8
    case "regular":
      return 5
    case "mala":
      return 3
    case "muy mala":
      return 1
    default:
      return 0
  }
}

const processDataForMetrics = (surveyData: Survey[]): { globalAverage: number; averages: number[] } => {
  const fieldScores: { [key: string]: { satisfied: number; total: number } } = {}
  Object.keys(chartLabels).forEach((key) => (fieldScores[key] = { satisfied: 0, total: 0 }))

  let totalSatisfiedAll = 0
  let totalResponsesAll = 0

  surveyData.forEach((doc) => {
    Object.keys(fieldScores).forEach((field) => {
      const rating = (doc[field as keyof Survey] as string) || ""
      if (rating) {
        fieldScores[field].total += 1
        totalResponsesAll += 1
        if (SATISFIED_RATINGS.includes(rating)) {
          fieldScores[field].satisfied += 1
          totalSatisfiedAll += 1
        }
      }
    })
  })

  // Calculate satisfaction percentage for each field (0-100%)
  const averages = Object.keys(fieldScores).map((field) => {
    const { satisfied, total } = fieldScores[field]
    return total > 0 ? Number.parseFloat(((satisfied / total) * 100).toFixed(1)) : 0
  })

  // Pooled Global Average matching Resumen.tsx
  const globalAverage = totalResponsesAll > 0 ? Number.parseFloat(((totalSatisfiedAll / totalResponsesAll) * 100).toFixed(2)) : 0

  return { globalAverage, averages }
}

const generateInsights = (surveyData: Survey[]): string[] => {
  if (!surveyData || surveyData.length === 0) return []

  const insights: string[] = []
  const { averages } = processDataForMetrics(surveyData)
  const fieldKeys = Object.keys(chartLabels)

  // Insight 1: Área con mejor calificación
  const maxAverage = Math.max(...averages)
  const maxIndex = averages.indexOf(maxAverage)
  if (maxAverage > 0) {
    const bestArea = Object.values(chartLabels)[maxIndex]
    insights.push(`El área de "${bestArea}" tiene la mejor calificación con ${maxAverage.toFixed(1)}/10 puntos.`)
  }

  // Insight 2: Área que necesita mejora
  const minAverage = Math.min(...averages.filter((a) => a > 0))
  const minIndex = averages.indexOf(minAverage)
  if (minAverage > 0 && minAverage < 7) {
    const worstArea = Object.values(chartLabels)[minIndex]
    insights.push(`El área de "${worstArea}" requiere atención con ${minAverage.toFixed(1)}/10 puntos.`)
  }

  // Insight 3: Análisis de comentarios frecuentes
  const allComments = surveyData
    .flatMap((s) => [
      s.comentExperienciaCompra || "",
      s.comentServicioConductor || "",
      s.comentComodidad || "",
      s.comentLimpieza || "",
      s.especifSeguridad || "",
    ])
    .filter((c) => c.length > 0)

  const commonWords = ["tiempo", "espera", "atención", "limpieza", "conductor", "puntualidad", "comodidad"]
  const wordCounts: { [key: string]: number } = {}

  allComments.forEach((comment) => {
    const lowerComment = comment.toLowerCase()
    commonWords.forEach((word) => {
      if (lowerComment.includes(word)) {
        wordCounts[word] = (wordCounts[word] || 0) + 1
      }
    })
  })

  const sortedWords = Object.entries(wordCounts).sort((a, b) => b[1] - a[1])
  if (sortedWords.length > 0 && sortedWords[0][1] > 2) {
    insights.push(
      `Los clientes mencionan con frecuencia "${sortedWords[0][0]}" como tema recurrente en sus comentarios.`,
    )
  }

  // Insight 4: Nivel general de satisfacción
  const { globalAverage } = processDataForMetrics(surveyData)
  if (globalAverage >= 8.5) {
    insights.push(
      `¡Excelente desempeño! La satisfacción global alcanza ${globalAverage.toFixed(2)}/10, superando el nivel de excelencia.`,
    )
  } else if (globalAverage >= 7) {
    insights.push(
      `La satisfacción global es de ${globalAverage.toFixed(2)}/10, dentro del rango aceptable pero con oportunidades de mejora.`,
    )
  } else {
    insights.push(`La satisfacción global de ${globalAverage.toFixed(2)}/10 requiere acciones inmediatas de mejora.`)
  }

  return insights.slice(0, 3) // Retornar máximo 3 insights
}

const Dashboard: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  // =======================================================
  // ESTADO Y HOOKS DE NAVEGACIÓN
  // =======================================================
  const [metrics, setMetrics] = useState<MetricsState>({
    totalEncuestas: 0,
    globalAverage: 0,
    overallSatisfiedPercentage: 0,
    isOverallSatisfied: false,
    encuestasValidadas: 0,
    encuestasInvalidadas: 0,
    isLoading: true,
    error: null,
    data: null,
  })

  const [showSurveyForm, setShowSurveyForm] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const chartRef = useRef<HTMLCanvasElement>(null)
  const chartInstance = useRef<Chart | null>(null)

  const isMainDashboardRoute = location.pathname === "/dashboard"

  // =======================================================
  // EFECTO DE FETCHING DE DATOS
  // =======================================================
  useEffect(() => {
    const fetchMetrics = async () => {
      const token = localStorage.getItem("auth-token")
      if (!token) {
        setMetrics((prev) => ({ ...prev, isLoading: false, error: "No autenticado." }))
        return
      }

      setMetrics((prev) => ({ ...prev, isLoading: true, error: null }))

      try {
        const response = await fetch(API_METRICS_URL, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error(`Error ${response.status}: No se pudieron obtener los datos.`)
        }

        const surveyData: Survey[] = await response.json()

        // Solo mantener como invalidadas las que explícitamente están marcadas como ELIMINADO
        const processedSurveyData = surveyData.map((survey) => ({
          ...survey,
          validado:
            survey.validado === "ELIMINADO" || survey.validado === "ELIMINADO_Y_BORRAR" ? survey.validado : "VALIDADO",
        }))

        const validadasData = processedSurveyData.filter((s) => s.validado === "VALIDADO")
        const validadas = validadasData.length
        const invalidadas = processedSurveyData.filter(
          (s) => s.validado === "ELIMINADO" || s.validado === "ELIMINADO_Y_BORRAR",
        ).length

        const { globalAverage } = processDataForMetrics(validadasData)

        // Binary satisfaction calculation - count Muy Buena + Buena responses
        let totalSatisfiedResponses = 0
        let totalResponses = 0

        validadasData.forEach((survey) => {
          RATING_FIELDS.forEach((field) => {
            const calif = survey[field] as string
            if (calif) {
              totalResponses += 1
              if (SATISFIED_RATINGS.includes(calif)) {
                totalSatisfiedResponses += 1
              }
            }
          })
        })

        const overallSatisfiedPercentage = totalResponses > 0 ? (totalSatisfiedResponses / totalResponses) * 100 : 0

        setMetrics((prevMetrics) => ({
          ...prevMetrics,
          totalEncuestas: validadas,
          data: processedSurveyData,
          globalAverage: globalAverage,
          overallSatisfiedPercentage: overallSatisfiedPercentage,
          isOverallSatisfied: overallSatisfiedPercentage > 50,
          encuestasValidadas: validadas,
          encuestasInvalidadas: invalidadas,
          isLoading: false,
          error: null,
        }))
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Error desconocido al cargar."
        console.error("Error al cargar datos:", errorMessage)
        setMetrics((prevMetrics) => ({
          ...prevMetrics,
          isLoading: false,
          error: errorMessage,
        }))
      }
    }

    if (isMainDashboardRoute) {
      fetchMetrics()
      const intervalId = setInterval(fetchMetrics, 30000)
      return () => clearInterval(intervalId)
    }
  }, [isMainDashboardRoute])

  // =======================================================
  // EFECTO DE DIBUJO DEL GRÁFICO
  // =======================================================
  useEffect(() => {
    if (!isMainDashboardRoute) {
      if (chartInstance.current) {
        chartInstance.current.destroy()
        chartInstance.current = null
      }
      return
    }

    if (!metrics.data || metrics.isLoading || metrics.error || !chartRef.current) return

    if (chartInstance.current) {
      chartInstance.current.destroy()
    }

    if (metrics.data.length === 0) return

    const { averages } = processDataForMetrics(metrics.data)
    const ctx = chartRef.current.getContext("2d")

    const backgroundColors = averages.map((avg) => {
      const baseColor = "#2A655F"
      if (avg >= 80) return baseColor
      if (avg >= 60) return "#245952"
      if (avg >= 40) return "#1E4D47"
      return "#173E38"
    })

    const annotations: { [key: string]: AnnotationOptions } = {
      satisfactionLine: {
        type: "line",
        yMin: 80,
        yMax: 80,
        borderColor: "#2a655f",
        borderWidth: 2,
        borderDash: [6, 6],
        label: {
          content: "Nivel Satisfactorio (>=80%)",
          display: true,
          position: "end",
          color: "white",
          font: { weight: "bold" },
        },
      },
      alertLine: {
        type: "line",
        yMin: 50,
        yMax: 50,
        borderColor: "#E74C3C",
        borderWidth: 2,
        borderDash: [6, 6],
        label: {
          content: "Advertencia (<50%)",
          display: true,
          position: "end",
          color: "white",
          font: { weight: "bold" },
        },
      },
    }



    chartInstance.current = new Chart(ctx!, {
      type: "bar",
      data: {
        labels: Object.values(chartLabels),
        datasets: [
          {
            label: "Puntaje Promedio",
            data: averages,
            backgroundColor: backgroundColors,
            borderColor: backgroundColors.map((color) => color + "AA"),
            borderWidth: 1,
            borderRadius: 4,
            hoverBackgroundColor: backgroundColors.map((color) => color + "B0"),
            hoverBorderColor: backgroundColors.map((color) => color + "FF"),
          },
        ],
      },
      plugins: [ChartDataLabels], // Register the plugin locally for this chart
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1000, easing: "easeOutQuart" },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            ticks: { stepSize: 10, color: "#666", callback: (value: any) => `${value}%` },
            title: { display: true, text: "% Satisfacción (Muy Buena + Buena)", color: "#444" },
            grid: { color: "#EBEBEB", drawBorder: false },
          },
          x: { ticks: { color: "#444" }, grid: { display: false } },
        },
        plugins: {
          legend: { display: false },
          datalabels: { // Configuration for the plugin
            color: 'white',
            font: {
              weight: 'bold'
            },
            formatter: (value) => value.toFixed(1) // Optional: format if needed
          },
          title: {
            display: true,
            text: "Satisfacción por Área (% Muy Buena + Buena)",
            font: { size: 16, weight: "bold" },
            color: "#2A655F",
          },
          tooltip: {
            callbacks: {
              title: (context) => context[0].label,
              label: (context) => `Satisfacción: ${context.formattedValue}%`,
              afterLabel: (context) => {
                const score = context.parsed.y
                if (score === null || score === undefined) return ""
                if (score >= 80) return "Estado: SATISFECHO (Alto)"
                if (score >= 50) return "Estado: ALERTA (Mejora Requerida)"
                return "Estado: CRÍTICO (Bajo)"
              },
            },
          },
          annotation: { annotations: annotations } as any,
        },
      },
    })

    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy()
      }
    }
  }, [metrics.data, metrics.isLoading, metrics.error, isMainDashboardRoute])

  // =======================================================
  // LÓGICA DE NAVEGACIÓN Y RENDERIZADO
  // =======================================================
  const handleTabClick = (tab: string) => {
    const route = tabRoutes[tab]
    if (route) {
      navigate(route)
    }
  }

  const MetricCard: React.FC<{ title: string; value: string | number; subtext: string; icon: React.ReactNode }> = ({
    title,
    value,
    subtext,
    icon,
  }) => {
    const displayValue = metrics.isLoading ? "..." : metrics.error ? "ERROR" : value

    const isGlobalMetric = title.includes("SATISFACCIÓN")
    let valueClass = ""
    if (isGlobalMetric && typeof value === "number") {
      valueClass = "high-score"
    }

    return (
      <div className="metric-card sidebar-card">
        <div className="card-header-band">{title}</div>

        <div className="card-content-body">
          {icon}
          <div className="metric-display-area" style={{ textAlign: "center" }}>
            <p
              className={`metric-value ${metrics.isLoading ? "loading-state" : metrics.error ? "error-state-red" : valueClass}`}
            >
              {displayValue}
            </p>
            {title.includes("SATISFACCIÓN") && !metrics.isLoading && !metrics.error && (
              <div className="resumen-status-badge satisfied" style={{ fontSize: "0.8rem", padding: "4px 8px", marginTop: "5px" }}>
                ✓ SATISFECHO
              </div>
            )}
          </div>
          <p className="metric-subtext">{subtext}</p>
        </div>
      </div>
    )
  }

  const InsightsCard: React.FC = () => {
    const insights = metrics.data ? generateInsights(metrics.data) : []

    if (metrics.isLoading || metrics.error || insights.length === 0) {
      return null
    }

    return (
      <div className="insights-card">
        <div className="insights-header">
          <Lightbulb size={24} color="#2A655F" strokeWidth={2.5} />
          <h3 className="insights-title">Análisis</h3>
        </div>
        <div className="insights-content">
          {insights.map((insight, index) => (
            <div key={index} className="insight-item">
              <span className="insight-bullet">•</span>
              <p className="insight-text">{insight}</p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const NewSurveyCard: React.FC = () => {
    return (
      <div 
        className="insights-card" 
        style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', backgroundColor: '#e6f2f0', border: '2px dashed #2A655F', minHeight: '200px', height: '100%' }} 
        onClick={() => setShowSurveyForm(true)}
      >
        <FileText size={48} color="#2A655F" style={{ marginBottom: '15px' }} />
        <h3 style={{ color: '#2A655F', margin: '0', fontSize: '1.2rem' }}>NUEVA ENCUESTA</h3>
        <p style={{ color: '#444', marginTop: '10px', textAlign: 'center', fontSize: '0.9rem' }}>
          Haga clic aquí para registrar una nueva encuesta manualmente
        </p>
      </div>
    )
  }

  // =======================================================
  // RENDERIZADO DEL DASHBOARD
  // =======================================================

  return (
    <div className="dashboard-container">
      {/* HEADER FIJO */}
      <header className="dashboard-header">
        <div className="header-top-bar">
          <div className="header-logo-container">
          </div>

          <h1 className="header-title-main">SISTEMA DE SATISFACCION AL CLIENTE</h1>

          <button onClick={onLogout} className="btn-logout">
            Cerrar Sesión
          </button>
        </div>

        <nav className="nav-bar">
          {navItems.map((item) => (
            <button
              key={item}
              onClick={() => handleTabClick(item)}
              className={`nav-button ${location.pathname === tabRoutes[item] ? "active" : ""}`}
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      <main className="dashboard-main-content">
        <div className="welcome-box">
          <h2 className="welcome-title">Panel de Control</h2>
          <p className="welcome-subtitle">Bienvenido al Sistema de Satisfaccion al Cliente</p>
        </div>

        {isMainDashboardRoute ? (
          <div className="main-layout-grid-extended">
            <div className="sidebar-metrics">
              <MetricCard
                title="SATISFACCIÓN"
                value={`${metrics.overallSatisfiedPercentage.toFixed(1)}%`}
                subtext="Satisfechos"
                icon={<Star size={40} color="#F9A825" strokeWidth={2.5} />}
              />

              <MetricCard
                title="TOTAL DE ENCUESTAS"
                value={metrics.totalEncuestas}
                subtext="Encuestas Realizadas"
                icon={<FileText size={40} color="#2A655F" strokeWidth={2.5} />}
              />

              <MetricCard
                title="ENCUESTAS VALIDADAS"
                value={metrics.encuestasValidadas}
                subtext="Encuestas Aprobadas"
                icon={<CheckCircle size={40} color="#27AE60" strokeWidth={2.5} />}
              />


            </div>

            <div className="chart-and-insights-container">
              <div className="chart-container-wrapper" style={{ height: "100%" }}>
                <div className="chart-area">
                  {metrics.isLoading ? (
                    <p className="loading-state">Cargando datos del gráfico...</p>
                  ) : metrics.error ? (
                    <p className="error-state">Error al cargar la gráfica: {metrics.error}</p>
                  ) : metrics.data && metrics.data.length > 0 ? (
                    <div className="chart-wrapper" style={{ height: "100%", display: "flex", alignItems: "center" }}>
                      <div style={{ height: "280px", width: "100%" }}>
                        <canvas ref={chartRef} id="satisfactionChart"></canvas>
                      </div>
                    </div>
                  ) : (
                    <p className="no-data-state">No hay datos de encuestas para mostrar el gráfico.</p>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
                <NewSurveyCard />
                <InsightsCard />
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {/* Modal de Nueva Encuesta */}
      {showSurveyForm && (
        <FormularioEncuesta 
          onClose={() => setShowSurveyForm(false)} 
          onSuccess={() => {
            // Recargar datos después de 1.5s
            if (isMainDashboardRoute) {
              setTimeout(() => {
                window.location.reload();
              }, 1500);
            }
          }} 
        />
      )}
    </div>
  )
}

export default Dashboard
