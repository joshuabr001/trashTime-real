import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import type { Address, Tracking } from "../lib/api"
import { iconSvg } from "./Icon"

const truckIcon = L.divIcon({
  className: "truck-marker",
  html: iconSvg("truck", 18),
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -16],
})

export function MapView({
  trucks,
  address,
  onPick,
}: {
  trucks: Tracking[]
  address: Address | null
  onPick?: (latitude: number, longitude: number) => void
}) {
  const picker = useRef(onPick)
  picker.current = onPick
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const [tileError, setTileError] = useState(false)

  useEffect(() => {
    if (!element.current || map.current) return
    map.current = L.map(element.current, {
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    }).setView([-1.4558, -48.4902], 13)
    map.current.on("click", (event: L.LeafletMouseEvent) =>
      picker.current?.(event.latlng.lat, event.latlng.lng),
    )
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    })
      .on("tileerror", () => setTileError(true))
      .on("tileload", () => setTileError(false))
      .addTo(map.current)
    L.control.zoom({ position: "bottomright" }).addTo(map.current)
    markers.current = L.layerGroup().addTo(map.current)
    const observer = new ResizeObserver(() => map.current?.invalidateSize())
    observer.observe(element.current)
    return () => {
      observer.disconnect()
      map.current?.stop()
      map.current?.remove()
      map.current = null
      markers.current = null
    }
  }, [])

  useEffect(() => {
    if (!map.current || !markers.current) return
    markers.current.clearLayers()
    const points: L.LatLngExpression[] = []
    if (address?.latitude != null && address.longitude != null) {
      const point: L.LatLngExpression = [address.latitude, address.longitude]
      points.push(point)
      const popup = document.createElement("div")
      const title = document.createElement("strong")
      title.textContent = "Seu endereço"
      popup.append(
        title,
        document.createElement("br"),
        document.createTextNode(`${address.street}, ${address.number}`),
      )
      L.circleMarker(point, {
        radius: 9,
        color: "#ffffff",
        weight: 3,
        fillColor: "#3699ff",
        fillOpacity: 1,
      })
        .bindPopup(popup)
        .addTo(markers.current)
    }
    trucks.forEach((item) => {
      const position = item.positions[0]
      if (!position) return
      const point: L.LatLngExpression = [position.latitude, position.longitude]
      points.push(point)
      const popup = document.createElement("div")
      const title = document.createElement("strong")
      title.textContent = item.truck.code
      popup.append(
        title,
        document.createElement("br"),
        document.createTextNode(item.route?.name || "Coleta em andamento"),
      )
      L.marker(point, { icon: truckIcon, title: item.truck.code })
        .bindPopup(popup)
        .addTo(markers.current!)
    })
    if (address?.latitude != null && address.longitude != null)
      map.current.setView([address.latitude, address.longitude], 16, { animate: false })
    else if (points.length > 1)
      map.current.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 14 })
    else if (points.length === 1) map.current.setView(points[0], 14)
  }, [trucks, address])

  return (
    <>
      <div ref={element} className="map-view" aria-label="Mapa da coleta em Belém" />
      {tileError && (
        <p className="map-error" role="status">
          Não foi possível carregar o mapa. Confira sua conexão. A lista de caminhões continua
          disponível.
        </p>
      )}
    </>
  )
}
