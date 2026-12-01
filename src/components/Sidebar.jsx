import { useEffect, useState } from 'react';
import BasemapSelector from "./BasemapSelector";
import "./Sidebar.css";

import {
  FaQuestionCircle,
  FaMapMarkerAlt,
  FaLayerGroup,
  FaTools
} from 'react-icons/fa';

import {
  FaChevronLeft,
  FaBars
} from 'react-icons/fa';

const THEME_PANEL_COPY = {
  es: {
    title: 'Temas turísticos',
    intro: 'Explora las fotografías según lo que te gustaría descubrir.',
    all: 'Todos los temas',
    allDescription: 'Ver fotografías de todas las categorías.',
    footnote: 'Las fotografías de prueba están clasificadas por su tema principal.',
    empty: 'Aún no hay fotografías en este tema.'
  },
  en: {
    title: 'Tourism themes',
    intro: 'Explore photos by what you would like to discover.',
    all: 'All themes',
    allDescription: 'Show photos from every category.',
    footnote: 'Sample photos are assigned to their main theme.',
    empty: 'There are no photos in this theme yet.'
  },
  fr: {
    title: 'Thèmes touristiques',
    intro: 'Explorez les photos selon vos envies de découverte.',
    all: 'Tous les thèmes',
    allDescription: 'Afficher les photos de toutes les catégories.',
    footnote: 'Les photos de démonstration sont classées par thème principal.',
    empty: 'Aucune photo dans ce thème pour le moment.'
  },
  pt: {
    title: 'Temas turísticos',
    intro: 'Explore as fotos de acordo com o que você quer descobrir.',
    all: 'Todos os temas',
    allDescription: 'Ver fotos de todas as categorias.',
    footnote: 'As fotos de demonstração estão classificadas pelo tema principal.',
    empty: 'Ainda não há fotos neste tema.'
  },
  it: {
    title: 'Temi turistici',
    intro: 'Esplora le foto in base a ciò che vuoi scoprire.',
    all: 'Tutti i temi',
    allDescription: 'Mostra le foto di tutte le categorie.',
    footnote: 'Le foto di prova sono classificate per tema principale.',
    empty: 'Non ci sono ancora foto in questo tema.'
  }
};

