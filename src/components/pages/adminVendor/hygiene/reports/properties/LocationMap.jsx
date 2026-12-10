// The map of the location picker: OpenStreetMap tiles through Leaflet (as
// HygieneTrack), a pin that can be dragged, and a tap that moves it. Loaded
// lazily by LocationPicker.
import React, { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

/** India, when there is no pin yet. */
const INDIA = [22.5, 79];

const pin = L.divIcon({
  className: "",
  html: '<span class="hy-rep-pin"></span>',
  iconSize: [0, 0],
});

function Follow({ to, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (to) map.setView(to, Math.max(map.getZoom(), zoom));
  }, [map, to, zoom]);
  return null;
}

function ClickToMove({ onMove }) {
  useMapEvents({
    click(e) {
      onMove(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function LocationMap({ position, label, onMove }) {
  return (
    <MapContainer
      center={position || INDIA}
      zoom={position ? 15 : 4}
      scrollWheelZoom={false}
      className="hy-rep-map"
      aria-label={label}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <Follow to={position} zoom={16} />
      <ClickToMove onMove={onMove} />
      {position ? (
        <Marker
          position={position}
          icon={pin}
          draggable
          keyboard={false}
          eventHandlers={{
            dragend(e) {
              const at = e.target.getLatLng();
              onMove(at.lat, at.lng);
            },
          }}
        />
      ) : null}
    </MapContainer>
  );
}
