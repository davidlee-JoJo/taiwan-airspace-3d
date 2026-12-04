export function Attribution() {
  return (
    <footer className="attribution">
      <span>
        Imagery ©{' '}
        <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">
          Esri
        </a>
        , Maxar, Earthstar Geographics · Terrain © Esri ·{' '}
        <a href="https://adsb.lol/" target="_blank" rel="noopener noreferrer">
          adsb.lol
        </a>{' '}
        ·{' '}
        <a href="https://airplanes.live/" target="_blank" rel="noopener noreferrer">
          airplanes.live
        </a>{' '}
        ·{' '}
        <a href="https://opensky-network.org/" target="_blank" rel="noopener noreferrer">
          OpenSky
        </a>{' '}
        ·{' '}
        <a href="https://cesium.com/" target="_blank" rel="noopener noreferrer">
          Cesium
        </a>
      </span>
      <strong>Not for flight safety.</strong>
    </footer>
  );
}