function Sidebar({

  mobilePanelOpen = false,

  departamento,
  setDepartamento,
  setNombreDepartamento,

  municipio,
  setMunicipio,
  setNombreMunicipio,
  claseCensal,
  setClaseCensal,
  centroPoblado,
  setCentroPoblado,

  basemap,
  setBasemap,

  setShowHelp,
  tourismThemes = [],
  language = 'es',
  selectedThemeId = 'all',
  photoCountsByTheme = {},
  themePreviewUrls = {},
  onThemeChange,
  activePanel = 'ubicacion',
  setActivePanel,

  sidebarOpen,
  setSidebarOpen,

}) {


  const [departamentos, setDepartamentos] =
    useState([]);

  const [municipios, setMunicipios] =
    useState([]);

  const [centrosPoblados, setCentrosPoblados] = useState([]);
  const [cargandoCentrosPoblados, setCargandoCentrosPoblados] = useState(false);

  const themeCopy = THEME_PANEL_COPY[language] || THEME_PANEL_COPY.es;

  /*
  ==========================================
  DEPARTAMENTOS
  ==========================================
  */
  useEffect(() => {

    fetch(
      'https://geoportal.dane.gov.co/laboratorio/serviciosjson/gdivipola/servicios/departamentos.php'
    )
      .then(r => r.json())
/*       .then(data => {

        console.log(
          'Departamentos:',
          data
        );

        setDepartamentos(data);

      }) */

      .then(data => {

        console.log(
          'RESPUESTA DEPARTAMENTOS:',
          data
        );

        console.log(
          'PRIMER DEPARTAMENTO:',
          data.resultado[0]
        );

        setDepartamentos(
          data.resultado || []
        );

      })

        
      .catch(console.error);

  }, []);

  /*
  ==========================================
  MUNICIPIOS
  ==========================================
  */
  useEffect(() => {

    if (!departamento) {

      setMunicipios([]);
      return;

    }

    fetch(
      `https://geoportal.dane.gov.co/laboratorio/serviciosjson/gdivipola/servicios/municipios.php?codigo_departamento=${departamento}`
    )
      .then(r => r.json())
      .then(data => {

        console.log(
          'RESPUESTA MUNICIPIOS:',
          data
        );

        console.log(
          'PRIMER MUNICIPIO:',
          data.resultado[0]
        );

        console.log(
          'CAMPOS MUNICIPIO:',
          Object.keys(
            data.resultado[0]
          )
        );

        setMunicipios(
          data.resultado || []
        );

      })



      .catch(console.error);

  }, [departamento]);

  useEffect(() => {
    setCentroPoblado('');
    setCentrosPoblados([]);
    if (!municipio || !departamento || claseCensal !== '2') return undefined;

    const controller = new AbortController();
    const params = new URLSearchParams({ codigo_departamento: String(departamento).padStart(2, '0') });

    setCargandoCentrosPoblados(true);
    fetch(`https://geoportal.dane.gov.co/laboratorio/serviciosjson/gdivipola/servicios/tabla_centros_p.php?${params}`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => {
        const records = Array.isArray(data)
          ? data
          : data.resultado || data.centros_poblados || data.data || [];
        const readField = (record, names) => {
          const key = Object.keys(record || {}).find(field => names.includes(field.toUpperCase()));
          return key ? record[key] : '';
        };
        const selectedMunicipio = String(municipio).padStart(5, '0');
        const options = records
          .map(record => ({
            COD_CPOB: String(readField(record, ['COD_CPOB', 'CODIGO_CENTRO_POBLADO', 'COD_CENTRO_POBLADO', 'CODIGO_CPOB'])).trim(),
            NOM_CPOB: String(readField(record, ['NOM_CPOB', 'NOMBRE_CENTRO_POBLADO', 'NOMBRE_CENTRO', 'CENTRO_POBLADO'])).trim(),
            COD_MPIO: String(readField(record, ['COD_MPIO', 'CODIGO_DPTO_MPIO', 'CODIGO_MUNICIPIO', 'COD_MUNICIPIO'])).trim().padStart(5, '0')
          }))
          .filter(item => item.COD_CPOB && item.NOM_CPOB && (!item.COD_MPIO || item.COD_MPIO === selectedMunicipio))
          .filter((item, index, list) => list.findIndex(candidate => candidate.COD_CPOB === item.COD_CPOB) === index)
          .sort((a, b) => a.NOM_CPOB.localeCompare(b.NOM_CPOB, 'es'));
        setCentrosPoblados(options);
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          console.error('Error cargando centros poblados:', error);
          setCentrosPoblados([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoCentrosPoblados(false);
      });

    return () => controller.abort();
  }, [departamento, municipio, claseCensal, setCentroPoblado]);




  const menuButtonStyle = {

  display: 'flex',
  flexDirection: 'column',

  alignItems: 'center',

  justifyContent: 'center',

  border: 'none',

  background: 'transparent',

  cursor: 'pointer',

  color: '#444',

  fontSize: '11px',

  fontWeight: '500',

  gap: '4px',

  minWidth: '56px',

  padding: '4px 2px',

  borderRadius: '6px',

  transition: 'all 0.2s ease'

};


return (

  <div
    className={`geoportal-sidebar${mobilePanelOpen ? ' mobile-open' : ''}`}
    style={{
      width: sidebarOpen ? '300px' : '48px',

      minWidth: sidebarOpen ? '300px' : '48px',

      height: '100%',
      fontSize: '13px',
      lineHeight: 1.4,
      textAlign: 'left',

      display: 'flex',
      flexDirection: 'column',

      transition: 'all 0.3s ease',

      borderRight: '1px solid #ddd',

      background: 'var(--geo-surface)',

      overflow: 'hidden',

      boxShadow:
        '2px 0 6px rgba(0,0,0,0.06)',

      zIndex: 100
    }}
  >
      
      {/* ===================================== */}
      {/* CABECERA */}
      {/* ===================================== */}

      <div
        style={{
          height: '52px',

          display: 'flex',

          alignItems: 'center',

          justifyContent:
            sidebarOpen
              ? 'space-between'
              : 'center',

          padding:
            sidebarOpen
              ? '0 12px'
              : '0',

          borderBottom:
            '1px solid rgba(255,255,255,0.24)',

          background:
            'var(--geo-gradient)'
        }}
      >

        {

        sidebarOpen && (

          <div
            style={{
              fontWeight: 'bold',
              color: '#ffffff'
            }}
          >

            GeoTurismo

          </div>

        )

        }

        <button
          className="sidebar-collapse-button"

          onClick={() =>
            setSidebarOpen(
              !sidebarOpen
            )
          }

          style={{
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            fontSize: '18px',
            color: '#ffffff',

            width: '40px',
            height: '40px',

            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',

            borderRadius: '4px'
          }}
        >

          {

          sidebarOpen
            ? <FaChevronLeft />
            : <FaBars />

          }

        </button>

      </div>      

      {
    
    sidebarOpen && (

      <div
        className="sidebar-content"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px'
        }}
      >





      {/* =====================================
          MENÚ GEOPORTAL
      ===================================== */}

      <div
        className="sidebar-navigation"
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'center',
          marginBottom: '10px',
          padding: '7px 4px',
          gap: '3px',
          borderBottom: '1px solid #ddd',
          background: 'var(--geo-cream)'
        }}
      >

        {/* AYUDA */}

        <button
          className="sidebar-navigation-button"
          onClick={() =>
            setShowHelp(true)
          }
          style={menuButtonStyle}
        >

          <FaQuestionCircle
            size={24}
            color="var(--geo-orange-deep)"
          />

          <span>
            Ayuda
          </span>

        </button>

        {/* UBICACIÓN */}

        <button
          className="sidebar-navigation-button"
          onClick={() =>
            setActivePanel(
              'ubicacion'
            )
          }
          style={menuButtonStyle}
        >

          <FaMapMarkerAlt
            size={24}
            color={
              activePanel === 'ubicacion'
                ? 'var(--geo-blue)'
                : '#777'
            }
          />

          <span>
            Ubicación
          </span>

        </button>

        {/* TEMA */}

        <button
          className="sidebar-navigation-button"
          onClick={() =>
            setActivePanel(
              'tema'
            )
          }
          style={menuButtonStyle}
        >

          <FaLayerGroup
            size={24}
            color={
              activePanel === 'tema'
                ? 'var(--geo-turquoise)'
                : '#777'
            }
          />

          <span>Temas</span>

        </button>

        {/* HERRAMIENTAS */}

        <button
          className="sidebar-navigation-button"
          onClick={() =>
            setActivePanel(
              'herramientas'
            )
          }
          style={menuButtonStyle}
        >

          <FaTools
            size={24}
            color={
              activePanel === 'herramientas'
                ? 'var(--geo-leaf)'
                : '#777'
            }
          />

          <span>
            Herr.
          </span>

        </button>

      </div>




      {/* =====================================
          UBICACIÓN
      ===================================== */}

      {activePanel === 'ubicacion' && (

        <>

          <h3>Ubicación</h3>

          <label>
            Departamento
          </label>

          <select
            value={departamento}
            style={{
              width: '100%',
              padding: '8px',
              marginBottom: '10px'
            }}
            onChange={(e) => {
              const codigoDepartamento = e.target.value;
              const departamentoSeleccionado = departamentos.find(
                dep => String(dep.CODIGO_DEPARTAMENTO) === codigoDepartamento
              );

              setDepartamento(codigoDepartamento);
              setNombreDepartamento(
                departamentoSeleccionado?.NOMBRE_DEPARTAMENTO || ''
              );

              setMunicipio('');
              setNombreMunicipio('');
              setClaseCensal('');
              setCentroPoblado('');

            }}
          >

            <option value="">
              Seleccione...
            </option>

            {Array.isArray(departamentos) &&
              departamentos.map((dep) => (

                <option
                  key={dep.CODIGO_DEPARTAMENTO}
                  value={dep.CODIGO_DEPARTAMENTO}
                >
                  {dep.NOMBRE_DEPARTAMENTO}
                </option>

            ))}

          </select>

          <label>
            Municipio
          </label>

          <select
            value={municipio}
            style={{
              width: '100%',
              padding: '8px'
            }}
            onChange={(e) => {
              const codigoMunicipio = e.target.value;
              const municipioSeleccionado = municipios.find(
                mun => String(mun.CODIGO_DPTO_MPIO) === codigoMunicipio
              );

              setMunicipio(codigoMunicipio);
              setNombreMunicipio(
                municipioSeleccionado?.NOMBRE_MUNICIPIO || ''
              );
              setClaseCensal('');
              setCentroPoblado('');
            }}
          >

            <option value="">
              Seleccione un municipio
            </option>

            {Array.isArray(municipios) &&
              municipios.map((mun) => (

                <option
                  key={`mun-${mun.CODIGO_DPTO_MPIO}`}
                  value={mun.CODIGO_DPTO_MPIO}
                >
                  {mun.NOMBRE_MUNICIPIO}
                </option>

            ))}

          </select>

          <label htmlFor="clase-censal">Clase censal</label>
          <select
            id="clase-censal"
            value={claseCensal}
            onChange={event => {
              setClaseCensal(event.target.value);
              setCentroPoblado('');
            }}
          >
            <option value="">Todas las clases</option>
            <option value="1">1 - Cabecera</option>
            <option value="2">2 - Centro poblado</option>
            <option value="3">3 - Rural disperso</option>
          </select>

          {claseCensal === '2' && (
            <>
              <label htmlFor="centro-poblado">Centro poblado</label>
              <select
                id="centro-poblado"
                value={centroPoblado}
                disabled={!municipio || cargandoCentrosPoblados || centrosPoblados.length === 0}
                onChange={event => setCentroPoblado(event.target.value)}
              >
                <option value="">
                  {cargandoCentrosPoblados ? 'Cargando centros poblados…' : 'Seleccione un centro poblado'}
                </option>
                {centrosPoblados.map(item => (
                  <option key={item.COD_CPOB} value={item.COD_CPOB}>
                    {item.COD_CPOB} - {item.NOM_CPOB}
                  </option>
                ))}
              </select>
            </>
          )}

        </>

      )}

      {/* =====================================
          TEMAS
      ===================================== */}

      {activePanel === 'tema' && (
        <section className="sidebar-themes" aria-labelledby="sidebar-themes-title">
          <h3 id="sidebar-themes-title">{themeCopy.title}</h3>
          <p className="sidebar-themes-intro">{themeCopy.intro}</p>

          <button
            type="button"
            className={`sidebar-theme-option${selectedThemeId === 'all' ? ' is-selected' : ''}`}
            aria-pressed={selectedThemeId === 'all'}
            onClick={() => onThemeChange?.('all')}
          >
            <span className="sidebar-theme-image sidebar-theme-image-all">
              {themePreviewUrls.naturaleza_paisajes
                ? <img src={themePreviewUrls.naturaleza_paisajes} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />
                : <span aria-hidden="true">🗺️</span>}
            </span>
            <span className="sidebar-theme-copy">
              <span className="sidebar-theme-option-heading">
                <strong>{themeCopy.all}</strong>
                <small>{Object.values(photoCountsByTheme).reduce((sum, count) => sum + count, 0)}</small>
              </span>
              <span className="sidebar-theme-description">{themeCopy.allDescription}</span>
            </span>
          </button>

          {tourismThemes.map(theme => {
            const translation = theme.translations?.[language] || theme.translations?.es || {};
            const count = photoCountsByTheme[theme.id] || 0;
            return (
              <button
                key={theme.id}
                type="button"
                className={`sidebar-theme-option${selectedThemeId === theme.id ? ' is-selected' : ''}`}
                aria-pressed={selectedThemeId === theme.id}
                onClick={() => onThemeChange?.(theme.id)}
              >
                <span className={`sidebar-theme-image sidebar-theme-image-${theme.id}`}>
                  {themePreviewUrls[theme.id]
                    ? <img src={themePreviewUrls[theme.id]} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />
                    : <span aria-hidden="true">{{ arquitectura_monumentos: '🏛️', naturaleza_paisajes: '🌿', gastronomia: '☕', cultura_vida_local: '🎭' }[theme.id] || '📍'}</span>}
                </span>
                <span className="sidebar-theme-copy">
                  <span className="sidebar-theme-option-heading">
                    <strong>{translation.name || theme.id}</strong>
                    <small>{count}</small>
                  </span>
                  <span className="sidebar-theme-description">{count > 0 ? translation.description : themeCopy.empty}</span>
                </span>
              </button>
            );
          })}
          <p className="sidebar-themes-footnote">{themeCopy.footnote}</p>
        </section>
      )}

      {/* =====================================
          HERRAMIENTAS
      ===================================== */}

      {activePanel === 'herramientas' && (

        <>

          <BasemapSelector

            basemap={basemap}

            setBasemap={setBasemap}

          />

{/*           <h3>
            Mapa Base
          </h3>

          <label>
            <input
              type="radio"
              value="callejero"
              checked={
                basemap ===
                'callejero'
              }
              onChange={(e) =>
                setBasemap(
                  e.target.value
                )
              }
            />

            Callejero
          </label>

          <br />

          <label>
            <input
              type="radio"
              value="satelital"
              checked={
                basemap ===
                'satelital'
              }
              onChange={(e) =>
                setBasemap(
                  e.target.value
                )
              }
            />

            Satelital
          </label>

          <br />

          <label>
            <input
              type="radio"
              value="noche"
              checked={
                basemap ===
                'noche'
              }
              onChange={(e) =>
                setBasemap(
                  e.target.value
                )
              }
            />

          Noche
          </label> */}

        </>

      )}

      </div>

    )

    }

    </div>

  );

}

export default Sidebar;
