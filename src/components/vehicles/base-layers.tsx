import { LayersControl, TileLayer } from 'react-leaflet';

const MAP = {
  url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
};
const SATELLITE = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
};

/** Selector de capas: mapa normal o satelital. Se usa en los mapas de vehículos. */
export function BaseLayers() {
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked name="Mapa">
        <TileLayer url={MAP.url} attribution={MAP.attribution} />
      </LayersControl.BaseLayer>
      <LayersControl.BaseLayer name="Satélite">
        <TileLayer url={SATELLITE.url} attribution={SATELLITE.attribution} />
      </LayersControl.BaseLayer>
    </LayersControl>
  );
}
