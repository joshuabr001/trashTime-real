import type { Address } from "./api"

const normalize = (value = "") => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()
const streetName = (value: string) => normalize(value).replace(/^(rua|r|avenida|av|travessa|tv|trav|passagem|alameda) /, "")

export async function locateAddress(address: Address): Promise<{ latitude: number; longitude: number } | null> {
  const requests = [
    `structured?${new URLSearchParams({ street: address.street, housenumber: address.number, city: "Belém", countrycode: "BR", limit: "10" })}`,
    `api/?${new URLSearchParams({ q: `${address.street} ${address.number}, ${address.neighborhood}, Belém, Pará, Brasil`, limit: "10" })}`,
  ]
  for (const request of requests) {
    try {
      const response = await fetch(`https://photon.komoot.io/${request}`, { signal: AbortSignal.timeout(8000) })
      if (!response.ok) continue
      const data = await response.json()
      for (const feature of data.features || []) {
        const properties = feature.properties || {}
        const [longitude, latitude] = feature.geometry?.coordinates || []
        if (normalize(properties.countrycode) !== "br" || normalize(properties.city) !== "belem") continue
        if (streetName(properties.street || properties.name || "") !== streetName(address.street)) continue
        if (normalize(properties.housenumber) !== normalize(address.number)) continue
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue
        return { latitude, longitude }
      }
    } catch { /* A segunda consulta ou a confirmação manual permite continuar. */ }
  }
  return null
}
